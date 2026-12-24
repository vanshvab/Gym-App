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
  const PIC = require('fs').readFileSync(__dirname + '/fixtures/avatar-256.jpg'), G = 'https://lh3.googleusercontent.com/a/one=s256-c';
  let google = () => new Response(PIC, { headers: { 'content-type': 'image/jpeg' } }), asked = [];
  const W = await H.boot({ env: { RESEND_API_KEY: 're', MAIL_FROM: 'x@y.no' }, net: async (url) => { asked.push(String(url)); return google(); } }), { issueExchange } = await import('../worker/oauth.js');
  const phone = async (typed) => {
    const P = await boot({ lang: 'en', seed: 'none', session: false, wire: pg => pg.route('**/api/**', async r => { const q = r.request(), u = new URL(q.url()), init = { method: q.method(), headers: q.headers() }, b = q.postDataBuffer();
      if (b != null && init.method !== 'GET') init.body = b;
      const s = await W.fetchRaw(new Request('https://overhuman.app' + u.pathname + u.search, init)), h = {}; s.headers.forEach((v, k) => { h[k] = v; });
      await r.fulfill({ status: s.status, headers: h, body: Buffer.from(await s.arrayBuffer()) }); }) });
    if (!P) { console.log('SKIP: playwright is not installed here'); process.exit(1); }
    P.signIn = async (u, from) => { const code = await issueExchange(W.env, u.id, from);
      await P.page.evaluate(async ([code, typed]) => { if (typed) { CL().email = typed; save(); } authLanded(await api('auth/exchange', { method: 'POST', body: { code } })); }, [code, typed]);
      await P.page.waitForFunction(() => CL().rev > 0 && !SYNCING && !CL().named, null, { timeout: 10000 }); };
    P.me = () => P.page.evaluate(() => [ST.profile.name, ST.profile.nameAt || null, CL().email]);
    return P; };
  const FROM = { via: 'google', photo: G }, photo = P => P.page.evaluate(() => [ST.profile.avatar || '', ST.profile.avaIn || '']),
    note = P => P.page.waitForSelector('#island .iact', { timeout: 15000 }).then(() => P.page.evaluate(() => document.querySelector('#island .itext').innerText));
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
  await t('Google’s photo and name go into an empty profile, said once; taken off, the photo never comes back by itself', async () => {
    const v = W.user('ida', 'Ida Berg'), P = await phone(); asked = []; await P.signIn(v, FROM);
    is(await note(P), 'Name and photo taken from Google.');
    const [a, mark] = await photo(P); is(a === 'data:image/jpeg;base64,' + PIC.toString('base64'), true, 'our copy'); is(!!mark, true); is(asked, [G], 'asked of Google once');
    is(W.DB.db.prepare('SELECT COUNT(*) n FROM oauth_exchange WHERE photo IS NOT NULL').get().n, 0, 'address kept');
    await P.page.evaluate(async () => { ST.profile.avatar = null; save(); await syncNow(false); });
    await P.signIn(v, FROM); await P.page.waitForTimeout(800); is((await photo(P))[0], '', 'same phone');
    const Q = await phone(); await Q.signIn(v, FROM); await Q.page.waitForTimeout(800); is((await photo(Q))[0], '', 'another phone'); is(asked.length, 1); is(P.errors.concat(Q.errors), []); await Q.close(); await P.close(); });
  await t('a photo or an animal the person chose stays', async () => {
    const v = W.user('liv', 'Liv'), P = await phone(); asked = []; await P.page.evaluate(() => { ST.profile.avatar = 'data:image/jpeg;base64,AAAA'; save(); }); await P.signIn(v, FROM); await P.page.waitForTimeout(800);
    is((await photo(P)), ['data:image/jpeg;base64,AAAA', '']); await P.close();
    const w = W.user('lene', 'Lene'), Q = await phone(), lion = await Q.page.evaluate(async () => { const b = new Uint8Array(await (await fetch('/img/ava/lion.jpg')).arrayBuffer()); let s = ''; b.forEach(x => { s += String.fromCharCode(x); }); ST.profile.avatar = 'data:image/jpeg;base64,' + btoa(s); save(); return [ST.profile.avatar, avaIsReady(ST.profile.avatar)]; });
    is(lion[1], true, 'one of our animals'); await Q.signIn(w, FROM); await Q.page.waitForTimeout(800); is((await photo(Q))[0] === lion[0], true); is(asked, []); await Q.close(); });
  await t('Google’s picture is missing, not a JPEG, too big or slow to answer: the sign-in goes on and the name is there', async () => {
    let n = 0; for (const g of [() => new Response('', { status: 404 }), () => new Response(Buffer.from('<svg/>')), () => new Response(Buffer.alloc(70000, 1)), () => { throw new Error('down'); }]) {
      google = g; const v = W.user('odd' + (++n), 'Odd'), P = await phone(); await P.signIn(v, FROM); is(await note(P), 'Name taken from Google.', 'case ' + n); is(await photo(P), ['', '']); is(P.errors, []); await P.close(); }
    google = () => new Response(PIC); });
  await t('refused by the server’s check: the photo nobody chose goes without a word', async () => {
    const v = W.user('una', 'Una'), P = await phone(); await P.page.route('**/api/avatar', r => r.fulfill({ status: r.request().method() === 'POST' ? 422 : 200, contentType: 'application/json', body: '{"code":"photo.blocked","error":"photo.blocked"}' }));
    await P.page.evaluate(() => { photoCheck = async () => ({ verdict: 'skip' }); });   // the phone's own model: test/avatar-friends.test.js
    await P.signIn(v, FROM); await P.page.waitForFunction(() => ST.profile.avaIn && !ST.profile.avatar, null, { timeout: 15000 }); is(await P.page.evaluate(() => !!document.querySelector('#scrim.on, #scrim.show, #scrim .sheet')), false); await P.close(); });
  await t('until the account’s copy is here the profile says it is loading, then asks for the name', async () => {
    const v = W.user('tor'); W.DB.db.prepare('UPDATE users SET name = NULL WHERE id = ?').run(v.id); const P = await phone(); let go; const wait = new Promise(f => { go = f; });
    await P.page.route('**/api/state', async r => { await wait; await r.fallback(); });
    const code = await issueExchange(W.env, v.id); await P.page.evaluate(async code => { authLanded(await api('auth/exchange', { method: 'POST', body: { code } })); TAB = 'me'; NAV = []; syncNow(true); window.go('setId'); }, code);
    const hero = () => P.page.evaluate(() => [document.querySelector('.st-hero').innerText.includes('Loading your profile'), !!document.querySelector('#p_n')]);
    is(await hero(), [true, false]); go(); await P.page.waitForSelector('#p_n', { timeout: 10000 });
    is(await P.page.evaluate(() => { const b = [...document.querySelectorAll('.st-hero button')].find(x => x.textContent === 'What’s your name?'); b.click(); return document.activeElement.id; }), 'p_n'); await P.close(); });
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
