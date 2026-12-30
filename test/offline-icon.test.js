/* OVERHUMAN — the app opened from its icon with no signal opens, also right after an update.

   24 Dec, found on the live site: the icon's address is /index.html, and the host sends that on to "/" with a 307.
   The install stored the answer with its redirect mark, and a browser refuses such an answer for a page load: with no
   signal the person saw the browser's error page until the app had been opened online once more. Every deploy brought
   it back. The other tests' servers never redirect, so this one does what the host does.

   The real app and its real worker, stamped as a deploy stamps them. No signal = the server drops every connection. */
const http = require('http'), fs = require('fs'), path = require('path');
const { stamp, stampHtml, stampJs } = require('../scripts/stamp-sw.js');
const PUB = path.join(__dirname, '..', 'public');
const TYPE = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + String(e && e.message).split('\n')[0]); fail++; } }
const ok = (c, m) => { if (!c) throw new Error(m); };

const S = { build: 'aaaaaaa', mode: 'up', hops: 0 };
const swSrc = fs.readFileSync(path.join(PUB, 'sw.js'), 'utf8'), html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
const scripts = new Set(stampHtml(html, 'x').files);
const srv = http.createServer((q, r) => {
  if (S.mode === 'gone') return q.socket.destroy();
  const u = new URL(q.url, 'http://x'), rel = u.pathname.replace(/^\//, ''), f = path.join(PUB, rel);
  const send = (code, body) => { r.writeHead(code, { 'content-type': TYPE[path.extname(rel || 'x.html')] || 'text/plain', 'cache-control': 'no-cache' }); r.end(body); };
  if (S.mode === 'broken') return send(500, 'no');
  if (rel === 'index.html') { S.hops++; r.writeHead(307, { location: '/' + u.search }); return r.end(); }
  if (rel.startsWith('api/')) return send(503, '{"error":"down"}');
  if (rel === 'sw.js') return send(200, stamp(swSrc, S.build));
  if (rel === '') return send(200, stampHtml(html, S.build).html);
  if (scripts.has(rel)) return send(200, stampJs(fs.readFileSync(f, 'utf8'), S.build));
  fs.readFile(f, (e, d) => e ? send(404, '') : send(200, d));
});

(async () => {
  let pw; try { pw = require('playwright'); } catch (e) { console.log('SKIP: playwright is not installed here'); process.exit(1); }
  await new Promise(r => srv.listen(0, r));
  const at = 'http://localhost:' + srv.address().port, ICON = '/index.html';
  const run = async name => {
    const browser = await pw[name].launch(); S.build = 'aaaaaaa'; S.mode = 'up'; S.hops = 0;
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    /* A build's cache is whole and its worker is the one in charge. */
    const settled = async (page, b) => {
      for (const until = Date.now() + 40000; ; await new Promise(r => setTimeout(r, 100))) {
        const k = await page.evaluate(async () => { const c = navigator.serviceWorker.controller; return c && c.state === 'activated' ? (await caches.keys()).filter(k => /-(a{7}|b{7})$/.test(k)).map(k => k.slice(-7)) : []; }).catch(() => []);
        if (k.length === 1 && k[0] === b) return;
        ok(Date.now() < until, 'premise: build ' + b + ' is installed and in charge');
      }
    };
    const opens = async (where, b) => {
      const page = await ctx.newPage();
      try {
        const e = await page.goto(at + where, { timeout: 20000 }).then(() => '', e => String(e.message).split('\n')[0]);
        ok(!e, where + ' did not open: ' + e);
        await page.waitForFunction(b => typeof ST === 'object' && document.querySelector('#app, #view, main') && [...document.scripts].some(s => s.src.endsWith('?v=' + b)), b, { timeout: 15000 });
      } finally { await page.close(); }
    };
    const all = b => async () => { for (const w of [ICON, ICON + '?open=workout', '/?from=push', '/']) await opens(w, b); };
    let page = await ctx.newPage(); await page.goto(at + ICON); await settled(page, 'aaaaaaa'); await page.close();
    ok(S.hops > 0, 'premise: the host sent the icon’s address on');
    S.mode = 'gone';
    await t(name + ': after the first visit, no signal: the icon, a shortcut and a notification open the app', all('aaaaaaa'));
    S.mode = 'broken';
    await t(name + ': the site answering with an error opens the copy on the phone too', all('aaaaaaa'));
    S.mode = 'up'; S.build = 'bbbbbbb';
    page = await ctx.newPage(); await page.goto(at + '/'); await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
    /* The old worker hands over once it is idle. Under Playwright's debugger a Chromium worker that was answering a request
       at that moment never counts as idle, and the installed one waits for as long as the page is open (CI, 30 Dec: 40 s).
       Then the app is closed and opened again, as a person does; nothing the test claims below is asked any less. */
    const held = () => page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => !!r.waiting)).catch(() => false);
    for (let i = 0, n = 0; i < 100 && n < 30; i++) { n = await held() ? n + 1 : 0; await new Promise(r => setTimeout(r, 100)); }
    if (await held()) { await page.close(); page = await ctx.newPage(); await page.goto(at + '/'); }
    await settled(page, 'bbbbbbb'); await page.close();
    S.mode = 'gone';
    await t(name + ': right after an update, no signal: the same, and it is the new version', all('bbbbbbb'));
    await browser.close();
  };
  await run('chromium');
  if (fs.existsSync(pw.webkit.executablePath())) await run('webkit'); else console.log('(no WebKit here: Chromium only)');
  srv.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
