/* OVERHUMAN — what goes inside the iPhone and Android apps (docs/native.md).

     node native/build-www.js [outDir]     default: native/www

   A copy of public/ with four differences, all made here, so the website's
   own files are not touched by the apps at all (test/native-shell.test.js):
     1. files only a website needs stay out (SKIP);
     2. phone.js and phone-ble.js (Bluetooth) are the page's first scripts, with the site's address and the version;
     3. the security policy, which the website gets as a header, is a <meta>,
        and it lets the app reach its server;
     4. `location.origin` in a link people share becomes the site's address:
        inside the app the origin is capacitor://localhost. */
const fs = require('fs'), path = require('path'), { execSync } = require('child_process'), { pathToFileURL } = require('url');
const ROOT = path.join(__dirname, '..'), PUB = path.join(ROOT, 'public');
const SITE = 'https://overhuman.app';
/* The service worker and its headers, the site's own pages (opened on the site: phone.js), home-screen shortcuts. */
const SKIP = new Set(['sw.js', '_headers', 'about.html', 'claude.html', 'privacy.html', 'terms.html', 'en', 'uk', 'no', 'site', 'manifest.webmanifest', 'shortcuts', 'img/about', 'img/mail-badge.png', 'img/mail-mark.png']);

const once = (s, from, to) => {
  if (s.split(from).length !== 2) throw new Error('build-www: expected exactly one ' + from);
  return s.replace(from, () => to);
};
function policy(csp) {
  return csp.split('; ')
    .filter(d => !/^(frame-ancestors|manifest-src) /.test(d))                    // a <meta> cannot carry the first; there is no manifest
    .map(d => d.startsWith('connect-src ') ? d + ' ' + SITE : d.startsWith('script-src ') ? d.replace(/ https:\/\/static\.cloudflareinsights\.com\S*/, '') : d)
    .join('; ');
}
async function build(out = path.join(__dirname, 'www')) {
  const { CSP } = await import(pathToFileURL(path.join(ROOT, 'worker', 'headers.js')));
  const { version } = require('./package.json');
  let sha = ''; try { sha = execSync('git rev-parse --short HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() } catch (e) {}
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(PUB, out, { recursive: true, filter: f => !SKIP.has(path.relative(PUB, f).split(path.sep).join('/')) && path.basename(f) !== '.DS_Store' });

  const idx = path.join(out, 'index.html');
  let html = fs.readFileSync(idx, 'utf8');
  html = once(html, '<link rel="manifest" href="manifest.webmanifest">', '');
  html = once(html, '<meta charset="utf-8">', '<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="' + policy(CSP) + '">\n' +
    '<script>window.OH_NATIVE=' + JSON.stringify({ site: SITE, version: version + (sha ? ' (' + sha + ')' : '') }) + '</script>\n<script src="phone.js"></script>\n<script src="phone-ble.js"></script>');
  fs.writeFileSync(idx, html);
  for (const f of ['phone.js', 'phone-ble.js']) fs.copyFileSync(path.join(__dirname, f), path.join(out, f));

  let links = 0;
  (function walk(d) {
    for (const f of fs.readdirSync(d)) {
      const p = path.join(d, f);
      if (fs.statSync(p).isDirectory()) { if (f !== 'vendor') walk(p); continue }
      if (!f.endsWith('.js')) continue;
      const s = fs.readFileSync(p, 'utf8'), n = s.split('location.origin').length - 1;
      if (n) { links += n; fs.writeFileSync(p, s.split('location.origin').join('OH_NATIVE.site')) }
    }
  })(path.join(out, 'js'));
  return { out, links };
}
module.exports = { build, SITE, SKIP };
if (require.main === module) build(process.argv[2]).then(r => console.log('www: ' + r.out + ', ' + r.links + ' shared links lead to ' + SITE), e => { console.error(e); process.exit(1) });
