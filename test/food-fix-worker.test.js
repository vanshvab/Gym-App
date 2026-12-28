/* OVERHUMAN — shared corrections of a product's numbers through the REAL
   Worker on the real schema (test/worker-harness.js, worker/food-fix.js).

   Ivan, 20 Dec: «Якщо… 3 людини… це стає правилом»; «Не повинна бути
   інформація, хто виправив, чому виправив». Held here:
     - what is stored cannot name a person or carry free text (the columns of
       schema.sql AND the rows a real submission writes);
     - 3 different adults agreeing within 5 % make the value everyone's, and
       their tokens are deleted the moment it is decided;
     - 2 are not enough, one person three times is one, a minor, a new account
       or one with too few days of food does not count;
     - 3 who disagree roll a shared value back; the owner can roll back by hand;
     - tokens older than 90 days are swept;
     - without FOOD_FIX_KEY nothing is accepted and nothing is served. */
const fs = require('fs'), path = require('path');
const H = require('./worker-harness.js');
const KEY = { FOOD_FIX_KEY: 'test-only-key' };
const YOG = '9300658410130';

let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++ } catch (e) { console.log('FAIL ' + n + ': ' + e.message); fail++ } }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)) }
const rows = (W, sql, ...a) => W.DB.db.prepare(sql).all(...a);

/* A stored copy with food on `days` different days (the phone's own shape). */
function foodOn(W, u, days) {
  const log = [];
  for (let i = 0; i < days; i++) log.push({ id: 'e' + i, date: '2026-12-' + String(10 + i).padStart(2, '0'), name: 'x', g: 100, per: { kcal: 100, p: 1, c: 1, f: 1 } });
  const data = JSON.stringify({ food: { log } });
  W.DB.db.prepare('INSERT INTO user_state (user_id, rev, enc, parts, bytes, updated_at) VALUES (?, 1, ?, 1, ?, 1)').run(u.id, 'json', data.length);
  W.DB.db.prepare('INSERT INTO user_state_parts (user_id, part, data) VALUES (?, 0, ?)').run(u.id, data);
  return u;
}
/* An adult whose account is old (the harness makes created_at 1 ms after 1970) with food on 3 days. */
const adult = (W, h, o) => foodOn(W, W.user(h, h, o), 3);
/* The yoghurt with the protein a person typed from its label (87 kcal, carbs 13, fat 1.9). */
const yog = p => ({ product: YOG, kcal: 87, p, c: 13, f: 1.9 });
const shared = W => rows(W, 'SELECT nutrient, value, n FROM food_fix_shared WHERE product = ? ORDER BY nutrient', YOG);
const sharedP = W => (shared(W).find(r => r.nutrient === 'p') || {}).value;

(async () => {
  await t('the stored tables have no column that could name a person or hold free text', async () => {
    const sql = fs.readFileSync(path.join(H.ROOT, 'schema.sql'), 'utf8');
    const W = await H.boot({ env: KEY });
    const allowed = { product: 'TEXT', nutrient: 'TEXT', value: 'REAL', tok: 'TEXT', day: 'TEXT', n: 'INTEGER' };
    for (const tb of ['food_fix_pending', 'food_fix_shared']) {
      ok(new RegExp('CREATE TABLE IF NOT EXISTS ' + tb + '\\b').test(sql), tb + ' is not in schema.sql');
      const cols = W.DB.db.prepare('PRAGMA table_info(' + tb + ')').all();
      cols.forEach(c => ok(allowed[c.name] === c.type, tb + '.' + c.name + ' ' + c.type + ' is not one of the allowed columns'));
    }
    /* … and what a real submission writes into them holds only those shapes. */
    const a = adult(W, 'anna'), b = adult(W, 'bjorn'), c = adult(W, 'carl'), d = adult(W, 'dina');
    for (const [u, p] of [[a, 4.4], [b, 4.5], [c, 4.3], [d, 4.4]]) is((await W.call('POST', 'food/fix', Object.assign(yog(p), { note: 'my reason', name: 'Anna', at: Date.now() }), u)).status, 200);
    const all = rows(W, 'SELECT * FROM food_fix_pending').concat(rows(W, 'SELECT * FROM food_fix_shared'));
    ok(all.length > 0, 'nothing was stored (self-check)');
    const ids = [a, b, c, d].flatMap(u => [u.id, u.handle, u.handle + '@example.no']);
    all.forEach(r => {
      ok(/^\d{8,14}$|^b:[a-z0-9-]+$/.test(r.product), 'product ' + r.product);
      ok(['kcal', 'p', 'c', 'f'].includes(r.nutrient), 'nutrient ' + r.nutrient);
      ok(/^\d{4}-\d{2}-\d{2}$/.test(r.day), 'day finer than a date: ' + r.day);
      if (r.tok != null) ok(/^[0-9a-f]{64}$/.test(r.tok), 'tok is not an opaque hash: ' + r.tok);
      const text = JSON.stringify(r);
      ids.forEach(x => ok(text.indexOf('"' + x + '"') < 0 && !(r.tok || '').includes(x), 'a row names ' + x));
      ok(!/reason|Anna/.test(text), 'free text was stored');
    });
  });

  await t('three adults agreeing on 4.3–4.5 g of protein make 4.4 everyone’s, and their tokens go', async () => {
    const W = await H.boot({ env: KEY });
    const a = adult(W, 'anna'), b = adult(W, 'bjorn'), c = adult(W, 'carl');
    is((await W.call('POST', 'food/fix', yog(4.4), a)).data, { ok: true, counted: true });
    await W.call('POST', 'food/fix', yog(4.5), b);
    is(sharedP(W), undefined, 'two are not enough');
    await W.call('POST', 'food/fix', yog(4.3), c);
    is(sharedP(W), 4.4);
    is(rows(W, "SELECT COUNT(*) AS k FROM food_fix_pending WHERE product = ? AND nutrient = 'p'", YOG)[0].k, 0, 'tokens left after the decision');
    const g = await W.call('GET', 'food/fix?p=' + YOG + ',1234', undefined, null);
    is(g.status, 200); is(g.data.fix[YOG].p, 4.4);
  });

  await t('one person sending three times is one contributor', async () => {
    const W = await H.boot({ env: KEY });
    const a = adult(W, 'anna');
    for (let i = 0; i < 3; i++) await W.call('POST', 'food/fix', yog(4.4), a);
    is(sharedP(W), undefined);
  });

  await t('a minor, a new account or one with food on 2 days does not count', async () => {
    const W = await H.boot({ gate: false, env: KEY });      // the rule under the 18+ door (test/adults-only.test.js), by itself
    const kid = foodOn(W, W.user('kid', 'kid', { born: 2010 }), 30);
    is((await W.call('POST', 'food/fix', yog(4.4), kid)).data, { ok: true, counted: false }, 'minor');
    const fresh = foodOn(W, W.user('fresh'), 30);
    W.DB.db.prepare('UPDATE users SET created_at = ? WHERE id = ?').run(Date.now() - 13 * 86400000, fresh.id);
    is((await W.call('POST', 'food/fix', yog(4.4), fresh)).data.counted, false, '13 days old');
    const few = foodOn(W, W.user('few'), 2);
    is((await W.call('POST', 'food/fix', yog(4.4), few)).data.counted, false, '2 days of food');
    is(rows(W, 'SELECT COUNT(*) AS k FROM food_fix_pending')[0].k, 0);
  });

  await t('numbers that do not add up are refused (Ivan’s 21 g of fat on a 420 kcal granola)', async () => {
    const W = await H.boot({ env: KEY });
    const a = adult(W, 'anna');
    is((await W.call('POST', 'food/fix', { product: '4000000000000', kcal: 420, p: 10, c: 60, f: 21 }, a)).status, 400);
    is((await W.call('POST', 'food/fix', { product: '4000000000000', kcal: 420, p: 10, c: 60, f: 16 }, a)).status, 200);
    is((await W.call('POST', 'food/fix', { product: 'Anna’s soup', kcal: 60, p: 3, c: 7, f: 2 }, a)).status, 400, 'a name is no product');
  });

  await t('three who disagree roll a shared value back', async () => {
    const W = await H.boot({ env: KEY });
    W.DB.db.prepare("INSERT INTO food_fix_shared VALUES (?, 'p', 4.4, 3, '2026-12-01')").run(YOG);
    const [d, e, f] = ['dina', 'erik', 'frida'].map(h => adult(W, h));
    /* 6, 8 and 10 g with 87 kcal do not add up, so carbs move to keep the energy: 87 − 9·1.9 − 4p = 4c */
    for (const [u, p] of [[d, 6], [e, 8], [f, 10]]) {
      const c = Math.round((87 - 9 * 1.9 - 4 * p) / 4 * 10) / 10;
      is((await W.call('POST', 'food/fix', { product: YOG, kcal: 87, p, c, f: 1.9 }, u)).status, 200);
    }
    is(sharedP(W), undefined, 'still shared after 3 disagreed');
  });

  await t('the owner rolls a value back by hand; nobody else can', async () => {
    const W = await H.boot({ env: KEY });
    W.DB.db.prepare("INSERT INTO food_fix_shared VALUES (?, 'p', 4.4, 3, '2026-12-01')").run(YOG);
    const someone = W.user('anna'), boss = W.owner('boss');
    is((await W.call('POST', 'food/fix/rollback', { product: YOG, nutrient: 'p' }, someone)).status, 403);
    is(sharedP(W), 4.4);
    is((await W.call('POST', 'food/fix/rollback', { product: YOG, nutrient: 'p' }, boss)).status, 200);
    is(sharedP(W), undefined);
  });

  await t('tokens older than 90 days are swept; 90 days old stay', async () => {
    const W = await H.boot({ env: KEY });
    const { foodFixSweep } = await import(path.join(H.ROOT, 'worker', 'food-fix.js'));
    const ins = W.DB.db.prepare("INSERT INTO food_fix_pending VALUES (?, 'p', 4.4, ?, ?)");
    ins.run(YOG, 'a'.repeat(64), '2026-09-21'); ins.run(YOG, 'b'.repeat(64), '2026-09-20');
    await foodFixSweep(W.env, Date.parse('2026-12-20T12:00:00Z'));
    is(rows(W, 'SELECT day FROM food_fix_pending').map(r => r.day), ['2026-09-21']);
  });

  await t('without FOOD_FIX_KEY nothing is accepted and nothing is served', async () => {
    const W = await H.boot({ env: {} });
    W.DB.db.prepare("INSERT INTO food_fix_shared VALUES (?, 'p', 4.4, 3, '2026-12-01')").run(YOG);
    const a = adult(W, 'anna');
    is((await W.call('POST', 'food/fix', yog(4.4), a)).status, 503);
    is((await W.call('GET', 'food/fix?p=' + YOG, undefined, null)).data, { fix: {} });
  });

  await t('a contribution needs an account', async () => {
    const W = await H.boot({ env: KEY });
    is((await W.call('POST', 'food/fix', yog(4.4), null)).status, 401);
  });

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
