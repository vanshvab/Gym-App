/* The store reviewer had nothing to sign in with (audit of 23 Dec, point 5; Ivan: «виправляй все»): worker/review.js, through
   the real Worker and schema (test/worker-harness.js).

     node test/worker-review.test.js                                                                            */
const { boot } = require('./worker-harness.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++; } }
function ok(c, m) { if (!c) throw new Error(m || 'not true'); }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); }
const MAIL = 'store-check@example.no', CODE = '407153';
async function stand(env) {
  const box = [], W = await boot({ env: Object.assign({ RESEND_API_KEY: 're_test', MAIL_FROM: 'x@y.no', REVIEW_EMAIL: 'Store-Check@example.no ', REVIEW_CODE: CODE }, env),
    net: async (u, i) => { if (String(u) !== 'https://api.resend.com/emails') throw new Error('down'); box.push(JSON.parse(i.body)); return new Response('{"id":"4ef9a417"}', { status: 200, headers: { 'content-type': 'application/json' } }); } });
  W.box = box; W.ask = (email, h) => W.call('POST', 'auth/request', { email }, null, h); W.give = (email, code, h) => W.join(W.call('POST', 'auth/verify', { email, code, date: 1 }, null, h), null, h);
  W.enter = async () => { await W.ask(MAIL); return W.give(MAIL, CODE); };
  return W;
}
(async () => {
  await t('the reviewer asks for a code, gets no letter, and the fixed code signs in, every time', async () => {
    const W = await stand(); const a = await W.enter(), b = await W.enter();
    is([a.status, b.status, b.data.user.id], [200, 200, a.data.user.id]); is(W.box, []);
    is((await W.call('GET', 'me', undefined, a.data)).data, { user: a.data.user, email: MAIL }, 'an ordinary account, with nothing of the owner');
    is((await W.call('GET', 'admin/overview', undefined, a.data)).status, 404);
  });
  await t('the answer to asking looks the same as anybody’s', async () => { const W = await stand(); is((r => [r.status, r.data])(await W.ask(MAIL)), (r => [r.status, r.data])(await W.ask('ola@example.no'))); });
  await t('without both secrets, or with a code the app cannot take, there is no such account', async () => {
    for (const env of [{ REVIEW_EMAIL: '' }, { REVIEW_CODE: '' }, { REVIEW_CODE: '12345' }, { REVIEW_CODE: 'abcdef' }, { REVIEW_CODE: '1234567' }]) {
      const W = await stand(env); await W.ask(MAIL); is(W.box.length, 1, JSON.stringify(env)); is((await W.give(MAIL, env.REVIEW_CODE == null ? CODE : env.REVIEW_CODE)).status, 401, JSON.stringify(env)); }
  });
  await t('the code opens no other address, nor an account that was there before', async () => {
    const W = await stand(); W.user('ola'); await W.ask('ola@example.no'); is((await W.give('ola@example.no', CODE)).status, 401); is(W.box.length, 1);
    await W.ask('new@example.no'); is((await W.give('new@example.no', CODE)).status, 401, 'an address with no account'); is(W.box.length, 2);
    const Z = await stand({ REVIEW_EMAIL: 'kari@example.no' }); Z.user('kari'); await Z.ask('kari@example.no'); is((await Z.give('kari@example.no', CODE)).status, 401); is(Z.box.length, 1);
  });
  await t('the code alone is nothing: it is asked for first, works once, and dies in ten minutes', async () => {
    const W = await stand(); is((await W.give(MAIL, CODE)).status, 401); await W.ask(MAIL); is((await W.give(MAIL, CODE)).status, 200); is((await W.give(MAIL, CODE)).status, 401);
    await W.ask(MAIL); W.DB.db.exec('UPDATE login_codes SET expires_at = 1'); is((await W.give(MAIL, CODE)).status, 401);
  });
  await t('guessing stops at five wrong for a code and fifteen a day, and per network', async () => {
    const W = await stand(); let wrong = 0;
    for (let k = 0; k < 4; k++) { await W.ask(MAIL); for (let i = 0; i < 7; i++) { const r = await W.give(MAIL, '000000'); if (r.status === 401) wrong++; else is(r.status, 429); } }
    is(wrong, 15); is((await W.give(MAIL, CODE)).status, 429, 'the right code after the day is spent');
    const Z = await stand(), h = { 'cf-connecting-ip': '198.51.100.7' }; const s = []; for (let i = 0; i < 41; i++) s.push((await Z.give(MAIL, '000000', h)).status); is(s.filter(x => x === 429).length, 1);
  });
  await t('the reviewer deletes the account with the same code, and the next sign-in makes it anew', async () => {
    const W = await stand(), a = (await W.enter()).data;
    is((await W.call('POST', 'account/erase/request', {}, a)).data, { sent: true, to: MAIL }); is((await W.call('POST', 'account/erase', { code: '000000' }, a)).status, 400);
    is((await W.call('POST', 'account/erase', { code: CODE }, a)).data, { ok: true }); is(W.box, []); is(W.DB.db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 0);
    const b = await W.enter(); is(b.status, 200); ok(b.data.user.id !== a.user.id); is((await W.call('GET', 'me', undefined, b.data)).status, 200);
  });
  await t('it takes none of the thirty first places, and is never the owner', async () => {
    const W = await stand(), a = (await W.enter()).data, { entitlement } = await import('../worker/billing.js'), { roleOf } = await import('../worker/admin.js');
    W.DB.db.prepare('UPDATE users SET created_at = 0').run(); let last; for (let i = 1; i <= 30; i++) last = W.user('m' + i);
    is((await entitlement(W.env, a.user.id)).seat, null); W.DB.db.prepare('UPDATE users SET created_at = 9e12 WHERE id = ?').run(last.id); is((await entitlement(W.env, last.id)).seat, { n: 30, of: 30 }, 'the thirtieth person');
    W.env.OWNER_USER_ID = a.user.id; is(roleOf(W.env, a.user), 'user');
  });
  await t('people are not offered it to follow', async () => {
    const W = await stand(), me = W.user('ola'), other = W.user('per'), a = (await W.enter()).data, day = new Date().toISOString().slice(0, 10), db = W.DB.db;
    const cols = db.prepare('PRAGMA table_info(social_prefs)').all().filter(c => c.notnull && c.dflt_value == null && !['user_id', 'vis'].includes(c.name));
    for (const id of [other.id, a.user.id]) {
      db.prepare('INSERT OR REPLACE INTO social_prefs (user_id, vis' + cols.map(c => ',' + c.name).join('') + ") VALUES (?, 'all'" + cols.map(() => ',1').join('') + ')').run(id);
      db.prepare('INSERT OR REPLACE INTO account_age (user_id, decl, born, at) VALUES (?, 1, 1990, 1)').run(id);
      const wc = db.prepare('PRAGMA table_info(workouts)').all().filter(c => c.notnull && c.dflt_value == null && !['id', 'user_id', 'date'].includes(c.name));
      db.prepare('INSERT INTO workouts (id, user_id, date' + wc.map(c => ',' + c.name).join('') + ') VALUES (?,?,?' + wc.map(c => ',' + (/INT|REAL/.test(c.type) ? 1 : "'x'")).join('') + ')').run('w' + id, id, day);
    }
    is((await W.call('GET', 'discover', undefined, me)).data.active.map(x => x.handle), ['per']);
  });
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
