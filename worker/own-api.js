/* OVERHUMAN — "My API": a person's own key to their own records (docs/own-api.md).

   Ivan, 20 Dec: «наш ключ, який ми робимо чи будемо робити, він теж іде в Pro»; 25 Dec: «унікальний апі ключ теж
   відкривається з про». The person makes a key in the app; their own spreadsheet or program reads THEIR records with
   it. Not a key for an AI and not for another service's data.

   READ ONLY, and only the account the key belongs to. One public route, GET /api/v1/<what>; no other method reaches
   this file, no address takes an account, a name or an id of anyone.

   THE KEY   'ohk_' and 256 random bits in hex. It is shown once, in the answer that makes it; the database keeps its
             SHA-256 (api_keys.hash), a name, whether sleep and heart rate go with it, the day it was made and the last
             day it was used. At most MAX_KEYS an account. Revoking deletes the row, erasing the account does too
             (worker/account.js). It is read from the Authorization header alone: a key in the address is not a key here,
             since addresses end up in logs. It is never logged. It is not a session: no other route takes it.
   EVERY REQUEST, in this order: the key (401, the same words whether it is missing, wrong or revoked) → the limits, per
             key and per account (429, Retry-After) → Pro, item `api` of worker/billing.js (403; the key stays and works
             again when Pro is back) → the consent to keep a copy (403) → the age (403) → what was asked.
   NOT GIVEN, whatever is asked: anything that came through a connected service (own-data.js {services:false}), friends,
             photos, messages, the cycle, wellbeing, injuries, supplements and medicines, body fat, routes and location,
             AI texts, notes, name, e-mail, age. Sleep, heart rate, HRV and steps only on a key made with `health`.
   No CORS header: a page in a browser is not what this is for, and a key inside a page is a key given away.

   Routes with a session: GET own-api, POST own-api {name, health}, POST own-api/drop {id}.
   Refusals: api.key, api.limit, api.pro, api.sync, api.age, api.health, api.path, api.date, api.page to a program, each
   with a sentence in `message`; api.name, api.max, api.pro, api.sync, api.age, api.many, api.none to the app. */
import { randomHex, sha256Hex, sameHex, uid } from './lib/crypto.js';
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { str } from './input.js';
import { proRefuses } from './billing.js';
import { openState, DAY, sessionsOf, sessionOut, foodDays, weighIns, tapeRows, dailyRows, activityRows, activityOut } from './own-data.js';

const MAX_KEYS = 3, NAME_MAX = 40;
const HOUR = 3600 * 1000;
export const OWN_API = { keyHour: 120, accountHour: 240, newDay: 20, page: 50, pageMax: 200 };
const KEY = /^Bearer\s+(ohk_[0-9a-f]{64})$/i;

export async function ownApiTables(env) {
  /* The same statements as schema.sql, for a database made before them. */
  return once(env, 'ownapi', e => e.DB.batch([
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS api_keys (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, hash TEXT NOT NULL UNIQUE,
      health INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, used_day TEXT)`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_api_keys_user ON api_keys(user_id)'),
  ]));
}

/* One more hit on each of `marks` [[mark, most]], or none at all: 0 when there was room, else the seconds until there is.
   Counted and written in one statement, so requests arriving together cannot all see the last free place. The rows of
   rate_hits hold a hash of the mark (a random id that goes with the key or the account) and leave on their own. */
async function hit(env, dep, marks, win) {
  await dep.ready(env);
  const t = Date.now(), ks = await Promise.all(marks.map(m => sha256Hex(m[0])));
  await env.DB.prepare('DELETE FROM rate_hits WHERE k IN (SELECT value FROM json_each(?1)) AND at <= ?2').bind(JSON.stringify(ks), t - win).run();
  const room = ks.map((k, i) => `(SELECT COUNT(*) FROM rate_hits WHERE k = ?${i + 4}) < ${marks[i][1]}`).join(' AND ');
  const r = await env.DB.prepare(`INSERT INTO rate_hits (k, at, until) SELECT value, ?1, ?2 FROM json_each(?3) WHERE ${room}`).bind(t, t + win, JSON.stringify(ks), ...ks).run();
  if (r.meta && r.meta.changes) return 0;
  const { results } = await env.DB.prepare('SELECT k, COUNT(*) AS n, MIN(at) AS at FROM rate_hits WHERE k IN (SELECT value FROM json_each(?1)) GROUP BY k').bind(JSON.stringify(ks)).all();
  const full = (results || []).filter(x => x.n >= marks[ks.indexOf(x.k)][1]);
  return Math.max(1, ...full.map(x => Math.ceil((x.at + win - t) / 1000)));
}

/* ---------- the app's side ---------- */
export async function ownApiList(env, me, dep) {
  await ownApiTables(env);
  const { results } = await env.DB.prepare('SELECT id, name, health, created_at, used_day FROM api_keys WHERE user_id = ?1 ORDER BY created_at DESC, id').bind(me.id).all();
  return json({ url: dep.origin(env) + '/api/v1/', max: MAX_KEYS, keys: (results || []).map(k => ({ id: k.id, name: k.name, health: !!k.health, since: k.created_at, used: k.used_day || null })) });
}
export async function ownApiMake(env, me, body, dep) {
  const name = str(body.name, NAME_MAX).replace(/\s+/g, ' ').trim();
  if (!name) return fail('api.name');
  if (await proRefuses(env, me.id, 'api')) return fail('api.pro', 402);
  if (!(await dep.consent(env, me.id))) return fail('api.sync', 403);
  if (await dep.under(env, me.id)) return fail('api.age', 403);
  await ownApiTables(env);
  const wait = await hit(env, dep, [['ownapi-new:' + me.id, OWN_API.newDay]], 24 * HOUR);
  if (wait) return json({ error: 'api.many' }, 429, { 'retry-after': String(wait) });
  const key = 'ohk_' + randomHex(32), id = uid();
  const r = await env.DB.prepare(`INSERT INTO api_keys (id, user_id, name, hash, health, created_at)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE (SELECT COUNT(*) FROM api_keys WHERE user_id = ?2) < ?7`)
    .bind(id, me.id, name, await sha256Hex(key), body.health === true ? 1 : 0, Date.now(), MAX_KEYS).run();
  if (!r.meta || !r.meta.changes) return fail('api.max', 409);
  return json({ id, key }, 201);
}
export async function ownApiDrop(env, me, body) {
  await ownApiTables(env);
  const r = await env.DB.prepare('DELETE FROM api_keys WHERE id = ?1 AND user_id = ?2').bind(str(body.id, 40), me.id).run();
  return r.meta && r.meta.changes ? json({ ok: true }) : fail('api.none', 404);
}

/* ---------- a program with a key ---------- */
const SAY = {
  key: [401, 'A valid key is needed in the Authorization header: "Bearer ohk_…".'],
  pro: [403, 'This key is part of OVERHUMAN Pro, and the account has no Pro now. The key is kept and works again when Pro is back. Exporting your data from the app stays free.'],
  sync: [403, 'The account keeps no copy of your records, because syncing is off in the app. Turn it on there to read them here.'],
  age: [403, 'This account cannot be read with a key.'],
  health: [403, 'This key was made without sleep and heart rate. Make a new key in the app and tick them.'],
  path: [404, 'There is nothing at this address. /api/v1/me lists what there is.'],
  date: [400, 'from and to are dates like 2026-12-01, and from is not after to.'],
  page: [400, `limit is 1 to ${OWN_API.pageMax}, offset is 0 or more.`],
};
const no = (k, head) => json({ error: 'api.' + k, message: SAY[k][1] }, SAY[k][0], head);
const wait429 = s => json({ error: 'api.limit', message: `Too many requests: ${OWN_API.keyHour} an hour for a key, ${OWN_API.accountHour} for an account. Try again in ${s} seconds.`, retry_after: s }, 429, { 'retry-after': String(s) });
const NO_KEY = () => no('key', { 'www-authenticate': 'Bearer' });

const day = x => !DAY.test(x) || Number.isNaN(Date.parse(x + 'T00:00:00Z')) || new Date(x + 'T00:00:00Z').toISOString().slice(0, 10) !== x ? null : x;
const ALL = { services: false };
/* What a program may ask for. Each gives the whole list, newest first; paging is one place, below. */
const LISTS = {
  workouts: (st, r) => sessionsOf(st, r).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0).map(s => Object.assign({ id: String(s.id || '') }, sessionOut(st, s, { more: true }))),
  activities: (st, r, health) => activityRows(st, r, ALL).map(x => { const o = Object.assign({ id: String(x.id || '') }, activityOut(x)); if (!health) delete o.avg_hr; return o; }),
  weight: (st, r) => weighIns(st, r),
  measurements: (st, r) => tapeRows(st, r).map(m => Object.assign(m, { unit: 'cm' })),
  meals: (st, r) => foodDays(st, r, { entries: true, more: true }),
  daily: (st, r) => dailyRows(st, r, ALL).map(dailyOut).filter(x => Object.keys(x).length > 1),
};
const HEALTH = ['daily'];
/* Named one by one, so a field a device adds tomorrow is not given out by itself. */
function dailyOut(d) {
  const o = { date: d.date }, put = (k, v) => { if (+v > 0) o[k] = +v; };
  if (d.sleep) { put('sleep_min', d.sleep.total); if (d.sleep.typed_by_hand) o.sleep_typed_by_hand = true; }
  put('resting_hr', d.rhr); put('hrv_ms', d.hrv); put('steps', d.steps); put('active_kcal', d.akcal);
  return o;
}
const NOT_GIVEN = 'Records that came through a connected service such as Garmin, body fat, notes, photos, the cycle, supplements and medicines, routes, friends and messages are not here.';

/* dep: { ready(env): rate_hits exists, network(env, req): room for one more wrong key from this address,
          readState(env, id) → {enc, data, updated_at}, consent(env, id), under(env, id, profile), origin(env) } */
export async function ownApiRead({ req, env, url, what, dep }) {
  const m = (req.headers.get('authorization') || '').trim().match(KEY);
  if (!m) return NO_KEY();
  await ownApiTables(env);
  const h = await sha256Hex(m[1].toLowerCase()), row = await env.DB.prepare('SELECT id, user_id, name, hash, health, created_at, used_day FROM api_keys WHERE hash = ?1').bind(h).first();
  if (!row || !sameHex(row.hash, h)) return await dep.network(env, req) ? NO_KEY() : wait429(900);
  const over = await hit(env, dep, [['ownapi:' + row.id, OWN_API.keyHour], ['ownapi-acc:' + row.user_id, OWN_API.accountHour]], HOUR);
  if (over) return wait429(over);
  if (await proRefuses(env, row.user_id, 'api')) return no('pro');
  if (!(await dep.consent(env, row.user_id))) return no('sync');
  const snap = await dep.readState(env, row.user_id), st = await openState(snap) || {};
  if (await dep.under(env, row.user_id, st.profile)) return no('age');
  const today = new Date().toISOString().slice(0, 10);
  if (row.used_day !== today) await env.DB.prepare('UPDATE api_keys SET used_day = ?1 WHERE id = ?2').bind(today, row.id).run();

  const health = !!row.health, q = k => url.searchParams.get(k);
  if (what === 'me') {
    const lists = Object.keys(LISTS).filter(k => health || !HEALTH.includes(k));
    return json({ app: 'OVERHUMAN', version: 1, key: { name: row.name, sleep_and_heart_rate: health }, synced_at: snap.updated_at ? new Date(snap.updated_at).toISOString() : null,
      units: { weight: 'kg', distance: 'km', time: 'min', tape: 'cm' }, lists: Object.fromEntries(lists.map(k => { const a = LISTS[k](st, {}, health); return [k, { url: dep.origin(env) + '/api/v1/' + k, count: a.length, first: a.length ? a[a.length - 1].date : null, last: a.length ? a[0].date : null }]; })),
      ask: 'from and to (dates), limit and offset', not_included: NOT_GIVEN });
  }
  if (!Object.prototype.hasOwnProperty.call(LISTS, what)) return no('path');
  if (HEALTH.includes(what) && !health) return no('health');
  const from = q('from') ? day(q('from')) : '', to = q('to') ? day(q('to')) : '';
  if (from === null || to === null || (from && to && from > to)) return no('date');
  const num = (k, d) => q(k) == null || q(k) === '' ? d : /^\d{1,7}$/.test(q(k)) ? +q(k) : NaN, limit = num('limit', OWN_API.page), offset = num('offset', 0);
  if (!(limit >= 1 && limit <= OWN_API.pageMax) || !(offset >= 0)) return no('page');
  const all = LISTS[what](st, { from, to }, health), items = all.slice(offset, offset + limit);
  return json({ from: from || null, to: to || null, total: all.length, limit, offset, next_offset: offset + items.length < all.length ? offset + items.length : null, items });
}
