/* Deleting an account from the app (worker/account.js), end to end through the
   real Worker on the real schema (test/worker-harness.js).

   Why it exists: there was no way to delete an account at all. The privacy
   page sent people to an email address and the deletion would have been done
   by hand in the database — fine for GDPR within a month, a rejection under
   App Store guideline 5.1.1(v), and a person's history left on the server for
   as long as nobody got round to it.

   The code is read the way a person reads it: out of the letter the Worker
   sends through Resend, with Resend's documented reply (as in
   test/worker-security.test.js). Every table that can hold something about a
   person is filled for the account being deleted AND for a bystander, from
   the columns schema.sql gives each table, so the check is "nothing of hers
   is left, nothing of his is gone" for every table — and a table added later
   with a user id fails the coverage check below until worker/account.js says
   what happens to it. */
const path = require('path'), fs = require('fs');
const { boot, ROOT } = require('./worker-harness.js');

const T = [];
const t = (n, f) => T.push([n, f]);
let pass = 0, fail = 0;
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
function is(a, b, m) { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error((m || '') + ' got ' + x + ' want ' + y) }

function mailbox() {
  const box = [];
  const net = async (url, init) => {
    if (String(url) === 'https://api.resend.com/emails') {
      box.push(JSON.parse(init.body));
      return new Response(JSON.stringify({ id: '4ef9a417-02e9-4d39-ad75-9611e0fcc33c' }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    throw new Error('network unavailable in tests');
  };
  const code = () => { const m = box[box.length - 1]; return m && (m.subject.match(/\b(\d{6})\b/) || [])[1] };
  return { box, net, code };
}
const MAILENV = { RESEND_API_KEY: 're_test', MAIL_FROM: 'OVERHUMAN <no-reply@overhuman.app>' };
async function stand() { const mb = mailbox(); const W = await boot({ env: MAILENV, net: mb.net }); return Object.assign(W, { mb }) }

/* ---------- the tables, read from schema.sql ---------- */
const SCHEMA = fs.readFileSync(path.join(ROOT, 'schema.sql'), 'utf8');
const TABLES = [...SCHEMA.matchAll(/CREATE TABLE IF NOT EXISTS (\w+)/g)].map(m => m[1]);
/* Columns that hold a person: their id, or their address. */
const PERSON = ['user_id', 'friend_id', 'from_id', 'to_id', 'host_id', 'requested_by', 'email'];

/* Fill every table with one row for `who`, linked the way the real rows are:
   ids for person columns, the person's workout and invite for the rows that
   hang off them. Other NOT NULL columns get a value of their declared type. */
function fill(W, who, tag) {
  const db = W.DB.db;
  const ref = { workout_id: 'w-' + tag, invite_id: 'i-' + tag };
  const order = ['users', 'workouts', 'invites'].concat(TABLES.filter(x => ['users', 'workouts', 'invites'].indexOf(x) < 0));
  order.forEach(tb => {
    if (tb === 'users' || tb === 'sessions') return;          // made by W.user()
    const cols = db.prepare('PRAGMA table_info(' + tb + ')').all();
    const v = {};
    cols.forEach(c => {
      const n = c.name;
      if (PERSON.indexOf(n) >= 0) v[n] = n === 'email' ? who.handle + '@example.no' : who.id;
      else if (ref[n]) v[n] = ref[n];
      else if (n === 'id' && tb === 'workouts') v[n] = ref.workout_id;
      else if (n === 'id' && tb === 'invites') v[n] = ref.invite_id;
      else if (n === 'k' && tb === 'owner_alerts') v[n] = 'share:' + who.id;
      else if (c.pk || (c.notnull && c.dflt_value == null)) v[n] = /INT|REAL/i.test(c.type) ? 1 : /BLOB/i.test(c.type) ? Buffer.from('x') : tb + ':' + n + ':' + tag;
    });
    const k = Object.keys(v);
    db.prepare('INSERT OR IGNORE INTO ' + tb + ' (' + k.join(',') + ') VALUES (' + k.map(() => '?').join(',') + ')').run(...k.map(x => v[x]));
  });
}
/* How many rows in each table still point at `who`. */
function traces(W, who, tag) {
  const db = W.DB.db, out = {};
  TABLES.forEach(tb => {
    const cols = db.prepare('PRAGMA table_info(' + tb + ')').all().map(c => c.name);
    const cond = [], args = [];
    cols.forEach(n => {
      if (PERSON.indexOf(n) >= 0) { cond.push(n + ' = ?'); args.push(n === 'email' ? who.handle + '@example.no' : who.id) }
      if (n === 'workout_id') { cond.push(n + ' = ?'); args.push('w-' + tag) }
      if (n === 'invite_id') { cond.push(n + ' = ?'); args.push('i-' + tag) }
      if (n === 'id' && (tb === 'users')) { cond.push('id = ?'); args.push(who.id) }
      if (n === 'k' && tb === 'owner_alerts') { cond.push('k = ?'); args.push('share:' + who.id) }
    });
    if (!cond.length) return;
    const c = db.prepare('SELECT COUNT(*) AS c FROM ' + tb + ' WHERE ' + cond.join(' OR ')).get(...args).c;
    if (c) out[tb] = c;
  });
  return out;
}

(async () => {
  const { ERASE, NOT_PERSONAL, ERASE_TRIES } = await import(path.join(ROOT, 'worker', 'account.js'));

  t('every table in schema.sql is either erased or named as holding nothing about a person', () => {
    const erased = new Set(ERASE.map(e => e[0]));
    is(TABLES.filter(x => !erased.has(x) && !NOT_PERSONAL[x]), [], 'tables worker/account.js says nothing about:');
    is(ERASE.map(e => e[0]).filter(x => TABLES.indexOf(x) < 0), [], 'erased tables that are not in schema.sql:');
  });
  t('no table named as impersonal has a column that holds a person', async () => {
    const W = await stand();
    const bad = Object.keys(NOT_PERSONAL).filter(tb => W.DB.db.prepare('PRAGMA table_info(' + tb + ')').all().some(c => PERSON.indexOf(c.name) >= 0));
    is(bad, [], 'NOT_PERSONAL lists a table that does hold a person:');
  });

  t('without a session nothing happens: 401', async () => {
    const W = await stand();
    is((await W.call('POST', 'account/erase/request', {})).status, 401);
    is((await W.call('POST', 'account/erase', { code: '123456' })).status, 401);
  });

  t('asking sends a code to the account\'s own address; only a hash of it is kept', async () => {
    const W = await stand(), a = W.user('anna');
    const r = await W.call('POST', 'account/erase/request', { lang: 'en' }, a);
    is(r.status, 200); is(r.data, { sent: true, to: 'anna@example.no' });
    is(W.mb.box.length, 1); is(W.mb.box[0].to, ['anna@example.no']);
    const code = W.mb.code(); ok(/^\d{6}$/.test(code), 'no six-digit code in the subject: ' + W.mb.box[0].subject);
    ok(W.mb.box[0].html.indexOf(code) >= 0, 'the code is not in the letter');
    const row = W.DB.db.prepare('SELECT * FROM account_erase WHERE user_id = ?').get(a.id);
    ok(row && JSON.stringify(row).indexOf(code) < 0, 'the code is stored as it is');
  });

  t('Resend down: the answer says the letter did not leave (502), and no code is left waiting', async () => {
    const W = await boot({ env: MAILENV, net: async () => { throw new TypeError('fetch failed') } }), a = W.user('anna');
    const r = await W.call('POST', 'account/erase/request', {}, a);
    is(r.status, 502); is(r.data.error, 'erase.mail');
    is(W.DB.db.prepare('SELECT COUNT(*) AS c FROM account_erase').get().c, 0);
  });

  t('a second letter within a minute is refused with the time to wait', async () => {
    const W = await stand(), a = W.user('anna');
    await W.call('POST', 'account/erase/request', {}, a);
    const r = await W.call('POST', 'account/erase/request', {}, a);
    is(r.status, 429); is(r.data.error, 'erase.wait'); ok(r.data.retry > 0 && r.data.retry <= 60000, 'retry ' + r.data.retry);
    is(W.mb.box.length, 1);
  });

  t('bad input is a 400 with a code, never a 500', async () => {
    const W = await stand(), a = W.user('anna');
    await W.call('POST', 'account/erase/request', {}, a);
    for (const b of [{}, { code: '' }, { code: 'abcdef' }, { code: '12345' }, { code: 123456 }, { code: '1234567' }, 'null', '[]', '{"code":']) {
      const r = await W.call('POST', 'account/erase', b, a);
      ok(r.status === 400 && r.data && r.data.error === 'erase.code', JSON.stringify(b) + ' → ' + r.status + ' ' + JSON.stringify(r.data));
    }
    ok(W.DB.db.prepare('SELECT COUNT(*) AS c FROM users WHERE id = ?').get(a.id).c === 1, 'the account went on bad input');
  });

  t('a wrong code counts; after ' + 5 + ' the code burns, and even the right one no longer works', async () => {
    const W = await stand(), a = W.user('anna');
    await W.call('POST', 'account/erase/request', {}, a);
    const right = W.mb.code(), wrong = right === '000000' ? '111111' : '000000';
    for (let i = 1; i < ERASE_TRIES; i++) is((await W.call('POST', 'account/erase', { code: wrong }, a)).data.error, 'erase.code', 'try ' + i);
    is((await W.call('POST', 'account/erase', { code: wrong }, a)).data.error, 'erase.locked', 'try ' + ERASE_TRIES);
    const r = await W.call('POST', 'account/erase', { code: right }, a);
    is(r.data.error, 'erase.locked');
    is(W.DB.db.prepare('SELECT COUNT(*) AS c FROM users WHERE id = ?').get(a.id).c, 1);
  });

  t('an expired code is refused', async () => {
    const W = await stand(), a = W.user('anna');
    await W.call('POST', 'account/erase/request', {}, a);
    W.DB.db.prepare('UPDATE account_erase SET expires_at = ? WHERE user_id = ?').run(Date.now() - 1, a.id);
    is((await W.call('POST', 'account/erase', { code: W.mb.code() }, a)).data.error, 'erase.code');
  });

  t('another person\'s code does not delete you', async () => {
    const W = await stand(), a = W.user('anna'), b = W.user('bjorn');
    await W.call('POST', 'account/erase/request', {}, a);
    const r = await W.call('POST', 'account/erase', { code: W.mb.code() }, b);
    is(r.data.error, 'erase.code');
    is(W.DB.db.prepare('SELECT COUNT(*) AS c FROM users').get().c, 2);
  });

  t('with the right code: nothing of hers is left in any table, nothing of his is gone, the session is dead', async () => {
    const W = await stand(), a = W.user('anna'), b = W.user('bjorn');
    fill(W, a, 'a'); fill(W, b, 'b');
    /* They were friends and talked: rows that belong to both. */
    W.DB.db.prepare("INSERT INTO friends (user_id, friend_id, status, requested_by, created_at) VALUES (?,?,'accepted',?,1)").run(b.id, a.id, b.id);
    W.DB.db.prepare('INSERT INTO messages (id, from_id, to_id, body, created_at) VALUES (?,?,?,?,1)').run('m-ba', b.id, a.id, 'hi');
    W.DB.db.prepare("INSERT INTO comments (id, workout_id, user_id, body, created_at) VALUES ('c-ba','w-a',?,'nice',1)").run(b.id);
    const ledger = W.DB.db.prepare('SELECT COUNT(*) AS c, SUM(usd) AS u FROM ai_calls').get();
    const before = traces(W, a, 'a');
    ok(Object.keys(before).length >= 20, 'the fill reached only ' + Object.keys(before).length + ' tables (self-check): ' + JSON.stringify(before));
    const hisBefore = traces(W, b, 'b');

    await W.call('POST', 'account/erase/request', {}, a);
    const r = await W.call('POST', 'account/erase', { code: W.mb.code() }, a);
    is(r.status, 200); is(r.data, { ok: true });

    const left = traces(W, a, 'a');
    is(left, {}, 'still about her:');
    /* His rows that pointed at her (friendship, the message to her, his comment
       on her workout) go with her; everything else of his stays. */
    const his = traces(W, b, 'b');
    const lost = Object.keys(hisBefore).filter(tb => (his[tb] || 0) < hisBefore[tb] - (tb === 'friends' || tb === 'messages' || tb === 'comments' ? 1 : 0));
    is(lost, [], 'his rows that went with hers:');
    const l2 = W.DB.db.prepare('SELECT COUNT(*) AS c, SUM(usd) AS u FROM ai_calls').get();
    is([l2.c, l2.u], [ledger.c, ledger.u], 'the AI ledger must still add up');
    is(W.DB.db.prepare("SELECT COUNT(*) AS c FROM ai_calls WHERE user_id = 'erased'").get().c, 1);
    is((await W.call('GET', 'me', undefined, a)).status, 401, 'her session still works');
    is((await W.call('GET', 'me', undefined, b)).status, 200, 'his session broke');
  });

  /* A database where a feature was never used has no table for it (they are
     made on first use). Deleting an account there must still work. */
  t('an account on a database without the tables of features nobody used is still deleted', async () => {
    const W = await stand(), a = W.user('anna');
    W.DB.db.exec('DROP TABLE weekly_push; DROP TABLE avatar_hits; DROP TABLE push_settings');
    await W.call('POST', 'account/erase/request', {}, a);
    const r = await W.call('POST', 'account/erase', { code: W.mb.code() }, a);
    is(r.status, 200, JSON.stringify(r.data));
    is(W.DB.db.prepare('SELECT COUNT(*) AS c FROM users WHERE id = ?').get(a.id).c, 0);
  });

  t('erasing is all or nothing: a failure part-way leaves the account whole', async () => {
    const W = await stand(), a = W.user('anna');
    fill(W, a, 'a');
    await W.call('POST', 'account/erase/request', {}, a);
    /* Make a table near the end of the list refuse its delete: the batch must roll
       back the statements before it (workouts, the synced state) when it fails there. */
    W.DB.db.exec("CREATE TRIGGER no_del BEFORE DELETE ON avatar_hits BEGIN SELECT RAISE(ABORT, 'refused'); END");
    const r = await W.call('POST', 'account/erase', { code: W.mb.code() }, a).catch(e => ({ status: 500, data: String(e) }));
    W.DB.db.exec('DROP TRIGGER no_del');
    ok(r.status === 503 && r.data.error === 'erase.failed', 'a failed erase must say so in its code: ' + r.status + ' ' + JSON.stringify(r.data));
    const left = traces(W, a, 'a');
    ok((left.workouts || 0) === 1 && (left.user_state || 0) === 1, 'part of the account went: ' + JSON.stringify(left));
  });

  /* Shared food corrections keep no account id: the pending rows carry an HMAC
     of account and product (worker/food-fix.js). Erasing the account recomputes
     it with the key and deletes those rows in the same batch; another person's
     rows for the same product stay. */
  t('an erased account’s pending food corrections go; another person’s stay', async () => {
    const mb = mailbox();
    const W = await boot({ env: Object.assign({ FOOD_FIX_KEY: 'test-only-key' }, MAILENV), net: mb.net });
    W.mb = mb;
    const a = W.user('anna'), b = W.user('bjorn');
    [a, b].forEach(u => {
      const data = JSON.stringify({ food: { log: [1, 2, 3].map(i => ({ id: 'e' + i, date: '2026-12-0' + i })) } });
      W.DB.db.prepare("INSERT INTO user_state (user_id, rev, enc, parts, bytes, updated_at) VALUES (?, 1, 'json', 1, ?, 1)").run(u.id, data.length);
      W.DB.db.prepare('INSERT INTO user_state_parts (user_id, part, data) VALUES (?, 0, ?)').run(u.id, data);
    });
    for (const u of [a, b]) is((await W.call('POST', 'food/fix', { product: '9300658410130', kcal: 87, p: 4.4, c: 13, f: 1.9 }, u)).data.counted, true);
    const toks = () => W.DB.db.prepare('SELECT DISTINCT tok FROM food_fix_pending').all().map(r => r.tok);
    is(toks().length, 2, 'two contributors pending (self-check)');
    await W.call('POST', 'account/erase/request', {}, a);
    is((await W.call('POST', 'account/erase', { code: W.mb.code() }, a)).status, 200);
    is(toks().length, 1, 'her pending row is still there');
    is(W.DB.db.prepare('SELECT COUNT(*) AS c FROM food_fix_pending').get().c, 4, 'his four numbers went too');
  });

  for (const [n, f] of T) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + e.message); fail++ } }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
