/* OVERHUMAN — coach accounts on the real Worker and the real schema (worker/coaching.js, docs/team/specs/coach-accounts.md)

   Olga is the coach, Anna the athlete, Ben a stranger who is a coach too, Kid is 16 and Tim 15. Anna's records are in
   the app's own shape (core/store.js blank(), domain/calendar.js ST.cal, domain/supplements.js ST.supps); every number a
   coach must get is worked out by hand beside its check. Everything that must never reach a coach is planted with a
   word starting with SECRET, or the number 4444 for a reading a connected service brought; no answer may hold one.

     node test/worker-coaching.test.js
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
    { id: 's1', date: '2026-12-07', dayName: 'Lower A', note: 'Slept badly', durationMin: 62, entries: [{ exId: 's_bench_press', note: 'Left shoulder', tgt: { w: 100, reps: 6, rir: 2, lo: 5, hi: 8, sec: null }, sets: [
      { w: 60, reps: 8, warm: true, done: true }, { w: 100, reps: 5, rir: 2, done: true }, { w: 100, reps: 5, rir: 1, done: true }, { w: 100, reps: 5, done: false }] }] },
    { id: 's2', date: '2026-12-09', dayName: 'Upper', entries: [{ exId: 's_back_squat', sets: [{ w: 140, reps: 5, rir: 2, done: true }] }] },
    { id: 'sg', date: '2026-12-10', dayName: 'SECRETgarmin', via: 'garmin_personal', entries: [{ exId: 's_bench_press', sets: [{ w: 4444, reps: 5, done: true }] }] },
    { id: 's0', date: '2026-12-11', dayName: 'SECRETdeleted', entries: [{ exId: 's_bench_press', sets: [{ w: 4444, reps: 5, done: true }] }] }],
  cal: { c1: cal('c1', '2026-12-07'), c2: cal('c2', '2026-12-09'), c3: cal('c3', '2026-12-11', { name: 'Legs' }), c4: cal('c4', '2026-12-12', { name: 'Full body' }),
    c5: cal('c5', '2026-12-10', { sport: 'run' }), c6: cal('c6', '2026-12-08', { off: true }), c7: cal('c7', '2026-12-14') },
  food: { goals: { kcal: 2500, p: 160, c: 0, f: 0 }, log: [
    { id: 'f1', date: '2026-12-08', name: 'Greek yogurt', g: 200, per: { kcal: 150, p: 10, c: 20, f: 5 } },
    { id: 'f2', date: '2026-12-08', name: 'Rice', g: 100, per: { kcal: 130, p: 2.7, c: 28, f: 0.3 } },
    { id: 'f3', date: '2026-12-09', name: 'SECRETcake', g: 100, per: { kcal: 4444, p: 5, c: 50, f: 20 } }], days: {} },
  daily: { '2026-12-09': { rhr: 51, hrv: 60, stress: 33, note: 'SECRETnote', sleep: { total: 430 } },
    '2026-12-08': { hrv: 4444, rhr: 4444, via: 'garmin_personal' }, '2026-12-10': { hrv: 4444, rhr: 4444, gk: ['hrv'], via: 'garmin_starter' } },
  supps: { stack: [{ id: 'creatine', dose: '5 g', time: '09:00', days: 'all', auto: true }],
    custom: [{ id: 'c_mag', n: 'Magnesium', amount: 200, unit: 'mg', form: 'tab', note: 'SECRETnote', stock: { left: 4444 }, sched: { kind: 'daily' } }],
    log: { '2026-12-08': { creatine: 1, c_mag: true }, '2026-12-01': { creatine: 0 }, '2026-11-20': { creatine: 1 } }, fx: { c_mag: 'SECRETfx' } },
  cycle: { periods: [{ id: '2026-12-01', date: '2026-12-01', end: '2026-12-05', w: 'SECRETcycle' }], days: [] },
  injuries: [{ w: 'SECRETknee' }], friends: [{ handle: 'SECRETfriend' }],
  coachlog: [{ text: 'SECRETai' }], photos: [{ url: 'SECRETphoto' }], activities: [{ id: 'a1', date: '2026-12-08', type: 'run', gearN: 'SECRETshoe', route: [[59.9, 10.7]] }],
  gone: { 'sess:s0': 1, 'food:f3': 1 } };
const leaks = o => { const s = JSON.stringify(o); return /SECRET|4444/.test(s) ? s.match(/.{0,40}(SECRET|4444).{0,40}/)[0] : null };
/* worker/billing.js: once Pro is sold the first 30 accounts are testers and one made after the launch has 14 days.
   Olga came on 2 January, behind 30 others, and has bought nothing. */
const SOLD = { PRO_LAUNCH: '2026-01-01', STRIPE_SECRET_KEY: 'rk_live_madeup', STRIPE_WEBHOOK_SECRET: 'whsec_x', STRIPE_PRICE_MONTH: 'price_month' };

async function stand(env) {
  const W = await boot({ env: env || {} }), rows = (q, ...a) => W.DB.db.prepare(q).all(...a);
  const olga = W.user('olga', 'Olga'), anna = W.user('anna', 'Anna'), ben = W.user('ben', 'Ben'), kid = W.user('kid', 'Kid', { born: 2010 }), tim = W.user('tim', 'Tim', { born: 2011 });
  is((await W.call('POST', 'state', { base: 0, enc: 'json', data: JSON.stringify(ANNA) }, anna)).status, 200, 'state write');
  /* Anna lets the cycle be kept and used: it still never reaches a coach */
  W.DB.db.prepare("INSERT OR REPLACE INTO consents (user_id,kind,granted,at,v) VALUES (?,'cycle',1,1,'1')").run(anna.id);
  if (env && env.PRO_LAUNCH) {
    for (let i = 0; i < 30; i++) W.DB.db.prepare('INSERT INTO users (id,email,handle,name,created_at) VALUES (?,?,?,?,1)').run('early' + i, 'e' + i + '@example.no', 'e' + i, 'E');
    W.DB.db.prepare('UPDATE users SET created_at = ? WHERE id = ?').run(Date.parse('2026-01-02'), olga.id);
  }
  const c = (m, p, b, who) => W.call(m, p, b, who);
  const role = async who => is((await c('POST', 'coach/role', { on: true, terms: 1 }, who)).status, 200, 'role');
  const invite = async (who, as, cats) => { const r = await c('POST', 'coach/invite', { as: as || 'coach', cats }, who); is(r.status, 200, 'invite'); return r.data.token };
  const link = async (athlete) => { await role(olga); const tok = await invite(olga);
    const a = await c('POST', 'coach/invite/accept', { token: tok }, athlete || anna); is(a.status, 200, 'accept'); return a.data.link };
  const grant = async (l, cats, who, more) => c('POST', 'coach/links/' + l + '/grants', Object.assign({ cats, v: 1, lang: 'uk' }, more), who || anna);
  const all = async l => is((await grant(l, Object.fromEntries(ALL.map(k => [k, true])))).status, 200, 'all on');
  const R = '?from=2026-12-01&to=2026-12-13';
  const get = (l, what, q, who) => c('GET', 'coach/athletes/' + l + '/' + what + (q == null ? '?wk=' + WK + '&today=' + TODAY : q), undefined, who || olga);
  return Object.assign(W, { rows, olga, anna, ben, kid, tim, c, role, invite, link, grant, all, get, R });
}
const ALL = ['training', 'progress', 'nutrition', 'body', 'recovery', 'supps', 'city'];
const OFF = Object.fromEntries(ALL.map(k => [k, false]));

(async () => {
  await t('the coach role needs an adult and the coach agreement, and cannot be put down while an athlete is linked', async () => {
    const W = await stand();
    is((await W.c('POST', 'coach/invite', { as: 'coach' }, W.olga)).status, 403, 'no role yet');
    is((await W.c('POST', 'coach/role', { on: true }, W.olga)).status, 400, 'the agreement not accepted');
    is((await W.c('POST', 'coach/role', { on: true, terms: 1 }, W.kid)).status, 403, 'a 16-year-old');
    is((await W.c('POST', 'coach/role', { on: true, terms: 1 }, null)).status, 401, 'not signed in');
    const l = await W.link();
    is((await W.c('POST', 'coach/role', { on: false }, W.olga)).data.error, 'coach.role.links');
    is((await W.c('POST', 'coach/links/' + l + '/end', {}, W.olga)).status, 200);
    is((await W.c('POST', 'coach/role', { on: false }, W.olga)).status, 200, 'with nobody linked');
    is((await W.c('POST', 'coach/invite', { as: 'coach' }, W.olga)).status, 403, 'the role is off');
  });
  await t('the profile: 300 characters of plain text and one https link to a public host', async () => {
    const W = await stand(); await W.role(W.olga);
    const set = (bio, link) => W.c('POST', 'coach/profile', { bio, link, sports: ['gym', 'chess'] }, W.olga);
    is((await set('ї'.repeat(301), '')).data.error, 'coach.bio', '301 letters');
    for (const bad of ['http://x.no', 'javascript:alert(1)', 'https://127.0.0.1/a', 'https://localhost/a', 'https://u:p@x.no', 'https://x', 'data:text/html,1'])
      is((await set('Hi', bad)).data.error, 'coach.link', bad);
    is((await set('  Coach\u0007 since 2015  ', 'https://instagram.com/olga')).data, { bio: 'Coach since 2015', link: 'https://instagram.com/olga', sports: ['gym'] });
  });
  await t('without Pro a coach has one athlete; two accepting at once give one link and one refusal', async () => {
    const W = await stand(SOLD); await W.role(W.olga);
    is((await W.c('GET', 'coach/me', undefined, W.olga)).data.limit, 1);
    const tok = await W.invite(W.olga);
    const two = await Promise.all([W.anna, W.ben].map(who => W.c('POST', 'coach/invite/accept', { token: tok }, who)));
    is(two.map(r => r.status).sort(), [200, 409]); is(two.find(r => r.status === 409).data.error, 'coach.limit');
    is(W.rows("SELECT COUNT(*) AS n FROM coach_links WHERE status = 'active'")[0].n, 1);
  });
  await t('an athlete has at most three coaches', async () => {
    const W = await stand(), coaches = [W.olga, W.ben, W.kid].slice(0, 2).concat([W.user('c3', 'C3'), W.user('c4', 'C4')]);
    for (const [i, co] of coaches.entries()) {
      await W.role(co);
      const r = await W.c('POST', 'coach/invite/accept', { token: await W.invite(co) }, W.anna);
      is(r.status, i < 3 ? 200 : 409, 'coach ' + (i + 1)); if (i === 3) is(r.data.error, 'coach.coaches');
    }
  });
  await t('invites: a coach\'s serves many until replaced, an athlete\'s once; own, blocked and 15-year-olds get nothing', async () => {
    const W = await stand(); await W.role(W.olga); await W.role(W.ben);
    const tok = await W.invite(W.olga, 'coach', ['training', 'nutrition', 'nope']);
    const peek = (await W.c('GET', 'coach/invite/peek?token=' + tok, undefined, W.anna)).data;
    is([peek.as, peek.who.name, peek.cats], ['coach', 'Olga', ['training', 'nutrition']]);
    is((await W.c('GET', 'coach/invite/peek?token=' + tok, undefined, W.olga)).status, 404, 'own invite');
    is((await W.c('POST', 'coach/invite/accept', { token: tok }, W.tim)).status, 403, 'a 15-year-old');
    is((await W.c('POST', 'coach/invite/accept', { token: tok }, W.kid)).status, 200, 'a 16-year-old may be coached');
    is((await W.c('POST', 'coach/invite/accept', { token: tok }, W.anna)).status, 200, 'the same invite again');
    const fresh = await W.invite(W.olga);
    is((await W.c('GET', 'coach/invite/peek?token=' + tok, undefined, W.ben)).status, 404, 'replaced');
    W.DB.db.prepare('INSERT INTO blocks (user_id, blocked_id, created_at) VALUES (?, ?, 1)').run(W.olga.id, W.ben.id);
    is((await W.c('GET', 'coach/invite/peek?token=' + fresh, undefined, W.ben)).status, 404, 'blocked');
    is((await W.c('POST', 'coach/invite', { as: 'athlete' }, W.tim)).status, 403, 'a 15-year-old cannot invite a coach');
    const a = (await W.c('POST', 'coach/invite', { as: 'athlete' }, W.anna)).data.token;
    is((await W.c('POST', 'coach/invite/accept', { token: a }, W.ben)).status, 200, 'Ben coaches Anna on her invite');
    W.DB.db.prepare("DELETE FROM coach_links WHERE coach_id = ?").run(W.ben.id);
    is((await W.c('POST', 'coach/invite/accept', { token: a }, W.ben)).status, 404, 'an athlete\'s invite works once');
    ok(!JSON.stringify(W.rows('SELECT * FROM coach_invites')).includes(tok), 'the token is kept only as its hash');
  });
  await t('accepting shares nothing: every category is off and the coach sees only a name', async () => {
    const W = await stand(), l = await W.link();
    const mine = (await W.c('GET', 'coach/links', undefined, W.anna)).data;
    is(mine.coaches.map(x => [x.link, x.who.name, x.grants]), [[l, 'Olga', OFF]]);
    is((await W.c('GET', 'coach/athletes?wk=' + WK + '&today=' + TODAY, undefined, W.olga)).data.athletes, [{ link: l, who: { name: 'Anna', handle: 'anna' }, grants: OFF }]);
    is(Object.keys((await W.get(l, 'summary')).data).sort(), ['grants', 'link', 'who']);
    for (const w of ['training', 'nutrition', 'body', 'recovery', 'supps']) is((await W.get(l, w, W.R)).data.error, 'coach.cat', w);
    is((await W.c('GET', 'coach/athletes/' + l + '/sessions/s1', undefined, W.olga)).status, 403);
    is(W.rows('SELECT * FROM coach_access_log').length, 0, 'nothing was read');
  });
  await t('the week, worked by hand: 2 done of 4 planned, Friday missed, Saturday next, the newest session waits for a word', async () => {
    const W = await stand(), l = await W.link();
    is((await W.grant(l, { training: true })).status, 200);
    const a = (await W.c('GET', 'coach/athletes?wk=' + WK + '&today=' + TODAY, undefined, W.olga)).data.athletes[0];
    /* done: s1 (Mon), s2 (Wed); sg came from Garmin, s0 was deleted. Planned gym days: Mon, Wed, Fri, Sat (Thu is a run,
       Tue was switched off, next Monday is another week). Missed: Fri only; Saturday is today and next. Newest: s2, 1 of 1. */
    is(a.week, { done: 2, planned: 4, days: ['2026-12-07', '2026-12-09'], plannedDays: ['2026-12-07', '2026-12-09', '2026-12-11', '2026-12-12'],
      missed: [{ date: '2026-12-11', name: 'Legs' }], next: { date: '2026-12-12', name: 'Full body' }, last: '2026-12-09',
      report: { id: 's2', date: '2026-12-09', name: 'Upper', done: 1, sets: 1 } });
    is(W.rows('SELECT cat, what FROM coach_access_log'), [{ cat: 'training', what: 'week ' + WK }]);
  });
  await t('with everything on, every view is worked by hand and holds nothing that must stay', async () => {
    const W = await stand(), l = await W.link(); await W.all(l);
    const s = (await W.get(l, 'summary')).data;
    ok(!leaks(s), 'summary leaked: ' + leaks(s));
    /* bench, best set of the week by Epley with RIR (S15, 30): 30 Nov 95×(1+(5+2)/30) = 117.17; 7 Dec 100×(1+(5+2)/30) = 123.33
       beats 100×(1+(5+1)/30) = 120. The squat has one week, so the bench leads. Sets this week: chest 2 (warm-up and the
       unticked set do not count), quads 1. */
    is(s.progress, { lift: { id: 's_bench_press', name: s.progress.lift.name, weeks: [{ wk: '2026-11-30', kg: 117.2 }, { wk: '2026-12-07', kg: 123.3 }] },
      muscles: [{ m: 'chest', sets: 2 }, { m: 'quads', sets: 1 }] });
    /* 8 Dec: yogurt 200 g × 150/100 = 300 kcal, 20 g protein; rice 130 kcal, 2.7 g → 430 kcal, 22.7 → 23 g. The cake was deleted. */
    is(s.nutrition, { days: 1, list: [{ date: '2026-12-08', kcal: 430, protein_g: 23 }], target: { kcal: 2500, protein_g: 160 } });
    const views = {};
    for (const w of ['training', 'nutrition', 'body', 'recovery', 'supps']) { const r = await W.get(l, w, W.R); is(r.status, 200, w); ok(!leaks(r.data), w + ' leaked: ' + leaks(r.data)); views[w] = r.data; }
    is(views.body, { weighins: [{ date: '2026-12-08', kg: 60.5 }, { date: '2026-12-01', kg: 61 }], tape: [{ date: '2026-12-08', what: 'waist', value: 70 }] });
    /* 9 Dec as typed; 8 and 10 Dec came through a connection and are left out whole; stress is not recovery */
    is(views.recovery, { days: [{ date: '2026-12-09', sleep: { total: 430 }, hrv: 60, rhr: 51 }] });
    is(views.supps, { items: [{ id: 'creatine', dose: '5 g', time: '09:00' }, { id: 'c_mag', name: 'Magnesium', amount: 200, unit: 'mg', form: 'tab' }],
      taken: [{ date: '2026-12-08', items: [{ id: 'creatine', n: 1 }, { id: 'c_mag', n: 1 }] }, { date: '2026-12-01', items: [] }] });
    is(views.training.sessions.map(x => x.id), ['s2', 's1'], 'from 1 Dec, newest first: no Garmin, no deleted, nothing of November');
    is(views.training.planned.map(x => x.date), ['2026-12-07', '2026-12-09', '2026-12-11', '2026-12-12']);
    ok(!JSON.stringify(views).includes('2026-12-05'), 'no cycle, though its own consent stands');
    is((await W.get(l, 'training', '?from=2026-01-01&to=2026-12-13')).data.error, 'coach.range', 'more than 92 days at once');
    is(W.rows('SELECT cat FROM coach_access_log ORDER BY cat').map(r => r.cat), ['body', 'nutrition', 'nutrition', 'progress', 'recovery', 'supps', 'training', 'training'], 'the summary read three, the five views one each');
  });
  await t('nutrition on and supplements off: nothing of the supplements', async () => {
    const W = await stand(), l = await W.link(); await W.grant(l, { nutrition: true });
    is((await W.get(l, 'supps', W.R)).status, 403);
    ok(!JSON.stringify((await W.get(l, 'nutrition', W.R)).data).includes('creatine'));
  });
  await t('a nutritionist\'s list: nutrition on and training off gives the days logged and the averages, and nothing of the training', async () => {
    const W = await stand(), l = await W.link(); await W.grant(l, { nutrition: true });
    const a = (await W.c('GET', 'coach/athletes?wk=' + WK + '&today=' + TODAY, undefined, W.olga)).data.athletes[0];
    /* the week 7–13 Dec: one day logged, 8 Dec, 430 kcal and 23 g protein (worked above); the cake of 9 Dec was deleted,
       so the newest day logged is 8 Dec; the goals 2500 kcal and 160 g */
    is(a.food, { days: 1, kcal: 430, protein_g: 23, target: { kcal: 2500, protein_g: 160 }, last: '2026-12-08' });
    is(a.week, undefined, 'no week without training');
    is(W.rows('SELECT cat FROM coach_access_log').map(r => r.cat), ['nutrition']);
  });
  await t('one session for the feedback screen: the plan line, the sets, the unticked set as missed; no Garmin, no deleted', async () => {
    const W = await stand(), l = await W.link(); await W.grant(l, { training: true });
    const r = await W.c('GET', 'coach/athletes/' + l + '/sessions/s1', undefined, W.olga);
    is(r.status, 200); ok(!leaks(r.data), 'leaked: ' + leaks(r.data));
    is(r.data.exercises.map(e => [e.plan, e.sets, e.note]), [[{ lo: 5, hi: 8, rir: 2 }, [{ kg: 100, reps: 5, rir: 2 }, { kg: 100, reps: 5, rir: 1 }, { missed: true }], 'Left shoulder']]);
    is([r.data.done, r.data.sets, r.data.note, r.data.duration_min, r.data.notes], [2, 3, 'Slept badly', 62, []]);
    for (const sid of ['sg', 's0', 'nope']) is((await W.c('GET', 'coach/athletes/' + l + '/sessions/' + sid, undefined, W.olga)).status, 404, sid);
  });
  await t('the coach\'s word is kept, the athlete reads it, and the session stops waiting for one', async () => {
    const W = await stand(), l = await W.link(); await W.grant(l, { training: true });
    const note = b => W.c('POST', 'coach/athletes/' + l + '/notes', b, W.olga);
    is((await note({ sid: 's2', grade: 'maybe', body: 'x' })).data.error, 'coach.grade');
    is((await note({ sid: 'sg', grade: 'work', body: 'x' })).status, 404, 'a Garmin session');
    is((await note({ sid: 's2' })).data.error, 'coach.empty');
    is((await note({ sid: 's2', grade: 'work', body: '  Depth was good.  ', ex: { 0: 'Brace first', 5: 'no such exercise', x: 'y' } })).status, 200);
    const got = (await W.c('GET', 'coach/notes?sid=s2', undefined, W.anna)).data.items;
    is(got.map(x => [x.target.sub, x.grade, x.body, x.label, x.who.name]).sort(), [['', 'work', 'Depth was good.', 'Upper', 'Olga'], ['e0', null, 'Brace first', 's_back_squat', 'Olga']]);
    is((await W.c('GET', 'coach/notes?sid=s2', undefined, W.ben)).data.items, [], 'a stranger reads none');
    is((await W.c('POST', 'coach/notes/' + got[0].id + '/seen', {}, W.ben)).status, 404, 'a stranger cannot mark one');
    is((await W.c('POST', 'coach/notes/' + got[0].id + '/seen', {}, W.anna)).status, 200);
    is((await W.c('GET', 'coach/athletes?wk=' + WK + '&today=' + TODAY, undefined, W.olga)).data.athletes[0].week.report, null);
    is((await W.c('GET', 'coach/athletes/' + l + '/sessions/s2', undefined, W.olga)).data.notes.filter(n => n.seen).length, 1);
  });
  await t('a stranger gets the same 404 as a path that does not exist, everywhere', async () => {
    const W = await stand(), l = await W.link(); await W.all(l); await W.role(W.ben);
    const none = await W.c('GET', 'coach/nothing-here', undefined, W.ben);
    for (const [m, p, b] of [['GET', 'coach/athletes/' + l + '/summary?wk=' + WK], ['GET', 'coach/athletes/' + l + '/training' + W.R], ['GET', 'coach/athletes/' + l + '/sessions/s1'],
      ['POST', 'coach/athletes/' + l + '/notes', { sid: 's1', grade: 'work' }], ['POST', 'coach/links/' + l + '/grants', { cats: { training: false } }], ['GET', 'coach/links/' + l + '/log'],
      ['POST', 'coach/links/' + l + '/end', {}], ['GET', 'coach/athletes/nope/summary?wk=' + WK]]) {
      const r = await W.c(m, p, b, W.ben);
      is([r.status, r.data], [none.status, none.data], m + ' ' + p);
    }
    is((await W.c('GET', 'coach/athletes?wk=' + WK, undefined, W.ben)).data.athletes, []);
    is((await W.c('GET', 'coach/links/' + l + '/log', undefined, W.olga)).status, 404, 'the coach does not read the athlete\'s log');
    is((await W.grant(l, { nutrition: true }, W.olga)).status, 404, 'the coach cannot switch a category on');
  });
  await t('taking a category back acts on the next read, and the athlete reads every look the coach took', async () => {
    const W = await stand(), l = await W.link(); await W.grant(l, { training: true, nutrition: true });
    await W.get(l, 'summary');
    is((await W.grant(l, { nutrition: false })).status, 200);
    ok(!('nutrition' in (await W.get(l, 'summary')).data), 'nutrition went at once');
    await W.grant(l, { training: false });
    is((await W.c('GET', 'coach/athletes/' + l + '/sessions/s1', undefined, W.olga)).data.error, 'coach.cat');
    is((await W.c('POST', 'coach/athletes/' + l + '/notes', { sid: 's1', grade: 'work' }, W.olga)).data.error, 'coach.cat');
    is((await W.c('GET', 'coach/links/' + l + '/log', undefined, W.anna)).data.rows.map(r => r.cat).sort(), ['nutrition', 'training', 'training']);
    is((await W.c('POST', 'coach/links/' + l + '/grants', { cats: { nutrition: true } }, W.anna)).data.error, 'coach.consent', 'switching on names the wording it agreed to');
    is(W.rows('SELECT cat, granted, lang, adult FROM coach_grant_log ORDER BY at, cat').map(r => [r.cat, r.granted, r.lang, r.adult]),
      [['nutrition', 1, 'uk', 1], ['training', 1, 'uk', 1], ['nutrition', 0, 'uk', 1], ['training', 0, 'uk', 1]]);
    W.DB.db.prepare('UPDATE coach_grants SET granted = 1, v = 0').run();
    is((await W.get(l, 'nutrition', W.R)).data.error, 'coach.cat', 'a yes to an older wording counts as no');
  });
  await t('the past: "from today" hides what came before the link', async () => {
    const W = await stand(), l = await W.link();
    await W.grant(l, { training: true }, null, { from: 'today' });
    const a = (await W.c('GET', 'coach/athletes?wk=' + WK + '&today=' + TODAY, undefined, W.olga)).data.athletes[0];
    is([a.week.done, a.week.report, a.week.last], [0, null, null]);
    is((await W.c('GET', 'coach/athletes/' + l + '/sessions/s1', undefined, W.olga)).status, 404);
  });
  await t('ending the link, from either side, closes everything; a block does too', async () => {
    for (const side of ['anna', 'olga']) {
      const W = await stand(), l = await W.link(); await W.all(l);
      is((await W.c('POST', 'coach/links/' + l + '/end', {}, W[side])).status, 200);
      is((await W.get(l, 'summary')).status, 404, side);
      is((await W.c('GET', 'coach/links', undefined, W.anna)).data.coaches, [], side);
      is(W.rows('SELECT granted FROM coach_grants WHERE link_id = ?', l).map(r => r.granted), ALL.map(() => 0), 'categories went off with it');
      is(W.rows('SELECT COUNT(*) AS n FROM coach_grant_log WHERE granted = 0')[0].n, ALL.length, 'and each is in the proof');
      is((await W.grant(l, { training: true })).status, 404, 'an ended link takes no switch');
    }
    const W = await stand(), l = await W.link(); await W.all(l);
    W.DB.db.prepare('INSERT INTO blocks (user_id, blocked_id, created_at) VALUES (?, ?, 1)').run(W.anna.id, W.olga.id);
    is((await W.get(l, 'summary')).status, 404, 'blocked');
    is((await W.c('GET', 'coach/athletes?wk=' + WK, undefined, W.olga)).data.athletes, []);
  });
  await t('a coach no longer an adult sees nothing at all', async () => {
    const W = await stand(), l = await W.link(); await W.all(l);
    W.DB.db.prepare('UPDATE account_age SET born = 2010 WHERE user_id = ?').run(W.olga.id);
    is((await W.get(l, 'summary')).status, 404);
  });
  await t('an account erased takes its links and everything on them', async () => {
    const W = await stand(), l = await W.link(); await W.all(l); await W.get(l, 'summary');
    const { ERASE } = await import(require('path').join(__dirname, '..', 'worker', 'account.js'));
    for (const [, q] of ERASE.filter(e => /^coach_/.test(e[0]))) W.DB.db.prepare(q.replace(/\?1/g, '?')).run(...Array((q.match(/\?1/g) || []).length).fill(W.anna.id));
    for (const tb of ['coach_links', 'coach_grants', 'coach_grant_log', 'coach_access_log']) is(W.rows('SELECT COUNT(*) AS n FROM ' + tb)[0].n, 0, tb);
  });
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
