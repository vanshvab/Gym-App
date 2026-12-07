'use strict';
/* An exercise photo loads on overhuman.app — under the real security headers,
   with the real service worker in charge of the page.

   What Ivan saw (7 Dec): "where did the technique videos go?" — every exercise
   photo and technique frame from free-exercise-db (cdn.jsdelivr.net) was gone.
   The picture opened on its own in the browser; inside the app, new Image()
   failed. Cause: sw.js answers those photos itself (cache first, fetched with
   CORS), and a service worker's own fetches are governed by the CSP its
   script was served with — public/_headers gives /sw.js the site's policy,
   whose connect-src named only 'self' and Open Food Facts. The photo is an
   image to the page (img-src allowed jsDelivr) but a fetch() to the worker,
   so the worker's fetch was refused, its fallback fetch(req) too, and the
   image failed. It started with B10 (2ee59fe / 0699d4c), when the policy
   reached the static files.

   Why nothing caught it: test/probe.js never lets the service worker take the
   page (a fresh browser, one load), and the sandbox cannot reach jsDelivr at
   all, so a missing photo was the expected state of every test — "the sandbox
   does not load exercise photos" was written down as not a finding.

   This test serves public/ with exactly the headers _headers gives each file
   (test/asset-headers.js, as Cloudflare does), lets sw.js install and control
   the page, answers jsDelivr's URL with a real JPEG and jsDelivr's CORS header
   (it sends Access-Control-Allow-Origin: * on every file), and loads the photo
   the way the app does. A policy that refuses the worker's fetch never reaches
   the network, so the photo fails here exactly as it failed on the phone. */
const fs = require('fs'), path = require('path'), http = require('http');
const { headersFor } = require('./asset-headers.js');

const ROOT = path.join(__dirname, '..', 'public');
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const JPEG = fs.readFileSync(path.join(__dirname, 'fixtures', 'avatar-256.jpg'));

let pass = 0, fail = 0;
function ok(c, m) { if (!c) throw new Error(m || 'not true') }

(async () => {
  let chromium;
  try { ({ chromium } = require('playwright')) } catch (e) { console.log('FAIL playwright is not installed: this check cannot run'); console.log('\n0 passed, 1 failed'); process.exit(1) }

  const srv = http.createServer((q, r) => {
    const u = q.url.split('?')[0];
    let f = path.join(ROOT, u); if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, d) => {
      if (e) { r.writeHead(404); r.end(); return }
      r.writeHead(200, Object.assign({ 'content-type': TYPE[path.extname(f)] || 'text/plain' }, headersFor(u)));
      r.end(d);
    });
  });
  await new Promise(r => srv.listen(0, r));
  const base = 'http://localhost:' + srv.address().port;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' });
  const csp = [], cdn = [];
  /* jsDelivr, as it answers: the file and Access-Control-Allow-Origin: *. Routed
     on the context so it also sees what the service worker itself fetches. */
  await ctx.route(/^https:\/\/cdn\.jsdelivr\.net\//, route => {
    cdn.push(route.request().url());
    route.fulfill({ status: 200, headers: { 'content-type': 'image/jpeg', 'access-control-allow-origin': '*' }, body: JPEG });
  });
  const page = await ctx.newPage();
  page.on('console', m => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text().slice(0, 220)) });
  ctx.on('serviceworker', w => w.on && w.on('console', m => { if (/Content Security Policy/i.test(m.text())) csp.push('sw: ' + m.text().slice(0, 220)) }));

  async function photoUrl() {
    return page.evaluate(() => {
      /* The app's own way to the picture (data/ex-images.js): the first catalogue exercise with frames. */
      for (const id of Object.keys(EXIMG)) { const f = exFrames(id); if (f && f[0]) return f[0]; }
      return null;
    });
  }
  async function tryPhoto(label) {
    const url = await photoUrl();
    try {
      ok(typeof url === 'string' && /^https:\/\/cdn\.jsdelivr\.net\/gh\/yuhonas\/free-exercise-db@/.test(url),
        'the app no longer builds a jsDelivr photo URL (' + url + '): update this test with how it finds a photo now');
      const before = cdn.length;
      const r = await page.evaluate(u => new Promise(res => {
        const im = new Image();
        const tm = setTimeout(() => res({ ok: false, timeout: true }), 8000);
        im.onload = () => { clearTimeout(tm); res({ ok: im.naturalWidth > 0 }) };
        im.onerror = () => { clearTimeout(tm); res({ ok: false }) };
        im.src = u + '?t=' + Math.random();
      }), url);
      ok(r.ok, 'the photo did not load (' + url + ')' + (csp.length ? ' — refused by the policy: ' + csp.join(' | ') : ''));
      ok(cdn.length > before, 'the photo loaded without ever asking jsDelivr: the check is not measuring the real path');
      console.log('PASS ' + label); pass++;
    } catch (e) { console.log('FAIL ' + label + ': ' + e.message); fail++ }
  }

  try {
    await page.goto(base + '/index.html', { waitUntil: 'load' });
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    /* The first load is not controlled; the worker takes the page on the next one. */
    await page.reload({ waitUntil: 'load' });
    const controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
    if (!controlled) { console.log('FAIL the service worker never took the page: the check below would not test it'); fail++ }
    else {
      console.log('PASS the service worker controls the page (sw.js installed under the real headers)'); pass++;
      await tryPhoto('an exercise photo loads through the service worker under the live CSP');
    }
  } catch (e) { console.log('FAIL the page did not boot: ' + e.message); fail++ }

  /* The policy itself, so the reason is named and not only the symptom. */
  try {
    const p = headersFor('/sw.js')['content-security-policy'] || '';
    const conn = (p.match(/connect-src ([^;]+)/) || [, ''])[1];
    ok(/https:\/\/cdn\.jsdelivr\.net\/gh\/yuhonas\//.test(conn), 'sw.js is served with connect-src "' + conn + '" — its fetch of an exercise photo is refused');
    console.log('PASS the worker\'s policy lets it fetch the photo set'); pass++;
  } catch (e) { console.log('FAIL ' + e.message); fail++ }

  await browser.close(); srv.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
