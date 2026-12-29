/* OVERHUMAN — "My API": the person's own key, on the real Worker and the real schema (worker/own-api.js)

   Anna's records below are in the app's own shape (core/store.js blank()); what a program must get for them is worked
   out by hand beside each check. Ben is the stranger. Every kind of thing that must never leave is planted in Anna's
   state with a word starting with SECRET, and no answer to any address may hold one.

     node test/worker-own-api.test.js
*/
const fs = require('fs'), path = require('path');
const { boot, ROOT } = require('./worker-harness.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); pass++; console.log('PASS ' + n) } catch (e) { fail++; console.log('FAIL ' + n + ': ' + e.message) } }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)) }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }

const ANNA = { v: 2, profile: { name: 'SECRETname', born: 1994, height: 168,
    bw: [{ date: '2026-12-01', kg: 60.8 }, { date: '2026-12-08', kg: 61.2 }], ms: [{ date: '2026-12-01', waist: 70, chest: 91.5, fat: 23, src: { fat: 'ai' } }] },
  settings: { unit: 'kg' }, customEx: [{ id: 'c_hip', name: 'Hip thrust machine' }],
  sessions: [
    { id: 's1', date: '2026-11-30', dayName: 'Lower A', durationMin: 55, note: 'SECRETnote', entries: [{ exId: 's_bench_press', note: 'SECRETnote', sets: [{ w: 90, reps: 6, rir: 2, done: true }] }] },
    { id: 's2', date: '2026-12-07', dayName: 'Lower B', durationMin: 58, entries: [{ exId: 'c_hip', sets: [{ w: 40, reps: 10, done: true, warm: true }, { w: 120, reps: 10, rir: 2, done: true }, { w: 130, reps: 8 , done: false }] }, { exId: 's_plank', sets: [{ w: 0, reps: 0, sec: 60, done: true }] }] },
    { id: 's0', date: '2026-11-29', dayName: 'SECRETdeleted', entries: [] }],
  food: { log: [
    { id: 'f1', date: '2026-12-08', name: 'Greek yogurt', g: 200, per: { kcal: 150, p: 10, c: 20, f: 5 }, meal: 'Breakfast' },
    { id: 'f2', date: '2026-12-08', name: 'Rice', g: 100, per: { kcal: 130, p: 2.7, c: 28, f: 0.3 }, meal: 'Lunch' },
    { id: 'f3', date: '2026-12-08', name: 'SECRETcake', g: 100, per: { kcal: 400, p: 5, c: 50, f: 20 } }], days: {} },
  /* 9 Dec: typed and imported by Anna. 8 and 7 Dec: through her own Garmin key and through the Starter connection. */
  daily: { '2026-12-09': { rhr: 51, hrv: 60, steps: 8000, stress: 33, note: 'SECRETnote', sleep: { total: 430, deep: 80 }, src: 'Garmin' },
    '2026-12-08': { hrv: 4444, rhr: 4444, sleep: { total: 4444 }, note: 'SECRETnote', via: 'garmin_personal' },
    '2026-12-07': { hrv: 4444, steps: 4444, via: 'garmin_starter', gk: ['hrv'] } },
  sleepFix: { '2026-12-07': { on: true, from: 1380, to: 420 } },
  activities: [{ id: 'a1', date: '2026-12-06', t: '09:15', type: 'run', name: 'Morning run', dur: 30, dist: 5, hr: 150, note: 'SECRETnote', gearN: 'SECRETbike', route: [[50.4, 30.5]], source: 'file', ext: 'file:1' }]
    .concat(['garmin_starter', 'garmin_personal', 'wahoo', 'polar', 'hammerhead', 'intervals', 'a_service_added_later'].map((v, i) => ({ id: 'v' + i, date: '2026-12-05', type: 'bike', name: 'SECRET' + v, dur: 60, via: v, ext: 'x:' + i })))
    .concat([{ id: 'a9', date: '2026-12-02', type: 'bike', dur: 70, dist: 21, kcal: 4444, source: 'file', ext: 'file:6', srcs: [{ ext: 'file:7', via: 'garmin_personal', keys: ['kcal'] }] }]),
  cycle: { log: [{ date: '2026-12-01', w: 'SECRETcycle' }] }, supp: { items: [{ name: 'SECRETpill' }] }, injuries: [{ w: 'SECRETknee' }],
  friends: [{ handle: 'SECRETfriend' }], forms: { x: { text: 'SECRETdraft' } }, coachlog: [{ text: 'SECRETai' }], photos: [{ url: 'SECRETphoto' }],
  gone: { 'sess:s0': 1, 'food:f3': 1 }, extGone: [] };

const LIVE = { STRIPE_SECRET_KEY: 'rk_live_madeup', STRIPE_WEBHOOK_SECRET: 'whsec_x', STRIPE_PRICE_MONTH: 'price_month', STRIPE_PRICE_YEAR: 'price_year' };
const LISTS = ['workouts', 'activities', 'weight', 'measurements', 'meals', 'daily'];

async function stand(env, gate) {
  const W = await boot({ gate, env: env || {} }), rows = (q, ...a) => W.DB.db.prepare(q).all(...a);
  const anna = W.user('anna'), ben = W.user('ben');
  const save = async (who, st) => is((await W.call('POST', 'state', { base: 0, enc: 'json', data: JSON.stringify(st) }, who)).status, 200, 'state write');
  await save(anna, ANNA);
  const make = async (who, name, health) => W.call('POST', 'own-api', { name: name || 'My sheet', health: !!health }, who);
  const get = (key, p, headers) => W.call('GET', 'v1/' + p, undefined, null, Object.assign(key ? { authorization: 'Bearer ' + key } : {}, headers));
  return Object.assign(W, { rows, anna, ben, save, make, get });
}

(async () => {
  await t('a key is shown once and only its hash is kept: no table holds the key', async () => {
    const W = await stand(), r = await W.make(W.anna, '  My   sheet ', true), key = r.data.key;
    is(r.status, 201); ok(/^ohk_[0-9a-f]{64}$/.test(key), 'the key is ohk_ and 256 bits');
    is((await W.get(key, 'me')).status, 200);
    const l = (await W.call('GET', 'own-api', undefined, W.anna)).data;
    is(l.keys.map(k => [k.id, k.name, k.health, k.used]), [[r.data.id, 'My sheet', true, new Date().toISOString().slice(0, 10)]]);
    ok(!JSON.stringify(l).includes(key.slice(4)), 'the list gives the key');
    for (const { name } of W.rows("SELECT name FROM sqlite_master WHERE type='table'")) ok(!JSON.stringify(W.rows('SELECT * FROM "' + name + '"')).includes(key.slice(4)), 'the key is in ' + name);
    is(W.rows('SELECT hash FROM api_keys')[0].hash, require('crypto').createHash('sha256').update(key).digest('hex'));
    ok((await W.make(W.anna)).data.key !== key, 'two keys are the same');
  });

  await t('the numbers a program gets are the ones Anna wrote down', async () => {
    const W = await stand(), key = (await W.make(W.anna, 'x', true)).data.key, items = async p => (await W.get(key, p)).data.items;
    is(await items('workouts'), [
      { id: 's2', date: '2026-12-07', name: 'Lower B', duration_min: 58, exercises: [{ exercise: 'Hip thrust machine', id: 'c_hip', sets: [{ kg: 40, reps: 10, warmup: true }, { kg: 120, reps: 10, rir: 2 }] }, { exercise: 'plank', id: 's_plank', sets: [{ kg: 0, reps: 0, seconds: 60 }] }] },
      { id: 's1', date: '2026-11-30', name: 'Lower A', duration_min: 55, exercises: [{ exercise: 'bench press', id: 's_bench_press', sets: [{ kg: 90, reps: 6, rir: 2 }] }] }]);
    is(await items('weight'), [{ date: '2026-12-08', kg: 61.2 }, { date: '2026-12-01', kg: 60.8 }]);
    is(await items('measurements'), [{ date: '2026-12-01', what: 'chest', value: 91.5, unit: 'cm' }, { date: '2026-12-01', what: 'waist', value: 70, unit: 'cm' }]);
    /* 200 g at 150 kcal, 10/20/5 per 100 g = 300 kcal, 20/40/10; 100 g of rice = 130 kcal, 2.7/28/0.3 */
    is(await items('meals'), [{ date: '2026-12-08', kcal: 430, protein_g: 22.7, carbs_g: 68, fat_g: 10.3, items: 2, entries: [
      { name: 'Greek yogurt', g: 200, meal: 'Breakfast', kcal: 300, protein_g: 20, carbs_g: 40, fat_g: 10 }, { name: 'Rice', g: 100, meal: 'Lunch', kcal: 130, protein_g: 2.7, carbs_g: 28, fat_g: 0.3 }] }]);
    /* 23:00 to 07:00 typed by hand is 480 minutes */
    is(await items('daily'), [{ date: '2026-12-09', sleep_min: 430, resting_hr: 51, hrv_ms: 60, steps: 8000 }, { date: '2026-12-07', sleep_min: 480, sleep_typed_by_hand: true }]);
    const act = await items('activities');
    is(act.map(x => [x.id, x.date, x.type, x.duration_min, x.distance_km, x.avg_hr, x.kcal]), [['a1', '2026-12-06', 'run', 30, 5, 150, null], ['a9', '2026-12-02', 'bike', 70, 21, null, null]]);
    const me = (await W.get(key, 'me')).data;
    is(LISTS.map(k => [me.lists[k].count, me.lists[k].first, me.lists[k].last]), [[2, '2026-11-30', '2026-12-07'], [2, '2026-12-02', '2026-12-06'], [2, '2026-12-01', '2026-12-08'], [2, '2026-12-01', '2026-12-01'], [1, '2026-12-08', '2026-12-08'], [2, '2026-12-07', '2026-12-09']]);
  });

  await t('nothing from a connected service, no friends, photos, cycle, pills, notes, drafts or AI words, no name or e-mail, at any address', async () => {
    const W = await stand(), key = (await W.make(W.anna, 'x', true)).data.key;
    for (const p of ['me'].concat(LISTS)) {
      const r = await W.get(key, p + '?limit=200'), s = JSON.stringify(r.data); is(r.status, 200, p);
      ok(!/SECRET|4444|example\.no|anna|30\.5|1994|"fat"|stress|via/.test(s), p + ' gives ' + (s.match(/.{0,40}(SECRET|4444|example\.no|anna|30\.5|1994|"fat"|stress|via).{0,40}/) || [])[0]);
    }
  });

  await t('sleep and heart rate go only with a key made for them', async () => {
    const W = await stand(), key = (await W.make(W.anna, 'x')).data.key;
    const d = await W.get(key, 'daily'); is([d.status, d.data.error, d.data.items], [403, 'api.health', undefined]);
    ok(!('daily' in (await W.get(key, 'me')).data.lists), 'me offers it');
    ok(!JSON.stringify((await W.get(key, 'activities')).data).includes('avg_hr'), 'the heart rate of a run');
  });

  await t('dates, a page at a time, and a wrong question', async () => {
    const W = await stand(), key = (await W.make(W.anna)).data.key, g = async p => (await W.get(key, p));
    is((await g('weight?from=2026-12-02')).data.items, [{ date: '2026-12-08', kg: 61.2 }]);
    is((await g('weight?to=2026-12-07&from=2026-12-01')).data.items, [{ date: '2026-12-01', kg: 60.8 }]);
    const a = (await g('workouts?limit=1')).data, b = (await g('workouts?limit=1&offset=' + a.next_offset)).data;
    is([a.total, a.next_offset, a.items[0].id, b.next_offset, b.items[0].id], [2, 1, 's2', null, 's1']);
    for (const p of ['weight?from=yesterday', 'weight?to=2026-02-30', 'weight?from=2026-12-08&to=2026-12-01']) is([(await g(p)).status, (await g(p)).data.error], [400, 'api.date'], p);
    for (const p of ['weight?limit=0', 'weight?limit=201', 'weight?offset=-1', 'weight?limit=x']) is((await g(p)).data.error, 'api.page', p);
    for (const p of ['', 'friends', 'state', 'constructor', '__proto__', 'workouts/s1']) is([(await g(p)).status, (await g(p)).data.error], [404, 'api.path'], p);
  });

  await t('a stranger gets nothing: no key, a wrong one, a session, a key in the address, somebody else\'s key', async () => {
    const W = await stand(), key = (await W.make(W.anna, 'Annas')).data.key, id = W.rows('SELECT id FROM api_keys')[0].id;
    const none = await W.get(null, 'weight'); is(none.status, 401);
    const wrong = [await W.get('ohk_' + '0'.repeat(64), 'weight'), await W.get(W.anna.token, 'weight'), await W.get(null, 'weight?key=' + key), await W.get(null, 'weight?access_token=' + key), await W.get(null, 'weight', { 'x-api-key': key }), await W.get(key + '0', 'weight'), await W.get("ohk_' OR 1=1 --", 'weight')];
    wrong.forEach((r, i) => is([r.status, r.data], [401, none.data], 'no ' + i));
    const benKey = (await W.make(W.ben, 'Bens', true)).data.key;
    for (const p of LISTS) is((await W.get(benKey, p + '?user_id=' + W.anna.id)).data.items, [], 'Ben gets ' + p);
    is((await W.call('GET', 'own-api', undefined, W.ben)).data.keys.map(k => k.name), ['Bens']);
    is((await W.call('POST', 'own-api/drop', { id }, W.ben)).status, 404, 'Ben drops a key of Anna'); is((await W.get(key, 'weight')).status, 200, 'and it works');
    for (const [m, p] of [['GET', 'own-api'], ['POST', 'own-api'], ['POST', 'own-api/drop']]) is((await W.call(m, p, m === 'GET' ? undefined : {})).status, 401, m + ' ' + p + ' signed out');
    /* the key opens its own addresses and nothing else, and those only to read */
    for (const p of ['state', 'own-api', 'me', 'billing/me', 'friends']) is((await W.call('GET', p, undefined, null, { authorization: 'Bearer ' + key })).status, 401, p + ' takes the key');
    for (const m of ['POST', 'PUT', 'PATCH', 'DELETE']) is((await W.call(m, 'v1/weight', m === 'POST' ? {} : undefined, null, { authorization: 'Bearer ' + key })).status, 405, m);
    ok(!(await W.get(key, 'weight', { origin: 'https://evil.example' })).headers.get('access-control-allow-origin'), 'open to any page');
  });

  await t('a revoked key stops at once', async () => {
    const W = await stand(), r = (await W.make(W.anna)).data; is((await W.get(r.key, 'weight')).status, 200);
    is((await W.call('POST', 'own-api/drop', { id: r.id }, W.anna)).status, 200);
    is([(await W.get(r.key, 'weight')).status, W.rows('SELECT * FROM api_keys').length], [401, 0]);
  });

  await t('three keys at most, also when they are asked for at the same moment; a key has a name', async () => {
    const W = await stand();
    is((await W.make(W.anna, '   ')).data.error, 'api.name');
    const s = (await Promise.all([1, 2, 3, 4, 5].map(i => W.make(W.anna, 'k' + i)))).map(r => r.status).sort();
    is([s, W.rows('SELECT * FROM api_keys').length], [[201, 201, 201, 409, 409], 3]);
    is((await W.make(W.ben)).status, 201, 'Ben has his own three');
  });

  await t('no Pro: no new key, and an old one says why and works again when Pro is back', async () => {
    const W = await stand(Object.assign({ PRO_LAUNCH: '2099-01-01' }, LIVE)), key = (await W.make(W.anna)).data.key;
    is((await W.get(key, 'weight')).status, 200, 'before the start everybody has it');
    for (let i = 1; i <= 30; i++) W.DB.db.prepare('INSERT INTO users (id, email, handle, created_at) VALUES (?,?,?,?)').run('seat' + i, 'seat' + i + '@example.no', 'seat' + i, 0);
    W.env.PRO_LAUNCH = '2026-01-01';
    const r = await W.get(key, 'weight'); is([r.status, r.data.error, r.data.items], [403, 'api.pro', undefined]); ok(/Pro/.test(r.data.message) && /free/.test(r.data.message), r.data.message);
    is([(await W.make(W.anna)).status, W.rows('SELECT * FROM api_keys').length], [402, 1], 'a new key');
    is((await W.call('GET', 'own-api', undefined, W.anna)).data.keys.length, 1, 'it is still listed, to be deleted');
    W.DB.db.prepare("INSERT INTO billing_subs (id,user_id,source,ext_id,status,started_at,updated_at) VALUES ('g1',?,'grant','g1','active',1,1)").run(W.anna.id);
    is((await W.get(key, 'weight')).status, 200, 'with Pro back');
  });

  await t('120 requests an hour for a key and 240 for an account, then 429 with Retry-After', async () => {
    const W = await stand(), ks = []; for (const n of ['a', 'b', 'c']) ks.push((await W.make(W.anna, n)).data.key);
    const burst = async (k, n) => { const c = {}; for (let i = 0; i < n; i++) { const r = await W.get(k, 'weight'); c[r.status] = (c[r.status] || 0) + 1 } return c };
    is(await burst(ks[0], 121), { 200: 120, 429: 1 }); is(await burst(ks[1], 120), { 200: 120 }); is(await burst(ks[2], 1), { 429: 1 }, 'the account');
    const r = await W.get(ks[0], 'weight'), s = +r.headers.get('retry-after'); ok(s > 3500 && s <= 3600, 'retry-after ' + s); is([r.data.error, r.data.retry_after], ['api.limit', s]);
    is((await W.get((await W.make(W.ben)).data.key, 'weight')).status, 200, 'Ben is not held by it');
    W.DB.db.prepare('UPDATE rate_hits SET at = at - 3600001').run(); is((await W.get(ks[0], 'weight')).status, 200, 'an hour later');
  });

  await t('guessing keys is stopped by network, and the right key still works from there', async () => {
    const W = await stand(), key = (await W.make(W.anna)).data.key, h = { 'cf-connecting-ip': '203.0.113.7' }, c = {};
    for (let i = 0; i < 62; i++) { const s = (await W.get('ohk_' + String(i).padStart(64, '0'), 'weight', h)).status; c[s] = (c[s] || 0) + 1 }
    is(c, { 401: 60, 429: 2 }); is((await W.get(key, 'weight', h)).status, 200);
  });

  await t('no consent to keep a copy, or under 16: the key is refused, and so is a new one', async () => {
    const W = await stand({}, false), key = (await W.make(W.anna)).data.key;
    W.DB.db.prepare("UPDATE consents SET granted = 0 WHERE kind = 'sync'").run();
    is([(await W.get(key, 'weight')).data.error, (await W.make(W.anna)).data.error], ['api.sync', 'api.sync']);
    W.DB.db.prepare("UPDATE consents SET granted = 1 WHERE kind = 'sync'").run();
    W.DB.db.prepare('UPDATE account_age SET born = ?').run(new Date().getUTCFullYear() - 13);
    is([(await W.get(key, 'weight')).data.error, (await W.make(W.anna)).data.error], ['api.age', 'api.age']);
  });

  await t('the account erased: its keys are gone and answer like any wrong one', async () => {
    const W = await stand(), key = (await W.make(W.anna)).data.key, bk = (await W.make(W.ben)).data.key;
    const { eraseUser } = await import(path.join(ROOT, 'worker', 'account.js')); await eraseUser(W.env, { id: W.anna.id, email: 'anna@example.no' });
    is(W.rows('SELECT user_id FROM api_keys').map(x => x.user_id), [W.ben.id]);
    is([(await W.get(key, 'weight')).status, (await W.get(bk, 'weight')).status], [401, 200]);
  });

  await t('the names of the tape places are the app\'s own', async () => {
    const { TAPE } = await import(path.join(ROOT, 'worker', 'own-data.js')), src = fs.readFileSync(path.join(ROOT, 'public/js/domain/training.js'), 'utf8');
    const m = src.slice(src.indexOf('const MEASURE=['), src.indexOf('const MEASURE_KEYS')); is(TAPE, [...m.matchAll(/\['([A-Za-z]+)','/g)].map(x => x[1]));
  });

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
