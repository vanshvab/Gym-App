/* OVERHUMAN — where you are now, for the people of your family you pick, while a workout you recorded in the app
   runs (29 Dec: «щоб рідні бачили, де ти», like Strava Beacon and Garmin LiveTrack, but only inside the family).

   NOT SWITCHED ON. LIVE_OPEN stays false until Ivan has said yes to the rules and the privacy wording (Claude Doc
   «Показувати рідним, де ти зараз», 29 Dec). Until then every route answers live.off and nothing is kept.

   What the server holds, and nothing else, one row per person:
     - who sees it: members of the same family, picked one by one (never a link, a friend or a stranger);
     - the sport, when it started, when the phone last spoke, the time and the distance so far;
     - the places of THIS workout only (LIVE_TRAIL), or the last one alone.
   The row is deleted at Finish, when the person stops sharing, when a viewer or the person leaves the family (the
   viewer then reads nothing), and LIVE_HOURS after Start at the latest, even if the phone never speaks again. It is
   never in the account's copy, a backup, the workout history or a log, and never goes to an AI or another service.

   Routes (session required):
     POST /api/live/start {sport, to:[handle…]}      → {live}: sharing, to those of my family I named
     POST /api/live/at {pts:[{t,lat,lon}…], km, s}   → {live}: new places, the time and distance so far
     POST /api/live/stop                              → {live:null}: deleted at once
     GET  /api/live                                   → {mine, them:[…]}: mine, and those who share with me now
   Errors: live.off (404) while LIVE_OPEN is false, live.none (404), live.to (400 — someone not in my family),
   live.bad (400). */

import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { profPrefs, profOpen } from './profile.js';

export const LIVE_OPEN = false;     // Ivan's yes first: rules + wording (29 Dec)
export const LIVE_TRAIL = true;     // the way of this workout too, or only the last place: the open choice on the card
export const LIVE_HOURS = 24;       // the latest a row lives after Start, whatever the phone does
export const LIVE_GAP = 10e3;       // ms: a place closer in time than this to the last one kept adds nothing
export const LIVE_PTS_MAX = 8640;   // a day at one place per 10 s: a bound on the row, not a rule of the sport
const SPORTS = ['run', 'ride', 'walk', 'hike', 'ski', 'swim', 'other'];
const HOUR = 36e5;

export async function liveTables(env) {
  return once(env, 'live', e => e.DB.batch([
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS family_live (user_id TEXT PRIMARY KEY, family_id TEXT NOT NULL, to_ids TEXT NOT NULL,
      sport TEXT NOT NULL, started_at INTEGER NOT NULL, at INTEGER NOT NULL, km REAL NOT NULL DEFAULT 0, s INTEGER NOT NULL DEFAULT 0,
      pts TEXT NOT NULL DEFAULT '[]')`),
    e.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_family_live_f ON family_live(family_id)`),
  ]));
}

const famId = (env, userId) => env.DB.prepare('SELECT family_id FROM family_members WHERE user_id = ?1').bind(userId).first();

/* A place as the phone sends it: rounded to about 1 m, inside the world, at a moment between Start and now. */
function cleanPt(p, start, now) {
  if (!p || typeof p !== 'object') return null;
  const lat = +p.lat, lon = +p.lon, t = Math.round(+p.t);
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || !isFinite(t)) return null;
  if (t < start || t > now + 6e4) return null;
  return [Math.round(lat * 1e5) / 1e5, Math.round(lon * 1e5) / 1e5, t];
}

/* Rows past their time are gone before anything is read or written. */
const sweep = (env, now) => env.DB.prepare('DELETE FROM family_live WHERE started_at < ?1').bind(now - LIVE_HOURS * HOUR).run();

function mineOf(r) {
  return r ? { sport: r.sport, started: r.started_at, at: r.at, km: r.km, s: r.s, to: JSON.parse(r.to_ids).length,
    ends: r.started_at + LIVE_HOURS * HOUR } : null;
}

export async function liveRoute(env, me, p, method, body) {
  if (p !== 'live' && p.indexOf('live/') !== 0) return null;
  if (!LIVE_OPEN && !env.LIVE_TEST) return fail('live.off', 404);
  await liveTables(env);
  const now = Date.now(); body = body || {};
  await sweep(env, now);
  const own = () => env.DB.prepare('SELECT * FROM family_live WHERE user_id = ?1').bind(me.id).first();

  if (p === 'live/start' && method === 'POST') {
    const f = await famId(env, me.id); if (!f) return fail('live.to', 400);
    const sport = SPORTS.indexOf(body.sport) >= 0 ? body.sport : null; if (!sport) return fail('live.bad', 400);
    const handles = Array.isArray(body.to) ? [...new Set(body.to.filter(h => typeof h === 'string'))].slice(0, 5) : [];
    if (!handles.length) return fail('live.to', 400);
    const { results } = await env.DB.prepare(
      `SELECT u.id, u.handle FROM users u JOIN family_members m ON m.user_id = u.id
       WHERE m.family_id = ?1 AND u.id != ?2 AND u.handle IN (SELECT value FROM json_each(?3))`
    ).bind(f.family_id, me.id, JSON.stringify(handles)).all();
    if ((results || []).length !== handles.length) return fail('live.to', 400);
    await env.DB.prepare(
      `INSERT INTO family_live (user_id, family_id, to_ids, sport, started_at, at, km, s, pts) VALUES (?1, ?2, ?3, ?4, ?5, ?5, 0, 0, '[]')
       ON CONFLICT(user_id) DO UPDATE SET family_id = ?2, to_ids = ?3, sport = ?4, started_at = ?5, at = ?5, km = 0, s = 0, pts = '[]'`
    ).bind(me.id, f.family_id, JSON.stringify(results.map(r => r.id)), sport, now).run();
    return json({ live: mineOf(await own()) });
  }

  if (p === 'live/at' && method === 'POST') {
    const r = await own(); if (!r) return fail('live.none', 404);
    const got = (Array.isArray(body.pts) ? body.pts : []).slice(0, 500).map(x => cleanPt(x, r.started_at, now)).filter(Boolean)
      .sort((a, b) => a[2] - b[2]);
    let pts = JSON.parse(r.pts);
    for (const x of got) {
      const l = pts[pts.length - 1];
      if (l && x[2] - l[2] < LIVE_GAP) continue;
      if (!LIVE_TRAIL) pts = [];
      pts.push(x);
    }
    if (pts.length > LIVE_PTS_MAX) pts = pts.slice(pts.length - LIVE_PTS_MAX);
    const km = isFinite(+body.km) && +body.km >= 0 ? Math.min(+body.km, 2000) : r.km;
    const s = isFinite(+body.s) && +body.s >= 0 ? Math.min(Math.round(+body.s), LIVE_HOURS * 3600) : r.s;
    await env.DB.prepare('UPDATE family_live SET pts = ?2, at = ?3, km = ?4, s = ?5 WHERE user_id = ?1')
      .bind(me.id, JSON.stringify(pts), now, Math.round(km * 1000) / 1000, s).run();
    return json({ live: mineOf(await own()) });
  }

  if (p === 'live/stop' && method === 'POST') {
    await env.DB.prepare('DELETE FROM family_live WHERE user_id = ?1').bind(me.id).run();
    return json({ live: null });
  }

  if (p === 'live' && method === 'GET') {
    const f = await famId(env, me.id);
    let them = [];
    if (f) {
      /* both still in the same family, and I am one of those picked */
      const { results } = await env.DB.prepare(
        `SELECT l.*, u.handle, u.name, a.v AS ava FROM family_live l JOIN family_members m ON m.user_id = l.user_id AND m.family_id = ?1
         JOIN users u ON u.id = l.user_id LEFT JOIN avatars a ON a.user_id = l.user_id
         WHERE l.family_id = ?1 AND l.user_id != ?2 AND EXISTS (SELECT 1 FROM json_each(l.to_ids) WHERE value = ?2)`
      ).bind(f.family_id, me.id).all();
      const rows = results || [], pref = await profPrefs(env, rows.map(r => r.user_id));
      them = rows.map(r => ({ handle: r.handle, name: r.name || r.handle, ava: r.ava != null && profOpen(pref[r.user_id], 'photo') ? r.ava : null,
        sport: r.sport, started: r.started_at, at: r.at, km: r.km, s: r.s, pts: JSON.parse(r.pts) }));
    }
    return json({ mine: mineOf(await own()), them });
  }

  return fail('live.bad', 400);
}
