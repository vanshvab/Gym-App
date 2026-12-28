/* OVERHUMAN — Claude connector: what Claude may change, and how a change reaches the app (docs/CLAUDE-CONNECTOR.md)

   Ivan, 27 Dec: the connector reads and changes, but only what the person can do in the app, nothing more. So the
   server writes no training, food or weight itself: the account's copy is the phones' to write (data/sync.js). A tool
   checks what Claude sent and leaves it here as a change that waits; the app of that person takes it, puts it in with
   the same functions its own buttons call (public/js/data/claude-changes.js), and says it is done. The body of a change
   is wiped the moment it is answered.

   A change is taken only from a connection the person gave "Allow changes" to, off by default. Turning that off, or
   disconnecting, throws away what still waits.

   Advice: the rules that make the app's advice run on the phone (domain/coach.js), so the phone leaves the notes it
   shows here, one row an account, for as long as a connection that may read them stands. */
import { json } from './lib/http.js';
import { randomHex } from './lib/crypto.js';
import { DAY } from './own-data.js';
import CATALOG from '../public/js/domain/catalog.js';
import SHARE from '../public/js/domain/program-share.js';

const now = () => Date.now();
const WAIT_MAX = 30, WAIT_TTL = 30 * 86400000, KEEP = 7 * 86400000, CHANGE_MAX = 60000, ADVICE_MAX = 30, ADVICE_AGE = 6 * 3600000;
export const MCP_WRITE_TABLES = [
  'CREATE TABLE IF NOT EXISTS mcp_changes (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, grant_id TEXT NOT NULL, kind TEXT NOT NULL, body TEXT, status TEXT NOT NULL, created_at INTEGER NOT NULL, done_at INTEGER)',
  'CREATE INDEX IF NOT EXISTS idx_mcp_changes_user ON mcp_changes(user_id, status)',
  'CREATE TABLE IF NOT EXISTS mcp_advice (user_id TEXT PRIMARY KEY, body TEXT NOT NULL, at INTEGER NOT NULL)',
];

/* ---------- checking what Claude sent: a wrong value is refused and said, never trimmed to fit ---------- */
const no = m => { throw new Error(m); };
const num = (v, lo, hi, what, opt) => {
  if (v == null && opt) return null;
  if (typeof v !== 'number' || !isFinite(v) || v < lo || v > hi) no(what + ' must be a number from ' + lo + ' to ' + hi);
  return v;
};
const int = (v, lo, hi, what, opt) => { const n = num(v, lo, hi, what, opt); if (n != null && !Number.isInteger(n)) no(what + ' must be a whole number'); return n; };
const text = (v, max, what, opt) => {
  const s = typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim() : '';
  if (!s) { if (opt && (v == null || v === '')) return ''; no(what + ' is required'); }
  if (s.length > max) no(what + ' is longer than ' + max + ' characters');
  return s;
};
export const realDay = s => typeof s === 'string' && DAY.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
/* The person's own calendar may be a day ahead of the server's clock, never more. */
const day = v => {
  if (!realDay(v)) no('date must be a real day as YYYY-MM-DD');
  if (v > new Date(now() + 14 * 3600000).toISOString().slice(0, 10)) no('date is in the future');
  if (v < '2000-01-01') no('date is too long ago');
  return v;
};
const clock = v => {
  if (v == null) return null;
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(v)); if (!m) no('time must be HH:MM, 24-hour');
  return +m[1] * 60 + +m[2];
};
const items = (v, max, what) => { if (!Array.isArray(v) || !v.length || v.length > max) no(what + ' must hold 1 to ' + max + ' items'); return v; };
const own = st => (Array.isArray(st.customEx) ? st.customEx : []).filter(e => e && e.id && !(st.gone && st.gone['ex:' + e.id]));
const exId = (st, v) => {
  const id = String(v || '');
  if (!CATALOG.CAT.some(e => e.id === id) && !own(st).some(e => e.id === id)) no('Unknown exercise_id "' + id.slice(0, 60) + '". Use find_exercises and pass the id it returns.');
  return id;
};
/* The names of what was sent, so a misspelled field is an answer and not a silent loss. */
const only = (o, keys, what) => {
  if (!o || typeof o !== 'object' || Array.isArray(o)) no(what + ' must be an object');
  const x = Object.keys(o).find(k => keys.indexOf(k) < 0); if (x) no('Unknown field "' + x.slice(0, 40) + '" in ' + what);
};

const D = { type: 'string', description: 'YYYY-MM-DD, in the person\'s own calendar' };
const EX = { type: 'string', description: 'id from find_exercises' };
export const WRITE_TOOLS = [
  { name: 'create_program', kind: 'program', title: 'Create a training program',
    description: 'Adds a new training program to the person\'s list. It is added switched off: the current program stays on until the person starts the new one in the app. Show the program in the chat and get the person\'s go-ahead before calling. Exercise ids come from find_exercises.',
    schema: { type: 'object', additionalProperties: false, required: ['name', 'days'], properties: {
      name: { type: 'string', maxLength: 60 }, weeks: { type: 'integer', minimum: 1, maximum: 12, description: 'Length of the block; default 4' },
      start_rir: { type: 'integer', minimum: 0, maximum: 4, description: 'Reps in reserve in week 1' }, end_rir: { type: 'integer', minimum: 0, maximum: 4, description: 'Reps in reserve in the last week' },
      days: { type: 'array', minItems: 1, maxItems: 7, items: { type: 'object', additionalProperties: false, required: ['name', 'exercises'], properties: {
        name: { type: 'string', maxLength: 60 },
        exercises: { type: 'array', minItems: 1, maxItems: 20, items: { type: 'object', additionalProperties: false, required: ['exercise_id', 'sets', 'rep_low', 'rep_high'], properties: {
          exercise_id: EX, sets: { type: 'integer', minimum: 1, maximum: 10 }, rep_low: { type: 'integer', minimum: 1, maximum: 100 }, rep_high: { type: 'integer', minimum: 1, maximum: 100 },
          rest_seconds: { type: 'integer', minimum: 15, maximum: 1800 }, note: { type: 'string', maxLength: 200 } } } } } } } } },
    check(st, a) {
      const s = int(a.start_rir, 0, 4, 'start_rir', 1), e = int(a.end_rir, 0, 4, 'end_rir', 1);
      if (s != null && e != null && e > s) no('end_rir must not be above start_rir');
      const raw = { name: text(a.name, 60, 'name'), weeks: int(a.weeks, 1, 12, 'weeks', 1) || 4, startRIR: s, endRIR: e, orig: 'own',
        days: items(a.days, 7, 'days').map(d => { only(d, ['name', 'exercises'], 'a day'); return { name: text(d.name, 60, 'day name'),
          slots: items(d.exercises, 20, 'exercises').map(x => {
            only(x, ['exercise_id', 'sets', 'rep_low', 'rep_high', 'rest_seconds', 'note'], 'an exercise');
            const lo = int(x.rep_low, 1, 100, 'rep_low'), hi = int(x.rep_high, 1, 100, 'rep_high'); if (hi < lo) no('rep_high must not be below rep_low');
            return { x: exId(st, x.exercise_id), sets: int(x.sets, 1, 10, 'sets'), lo, hi, rest: int(x.rest_seconds, 15, 1800, 'rest_seconds', 1), note: text(x.note, 200, 'note', 1) };
          }) }; }) };
      const pack = SHARE.shareClean({ v: 1, programs: [raw] }); if (!pack) no('The program is empty');
      return { p: pack.programs[0] };
    } },
  { name: 'log_food', kind: 'food', title: 'Log food',
    description: 'Adds one food or dish to the food diary for a day. kcal, protein_g, carbs_g and fat_g are for the whole amount eaten, not per 100 g. Leave a macro out when it is not known; do not send zero for unknown. If the numbers are your estimate, tell the person.',
    schema: { type: 'object', additionalProperties: false, required: ['date', 'name', 'grams', 'kcal'], properties: { date: D, time: { type: 'string', description: 'HH:MM, 24-hour, when it was eaten' },
      name: { type: 'string', maxLength: 120 }, grams: { type: 'number', minimum: 1, maximum: 5000 }, kcal: { type: 'number', minimum: 0, maximum: 20000 },
      protein_g: { type: 'number', minimum: 0 }, carbs_g: { type: 'number', minimum: 0 }, fat_g: { type: 'number', minimum: 0 } } },
    check(st, a) {
      const g = num(a.grams, 1, 5000, 'grams'), per = v => v == null ? null : Math.round(v / g * 100 * 100) / 100;
      const o = { kcal: num(a.kcal, 0, 20000, 'kcal'), p: num(a.protein_g, 0, g, 'protein_g', 1), c: num(a.carbs_g, 0, g, 'carbs_g', 1), f: num(a.fat_g, 0, g, 'fat_g', 1) };
      if (o.p + o.c + o.f > g * 1.02) no('protein, carbs and fat together weigh more than the food');
      if (o.kcal / g > 9.1) no('kcal is more than pure fat of that weight would have; check grams and kcal');
      return { date: day(a.date), t: clock(a.time), name: text(a.name, 120, 'name'), g, per: { kcal: per(o.kcal), p: per(o.p), c: per(o.c), f: per(o.f) } };
    } },
  { name: 'log_water', kind: 'water', title: 'Log water',
    description: 'Adds one drink of water, in millilitres, to a day. Works only when the person has the water tracker on in the app.',
    schema: { type: 'object', additionalProperties: false, required: ['date', 'ml'], properties: { date: D, ml: { type: 'integer', minimum: 1, maximum: 5000 } } },
    check(st, a) {
      if (!(st.water && st.water.on === true)) no('The water tracker is off. The person can turn it on in the app, on the Food tab.');
      return { date: day(a.date), ml: int(a.ml, 1, 5000, 'ml') };
    } },
  { name: 'log_weight', kind: 'weight', title: 'Log bodyweight',
    description: 'Records bodyweight in kilograms for a day. The app keeps one weight a day: a weight already recorded for that day is replaced.',
    schema: { type: 'object', additionalProperties: false, required: ['date', 'kg'], properties: { date: D, kg: { type: 'number', minimum: 25, maximum: 350 } } },
    check: (st, a) => ({ date: day(a.date), kg: Math.round(num(a.kg, 25, 350, 'kg') * 10) / 10 }) },
  { name: 'log_workout', kind: 'workout', title: 'Log a finished strength workout',
    description: 'Adds a strength workout that has already been done, with its sets. For dumbbells and kettlebells kg is the weight of one. Only log sets the person told you about; never fill in missing numbers. Exercise ids come from find_exercises.',
    schema: { type: 'object', additionalProperties: false, required: ['date', 'name', 'exercises'], properties: { date: D, time: { type: 'string', description: 'HH:MM, 24-hour, when it started' }, name: { type: 'string', maxLength: 60 }, duration_min: { type: 'integer', minimum: 1, maximum: 600 },
      exercises: { type: 'array', minItems: 1, maxItems: 40, items: { type: 'object', additionalProperties: false, required: ['exercise_id', 'sets'], properties: { exercise_id: EX,
        sets: { type: 'array', minItems: 1, maxItems: 30, items: { type: 'object', additionalProperties: false, required: ['reps'], properties: {
          kg: { type: 'number', minimum: 0, maximum: 1000, description: '0 or left out: bodyweight only' }, reps: { type: 'integer', minimum: 1, maximum: 500 }, rir: { type: 'integer', minimum: 0, maximum: 5 }, warmup: { type: 'boolean' } } } } } } } } },
    check: (st, a) => ({ date: day(a.date), t: clock(a.time), name: text(a.name, 60, 'name'), min: int(a.duration_min, 1, 600, 'duration_min', 1) || 0,
      ex: items(a.exercises, 40, 'exercises').map(x => { only(x, ['exercise_id', 'sets'], 'an exercise'); return { x: exId(st, x.exercise_id),
        sets: items(x.sets, 30, 'sets').map(s => { only(s, ['kg', 'reps', 'rir', 'warmup'], 'a set'); return { w: num(s.kg, 0, 1000, 'kg', 1) || 0, reps: int(s.reps, 1, 500, 'reps'), rir: int(s.rir, 0, 5, 'rir', 1), warm: s.warmup === true }; }) }; }) }) },
];

export const CHANGES_TOOL = { name: 'get_changes', title: 'Changes made through this connection',
  description: 'The changes sent in the last days and whether the app has put each in: waiting (the app has not been opened yet), done, refused, or undone (put in, then taken back or deleted in the app, as the synced data shows).',
  schema: { type: 'object', properties: {}, additionalProperties: false } };
const WORD = { wait: 'waiting', done: 'done', no: 'refused' };
/* A change put in becomes a record with the change's id (public/js/data/claude-changes.js claudeId, claudeBatch). The
   app takes it back with its own Undo or delete, which leaves a tombstone in the synced state (dropRec), or, for a
   weight, marks its import undone. The server is never told, so "done" stayed "done" after the glass of water was
   gone (27 Dec). Read off the snapshot, never written: only the tombstone counts, because a record not synced yet is
   simply absent. */
const GONE_KEY = { food: 'food', water: 'water', workout: 'sess', program: 'meso' };
function undoneIn(st, c) {
  const gone = st && st.gone && typeof st.gone === 'object' ? st.gone : {};
  if (c.kind === 'weight') { const b = 'icl' + c.id; return !!gone['imp:' + b] || (Array.isArray(st.imports) ? st.imports : []).some(x => x && x.id === b && x.undone); }
  const k = GONE_KEY[c.kind], id = 'cl' + c.id; if (!k || !gone[k + ':' + id]) return false;
  /* A program deleted and brought back is on the list again (programsOut). */
  return !(k === 'meso' && (Array.isArray(st.mesos) ? st.mesos : []).some(m => m && m.id === id && +m.back > +gone[k + ':' + id]));
}
export async function changesOf(env, grantId, st) {
  const { results } = await env.DB.prepare('SELECT id, kind, status, created_at FROM mcp_changes WHERE grant_id = ?1 ORDER BY created_at DESC LIMIT 50').bind(grantId).all();
  return { changes: (results || []).map(c => ({ change_id: c.id, what: c.kind, status: c.status === 'done' && st && undoneIn(st, c) ? 'undone' : WORD[c.status] || c.status, sent_at: new Date(c.created_at).toISOString() })) };
}

/* One write tool called: checked against the account's copy and left waiting. */
export async function makeChange(env, who, tool, st, a) {
  only(a, Object.keys(tool.schema.properties), 'the arguments');
  const body = JSON.stringify(tool.check(st, a));
  if (body.length > CHANGE_MAX) no('Too long; send less at once');
  const id = randomHex(12), t = now();
  /* The room and the row in one statement: two calls at once cannot both take the last place. */
  const r = await env.DB.prepare(`INSERT INTO mcp_changes (id, user_id, grant_id, kind, body, status, created_at)
    SELECT ?1, ?2, ?3, ?4, ?5, 'wait', ?6 WHERE (SELECT COUNT(*) FROM mcp_changes WHERE user_id = ?2 AND status = 'wait') < ?7
      AND EXISTS (SELECT 1 FROM mcp_grants WHERE id = ?3 AND can_write = 1 AND revoked_at IS NULL)`)
    .bind(id, who.user_id, who.grant_id, tool.kind, body, t, WAIT_MAX).run();
  if (!r.meta || !r.meta.changes) no('Too many changes are waiting. The person needs to open the OVERHUMAN app so it can put them in.');
  return { change_id: id, status: 'waiting', note: 'Accepted. The OVERHUMAN app puts it in within about 20 seconds when it is open, or the next time it is opened. The person can undo it in the app: Settings, Integrations, Claude.' };
}
export const dropWaiting = (env, grantId) => env.DB.prepare("DELETE FROM mcp_changes WHERE grant_id = ?1 AND status = 'wait'").bind(grantId);

/* ---------- the app's side ---------- */
/* For the app's regular question what is new (GET /api/pulse): how many changes wait, and whether the advice here is
   missing or older than six hours while a connection may read it. */
export async function claudeWaits(env, userId) {
  const r = await env.DB.prepare(`SELECT (SELECT COUNT(*) FROM mcp_changes WHERE user_id = ?1 AND status = 'wait') AS n,
    EXISTS (SELECT 1 FROM mcp_grants WHERE user_id = ?1 AND terms >= 2 AND revoked_at IS NULL)
      AND NOT EXISTS (SELECT 1 FROM mcp_advice WHERE user_id = ?1 AND at > ?2) AS a`).bind(userId, now() - ADVICE_AGE).first();
  return { changes: r ? r.n : 0, advice: !!(r && r.a) };
}
export async function mcpChanges(env, me) {
  const { results } = await env.DB.prepare(`SELECT c.id, c.kind, c.body, c.created_at FROM mcp_changes c JOIN mcp_grants g ON g.id = c.grant_id
    WHERE c.user_id = ?1 AND c.status = 'wait' AND g.can_write = 1 AND g.revoked_at IS NULL ORDER BY c.created_at LIMIT ?2`).bind(me.id, WAIT_MAX).all();
  return json({ changes: (results || []).map(c => ({ id: c.id, kind: c.kind, at: c.created_at, body: JSON.parse(c.body) })) });
}
/* {done:[id], no:[id]} — what the app put in and what it could not. The body goes with the answer. */
export async function mcpChangesDone(env, me, body) {
  const ids = v => (Array.isArray(v) ? v : []).filter(x => typeof x === 'string' && /^[0-9a-f]{24}$/.test(x)).slice(0, WAIT_MAX);
  const q = [['done', ids(body.done)], ['no', ids(body.no)]].flatMap(([s, l]) => l.map(id =>
    env.DB.prepare("UPDATE mcp_changes SET status = ?1, done_at = ?2, body = NULL WHERE id = ?3 AND user_id = ?4 AND status = 'wait'").bind(s, now(), id, me.id)));
  if (q.length) await env.DB.batch(q);
  return json({ ok: true });
}
/* The notes the phone shows, words only. Kept only while a connection that may read them stands. */
export async function mcpAdvicePut(env, me, body) {
  const s = (v, n) => typeof v === 'string' ? v.replace(/<[^>]*>/g, '').slice(0, n) : '';
  /* The rows of a note's sheet (domain/coach.js items): a name with its figure against a landmark, or with a ready
     line. Without them "Slow growth · 2 muscles" named no muscle (27 Dec). */
  const fig = v => typeof v === 'number' && isFinite(v) ? Math.round(v * 10) / 10 : undefined;
  const rows = (n, unit) => (Array.isArray(n.i) ? n.i : []).slice(0, 30).map(i => i && s(i.l, 80) ? { name: s(i.l, 80), value: fig(i.v), of: fig(i.of), landmark: fig(i.of) != null ? s(unit, 10) || undefined : undefined, text: s(i.t, 120) || undefined } : null).filter(Boolean);
  const notes = (Array.isArray(body.notes) ? body.notes : []).slice(0, ADVICE_MAX).map(n => n && typeof n === 'object' ? Object.assign({ kind: { ok: 'ok', warn: 'warning', bad: 'important' }[n.k] || 'info', title: s(n.t, 200), about: s(n.s, 400) || undefined, advice: s(n.p, 1200) || undefined },
    rows(n, n.u).length ? { items: rows(n, n.u) } : {}) : { title: '' }).filter(n => n.title);
  const r = await env.DB.prepare(`INSERT INTO mcp_advice (user_id, body, at) SELECT ?1, ?2, ?3
      WHERE EXISTS (SELECT 1 FROM mcp_grants WHERE user_id = ?1 AND terms >= 2 AND revoked_at IS NULL)
    ON CONFLICT(user_id) DO UPDATE SET body = excluded.body, at = excluded.at`).bind(me.id, JSON.stringify(notes), now()).run();
  return json({ ok: !!(r.meta && r.meta.changes) });
}
export async function adviceOf(env, userId) {
  const r = await env.DB.prepare('SELECT body, at FROM mcp_advice WHERE user_id = ?1').bind(userId).first();
  if (!r) return { note: 'The app has not sent its advice yet. It does so the next time the person opens it.', advice: [] };
  return { as_of: new Date(r.at).toISOString(), advice: JSON.parse(r.body) };
}

export const writeForget = (env, userId) => [
  env.DB.prepare('DELETE FROM mcp_changes WHERE user_id = ?1').bind(userId),
  env.DB.prepare('DELETE FROM mcp_advice WHERE user_id = ?1').bind(userId),
];
export const writeSweep = env => [
  env.DB.prepare("DELETE FROM mcp_changes WHERE (status = 'wait' AND created_at < ?1) OR (status != 'wait' AND done_at < ?2)").bind(now() - WAIT_TTL, now() - KEEP),
  env.DB.prepare('DELETE FROM mcp_advice WHERE user_id NOT IN (SELECT user_id FROM mcp_grants WHERE revoked_at IS NULL AND terms >= 2)'),
];

/* ---------- reads that came with this version ---------- */
/* Which week a block is in, as the app counts it (public/js/domain/meso.js mesoWeek, weekDone, dayDone, totalWeeks):
   by workouts, not by the calendar. A week is over when it was ended by hand (closed), a later week has a workout, or
   each of its days has one. A block's last week is its deload. test/worker-mcp.test.js holds this equal to the app's
   own functions on the same state. */
export function blockOf(st, m) {
  const gone = st.gone || {}, mine = (Array.isArray(st.sessions) ? st.sessions : []).filter(s => s && s.mesoId === m.id && !gone['sess:' + s.id]);
  const days = Array.isArray(m.days) ? m.days : [], total = m.plain ? +m.weeks || 1 : (+m.weeks || 0) + 1;
  const last = mine.reduce((a, s) => s.week > a ? s.week : a, 0);
  const dayDone = (w, i) => mine.some(s => s.week === w && s.dayIdx === i);
  const weekDone = w => !!(m.closed && m.closed[w]) || w < last || days.every((d, i) => dayDone(w, i));
  let week = total; for (let w = 1; w <= total; w++) if (!weekDone(w)) { week = w; break; }
  return { block: { week, of: total, deload_week: m.plain ? null : total, plain: !!m.plain, finished: !m.plain && weekDone(total),
    workouts_done: mine.length, days_done_this_week: days.filter((d, i) => dayDone(week, i)).length, days_a_week: days.length } };
}
/* A rest is stored on a slot only when the person picked it for that movement; null follows Settings, read live
   (domain/session.js restFor), 150 s when Settings holds none (core/store.js). */
const restOf = (st, s) => s.rest > 0 ? { rest_seconds: s.rest, rest_from: 'exercise' } : { rest_seconds: +(st.settings || {}).rest > 0 ? +st.settings.rest : 150, rest_from: 'settings' };
export function programsOut(st) {
  const gone = st.gone || {}, cust = {}; own(st).forEach(e => { cust[e.id] = e.name || e.en || e.uk || e.id; });
  const nm = id => cust[id] || (CATALOG.CAT.find(e => e.id === id) || {}).name || String(id || '');
  return { programs: (Array.isArray(st.mesos) ? st.mesos : []).filter(m => m && m.name && (!gone['meso:' + m.id] || +m.back > +gone['meso:' + m.id])).slice(0, 60).map(m => ({
    name: m.name, on: m.active === true, archived: !!m.archived, start: m.start || null, ...blockOf(st, m), weeks: m.plain ? null : m.weeks || null, start_rir: m.startRIR == null ? null : m.startRIR, end_rir: m.endRIR == null ? null : m.endRIR,
    days: (m.days || []).filter(Boolean).map(d => ({ name: d.name || null, exercises: (d.slots || []).filter(Boolean).map(s => Object.assign({ exercise: nm(s.exId), id: s.exId, sets_by_week: Array.isArray(s.ws) ? s.ws : null, rep_low: s.repLow || null, rep_high: s.repHigh || null },
      restOf(st, s), s.ss ? { superset: s.ss } : {}, s.note ? { note: s.note } : {})) })) })) };
}
export function waterOut(st, r, inR) {
  const w = st.water && typeof st.water === 'object' ? st.water : {}, gone = st.gone || {}, days = {};
  const add = (d, ml) => { if (inR(d, r) && +ml > 0) days[d] = (days[d] || 0) + +ml; };
  Object.keys(w.log && typeof w.log === 'object' ? w.log : {}).forEach(d => add(d, w.log[d]));
  (Array.isArray(w.ent) ? w.ent : []).forEach(e => { if (e && !gone['water:' + e.id]) add(e.date, e.ml); });
  return { tracker_on: w.on === true, goal_ml: +w.goal > 0 ? +w.goal : null, note: 'goal_ml is only the goal the person set by hand. Days with nothing logged are absent.',
    days: Object.keys(days).sort().reverse().map(d => ({ date: d, ml: Math.min(10000, days[d]) })) };
}
export function findExercises(st, a) {
  const words = String(a.query || '').toLowerCase().split(/[\s-]+/).filter(Boolean), mus = String(a.muscle || '').toLowerCase(), eq = String(a.equipment || '').toLowerCase();
  if (!words.length && !mus && !eq) no('Give query, muscle or equipment');
  const all = own(st).map(e => Object.assign({ mine: true }, e)).concat(CATALOG.CAT);
  const hit = all.filter(e => { const n = [e.name, e.en, e.uk].filter(Boolean).join(' ').toLowerCase().replace(/-/g, ' ');
    return words.every(w => n.includes(w)) && (!mus || (e.pri || []).includes(mus)) && (!eq || e.eq === eq); });
  const muscles = [...new Set(CATALOG.CAT.flatMap(e => e.pri || []))].sort(), equipment = [...new Set(CATALOG.CAT.map(e => e.eq).filter(Boolean))].sort();
  return Object.assign({ found: hit.length, exercises: hit.slice(0, Math.max(1, Math.min(60, +a.limit || 25))).map(e => Object.assign({ id: e.id, name: e.name || e.en || e.uk, muscles: e.pri || [], also: e.sec || [], equipment: e.eq || null }, e.mine ? { own: true } : {})) },
    hit.length ? {} : { muscles, equipment });
}
