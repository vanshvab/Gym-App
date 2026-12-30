/* @serial: a new worker has thirty seconds to fetch every script and take over; beside three other browsers it did not (30 Dec)
   OVERHUMAN — a worker taking over does not start the page again unless it brings another version.

   Ivan, 24 Dec, a video from the iPhone (17 s, More): «Все поламано стрибає, миготить». The whole page started again at
   1.65, 4.05 and 16.7 s. The page reloaded on every controllerchange, and a browser may install the same worker again
   (WebKit compares the certificate and the address space, not only the code); each load then asks for a worker again.

   The real app in a real browser, stamped the way a deploy stamps it, over a server whose sw.js can change. The same
   build installed again is the same CACHE name in a file with other bytes: to the browser a new worker, to the person
   nothing new. WebKit runs too where Playwright has it. */
const http = require('http'), fs = require('fs'), path = require('path');
const { stamp, stampHtml, stampJs } = require('../scripts/stamp-sw.js');
const { SESSION } = require('./probe.js');
const PUB = path.join(__dirname, '..', 'public');
const TYPE = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++; } }
const is = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); };
const ok = (c, m) => { if (!c) throw new Error(m); };
const wait = ms => new Promise(r => setTimeout(r, ms));

/* The site: build id, how many times its worker was "signed anew", and which script it fails to give. */
const S = { build: 'aaaaaaa', anew: 0, broken: '', js: 0, pic: 0 };
const swSrc = fs.readFileSync(path.join(PUB, 'sw.js'), 'utf8'), html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
const scripts = new Set(stampHtml(html, 'x').files);
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), rel = u.pathname.replace(/^\//, '') || 'index.html', f = path.join(PUB, rel);
  const send = (code, body) => { r.writeHead(code, { 'content-type': TYPE[path.extname(rel)] || 'text/plain', 'cache-control': 'no-cache' }); r.end(body); };
  if (rel.startsWith('img/body/')) S.pic = Date.now();
  if (rel.startsWith('api/')) { r.writeHead(503, { 'content-type': 'application/json' }); return r.end('{"error":"down"}'); }
  if (rel === 'sw.js') return send(200, stamp(swSrc, S.build) + '\n/* signed anew ' + S.anew + ' */\n');
  if (rel === 'index.html') return send(200, stampHtml(html, S.build).html);
  if (scripts.has(rel)) { S.js++; if (rel === S.broken) return send(500, 'no'); return send(200, stampJs(fs.readFileSync(f, 'utf8'), S.build)); }
  fs.readFile(f, (e, d) => e ? send(404, '') : send(200, d));
});

(async () => {
  let pw; try { pw = require('playwright'); } catch (e) { console.log('SKIP: playwright is not installed here'); process.exit(1); }
  await new Promise(r => srv.listen(0, r));
  const URL0 = 'http://localhost:' + srv.address().port + '/';
  const run = async name => {
    const browser = await pw[name].launch(); S.build = 'aaaaaaa'; S.anew = 0; S.broken = ''; S.pic = 0;
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    let loads = 0; page.on('load', () => loads++);
    await page.addInitScript(() => { window.__took = 0; if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('controllerchange', () => { window.__took++; }); });
    await page.goto(URL0);
    await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 60000 });
    await page.evaluate(s => { CL().token = s.token; CL().user = s.user; CL().owner = s.user.id; ST.onboard = Object.assign(ST.onboard || {}, { done: true }); save(); }, SESSION);
    await page.reload(); await page.waitForFunction(() => typeof SWREG !== 'undefined' && SWREG && navigator.serviceWorker.controller, null, { timeout: 60000 });
    /* The page fetches the body pictures ahead a moment after it opens, through its worker, and the browser does not hand
       over from a worker that is still serving: the takeovers are asked for once the pictures are in. */
    for (const until = Date.now() + 30000; !(S.pic && Date.now() - S.pic > 1500);) { ok(Date.now() < until, 'premise: the pictures fetched ahead came'); await wait(100); }
    ok(await page.evaluate(() => /v=aaaaaaa/.test(document.querySelector('script[src*="js/app.js"]').src) && swSafe()), 'premise: the page is build aaaaaaa and may reload');
    loads = 0;
    /* The browser finds other bytes in sw.js, installs, and the worker takes over; then the page has time to act. */
    const takeover = async () => {
      const n = await page.evaluate(() => { const n = window.__took; SWREG.update().catch(() => {}); return n; });
      const until = Date.now() + 30000;
      while (Date.now() < until) { const k = await page.evaluate(() => window.__took).catch(() => -1); if (k > n || loads) break; await wait(50); }
      ok(loads || await page.evaluate(() => window.__took).catch(() => 0) > n, 'premise: the worker took over');
      await wait(1200);
    };
    const show = hidden => page.evaluate(h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, hidden).catch(() => {});
    const offer = () => page.evaluate(() => [...document.querySelectorAll('#island .iact')].filter(b => /Оновити|Update/.test(b.textContent)).length);
    const cached = () => page.evaluate(async () => { const ks = (await caches.keys()).filter(k => /-aaaaaaa$/.test(k)); const c = ks[0] && await caches.open(ks[0]); return c ? (await c.keys()).filter(r => /\.js\?v=/.test(r.url)).length : 0; });

    await t(name + ': the same build installed again does not start the page again', async () => {
      S.js = 0; S.anew++; await takeover();
      is(loads, 0, 'reloads'); is(await offer(), 0, 'an update offered that is none');
    });
    await t(name + ': and downloads no script, its cache is whole already', async () => is([S.js, await cached()], [0, scripts.size]));
    await t(name + ': three takeovers in a row, and put away between them: not one reload', async () => {
      for (let i = 0; i < 3; i++) { S.anew++; await takeover(); }
      await show(true); await wait(600); await show(false); await wait(600);
      is(loads, 0, 'reloads');
    });
    await t(name + ': the same build installed again with the server failing keeps every script the app runs from', async () => {
      const gone = [...scripts][5]; S.broken = gone; S.anew++;
      await page.evaluate(async g => { const k = (await caches.keys()).find(x => /-aaaaaaa$/.test(x)); await (await caches.open(k)).delete('./' + g + '?v=aaaaaaa'); }, gone);
      is(await cached(), scripts.size - 1, 'premise: one is missing');
      S.js = 0; await page.evaluate(() => SWREG.update().catch(() => {})); await wait(2500);
      ok(S.js >= 1, 'premise: the missing one was asked for');
      is([await cached(), loads], [scripts.size - 1, 0]); S.broken = '';
    });
    await t(name + ': a new build is offered while the app is looked at, and starts by itself once when it is put away', async () => {
      S.build = 'bbbbbbb'; await takeover();
      is([loads, await offer()], [0, 1], 'under the person’s eyes');
      await show(true); await page.waitForFunction(() => /v=bbbbbbb/.test((document.querySelector('script[src*="js/app.js"]') || {}).src), null, { timeout: 30000 });
      await page.waitForFunction(() => typeof SWREG !== 'undefined' && SWREG); await wait(1500);
      is(loads, 1, 'reloads');
      for (let i = 0; i < 2; i++) { S.anew++; await takeover(); }
      await show(true); await wait(500);
      is(loads, 1, 'reloads after it');
    });
    await t(name + ': one build never reloads the page by itself twice; the button stays', async () => {
      await show(false); loads = 0;
      await page.evaluate(() => { sessionStorage.setItem('overhuman.swreload', JSON.stringify(['ccccccc'])); swTook('ccccccc'); });
      await show(true); await wait(800); await show(false); await wait(800);
      is([loads, await offer()], [0, 1]);
    });
    await t(name + ': a worker that gives no answer reloads nothing', async () => {
      await page.evaluate(() => { SWNEW = null; swTook(null); }); await show(true); await wait(500); is(loads, 0);
    });
    await browser.close();
  };
  await run('chromium');
  if (fs.existsSync(pw.webkit.executablePath())) await run('webkit'); else console.log('(no WebKit here: Chromium only)');
  srv.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
