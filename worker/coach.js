/* OVERHUMAN — coach accounts, server side (docs/specs/coach-accounts.md, roadmap stage 1).

   Not on main: built on its own branch and released as its own update (owner, 28 Dec: «випустимо окремим оновленням,
   але вони мають бути повністю готові»). Nothing reaches real people before ground rules 6.4 (the company, the coach
   agreement read by a lawyer).

   WHO
     coach    an adult (worker/age.js, never the client's word) whose plan opens `coach` (worker/billing.js proFeatures:
              coaches are on Pro, the athlete never pays) and who accepted the coach agreement (coach_terms, its version)
     athlete  an adult who accepted a coach's invite. Under 18: no coach link (the roadmap asks for its own consent rule)
   A link is one coach and one athlete. Accepting shares nothing: every category starts off and only the athlete turns
   one on or off (coach_perms, with the consent text's version and the moment). Taking one back acts on the next read:
   nothing about an athlete is cached here, every answer is built from the athlete's state at the moment it is asked.

   WHAT A COACH SEES — only what the athlete switched on, built here from the synced state, never the state itself
     train     sessions, sets, reps, weight, RIR, the plan's calendar entries (gym)
     progress  estimated 1RM by week, sets per muscle this week
     food      days logged, energy and protein against the target
     body      weigh-ins and tape measurements
     photos    (18+ on both sides) not served yet: the photo store is the phone's; the category exists so the consent
               names it once it is
     recovery  sleep, HRV, resting pulse and readiness the person entered (never a day a connected service touched)
   Never, whatever is on: notes, medicines, supplements, cycle, wellbeing, injury text, gear, location, messages, and
   any record that came through a connected service (`via`, src garmin): their terms do not allow a third party
   (ground rules 4.5, 6.2). Every read of a category is one row in coach_access_log, which the athlete can read.

   ROUTES (all signed in; a stranger, an ended link and a category that is off get the same 404 as a path that is not)
     POST coach/terms {v}                      the coach agreement accepted → {ok, v}
     POST coach/invite                         → {code, until}                      (coach)
     POST coach/accept {code}                  → {link}                             (athlete)
     GET  coach/links                          → {coaching:[…], coaches:[…]}         both sides of this account
     POST coach/perms {link, cat, on, v}       → {link, perms}                      (athlete)
     POST coach/end {link}                     → {ok}                               (either side)
     GET  coach/log?link=                      → {rows:[{cat, at}]}                 (athlete)
     GET  coach/athletes?wk=YYYY-MM-DD         → {athletes:[…]}                     (coach; wk = the Monday)
     GET  coach/athlete/:link?wk=              → the one-athlete page               (coach)
     GET  coach/workout/:link/:sid             → one session for feedback           (coach, train)
     POST coach/feedback {link, sid, verdict, body, notes}   → {id, at}             (coach, train)
     GET  coach/feedback?sid=                  → {items:[…]}                        (athlete: what coaches said) */
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { uid, sha256Hex, randomHex } from './lib/crypto.js';
import { DAY, addD, r1, exName, sessionsOf, foodDays, weighIns, tapeRows, dailyRows } from './own-data.js';
import SETS from '../public/js/domain/stimulus.js';
import LOAD from '../public/js/domain/load.js';
import CATBW from '../public/js/domain/catalog.js';

export const COACH = {
  cats: ['train', 'progress', 'food', 'body', 'photos', 'recovery'],
  termsV: 1,              // the coach agreement's wording (project files coach-terms-2026-12-28, lawyer to read)
  consentV: 1,            // the athlete's consent text, per category
  inviteMs: 7 * 864e5,    // an invite code is good for a week, once
  links: 50,              // athletes per coach
  weeks: 8,               // the 1RM line on the athlete's page
  verdicts: ['plan', 'work', 'off'],
  bodyMax: 1000, noteMax: 300, logDays: 365,
};
const now = () => Date.now();
const list = v => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object');
const isWeek = s => typeof s === 'string' && DAY.test(s) && new Date(s + 'T00:00:00Z').getUTCDay() === 1;
const fromService = x => !!x && (!!x.via || String(x.src || '').toLowerCase() === 'garmin' || /^garmin:/.test(String(x.ext || '')));
/* word for word the router's answer to a path that does not exist (worker/index.js refuse), so a stranger cannot tell
   a link that is there from one that is not; test/worker-coach.test.js holds the two equal */
const nope = () => json({ error: 'Невідомий запит' }, 404);

export async function coachTables(env) {
  return once(env, 'coach', e => e.DB.batch([
    e.DB.prepare('CREATE TABLE IF NOT EXISTS coach_terms (user_id TEXT PRIMARY KEY, v INTEGER NOT NULL, at INTEGER NOT NULL)'),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS coach_links (id TEXT PRIMARY KEY, coach_id TEXT NOT NULL, athlete_id TEXT,
      status TEXT NOT NULL, code_hash TEXT UNIQUE, code_until INTEGER, created_at INTEGER NOT NULL, accepted_at INTEGER,
      ended_at INTEGER, ended_by TEXT)`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_coach_links_coach ON coach_links(coach_id, status)'),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_coach_links_athlete ON coach_links(athlete_id, status)'),
    e.DB.prepare('CREATE TABLE IF NOT EXISTS coach_perms (link_id TEXT NOT NULL, cat TEXT NOT NULL, granted INTEGER NOT NULL, at INTEGER NOT NULL, v INTEGER NOT NULL, PRIMARY KEY (link_id, cat))'),
    e.DB.prepare('CREATE TABLE IF NOT EXISTS coach_access_log (link_id TEXT NOT NULL, cat TEXT NOT NULL, at INTEGER NOT NULL)'),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_coach_access_link ON coach_access_log(link_id, at DESC)'),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS coach_feedback (id TEXT PRIMARY KEY, link_id TEXT NOT NULL, session_id TEXT NOT NULL,
      verdict TEXT NOT NULL, body TEXT NOT NULL, notes TEXT NOT NULL, at INTEGER NOT NULL)`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_coach_feedback ON coach_feedback(link_id, session_id)'),
  ]));
}

/* ---------- who may ---------- */

async function isCoach(env, me, dep) {
  if ((await dep.ageOf(env, me.id)).cls !== 'adult') return false;
  const e = await dep.entitlement(env, me.id, now());
  if (!(e && e.features && e.features.coach)) return false;
  const t = await env.DB.prepare('SELECT v FROM coach_terms WHERE user_id = ?1').bind(me.id).first();
  return !!t && t.v >= COACH.termsV;
}
const linkOf = (env, id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id)
  ? env.DB.prepare("SELECT * FROM coach_links WHERE id = ?1 AND status = 'active'").bind(id).first() : null;
async function permsOf(env, linkId) {
  const { results } = await env.DB.prepare('SELECT cat, granted, at, v FROM coach_perms WHERE link_id = ?1').bind(linkId).all();
  const o = {};
  for (const c of COACH.cats) { const r = (results || []).find(x => x.cat === c); o[c] = !!(r && r.granted && r.v >= COACH.consentV); }
  return o;
}
/* The coach's own active link to this athlete, with what is on, or null. Every coach read passes here. */
async function coachLink(env, me, id, dep) {
  if (!(await isCoach(env, me, dep))) return null;
  const l = await linkOf(env, id);
  if (!l || l.coach_id !== me.id) return null;
  return Object.assign(l, { perms: await permsOf(env, l.id) });
}
async function logRead(env, linkId, cats) {
  const t = now();
  if (cats.length) await env.DB.batch(cats.map(c => env.DB.prepare('INSERT INTO coach_access_log (link_id, cat, at) VALUES (?1, ?2, ?3)').bind(linkId, c, t)));
}

/* ---------- what is built from the athlete's state ---------- */

const weekOf = st => wk => sessionsOf(st, { from: wk, to: addD(wk, 6) }).filter(s => !fromService(s));
const calGym = (st, wk) => Object.values(st.cal && typeof st.cal === 'object' ? st.cal : {})
  .filter(x => x && !x.off && x.sport === 'gym' && DAY.test(x.date || '') && x.date >= wk && x.date <= addD(wk, 6));
/* done is the app's own mark (stimulus.js isWork: every logger and import writes done:true); an unticked set is planned, not done */
const setsDone = s => list(s.entries).reduce((n, e) => n + list(e.sets).filter(x => x.done && !x.warm).length, 0);
const setsAll = s => list(s.entries).reduce((n, e) => n + list(e.sets).filter(x => !x.warm).length, 0);
function bestE1rm(st, exId, sets, date) {
  const bw = list((st.profile || {}).bw).filter(b => DAY.test(b.date || ''));
  const f = +CATBW.BWF[exId] || 0, body = f ? LOAD.bwNearest(bw, date) : 0;
  let top = 0;
  for (const x of sets) {
    if (!SETS.isWork(x) || !(+x.reps > 0)) continue;
    const e = SETS.e1rm(LOAD.loadFrom(+x.w || 0, f, !!CATBW.ASSIST[exId], body), +x.reps || 0, SETS.setRIR(x));
    if (e > top) top = e;
  }
  return top;
}
/* The week, by the rules alone: what was done, what the calendar planned for the gym, the planned days that passed with
   nothing on them. today: the athlete's day as the coach's phone sends it (a planned day is missed only once over). */
function weekLine(st, wk, today, reviewed) {
  const done = weekOf(st)(wk), plan = calGym(st, wk), doneDays = new Set(done.map(s => s.date));
  const missed = plan.filter(x => x.date < today && !doneDays.has(x.date)).map(x => ({ date: x.date, name: String(x.name || '').slice(0, 60) }));
  const last = sessionsOf(st).filter(s => !fromService(s)).sort((a, b) => a.date < b.date ? 1 : -1)[0] || null;
  const fresh = last && !reviewed.has(String(last.id)) ? { id: String(last.id), date: last.date, name: String(last.dayName || '').slice(0, 60), done: setsDone(last), sets: setsAll(last) } : null;
  return { done: done.length, planned: plan.length || null, days: [...doneDays].sort(), plannedDays: plan.map(x => x.date).sort(), missed, last: last ? last.date : null, report: fresh };
}
function progress(st, wk) {
  const nm = exName(st, CATBW.CAT), by = {}, muscles = {};
  const pri = id => { const e = list(st.customEx).find(x => x.id === id) || CATBW.CAT.find(x => x.id === id); return e && Array.isArray(e.pri) ? e.pri : []; };
  for (const s of sessionsOf(st, { from: addD(wk, -7 * (COACH.weeks - 1)), to: addD(wk, 6) }).filter(x => !fromService(x))) {
    const w = s.date < wk ? addD(wk, -7 * Math.ceil((Date.parse(wk) - Date.parse(s.date)) / 6048e5)) : wk;
    for (const e of list(s.entries)) {
      const v = bestE1rm(st, e.exId, list(e.sets), s.date);
      if (v > 0) { const m = by[e.exId] || (by[e.exId] = {}); m[w] = Math.max(m[w] || 0, v); }
      if (w === wk) for (const mu of pri(e.exId)) muscles[mu] = (muscles[mu] || 0) + list(e.sets).filter(SETS.isWork).length;
    }
  }
  /* the lift with the most weeks on it leads; ties go to the heavier */
  const ids = Object.keys(by).sort((a, b) => Object.keys(by[b]).length - Object.keys(by[a]).length || Math.max(...Object.values(by[b])) - Math.max(...Object.values(by[a])));
  const lift = ids[0] ? { id: ids[0], name: nm(ids[0]), weeks: Object.keys(by[ids[0]]).sort().map(w => ({ wk: w, kg: r1(by[ids[0]][w]) })) } : null;
  return { lift, muscles: Object.keys(muscles).sort((a, b) => muscles[b] - muscles[a]).map(m => ({ m, sets: muscles[m] })) };
}
function foodLine(st, wk) {
  const days = foodDays(st, { from: wk, to: addD(wk, 6) });
  const g = (st.food && st.food.goals) || {};
  return { days: days.length, kcal: days.map(d => ({ date: d.date, kcal: Math.round(d.kcal), protein_g: Math.round(d.protein_g) })),
    target: { kcal: +g.kcal > 0 ? Math.round(g.kcal) : null, protein_g: +g.p > 0 ? Math.round(g.p) : null } };
}
const bodyLine = (st, wk) => { const r = { from: addD(wk, -7 * (COACH.weeks - 1)), to: addD(wk, 6) }; return { weighins: weighIns(st, r), tape: tapeRows(st, r) }; };
/* What the person entered or typed: a day a connection touched is left out whole (own-data.js dailyRows, services:false). */
const RECOVERY = ['sleep', 'hrv', 'rhr', 'ready'];
const recoveryLine = (st, wk) => dailyRows(st, { from: wk, to: addD(wk, 6) }, { services: false })
  .map(x => { const o = { date: x.date }; for (const k of RECOVERY) if (x[k] != null) o[k] = x[k]; return o; })
  .filter(x => Object.keys(x).length > 1).reverse();
function workoutOut(st, s, notes) {
  const nm = exName(st, CATBW.CAT);
  return { id: String(s.id), date: s.date, name: String(s.dayName || '').slice(0, 60), done: setsDone(s), sets: setsAll(s),
    exercises: list(s.entries).map((e, i) => ({ i, name: nm(e.exId), id: e.exId,
      plan: e.lo || e.hi || e.rir != null ? { lo: +e.lo || null, hi: +e.hi || null, rir: e.rir == null || e.rir === '' ? null : +e.rir } : null,
      sets: list(e.sets).filter(x => !x.warm).map(x => !x.done ? { missed: true } : { kg: +x.w || 0, reps: +x.reps || 0, rir: x.rir == null || x.rir === '' ? null : +x.rir }),
      note: notes && notes[i] || null })) };
}

/* ---------- routes ---------- */

const ID = '([A-Za-z0-9_-]{1,64})';
const P = { athlete: new RegExp('^coach\\/athlete\\/' + ID + '$'), workout: new RegExp('^coach\\/workout\\/' + ID + '\\/([A-Za-z0-9_:.-]{1,80})$') };
export const COACH_PATHS = P;
const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const codeNew = () => { const h = randomHex(16); let c = ''; for (let i = 0; i < 8; i++) c += CODE_ABC[parseInt(h.slice(i * 2, i * 2 + 2), 16) % CODE_ABC.length]; return c; };
const codeClean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

/* dep: { readState(env, id) → parsed state | null, ageOf(env, id) → {cls}, entitlement(env, id, t), names(env, ids) → {id:{name, handle}} } */
export async function coachRoute({ env, url, p, body, me, method }, dep) {
  await coachTables(env);
  body = body || {};
  const t = now();

  if (p === 'coach/terms' && method === 'POST') {
    if ((await dep.ageOf(env, me.id)).cls !== 'adult') return fail('coach.age', 403);
    const e = await dep.entitlement(env, me.id, t);
    if (!(e && e.features && e.features.coach)) return fail('coach.plan', 402);
    if (+body.v !== COACH.termsV) return fail('coach.terms', 400);
    await env.DB.prepare('INSERT INTO coach_terms (user_id, v, at) VALUES (?1, ?2, ?3) ON CONFLICT(user_id) DO UPDATE SET v = excluded.v, at = excluded.at').bind(me.id, COACH.termsV, t).run();
    return json({ ok: true, v: COACH.termsV });
  }
  if (p === 'coach/invite' && method === 'POST') {
    if (!(await isCoach(env, me, dep))) return fail('coach.not', 403);
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM coach_links WHERE coach_id = ?1 AND status IN ('active', 'invited')").bind(me.id).first();
    if ((n && n.n || 0) >= COACH.links) return fail('coach.full', 409);
    const code = codeNew(), id = uid();
    await env.DB.prepare("INSERT INTO coach_links (id, coach_id, status, code_hash, code_until, created_at) VALUES (?1, ?2, 'invited', ?3, ?4, ?5)")
      .bind(id, me.id, await sha256Hex(code), t + COACH.inviteMs, t).run();
    return json({ code, until: t + COACH.inviteMs });
  }
  if (p === 'coach/accept' && method === 'POST') {
    const code = codeClean(body.code);
    if (code.length !== 8) return fail('coach.code', 400);
    if ((await dep.ageOf(env, me.id)).cls !== 'adult') return fail('coach.age', 403);
    const l = await env.DB.prepare("SELECT * FROM coach_links WHERE code_hash = ?1 AND status = 'invited'").bind(await sha256Hex(code)).first();
    if (!l || l.code_until < t || l.coach_id === me.id) return fail('coach.code', 404);
    const dup = await env.DB.prepare("SELECT id FROM coach_links WHERE coach_id = ?1 AND athlete_id = ?2 AND status = 'active'").bind(l.coach_id, me.id).first();
    if (dup) return fail('coach.linked', 409);
    const r = await env.DB.prepare("UPDATE coach_links SET athlete_id = ?2, status = 'active', accepted_at = ?3, code_hash = NULL WHERE id = ?1 AND status = 'invited'").bind(l.id, me.id, t).run();
    if (!(r && r.meta && r.meta.changes)) return fail('coach.code', 404);
    return json({ link: l.id });
  }
  if (p === 'coach/links' && method === 'GET') {
    const mine = (await env.DB.prepare("SELECT id, athlete_id, accepted_at FROM coach_links WHERE coach_id = ?1 AND status = 'active'").bind(me.id).all()).results || [];
    const theirs = (await env.DB.prepare("SELECT id, coach_id, accepted_at FROM coach_links WHERE athlete_id = ?1 AND status = 'active'").bind(me.id).all()).results || [];
    const names = await dep.names(env, mine.map(x => x.athlete_id).concat(theirs.map(x => x.coach_id)));
    const coaching = [];
    for (const x of mine) coaching.push({ link: x.id, since: x.accepted_at, who: names[x.athlete_id] || null, perms: await permsOf(env, x.id) });
    const coaches = [];
    for (const x of theirs) coaches.push({ link: x.id, since: x.accepted_at, who: names[x.coach_id] || null, perms: await permsOf(env, x.id) });
    return json({ coach: await isCoach(env, me, dep), coaching, coaches });
  }
  if (p === 'coach/perms' && method === 'POST') {
    const l = await linkOf(env, body.link);
    if (!l || l.athlete_id !== me.id) return nope();
    if (!COACH.cats.includes(body.cat) || typeof body.on !== 'boolean') return fail('coach.cat', 400);
    if (body.on && +body.v !== COACH.consentV) return fail('coach.consent', 400);
    if (body.cat === 'photos' && body.on && (await dep.ageOf(env, l.coach_id)).cls !== 'adult') return fail('coach.age', 403);
    await env.DB.prepare('INSERT INTO coach_perms (link_id, cat, granted, at, v) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(link_id, cat) DO UPDATE SET granted = excluded.granted, at = excluded.at, v = excluded.v')
      .bind(l.id, body.cat, body.on ? 1 : 0, t, COACH.consentV).run();
    return json({ link: l.id, perms: await permsOf(env, l.id) });
  }
  if (p === 'coach/end' && method === 'POST') {
    const l = await linkOf(env, body.link);
    if (!l || (l.athlete_id !== me.id && l.coach_id !== me.id)) return nope();
    /* the categories go off with the link, so nothing opens again if a link were ever read back */
    await env.DB.batch([
      env.DB.prepare("UPDATE coach_links SET status = 'ended', ended_at = ?2, ended_by = ?3 WHERE id = ?1").bind(l.id, t, me.id === l.coach_id ? 'coach' : 'athlete'),
      env.DB.prepare('UPDATE coach_perms SET granted = 0, at = ?2 WHERE link_id = ?1').bind(l.id, t),
    ]);
    return json({ ok: true });
  }
  if (p === 'coach/log' && method === 'GET') {
    const l = await linkOf(env, url.searchParams.get('link'));
    if (!l || l.athlete_id !== me.id) return nope();
    const { results } = await env.DB.prepare('SELECT cat, at FROM coach_access_log WHERE link_id = ?1 AND at > ?2 ORDER BY at DESC LIMIT 200').bind(l.id, t - COACH.logDays * 864e5).all();
    return json({ rows: results || [] });
  }
  if (p === 'coach/feedback' && method === 'GET') {
    const sid = String(url.searchParams.get('sid') || '').slice(0, 80);
    const { results } = await env.DB.prepare(`SELECT f.id, f.verdict, f.body, f.notes, f.at, l.coach_id FROM coach_feedback f JOIN coach_links l ON l.id = f.link_id
      WHERE l.athlete_id = ?1 AND l.status = 'active' AND f.session_id = ?2 ORDER BY f.at DESC`).bind(me.id, sid).all();
    const names = await dep.names(env, (results || []).map(r => r.coach_id));
    return json({ items: (results || []).map(r => ({ id: r.id, verdict: r.verdict, body: r.body, notes: JSON.parse(r.notes || '{}'), at: r.at, who: names[r.coach_id] || null })) });
  }

  /* ---------- the coach's screens ---------- */
  const wk = url && isWeek(url.searchParams.get('wk')) ? url.searchParams.get('wk') : null;
  const today = url && DAY.test(url.searchParams.get('today') || '') ? url.searchParams.get('today') : (wk ? addD(wk, 6) : null);
  const reviewedOf = async linkId => new Set(((await env.DB.prepare('SELECT session_id FROM coach_feedback WHERE link_id = ?1').bind(linkId).all()).results || []).map(r => r.session_id));

  if (p === 'coach/athletes' && method === 'GET') {
    if (!(await isCoach(env, me, dep))) return nope();
    if (!wk) return fail('coach.week', 400);
    const links = (await env.DB.prepare("SELECT id, athlete_id, accepted_at FROM coach_links WHERE coach_id = ?1 AND status = 'active'").bind(me.id).all()).results || [];
    const names = await dep.names(env, links.map(x => x.athlete_id)), out = [];
    for (const l of links) {
      const perms = await permsOf(env, l.id), row = { link: l.id, who: names[l.athlete_id] || null, perms };
      if (perms.train) {
        const st = await dep.readState(env, l.athlete_id);
        if (st) row.week = weekLine(st, wk, today, await reviewedOf(l.id));
        if (perms.food && st) row.food = foodLine(st, wk);
        await logRead(env, l.id, ['train'].concat(perms.food ? ['food'] : []));
      }
      out.push(row);
    }
    return json({ athletes: out });
  }
  let mm;
  if ((mm = p.match(P.athlete)) && method === 'GET') {
    const l = await coachLink(env, me, mm[1], dep);
    if (!l) return nope();
    if (!wk) return fail('coach.week', 400);
    const st = (await dep.readState(env, l.athlete_id)) || {};
    const out = { link: l.id, who: (await dep.names(env, [l.athlete_id]))[l.athlete_id] || null, perms: l.perms }, read = [];
    if (l.perms.train) { out.week = weekLine(st, wk, today, await reviewedOf(l.id)); read.push('train'); }
    if (l.perms.progress) { out.progress = progress(st, wk); read.push('progress'); }
    if (l.perms.food) { out.food = foodLine(st, wk); read.push('food'); }
    if (l.perms.body) { out.body = bodyLine(st, wk); read.push('body'); }
    if (l.perms.recovery) { out.recovery = recoveryLine(st, wk); read.push('recovery'); }
    await logRead(env, l.id, read);
    return json(out);
  }
  if ((mm = p.match(P.workout)) && method === 'GET') {
    const l = await coachLink(env, me, mm[1], dep);
    if (!l || !l.perms.train) return nope();
    const st = (await dep.readState(env, l.athlete_id)) || {};
    const s = sessionsOf(st).find(x => String(x.id) === mm[2] && !fromService(x));
    if (!s) return nope();
    const fb = await env.DB.prepare('SELECT id, verdict, body, notes, at FROM coach_feedback WHERE link_id = ?1 AND session_id = ?2 ORDER BY at DESC LIMIT 1').bind(l.id, mm[2]).first();
    await logRead(env, l.id, ['train']);
    return json(Object.assign(workoutOut(st, s, fb ? JSON.parse(fb.notes || '{}') : null), { feedback: fb ? { id: fb.id, verdict: fb.verdict, body: fb.body, at: fb.at } : null }));
  }
  if (p === 'coach/feedback' && method === 'POST') {
    const l = await coachLink(env, me, body.link, dep);
    if (!l || !l.perms.train) return nope();
    const sid = String(body.sid || '').slice(0, 80);
    const st = (await dep.readState(env, l.athlete_id)) || {};
    const s = sessionsOf(st).find(x => String(x.id) === sid && !fromService(x));
    if (!s) return nope();
    if (!COACH.verdicts.includes(body.verdict)) return fail('coach.verdict', 400);
    const text = String(body.body || '').trim().slice(0, COACH.bodyMax), notes = {};
    const n = list(s.entries).length;
    for (const [k, v] of Object.entries(body.notes && typeof body.notes === 'object' ? body.notes : {})) {
      const i = parseInt(k, 10), x = String(v || '').trim().slice(0, COACH.noteMax);
      if (i >= 0 && i < n && x) notes[i] = x;
    }
    const id = uid();
    await env.DB.prepare('INSERT INTO coach_feedback (id, link_id, session_id, verdict, body, notes, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)')
      .bind(id, l.id, sid, body.verdict, text, JSON.stringify(notes), t).run();
    return json({ id, at: t });
  }
  return nope();
}
