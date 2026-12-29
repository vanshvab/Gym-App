/* «Уже маєш акаунт?» (Ivan, 24 Dec): a second account is never made in silence. Apple or Google gives an address no account
   has; the person says whether they have one, and only then is anything made. "Yes" adds the new way in to the account they
   signed in to, and to no other. The real Worker (test/worker-harness.js), a stood-in Apple and Google, and the running
   app (test/probe.js).

   What is expected follows from Ivan's words: nothing before the answer; one account after "yes"; what was filled stays.

     node test/signin-have-account.test.js                                                                     */
const { boot } = require('./probe.js'), H = require('./worker-harness.js'), { apple, WEB_SECRETS, SECRETS, ISS } = require('./apple-stand.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++; } }
function ok(c, m) { if (!c) throw new Error(m || 'not true'); }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); }
const SITE = 'https://overhuman.app', OLD = 'ola@example.no', HIDDEN = 'ep9ks2tnph@privaterelay.appleid.com', GMAIL = 'ola.other@example.no', DOB = { bday: '1990-05-01' };      // a new account needs a date of birth (test/adults-only.test.js)

async function world(env) {
  const A = apple(), G = { sub: 'g1', email: GMAIL, name: 'Ola Google' }, mail = {}, b = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const net = async (u, i) => { u = String(u);
    if (u.includes('api.resend.com')) { const m = JSON.parse(i.body); mail.last = (m.text || m.html).match(/\b\d{6}\b/)[0]; return new Response('{"id":"1"}'); }
    if (u === 'https://oauth2.googleapis.com/token') return new Response(JSON.stringify({ id_token: 'e30.' + b({ iss: 'https://accounts.google.com', aud: 'gid', exp: Date.now() / 1000 + 3600, sub: G.sub, email: G.email, email_verified: true, name: G.name }) + '.x' }));
    return A.net(u, i); };
  const W = await H.boot({ net, env: Object.assign({}, WEB_SECRETS, { GOOGLE_CLIENT_ID: 'gid', GOOGLE_CLIENT_SECRET: 'gs', RESEND_API_KEY: 're', MAIL_FROM: 'x@y.no' }, env) });
  Object.assign(W, { A, G, mail, q: (s, ...a) => W.DB.db.prepare(s).all(...a), n: x => W.DB.db.prepare('SELECT COUNT(*) n FROM ' + x).get().n });
  /* A browser: its own cookies, kept as it would keep them. */
  W.browser = () => { const jar = {}, B = { jar, set: [] };
    B.raw = async (p, o) => { o = o || {}; const c = Object.entries(jar).map(([k, v]) => k + '=' + v).join('; ');
      const r = await W.fetchRaw(new Request(SITE + p, Object.assign({}, o, { headers: Object.assign({}, o.headers, c ? { cookie: c } : {}) })));
      for (const s of r.headers.getSetCookie()) { B.set.push(s); const [k, v] = s.split(';')[0].split('='); if (/Max-Age=0/.test(s)) delete jar[k]; else jar[k] = v; } return r; };
    B.call = async (p, body, tok) => { const r = await B.raw('/api/' + p, { method: 'POST', body: JSON.stringify(body || {}), headers: Object.assign({ 'content-type': 'application/json' }, tok ? { authorization: 'Bearer ' + tok } : {}) }); return { status: r.status, data: await r.json() }; };
    B.google = async ask => { const r = await B.raw('/api/auth/google/start' + (ask === false ? '' : '?ask=1')); return (await B.raw('/api/auth/google/callback?code=c&state=' + new URL(r.headers.get('location')).searchParams.get('state'))).headers.get('location'); };
    B.apple = async (sub, email, ask) => { const r = await B.raw('/api/auth/apple/start' + (ask === false ? '' : '?ask=1')); return (await B.raw('/api/auth/apple/callback', { method: 'POST', body: A.page(r.headers.get('location'), sub, { email }, { form: { user: JSON.stringify({ name: { firstName: 'Ola', lastName: 'Apple' } }) } }), headers: { 'content-type': 'application/x-www-form-urlencoded', origin: ISS } })).headers.get('location'); };
    B.letter = async (email, have) => { await B.call('auth/request', { email }); const r = await B.call('auth/verify', { email, code: mail.last, have, date: 1 }); return r.data.fresh ? B.call('auth/new', { key: r.data.key, ...DOB }) : r; };
    B.trade = to => B.call('auth/exchange', { code: new URL(to).searchParams.get('signin') });
    return B; };
  return W; }

(async () => {
  for (const [way, go] of [['apple', B => B.apple('a1', HIDDEN)], ['google', B => B.google()]]) {
    await t(way + ' with an address nobody has: nothing is made, the key to it is only in a cookie no script reads', async () => {
      const W = await world(), B = W.browser(); is(await go(B), SITE + '/?signin_new=' + way);
      is([W.n('users'), W.n('identities'), W.n('sessions'), W.n('oauth_new')], [0, 0, 0, 1]);
      const c = B.set.find(s => s.startsWith('__Secure-oh_new=')); ok(/=[0-9a-f]{64}; Path=\/api\/auth; Max-Age=1800; HttpOnly; Secure; SameSite=Lax$/.test(c), c);
      ok(!JSON.stringify(W.q('SELECT * FROM oauth_new')).includes(B.jar['__Secure-oh_new']), 'the key is readable in the database'); });
    await t(way + ', "no, a new one": one account with the name given, once, and the next sign-in opens it with no question', async () => {
      const W = await world(), B = W.browser(); await go(B); const both = await Promise.all([B.call('auth/new', DOB), B.call('auth/new', DOB)]);
      is(both.map(r => r.status).sort(), [200, 409]); const r = both.find(x => x.status === 200).data; is([r.via, r.named, r.email], [way, way === 'apple' ? 'Ola Apple' : 'Ola Google', way === 'apple' ? HIDDEN : GMAIL]);
      is([W.n('users'), W.n('identities'), W.n('oauth_new')], [1, 1, 0]); ok(/\?signin=[0-9a-f]+$/.test(await go(B)), 'asked again'); is(W.n('users'), 1); });
    await t(way + ', "yes": the new way is added to the account signed in to, its name stays, and it opens it from then on', async () => {
      const W = await world(), B = W.browser(), me = (await B.letter(OLD)).data; W.DB.db.prepare("UPDATE users SET name = 'Olli'").run();
      await go(B); is(W.n('users'), 1); const old = (await B.letter(OLD, true)).data; is(old.user.id, me.user.id);
      const l = await B.call('auth/link', {}, old.token); is([l.status, l.data.via, l.data.named], [200, way, 'Olli']);
      is([W.n('users'), W.n('identities'), W.n('oauth_new')], [1, 1, 0]); is((await W.browser().trade(await go(W.browser()))).data.user.id, me.user.id); });
  }
  await t('the name of the new way fills an account that never had one, and not one whose name was taken off', async () => {
    for (const [name, want] of [[null, 'Ola Apple'], ['', '']]) { const W = await world(), B = W.browser(), me = (await B.letter(OLD)).data; W.DB.db.prepare('UPDATE users SET name = ?').run(name); await B.apple('a1', HIDDEN); is((await B.call('auth/link', {}, me.token)).data.named, want); } });
  await t('"yes" and an address with no account: no second account, and the way in still waits', async () => {
    const W = await world(), B = W.browser(); await B.apple('a1', HIDDEN); const r = await B.letter('typo@example.no', true); is([r.status, r.data], [409, { error: 'link.none' }]); is([W.n('users'), W.n('oauth_new')], [0, 1]);
    is((await B.letter(OLD)).status, 200, 'the plain letter still makes one'); is(W.n('users'), 1); });
  await t('a stranger’s way in is never added to a person’s account: not by a link, not without the session, not from another browser', async () => {
    const W = await world(), evil = W.browser(), B = W.browser(), me = (await B.letter(OLD)).data; const to = await evil.google();
    await B.raw('/' + new URL(to).search); is((await B.call('auth/link', {}, me.token)).data, { error: 'link.gone' }); is((await evil.call('auth/link')).status, 401); is(W.n('identities'), 0); });
  await t('half an hour later it is over: nothing made, nothing added, and the access is given back to Apple', async () => {
    const W = await world(), B = W.browser(), me = (await B.letter(OLD)).data; await B.apple('a1', HIDDEN); const { appleSweep } = await import('../worker/apple.js'), { oauthSweep } = await import('../worker/oauth.js');
    await appleSweep(W.env); is(W.A.revoked, [], 'taken back while the person was still answering');
    W.DB.db.prepare('UPDATE oauth_new SET expires_at = 1').run(); W.DB.db.prepare('UPDATE apple_tokens SET gone_at = ?').run(Date.now() - 1);
    is((await B.call('auth/new', DOB)).data, { error: 'link.gone' }); is((await B.call('auth/link', {}, me.token)).status, 409);
    W.A.down.api = true; await appleSweep(W.env).catch(() => {}); is(W.q('SELECT subject FROM apple_tokens').map(r => r.subject), [null], 'Apple is down, and whose key it was is still kept'); W.A.down.api = false; await appleSweep(W.env); await oauthSweep(W.env);
    is([W.A.revoked.length, W.n('apple_tokens'), W.n('oauth_new'), W.n('users'), W.n('identities')], [1, 0, 0, 1, 0]); });
  await t('after an answer Apple’s access belongs to the account and is not taken back', async () => {
    for (const yes of [true, false]) { const W = await world(), B = W.browser(), me = (await B.letter(OLD)).data; await B.apple('a1', HIDDEN); await B.call(yes ? 'auth/link' : 'auth/new', DOB, yes ? me.token : ''); const { appleSweep } = await import('../worker/apple.js'); await appleSweep(W.env);
      is(W.A.revoked, []); is(W.q('SELECT user_id, gone_at FROM apple_tokens').map(r => [!!r.user_id, r.gone_at, (r.user_id === me.user.id) === yes]), [[true, null, true]]); } });
  await t('the same Apple already added elsewhere meanwhile: refused, and stays where it is', async () => {
    const W = await world(), B = W.browser(), C = W.browser(), me = (await B.letter(OLD)).data; await B.apple('a1', HIDDEN); await C.apple('a1', HIDDEN); const other = (await C.call('auth/new', DOB)).data.user.id;
    is((await B.call('auth/link', {}, me.token)).data, { error: 'link.taken' }); is(W.q('SELECT user_id FROM identities').map(r => r.user_id), [other]); });
  await t('an address an account has opens it with no question; an older copy of the app that cannot ask gets no account in silence either', async () => {
    const W = await world(), B = W.browser(), me = (await B.letter(OLD)).data; is((await B.trade(await B.apple('a1', OLD))).data.user.id, me.user.id); is(W.n('oauth_new'), 0);
    is(await B.google(false), SITE + '/?signin_new=google'); is([W.n('users'), W.n('oauth_new')], [1, 1]); });
  await t('the App Store app: the same question, in the answer to Apple’s sheet', async () => {
    const W = await world(SECRETS), B = W.browser(), N = (await B.call('auth/apple/nonce', { ask: 1 })).data; W.A.codes.c = 'a1';
    const r = await B.call('auth/apple', { id: N.id, token: W.A.jwt(W.A.id('a1', N.nonce, { email: HIDDEN })), code: 'c' }); is([r.status, r.data.fresh, W.n('users'), B.set.length], [200, 'apple', 0, 0]);
    is((await B.call('auth/new', { key: 'x', ...DOB })).status, 409); is((await B.call('auth/new', { key: r.data.key, ...DOB })).data.via, 'apple'); });

  /* ---------- the app ---------- */
  async function phone(W, lang) { const B = W.browser(), SE = { viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true };
    const P = await boot({ lang, seed: 'none', session: false, page: SE, wire: async pg => { await pg.route('**/api/**', async r => { const q = r.request(), u = new URL(q.url()), d = q.postDataBuffer(), h = q.headers(), out = {}; delete h.cookie;
      const s = await B.raw(u.pathname + u.search, Object.assign({ method: q.method(), headers: h }, d != null && q.method() !== 'GET' ? { body: d } : {})); s.headers.forEach((v, k) => { if (k !== 'set-cookie') out[k] = v; }); await r.fulfill({ status: s.status, headers: out, body: Buffer.from(await s.arrayBuffer()) }); }); } });
    if (!P) { console.log('SKIP: playwright is not installed here'); process.exit(1); }
    P.B = B; P.land = async to => { await P.page.evaluate(s => { history.replaceState(null, '', '/' + s); return authLanding(); }, new URL(to).search); };
    P.sees = () => P.page.evaluate(() => ({ h: document.querySelector('.signin h1')?.innerText, btns: [...document.querySelectorAll('.signin .k-btn')].map(b => b.innerText.trim() || b.getAttribute('aria-label')), field: !!document.querySelector('.signin #au_mail'), fits: document.querySelector('.signin') ? document.querySelector('.signin').scrollHeight <= innerHeight + 1 : null }));
    return P; }
  const APPLE_TXT = { en: ['Already have an account?', ['Yes, sign in to it', 'No, create a new one'], 'Sign in to your account', ['Send code', 'Sign in with Google', 'Back'], 'Apple added to your account'],
    uk: ['Уже маєш акаунт?', ['Так, увійти в нього', 'Ні, створити новий'], 'Увійди у свій акаунт', ['Надіслати код', 'Увійти через Google', 'Назад'], 'Apple додано до твого акаунта'] };
  for (const lang of ['en', 'uk']) await t(lang + ': the two screens as agreed, on an iPhone SE; the letter’s code opens the old account and Apple is added to it', async () => {
    const W = await world(), P = await phone(W, lang), p = P.page, [h1, b1, h2, b2, said] = APPLE_TXT[lang]; await W.browser().letter(OLD);
    await P.land(await P.B.apple('a1', HIDDEN)); is(await P.sees(), { h: h1, btns: b1, field: false, fits: true }); is(await p.evaluate(() => location.search), '');
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/have-1-' + lang + '.png' });
    await p.click('.signin .k-btn.primary'); is(await P.sees(), { h: h2, btns: b2, field: true, fits: true }); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/have-2-' + lang + '.png' });
    await p.click('.signin .k-btn:not(.primary):not(.signin-way)'); is((await P.sees()).h, h1, 'Back'); await p.click('.signin .k-btn.primary');
    await p.reload(); await p.waitForSelector('.signin #au_mail'); is((await P.sees()).h, h2, 'iOS stopped the app');
    await p.evaluate(() => { window.__say = []; const o = toast; toast = (m, x) => { __say.push(m); return o(m, x); }; });
    await p.fill('#au_mail', OLD); await p.click('#au_go'); await p.waitForSelector('#au_code'); await p.fill('#au_code', W.mail.last); await p.waitForFunction(() => signedIn()); await p.waitForFunction(x => __say.includes(x), said, { timeout: 8000 });
    is([W.n('users'), W.n('identities'), await p.evaluate(() => CL().fresh)], [1, 1, false]); is(P.errors, []); await P.close(); });
  await t('the phone, "no": one new account and in; the phone, "yes" with a mistyped address: says so, makes none', async () => {
    const W = await world(), P = await phone(W, 'en'), p = P.page; await P.land(await P.B.google()); await p.click('.signin .k-btn.primary'); await p.fill('#au_mail', 'typo@example.no'); await p.click('#au_go'); await p.waitForSelector('#au_code'); await p.fill('#au_code', W.mail.last);
    await p.waitForFunction(() => /No account has this email/.test(document.querySelector('#au_msg').textContent)); is(W.n('users'), 0);
    await p.evaluate(() => freshStep('ask')); await p.click('#au_new'); await P.birthday(); await p.waitForFunction(() => signedIn()); is([W.n('users'), W.n('identities')], [1, 1]); is(P.errors, []); await P.close(); });
  await t('"yes", then the other provider: Google opens the old account and Apple is added', async () => {
    const W = await world(), P = await phone(W, 'en'), p = P.page, G0 = W.browser(), old = (await G0.google(), await G0.call('auth/new', DOB)).data.user.id; await P.land(await P.B.apple('a1', HIDDEN)); await p.click('.signin .k-btn.primary');
    await P.land(await P.B.google()); await p.waitForFunction(() => signedIn()); await p.waitForFunction(() => !LANDING, null, { timeout: 8000 }); is(W.q('SELECT provider, user_id FROM identities ORDER BY provider').map(r => [r.provider, r.user_id]), [['apple', old], ['google', old]]); is(W.n('users'), 1); await P.close(); });
  await t('the time ran out before "no": back to the form with the reason; a link with no provider behind it opens nothing', async () => {
    const W = await world(), P = await phone(W, 'en'), p = P.page; await P.land(SITE + '/?signin_new=evil'); ok((await P.sees()).field, 'a made-up provider'); await P.land(SITE + '/?signin_new=google'); await p.click('#au_new'); await P.birthday();
    await p.waitForSelector('.signin #au_mail'); is([await p.innerText('#au_msg'), W.n('users')], ['That took a while, so please sign in once more', 0]); await P.close(); });

  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
