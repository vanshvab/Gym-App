/* «No name» after signing in with Google and Apple, and the address of another account under it (Ivan, 24 Dec, on his
   iPhone). The running app (test/probe.js) against the real Worker (test/worker-harness.js).

   What is expected: the account's name fills an empty profile and never replaces one the person typed, on this phone or
   another; it is not counted as the half-yearly change of name; Settings shows the account's own address.

     node test/signin-name.test.js                                                                            */
const { boot } = require('./probe.js'), H = require('./worker-harness.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++; } }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); }
(async () => {
  const W = await H.boot({ env: { RESEND_API_KEY: 're', MAIL_FROM: 'x@y.no' } }), { issueExchange } = await import('../worker/oauth.js');
  const phone = async (typed) => {
    const P = await boot({ lang: 'en', seed: 'none', session: false, wire: pg => pg.route('**/api/**', async r => { const q = r.request(), u = new URL(q.url()), init = { method: q.method(), headers: q.headers() }, b = q.postDataBuffer();
      if (b != null && init.method !== 'GET') init.body = b;
      const s = await W.fetchRaw(new Request('https://overhuman.app' + u.pathname + u.search, init)), h = {}; s.headers.forEach((v, k) => { h[k] = v; });
      await r.fulfill({ status: s.status, headers: h, body: Buffer.from(await s.arrayBuffer()) }); }) });
    if (!P) { console.log('SKIP: playwright is not installed here'); process.exit(1); }
    P.signIn = async u => { const code = await issueExchange(W.env, u.id);
      await P.page.evaluate(async ([code, typed]) => { if (typed) { CL().email = typed; save(); } authLanded(await api('auth/exchange', { method: 'POST', body: { code } })); }, [code, typed]);
      await P.page.waitForFunction(() => CL().rev > 0 && !SYNCING && !CL().named, null, { timeout: 10000 }); };
    P.me = () => P.page.evaluate(() => [ST.profile.name, ST.profile.nameAt || null, CL().email]);
    return P; };
  const u = W.user('ola', 'Ola Nordmann');
  await t('the account has a name, the profile has none: Settings shows it, with the account’s own address', async () => {
    const P = await phone('typed-here@example.no'); await P.signIn(u);
    is(await P.me(), ['Ola Nordmann', null, 'ola@example.no']);
    is(await P.page.evaluate(() => { TAB = 'me'; NAV = []; go('setId'); const s = document.querySelector('.st-hero').innerText; return [/Ola Nordmann/.test(s), /No name/.test(s), /ola@example\.no/.test(s), /typed-here/.test(s)]; }), [true, false, true, false]);
    /* and then the person's own word for it, which travels */
    await P.page.evaluate(async () => { ST.profile.name = 'Olli'; save(); await syncNow(false); }); is(P.errors, []); await P.close(); });
  await t('a name typed on another phone wins over the account’s', async () => { const P = await phone(); await P.signIn(u); is((await P.me())[0], 'Olli'); await P.close(); });
  await t('a name typed on this phone before signing in is not replaced', async () => {
    const v = W.user('kari', 'Kari From Google'), P = await phone(); await P.page.evaluate(() => { ST.profile.name = 'Kaisa'; save(); }); await P.signIn(v); is((await P.me())[0], 'Kaisa'); await P.close(); });
  await t('no name anywhere: the profile stays empty, never the nickname', async () => {
    const v = W.user('per'); W.DB.db.prepare('UPDATE users SET name = NULL WHERE id = ?').run(v.id); const P = await phone(); await P.signIn(v); is((await P.me())[0] || '', ''); await P.close(); });
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
