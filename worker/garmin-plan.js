/* OVERHUMAN — planned workouts on their way to Garmin Connect: the queue (worker/garmin.js garminWorkouts)

   Everything here is ours and works without Garmin's specification: what waits, what has arrived, what changed or went,
   when to try again and when to stop. Two rows of one workout never exist (primary key: account + key), a workout that
   has not changed is not sent twice, and a change made while the old one is on its way goes out after it.

   What only the Garmin Developer Portal documents — the Training API's addresses, the body of a workout and of its date —
   goes into GW_API below and nowhere else. Until it is written GW_API is empty, gwPlanOn is false and nothing is stored. */
import { sha256Hex } from './lib/crypto.js';

/* ---------- THE ONE PLACE FOR GARMIN'S OWN REQUEST ----------
   Written from the portal's Training API specification, tested on its examples, before GARMIN_TRAINING_ON becomes "1".
     put(token, w, had)  w: {name, sport, date, steps} with FIT steps as public/js/domain/garmin-workout.js makes them;
                         had: {workout, schedule}, what Garmin called it the last time, or null for a new one.
                         → {workout, schedule}: Garmin's numbers for the workout and for its date.
     del(token, had)     takes the workout and its date off.
   A refusal is thrown as gwRefused(status, retryAfterSeconds). */
export const GW_API = { put: null, del: null };
export function gwRefused(status, after) { const e = new Error('garmin training ' + status); e.status = status; e.after = after; return e; }

export const gwPlanOn = env => String(env.GARMIN_TRAINING_ON || '') === '1' && !!GW_API.put && !!GW_API.del;
export const GW_PLAN_DDL = [
  'CREATE TABLE IF NOT EXISTS garmin_workouts (user_id TEXT NOT NULL, key TEXT NOT NULL, date TEXT, sport TEXT, body TEXT NOT NULL, sig TEXT NOT NULL, want TEXT NOT NULL, state TEXT NOT NULL, workout_id TEXT, schedule_id TEXT, tries INTEGER NOT NULL DEFAULT 0, next_at INTEGER NOT NULL DEFAULT 0, busy_until INTEGER NOT NULL DEFAULT 0, error TEXT, updated_at INTEGER NOT NULL, PRIMARY KEY (user_id, key))',
  'CREATE INDEX IF NOT EXISTS idx_garmin_workouts_todo ON garmin_workouts(state, next_at)',
];

const MIN = 60 * 1000, DAY = 24 * 60 * MIN;
const BUSY = 2 * MIN;             // longer than one call may take: a worker that died frees its row
const TRIES = 8;                  // 5, 10, 20 … 360 minutes apart: about a day, then the person is told
const BATCH = 20;
const KEEP = 30 * DAY;            // a day long past says nothing here; on Garmin's calendar it stays
const wait = (n, after) => Math.max((+after > 0 ? +after : 0) * 1000, Math.min(5 * MIN * Math.pow(2, n), 6 * 60 * MIN));
const later = s => !s || s === 408 || s === 429 || s >= 500;       // no answer, busy, broken: worth another try

/* What the phone sent becomes the rows. `whole`: the list is the whole calendar from that day on, so what is not in it
   is taken off. `again`: the person asked to try what was refused. */
export async function gwPlanTake(env, userId, ws, o) {
  o = o || {};
  const t = Date.now(), sql = [], p = s => env.DB.prepare(s);
  for (const w of ws) {
    const body = JSON.stringify({ name: w.name, sport: w.sport || '', date: w.date || null, steps: w.steps }), sig = await sha256Hex(body);
    /* the same workout again changes nothing; another one goes to the queue and keeps Garmin's numbers, to be replaced there */
    sql.push(p(`INSERT INTO garmin_workouts (user_id, key, date, sport, body, sig, want, state, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'set', 'todo', ?7)
      ON CONFLICT (user_id, key) DO UPDATE SET date = excluded.date, sport = excluded.sport, body = excluded.body, sig = excluded.sig, want = 'set', state = 'todo', tries = 0, next_at = 0, error = NULL, updated_at = excluded.updated_at
      WHERE garmin_workouts.sig <> excluded.sig OR garmin_workouts.want <> 'set'`).bind(userId, w.key, w.date || null, w.sport || '', body, sig, t));
  }
  if (o.whole) {
    const keep = JSON.stringify(ws.map(w => w.key));
    sql.push(p(`UPDATE garmin_workouts SET want = 'gone', state = 'todo', tries = 0, next_at = 0, error = NULL, updated_at = ?3
      WHERE user_id = ?1 AND key LIKE 'cal:%' AND date >= ?2 AND want = 'set' AND key NOT IN (SELECT value FROM json_each(?4))`).bind(userId, o.whole, t, keep));
  }
  if (o.again) sql.push(p("UPDATE garmin_workouts SET state = 'todo', tries = 0, next_at = 0, error = NULL WHERE user_id = ?1 AND state = 'bad'").bind(userId));
  if (sql.length) await env.DB.batch(sql);
}

/* Send what waits. access(userId, fresh) → a token, or null when Garmin is no longer connected; fresh: the last one was
   refused. Each row is taken by one worker at a time: the claim and its check are one statement. */
export async function gwPlanRun(env, userId, access) {
  const { results } = await env.DB.prepare(`SELECT * FROM garmin_workouts WHERE (?2 IS NULL OR user_id = ?2) AND state = 'todo' AND next_at <= ?1 AND busy_until <= ?1 ORDER BY date IS NULL, date, key LIMIT ${BATCH}`)
    .bind(Date.now(), userId || null).all();
  const stop = {};                                                     // an account Garmin has just asked to wait
  for (const r of results || []) {
    if (stop[r.user_id]) continue;
    const got = await env.DB.prepare("UPDATE garmin_workouts SET busy_until = ?3 WHERE user_id = ?1 AND key = ?2 AND state = 'todo' AND busy_until <= ?4")
      .bind(r.user_id, r.key, Date.now() + BUSY, Date.now()).run();
    if (!got.meta || !got.meta.changes) continue;
    const s = await one(env, r, access);
    if (s === 429 || s === 401 || s === 403) stop[r.user_id] = 1;
  }
}
async function one(env, r, access) {
  /* the row as it was when it was claimed: a change made since stays "todo" and goes next */
  const now = Date.now(), p = s => env.DB.prepare(s);
  const forget = () => p('DELETE FROM garmin_workouts WHERE user_id = ?1 AND key = ?2 AND sig = ?3 AND want = ?4').bind(r.user_id, r.key, r.sig, r.want);
  const had = r.workout_id ? { workout: r.workout_id, schedule: r.schedule_id } : null;
  const freed = () => p('UPDATE garmin_workouts SET busy_until = 0 WHERE user_id = ?1 AND key = ?2').bind(r.user_id, r.key);
  const call = async fresh => {
    const token = await access(r.user_id, fresh);
    if (!token) throw gwRefused(401);
    if (r.want === 'gone') return had ? GW_API.del(token, had) : null;
    const w = JSON.parse(r.body);
    try { return await GW_API.put(token, w, had); }
    catch (e) { if (e && e.status === 404 && had) return GW_API.put(token, w, null); throw e; }      // deleted in Garmin Connect by hand
  };
  try {
    let g;
    try { g = await call(false); } catch (e) { if (e && e.status === 401) g = await call(true); else throw e; }
    if (r.want === 'gone') await env.DB.batch([forget(),
      p('UPDATE garmin_workouts SET workout_id = NULL, schedule_id = NULL WHERE user_id = ?1 AND key = ?2').bind(r.user_id, r.key), freed()]);
    else await env.DB.batch([
      /* Garmin's numbers are kept whatever happened to the plan meanwhile: without them it could not be changed or removed */
      p('UPDATE garmin_workouts SET workout_id = ?3, schedule_id = ?4 WHERE user_id = ?1 AND key = ?2').bind(r.user_id, r.key, g && g.workout != null ? String(g.workout) : null, g && g.schedule != null ? String(g.schedule) : null),
      p(`UPDATE garmin_workouts SET state = 'ok', tries = 0, next_at = 0, error = NULL, updated_at = ?5 WHERE user_id = ?1 AND key = ?2 AND sig = ?3 AND want = ?4`).bind(r.user_id, r.key, r.sig, r.want, now), freed()]);
    return 200;
  } catch (e) {
    const s = e && e.status || 0;
    if (r.want === 'gone' && s === 404) { await env.DB.batch([forget(), freed()]); return 200; }
    const more = later(s) && r.tries + 1 < TRIES;
    await env.DB.batch([p(`UPDATE garmin_workouts SET state = ?5, tries = tries + 1, next_at = ?6, error = ?7, updated_at = ?8 WHERE user_id = ?1 AND key = ?2 AND sig = ?3 AND want = ?4`)
      .bind(r.user_id, r.key, r.sig, r.want, more ? 'todo' : 'bad', more ? now + wait(r.tries, e && e.after) : 0, s === 401 ? 'connect' : s === 403 ? 'permission' : later(s) ? 'later' : 'refused', now), freed()]);
    console.log('garmin workout', r.want, s || (e && e.message));
    return s;
  }
}

/* What the phone shows: never Garmin's numbers, never the steps back. */
export async function gwPlanRows(env, userId) {
  const { results } = await env.DB.prepare("SELECT key, date, state, error FROM garmin_workouts WHERE user_id = ?1 AND want = 'set' ORDER BY date, key LIMIT 200").bind(userId).all();
  return results || [];
}
export async function gwPlanClean(env) {
  const day = new Date(Date.now() - KEEP).toISOString().slice(0, 10);
  await env.DB.prepare("DELETE FROM garmin_workouts WHERE (date < ?1) OR (date IS NULL AND state <> 'todo' AND updated_at < ?2)").bind(day, Date.now() - KEEP).run();
}
