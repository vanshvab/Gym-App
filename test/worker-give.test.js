/* OVERHUMAN — a plan given by the owner (worker/give.js), on the real Worker and the real schema.

   Ivan, 28 Dec: «хочу мати можливість обрати період і надавати Pro або Max. Людям, яким я хочу. Або на якийсь обмежений
   період, або на весь час». Dates are worked out by hand from the calendar beside each check. Anna is given a plan, Ben
   is the stranger, Ivan the owner.

     node test/worker-give.test.js */
const path = require('path');
const { boot, ROOT } = require('./worker-harness.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); pass++; console.log('PASS ' + n) } catch (e) { fail++; console.log('FAIL ' + n + ': ' + e.message) } }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)) }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
const DAY = 864e5, KEY = 'k'.repeat(32);
/* No shop, the split standing, launched long ago: an ordinary account made now is in its 14 trial days unless `old`. */
async function stand(env) {
  const mail = [], W = await boot({ env: Object.assign({ PRO_LAUNCH: '2026-01-01', PRO_SPLIT: '1', RESEND_API_KEY: 're', MAIL_FROM: 'OVERHUMAN <no-reply@overhuman.app>' }, env),
    net: async (url, init) => { if (String(url) !== 'https://api.resend.com/emails') throw new Error('unexpected ' + url); mail.push(JSON.parse(init.body)); return new Response('{"id":"x"}', { status: 200 }) } });
  for (let i = 1; i <= 30; i++) W.DB.db.prepare('INSERT INTO users (id, email, handle, created_at) VALUES (?,?,?,?)').run('seat' + i, 'seat' + i + '@example.no', 'seat' + i, 0);
  const anna = W.user('anna', 'Anna'), ben = W.user('ben', 'Ben'), ivan = W.owner('ivan', 'Ivan');
  W.DB.db.prepare('UPDATE users SET created_at = ? WHERE id IN (?, ?)').run(Date.parse('2026-06-01'), anna.id, ben.id);     // the trial is long over
  W.DB.db.prepare('UPDATE sessions SET created_at = ?').run(Date.now());
  const rows = (q, ...a) => W.DB.db.prepare(q).all(...a).map(r => Object.assign({}, r));
  const signUp = async email => { const n = mail.length; is((await W.call('POST', 'auth/request', { email, lang: 'en' })).status, 200, 'code asked');
    const code = String(mail[n].subject).match(/\d{6}/)[0], r = await W.join(W.call('POST', 'auth/verify', { email, code, date: 1 })); is(r.status, 200, JSON.stringify(r.data)); return Object.assign({ token: r.data.token }, r.data.user) };
  return Object.assign(W, { anna, ben, ivan, rows, mail, signUp, grant: (b, who) => W.call('POST', 'admin/pro/grant', b, who || ivan), revoke: (b, who) => W.call('POST', 'admin/pro/revoke', b, who || ivan),
    given: async who => (await W.call('GET', 'admin/pro/given', undefined, who || ivan)).data, plan: async who => (await W.call('GET', 'billing/me', undefined, who)).data });
}

(async () => {
  await t('to anybody but the owner every address of it is a path that does not exist, and nothing is written', async () => {
    const W = await stand({ PRO_WAIT_KEY: KEY }), no = await W.call('POST', 'admin/nothing', {}, W.ben);
    is(no.status, 404);
    /* the personal API key and a Claude connector's token are not sessions */
    const key = (await W.call('POST', 'own-api', { name: 'sheet', health: false }, W.ivan)).data.key;
    ok(/^ohk_/.test(key), 'no key made for the owner');
    for (const [m, p, b] of [['GET', 'admin/pro/given'], ['POST', 'admin/pro/given', {}], ['POST', 'admin/pro/grant', { user_id: W.ben.id, tier: 'max', until: null }], ['POST', 'admin/pro/grant', { email: 'new@example.no', tier: 'max', until: null }],
      ['POST', 'admin/pro/revoke', { user_id: W.anna.id }], ['POST', 'admin/pro/revoke', { wait: 'x' }]])
      for (const [who, name, h] of [[null, 'signed out'], [W.ben, 'an ordinary account'], [null, 'the owner\'s own API key', { authorization: 'Bearer ' + key }], [null, 'a made-up token', { authorization: 'Bearer ' + 'a'.repeat(64) }]]) {
        const r = await W.call(m, p, b, who, h); is([r.status, r.data], [404, no.data], m + ' ' + p + ', ' + name);
      }
    /* the owner on a session older than 12 hours */
    W.DB.db.prepare('UPDATE sessions SET created_at = ? WHERE user_id = ?').run(Date.now() - 13 * 36e5, W.ivan.id);
    is((await W.grant({ user_id: W.anna.id, tier: 'max', until: null })).data, no.data, 'an old session of the owner');
    is([W.rows("SELECT * FROM billing_subs").length, W.rows('SELECT * FROM pro_wait').length, W.rows('SELECT * FROM admin_access').length], [0, 0, 0]);
    for (const f of ['mcp.js', 'mcp-write.js', 'own-api.js']) ok(!/give\.js|admin\/pro/.test(require('fs').readFileSync(path.join(ROOT, 'worker', f), 'utf8')), f + ' reaches it');
  });
  await t('Pro for three months and Max for good: the row, the list and what the person sees', async () => {
    const W = await stand(), until = Date.parse('2027-03-28T21:59:59Z') + 366 * DAY;
    is((await W.plan(W.anna)).pro, false, 'Anna has nothing before');
    const r = await W.grant({ user_id: W.anna.id, tier: 'pro', until, reason: 'drew the icons' });
    is([r.status, r.data.ok, r.data.until], [200, true, until]);
    const e = await W.plan(W.anna); is([e.pro, e.tier, e.source, e.until, e.renews], [true, 'pro', 'grant', until, false]);
    is([e.features.exercises, e.features.workouts, e.features.open.strength, e.features.open.start], [null, 5, true, false], 'a gift of Pro opens what Pro opens, and not what only Max does');
    is(W.rows('SELECT user_id, source, status, plan, renews, period_end, ended_at, price_minor, note FROM billing_subs'),
      [{ user_id: W.anna.id, source: 'grant', status: 'active', plan: 'pro', renews: 0, period_end: until, ended_at: null, price_minor: null, note: 'drew the icons' }]);
    is((await W.grant({ user_id: W.ben.id, tier: 'max', until: null })).data.until, null);
    const m = await W.plan(W.ben); is([m.tier, m.features.workouts, m.features.open.start], ['max', null, true], 'a gift of Max');
    const l = await W.given();
    is(l.rows.map(x => [x.id, x.handle, x.name, x.tier, x.until, x.note]).sort(), [[W.anna.id, 'anna', 'Anna', 'pro', until, 'drew the icons'], [W.ben.id, 'ben', 'Ben', 'max', null, '']].sort());
    is(Object.keys(l.rows[0]).sort(), ['handle', 'id', 'name', 'note', 'since', 'tier', 'until'], 'no more about a person than the panel shows: no address');
    is(l.waits, null, 'waiting is off');
    is(W.mail.length, 0, 'a letter was sent');
    ok(!JSON.stringify(e).includes('icons'), 'the note reached the person');
  });
  await t('counted in months it ends on the same day of the month', async () => {
    const W = await stand(), r = await W.grant({ user_id: W.anna.id, tier: 'max', months: 6 }), a = new Date(), b = new Date(r.data.until);
    is((b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth(), 6); ok(b.getUTCDate() === a.getUTCDate() || b.getUTCDate() >= 28, 'the day');
  });
  await t('changed and extended, it stays one row that keeps the day it was first given', async () => {
    const W = await stand(), a = Date.now() + 30 * DAY, b = Date.now() + 90 * DAY;
    await W.grant({ user_id: W.anna.id, tier: 'pro', until: a });
    W.DB.db.prepare('UPDATE billing_subs SET started_at = ?').run(Date.parse('2026-11-05'));
    await W.grant({ user_id: W.anna.id, tier: 'max', until: b, reason: 'longer' });
    is(W.rows('SELECT plan, started_at, period_end, note FROM billing_subs'), [{ plan: 'max', started_at: Date.parse('2026-11-05'), period_end: b, note: 'longer' }]);
    await Promise.all([W.grant({ user_id: W.ben.id, tier: 'pro', until: a }), W.grant({ user_id: W.ben.id, tier: 'pro', until: a })]);
    is(W.rows('SELECT id FROM billing_subs WHERE user_id = ?', W.ben.id).length, 1, 'two taps at once');
  });
  await t('taken back it ends at once and nothing of the person is deleted; its time over, it simply ends', async () => {
    const W = await stand(), tables = () => W.rows("SELECT name FROM sqlite_master WHERE type='table'").map(x => x.name).filter(n => !/^(admin_access|billing_subs|rate_hits|schema_meta)$/.test(n)).map(n => [n, W.rows('SELECT * FROM "' + n + '"').length]);
    await W.grant({ user_id: W.anna.id, tier: 'max', until: null }); const was = JSON.stringify(tables());
    const r = await W.revoke({ user_id: W.anna.id }); is([r.data.ok, r.data.revoked, r.data.given.rows], [true, 1, []]);
    is([(await W.plan(W.anna)).pro, JSON.stringify(tables()) === was], [false, true]);
    is((await W.revoke({ user_id: W.anna.id })).data.revoked, 0, 'twice');
    await W.grant({ user_id: W.ben.id, tier: 'pro', until: Date.now() + DAY });
    W.DB.db.prepare('UPDATE billing_subs SET period_end = ? WHERE user_id = ?').run(Date.now() - 1, W.ben.id);
    is([(await W.plan(W.ben)).pro, (await W.given()).rows], [false, []]);
    await W.grant({ user_id: W.ben.id, tier: 'pro', until: null });
    is((await W.given()).rows.length, 1, 'given again after it ended');
  });
  await t('someone who pays keeps their subscription as it is, and the one that lasts longer holds when it ends', async () => {
    const W = await stand(), t0 = Date.now(), end = t0 + 20 * DAY;
    W.DB.db.prepare(`INSERT INTO billing_subs (id, user_id, source, ext_id, status, plan, renews, started_at, period_end, price_minor, currency, updated_at) VALUES ('p', ?, 'stripe', 'sub_1', 'active', 'month', 1, ?, ?, 8900, 'nok', ?)`).run(W.anna.id, t0 - 10 * DAY, end, t0);
    const paid = JSON.stringify(W.rows("SELECT * FROM billing_subs WHERE id = 'p'"));
    is((await W.call('GET', 'admin/people/' + W.anna.id, undefined, W.ivan)).data.plan, { pro: true, tier: 'max', source: 'paid', status: 'active', until: end, renews: true, gift: null }, 'the card before giving');
    await W.grant({ user_id: W.anna.id, tier: 'max', until: null }); await W.revoke({ user_id: W.anna.id }); await W.grant({ user_id: W.anna.id, tier: 'pro', until: null });
    is(JSON.stringify(W.rows("SELECT * FROM billing_subs WHERE id = 'p'")), paid, 'the paid row');
    is([(await W.plan(W.anna)).source, (await W.plan(W.anna)).renews], ['paid', true], 'the way to cancel stays in sight');
    W.DB.db.prepare("UPDATE billing_subs SET status = 'expired', ended_at = 1, renews = 0 WHERE id = 'p'").run();
    is([(await W.plan(W.anna)).source, (await W.plan(W.anna)).until], ['grant', null]);
  });
  await t('what cannot be is refused with its reason and leaves nothing', async () => {
    const W = await stand(), a = W.anna.id, e = async b => (await W.grant(b)).data.error;
    for (const tier of ['gold', 1, {}, '']) is(await e({ user_id: a, tier, until: null }), 'admin.plan', JSON.stringify(tier));
    for (const s of [{}, { until: 'soon' }, { until: Date.now() - 1 }, { until: '2020-01-01' }, { until: Date.now() + 3700 * DAY }, { until: {} }, { months: 0 }, { months: 25 }, { months: 1.5 }, { months: '3' }, { months: 3, until: Date.now() + DAY }])
      is(await e(Object.assign({ user_id: a, tier: 'max' }, s)), 'admin.until', JSON.stringify(s));
    for (const id of ['nobody', '', null, { x: 1 }, 'erased']) is(await e({ user_id: id, tier: 'max', until: null }), 'admin.none', JSON.stringify(id));
    for (const email of ['anna', '@', 'a b@c.no', '', 5]) is(await e({ email, tier: 'max', until: null }), 'admin.mail', JSON.stringify(email));
    is(await e({ email: 'new@example.no', tier: 'max', until: null }), 'admin.wait', 'waiting is off');
    is([W.rows('SELECT * FROM billing_subs').length, W.rows('SELECT * FROM admin_access').length], [0, 0]);
    is((await W.grant({ email: ' ANNA@example.no ', tier: 'max', until: null })).data.plan.gift.tier, 'max', 'the exact address of somebody with an account');
  });
  await t('each act is in the log before anything is written: who, when, what, never the note; and the person reads their lines', async () => {
    const W = await stand(), until = Date.parse('2027-06-30T12:00:00Z');
    await W.grant({ user_id: W.anna.id, tier: 'max', until, reason: 'private words' }); await W.grant({ user_id: W.anna.id, tier: 'pro', until: null }); await W.revoke({ user_id: W.anna.id });
    is(W.rows('SELECT actor_id, route, target_id, scope, note FROM admin_access').map(r => Object.values(r)),
      [[W.ivan.id, 'pro/grant', W.anna.id, 'account', 'max:2027-06-30'], [W.ivan.id, 'pro/grant', W.anna.id, 'account', 'pro:good'], [W.ivan.id, 'pro/revoke', W.anna.id, 'account', null]]);
    const own = (await W.call('GET', 'me/admin-access', undefined, W.anna)).data; ok(own.access.length === 3 && !JSON.stringify(own).includes('private words'), JSON.stringify(own));
    W.DB.db.exec('DROP TABLE admin_access');
    is([(await W.grant({ user_id: W.anna.id, tier: 'max', until: null })).data.error, W.rows('SELECT * FROM billing_subs WHERE ended_at IS NULL').length], ['admin.log', 0], 'given with no line in the log');
  });
  await t('a gift for an address with no account: kept as a hash, opened by the first sign-in, then gone', async () => {
    const W = await stand({ PRO_WAIT_KEY: KEY }), r = await W.grant({ email: 'New.Person@Example.no', tier: 'max', months: 3, reason: 'a friend' });
    is([r.data.ok, r.data.waiting, r.data.given.waits.length], [true, true, 1]);
    for (const { name } of W.rows("SELECT name FROM sqlite_master WHERE type='table'")) ok(!/new\.person/i.test(JSON.stringify(W.rows('SELECT * FROM "' + name + '"'))), 'the address is in ' + name);
    const w = W.rows('SELECT * FROM pro_wait')[0]; is(Math.round((w.expires_at - w.made_at) / DAY), 90); is(w.hash, require('crypto').createHmac('sha256', KEY).update('pro-wait:new.person@example.no').digest('hex'));
    await W.grant({ email: 'new.person@example.no', tier: 'max', months: 6 }); is(W.rows('SELECT months FROM pro_wait'), [{ months: 6 }], 'given twice');
    await W.signUp('other@example.no'); is(W.rows('SELECT * FROM billing_subs').length, 0, 'another address opened it');
    const p = await W.signUp('new.person@example.no'), e = await W.plan(p), m = (new Date(e.until).getUTCFullYear() - new Date().getUTCFullYear()) * 12 + new Date(e.until).getUTCMonth() - new Date().getUTCMonth();
    is([e.source, m, W.rows('SELECT * FROM pro_wait').length], ['grant', 6, 0]);
    await W.revoke({ user_id: p.id }); await W.signUp('new.person@example.no'); is((await W.given()).rows, [], 'it opened a second time');
  });
  await t('one that waits can be taken back; past 90 days, or with the date behind, it opens nothing', async () => {
    const W = await stand({ PRO_WAIT_KEY: KEY }), id = (await W.grant({ email: 'a@example.no', tier: 'pro', until: null })).data.given.waits[0].id;
    is([(await W.revoke({ wait: id })).data.revoked, W.rows('SELECT * FROM pro_wait').length], [1, 0]);
    await W.grant({ email: 'b@example.no', tier: 'pro', until: null }); await W.grant({ email: 'c@example.no', tier: 'pro', until: Date.now() + DAY });
    W.DB.db.prepare('UPDATE pro_wait SET until = ? WHERE until IS NOT NULL').run(Date.now() - 1); await W.signUp('c@example.no');
    W.DB.db.prepare('UPDATE pro_wait SET expires_at = ?').run(Date.now() - 1); is((await W.given()).waits, []); await W.signUp('b@example.no');
    is(W.rows('SELECT * FROM billing_subs').length, 0);
    const { retentionSweep } = await import(path.join(ROOT, 'worker/retention.js')); await retentionSweep(W.env); is(W.rows('SELECT * FROM pro_wait').length, 0, 'the sweep');
  });
  await t('an erased account leaves the list, and the note goes with it', async () => {
    const W = await stand(), { eraseUser } = await import(path.join(ROOT, 'worker/account.js'));
    await W.grant({ user_id: W.anna.id, tier: 'max', until: null, reason: 'words' });
    await eraseUser(W.env, Object.assign({ email: 'anna@example.no' }, W.anna));
    is([(await W.given()).rows, W.rows('SELECT user_id, note FROM billing_subs')], [[], [{ user_id: 'erased', note: null }]]);
  });
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
