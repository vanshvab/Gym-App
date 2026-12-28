/* OVERHUMAN — coach accounts on the real Worker and the real schema (worker/coach.js, docs/specs/coach-accounts.md)

   Olga is the coach, Anna the athlete, Ben a stranger who is a coach too, Kid is 16. Anna's records are in the app's own
   shape (core/store.js blank(), domain/calendar.js ST.cal); every number a coach must get is worked out by hand beside its
   check. Everything that must never reach a coach is planted with a word starting with SECRET, or the number 4444 for a
   reading a connected service brought; no answer to the coach may hold one.

     node test/worker-coach.test.js
*/
const { boot } = require('./worker-harness.js');
let pass = 0, fail = 0;
async function t(n, f) { try { await f(); pass++; console.log('PASS ' + n) } catch (e) { fail++; console.log('FAIL ' + n + ': ' + e.message) } }
function is(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)) }
function ok(c, m) { if (!c) throw new Error(m || 'not true') }

const WK = '2026-12-07', TODAY = '2026-12-12';   // a Monday, and the Saturday of that week
const cal = (id, date, o) => Object.assign({ id, at: 1, off: false, date, t: null, sport: 'gym', sub: '', src: 'free', kind: '', name: '', note: '' }, o);
const ANNA = { v: 2, profile: { name: 'SECRETname', born: 1994, height: 168,
    bw: [{ date: '2026-12-01', kg: 61 }, { date: '2026-12-08', kg: 60.5 }], ms: [{ date: '2026-12-08', waist: 70, fat: 23, note: 'SECRETnote' }] },
  settings: { unit: 'kg' },
  sessions: [
    { id: 'sp', date: '2026-11-30', dayName: 'Lower A', entries: [{ exId: 's_bench_press', sets: [{ w: 95, reps: 5, rir: 2, done: true }] }] },
    { id: 's1', date: '2026-12-07', dayName: 'Lower A', note: 'SECRETnote', entries: [{ exId: 's_bench_press', note: 'SECRETnote', lo: 5, hi: 8, rir: 2, sets: [
      { w: 60, reps: 8, warm: true, done: true }, { w: 100, reps: 5, rir: 2, done: true }, { w: 100, reps: 5, rir: 1, done: true }, { w: 100, reps: 5, done: false }] }] },
    { id: 's2', date: '2026-12-09', dayName: 'Upper', entries: [{ exId: 's_back_squat', sets: [{ w: 140, reps: 5, rir: 2, done: true }] }] },
    { id: 'sg', date: '2026-12-10', dayName: 'SECRETgarmin', via: 'garmin_personal', entries: [{ exId: 's_bench_press', sets: [{ w: 4444, reps: 5, done: true }] }] },
    { id: 's0', date: '2026-12-11', dayName: 'SECRETdeleted', entries: [{ exId: 's_bench_press', sets: [{ w: 4444, reps: 5, done: true }] }] }],
  cal: { c1: cal('c1', '2026-12-07'), c2: cal('c2', '2026-12-09'), c3: cal('c3', '2026-12-11', { name: 'Legs' }), c4: cal('c4', '2026-12-12'),
    c5: cal('c5', '2026-12-10', { sport: 'run' }), c6: cal('c6', '2026-12-08', { off: true }), c7: cal('c7', '2026-12-14') },
  food: { goals: { kcal: 2500, p: 160, c: 0, f: 0 }, log: [
    { id: 'f1', date: '2026-12-08', name: 'Greek yogurt', g: 200, per: { kcal: 150, p: 10, c: 20, f: 5 } },
    { id: 'f2', date: '2026-12-08', name: 'Rice', g: 100, per: { kcal: 130, p: 2.7, c: 28, f: 0.3 } },
    { id: 'f3', date: '2026-12-09', name: 'SECRETcake', g: 100, per: { kcal: 4444, p: 5, c: 50, f: 20 } }], days: {} },
  daily: { '2026-12-09': { rhr: 51, hrv: 60, stress: 33, note: 'SECRETnote', sleep: { total: 430 } },
    '2026-12-08': { hrv: 4444, rhr: 4444, via: 'garmin_personal' }, '2026-12-10': { hrv: 4444, rhr: 4444, gk: ['hrv'], via: 'garmin_starter' } },
  cycle: { periods: [{ id: '2026-12-01', date: '2026-12-01', end: '2026-12-05', w: 'SECRETcycle' }], days: [] },
  supp: { items: [{ name: 'SECRETpill' }] }, injuries: [{ w: 'SECRETknee' }], friends: [{ handle: 'SECRETfriend' }],
  coachlog: [{ text: 'SECRETai' }], photos: [{ url: 'SECRETphoto' }], activities: [{ id: 'a1', date: '2026-12-08', type: 'run', gearN: 'SECRETshoe', route: [[59.9, 10.7]] }],
  gone: { 'sess:s0': 1, 'food:f3': 1 } };
const leaks = o => { const s = JSON.stringify(o); return /SECRET|4444/.test(s) ? s.match(/.{0,40}(SECRET|4444).{0,40}/)[0] : null };

async function stand(env) {
  const W = await boot({ env: env || {} }), rows = (q, ...a) => W.DB.db.prepare(q).all(...a);
  const olga = W.user('olga', 'Olga'), anna = W.user('anna', 'Anna'), ben = W.user('ben', 'Ben'), kid = W.user('kid', 'Kid', { born: 2010 });
  const st = await W.call('POST', 'state', { base: 0, enc: 'json', data: JSON.stringify(ANNA) }, anna);
  is(st.status, 200, 'state write');
  /* Anna lets the cycle be kept and used: it still never reaches a coach */
  W.DB.db.prepare("INSERT OR REPLACE INTO consents (user_id,kind,granted,at,v) VALUES (?,'cycle',1,1,'1')").run(anna.id);
  const c = (m, p, b, who) => W.call(m, p, b, who);
  const coach = async who => is((await c('POST', 'coach/terms', { v: 1 }, who)).status, 200, 'terms');
  const link = async () => { await coach(olga); const inv = await c('POST', 'coach/invite', {}, olga); is(inv.status, 200, 'invite');
    const a = await c('POST', 'coach/accept', { code: inv.data.code }, anna); is(a.status, 200, 'accept'); return a.data.link };
  const perm = async (l, cat, on, who) => c('POST', 'coach/perms', { link: l, cat, on, v: 1 }, who || anna);
  const page = (l, who) => c('GET', 'coach/athlete/' + l + '?wk=' + WK + '&today=' + TODAY, undefined, who || olga);
  return Object.assign(W, { rows, olga, anna, ben, kid, c, coach, link, perm, page });
}
const ALL = ['train', 'progress', 'food', 'body', 'photos', 'recovery'];

(async () => {
  await t('only an adult coach with Pro and the agreement can invite', async () => {
    const W = await stand();
    is((await W.c('POST', 'coach/invite', {}, W.olga)).status, 403, 'no agreement yet');
    is((await W.c('POST', 'coach/terms', { v: 0 }, W.olga)).status, 400, 'an old wording');
    is((await W.c('POST', 'coach/terms', { v: 1 }, W.kid)).status, 403, 'a 16-year-old');
    is((await W.c('POST', 'coach/terms', { v: 1 }, null)).status, 401, 'not signed in');
    await W.coach(W.olga);
    const inv = await W.c('POST', 'coach/invite', {}, W.olga);
    is(inv.status, 200); ok(/^[A-HJ-NP-Z2-9]{8}$/.test(inv.data.code), 'eight letters with no 0/O/1/I/L: ' + inv.data.code);
    ok(!JSON.stringify(W.rows('SELECT * FROM coach_links')).includes(inv.data.code), 'the code is kept only as its hash');
  });
  await t('once Pro is sold, a coach without it cannot take the agreement', async () => {
    const W = await stand({ PRO_LAUNCH: '2026-01-01', STRIPE_SECRET_KEY: 'rk_live_madeup', STRIPE_WEBHOOK_SECRET: 'whsec_x', STRIPE_PRICE_MONTH: 'price_month' });
    /* worker/billing.js: the first 30 accounts are testers and one made after the launch has 14 days. Olga came on 2 January,
       behind 30 others, and has bought nothing. */
    for (let i = 0; i < 30; i++) W.DB.db.prepare('INSERT INTO users (id,email,handle,name,created_at) VALUES (?,?,?,?,1)').run('early' + i, 'e' + i + '@example.no', 'e' + i, 'E');
    W.DB.db.prepare('UPDATE users SET created_at = ? WHERE id = ?').run(Date.parse('2026-01-02'), W.olga.id);
    is((await W.c('POST', 'coach/terms', { v: 1 }, W.olga)).status, 402);
  });
  await t('accepting shares nothing: every category is off and the coach sees only a name', async () => {
    const W = await stand(), l = await W.link();
    const mine = (await W.c('GET', 'coach/links', undefined, W.anna)).data;
    is(mine.coaches.map(x => [x.link, x.who.name, Object.values(x.perms).some(Boolean)]), [[l, 'Olga', false]]);
    const list = (await W.c('GET', 'coach/athletes?wk=' + WK + '&today=' + TODAY, undefined, W.olga)).data;
    is(list.athletes, [{ link: l, who: { name: 'Anna', handle: 'anna' }, perms: Object.fromEntries(ALL.map(k => [k, false])) }]);
    const p = (await W.page(l)).data;
    is(Object.keys(p).sort(), ['link', 'perms', 'who']);
    is((await W.c('GET', 'coach/workout/' + l + '/s1', undefined, W.olga)).status, 404);
    is(W.rows('SELECT * FROM coach_access_log').length, 0, 'nothing was read');
  });
  await t('a code works once, for a week, never for its own coach, never for a 16-year-old', async () => {
    const W = await stand(); await W.coach(W.olga);
    const code = (await W.c('POST', 'coach/invite', {}, W.olga)).data.code;
    is((await W.c('POST', 'coach/accept', { code }, W.olga)).status, 404, 'own code');
    is((await W.c('POST', 'coach/accept', { code }, W.kid)).status, 403, 'a 16-year-old');
    is((await W.c('POST', 'coach/accept', { code: code.toLowerCase().replace(/(....)/, '$1-') }, W.anna)).status, 200, 'typed small with a dash');
    is((await W.c('POST', 'coach/accept', { code }, W.ben)).status, 404, 'a second time');
    const old = (await W.c('POST', 'coach/invite', {}, W.olga)).data.code;
    W.DB.db.prepare("UPDATE coach_links SET code_until = ? WHERE status = 'invited'").run(Date.now() - 1);
    is((await W.c('POST', 'coach/accept', { code: old }, W.ben)).status, 404, 'past its week');
  });
  await t('the week, worked by hand: 2 done of 4 planned, Friday missed, the newest session waits for a review', async () => {
    const W = await stand(), l = await W.link();
    is((await W.perm(l, 'train', true)).status, 200);
    const a = (await W.c('GET', 'coach/athletes?wk=' + WK + '&today=' + TODAY, undefined, W.olga)).data.athletes[0];
    /* done: s1 (Mon), s2 (Wed); sg came from Garmin, s0 was deleted. Planned gym days: Mon, Wed, Fri, Sat (Thu is a run,
       Tue was switched off, next Monday is another week). Missed: Fri only — Saturday is today. Newest: s2, 1 of 1 set. */
    is(a.week, { done: 2, planned: 4, days: ['2026-12-07', '2026-12-09'], plannedDays: ['2026-12-07', '2026-12-09', '2026-12-11', '2026-12-12'],
      missed: [{ date: '2026-12-11', name: 'Legs' }], last: '2026-12-09', report: { id: 's2', date: '2026-12-09', name: 'Upper', done: 1, sets: 1 } });
    ok(!a.food, 'food is off');
  });
  await t('with everything on, the athlete page is worked by hand and holds nothing that must stay', async () => {
    const W = await stand(), l = await W.link();
    for (const k of ALL) is((await W.perm(l, k, true)).status, 200, k);
    const p = (await W.page(l)).data, bad = leaks(p);
    ok(!bad, 'leaked: ' + bad);
    /* bench, best set of the week by Epley with RIR (S15, 30): 30 Nov 95×(1+(5+2)/30) = 117.17; 7 Dec 100×(1+(5+2)/30) = 123.33
       beats 100×(1+(5+1)/30) = 120. The squat has one week, so the bench leads. Sets this week: chest 2 (warm-up and the
       unticked set do not count), quads 1. */
    is(p.progress, { lift: { id: 's_bench_press', name: p.progress.lift.name, weeks: [{ wk: '2026-11-30', kg: 117.2 }, { wk: '2026-12-07', kg: 123.3 }] },
      muscles: [{ m: 'chest', sets: 2 }, { m: 'quads', sets: 1 }] });
    /* 8 Dec: yogurt 200 g × 150/100 = 300 kcal, 20 g protein; rice 130 kcal, 2.7 g → 430 kcal, 22.7 → 23 g. The cake was deleted. */
    is(p.food, { days: 1, kcal: [{ date: '2026-12-08', kcal: 430, protein_g: 23 }], target: { kcal: 2500, protein_g: 160 } });
    is(p.body, { weighins: [{ date: '2026-12-08', kg: 60.5 }, { date: '2026-12-01', kg: 61 }], tape: [{ date: '2026-12-08', what: 'waist', value: 70 }] });
    /* 9 Dec as typed; 8 and 10 Dec came through a connection and are left out whole; stress is not recovery */
    is(p.recovery, [{ date: '2026-12-09', sleep: { total: 430 }, hrv: 60, rhr: 51 }]);
    ok(!('cycle' in p) && !JSON.stringify(p).includes('2026-12-05'), 'no cycle, though its own consent stands');
    is(W.rows('SELECT cat FROM coach_access_log ORDER BY cat').map(r => r.cat), ['body', 'food', 'progress', 'recovery', 'train']);
  });
  await t('one session for feedback: the plan line, the sets, the unticked set as missed; no notes, no Garmin, no deleted', async () => {
    const W = await stand(), l = await W.link(); await W.perm(l, 'train', true);
    const r = await W.c('GET', 'coach/workout/' + l + '/s1', undefined, W.olga);
    is(r.status, 200); ok(!leaks(r.data), 'leaked: ' + leaks(r.data));
    is(r.data.exercises.map(e => [e.plan, e.sets]), [[{ lo: 5, hi: 8, rir: 2 }, [{ kg: 100, reps: 5, rir: 2 }, { kg: 100, reps: 5, rir: 1 }, { missed: true }]]]);
    is([r.data.done, r.data.sets, r.data.feedback], [2, 3, null]);
    for (const sid of ['sg', 's0', 'nope']) is((await W.c('GET', 'coach/workout/' + l + '/' + sid, undefined, W.olga)).status, 404, sid);
  });
  await t('feedback is kept, the athlete reads it, and the session stops waiting for a review', async () => {
    const W = await stand(), l = await W.link(); await W.perm(l, 'train', true);
    is((await W.c('POST', 'coach/feedback', { link: l, sid: 's2', verdict: 'maybe', body: 'x' }, W.olga)).status, 400, 'an unknown verdict');
    is((await W.c('POST', 'coach/feedback', { link: l, sid: 'sg', verdict: 'work', body: 'x' }, W.olga)).status, 404, 'a Garmin session');
    const f = await W.c('POST', 'coach/feedback', { link: l, sid: 's2', verdict: 'work', body: '  Depth was good.  ', notes: { 0: 'Brace first', 5: 'no such exercise', x: 'y' } }, W.olga);
    is(f.status, 200);
    const got = (await W.c('GET', 'coach/feedback?sid=s2', undefined, W.anna)).data.items;
    is(got.map(x => [x.verdict, x.body, x.notes, x.who.name]), [['work', 'Depth was good.', { 0: 'Brace first' }, 'Olga']]);
    is((await W.c('GET', 'coach/feedback?sid=s2', undefined, W.ben)).data.items, [], 'a stranger reads none');
    const a = (await W.c('GET', 'coach/athletes?wk=' + WK + '&today=' + TODAY, undefined, W.olga)).data.athletes[0];
    is(a.week.report, null);
    is((await W.c('GET', 'coach/workout/' + l + '/s2', undefined, W.olga)).data.exercises[0].note, 'Brace first');
  });
  await t('a stranger gets the same 404 as a path that does not exist, everywhere', async () => {
    const W = await stand(), l = await W.link(); for (const k of ALL) await W.perm(l, k, true);
    await W.coach(W.ben);
    const none = (await W.c('GET', 'coach/nothing-here', undefined, W.ben));
    for (const [m, p, b] of [['GET', 'coach/athlete/' + l + '?wk=' + WK], ['GET', 'coach/workout/' + l + '/s1'], ['POST', 'coach/feedback', { link: l, sid: 's1', verdict: 'work' }],
      ['POST', 'coach/perms', { link: l, cat: 'train', on: false }], ['GET', 'coach/log?link=' + l], ['POST', 'coach/end', { link: l }]]) {
      const r = await W.c(m, p, b, W.ben);
      is([r.status, r.data], [none.status, none.data], m + ' ' + p);
    }
    is((await W.c('GET', 'coach/athletes?wk=' + WK, undefined, W.ben)).data.athletes, []);
    is((await W.c('GET', 'coach/log?link=' + l, undefined, W.olga)).status, 404, 'the coach does not read the athlete\'s log');
    is((await W.c('POST', 'coach/perms', { link: l, cat: 'food', on: true, v: 1 }, W.olga)).status, 404, 'the coach cannot switch a category on');
  });
  await t('taking a category back acts on the next read, and the athlete reads every look the coach took', async () => {
    const W = await stand(), l = await W.link(); await W.perm(l, 'train', true); await W.perm(l, 'food', true);
    await W.page(l);
    is((await W.perm(l, 'food', false)).status, 200);
    ok(!('food' in (await W.page(l)).data), 'food went at once');
    await W.perm(l, 'train', false);
    is((await W.c('GET', 'coach/workout/' + l + '/s1', undefined, W.olga)).status, 404);
    is((await W.c('POST', 'coach/feedback', { link: l, sid: 's1', verdict: 'work' }, W.olga)).status, 404);
    const log = (await W.c('GET', 'coach/log?link=' + l, undefined, W.anna)).data.rows.map(r => r.cat).sort();
    is(log, ['food', 'train', 'train']);
    is((await W.c('POST', 'coach/perms', { link: l, cat: 'food', on: true }, W.anna)).status, 400, 'switching on names the consent text it agreed to');
  });
  await t('ending the link, from either side, closes everything and the old code does not open it again', async () => {
    for (const side of ['anna', 'olga']) {
      const W = await stand(), l = await W.link(); for (const k of ALL) await W.perm(l, k, true);
      is((await W.c('POST', 'coach/end', { link: l }, W[side])).status, 200);
      is((await W.page(l)).status, 404, side);
      is((await W.c('GET', 'coach/links', undefined, W.anna)).data.coaches, [], side);
      is(W.rows('SELECT granted FROM coach_perms WHERE link_id = ?', l).map(r => r.granted), ALL.map(() => 0), 'categories went off with it');
      is((await W.perm(l, 'train', true)).status, 404, 'an ended link takes no switch');
    }
  });
  await t('photos need an adult on both sides', async () => {
    const W = await stand(), l = await W.link();
    is((await W.perm(l, 'photos', true)).status, 200);
    W.DB.db.prepare('UPDATE account_age SET born = 2010 WHERE user_id = ?').run(W.olga.id);
    is((await W.perm(l, 'photos', true)).status, 403);
    is((await W.page(l)).status, 404, 'a coach no longer adult sees nothing at all');
  });
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
