/* Sign in with Apple (worker/apple.js; Ivan, 24 Dec: «виправляй все», the audit's point 3; App Review Guideline 4.8), through the
   real Worker and schema (test/worker-harness.js).

   Apple's side is test/apple-stand.js.
   What is expected follows from Apple's five checks and from the rule Google already has: Apple's id first, then an
   address only when it is verified.

     node test/worker-apple.test.js                                                                            */
const { boot } = require('./worker-harness.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++; } }
function ok(c, m) { if (!c) throw new Error(m || 'not true'); }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); }

const { apple, rsa, sec, SECRETS, WEB_SECRETS, PEM, CLIENT, WEB, ISS } = require('./apple-stand.js');

async function stand(env) { const A = apple(), W = await boot({ net: A.net, env: Object.assign({}, SECRETS, { RESEND_API_KEY: 're_test', MAIL_FROM: 'x@y.no' }, env) }); let n = 0;
  /* What the phone does: a nonce, Apple's sheet, the answer. `x` changes the token's claims, `o` how it is signed or sent. */
  W.signIn = async (sub, x, o) => { o = o || {}; const N = (await W.call('POST', 'auth/apple/nonce', { ask: 1 })).data, code = 'c' + (++n); A.codes[code] = o.codeOf || sub;
    return W.join(W.call('POST', 'auth/apple', Object.assign({ id: N.id, token: A.jwt(A.id(sub, N.nonce, x), o), code }, o.body))); };
  /* The website: away to Apple's page, and its form back as the browser sends it. */
  W.go = async () => { const r = await W.fetchRaw(new Request('https://overhuman.app/api/auth/apple/start')); return { r, to: r.headers.get('location'), set: r.headers.get('set-cookie') || '', cookie: (r.headers.get('set-cookie') || '').split(';')[0] }; };
  W.form = async (body, cookie) => { const r = await W.fetchRaw(new Request('https://overhuman.app/api/auth/apple/callback', { method: 'POST', body, headers: Object.assign({ 'content-type': 'application/x-www-form-urlencoded', origin: ISS, 'sec-fetch-site': 'cross-site' }, cookie ? { cookie } : {}) }));
    const to = r.headers.get('location') || '', c = (to.match(/^https:\/\/overhuman\.app\/\?signin=([0-9a-f]+)$/) || [])[1], fresh = /\?signin_new=apple$/.test(to) ? (r.headers.getSetCookie().map(x => x.match(/^__Secure-oh_new=([0-9a-f]{64})/)).find(Boolean) || [])[1] : ''; return { status: r.status, to, set: r.headers.get('set-cookie'), body: await r.text(), code: c, fresh }; };
  W.trade = code => W.call('POST', 'auth/exchange', { code });
  W.q = (sql, ...a) => W.DB.db.prepare(sql).all(...a);
  return Object.assign(W, { A }); }
const event = (W, type, sub, o) => W.call('POST', 'auth/apple/events', { payload: W.A.jwt(Object.assign({ iss: ISS, aud: CLIENT, iat: sec(), jti: 'j', events: JSON.stringify({ type, sub, event_time: (o && o.at) || Date.now() }) }, o && o.claims), o) });

(async () => {
  await t('Apple’s keys cannot be read: a reason, not a 500', async () => {
    const W = await stand(); W.A.down.keys = true; is((r => [r.status, r.data])(await W.signIn('s0', { email: 's0@example.no' })), [502, { error: 'apple.down' }]);
  });
  await t('no secrets, or one missing: no Apple anywhere, and the app is told so', async () => {
    for (const k of [null, ...Object.keys(SECRETS)]) {
      const W = await stand(k ? { [k]: '' } : { APPLE_TEAM_ID: '', APPLE_KEY_ID: '', APPLE_PRIVATE_KEY: '', APPLE_CLIENT_ID: '' });
      is((await W.call('GET', 'auth/options')).data, { google: false, apple: false, appleWeb: false }, k);
      for (const p of ['nonce', '', 'events']) { const r = await W.call('POST', 'auth/apple' + (p && '/' + p), { payload: 'x' }); is([r.status, r.data], [503, { error: 'apple.off' }], k + ' ' + p); }
      is(W.q('SELECT * FROM oauth_flow').length, 0);
    }
    const W = await stand({ GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'y' });
    is((await W.call('GET', 'auth/options')).data, { google: true, apple: true, appleWeb: false });
  });

  await t('a new person with a private relay address: an account, a session, the name Apple gave once', async () => {
    const W = await stand();
    const r = await W.signIn('s1', { email: 'ep9ks2tnph@privaterelay.appleid.com', is_private_email: 'true' }, { body: { given: ' Marta ', family: 'Vik\n' } });
    is(r.status, 200, JSON.stringify(r.data)); is(r.data.user.name, 'Marta Vik');
    is((await W.call('GET', 'me', undefined, r.data)).data.email, 'ep9ks2tnph@privaterelay.appleid.com');
    const again = await W.signIn('s1', { email: 'ep9ks2tnph@privaterelay.appleid.com' }, { body: { given: 'Other' } });
    is([again.data.user.id, again.data.user.name], [r.data.user.id, 'Marta Vik'], 'the second time');
    const noMail = await W.signIn('s1', {}); is(noMail.data.user && noMail.data.user.id, r.data.user.id, 'known by Apple’s id with no address');
    is(W.q('SELECT COUNT(*) AS n FROM users')[0].n, 1); is(W.q('SELECT COUNT(*) AS n FROM apple_tokens')[0].n, 1, 'one token a person');
    ok(!/refresh-of/.test(JSON.stringify(W.q('SELECT * FROM apple_tokens'))), 'the refresh token is readable in the database');
  });

  await t('a name taken off on purpose stays off at the next sign-in; one never given is filled', async () => {
    const W = await stand(), name = () => W.q('SELECT name FROM users')[0].name, sign = () => W.signIn('s9', { email: 's9@example.no' }, { body: { given: 'Marta' } });
    const me = (await W.signIn('s9', { email: 's9@example.no' })).data; is(name(), null);
    await W.call('POST', 'me', { name: '', handle: me.user.handle }, me); is(name(), null, 'the card saved with a name never given');
    await sign(); is(name(), 'Marta');
    is((await W.call('POST', 'me', { name: '', handle: me.user.handle }, me)).status, 200); const r = await sign(); is([name(), r.data.named], ['', '']);
  });

  await t('the address of an account that exists opens that account, and only when Apple says it is verified', async () => {
    const W = await stand(), u = W.user('ola');
    for (const v of ['false', false, undefined, 'yes']) { const r = await W.signIn('s2', { email: 'ola@example.no', email_verified: v }); is([r.status, r.data], [409, { error: 'apple.mail' }], String(v)); }
    is(W.q('SELECT COUNT(*) AS n FROM users')[0].n + W.q('SELECT COUNT(*) AS n FROM identities')[0].n, 1);
    const r = await W.signIn('s2', { email: 'Ola@Example.no', email_verified: true }); is(r.data.user && r.data.user.id, u.id);
  });

  await t('a token that is not Apple’s, not for this app, old, or of another sign-in opens nothing', async () => {
    const W = await stand(), mail = { email: 'a@example.no' }, bad = async (n, x, o) => { const r = await W.signIn('s3', Object.assign({}, mail, x), o); is([r.status, r.data], [401, { error: 'apple.token' }], n); };
    await bad('another issuer', { iss: 'https://accounts.google.com' }); await bad('another app', { aud: 'com.other' }); await bad('expired', { exp: sec() - 1 }); await bad('no exp', { exp: undefined });
    await bad('another nonce', { nonce: 'a'.repeat(64) }); await bad('no nonce', { nonce: undefined });
    await bad('another key', {}, { key: rsa() }); await bad('an unknown key id', {}, { kid: 'nope' }); await bad('no signature', {}, { sig: '' }); await bad('alg none', {}, { alg: 'none', sig: '' });
    await bad('HMAC with the public key', {}, { alg: 'HS256' }); await bad('a code of somebody else', {}, { codeOf: 's4' });
    await bad('a code Apple does not know', {}, { body: { code: 'zzz' } }); await bad('not a token', {}, { body: { token: 'a.b.c' } });
    is(W.q('SELECT COUNT(*) AS n FROM users')[0].n, 0); is(W.q('SELECT COUNT(*) AS n FROM sessions')[0].n, 0);
    for (let i = 0; i < 5; i++) await bad('an unknown key id', {}, { kid: 'n' + i });
    ok(W.A.keyReads <= 1, 'unknown key ids read Apple’s keys ' + W.A.keyReads + ' times');
  });

  await t('one answer from Apple works once, also when two arrive together, and not after ten minutes', async () => {
    const W = await stand(), N = (await W.call('POST', 'auth/apple/nonce', { ask: 1 })).data;
    W.A.codes.x = 's5'; W.A.codes.y = 's5';
    const send = code => W.call('POST', 'auth/apple', { id: N.id, token: W.A.jwt(W.A.id('s5', N.nonce, { email: 's5@example.no' })), code });
    is((await Promise.all([send('x'), send('y')])).map(r => r.status).sort(), [200, 401]);
    const M = (await W.call('POST', 'auth/apple/nonce', {})).data; W.DB.db.prepare('UPDATE oauth_flow SET expires_at = 1 WHERE state = ?').run(M.nonce); W.A.codes.z = 's5';
    is((await W.call('POST', 'auth/apple', { id: M.id, token: W.A.jwt(W.A.id('s5', M.nonce)), code: 'z' })).status, 401);
    is((await W.call('POST', 'auth/apple', { id: N.nonce, token: 'x', code: 'z' })).status, 401, 'the nonce in place of the id');
  });

  await t('Apple does not answer: a reason, not a 500, and nobody is signed in', async () => {
    const W = await stand(); W.A.down.api = true;
    is((r => [r.status, r.data])(await W.signIn('s6', { email: 's6@example.no' })), [502, { error: 'apple.down' }]);
    is(W.q('SELECT COUNT(*) AS n FROM users')[0].n, 0);
    const X = await stand({ APPLE_PRIVATE_KEY: 'not a key' }); is((await X.signIn('s6', { email: 's6@example.no' })).data, { error: 'apple.down' }, 'a broken key');
  });

  await t('the key pasted on one line with \\n in it works too', async () => {
    const W = await stand({ APPLE_PRIVATE_KEY: PEM.trim().replace(/\n/g, '\\n') }); is((await W.signIn('s7', { email: 's7@example.no' })).status, 200);
  });

  await t('the account deleted: Apple is told, at once or later, and nothing about the person stays', async () => {
    const W = await stand();
    const erase = async (sub) => { const r = await W.signIn(sub, { email: sub + '@example.no' }); await W.call('POST', 'account/erase/request', {}, r.data);
      const code = W.A.mail.subject.match(/\d{6}/)[0]; is((await W.call('POST', 'account/erase', { code }, r.data)).status, 200); return r.data.user.id; };
    await erase('s8'); is(W.A.revoked, ['refresh-of-c1:refresh_token']); is(W.q('SELECT * FROM apple_tokens'), []); is(W.q('SELECT * FROM identities'), []);
    const other = (await W.signIn('s10', { email: 's10@example.no' })).data;
    const was = W.A.net; W.A.down.api = false; let id;
    { const r = await W.signIn('the-ninth-person', { email: 'the-ninth-person@example.no' }); id = r.data.user.id; await W.call('POST', 'account/erase/request', {}, r.data); W.A.down.api = true;
      is((await W.call('POST', 'account/erase', { code: W.A.mail.subject.match(/\d{6}/)[0] }, r.data)).status, 200, 'Apple down does not stop the deletion'); }
    // a long name: two letters turned up by chance in the sealed token beside it, one run in 61
    const left = W.q('SELECT * FROM apple_tokens WHERE gone_at IS NOT NULL'); is(left.length, 1); ok(!JSON.stringify(left).includes(id) && !JSON.stringify(left).includes('the-ninth-person'), JSON.stringify(left));
    W.A.down.api = false; const { appleSweep } = await import('../worker/apple.js'); await appleSweep(W.env);
    is(W.A.revoked.length, 2); is(W.q('SELECT user_id FROM apple_tokens').map(x => x.user_id), [other.user.id], 'the others’ tokens stay');
  });

  await t('the person stops using Apple with the app: signed out, the records stay, and Apple opens the same account again', async () => {
    const W = await stand(), r = (await W.signIn('s11', { email: 's11@example.no' })).data;
    is((await event(W, 'consent-revoked', 's11', { at: Date.now() - 864e5 })).status, 200); is((await W.call('GET', 'me', undefined, r)).status, 200, 'an old notice, from before this sign-in');
    is((await event(W, 'email-disabled', 's11')).status, 200); is((await W.call('GET', 'me', undefined, r)).status, 200, 'mail forwarding');
    is((await event(W, 'consent-revoked', 's11', { at: sec() })).status, 200); is((await W.call('GET', 'me', undefined, r)).status, 401); is(W.q('SELECT * FROM apple_tokens'), []);
    is((await W.signIn('s11', {})).data.user.id, r.user.id);
    is((await event(W, 'account-deleted', 's11')).status, 200); is(W.q('SELECT * FROM identities'), []); is(W.q('SELECT COUNT(*) AS n FROM users')[0].n, 1);
  });
  await t('a notice Apple did not sign, or for another app, changes nothing', async () => {
    const W = await stand(), r = (await W.signIn('s12', { email: 's12@example.no' })).data;
    for (const o of [{ key: rsa() }, { claims: { aud: 'com.other' } }, { claims: { iss: 'x' } }, { sig: '' }]) is((await event(W, 'account-deleted', 's12', o)).status, 401);
    is((await W.call('GET', 'me', undefined, r)).status, 200);
  });

  const BOTH = { APPLE_WEB_CLIENT_ID: WEB };
  await t('the website: away to Apple with what Apple asks for, back with a one-time code, and one account', async () => {
    const W = await stand(WEB_SECRETS); is((await W.call('GET', 'auth/options')).data, { google: false, apple: false, appleWeb: true });
    const g = await W.go(), q = new URL(g.to).searchParams; is(g.r.status, 302); is([q.get('scope'), q.get('state'), /\+/.test(g.to)], ['name email', q.get('nonce'), false]);
    ok(/; HttpOnly; Secure; SameSite=None$/.test(g.set) && /Path=\/api\/auth\/apple;/.test(g.set), g.set); ok(!g.to.includes(g.cookie.split('=')[1]), 'the browser’s secret went to Apple');
    const b = await W.form(W.A.page(g.to, 'w1', { email: 'x1@privaterelay.appleid.com' }, { form: { user: JSON.stringify({ name: { firstName: 'Marta', lastName: 'Vik' }, email: 'other@example.no' }) } }), g.cookie);
    is([b.status, b.body, !!b.fresh], [303, '', true], b.to); ok(/Max-Age=0/.test(b.set)); is(W.q('SELECT COUNT(*) AS n FROM sessions')[0].n, 0, 'a session before the trade');
    const born = () => W.call('POST', 'auth/new', { key: b.fresh, bday: '1990-05-01' }), r = await born(); is([r.status, r.data.user.name], [200, 'Marta Vik']); is((await born()).status, 409, 'the key twice');
    is(W.q('SELECT email FROM users').map(x => x.email), ['x1@privaterelay.appleid.com'], 'the address from the signed token, not from the form');
  });
  await t('signing somebody in to a stranger’s account by a form from another page does not work', async () => {
    const W = await stand(WEB_SECRETS), evil = await W.go(), mine = await W.go(), no = r => is([r.to, r.code], ['https://overhuman.app/?signin_error=apple.token', undefined]);
    const forged = W.A.page(evil.to, 'evil', { email: 'evil@example.no' });
    no(await W.form(forged)); no(await W.form(forged, mine.cookie)); no(await W.form(forged, '__Secure-oh_apple=')); no(await W.form(forged, '__Secure-oh_apple=' + new URL(evil.to).searchParams.get('state')));
    is((await W.form(forged, mine.cookie)).set, null, 'a stranger’s form ended the real sign-in');
    no(await W.form(W.A.page(mine.to, 'evil', { email: 'evil@example.no', nonce: 'b'.repeat(64) }), mine.cookie));
    is(W.q('SELECT COUNT(*) AS n FROM users')[0].n, 0); const again = await W.go();
    const f = W.A.page(again.to, 'w2', { email: 'w2@example.no' }); ok((await W.form(f, again.cookie)).fresh); no(await W.form(f, again.cookie));
  });
  await t('a token for the app opens nothing on the website, nor the other way round; both open one account', async () => {
    const W = await stand(BOTH), g = await W.go(), mail = { email: 'both@example.no' };
    is((await W.form(W.A.page(g.to, 'b1', { ...mail, aud: CLIENT }), g.cookie)).to, 'https://overhuman.app/?signin_error=apple.token');
    is((await W.signIn('b1', { ...mail, aud: WEB })).status, 401);
    const h = await W.go(), id = h.cookie.split('=')[1], n = new URL(h.to).searchParams.get('nonce'); W.A.codes.k = 'b1';
    is((await W.call('POST', 'auth/apple', { id, token: W.A.jwt(W.A.id('b1', n, mail)), code: 'k' })).status, 401, 'the website’s sign-in finished in the app’s way');
    is(W.q('SELECT COUNT(*) AS n FROM users')[0].n, 0);
    const app = (await W.signIn('b1', mail)).data, k = await W.go(), web = (await W.trade((await W.form(W.A.page(k.to, 'b1', {}), k.cookie)).code)).data;
    is(web.user && web.user.id, app.user.id);
    await W.call('POST', 'account/erase/request', {}, app); is((await W.call('POST', 'account/erase', { code: W.A.mail.subject.match(/\d{6}/)[0] }, app)).status, 200);
    is(W.A.revoked.map(x => x.replace(/.*refresh_token/, '')).sort(), ['', ':web'], 'each access is taken back by its own id'); is(W.q('SELECT * FROM apple_tokens'), []);
  });
  await t('Cancel on Apple’s page brings the person back with no complaint; without the Services ID the website has no way in', async () => {
    const W = await stand(WEB_SECRETS), g = await W.go(), state = new URL(g.to).searchParams.get('state');
    is((await W.form(new URLSearchParams({ error: 'user_cancelled_authorize', state }).toString(), g.cookie)).to, 'https://overhuman.app/');
    for (const x of ['', 'a=1', '{}']) is((await W.form(x, g.cookie)).to, 'https://overhuman.app/?signin_error=apple.token');
    const X = await stand(), r = await X.go(); is([r.r.status, r.to], [503, null]);
  });

  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
