/* OVERHUMAN — connecting Claude on a device that already has the app opens the question, not a dark empty screen.

   Ivan, 27 Dec: he added OVERHUMAN to Claude as a custom connector, a dark screen opened and nothing else, and Claude
   said "not connected". Claude sends the browser to /oauth/authorize, which the Worker answers with a redirect to
   /?claude=<id> (worker/mcp.js mcpAuthorize). The app's service worker took that page load for one of the app's own: it
   followed the redirect itself and gave the page back under the address /oauth/authorize, so the scripts were looked for
   in /oauth/js/… and the request id never reached the app. A browser that had never opened the app connected fine.

   The real app and its real service worker; the server does what the live one does with these addresses: the redirect
   above, and index.html for any path it does not know (wrangler.toml, not_found_handling). */
const http = require('http'), fs = require('fs'), path = require('path');
const PUB = path.join(__dirname, '..', 'public');
const { SESSION } = require('./probe.js');
const TYPE = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
const ID = 'abcdef0123456789abcdef0123456789';
const AUTH = '/oauth/authorize?response_type=code&client_id=c_1&redirect_uri=https%3A%2F%2Fclaude.ai%2Fapi%2Fmcp%2Fauth_callback&code_challenge_method=S256&state=s1';
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + String(e && e.message).split('\n')[0]); fail++; } }
const ok = (c, m) => { if (!c) throw new Error(m); };

const asked = [];
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), p = u.pathname;
  const send = (code, body, type, more) => { r.writeHead(code, Object.assign({ 'content-type': type, 'cache-control': 'no-cache' }, more)); r.end(body); };
  if (p === '/oauth/authorize') return send(302, '', 'text/plain', { location: '/?claude=' + ID });
  if (p === '/.well-known/oauth-authorization-server' || p === '/mcp') return send(200, '{"from":"server"}', 'application/json');
  if (p === '/api/claude/request') { asked.push(u.searchParams.get('id')); return send(200, '{"client":"Claude","host":"claude.ai","local":false}', 'application/json'); }
  if (p === '/api/auth/google/start') return send(302, '', 'text/plain', { location: '/?signin=' + 'c0de'.repeat(8) });
  if (p === '/api/auth/exchange') return send(200, JSON.stringify(SESSION), 'application/json');
  if (p.startsWith('/api/')) return send(503, '{"error":"down"}', 'application/json');
  const f = path.join(PUB, p === '/' ? 'index.html' : p);
  fs.readFile(f, (e, d) => e ? send(200, fs.readFileSync(path.join(PUB, 'index.html')), 'text/html') : send(200, d, TYPE[path.extname(f)] || 'text/plain'));
});

(async () => {
  let pw; try { pw = require('playwright'); } catch (e) { console.log('SKIP: playwright is not installed here'); process.exit(1); }
  await new Promise(r => srv.listen(0, r));
  const at = 'http://localhost:' + srv.address().port;
  const run = async name => {
    const browser = await pw[name].launch(), ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const home = await ctx.newPage(); await home.goto(at + '/');
    await home.waitForFunction(() => navigator.serviceWorker.controller && navigator.serviceWorker.controller.state === 'activated', null, { timeout: 40000 });
    /* signed in, past the first run, as the app itself keeps it */
    await home.evaluate(s => { authKeep(s); ST.onboarded = true; save(); }, SESSION);
    await home.close();
    await t(name + ': the app is on this device, Claude opens its sign-in: the question is on the screen', async () => {
      asked.length = 0;
      const page = await ctx.newPage(), bad = [];
      page.on('pageerror', e => bad.push(e.message));
      await page.goto(at + AUTH);
      ok(new URL(page.url()).pathname === '/', 'the page stayed at ' + new URL(page.url()).pathname + ' (' + bad.length + ' script errors): the dark screen');
      await page.waitForSelector('.k-screen button[onclick^="claudeDecide"][onclick$="true)"]', { timeout: 15000 });
      ok(asked.includes(ID), 'the app asked the server about another request: ' + asked);
      await page.close();
    });
    await t(name + ': the other addresses of the connector are the server’s too', async () => {
      const page = await ctx.newPage(); await page.goto(at + '/');
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      const kept = await page.evaluate(async () => { for (const p of ['/mcp', '/.well-known/oauth-authorization-server']) await (await fetch(p)).text();
        await new Promise(r => setTimeout(r, 300)); const out = [];
        for (const k of await caches.keys()) for (const q of await (await caches.open(k)).keys()) if (/\/(mcp|oauth|\.well-known)/.test(new URL(q.url).pathname)) out.push(q.url);
        return out; });
      ok(!kept.length, 'kept on the device: ' + kept.length + ', first ' + kept[0]);
      await page.close();
    });
    /* Nobody is signed in in this browser: the question waits behind the sign-in, and Google's page loads the app anew. */
    await t(name + ': signed out: after signing in with Google the question is still there, and only for its ten minutes', async () => {
      const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await c2.newPage();
      await page.goto(at + '/'); await page.evaluate(() => { ST.onboarded = true; ST.settings.lang = 'en'; save(); });
      const signIn = async () => { await page.waitForFunction(() => !location.search && document.querySelector('.signin'), null, { timeout: 15000 });
        await page.evaluate(() => authGoogle()); await page.waitForFunction(() => typeof signedIn === 'function' && signedIn() && !location.search && !document.querySelector('.signin'), null, { timeout: 15000 }); };
      await page.goto(at + AUTH); await signIn();
      await page.waitForSelector('.k-screen button[onclick^="claudeDecide"][onclick$="true)"]', { timeout: 10000 });
      await page.evaluate(() => { authForget(); NAV = []; render(); });
      await page.goto(at + AUTH);
      await page.waitForFunction(() => !location.search && localStorage.getItem('overhuman.claudeask'), null, { timeout: 15000 });
      await page.evaluate(() => { const k = 'overhuman.claudeask', o = JSON.parse(localStorage.getItem(k)); o.at -= 11 * 60000; localStorage.setItem(k, JSON.stringify(o)); });
      await signIn(); await page.waitForTimeout(1000);
      ok(!await page.evaluate(() => NAV.some(x => x.screen === 'claude')), 'a request long gone was asked again');
      await c2.close();
    });
    await browser.close();
  };
  await run('chromium');
  if (fs.existsSync(pw.webkit.executablePath())) await run('webkit'); else console.log('(no WebKit here: Chromium only)');
  srv.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
