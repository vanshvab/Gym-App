/* OVERHUMAN — the owner's admin panel, server side (docs/team/specs/admin-panel.md).

   Ivan, 14 Dec: «мені в профілі треба окрема адмін панель де я бачу все та
   всіх». Approved 21 Dec with recommendations A1–A8: «Так, окей, і подивись,
   що вона ніде не суперечить ніякому законодавству. Щоб не отримати штрафів.»

   Who: one person, the owner, decided here and nowhere else (roleOf). The
   secret OWNER_USER_ID holds his users.id — or several, separated by commas,
   for his main account and a backup (Ivan, 21 Dec); blanks around each are
   ignored (ownerIds). It lives only in Cloudflare
   (`npx wrangler secret put OWNER_USER_ID`, both deploys). Unset, empty or
   only commas, nobody is the owner and every admin route answers the 404 of a
   path that does not exist — the panel is inert until the secret is set.

   The gate is the router's auth level 'owner' (worker/router.js): it runs
   right after the path matches, before the method, the rate limit and the
   body, and anyone who is not the owner — signed out, an ordinary account, an
   account with the owner's old email, the owner on a session older than
   ADMIN.freshMs (A8) — gets refuse('not_found'), byte for byte the answer to
   an unknown path. A wrong method on an admin path is that 404 too.

   What it shows: aggregates, and one person's account card on a tap. Their
   training, food and body data (Art. 9) opens only on a second, POSTed tap
   with a reason from HEALTH_REASONS and a note saying where the request came
   from (A3, and the legal review of 21 Dec, scratchpad admin-legal/review.md):
     request  the person asked for help — allowed only when their sync consent
              is at least ADMIN.syncConsentV (the wording that says the owner
              can open it on request; until that wording ships, nobody is) and
              they are known to be 18 or over;
     legal    a legal obligation or claim (a police order, an Art. 15 request).
   Data from Garmin is never part of it. No route here reads a photo, an avatar
   or a message (A4): a route that does not exist cannot leak, and the Art. 15
   export withholds them by name. No route here calls an AI provider (A5).
   Nothing here writes anything but the log (A6, read-only; giving someone Pro is
   worker/give.js, behind this gate and in this log); the log itself is
   append-only: a repeat raises n, the 12-month sweep deletes, erasure removes
   the person and the note, nothing else touches a row.

   Every answer that carries data writes its row to admin_access FIRST
   (adminLog); if that write fails the answer is 500 with no data. A person's
   own rows reach them through GET me/admin-access, which the data export
   carries (A2). Rows are kept ADMIN.logDays (retention.js) and lose the
   person when the account is erased (account.js ERASE).

   The numbers a lawyer may want changed are in ADMIN, one place. */

import { json, fail } from './lib/http.js';
import { sha256Hex, uid } from './lib/crypto.js';
import { garminConfig } from './garmin.js';
import { guardLimits } from './ai-guard.js';
import { ageYears, ageCounts, AGE } from './age.js';
import { ERASE } from './account.js';
import { isReviewId } from './review.js';

const MIN = 60e3, HOUR = 3600e3, DAY = 864e5, WEEK = 7 * DAY;

export const ADMIN = {
  freshMs: 12 * HOUR,       // A8: a session older than this opens nothing (one working day)
  foldMs: 15 * MIN,         // the same read again within this raises n instead of adding a row
  logDays: 365,             // the access log is kept 12 months (spec 3.2; same as the coach log)
  k: 5,                     // a group smaller than this is never shown by name (location.md LOC_K)
  page: 50,                 // rows per page of a list
  noteMax: 200,             // the optional note on a health read
  weeks: 12,                // sign-ups by week, this many weeks back
  journal: 30,              // sync journal entries shown on a health read
  dailyDays: 400,           // admin_daily lines kept (a year and a month of trend)
  trendDays: 8,             // daily totals drawn on the Active tile: a week and today
  sessions: 10,             // newest sessions listed on a health read
  /* The sync-consent version whose wording tells the person the owner can open
     their copy when they ask (legal review §2). No wording in use says so
     ('1', '2' and '3' speak of other things, data/consent.js), so the number
     stands far past them all and 'request' opens nobody's data. The wording
     that does say it comes in its own change, after Ivan's yes, and sets this
     to its own version; raising CONSENT_V.sync for any other reason must not
     reach it (test/worker-admin-gate.test.js). */
  syncConsentV: 1000,
};
export const HEALTH_REASONS = ['request', 'legal'];

/* ---------- who ---------- */

/* The owners' ids from the secret OWNER_USER_ID: one id, or several separated
   by commas ("a, b" — blanks around each ignored). Empty items are dropped, so
   unset, '', ' ' and ',,' are all an empty list: nobody. */
export function ownerIds(env) {
  return String((env && env.OWNER_USER_ID) || '').split(',').map(s => s.trim()).filter(Boolean);
}

/* 'owner' or 'user'. Fails closed: no secret, no owner. The match is the whole
   id, exactly — never a prefix or a part of one. */
export function roleOf(env, me) {
  const id = me && typeof me.id === 'string' ? me.id : '';
  return id && !isReviewId(id) && ownerIds(env).includes(id) ? 'owner' : 'user';
}

/* When the session behind this request was created, or 0. */
async function sessionStart(env, req, me) {
  const m = String(req.headers.get('authorization') || '').match(/^Bearer\s+(.+)$/i);
  if (!m || !me) return 0;
  const r = await env.DB.prepare('SELECT created_at FROM sessions WHERE token_hash = ?1 AND user_id = ?2')
    .bind(await sha256Hex(m[1]), me.id).first();
  return (r && r.created_at) || 0;
}

/* The router's gate for auth 'owner': true only for the owner on a fresh session. */
export async function adminGate(env, req, me) {
  if (roleOf(env, me) !== 'owner') return false;
  return Date.now() - (await sessionStart(env, req, me)) <= ADMIN.freshMs;
}

/* What /api/me adds for the owner, and only for the owner: the flag that draws
   Profile › Admin and until when this session opens it. Absent for everyone
   else, so an ordinary account's answer keeps its shape. */
export async function adminMe(env, req, me) {
  if (roleOf(env, me) !== 'owner') return null;
  const s = await sessionStart(env, req, me);
  return { owner: true, owner_until: s ? s + ADMIN.freshMs : 0 };
}

/* ---------- the log ---------- */

/* One row per read, written before the answer. A repeat of the same route,
   person, scope and reason within ADMIN.foldMs raises n instead. Throws when
   the database refuses: the caller answers 500 and returns nothing. */
export async function adminLog(env, me, o) {
  const t = Date.now();
  const target = o.target || null, reason = o.reason || null;
  const note = o.note ? String(o.note).slice(0, ADMIN.noteMax) : null;
  const up = await env.DB.prepare(
    `UPDATE admin_access SET n = n + 1 WHERE id = (SELECT id FROM admin_access
       WHERE actor_id = ?1 AND route = ?2 AND target_id IS ?3 AND scope = ?4 AND reason IS ?5 AND note IS ?6 AND at > ?7
       ORDER BY at DESC LIMIT 1)`
  ).bind(me.id, o.route, target, o.scope, reason, note, t - ADMIN.foldMs).run();
  if (up && up.meta && up.meta.changes) return;
  await env.DB.prepare(
    'INSERT INTO admin_access (id, at, actor_id, route, target_id, scope, reason, note, n) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,1)'
  ).bind(uid(), t, me.id, o.route, target, o.scope, reason, note).run();
}

/* Log, then answer: no row, no data. `work` runs only after the row is in. */
async function logged(env, me, o, work) {
  try { await adminLog(env, me, o); }
  catch (e) { console.log('admin log', e && e.message); return fail('admin.log', 500); }
  return json(await work());
}

/* A person's own rows (A2): when their data was opened, which part, why.
   Not who in person (the actor is the service's owner) and not the route. */
export async function adminAccessFor(env, userId) {
  const { results } = await env.DB.prepare(
    'SELECT at, scope, reason, note, n FROM admin_access WHERE target_id = ?1 ORDER BY at DESC LIMIT 500'
  ).bind(userId).all();
  return (results || []).map(r => ({ at: r.at, scope: r.scope, reason: r.reason, note: r.note, n: r.n }));
}

/* ---------- small groups ---------- */

/* rows: [{key, n}]. Groups of at least k are shown by key; the rest are added
   into `other` and never named. */
export function kHide(rows, k) {
  const shown = [], kk = k || ADMIN.k;
  let other = 0;
  for (const r of rows || []) { if (r.n >= kk) shown.push({ key: r.key, n: r.n }); else other += r.n; }
  shown.sort((a, b) => b.n - a.n);
  return { shown, other };
}

/* ---------- helpers ---------- */

const one = async (env, sql, ...a) => (await env.DB.prepare(sql).bind(...a).first()) || {};
const all = async (env, sql, ...a) => ((await env.DB.prepare(sql).bind(...a).all()).results) || [];
const cents = v => Math.round((+v || 0) * 1e4) / 1e4;
/* Monday 00:00 UTC of the week holding t. */
export function weekStart(t) {
  const d = new Date(t), dow = (d.getUTCDay() + 6) % 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - dow * DAY;
}
const isoDay = t => new Date(t).toISOString().slice(0, 10);

async function activeCounts(env, t) {
  const r = await one(env, `SELECT
      SUM(CASE WHEN last_seen > ?1 THEN 1 ELSE 0 END) AS d1,
      SUM(CASE WHEN last_seen > ?2 THEN 1 ELSE 0 END) AS d7,
      SUM(CASE WHEN last_seen > ?3 THEN 1 ELSE 0 END) AS d30
    FROM users`, t - DAY, t - 7 * DAY, t - 30 * DAY);
  return { d1: r.d1 || 0, d7: r.d7 || 0, d30: r.d30 || 0 };
}
/* Seen in the last 7 days, keeping a copy (sync consent on), copy not updated for 7 days. */
async function stuckCount(env, t) {
  const r = await one(env, `SELECT COUNT(*) AS n FROM users u
      JOIN consents c ON c.user_id = u.id AND c.kind = 'sync' AND c.granted = 1
      JOIN user_state s ON s.user_id = u.id
     WHERE u.last_seen > ?1 AND s.updated_at < ?1`, t - 7 * DAY);
  return r.n || 0;
}
async function spend(env, since) {
  const r = await one(env, 'SELECT COUNT(*) AS calls, COALESCE(SUM(usd), 0) AS usd FROM ai_calls WHERE created_at > ?1', since);
  return { calls: r.calls || 0, usd: cents(r.usd) };
}

/* ---------- sections ---------- */

async function overview(env, dep) {
  const t = Date.now();
  const users = await one(env, `SELECT COUNT(*) AS n,
      SUM(CASE WHEN created_at > ?1 THEN 1 ELSE 0 END) AS w0,
      SUM(CASE WHEN created_at > ?2 AND created_at <= ?1 THEN 1 ELSE 0 END) AS w1
    FROM users`, t - WEEK, t - 2 * WEEK);
  const copies = await one(env, 'SELECT COUNT(*) AS n FROM user_state');
  const reports = await one(env, "SELECT COUNT(*) AS n FROM reports WHERE status = 'open'");
  const garmin = await one(env, "SELECT COUNT(*) AS n FROM garmin_connections WHERE status = 'active'");
  const push = await one(env, 'SELECT COUNT(DISTINCT user_id) AS n FROM push_subs');
  return {
    at: t,
    accounts: users.n || 0,
    signups: { week: users.w0 || 0, prev: users.w1 || 0 },
    active: Object.assign(await activeCounts(env, t), await activeTrend(env, t)),
    sync: { copies: copies.n || 0, stuck: await stuckCount(env, t) },
    /* limit: the shared daily budget (AI_DAY_USD), the ring on the tile */
    ai: { today: await spend(env, t - DAY), week: await spend(env, t - WEEK), limit: dep && dep.aiLimits ? dep.aiLimits(env).dayUsd : null },
    reports: { open: reports.n || 0 },
    garmin: { active: garmin.n || 0, cap: garminConfig(env).cap },
    push: { accounts: push.n || 0 },
  };
}

/* The 15-minute cron writes today's totals; the day's last run stands. */
export async function adminDaily(env, t) {
  t = t || Date.now();
  const a = await activeCounts(env, t);
  const u = await one(env, 'SELECT COUNT(*) AS n FROM users');
  await env.DB.prepare('INSERT OR REPLACE INTO admin_daily (day, accounts, active7, active30, at) VALUES (?1, ?2, ?3, ?4, ?5)')
    .bind(isoDay(t), u.n || 0, a.d7, a.d30, t).run();
}
/* Active-in-7-days a week ago, and the last days of it, from admin_daily. */
async function activeTrend(env, t) {
  const rows = await all(env, 'SELECT day, active7 FROM admin_daily WHERE day >= ?1 AND day < ?2 ORDER BY day',
    isoDay(t - (ADMIN.trendDays - 1) * DAY), isoDay(t));
  const ago = rows.find(r => r.day === isoDay(t - WEEK));
  return { prev7: ago ? ago.active7 : null, days: rows.map(r => r.active7) };
}

async function growth(env) {
  const t = Date.now(), w0 = weekStart(t), from = w0 - (ADMIN.weeks - 1) * WEEK;
  const rows = await all(env, 'SELECT (created_at - ?1) / ?2 AS w, COUNT(*) AS n FROM users WHERE created_at >= ?1 GROUP BY w', from, WEEK);
  const weeks = [];
  for (let i = 0; i < ADMIN.weeks; i++) {
    const r = rows.find(x => Math.floor(x.w) === i);
    weeks.push({ week: isoDay(from + i * WEEK), n: r ? r.n : 0 });
  }
  const google = await one(env, "SELECT COUNT(DISTINCT user_id) AS n FROM identities WHERE provider = 'google'");
  const total = await one(env, 'SELECT COUNT(*) AS n FROM users');
  const cons = await all(env, 'SELECT kind, SUM(granted) AS yes, COUNT(*) AS n FROM consents GROUP BY kind');
  const invited = await one(env, 'SELECT COUNT(*) AS n FROM invite_attr');
  return {
    at: t, weeks, active: await activeCounts(env, t),
    signin: { google: google.n || 0, email: Math.max(0, (total.n || 0) - (google.n || 0)) },
    consents: Object.fromEntries(cons.map(c => [c.kind, { yes: c.yes || 0, answered: c.n || 0 }])),
    invited: invited.n || 0,
    ages: await ageCounts(env),
  };
}

/* Cities people chose to show (social_prefs.city_id, an id from the app's own
   city list; never coordinates). A city under k people is "other", never named. */
async function locations(env) {
  const rows = await all(env, 'SELECT city_id AS key, COUNT(*) AS n FROM social_prefs WHERE city_id IS NOT NULL GROUP BY city_id');
  const total = await one(env, 'SELECT COUNT(*) AS n FROM users');
  const set = rows.reduce((s, r) => s + r.n, 0);
  const h = kHide(rows, ADMIN.k);
  /* "Other cities" of 1–4 would name a small group by difference (Norway 23,
     named cities 22): folded into "not set" instead (legal review §11). */
  let other = h.other, unset = Math.max(0, (total.n || 0) - set), folded = false;
  if (other > 0 && other < ADMIN.k) { unset += other; other = 0; folded = true; }
  return { k: ADMIN.k, cities: h.shown.map(r => ({ city_id: r.key, n: r.n })), other, unset, folded };
}

async function syncSection(env) {
  const t = Date.now();
  const tot = await one(env, 'SELECT COUNT(*) AS n, COALESCE(SUM(bytes), 0) AS bytes FROM user_state');
  const big = await all(env, 'SELECT user_id AS id, bytes, rev, updated_at FROM user_state ORDER BY bytes DESC LIMIT 10');
  return { at: t, copies: tot.n || 0, bytes: tot.bytes || 0, biggest: big, stuck: await stuckCount(env, t) };
}

async function aiSection(env, dep) {
  const t = Date.now();
  const by = async (col, since) => (await all(env,
    `SELECT COALESCE(${col}, '') AS k, COUNT(*) AS calls, COALESCE(SUM(usd), 0) AS usd FROM ai_calls WHERE created_at > ?1 GROUP BY ${col} ORDER BY usd DESC`, since))
    .map(r => ({ key: r.k, calls: r.calls, usd: cents(r.usd) }));
  const m30 = t - 30 * DAY;
  /* Ids only: the handle is one more tap, onto the account card, which is logged. */
  const top = (await all(env,
    "SELECT user_id AS id, COUNT(*) AS calls, COALESCE(SUM(usd), 0) AS usd FROM ai_calls WHERE created_at > ?1 AND user_id != 'erased' GROUP BY user_id ORDER BY usd DESC LIMIT 10", m30))
    .map(r => ({ id: r.id, calls: r.calls, usd: cents(r.usd) }));
  const alerts = await all(env, 'SELECT k, at FROM owner_alerts WHERE at > ?1 ORDER BY at DESC LIMIT 50', m30);
  const cache = await all(env, 'SELECT kind, COUNT(*) AS n FROM ai_cache GROUP BY kind ORDER BY n DESC');
  return {
    at: t,
    spend: { today: await spend(env, t - DAY), d7: await spend(env, t - WEEK), d30: await spend(env, m30) },
    d30: { provider: await by('provider', m30), model: await by('model', m30), kind: await by('kind', m30), tier: await by('tier', m30) },
    top, alerts, cache,
    /* shown, never edited here: a limit changes with a deploy (wrangler.toml) */
    limits: Object.assign({}, dep && dep.aiLimits ? dep.aiLimits(env) : {}, guardLimits(env)),
  };
}

async function garminSection(env) {
  const act = await one(env, "SELECT COUNT(*) AS n FROM garmin_connections WHERE status = 'active'");
  const wait = await one(env, 'SELECT COUNT(*) AS n, SUM(CASE WHEN invited_at IS NOT NULL THEN 1 ELSE 0 END) AS invited FROM garmin_waitlist');
  const ev = await one(env, 'SELECT COUNT(*) AS waiting, SUM(CASE WHEN error IS NOT NULL THEN 1 ELSE 0 END) AS failed FROM garmin_events WHERE processed_at IS NULL');
  /* The error a push caused, never its payload. */
  const errs = await all(env, 'SELECT kind, received_at, attempts, error FROM garmin_events WHERE processed_at IS NULL AND error IS NOT NULL ORDER BY received_at DESC LIMIT 20');
  const purges = await one(env, 'SELECT COUNT(*) AS n FROM garmin_purges');
  return {
    active: act.n || 0, cap: garminConfig(env).cap,
    waitlist: { n: wait.n || 0, invited: wait.invited || 0 },
    events: { waiting: ev.waiting || 0, failed: ev.failed || 0, errors: errs.map(e => ({ kind: e.kind, at: e.received_at, attempts: e.attempts, error: String(e.error).slice(0, 200) })) },
    purges: purges.n || 0,
  };
}

async function pushSection(env) {
  const subs = await one(env, 'SELECT COUNT(DISTINCT user_id) AS accounts, COUNT(*) AS devices FROM push_subs');
  const kinds = rows => Object.fromEntries(rows.map(r => [r.kind, r.n]));
  const supps = await one(env, 'SELECT COUNT(*) AS n FROM supp_plans WHERE on_ = 1');
  const weekly = await one(env, 'SELECT COUNT(*) AS n FROM weekly_push WHERE at > ?1', Date.now() - WEEK);
  return { accounts: subs.accounts || 0, devices: subs.devices || 0, reminders: kinds(await all(env, 'SELECT kind, COUNT(*) AS n FROM reminders WHERE on_ = 1 GROUP BY kind')),
    plans: kinds(await all(env, 'SELECT kind, COUNT(*) AS n FROM plans WHERE on_ = 1 GROUP BY kind')), supps: supps.n || 0, weekly: weekly.n || 0 };
}

/* 50 accounts, newest first; q matches handle, name or email. The cursor is
   the last row's "created_at:id". */
async function people(env, url, dep) {
  const q = String(url.searchParams.get('q') || '').trim().toLowerCase().slice(0, 80);
  const cur = String(url.searchParams.get('cursor') || '').match(/^(\d{1,15}):([\w-]{1,64})$/);
  const like = '%' + q.replace(/[\\%_]/g, c => '\\' + c) + '%';
  const t = Date.now();
  const rows = await all(env, `SELECT u.id, u.handle, u.name, u.created_at, u.last_seen,
      (SELECT 1 FROM user_state s WHERE s.user_id = u.id) AS sync,
      (SELECT 1 FROM garmin_connections g WHERE g.user_id = u.id AND g.status = 'active') AS garmin,
      (SELECT COUNT(*) FROM push_subs p WHERE p.user_id = u.id) AS push,
      (SELECT COALESCE(SUM(usd), 0) FROM ai_calls a WHERE a.user_id = u.id AND a.created_at > ?4) AS ai30
    FROM users u
    WHERE (?1 = '' OR lower(u.handle) LIKE ?2 ESCAPE '\\' OR lower(COALESCE(u.name, '')) LIKE ?2 ESCAPE '\\' OR lower(u.email) LIKE ?2 ESCAPE '\\')
      AND (?3 IS NULL OR u.created_at < ?3 OR (u.created_at = ?3 AND u.id < ?5))
    ORDER BY u.created_at DESC, u.id DESC LIMIT ?6`,
  q, like, cur ? +cur[1] : null, t - 30 * DAY, cur ? cur[2] : '', ADMIN.page + 1);
  const more = rows.length > ADMIN.page;
  const list = rows.slice(0, ADMIN.page).map(r => ({
    id: r.id, handle: r.handle, name: r.name || r.handle, created: r.created_at, last_seen: r.last_seen,
    flags: { sync: !!r.sync, garmin: !!r.garmin, push: (r.push || 0) > 0, ai30: cents(r.ai30) },
  }));
  /* the page that gives a plan shows the one each person found has now */
  if (q && url.searchParams.get('plan') && dep.plan) for (const p of list.slice(0, 12)) { const x = await dep.plan(env, p.id); p.plan = { pro: x.pro, tier: x.tier || (x.gift && x.gift.tier) || null, status: x.status }; }
  const last = list[list.length - 1];
  return { people: list, cursor: more && last ? last.created + ':' + last.id : null };
}

/* The account card (spec 2.2). Metadata only: the synced copy's size and
   revision, never its contents; no photo, no message. */
async function card(env, id, dep) {
  const t = Date.now();
  const u = await env.DB.prepare('SELECT id, handle, name, email, created_at, last_seen FROM users WHERE id = ?1').bind(id).first();
  if (!u) return null;
  const ids = await all(env, 'SELECT provider, created_at FROM identities WHERE user_id = ?1', id);
  const cons = await all(env, 'SELECT kind, granted, at, v FROM consents WHERE user_id = ?1', id);
  const st = await env.DB.prepare('SELECT rev, bytes, updated_at FROM user_state WHERE user_id = ?1').bind(id).first();
  const ai = await one(env, `SELECT
      SUM(CASE WHEN created_at > ?2 THEN 1 ELSE 0 END) AS c7, COALESCE(SUM(CASE WHEN created_at > ?2 THEN usd ELSE 0 END), 0) AS u7,
      COUNT(*) AS c30, COALESCE(SUM(usd), 0) AS u30
    FROM ai_calls WHERE user_id = ?1 AND created_at > ?3`, id, t - WEEK, t - 30 * DAY);
  const aiKinds = await all(env, 'SELECT kind, COUNT(*) AS n FROM ai_calls WHERE user_id = ?1 AND created_at > ?2 GROUP BY kind ORDER BY n DESC', id, t - 30 * DAY);
  const gm = await env.DB.prepare('SELECT status, created_at, last_push_at, device_name FROM garmin_connections WHERE user_id = ?1').bind(id).first();
  const gmErr = await one(env, 'SELECT COUNT(*) AS n FROM garmin_events WHERE user_id = ?1 AND processed_at IS NULL AND error IS NOT NULL', id);
  const devices = await one(env, 'SELECT COUNT(*) AS n FROM push_subs WHERE user_id = ?1', id);
  const rem = await all(env, 'SELECT kind FROM reminders WHERE user_id = ?1 AND on_ = 1', id);
  const plans = await all(env, 'SELECT kind FROM plans WHERE user_id = ?1 AND on_ = 1', id);
  const supp = await env.DB.prepare('SELECT on_ FROM supp_plans WHERE user_id = ?1').bind(id).first();
  const friends = await one(env, "SELECT COUNT(*) AS n FROM friends WHERE user_id = ?1 AND status = 'accepted'", id);
  const rep = await one(env, 'SELECT SUM(CASE WHEN reporter_id = ?1 THEN 1 ELSE 0 END) AS by, SUM(CASE WHEN target_user_id = ?1 THEN 1 ELSE 0 END) AS about FROM reports WHERE reporter_id = ?1 OR target_user_id = ?1', id);
  const mcp = await one(env, 'SELECT COUNT(*) AS n, MAX(last_used_at) AS last FROM mcp_grants WHERE user_id = ?1 AND revoked_at IS NULL', id);
  const city = await env.DB.prepare('SELECT city_id FROM social_prefs WHERE user_id = ?1').bind(id).first();
  const adult = await knownAdult(env, id);
  return {
    under18: !adult,
    id: u.id, handle: u.handle, name: u.name || u.handle, email: u.email, created: u.created_at, last_seen: u.last_seen,
    signin: ids.map(r => ({ provider: r.provider, at: r.created_at })),   // none: the emailed code
    consents: cons.map(c => ({ kind: c.kind, granted: !!c.granted, at: c.at, v: c.v })),
    sync: st ? { rev: st.rev, bytes: st.bytes, updated_at: st.updated_at } : null,
    ai: { d7: { calls: ai.c7 || 0, usd: cents(ai.u7) }, d30: { calls: ai.c30 || 0, usd: cents(ai.u30) }, kinds: aiKinds.map(k => ({ kind: k.kind, n: k.n })) },
    garmin: gm ? { status: gm.status, since: gm.created_at, last_push: gm.last_push_at, device: gm.device_name, errors: gmErr.n || 0 } : null,
    push: { devices: devices.n || 0, reminders: rem.map(r => r.kind), plans: plans.map(r => r.kind), supps: !!(supp && supp.on_) },
    friends: friends.n || 0,
    reports: { by: rep.by || 0, about: rep.about || 0 },
    claude: { grants: mcp.n || 0, last_used: mcp.last || null },
    city_id: city ? city.city_id : null,
    plan: dep && dep.plan ? await dep.plan(env, id) : null,       // which plan, until when, and the owner's gift (worker/give.js)
  };
}

/* True only for an account known to be 18 or over: a date of birth that says
   so, or a birth year at least AGE.adult + 1 years back (a year alone may still
   be before this year's birthday). Unknown counts as under 18. */
export async function knownAdult(env, id) {
  const r = await env.DB.prepare('SELECT decl, born, bday, store FROM account_age WHERE user_id = ?1').bind(id).first();
  if (!r || !r.decl || r.store === 'under' || r.store === 'minor') return false;
  const a = ageYears(r.born, r.bday);
  if (a == null) return false;
  return r.bday ? a >= AGE.adult : a >= AGE.adult + 1;
}
/* Whether a health read with this reason may open this person's copy. */
async function healthAllowed(env, id, reason) {
  if (reason === 'legal') return null;
  const c = await env.DB.prepare("SELECT granted, v FROM consents WHERE user_id = ?1 AND kind = 'sync'").bind(id).first();
  if (!c || !c.granted || !(parseInt(c.v, 10) >= ADMIN.syncConsentV)) return 'admin.consent';
  if (!(await knownAdult(env, id))) return 'admin.minor';
  return null;
}

/* ---------- the health read (Art. 9, A3) ---------- */

async function stateOf(env, id, dep) {
  const st = await dep.readState(env, id);
  if (!st || !st.data) return null;
  let text = st.data;
  if (st.enc === 'gzip64') {
    const bin = atob(st.data), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  try { return JSON.parse(text) || null; } catch (e) { return null; }
}
const isDay = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s);
function span(list, dateOf) {
  const d = [];
  for (const x of list) { const v = dateOf(x); if (isDay(v)) d.push(v.slice(0, 10)); }
  d.sort();
  return { n: list.length, first: d[0] || null, last: d[d.length - 1] || null };
}
const arr = v => Array.isArray(v) ? v : [];
const keysOf = o => o && typeof o === 'object' && !Array.isArray(o) ? Object.keys(o) : [];
const setsOf = s => arr(s && s.entries).reduce((n, e) => n + arr(e && e.sets).length, 0);
/* A journal entry with only its plain values: numbers, short words, lists of dates. */
function plain(e) {
  const out = {};
  for (const [k, v] of Object.entries(e || {})) {
    if (typeof v === 'number' || typeof v === 'boolean') out[k] = v;
    else if (typeof v === 'string') out[k] = v.slice(0, 40);
    else if (Array.isArray(v) && v.every(x => typeof x === 'string' || typeof x === 'number')) out[k] = v.slice(0, 10).map(x => typeof x === 'string' ? x.slice(0, 40) : x);
  }
  return out;
}

/* A summary, built from named fields only: whatever else the copy holds
   (photo days, images, notes, anything new) is never read into the answer. */
export function healthSummary(st) {
  const p = (st && st.profile) || {}, f = (st && st.food) || {}, w = (st && st.water) || {};
  /* Nothing that came from Garmin: its consent covers showing a watch's
     readings in the app, not opening them (legal review §2). */
  const fromGarmin = x => !!x && (String(x.src || '').toLowerCase() === 'garmin' || String(x.source || '').toLowerCase() === 'garmin' || /^garmin:/.test(String(x.ext || '')));
  const sessions = arr(st && st.sessions).filter(x => !fromGarmin(x));
  const newest = sessions.filter(s => s && isDay(s.date)).slice().sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0).slice(0, ADMIN.sessions);
  const waterDays = keysOf(w.log).filter(isDay);
  return {
    lists: {
      sessions: span(sessions, s => s && s.date),
      food: span(arr(f.log), e => e && e.date),
      weighins: span(arr(p.bw), e => e && e.date),
      measurements: span(arr(p.ms), e => e && e.date),
      activities: span(arr(st && st.activities).filter(a => !fromGarmin(a)), a => a && a.date),
      water: span(waterDays, d => d),
      soreness: span(arr(st && st.soreLog), e => e && e.date),
    },
    sessions: newest.map(s => ({ id: String(s.id || ''), date: s.date.slice(0, 10), name: String(s.dayName || '').slice(0, 60), sets: setsOf(s) })),
    journal: arr(st && st.synclog).slice(0, ADMIN.journal).map(plain),
  };
}
function sessionSets(st, sid) {
  const s = arr(st && st.sessions).find(x => x && String(x.id) === sid);
  if (!s || String(s.src || '').toLowerCase() === 'garmin') return null;
  return {
    id: String(s.id), date: String(s.date || '').slice(0, 10), name: String(s.dayName || '').slice(0, 60),
    entries: arr(s.entries).map(e => ({
      ex: String((e && e.exId) || '').slice(0, 80),
      sets: arr(e && e.sets).map(x => ({ w: +x.w || 0, reps: +x.reps || 0, rir: x.rir === '' || x.rir == null ? null : +x.rir, warm: !!x.warm })),
    })),
  };
}
const reasonOf = body => HEALTH_REASONS.indexOf(String((body && body.reason) || '')) >= 0 ? body.reason : null;
/* The note is required for every health read and export: where the request
   came from ("email 21.12") or the legal reference — never health data. */
const noteOf = body => typeof (body && body.note) === 'string' ? body.note.trim().slice(0, ADMIN.noteMax) || null : null;

/* ---------- the routes ---------- */

const ID = '([A-Za-z0-9_-]{1,64})';
export const ADMIN_PATHS = {
  people: new RegExp('^admin\\/people\\/' + ID + '$'),
  health: new RegExp('^admin\\/people\\/' + ID + '\\/health$'),
  session: new RegExp('^admin\\/people\\/' + ID + '\\/health\\/session\\/([A-Za-z0-9_:.-]{1,80})$'),
  export: new RegExp('^admin\\/people\\/' + ID + '\\/export$'),
};

/* One entry point for every admin route. The router has already let only the
   owner through. dep: { readState(env, id), aiLimits(env), plan(env, id) }. */
export async function adminRoute({ env, url, p, body, me, m }, dep) {
  const sec = p.replace(/^admin\//, '');
  const agg = route => logged(env, me, { route, scope: 'aggregate' }, () => SECTIONS[route](env, dep, url));
  if (SECTIONS[sec]) return agg(sec);

  let mm;
  if ((mm = p.match(ADMIN_PATHS.people))) {
    const id = mm[1];
    try { await adminLog(env, me, { route: 'people/:id', target: id, scope: 'account' }); }
    catch (e) { return fail('admin.log', 500); }
    const c = await card(env, id, dep);
    return c ? json(c) : fail('admin.none', 404);
  }
  if ((mm = p.match(ADMIN_PATHS.export))) {
    const id = mm[1];
    /* Art. 15: an access request is a legal obligation, answered to the
       account's own address (the same rule as an erasure by email). */
    if (reasonOf(body) !== 'legal') return fail('admin.reason', 400);
    if (!noteOf(body)) return fail('admin.note', 400);
    const u = await env.DB.prepare('SELECT id, email FROM users WHERE id = ?1').bind(id).first();
    if (!u) return fail('admin.none', 404);
    try { await adminLog(env, me, { route: 'people/:id/export', target: id, scope: 'export', reason: 'legal', note: noteOf(body) }); }
    catch (e) { return fail('admin.log', 500); }
    return json(await exportOf(env, u));
  }
  if ((mm = p.match(ADMIN_PATHS.session)) || (mm = p.match(ADMIN_PATHS.health))) {
    const id = mm[1], sid = mm[2] || null;
    const reason = reasonOf(body);
    if (!reason) return fail('admin.reason', 400);              // no reason: no row, no data
    if (!noteOf(body)) return fail('admin.note', 400);
    const exists = await env.DB.prepare('SELECT 1 AS y FROM users WHERE id = ?1').bind(id).first();
    if (!exists) return fail('admin.none', 404);
    const no = await healthAllowed(env, id, reason);
    if (no) return fail(no, 403);                                // refused: no row, no data
    try {
      await adminLog(env, me, { route: sid ? 'people/:id/health/session' : 'people/:id/health', target: id,
        scope: sid ? 'health:session:' + sid : 'health', reason, note: noteOf(body) });
    } catch (e) { return fail('admin.log', 500); }
    const st = await stateOf(env, id, dep);
    if (!st) return json({ copy: false });
    if (!sid) return json(Object.assign({ copy: true }, healthSummary(st)));
    const s = sessionSets(st, sid);
    return s ? json(s) : fail('admin.none', 404);
  }
  return fail('admin.none', 404);
}

/* The owner's own log. ?target=<id> narrows it to one account (the card's
   "who opened this account"). The handle is joined in for reading; an erased
   account's rows say 'erased' and join nothing. */
async function accessLog(env, dep, url) {
  const before = parseInt(url.searchParams.get('before') || '', 10);
  const tg = String(url.searchParams.get('target') || '').match(/^[A-Za-z0-9_-]{1,64}$/);
  const rows = await all(env, `SELECT a.id, a.at, a.route, a.target_id, u.handle, a.scope, a.reason, a.note, a.n
      FROM admin_access a LEFT JOIN users u ON u.id = a.target_id
      WHERE a.at < ?1 AND (?3 IS NULL OR a.target_id = ?3) ORDER BY a.at DESC LIMIT ?2`,
    isFinite(before) && before > 0 ? before : Date.now() + 1, ADMIN.page, tg ? tg[0] : null);
  return { rows, before: rows.length === ADMIN.page ? rows[rows.length - 1].at : null };
}

const SECTIONS = {
  overview: (env, dep) => overview(env, dep),
  growth: env => growth(env),
  people: (env, dep, url) => people(env, url, dep),
  locations: env => locations(env),
  sync: env => syncSection(env),
  ai: (env, dep) => aiSection(env, dep),
  garmin: env => garminSection(env),
  push: env => pushSection(env),
  access: (env, dep, url) => accessLog(env, dep, url),
};

/* ---------- the Art. 15 export (legal review §7) ---------- */

/* Read from the same list as the deletion (account.js ERASE), so a table that
   is deleted is a table that is exported: every statement turned into a SELECT
   of the same rows. What the owner must not see through the panel is withheld
   by name, with its size, and reaches the person another way: photos and
   messages (A4: in the app), the synced copy (the app's own backup file),
   Garmin's data (Garmin's consent), and secrets (hashes and sealed tokens,
   which are nothing to the person and a key to anyone else). */
const WITHHELD = [
  [/^(avatars|workout_photos|photo_mod)\.data$/, 'photo'],
  [/^messages\.body$/, 'message'],
  [/^(user_state_parts\.data|mcp_changes\.body|mcp_advice\.body)$/, 'synced-copy'],
  [/^garmin_(records\.data|events\.payload|capture\.payload)$/, 'garmin'],
  [/(hash|_enc|verifier)$|^login_codes\.code$|^push_subs\.(p256dh|auth|endpoint)$|^mcp_requests\.challenge$/, 'secret'],
];
/* The WHERE of the statement itself, never one inside a sub-select of its SET (the family's hand-over, account.js). */
export const exportSelect = sql => {
  const m = sql.match(/^(?:DELETE FROM (\w+)|UPDATE (\w+) SET )/);
  if (!m) return null;
  let depth = 0, at = -1;
  for (let i = m[0].length; i < sql.length; i++) {
    const c = sql[i];
    if (c === '(') depth++; else if (c === ')') depth--;
    else if (!depth && sql.startsWith(' WHERE ', i)) { at = i; break; }
  }
  return at < 0 ? null : 'SELECT * FROM ' + (m[1] || m[2]) + ' WHERE ' + sql.slice(at + 7);
};
const sizeOf = v => v == null ? 0 : typeof v === 'string' ? v.length : v.byteLength || v.length || 0;
async function exportOf(env, u) {
  const { results } = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all();
  const have = new Set((results || []).map(r => r.name));
  const tables = {}, withheld = {};
  for (const [tb, sql] of ERASE) {
    /* the log goes in below, as the person's own view of it (no actor) */
    if (!have.has(tb) || tb === 'admin_access') continue;
    const q = exportSelect(sql);
    /* billing_closed is written at the deletion itself: about an account that still stands there is nothing in it */
    if (!q) { tables[tb] = []; continue; }
    const st = env.DB.prepare(q);
    const rows = ((await (/\?2/.test(q) ? st.bind(u.id, u.email || '') : st.bind(u.id)).all()).results) || [];
    /* a table named twice in ERASE (the family's) gathers the rows of both, each once */
    const seen = new Set((tables[tb] || []).map(r => JSON.stringify(r)));
    tables[tb] = (tables[tb] || []).concat(rows.map(r => {
      const o = {};
      for (const [k, v] of Object.entries(r)) {
        const w = WITHHELD.find(([re]) => re.test(tb + '.' + k));
        if (w) { o[k] = { withheld: w[1], size: sizeOf(v) }; withheld[w[1]] = (withheld[w[1]] || 0) + 1; }
        else o[k] = v instanceof ArrayBuffer || ArrayBuffer.isView(v) ? { withheld: 'binary', size: sizeOf(v) } : v;
      }
      return o;
    }).filter(o => { const k = JSON.stringify(o); if (seen.has(k)) return false; seen.add(k); return true; }));
  }
  return { at: Date.now(), user: u.id, tables, withheld, admin_access: await adminAccessFor(env, u.id) };
}
