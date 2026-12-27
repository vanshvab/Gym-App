/* OVERHUMAN — friend competitions: what the board and the 1-on-1 Compare read
   (Ivan, 20 Dec: Compare A, Board B «План тижня» / «Ріст сили», the week result).

   Nothing here is new about a person except one thing, and that one only with
   its own consent:
     - the board and Compare read the workouts a friend already shares (the
       feed's copy, `workouts`: each set's weight and reps), through the feed's
       own rules — accepted friends, nobody blocked either way, nothing reported
       by me or held by the moderators;
     - the weekly PLAN (planned working sets and sessions of a week) reaches the
       server only when its owner said yes to «Show friends how much of my weekly
       plan I've done» (consent kind `plan`, worker/consent.js; Ivan, 20 Dec:
       «Лише за згодою.»). Without it POST compete/plan is 403 consent.plan and
       nothing is kept; withdrawing it deletes every row (consent.js). Friends
       read only that week's planned sets and sessions, to show "41 of 50".

   The arithmetic (who leads, by how much, growth, places) is the phone's
   (public/js/domain/compete.js): the server hands over the sets, reduced.

   Routes (session required):
     GET  /api/compete?since=YYYY-MM-DD  → {people:[{handle,name,ava,me,w:[{d,x:[[exId,[[w,r,pr]…],asst]]}],plan:{week:{s,n}}}]}
     GET  /api/compete/vs?handle=h        → {them:{handle,name,ava}, best:[[exId,kg]…]}   (all their shared workouts)
     POST /api/compete/plan {weeks:[{week,sets,sessions}]} → {saved}
   Errors are codes: compete.none (404), consent.plan (403), compete.bad (400). */
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { notBlockedSql, notHiddenSql, safetyTables } from './safety.js';
import { consentGranted, consentTables } from './consent.js';
import { profPrefs, profOpen, profCompare } from './profile.js';

export const COMPETE_BACK_DAYS = 100;          // the furthest back a board asks (12 weeks of the phone's window, with room)
export const PLAN_WEEKS_MAX = 4;               // weeks one POST may carry
const DAY = 864e5;
const ISO = /^\d{4}-\d\d-\d\d$/;
const iso = ms => new Date(ms).toISOString().slice(0, 10);

export async function competeTables(env) {
  return once(env, 'compete', e => e.DB.prepare(`CREATE TABLE IF NOT EXISTS compete_plan (
    user_id TEXT NOT NULL, week TEXT NOT NULL, sets INTEGER NOT NULL, sessions INTEGER NOT NULL, at INTEGER NOT NULL,
    PRIMARY KEY (user_id, week))`).run());
}

/* One shared workout's payload, reduced to what the board reads: per movement
   its working sets (warm-ups out) as [weight, reps, record], and whether it is
   an assisted movement (its weight is help, not load). */
function reduce(payload, noPr) {
  let p; try { p = JSON.parse(payload || '{}'); } catch (e) { return []; }
  return (Array.isArray(p.exercises) ? p.exercises : []).filter(x => x && x.id).map(x => [
    String(x.id).slice(0, 80),
    (Array.isArray(x.rows) ? x.rows : []).filter(r => r && r.k !== 'w' && (+r.r > 0 || +r.w)).map(r => [+r.w || 0, +r.r || 0, r.pr && !noPr ? 1 : 0]),
    x.asst ? 1 : 0,
  ]);
}

export async function competeRoute(env, me, p, method, body, url, dep) {
  if (p !== 'compete' && p !== 'compete/vs' && p !== 'compete/plan') return null;
  await safetyTables(env); await competeTables(env); await consentTables(env);

  if (p === 'compete/plan') {
    if (!(await consentGranted(env, me.id, 'plan'))) return json({ error: 'consent.plan' }, 403);
    const weeks = (Array.isArray((body || {}).weeks) ? body.weeks : []).slice(0, PLAN_WEEKS_MAX);
    const now = Date.now(), lo = iso(now - 21 * DAY), hi = iso(now + 7 * DAY);
    const ok = weeks.filter(w => w && ISO.test(String(w.week)) && w.week >= lo && w.week <= hi &&
      Number.isInteger(w.sets) && w.sets >= 0 && w.sets <= 400 && Number.isInteger(w.sessions) && w.sessions >= 0 && w.sessions <= 14);
    if (ok.length !== weeks.length) return fail('compete.bad');
    /* kept at most COMPETE_BACK_DAYS (privacy.html: "at most 14 weeks back") */
    const old = env.DB.prepare('DELETE FROM compete_plan WHERE user_id = ?1 AND week < ?2').bind(me.id, iso(now - COMPETE_BACK_DAYS * DAY));
    if (ok.length) await env.DB.batch([old].concat(ok.map(w => env.DB.prepare(
      `INSERT INTO compete_plan (user_id, week, sets, sessions, at) VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT(user_id, week) DO UPDATE SET sets = excluded.sets, sessions = excluded.sessions, at = excluded.at`
    ).bind(me.id, w.week, w.sets, w.sessions, now))));
    return json({ saved: ok.length });
  }

  if (p === 'compete/vs') {
    const h = String(url.searchParams.get('handle') || '').trim().replace(/^@/, '').toLowerCase().slice(0, 60);
    const u = h && await env.DB.prepare(
      'SELECT u.id, u.handle, u.name, a.v AS ava FROM users u LEFT JOIN avatars a ON a.user_id = u.id WHERE u.handle = ?1'
    ).bind(h).first();
    /* the feed's rule (canSee): oneself, a friend, an accepted follower; never anyone blocked */
    if (!u || u.id === me.id || !(await dep.canSee(env, me.id, u.id))) return fail('compete.none', 404);
    /* ... while they let themselves be compared (worker/profile.js) */
    const pref = (await profPrefs(env, [u.id]))[u.id];
    if (!profCompare(pref)) return fail('compete.none', 404);
    const friend = await dep.areFriends(env, me.id, u.id);
    const { results } = await env.DB.prepare(
      `SELECT w.payload FROM workouts w WHERE w.user_id = ?1 AND ${notHiddenSql('workout', 'w.id', 'w.user_id', '?2')}`
    ).bind(u.id, me.id).all();
    const best = {};
    for (const r of results || []) for (const [id, rows, asst] of reduce(r.payload)) {
      if (asst) continue;
      for (const [w, reps] of rows) if (reps > 0 && w > 0 && !(best[id] >= w)) best[id] = w;
    }
    return json({ them: { handle: u.handle, name: u.name || u.handle, ava: friend && u.ava != null && profOpen(pref, 'photo') ? u.ava : null }, best: Object.entries(best) });
  }

  /* the board: me and my accepted friends */
  const since0 = iso(Date.now() - COMPETE_BACK_DAYS * DAY), q = String(url.searchParams.get('since') || '');
  const since = ISO.test(q) && q > since0 ? q : since0;
  const { results: ppl } = await env.DB.prepare(
    `SELECT u.id, u.handle, u.name, a.v AS ava FROM users u LEFT JOIN avatars a ON a.user_id = u.id
      WHERE u.id = ?1 OR (u.id IN (SELECT friend_id FROM friends WHERE user_id = ?1 AND status = 'accepted') AND ${notBlockedSql('u.id', '?1')})`
  ).bind(me.id).all();
  const { results: wks } = await env.DB.prepare(
    `SELECT w.user_id, w.date, w.payload FROM workouts w
      WHERE (w.user_id = ?1 OR (w.user_id IN (SELECT friend_id FROM friends WHERE user_id = ?1 AND status = 'accepted') AND ${notBlockedSql('w.user_id', '?1')}))
        AND w.date >= ?2 AND ${notHiddenSql('workout', 'w.id', 'w.user_id', '?1')}
      ORDER BY w.date`
  ).bind(me.id, since).all();
  /* plans only of people whose consent stands (a withdrawal also deleted them; this is the second lock) */
  const { results: plans } = await env.DB.prepare(
    `SELECT cp.user_id, cp.week, cp.sets, cp.sessions FROM compete_plan cp
      JOIN consents c ON c.user_id = cp.user_id AND c.kind = 'plan' AND c.granted = 1
      WHERE cp.week >= ?2 AND (cp.user_id = ?1 OR (cp.user_id IN (SELECT friend_id FROM friends WHERE user_id = ?1 AND status = 'accepted') AND ${notBlockedSql('cp.user_id', '?1')}))`
  ).bind(me.id, since).all();
  const by = {}, pref = await profPrefs(env, (ppl || []).map(u => u.id)), mine = id => id === me.id;
  for (const u of ppl || []) if (mine(u.id) || profCompare(pref[u.id])) by[u.id] = { handle: u.handle, name: u.name || u.handle, ava: u.ava != null && (mine(u.id) || profOpen(pref[u.id], 'photo')) ? u.ava : null, me: u.id === me.id, w: [], plan: {} };
  for (const r of wks || []) if (by[r.user_id]) by[r.user_id].w.push({ d: r.date, x: reduce(r.payload, !mine(r.user_id) && !profOpen(pref[r.user_id], 'wpr')) });
  for (const r of plans || []) if (by[r.user_id]) by[r.user_id].plan[r.week] = { s: r.sets, n: r.sessions };
  return json({ people: Object.values(by) });
}
