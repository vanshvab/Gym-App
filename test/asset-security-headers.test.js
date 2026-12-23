/* Regression, seen on the live overhuman.app on 2026-12-07: the API and the
   sign-in page carried the Content-Security-Policy, HSTS and the rest, the
   app itself did not. Cloudflare's asset layer answers the page, its scripts
   and its images before the Worker runs (wrangler.toml sends only /api/* and
   /login to the Worker first), so the Worker's secure() never saw them — and
   the browser tests had served every file with the Worker's headers, so they
   could not notice. A static file's headers come from public/_headers alone;
   this holds that file to the one list in worker/headers.js, for every file
   the app ships and for the page the asset layer answers any other navigation
   with (not_found_handling = "single-page-application"). test/probe.js now
   serves static files from _headers too, so a policy missing there is missing
   in every browser test. */
const fs = require('fs'), path = require('path');
const { parseHeaders, headersFor, FILE } = require('./asset-headers.js');
const PUB = path.join(__dirname, '..', 'public');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + e.message); fail++ } }

(async () => {
  const { SECURITY_HEADERS } = await import(path.join(__dirname, '..', 'worker', 'headers.js'));
  const rules = parseHeaders(fs.readFileSync(FILE, 'utf8'));
  const urls = ['/', '/train', '/food/search'];
  (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p); else urls.push('/' + path.relative(PUB, p).split(path.sep).join('/')) } })(PUB);

  await t('the scan covers what the app ships', () => {
    if (urls.length < 100) throw new Error('only ' + urls.length + ' files');
    for (const u of ['/index.html', '/sw.js', '/js/core/store.js']) if (!urls.includes(u)) throw new Error('missing ' + u);
  });

  await t('every static file and every app navigation carries the Worker\'s security headers, value for value', () => {
    const bad = [];
    for (const u of urls) {
      const h = headersFor(u, rules);
      for (const [k, v] of Object.entries(SECURITY_HEADERS)) if (h[k] !== v) bad.push(u + ' ' + k + (h[k] ? ' differs' : ' missing'));
    }
    if (bad.length) throw new Error(bad.length + ' gaps, e.g. ' + bad.slice(0, 4).join('; '));
  });

  /* Ivan allowed one host more, 10 Dec: a product's picture comes from
     images.openfoodfacts.org, and only as an image. Nothing else moved:
     every other directive is the value it had before. */
  await t('Open Food Facts pictures may be shown (img-src), and no other directive changed', () => {
    const CSP = SECURITY_HEADERS['content-security-policy'];
    const d = Object.fromEntries(CSP.split('; ').map(x => [x.split(' ')[0], x.split(' ').slice(1).join(' ')]));
    const same = { 'default-src': "'self'", 'script-src': "'self' 'unsafe-inline' 'wasm-unsafe-eval' https://static.cloudflareinsights.com/beacon.min.js/", 'style-src': "'self' 'unsafe-inline'",
      'font-src': "'self'", 'connect-src': "'self' https://*.openfoodfacts.org https://cdn.jsdelivr.net/gh/yuhonas/ data: blob:",
      'worker-src': "'self' blob:", 'media-src': "'self' blob:",
      /* the technique video: YouTube's privacy-enhanced player, framed only after a tap */
      'frame-src': 'https://www.youtube-nocookie.com', 'manifest-src': "'self'", 'frame-ancestors': "'none'",
      'base-uri': "'self'", 'form-action': "'self'", 'object-src': "'none'" };
    if (d['img-src'] !== "'self' data: blob: https://cdn.jsdelivr.net https://images.openfoodfacts.org https://i.ytimg.com") throw new Error('img-src: ' + d['img-src']);
    for (const [k, v] of Object.entries(same)) if (d[k] !== v) throw new Error(k + ' changed: ' + d[k]);
    if (Object.keys(d).length !== Object.keys(same).length + 1) throw new Error('directives: ' + Object.keys(d).join(' '));
  });

  await t('the page keeps its no-cache next to the security headers', () => {
    for (const u of ['/', '/index.html', '/sw.js', '/js/core/store.js'])
      if (headersFor(u, rules)['cache-control'] !== 'no-cache') throw new Error(u + ': ' + headersFor(u, rules)['cache-control']);
  });

  /* The reader against Cloudflare's own documented example
     (developers.cloudflare.com/workers/static-assets/headers): a splat rule and
     an exact rule both apply to a path that matches both. */
  await t('the _headers reader follows Cloudflare\'s rules (splat, all matching rules joined)', () => {
    const r = parseHeaders('# c\n/*\n  X-Frame-Options: DENY\n/secure/page\n  X-Robots-Tag: noindex\n/static/*\n  Access-Control-Allow-Origin: *\n');
    const a = headersFor('/secure/page', r), b = headersFor('/static/styles.css', r), c = headersFor('/static', r);
    if (a['x-frame-options'] !== 'DENY' || a['x-robots-tag'] !== 'noindex') throw new Error(JSON.stringify(a));
    if (b['access-control-allow-origin'] !== '*' || b['x-robots-tag']) throw new Error(JSON.stringify(b));
    if (c['access-control-allow-origin']) throw new Error('/static/* matched /static');
  });

  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
