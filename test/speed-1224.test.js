/* The app was slow in three daily places (speed check of 24 Dec; Ivan: «чи нічого не лагає»): ticking a set wrote the
   whole state twice, Food and Health walked the whole diary for every day they asked about, and the day's caffeine cleaned
   every name of the food base again for every entry. Held here as WORK, which no busy machine can blur, and as the same
   answers: a kept diary must never show yesterday's.

     node test/speed-1224.test.js                                                                             */
const { boot } = require('./probe.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); console.log('PASS ' + n); pass++; } catch (e) { console.log('FAIL ' + n + ': ' + (e && e.message)); fail++; } }
function ok(c, m) { if (!c) throw new Error(m || 'not true'); }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b)); }
(async () => {
  const P = await boot({ lang: 'en' }); if (!P) { console.log('SKIP: playwright is not installed here'); process.exit(1); }
  const p = P.page;
  /* a year of diary, every entry one the app's own base holds */
  await p.evaluate(() => { const F = FOOD_BASE.filter(x => x.per && x.per.kcal > 0); ST.food.log = [];
    for (let d = 0; d < 365; d++) for (let i = 0; i < 6; i++) { const f = F[(d * 7 + i * 31) % F.length]; ST.food.log.push({ id: 'y' + d + '_' + i, date: addDays(today(), -d), t: '1' + i + ':00', name: f.name, g: 100, per: Object.assign({}, f.per), kcal: f.per.kcal, p: f.per.p, c: f.per.c, f: f.per.f }); }
    save(); });

  await t('one tick of a set writes the state once, and the set and its rest are both in it', async () => {
    const r = await p.evaluate(() => { ST.settings.autoWarm = false; ST.settings.wmode = {};
      ST.draft = { id: 'd1', date: today(), start: Date.now(), entries: [{ exId: 's_bench_press', sets: [1, 2, 3].map(() => ({ w: 40, reps: 8, rir: '', done: false })), tgt: {} }] };
      const k = 0; save(); NAV = [{ screen: 'log', params: {} }]; TAB = 'train'; render(); doneSet(k, 0);   // the first tick ever also keeps that its hint was shown
      const was = Storage.prototype.setItem; let n = 0; Storage.prototype.setItem = function (a) { if (a === KEY) n++; return was.apply(this, arguments); };
      ST.draft.rest = null; try { doneSet(k, 1); } finally { Storage.prototype.setItem = was; }
      const kept = JSON.parse(localStorage.getItem(KEY)).draft; return { n, done: kept.entries[k].sets[1].done, rest: !!kept.rest && kept.rest.end > Date.now() }; });
    is(r, { n: 1, done: true, rest: true }); });
  await t('a rest started by itself is still kept at once', async () => {
    is(await p.evaluate(() => { ST.draft.rest = null; save(); startRest(90, 0); return !!JSON.parse(localStorage.getItem(KEY)).draft.rest; }), true); });

  await t('Food and Health read the diary a few times in one draw, not once per day they ask about', async () => {
    for (const tab of ['food', 'health']) { const n = await p.evaluate(tab => { TAB = 'me'; NAV = []; render(); save(); let n = 0; const L = ST.food.log, first = L[0], date = first.date;
        Object.defineProperty(first, 'date', { get() { n++; return date; }, enumerable: true, configurable: true });
        try { TAB = tab; render(); } finally { Object.defineProperty(first, 'date', { value: date, writable: true, enumerable: true, configurable: true }); } return n; }, tab);
      ok(n > 0 && n <= 40, tab + ' read the first entry ' + n + ' times'); } });
  await t('the names of the food base are cleaned once, not for every entry', async () => {
    const n = await p.evaluate(() => { caffeineDay(today()); const was = window.cafText || cafText, r = String.prototype.toLowerCase; let n = 0; String.prototype.toLowerCase = function () { n++; return r.call(this); };
      try { cafBaseId({ name: 'something nobody sells' }); } finally { String.prototype.toLowerCase = r; } return n; });
    ok(n <= 2, n + ' names cleaned for one entry'); });
  await t('every food of the base is found by each of its names as before: the first in the list', async () => {
    const bad = await p.evaluate(() => { const first = {}; FOOD_BASE.forEach(x => [x.name, x.en, x.no].forEach(s => { const k = s && cafText(s); if (k && !(k in first)) first[k] = x.base; }));
      return Object.keys(first).filter(k => cafBaseId({ name: k }) !== first[k]).length + (cafBaseId({ name: 'zzz' }) === null ? 0 : 1); });
    is(bad, 0); });

  await t('the day’s food is the diary’s own after every kind of change, saved or not', async () => {
    const r = await p.evaluate(() => { const d = today(), y = addDays(d, -1), out = [], see = n => { const w = x => ST.food.log.filter(f => f.date === x).map(f => f.id).join(); if (dayFood(d).map(f => f.id).join() !== w(d) || dayFood(y).map(f => f.id).join() !== w(y)) out.push(n); };
      const e = id => Object.assign({}, ST.food.log[0], { id }); see('as it is');
      ST.food.log.push(e('a')); see('added, no save'); save(); see('added');
      ST.food.log = ST.food.log.filter(f => f.id !== 'a').concat(e('b')); see('list replaced, the same length, no save');
      ST.food.log.find(f => f.id === 'b').date = y; save(); see('moved to another day');
      ST = JSON.parse(JSON.stringify(ST)); ST.food.log.find(f => f.id === 'b').date = d; see('the state replaced, as a sync does');
      const L = dayFood(d); L.length = 0; see('what is handed out is a copy'); if (dayFood('1999-01-01').length) out.push('an empty day'); return out; });
    is(r, []); });
  is(P.errors, []); await P.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
