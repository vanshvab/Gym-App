/* OVERHUMAN — planned workouts on their way to Garmin Connect: the queue (worker/garmin.js garminWorkouts)

   Everything here is ours and works without Garmin's specification: what waits, what has arrived, what changed or went,
   when to try again and when to stop. Two rows of one workout never exist (primary key: account + key), a workout that
   has not changed is not sent twice, and a change made while the old one is on its way goes out after it.

   What only the Garmin Developer Portal documents — the Training API's addresses, the body of a workout and of its date —
   goes into GW_API below and nowhere else. Until it is written GW_API is empty, gwPlanOn is false and nothing is stored. */
import { sha256Hex } from './lib/crypto.js';
import { once } from './lib/db.js';

/* ---------- THE ONE PLACE FOR GARMIN'S OWN REQUEST ----------
   Written from the portal's Training API specification, tested on its examples, before GARMIN_TRAINING_ON becomes "1".
     put(token, w, had, note)  w: {name, sport, date, steps} with FIT steps as public/js/domain/garmin-workout.js makes them;
                         had: {workout, schedule}, what Garmin called it the last time, or null for a new one.
                         → {workout, schedule}: Garmin's numbers for the workout and for its date. Two calls to Garmin make
                         one put: await note({workout}) after the first, so that the number is kept whatever the second says.
     del(token, had)     takes the workout and its date off.
     find(token, w, key) → {workout, schedule} of ours that is there already, or null. Asked when an earlier put ended with
                         no answer. Without a sure way to tell, it throws gwRefused(409): the person is asked, not guessed for.
   A refusal is thrown as gwRefused(status, retryAfterSeconds). All three are needed before anything is sent. */
export const GW_API = { put: null, del: null, find: null };
export function gwRefused(status, after) { const e = new Error('garmin training ' + status); e.status = status; e.after = after; return e; }

export const gwPlanOn = env => String(env.GARMIN_TRAINING_ON || '') === '1' && !!GW_API.put && !!GW_API.del && !!GW_API.find;
const GW_PLAN_DDL = [
  'CREATE TABLE IF NOT EXISTS garmin_workouts (user_id TEXT NOT NULL, key TEXT NOT NULL, date TEXT, sport TEXT, body TEXT NOT NULL, sig TEXT NOT NULL, want TEXT NOT NULL, state TEXT NOT NULL, workout_id TEXT, schedule_id TEXT, tries INTEGER NOT NULL DEFAULT 0, next_at INTEGER NOT NULL DEFAULT 0, busy_until INTEGER NOT NULL DEFAULT 0, hold_until INTEGER NOT NULL DEFAULT 0, asked INTEGER NOT NULL DEFAULT 0, error TEXT, updated_at INTEGER NOT NULL, PRIMARY KEY (user_id, key))',
  'CREATE INDEX IF NOT EXISTS idx_garmin_workouts_todo ON garmin_workouts(state, next_at)',
];

/* A table of its own, made only where the queue is used: whatever happens to it, connecting, disconnecting and deleting an
   account go on without it. On the live database schema.sql makes it as well (worker/schema.js). */
const tables = env => once(env, 'garmin-plan', e => e.DB.batch(GW_PLAN_DDL.map(s => e.DB.prepare(s))));
/* Disconnected or deleted: nothing of the plan stays here. A table that is not there holds nothing. */
export async function gwPlanForget(env, userId) {
  try { await env.DB.prepare('DELETE FROM garmin_workouts WHERE user_id = ?1').bind(userId).run(); }
  catch (e) { if (!/no such table/i.test(String(e && e.message))) throw e; }
}

const MIN = 60 * 1000, DAY = 24 * 60 * MIN;
const BUSY = 5 * MIN;             // longer than all the calls for one row may take: a worker that died frees its row
const TRIES = 8;                  // 5, 10, 20 … 360 minutes apart: about a day, then the person is told
const BATCH = 20, EACH = 5;       // rows of one run, and how many of them one account may have in the cron's
const CALL = 45 * 1000;           // one answer of Garmin's; all that a row may need end before BUSY does
export const GW_MOST = 300;       // planned workouts of one account
const KEEP = 30 * DAY;            // a day long past says nothing here; on Garmin's calendar it stays
const wait = (n, after) => Math.max((+after > 0 ? +after : 0) * 1000, Math.min(5 * MIN * Math.pow(2, n), 6 * 60 * MIN));
const later = s => !s || s === 408 || s === 429 || s >= 500;       // no answer, busy, broken: worth another try

/* What the phone sent becomes the rows. `whole`: the list is the whole calendar from that day on, so what is not in it
   is taken off. `again`: the person asked to try what was refused. A row is written only while the account is connected,
   in the same statement. → false when the account would hold more than GW_MOST. */
export async function gwPlanTake(env, userId, ws, o) {
  o = o || {};
  await tables(env);
  const t = Date.now(), sql = [], p = s => env.DB.prepare(s), keys = JSON.stringify(ws.map(w => w.key));
  const more = await p('SELECT COUNT(*) AS n FROM garmin_workouts WHERE user_id = ?1 AND key NOT IN (SELECT value FROM json_each(?2))').bind(userId, keys).first();
  if (ws.length && more.n + ws.length > GW_MOST) return false;
  for (const w of ws) {
    const body = JSON.stringify({ name: w.name, sport: w.sport || '', date: w.date || null, steps: w.steps }), sig = await sha256Hex(body);
    /* the same workout again changes nothing; another one goes to the queue and keeps Garmin's numbers, to be replaced there */
    sql.push(p(`INSERT INTO garmin_workouts (user_id, key, date, sport, body, sig, want, state, updated_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, 'set', 'todo', ?7
      WHERE EXISTS (SELECT 1 FROM garmin_connections WHERE user_id = ?1 AND status = 'active')
      ON CONFLICT (user_id, key) DO UPDATE SET date = excluded.date, sport = excluded.sport, body = excluded.body, sig = excluded.sig, want = 'set', state = 'todo', tries = 0, next_at = 0, error = NULL, updated_at = excluded.updated_at
      WHERE garmin_workouts.sig <> excluded.sig OR garmin_workouts.want <> 'set'`).bind(userId, w.key, w.date || null, w.sport || '', body, sig, t));
  }
  /* a removal Garmin refused is tried again with the next list */
  if (o.whole) sql.push(p(`UPDATE garmin_workouts SET want = 'gone', state = 'todo', tries = 0, next_at = 0, error = NULL, updated_at = ?3
      WHERE user_id = ?1 AND key LIKE 'cal:%' AND date >= ?2 AND (want = 'set' OR state = 'bad') AND key NOT IN (SELECT value FROM json_each(?4))`).bind(userId, o.whole, t, keys));
  if (o.again) sql.push(p("UPDATE garmin_workouts SET state = 'todo', tries = 0, next_at = 0, error = NULL WHERE user_id = ?1 AND state = 'bad'").bind(userId));
  if (sql.length) await env.DB.batch(sql);
  return true;
}

/* Send what waits. access(userId, fresh) → a token, or null when Garmin is no longer connected; fresh: the last one was
   refused. Accounts take turns: the first row of each, then the second. What Garmin asked to wait holds the whole account,
   whatever is changed meanwhile. A row is claimed and read in one statement, by one worker at a time. */
export async function gwPlanRun(env, userId, access) {
  await tables(env);
  const { results } = await env.DB.prepare(`SELECT user_id, key FROM (SELECT user_id, key, updated_at, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY date IS NULL, date, key) AS n FROM garmin_workouts AS w
      WHERE (?2 IS NULL OR user_id = ?2) AND state = 'todo' AND next_at <= ?1 AND busy_until <= ?1 AND NOT EXISTS (SELECT 1 FROM garmin_workouts AS h WHERE h.user_id = w.user_id AND h.hold_until > ?1))
    WHERE n <= ?3 ORDER BY n, updated_at LIMIT ${BATCH}`).bind(Date.now(), userId || null, userId ? BATCH : EACH).all();
  const stop = {};                                                     // an account whose last answer was not about the workout
  for (const k of results || []) {
    if (stop[k.user_id]) continue;
    const r = await env.DB.prepare(`UPDATE garmin_workouts SET busy_until = ?3 WHERE user_id = ?1 AND key = ?2 AND state = 'todo' AND next_at <= ?4 AND busy_until <= ?4
      AND NOT EXISTS (SELECT 1 FROM garmin_workouts AS h WHERE h.user_id = ?1 AND h.hold_until > ?4) RETURNING *`).bind(k.user_id, k.key, Date.now() + BUSY, Date.now()).first();
    if (!r) continue;
    const s = await one(env, r, access);
    if (!s || later(s) || s === 401 || s === 403) stop[r.user_id] = 1;
  }
}
/* Garmin's answer, or none in time. */
function inTime(go) {
  let id; const end = new Promise((_, no) => { id = setTimeout(() => no(gwRefused(0)), CALL); });
  return Promise.race([Promise.resolve().then(go), end]).finally(() => clearTimeout(id));
}
/* What Garmin has done is written down, tried three times. → the results, or null */
async function keep(env, list) {
  for (let n = 0; n < 3; n++) {
    try { return await env.DB.batch(list()); }
    catch (e) { console.log('garmin workout kept', e && e.message); await new Promise(go => setTimeout(go, 100 * (n + 1))); }
  }
  return null;
}
async function one(env, r, access) {
  /* the row as it was when it was claimed: a change made since stays "todo" and goes next */
  const now = Date.now(), p = s => env.DB.prepare(s), w = JSON.parse(r.body);
  const forget = () => p('DELETE FROM garmin_workouts WHERE user_id = ?1 AND key = ?2 AND sig = ?3 AND want = ?4').bind(r.user_id, r.key, r.sig, r.want);
  const freed = () => p('UPDATE garmin_workouts SET busy_until = 0 WHERE user_id = ?1 AND key = ?2').bind(r.user_id, r.key);
  const number = g => p('UPDATE garmin_workouts SET workout_id = ?3, schedule_id = ?4, asked = 0 WHERE user_id = ?1 AND key = ?2')
    .bind(r.user_id, r.key, g && g.workout != null ? String(g.workout) : null, g && g.schedule != null ? String(g.schedule) : null);
  let had = r.workout_id ? { workout: r.workout_id, schedule: r.schedule_id } : null, asked = !!r.asked, token = null;
  const call = async fresh => {
    try { token = await access(r.user_id, fresh); } catch (e) { throw gwRefused(e && (e.status === 400 || e.status === 401) ? 401 : 0); }
    if (!token) throw gwRefused(401);
    if (!had && asked) { had = await inTime(() => GW_API.find(token, w, r.key)); if (had) await keep(env, () => [number(had)]); asked = false; }
    if (r.want === 'gone') return had ? inTime(() => GW_API.del(token, had)) : null;
    const put = async () => {
      if (!had) { await p('UPDATE garmin_workouts SET asked = 1 WHERE user_id = ?1 AND key = ?2').bind(r.user_id, r.key).run(); asked = true; }
      try { return await inTime(() => GW_API.put(token, w, had, async g => { had = { workout: g.workout, schedule: g.schedule }; await keep(env, () => [number(g)]); asked = false; })); }
      catch (e) { if (e && e.status && (e.status === 429 || !later(e.status))) asked = false; throw e; }      // a clear no: nothing was made
    };
    try { return await put(); }
    catch (e) { if (e && e.status === 404 && had) { had = null; return put(); } throw e; }      // deleted in Garmin Connect by hand
  };
  let g;
  try {
    try { g = await call(false); } catch (e) { if (e && e.status === 401) g = await call(true); else throw e; }
  } catch (e) {
    const s = e && e.status || 0;
    if (r.want === 'gone' && s === 404) { await keep(env, () => [forget(), number(null), freed()]); return 200; }
    const more = later(s) && r.tries + 1 < TRIES, again = now + wait(r.tries, e && e.after);
    await keep(env, () => [p(`UPDATE garmin_workouts SET state = ?5, tries = tries + 1, next_at = ?6, error = ?7, updated_at = ?8 WHERE user_id = ?1 AND key = ?2 AND sig = ?3 AND want = ?4`)
      .bind(r.user_id, r.key, r.sig, r.want, more ? 'todo' : 'bad', more ? again : 0, s === 401 ? 'connect' : s === 403 ? 'permission' : later(s) ? 'later' : 'refused', now),
      p('UPDATE garmin_workouts SET asked = ?3 WHERE user_id = ?1 AND key = ?2').bind(r.user_id, r.key, asked ? 1 : 0),
      ...(s === 429 || e && e.after > 0 ? [p('UPDATE garmin_workouts SET hold_until = ?2 WHERE user_id = ?1').bind(r.user_id, again)] : []), freed()]);
    console.log('garmin workout', r.want, s || (e && e.message));
    return s;
  }
  if (r.want === 'gone') return await keep(env, () => [forget(), number(null), freed()]) ? 200 : 0;
  /* Garmin's numbers are kept whatever happened to the plan meanwhile: without them it could not be changed or removed */
  const kept = await keep(env, () => [number(g),
    p(`UPDATE garmin_workouts SET state = 'ok', tries = 0, next_at = 0, error = NULL, updated_at = ?5 WHERE user_id = ?1 AND key = ?2 AND sig = ?3 AND want = ?4`).bind(r.user_id, r.key, r.sig, r.want, now), freed()]);
  if (!kept) return 0;                                                 // the row stays claimed and asked for: the next run looks first
  /* disconnected or deleted while it was on its way: it is taken back */
  if (!kept[0].meta.changes && g) await inTime(() => GW_API.del(token, g)).catch(e => console.log('garmin workout back', e && e.message));
  return 200;
}

/* What the phone shows: never Garmin's numbers, never the steps back. */
export async function gwPlanRows(env, userId) {
  await tables(env);
  const { results } = await env.DB.prepare("SELECT key, date, state, error FROM garmin_workouts WHERE user_id = ?1 AND want = 'set' ORDER BY date, key LIMIT 200").bind(userId).all();
  return results || [];
}
export async function gwPlanClean(env) {
  await tables(env);
  const day = new Date(Date.now() - KEEP).toISOString().slice(0, 10);
  await env.DB.prepare("DELETE FROM garmin_workouts WHERE (date < ?1) OR (date IS NULL AND workout_id IS NULL AND asked = 0 AND state <> 'todo' AND updated_at < ?2)").bind(day, Date.now() - KEEP).run();
}
