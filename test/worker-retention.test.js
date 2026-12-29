/* The periods the privacy page states are kept by the server on its own
   schedule — through the real Worker's cron over the real schema
   (test/worker-harness.js).

   privacy.html states how long each kind of record is kept: a photo's
   safety answer and cached AI answers 30 days, a sign-in 180 days, the
   safety note for people under 18 90 days, the weekly plan friends see at
   most 14 weeks back.

   Each table gets a row just past its period and one just inside it; one run
   of the cron (worker/index.js scheduled → worker/retention.js) must delete
   the first and keep the second. The periods are worked out here by hand
   from the page, not read from the code.

     node test/worker-retention.test.js                                      */
const fs = require('fs'), path = require('path');
const H = require('./worker-harness.js');

let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++ } }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)) }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }

const DAY = 24 * 3600 * 1000, HOUR = 3600 * 1000;
const iso = ms => new Date(ms).toISOString().slice(0, 10);

(async function () {
  const PAGE = fs.readFileSync(path.join(H.ROOT, 'public', 'privacy.html'), 'utf8');
  await t('the page states the periods this test holds the server to', async () => {
    for (const s of ['for 30 days', 'A sign-in lasts 180 days', 'The safety note for people under 18: 90 days', 'at most 14 weeks back'])
      ok(PAGE.indexOf(s) >= 0, 'privacy.html no longer says «' + s + '»: change this test with the page');
  });

  const W = await H.boot();
  const me = W.user('lifter', 'Lifter');
  const t0 = Date.now();
  const db = W.DB.db;

  /* ai_cache: 30 days (the moderation answer and every cached AI answer) */
  const cache = db.prepare('INSERT INTO ai_cache (hash, kind, text, created_at) VALUES (?,?,?,?)');
  cache.run('photo_mod:old', 'photo_mod', '{"verdict":"allow"}', t0 - 31 * DAY);
  cache.run('photo_mod:new', 'photo_mod', '{"verdict":"allow"}', t0 - 29 * DAY);
  cache.run('import:old', 'import', '{}', t0 - 30 * DAY - HOUR);
  /* sessions: 180 days from sign-in, then gone */
  const ses = db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?,?,?,?)');
  ses.run('expired', me.id, t0 - 181 * DAY, t0 - DAY);
  ses.run('live', me.id, t0 - 179 * DAY, t0 + DAY);
  /* login_codes: work 10 minutes; the daily limits read the last 24 hours */
  const code = db.prepare('INSERT INTO login_codes (id, email, code, code_hash, token_hash, attempts, expires_at, used_at, created_at) VALUES (?,?,?,?,?,?,?,?,?)');
  code.run('c-old', 'lifter@example.no', '', 'h1', 't1', 0, t0 - 25 * HOUR + 10 * 60e3, t0 - 25 * HOUR, t0 - 25 * HOUR);
  code.run('c-day', 'lifter@example.no', '', 'h2', 't2', 2, t0 - 23 * HOUR + 10 * 60e3, null, t0 - 23 * HOUR);
  /* account_erase: a code works 10 minutes */
  const er = db.prepare('INSERT INTO account_erase (user_id, code_hash, tries, expires_at, created_at) VALUES (?,?,?,?,?)');
  er.run('u-gone', 'h', 0, t0 - 2 * DAY, t0 - 2 * DAY - 10 * 60e3);
  er.run(me.id, 'h', 0, t0 + 5 * 60e3, t0 - 5 * 60e3);
  /* ai_minor_log: 90 days */
  const lg = db.prepare('INSERT INTO ai_minor_log (user_id, kind, code, at) VALUES (?,?,?,?)');
  lg.run(me.id, 'explain', 'old', t0 - 91 * DAY);
  lg.run(me.id, 'explain', 'new', t0 - 89 * DAY);
  /* compete_plan: 14 weeks back is 98 days; 15 weeks (105 days) is past it */
  const pl = db.prepare('INSERT INTO compete_plan (user_id, week, sets, sessions, at) VALUES (?,?,?,?,?)');
  pl.run(me.id, iso(t0 - 105 * DAY), 50, 4, t0 - 105 * DAY);
  pl.run(me.id, iso(t0 - 14 * DAY), 50, 4, t0 - 14 * DAY);

  const worker = (await import(path.join(H.ROOT, 'worker', 'index.js'))).default;
  const waits = [];
  await worker.scheduled({ cron: '*/15 * * * *', scheduledTime: t0 }, W.env, { waitUntil: p => waits.push(Promise.resolve(p).catch(() => {})) });
  await Promise.all(waits);

  const col = (sql, k) => db.prepare(sql).all().map(r => r[k]);
  await t('a cached AI answer older than 30 days is deleted, a younger one stays', async () =>
    is(col('SELECT hash FROM ai_cache ORDER BY hash', 'hash'), ['photo_mod:new']));
  await t('an expired sign-in is deleted; a live one and the test account\'s own stay', async () =>
    is(col("SELECT token_hash FROM sessions WHERE token_hash IN ('expired','live')", 'token_hash'), ['live']));
  await t('the account still signs in after the sweep', async () =>
    is((await W.call('GET', 'me', undefined, me)).status, 200));
  await t('a sign-in code older than a day is deleted; one inside the day still counts toward the limits', async () =>
    is(col('SELECT id FROM login_codes ORDER BY id', 'id'), ['c-day']));
  await t('an account-deletion code past its time is deleted; one still working stays', async () =>
    is(col('SELECT user_id FROM account_erase', 'user_id'), [me.id]));
  await t('the under-18 safety note older than 90 days is deleted', async () =>
    is(col('SELECT code FROM ai_minor_log', 'code'), ['new']));
  await t('a planned week more than 14 weeks back is deleted', async () =>
    is(col('SELECT week FROM compete_plan', 'week'), [iso(t0 - 14 * DAY)]));

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
