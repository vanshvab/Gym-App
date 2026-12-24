/* The phone's own age range in the store app (stores audit of 23 Dec, point 15, Texas and California; Ivan: «теж
   виправляй»): domain/age-policy.js ageStoreRead, data/age.js, worker/age.js `store`. The running app (test/probe.js)
   against the real Worker (test/worker-harness.js); only the native shell's answer is stood in, worded as Apple's
   documentation words lowerBound and upperBound (AgeRangeService.AgeRange, read 24 Dec 2026).

   Expected, from the rule that the younger answer wins: the store can close, never open; it answers our question only
   when it is sure of 16; said nothing, the app asks as before; the server decides, and keeps a class and no range.

     node test/age-store.test.js                                                                            */
const { boot } = require('./probe.js');
const H = require('./worker-harness.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++; } }
function ok(c, m) { if (!c) throw new Error(m || 'not true'); }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); }
const Y = new Date().getFullYear();

/* o.said: what the shell answers ('no' = it cannot); o.shell false = a browser; o.born: a year in the profile. */
async function open(W, u, o) {
  const asked = [], P = await boot({ lang: o.lang || 'en', seed: 'lifter', wire: async pg => {
    await pg.route('**/api/**', async r => { const q = r.request(), x = new URL(q.url()), init = { method: q.method(), headers: q.headers() }, b = q.postData(); if (b != null && init.method !== 'GET') init.body = b;
      if (x.pathname === '/api/age' && b) asked.push(JSON.parse(b));
      const s = await W.fetchRaw(new Request('https://overhuman.app' + x.pathname + x.search, init)), h = {}; s.headers.forEach((v, k) => { h[k] = v; }); await r.fulfill({ status: s.status, headers: h, body: Buffer.from(await s.arrayBuffer()) }); });
    await pg.addInitScript(o => { window.__gates = []; if (o.shell === false) { window.OverhumanShell = { ageRange: async () => o.said }; return; } window.Capacitor = { getPlatform: () => 'ios' };
      window.OverhumanShell = o.said === undefined ? {} : { ageRange: async x => { window.__gates.push(x.gates); if (o.said === 'no') throw new Error('notAvailable'); return o.said; } }; }, { shell: o.shell, said: o.said });
  }, state: `CL().token=${JSON.stringify(u.token)};CL().user={id:${JSON.stringify(u.id)},handle:'x',name:'X'};delete ST.profile.bday;ST.profile.born=${o.born || 'null'};` });
  if (!P) { console.log('SKIP: playwright is not installed here'); process.exit(1); }
  await P.page.reload({ waitUntil: 'load' });
  await P.page.waitForFunction(() => CL().age !== undefined && !SYNCING, null, { timeout: 8000 }); await P.page.waitForTimeout(500);
  P.see = () => P.page.evaluate(() => ({ under: !!document.querySelector('[data-age="under"]'), asks: !!document.querySelector('[data-consent="age"]'), cls: ageClassNow() }));
  return Object.assign(P, { asked });
}
const row = (W, u) => W.DB.db.prepare('SELECT decl, born, store FROM account_age WHERE user_id = ?').get(u.id);

(async () => {
  const W = await H.boot(), fresh = h => W.user(h, h, { consent: false, age: false });

  await t('a phone that says 16 or 17: not asked again, and closed until 18 on the phone and the server', async () => {
    const u = fresh('a'), P = await open(W, u, { said: { lower: 16, upper: 18 } });
    is(await P.see(), { under: false, asks: false, cls: 'minor' }); is(await P.page.evaluate(() => window.__gates), [[16, 18]]);
    is(row(W, u), { decl: 1, born: null, store: 'minor' }); is(await P.page.evaluate(() => [ageAllowsNow('deficit'), phaseKindFor('cut')]), [false, 'maintain']); is(P.errors, []); await P.close(); });

  await t('under 16 by the phone, over by the profile: the younger wins, and the screen says where to put it right', async () => {
    const u = W.user('b', 'b', { age: false }), P = await open(W, u, { said: { lower: null, upper: 16 }, born: 1990 });
    is(await P.see(), { under: true, asks: false, cls: 'under' }); ok(await P.page.$('[data-age="store"]')); is(row(W, u).store, 'under');
    const r = await W.call('POST', 'state', { rev: 0, data: '{}' }, u); is([r.status, r.data.error], [403, 'age.under16'], 'the server keeps a copy'); await P.close(); });

  await t('an adult by the phone, sixteen by the profile: still sixteen; with no date it opens nothing for adults', async () => {
    const u = fresh('c'), P = await open(W, u, { said: { lower: 18, upper: null }, born: Y - 17 }); is((await P.see()).cls, 'minor'); await P.close();
    const v = fresh('d'), Q = await open(W, v, { said: { lower: 18, upper: null } }); is(await Q.see(), { under: false, asks: false, cls: 'unknown' }); is(await Q.page.evaluate(() => ageAllowsNow('deficit')), false); await Q.close(); });

  for (const [n, said, shell] of [['declined', { declined: true }], ['not available', 'no'], ['nothing said', { lower: null, upper: null }], ['a shell without it', undefined], ['a browser', { lower: 16, upper: 18 }, false]])
    await t('the app asks "Are you 16 or over?" itself: ' + n, async () => { const u = fresh('q' + n.length), P = await open(W, u, { said, shell }); is(await P.see(), { under: false, asks: true, cls: 'unknown' }); is(row(W, u), undefined); is(P.asked, []); await P.close(); });

  await t('a range over both sides of 16: the app asks, and the answer goes with what the phone said', async () => {
    const u = fresh('e'), P = await open(W, u, { said: { lower: 13, upper: 18 }, lang: 'uk' }); is(await P.see(), { under: false, asks: true, cls: 'unknown' });
    await P.page.click('[data-consent="age"] [data-yes]'); await P.page.waitForFunction(() => CL().age); is(row(W, u), { decl: 1, born: null, store: 'minor' }); is((await P.see()).cls, 'minor');
    await P.page.reload({ waitUntil: 'load' }); await P.page.waitForTimeout(900); is(await P.page.evaluate(() => [window.__gates.length, ageClassNow()]), [0, 'minor'], 'asked the phone again the same month'); await P.close(); });

  /* ---------- the server alone ---------- */
  const say = (u, b) => W.call('POST', 'age', b, u);
  await t('a birthday: the phone says 16 now, and the account opens; "under 16" said by the person does not', async () => {
    const u = fresh('f'); is((await say(u, { store: 'under' })).data.cls, 'under'); is((await say(u, { decl: true })).data.cls, 'under', 'without the store'); is((await say(u, { decl: true, store: 'minor' })).data.cls, 'minor'); is((await say(u, { store: 'adult' })).data.cls, 'unknown');
    const v = fresh('g'); await say(v, { decl: false }); is((await say(v, { decl: true, store: 'adult' })).data.cls, 'under'); });
  await t('a date never moves a phone’s "under 18" older, and what the store says stays when a date is sent', async () => {
    const u = fresh('h'); await say(u, { decl: true, store: 'minor' }); const r = await say(u, { decl: true, bday: '1990-05-01' }); is([r.data.cls, r.data.store, r.data.born], ['minor', 'minor', 1990]); is((await W.call('GET', 'age', undefined, u)).data.store, 'minor'); });
  await t('nonsense from the phone is not an answer', async () => { const u = fresh('i'); for (const b of [{ store: 'x' }, { store: 18 }, { store: 'adult' }, { store: 'minor' }, {}]) is((await say(u, b)).data.error, 'age.decl', JSON.stringify(b)); is(row(W, u), undefined); });
  await t('an adult by date and under 18 by the phone is a minor to the rest of the server: who may be found, what the owner may open', async () => {
    const u = W.user('j');
    const { adultRow } = await import('../worker/social.js'), { knownAdult } = await import('../worker/admin.js'), rec = () => W.DB.db.prepare('SELECT * FROM account_age WHERE user_id = ?').get(u.id);
    is([adultRow(rec(), Date.now()), await knownAdult(W.env, u.id)], [true, true], 'before'); await say(u, { decl: true, store: 'minor' }); is([adultRow(rec(), Date.now()), await knownAdult(W.env, u.id)], [false, false]); });
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
