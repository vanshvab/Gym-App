/* OVERHUMAN — coach accounts, server side (docs/team/specs/coach-accounts.md, sections 1–6; amended 28 Dec)

   Not on main: built on its own branch and released as its own update (owner, 28 Dec: «випустимо окремим оновленням,
   але вони мають бути повністю готові»). Nothing reaches real people before ground rules 6.4 (the company, the coach
   agreement read by a lawyer) and the consent texts of spec 3 are written and approved.

   WHO (spec 1.1, 1.4, 1.5)
     coach    an adult (worker/age.js, never the client's word) who turned the coach role on and accepted the coach
              agreement (coach_profiles: role_on, terms_v). One athlete without Pro, more with it (Ivan, 25 Dec).
     athlete  any account of 16 or over (Ivan, 15 Dec; the lawyer confirms 16–17 before launch), up to three coaches.
   A link is one coach and one athlete. It grants nothing: every category is the athlete's own switch, one consent row
   each (coach_grants the current answer, coach_grant_log the proof). Taking one back acts on the very next read:
   nothing about an athlete is kept here, every answer is built from the athlete's synced state when it is asked.

   WHAT A COACH SEES (spec 1.3) — a projection of the state per category, never the state:
     training   finished sessions (sets, weight, reps, RIR, the session's notes), planned gym days (ST.cal)
     progress   estimated 1RM by week for the leading lift, work sets per muscle this week
     nutrition  days logged, energy and protein against the goals
     body       weigh-ins and tape measurements
     recovery   sleep, HRV, resting pulse, readiness the person entered
     supps      what the person takes and the taken log (never side effects, ST.supps.fx); its own consent, never
                folded into nutrition
     city       asked on the same screen; no city is stored by the app yet, so nothing is served
   Never, whatever is on: the cycle (taken out of the state before anything here reads it), wellbeing, injuries,
   messages, AI chats, friends, gear, routes, and anything a connected service brought (`via`, src garmin): Garmin's
   and Wahoo's terms forbid passing it on (spec Q1, ground rules 4.5). Body photos are shared one by one (spec 1.8,
   not built yet), never as a category.

   Every read of a category writes its coach_access_log row in the same request, and the athlete reads that log.
   A stranger, an ended link, a blocked pair and an id that never existed get the router's own 404; a category that is
   off, or whose consent wording is older than the current one, gets 403 coach.cat. */
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { uid, sha256Hex, randomHex } from './lib/crypto.js';
import { DAY, addD, r1, exName, sessionsOf, foodDays, weighIns, tapeRows, dailyRows } from './own-data.js';
import SETS from '../public/js/domain/stimulus.js';
import LOAD from '../public/js/domain/load.js';
import CATBW from '../public/js/domain/catalog.js';

/* Operational settings, not science: each says who decided it. */
export const COACHING = {
  cats: ['training', 'progress', 'nutrition', 'body', 'recovery', 'supps', 'city'],
  termsV: 1,              // the coach agreement's wording (project files coach-terms-2026-12-28, a lawyer reads it once)
  consentV: 1,            // the consent wording per category (spec 3, legal text 1; not written yet)
  freeAthletes: 1,        // Ivan, 25 Dec: «ти можеш мати лише одного клієнта без про»
  proAthletes: 50,        // with Pro: no number decided yet; a ceiling so one account cannot read thousands of states
  coachesMax: 3,          // Ivan, 14 Dec (Q5): an athlete has up to three coaches
  inviteDays: 7,          // an athlete's invite, once; a coach's invite lasts until it is replaced
  weeks: 8,               // the 1RM line on the athlete's page
  grades: ['plan', 'work', 'off'],   // spec Q6: three levels in words (the approved feedback picture, 28 Dec)
  bioMax: 300, linkMax: 200, noteMax: 1000, notesMax: 30, rangeDays: 92, logDays: 365,   // log: Q10, 12 months
  sports: ['gym', 'bike', 'run', 'swim'],
};
const C = COACHING;
const now = () => Date.now();
const list = v => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object');
const isWeek = s => typeof s === 'string' && DAY.test(s) && new Date(s + 'T00:00:00Z').getUTCDay() === 1;
const fromService = x => !!x && (!!x.via || String(x.src || '').toLowerCase() === 'garmin' || /^garmin:/.test(String(x.ext || '')));
/* word for word the router's answer to a path that does not exist (worker/index.js refuse), so a stranger cannot tell
   a link that is there from one that is not; test/worker-coaching.test.js holds the two equal */
const nope = () => json({ error: 'Невідомий запит' }, 404);
const adult = a => a && a.cls === 'adult';
const sixteen = a => a && (a.cls === 'adult' || a.cls === 'minor');

export async function coachingTables(env) {
  return once(env, 'coaching', e => e.DB.batch([
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS coach_profiles (user_id TEXT PRIMARY KEY, role_on INTEGER NOT NULL, role_at INTEGER NOT NULL,
      terms_v INTEGER NOT NULL, terms_at INTEGER NOT NULL, sports TEXT NOT NULL, bio TEXT NOT NULL, link TEXT NOT NULL, edited_at INTEGER NOT NULL)`),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS coach_invites (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, as_role TEXT NOT NULL,
      req_cats TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER, revoked_at INTEGER, used_at INTEGER)`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_coach_invites_user ON coach_invites(user_id, as_role, revoked_at)'),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS coach_links (id TEXT PRIMARY KEY, coach_id TEXT NOT NULL, athlete_id TEXT NOT NULL,
      status TEXT NOT NULL, invited_by TEXT NOT NULL, hist_from TEXT NOT NULL, created_at INTEGER NOT NULL, accepted_at INTEGER,
      ended_at INTEGER, ended_by TEXT)`),
    e.DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_coach_links_pair ON coach_links(coach_id, athlete_id) WHERE status <> 'ended'"),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_coach_links_athlete ON coach_links(athlete_id, status)'),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS coach_grants (link_id TEXT NOT NULL, cat TEXT NOT NULL, granted INTEGER NOT NULL, at INTEGER NOT NULL,
      v INTEGER NOT NULL, PRIMARY KEY (link_id, cat))`),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS coach_grant_log (id TEXT PRIMARY KEY, link_id TEXT NOT NULL, athlete_id TEXT NOT NULL, coach_id TEXT NOT NULL,
      cat TEXT NOT NULL, granted INTEGER NOT NULL, at INTEGER NOT NULL, v INTEGER NOT NULL, lang TEXT NOT NULL, adult INTEGER NOT NULL)`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_coach_grant_log ON coach_grant_log(link_id, at)'),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS coach_access_log (id TEXT PRIMARY KEY, athlete_id TEXT NOT NULL, coach_id TEXT NOT NULL, link_id TEXT NOT NULL,
      cat TEXT NOT NULL, what TEXT NOT NULL, at INTEGER NOT NULL)`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_coach_access_athlete ON coach_access_log(athlete_id, at)'),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS coach_notes (id TEXT PRIMARY KEY, link_id TEXT NOT NULL, coach_id TEXT NOT NULL, athlete_id TEXT NOT NULL,
      target_k TEXT NOT NULL, target_id TEXT NOT NULL, target_sub TEXT NOT NULL, label TEXT NOT NULL, grade TEXT NOT NULL, body TEXT NOT NULL,
      created_at INTEGER NOT NULL, edited_at INTEGER, deleted_at INTEGER, seen_at INTEGER, hidden_at INTEGER)`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_coach_notes_target ON coach_notes(athlete_id, target_k, target_id)'),
  ]));
}

/* ---------- who may ---------- */

const profileOf = (env, id) => env.DB.prepare('SELECT * FROM coach_profiles WHERE user_id = ?1').bind(id).first();
async function isCoach(env, id, dep) {
  const p = await profileOf(env, id);
  return !!p && !!p.role_on && p.terms_v >= C.termsV && adult(await dep.ageOf(env, id));
}
/* The one place the number of athletes lives (spec D9, 1.5). */
export async function coachAthleteLimit(env, coachId, dep) {
  const e = await dep.entitlement(env, coachId, now());
  return e && e.pro ? C.proAthletes : C.freeAthletes;
}
const LIVE = { coach_id: "SELECT COUNT(*) AS n FROM coach_links WHERE coach_id = ?1 AND status = 'active'", athlete_id: "SELECT COUNT(*) AS n FROM coach_links WHERE athlete_id = ?1 AND status = 'active'" };
const liveCount = async (env, col, id) => ((await env.DB.prepare(LIVE[col]).bind(id).first()) || {}).n || 0;
const linkRow = (env, id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id)
  ? env.DB.prepare("SELECT * FROM coach_links WHERE id = ?1 AND status = 'active'").bind(id).first() : null;
async function grantsOf(env, linkId) {
  const { results } = await env.DB.prepare('SELECT cat, granted, at, v FROM coach_grants WHERE link_id = ?1').bind(linkId).all();
  const o = {};
  /* a grant given to an older wording counts as off until the athlete answers the new one (spec 3.1) */
  for (const c of C.cats) { const r = (results || []).find(x => x.cat === c); o[c] = !!(r && r.granted && r.v >= C.consentV); }
  return o;
}
/* spec 6.2: the coach's own active link, with what is on, or null. Every coach read passes here. */
async function coachGate(env, me, linkId, dep) {
  const l = await linkRow(env, linkId);
  if (!l || l.coach_id !== me.id) return null;
  if (!(await isCoach(env, me.id, dep))) return null;
  if (await dep.blocked(env, l.coach_id, l.athlete_id)) return null;
  return Object.assign(l, { grants: await grantsOf(env, l.id) });
}
async function logReads(env, l, rows) {
  const t = now();
  if (rows.length) await env.DB.batch(rows.map(([cat, what]) => env.DB.prepare('INSERT INTO coach_access_log (id, athlete_id, coach_id, link_id, cat, what, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)')
    .bind(uid(), l.athlete_id, l.coach_id, l.id, cat, String(what).slice(0, 80), t)));
}
const refused = () => fail('coach.cat', 403);

/* ---------- what is built from the athlete's state ---------- */

/* What the athlete let the coach see of the past: everything, or from the day of the link (spec Q11). */
const since = (l, r) => ({ from: r.from && l.hist_from && l.hist_from > r.from ? l.hist_from : (r.from || l.hist_from || undefined), to: r.to });
const ownSessions = (st, r) => sessionsOf(st, r).filter(s => !fromService(s));
const calGym = (st, r) => Object.values(st.cal && typeof st.cal === 'object' ? st.cal : {})
  .filter(x => x && !x.off && x.sport === 'gym' && DAY.test(x.date || '') && x.date >= r.from && x.date <= r.to);
/* done is the app's own mark (stimulus.js isWork: every logger and import writes done:true); an unticked set is not done */
const setsDone = s => list(s.entries).reduce((n, e) => n + list(e.sets).filter(x => x.done && !x.warm).length, 0);
const setsAll = s => list(s.entries).reduce((n, e) => n + list(e.sets).filter(x => !x.warm).length, 0);
function bestE1rm(st, exId, sets, date) {
  const bw = list((st.profile || {}).bw).filter(b => DAY.test(b.date || ''));
  const f = +CATBW.BWF[exId] || 0, body = f ? LOAD.bwNearest(bw, date) : 0;
  let top = 0;
  for (const x of sets) {
    if (!SETS.isWork(x)) continue;
    const e = SETS.e1rm(LOAD.loadFrom(+x.w || 0, f, !!CATBW.ASSIST[exId], body), +x.reps || 0, SETS.setRIR(x));
    if (e > top) top = e;
  }
  return top;
}
/* The week by the rules alone: what was done, what the calendar planned for the gym, the planned days that passed with
   nothing on them, the next planned day, and the newest session the coach has not answered yet.
   today: the athlete's day as the coach's phone sends it (a planned day is missed only once it is over). */
function weekLine(st, l, wk, today, answered) {
  const r = since(l, { from: wk, to: addD(wk, 6) }), done = ownSessions(st, r), plan = calGym(st, { from: wk, to: addD(wk, 6) });
  const doneDays = new Set(done.map(s => s.date)), nm = x => String(x.name || '').slice(0, 60);
  const missed = plan.filter(x => x.date < today && !doneDays.has(x.date)).map(x => ({ date: x.date, name: nm(x) }));
  const next = plan.filter(x => x.date >= today && !doneDays.has(x.date)).sort((a, b) => a.date < b.date ? -1 : 1)[0];
  const all = ownSessions(st, since(l, {})).sort((a, b) => a.date < b.date ? 1 : -1), last = all[0] || null;
  const report = last && !answered.has(String(last.id)) ? { id: String(last.id), date: last.date, name: String(last.dayName || '').slice(0, 60), done: setsDone(last), sets: setsAll(last) } : null;
  return { done: done.length, planned: plan.length || null, days: [...doneDays].sort(), plannedDays: plan.map(x => x.date).sort(), missed,
    next: next ? { date: next.date, name: nm(next) } : null, last: last ? last.date : null, report };
}
function progress(st, l, wk) {
  const nm = exName(st, CATBW.CAT), by = {}, muscles = {};
  const pri = id => { const e = list(st.customEx).find(x => x.id === id) || CATBW.CAT.find(x => x.id === id); return e && Array.isArray(e.pri) ? e.pri : []; };
  for (const s of ownSessions(st, since(l, { from: addD(wk, -7 * (C.weeks - 1)), to: addD(wk, 6) }))) {
    const w = s.date < wk ? addD(wk, -7 * Math.ceil((Date.parse(wk) - Date.parse(s.date)) / 6048e5)) : wk;
    for (const e of list(s.entries)) {
      const v = bestE1rm(st, e.exId, list(e.sets), s.date);
      if (v > 0) { const m = by[e.exId] || (by[e.exId] = {}); m[w] = Math.max(m[w] || 0, v); }
      if (w === wk) for (const mu of pri(e.exId)) muscles[mu] = (muscles[mu] || 0) + list(e.sets).filter(SETS.isWork).length;
    }
  }
  /* the lift with the most weeks on it leads; ties go to the heavier */
  const top = o => Math.max(...Object.values(o));
  const ids = Object.keys(by).sort((a, b) => Object.keys(by[b]).length - Object.keys(by[a]).length || top(by[b]) - top(by[a]));
  const lift = ids[0] ? { id: ids[0], name: nm(ids[0]), weeks: Object.keys(by[ids[0]]).sort().map(w => ({ wk: w, kg: r1(by[ids[0]][w]) })) } : null;
  return { lift, muscles: Object.keys(muscles).sort((a, b) => muscles[b] - muscles[a] || (a < b ? -1 : 1)).map(m => ({ m, sets: muscles[m] })) };
}
function nutrition(st, l, r) {
  const days = foodDays(st, since(l, r)), g = (st.food && st.food.goals) || {};
  return { days: days.length, list: days.map(d => ({ date: d.date, kcal: Math.round(d.kcal), protein_g: Math.round(d.protein_g) })),
    target: { kcal: +g.kcal > 0 ? Math.round(g.kcal) : null, protein_g: +g.p > 0 ? Math.round(g.p) : null } };
}
/* The list's line for food: days logged this week, the averages over those days, the goal, the newest day logged at all. */
function foodWeek(st, l, wk) {
  const n = nutrition(st, l, { from: wk, to: addD(wk, 6) }), d = n.list, avg = k => d.length ? Math.round(d.reduce((a, x) => a + x[k], 0) / d.length) : null;
  const last = foodDays(st, since(l, {}))[0];
  return { days: n.days, kcal: avg('kcal'), protein_g: avg('protein_g'), target: n.target, last: last ? last.date : null };
}
const body = (st, l, r) => ({ weighins: weighIns(st, since(l, r)), tape: tapeRows(st, since(l, r)) });
/* What the person entered or typed: a day a connection touched is left out whole (own-data.js dailyRows, services:false). */
const RECOVERY = ['sleep', 'hrv', 'rhr', 'ready'];
const recovery = (st, l, r) => dailyRows(st, since(l, r), { services: false })
  .map(x => { const o = { date: x.date }; for (const k of RECOVERY) if (x[k] != null) o[k] = x[k]; return o; })
  .filter(x => Object.keys(x).length > 1).reverse();
/* What is taken and when; never `fx` (side effects), never a note or the stock left. */
function supps(st, l, r) {
  const s = st.supps && typeof st.supps === 'object' ? st.supps : {}, w = since(l, r), log = s.log && typeof s.log === 'object' ? s.log : {};
  const items = list(s.stack).map(x => ({ id: String(x.id), dose: x.dose == null ? null : String(x.dose).slice(0, 30), time: x.time || null }))
    .concat(list(s.custom).map(x => ({ id: String(x.id), name: String(x.n || '').slice(0, 40), amount: +x.amount || null, unit: x.unit || null, form: x.form || null })));
  const taken = Object.keys(log).filter(d => DAY.test(d) && (!w.from || d >= w.from) && (!w.to || d <= w.to)).sort().reverse()
    .map(d => ({ date: d, items: Object.keys(log[d] || {}).filter(k => log[d][k]).map(k => ({ id: k, n: log[d][k] === true ? 1 : +log[d][k] || 0 })) }));
  return { items, taken };
}
const tgt = e => { const g = e.tgt && typeof e.tgt === 'object' ? e.tgt : {}; return g.lo || g.hi || (g.rir != null && g.rir !== '') ? { lo: +g.lo || null, hi: +g.hi || null, rir: g.rir == null || g.rir === '' ? null : +g.rir } : null; };
function sessionOut(st, s) {
  const nm = exName(st, CATBW.CAT);
  return { id: String(s.id), date: s.date, name: String(s.dayName || '').slice(0, 60), duration_min: +s.durationMin || null,
    note: s.note ? String(s.note).slice(0, 1000) : null, done: setsDone(s), sets: setsAll(s),
    exercises: list(s.entries).map((e, i) => ({ i, id: e.exId, name: nm(e.exId), plan: tgt(e), note: e.note ? String(e.note).slice(0, 500) : null,
      sets: list(e.sets).filter(x => !x.warm).map(x => !x.done ? { missed: true } : { kg: +x.w || 0, reps: +x.reps || 0, rir: x.rir == null || x.rir === '' ? null : +x.rir }) })) };
}
const range = url => {
  const f = url.searchParams.get('from'), t = url.searchParams.get('to');
  if (!DAY.test(f || '') || !DAY.test(t || '') || f > t || (Date.parse(t) - Date.parse(f)) / 864e5 > C.rangeDays) return null;
  return { from: f, to: t };
};

/* ---------- routes ---------- */

const ID = '([A-Za-z0-9_-]{1,64})';
export const COACHING_PATHS = {
  link: new RegExp('^coach\\/links\\/' + ID + '\\/(end|grants|log)$'),
  athlete: new RegExp('^coach\\/athletes\\/' + ID + '\\/(summary|training|nutrition|body|recovery|supps|notes)$'),
  session: new RegExp('^coach\\/athletes\\/' + ID + '\\/sessions\\/([A-Za-z0-9_:.-]{1,80})$'),
  seen: new RegExp('^coach\\/notes\\/' + ID + '\\/(seen|hide)$'),
};
const P = COACHING_PATHS;
const cleanText = (s, max) => [...String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim()].slice(0, max).join('');
/* spec 1.1b: one link, https only, a public host name, no user:password part */
function cleanLink(s) {
  s = String(s || '').trim();
  if (!s) return '';
  if (s.length > C.linkMax) return null;
  let u; try { u = new URL(s) } catch (e) { return null }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
  const h = u.hostname;
  if (!/\./.test(h) || /^\d+(\.\d+){3}$/.test(h) || h.includes(':') || /(^|\.)localhost$/.test(h) || /\.(local|internal|lan)$/.test(h)) return null;
  return u.href;
}
const whoOf = (names, id) => names[id] || null;

/* dep: { readState(env, id) → parsed state without the cycle | null, ageOf(env, id) → {cls}, entitlement(env, id, t),
          names(env, ids) → {id:{name, handle}}, blocked(env, a, b) → bool } */
export async function coachingRoute({ env, url, p, body: b, me, method }, dep) {
  await coachingTables(env);
  b = b || {};
  const t = now();

  /* ----- the coach role and profile (spec 1.1a, 1.1b) ----- */
  if (p === 'coach/me' && method === 'GET') {
    const pr = await profileOf(env, me.id), age = await dep.ageOf(env, me.id);
    return json({ role: !!(pr && pr.role_on), terms: pr ? pr.terms_v : 0, termsNow: C.termsV, adult: adult(age),
      profile: pr ? { bio: pr.bio, link: pr.link, sports: JSON.parse(pr.sports || '[]') } : null,
      athletes: await liveCount(env, 'coach_id', me.id), limit: await coachAthleteLimit(env, me.id, dep), coaches: await liveCount(env, 'athlete_id', me.id), coachesMax: C.coachesMax });
  }
  if (p === 'coach/role' && method === 'POST') {
    if (typeof b.on !== 'boolean') return fail('coach.role', 400);
    const pr = await profileOf(env, me.id);
    if (b.on) {
      if (!adult(await dep.ageOf(env, me.id))) return fail('coach.age', 403);
      if (+b.terms !== C.termsV) return fail('coach.terms', 400);
    } else if (await liveCount(env, 'coach_id', me.id)) return fail('coach.role.links', 409);
    await env.DB.prepare(`INSERT INTO coach_profiles (user_id, role_on, role_at, terms_v, terms_at, sports, bio, link, edited_at) VALUES (?1, ?2, ?3, ?4, ?3, '[]', '', '', ?3)
      ON CONFLICT(user_id) DO UPDATE SET role_on = excluded.role_on, role_at = excluded.role_at, terms_v = CASE WHEN ?2 = 1 THEN excluded.terms_v ELSE coach_profiles.terms_v END,
      terms_at = CASE WHEN ?2 = 1 THEN excluded.terms_at ELSE coach_profiles.terms_at END`).bind(me.id, b.on ? 1 : 0, t, b.on ? C.termsV : (pr ? pr.terms_v : 0)).run();
    return json({ role: b.on });
  }
  if (p === 'coach/profile' && method === 'POST') {
    if (!(await isCoach(env, me.id, dep))) return fail('coach.not', 403);
    const bio = cleanText(b.bio, C.bioMax + 1);
    if ([...bio].length > C.bioMax) return fail('coach.bio', 400);
    const link = cleanLink(b.link);
    if (link == null) return fail('coach.link', 400);
    const sports = [...new Set((Array.isArray(b.sports) ? b.sports : []).filter(x => C.sports.includes(x)))];
    await env.DB.prepare('UPDATE coach_profiles SET bio = ?2, link = ?3, sports = ?4, edited_at = ?5 WHERE user_id = ?1').bind(me.id, bio, link, JSON.stringify(sports), t).run();
    return json({ bio, link, sports });
  }

  /* ----- invites (spec 1.2): a coach's is reusable until replaced, an athlete's is once and for a week ----- */
  if (p === 'coach/invite' && method === 'POST') {
    const as = b.as === 'athlete' ? 'athlete' : b.as === 'coach' ? 'coach' : null;
    if (!as) return fail('coach.as', 400);
    if (as === 'coach' && !(await isCoach(env, me.id, dep))) return fail('coach.not', 403);
    if (as === 'athlete' && !sixteen(await dep.ageOf(env, me.id))) return fail('coach.age', 403);
    const req = as === 'coach' ? [...new Set((Array.isArray(b.cats) ? b.cats : []).filter(c => C.cats.includes(c)))] : [];
    const token = randomHex(16);
    await env.DB.batch([
      env.DB.prepare('UPDATE coach_invites SET revoked_at = ?3 WHERE user_id = ?1 AND as_role = ?2 AND revoked_at IS NULL AND used_at IS NULL').bind(me.id, as, t),
      env.DB.prepare('INSERT INTO coach_invites (token_hash, user_id, as_role, req_cats, created_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
        .bind(await sha256Hex(token), me.id, as, JSON.stringify(req), t, as === 'athlete' ? t + C.inviteDays * 864e5 : null),
    ]);
    return json({ token, as, until: as === 'athlete' ? t + C.inviteDays * 864e5 : null });
  }
  if ((p === 'coach/invite/peek' && method === 'GET') || (p === 'coach/invite/accept' && method === 'POST')) {
    const token = p === 'coach/invite/peek' ? url.searchParams.get('token') : b.token;
    if (!/^[0-9a-f]{32}$/.test(String(token || ''))) return nope();
    const inv = await env.DB.prepare('SELECT * FROM coach_invites WHERE token_hash = ?1').bind(await sha256Hex(token)).first();
    if (!inv || inv.revoked_at || inv.used_at || (inv.expires_at && inv.expires_at < t) || inv.user_id === me.id) return nope();
    if (await dep.blocked(env, inv.user_id, me.id)) return nope();
    const coachId = inv.as_role === 'coach' ? inv.user_id : me.id, athleteId = inv.as_role === 'coach' ? me.id : inv.user_id;
    if (!(await isCoach(env, coachId, dep))) return inv.as_role === 'coach' ? nope() : fail('coach.notCoach', 409);
    const pr = await profileOf(env, coachId), names = await dep.names(env, [inv.user_id]);
    if (p === 'coach/invite/peek')
      return json({ as: inv.as_role, who: whoOf(names, inv.user_id), bio: inv.as_role === 'coach' ? pr.bio : null, link: inv.as_role === 'coach' ? pr.link : null,
        sports: inv.as_role === 'coach' ? JSON.parse(pr.sports || '[]') : null, cats: JSON.parse(inv.req_cats || '[]') });
    if (!sixteen(await dep.ageOf(env, athleteId))) return fail('coach.age', 403);
    if (await env.DB.prepare("SELECT id FROM coach_links WHERE coach_id = ?1 AND athlete_id = ?2 AND status = 'active'").bind(coachId, athleteId).first()) return fail('coach.linked', 409);
    if ((await liveCount(env, 'athlete_id', athleteId)) >= C.coachesMax) return fail('coach.coaches', 409);
    const limit = await coachAthleteLimit(env, coachId, dep), id = uid();
    /* the limit is checked inside the insert itself, so two athletes accepting at once cannot both get the last place */
    const r = await env.DB.prepare(`INSERT INTO coach_links (id, coach_id, athlete_id, status, invited_by, hist_from, created_at, accepted_at)
      SELECT ?1, ?2, ?3, 'active', ?4, '', ?5, ?5 WHERE (SELECT COUNT(*) FROM coach_links WHERE coach_id = ?2 AND status = 'active') < ?6`)
      .bind(id, coachId, athleteId, inv.as_role, t, limit).run();
    if (!(r && r.meta && r.meta.changes)) return fail('coach.limit', 409);
    if (inv.as_role === 'athlete') await env.DB.prepare('UPDATE coach_invites SET used_at = ?2 WHERE token_hash = ?1').bind(inv.token_hash, t).run();
    return json({ link: id, cats: JSON.parse(inv.req_cats || '[]') });
  }

  /* ----- both sides of my links ----- */
  if (p === 'coach/links' && method === 'GET') {
    const rows = (await env.DB.prepare("SELECT * FROM coach_links WHERE (coach_id = ?1 OR athlete_id = ?1) AND status = 'active' ORDER BY accepted_at").bind(me.id).all()).results || [];
    const names = await dep.names(env, rows.map(x => x.coach_id === me.id ? x.athlete_id : x.coach_id)), coaching = [], coaches = [];
    for (const x of rows) {
      const row = { link: x.id, since: x.accepted_at, from: x.hist_from || null, grants: await grantsOf(env, x.id) };
      if (x.coach_id === me.id) coaching.push(Object.assign(row, { who: whoOf(names, x.athlete_id) }));
      else {
        const pr = await profileOf(env, x.coach_id), last = await env.DB.prepare('SELECT cat, at FROM coach_access_log WHERE link_id = ?1 ORDER BY at DESC LIMIT 1').bind(x.id).first();
        coaches.push(Object.assign(row, { who: whoOf(names, x.coach_id), bio: pr ? pr.bio : '', url: pr ? pr.link : '', lastRead: last || null }));
      }
    }
    return json({ coaching, coaches });
  }
  let mm;
  if ((mm = p.match(P.link)) && method === (mm[2] === 'log' ? 'GET' : 'POST')) {
    const l = await linkRow(env, mm[1]);
    if (!l || (l.athlete_id !== me.id && (mm[2] !== 'end' || l.coach_id !== me.id))) return nope();
    if (mm[2] === 'end') {
      /* one batch: the link ends and every category goes off, each in the proof (spec 1.2) */
      const g = await grantsOf(env, l.id), lang = String(b.lang || 'en').slice(0, 5), on = C.cats.filter(c => g[c]);
      await env.DB.batch([
        env.DB.prepare("UPDATE coach_links SET status = 'ended', ended_at = ?2, ended_by = ?3 WHERE id = ?1").bind(l.id, t, me.id === l.coach_id ? 'coach' : 'athlete'),
        env.DB.prepare('UPDATE coach_grants SET granted = 0, at = ?2 WHERE link_id = ?1').bind(l.id, t),
        ...on.map(c => env.DB.prepare('INSERT INTO coach_grant_log (id, link_id, athlete_id, coach_id, cat, granted, at, v, lang, adult) VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6, ?7, ?8, 0)')
          .bind(uid(), l.id, l.athlete_id, l.coach_id, c, t, C.consentV, lang)),
      ]);
      return json({ ok: true });
    }
    if (mm[2] === 'log') {
      const { results } = await env.DB.prepare('SELECT cat, what, at FROM coach_access_log WHERE link_id = ?1 AND at > ?2 ORDER BY at DESC LIMIT 200').bind(l.id, t - C.logDays * 864e5).all();
      return json({ rows: results || [] });
    }
    /* grants: {cats:{training:true, supps:false, …}, v, lang, from?:'all'|'today'} — one row and one proof per category */
    const cats = b.cats && typeof b.cats === 'object' ? b.cats : null;
    if (!cats || !Object.keys(cats).length || Object.entries(cats).some(([k, v]) => !C.cats.includes(k) || typeof v !== 'boolean')) return fail('coach.cat', 400);
    if (Object.values(cats).some(Boolean) && +b.v !== C.consentV) return fail('coach.consent', 400);
    const age = await dep.ageOf(env, me.id);
    if (!sixteen(age)) return fail('coach.age', 403);
    const lang = /^[a-z]{2}$/.test(b.lang || '') ? b.lang : 'en', st = [];
    for (const [c, on] of Object.entries(cats)) {
      st.push(env.DB.prepare('INSERT INTO coach_grants (link_id, cat, granted, at, v) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(link_id, cat) DO UPDATE SET granted = excluded.granted, at = excluded.at, v = excluded.v')
        .bind(l.id, c, on ? 1 : 0, t, C.consentV));
      st.push(env.DB.prepare('INSERT INTO coach_grant_log (id, link_id, athlete_id, coach_id, cat, granted, at, v, lang, adult) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)')
        .bind(uid(), l.id, l.athlete_id, l.coach_id, c, on ? 1 : 0, t, C.consentV, lang, adult(age) ? 1 : 0));
    }
    if (b.from === 'today' || b.from === 'all') st.push(env.DB.prepare('UPDATE coach_links SET hist_from = ?2 WHERE id = ?1').bind(l.id, b.from === 'today' ? new Date(t).toISOString().slice(0, 10) : ''));
    await env.DB.batch(st);
    return json({ link: l.id, grants: await grantsOf(env, l.id) });
  }

  /* ----- notes for the athlete (spec 2.5) ----- */
  if (p === 'coach/notes' && method === 'GET') {
    const sid = String(url.searchParams.get('sid') || '').slice(0, 80);
    const { results } = await env.DB.prepare(`SELECT n.id, n.target_k, n.target_id, n.target_sub, n.label, n.grade, n.body, n.created_at, n.seen_at, n.coach_id FROM coach_notes n
      JOIN coach_links l ON l.id = n.link_id WHERE n.athlete_id = ?1 AND l.status = 'active' AND n.deleted_at IS NULL AND n.hidden_at IS NULL AND (?2 = '' OR n.target_id = ?2)
      ORDER BY n.created_at DESC LIMIT 200`).bind(me.id, sid).all();
    const names = await dep.names(env, (results || []).map(r => r.coach_id));
    return json({ items: (results || []).map(r => ({ id: r.id, target: { k: r.target_k, id: r.target_id, sub: r.target_sub }, label: r.label, grade: r.grade || null,
      body: r.body, at: r.created_at, seen: !!r.seen_at, who: whoOf(names, r.coach_id) })) });
  }
  if ((mm = p.match(P.seen)) && method === 'POST') {
    const n = await env.DB.prepare('SELECT id FROM coach_notes WHERE id = ?1 AND athlete_id = ?2 AND deleted_at IS NULL').bind(mm[1], me.id).first();
    if (!n) return nope();
    await env.DB.prepare(mm[2] === 'seen' ? 'UPDATE coach_notes SET seen_at = ?2 WHERE id = ?1' : 'UPDATE coach_notes SET hidden_at = ?2 WHERE id = ?1').bind(n.id, t).run();
    return json({ ok: true });
  }

  /* ----- the coach's screens ----- */
  const wk = isWeek(url.searchParams.get('wk')) ? url.searchParams.get('wk') : null;
  const today = DAY.test(url.searchParams.get('today') || '') ? url.searchParams.get('today') : (wk ? addD(wk, 6) : null);
  const answered = async linkId => new Set(((await env.DB.prepare("SELECT DISTINCT target_id FROM coach_notes WHERE link_id = ?1 AND target_k = 'sess' AND deleted_at IS NULL").bind(linkId).all()).results || []).map(r => r.target_id));

  if (p === 'coach/athletes' && method === 'GET') {
    if (!(await isCoach(env, me.id, dep))) return nope();
    if (!wk) return fail('coach.week', 400);
    const links = (await env.DB.prepare("SELECT * FROM coach_links WHERE coach_id = ?1 AND status = 'active' ORDER BY accepted_at").bind(me.id).all()).results || [];
    const names = await dep.names(env, links.map(x => x.athlete_id)), out = [];
    for (const l of links) {
      if (await dep.blocked(env, l.coach_id, l.athlete_id)) continue;
      const g = await grantsOf(env, l.id), row = { link: l.id, who: whoOf(names, l.athlete_id), grants: g };
      /* the approved list (28 Dec) shows each athlete's week: it is the training category, read and logged as such */
      /* and a nutritionist's list (approved 28 Dec, nutri 1-clients) the days logged and the averages: the nutrition category */
      if (g.training || g.nutrition) {
        const st = await dep.readState(env, l.athlete_id), read = [];
        if (!st) row.none = 'sync';
        if (g.training) { row.week = st ? weekLine(st, l, wk, today, await answered(l.id)) : null; read.push(['training', 'week ' + wk]); }
        if (g.nutrition) { row.food = st ? foodWeek(st, l, wk) : null; read.push(['nutrition', 'week ' + wk]); }
        await logReads(env, l, read);
      }
      out.push(row);
    }
    return json({ athletes: out });
  }
  if ((mm = p.match(P.athlete)) || (mm = p.match(P.session))) {
    const l = await coachGate(env, me, mm[1], dep);
    if (!l) return nope();
    const what = p.match(P.session) ? 'session' : mm[2], need = { summary: null, notes: 'training', session: 'training' }[what];
    const cat = need === undefined ? what : need;
    if (cat && !l.grants[cat]) return refused();
    if (what === 'notes' && method === 'POST') return notesPost(env, l, b, dep, t);
    if (method !== 'GET') return nope();
    const st = await dep.readState(env, l.athlete_id);
    if (!st) return json({ none: 'sync' });
    if (what === 'summary') {
      if (!wk) return fail('coach.week', 400);
      const out = { link: l.id, who: whoOf(await dep.names(env, [l.athlete_id]), l.athlete_id), grants: l.grants }, read = [];
      if (l.grants.training) { out.week = weekLine(st, l, wk, today, await answered(l.id)); read.push(['training', 'week ' + wk]); }
      if (l.grants.progress) { out.progress = progress(st, l, wk); read.push(['progress', C.weeks + ' weeks to ' + wk]); }
      if (l.grants.nutrition) { out.nutrition = nutrition(st, l, { from: wk, to: addD(wk, 6) }); read.push(['nutrition', 'week ' + wk]); }
      await logReads(env, l, read);
      return json(out);
    }
    if (what === 'session') {
      const s = ownSessions(st, since(l, {})).find(x => String(x.id) === mm[2]);
      if (!s) return nope();
      const notes = await notesFor(env, l, s.id);
      await logReads(env, l, [['training', 'session ' + s.date]]);
      return json(Object.assign(sessionOut(st, s), { notes }));
    }
    if (what === 'notes') return json({ items: await notesFor(env, l, String(url.searchParams.get('sid') || '').slice(0, 80) || null) });
    const r = range(url);
    if (!r) return fail('coach.range', 400);
    const view = { training: () => ({ sessions: ownSessions(st, since(l, r)).sort((a, b) => a.date < b.date ? 1 : -1).map(s => sessionOut(st, s)),
        planned: calGym(st, r).map(x => ({ date: x.date, name: String(x.name || '').slice(0, 60) })).sort((a, b) => a.date < b.date ? -1 : 1) }),
      nutrition: () => nutrition(st, l, r), body: () => body(st, l, r), recovery: () => ({ days: recovery(st, l, r) }), supps: () => supps(st, l, r) }[what];
    if (!view) return nope();
    await logReads(env, l, [[what, r.from + '–' + r.to]]);
    return json(view());
  }
  return nope();
}

/* The coach's notes on one session, or all of them (the coach sees their own, with the athlete's seen mark). */
async function notesFor(env, l, sid) {
  const { results } = await env.DB.prepare(`SELECT id, target_k, target_id, target_sub, label, grade, body, created_at, seen_at FROM coach_notes
    WHERE link_id = ?1 AND deleted_at IS NULL AND (?2 IS NULL OR target_id = ?2) ORDER BY created_at DESC LIMIT 200`).bind(l.id, sid).all();
  return (results || []).map(r => ({ id: r.id, target: { k: r.target_k, id: r.target_id, sub: r.target_sub }, label: r.label, grade: r.grade || null, body: r.body, at: r.created_at, seen: !!r.seen_at }));
}
/* {sid, grade, body, ex:{<exercise index>: text}}: the verdict and the general word on the session, and a line per exercise.
   The session must be one the coach may see, or the answer is the same 404 as for a session that is not there. */
async function notesPost(env, l, b, dep, t) {
  const st = (await dep.readState(env, l.athlete_id)) || {};
  const sid = String(b.sid || '').slice(0, 80), s = ownSessions(st, since(l, {})).find(x => String(x.id) === sid);
  if (!s) return nope();
  if (b.grade != null && !C.grades.includes(b.grade)) return fail('coach.grade', 400);
  const text = cleanText(b.body, C.noteMax), entries = list(s.entries), rows = [];
  if (b.grade || text) rows.push(['', String(s.dayName || s.date).slice(0, 60), b.grade || '', text]);
  for (const [k, v] of Object.entries(b.ex && typeof b.ex === 'object' ? b.ex : {})) {
    const i = /^\d{1,3}$/.test(k) ? +k : -1, x = cleanText(v, C.noteMax);
    if (i >= 0 && i < entries.length && x) rows.push(['e' + i, String(entries[i].exId || '').slice(0, 60), '', x]);
  }
  if (!rows.length) return fail('coach.empty', 400);
  if (rows.length > C.notesMax) return fail('coach.many', 400);
  const ids = rows.map(() => uid());
  await env.DB.batch(rows.map((r, i) => env.DB.prepare(`INSERT INTO coach_notes (id, link_id, coach_id, athlete_id, target_k, target_id, target_sub, label, grade, body, created_at)
    VALUES (?1, ?2, ?3, ?4, 'sess', ?5, ?6, ?7, ?8, ?9, ?10)`).bind(ids[i], l.id, l.coach_id, l.athlete_id, sid, r[0], r[1], r[2], r[3], t)));
  return json({ ids, at: t });
}
