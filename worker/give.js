/* OVERHUMAN — a plan given by the owner (Ivan, 28 Dec: «хочу мати можливість обрати період і надавати Pro або Max. Людям,
   яким я хочу. Або на якийсь обмежений період, або на весь час»).

   One gift per person, a row of billing_subs with source 'grant': plan 'pro' | 'max', period_end the last moment of it or
   NULL for good. Giving again changes the same row, so "change" and "extend" are the same act and nothing piles up; its
   started_at stays the day it was first given. entitlement (worker/billing.js) reads it beside everything else the
   account has and the best of it all holds. A subscription is never touched here: not cut, not paused, not charged.
   While the app knows one plan, a gift of either opens everything; a row that names no plan is from before there were
   two and is Max.

   Behind the router's 'owner' gate (worker/router.js, worker/admin.js): anyone else gets the unknown-path 404. Each act
   is in admin_access before anything is written, as 'max:2027-03-28' or 'max:good'. The owner's own note is NOT there,
   because a person's lines of that log are theirs to read; it stays on the gift's row and goes on erasure. A copy of
   one's data by law (Art. 15) carries it, as everything that is about the person.

     GET  admin/pro/given                                          whom a plan is given now
     POST admin/pro/grant  {user_id, tier?, until|months|null, reason?}   give, change, extend
     POST admin/pro/grant  {email, tier?, until|months|null, reason?}     the same by an exact address
     POST admin/pro/revoke {user_id} | {wait}                      take back, at once

   AN ADDRESS WITH NO ACCOUNT YET. Off until the secret PRO_WAIT_KEY (32 characters or more) is set, because the privacy
   page does not name it yet. On, the gift waits in pro_wait under an HMAC of the address: the address itself is not
   kept, so the owner's list can show only the plan, the time and the note. The first sign-in with it (a new account,
   the address proved by the code, Google or Apple) turns the row into a gift and erases it in the same transaction; a
   gift of months starts then. Nobody in 90 days: the row goes (retention.js).

   Refusals: admin.none, admin.plan, admin.until, admin.mail, admin.wait (nobody has this address and waiting is off),
   admin.log. */

import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { hmacHex, uid } from './lib/crypto.js';
import { str } from './input.js';
import { adminLog } from './admin.js';
import { addMonths, billingTables, entitlement } from './billing.js';

const DAY = 864e5;
export const GIVE = {
  plans: ['pro', 'max'],
  maxMonths: 24,          // a gift counted in months; a longer one has a date of its own or is for good
  maxDays: 3660,          // a date at most ten years ahead: past that it is "for good"
  waitDays: 90,           // how long a gift waits for its address
  page: 200,              // rows of the list
};

export const giveTables = env => once(env, 'give', e => e.DB.prepare(`CREATE TABLE IF NOT EXISTS pro_wait (
  id TEXT PRIMARY KEY, hash TEXT NOT NULL UNIQUE, plan TEXT NOT NULL, months INTEGER, until INTEGER, note TEXT,
  made_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)`).run());

const waits = env => String(env.PRO_WAIT_KEY || '').length >= 32;
const mailOf = v => { const s = str(v, 254).toLowerCase(); return /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@.]{2,}$/.test(s) ? s : ''; };
const waitHash = (env, mail) => hmacHex(env.PRO_WAIT_KEY, 'pro-wait:' + mail);
const tierSaid = v => GIVE.plans.includes(v) ? v : 'max';
const RUNS = 'ended_at IS NULL AND (period_end IS NULL OR period_end > ?2)';

/* Exactly one of a number of months, a moment (or a date), and null for good → { months, until } or null. */
function spanOf(body, t) {
  if (body.months != null) return body.until == null && Number.isInteger(body.months) && body.months >= 1 && body.months <= GIVE.maxMonths ? { months: body.months, until: null } : null;
  if (body.until === null) return { months: null, until: null };
  const at = typeof body.until === 'number' ? body.until : typeof body.until === 'string' && /^\d{4}-\d{2}-\d{2}/.test(body.until) ? Date.parse(body.until) : NaN;
  return Number.isFinite(at) && at > t && at <= t + GIVE.maxDays * DAY ? { months: null, until: Math.floor(at) } : null;
}
const said = (tier, s) => tier + ':' + (s.months ? s.months + 'm' : s.until == null ? 'good' : new Date(s.until).toISOString().slice(0, 10));

async function given(env, t) {
  await billingTables(env);
  const { results } = await env.DB.prepare(`SELECT s.user_id AS id, u.handle, u.name, s.plan, s.started_at, s.period_end, s.note
    FROM billing_subs s JOIN users u ON u.id = s.user_id
    WHERE s.source = ?1 AND ${RUNS} ORDER BY s.started_at DESC, s.id LIMIT ?3`).bind('grant', t, GIVE.page).all();
  const seen = new Set(), rows = (results || []).filter(r => !seen.has(r.id) && seen.add(r.id))
    .map(r => ({ id: r.id, handle: r.handle, name: r.name || r.handle, tier: tierSaid(r.plan), since: r.started_at, until: r.period_end, note: r.note || '' }));
  if (!waits(env)) return { rows, waits: null };
  await giveTables(env);
  const w = await env.DB.prepare('SELECT * FROM pro_wait WHERE expires_at > ?1 ORDER BY made_at DESC LIMIT ?2').bind(t, GIVE.page).all();
  return { rows, waits: (w.results || []).map(r => ({ id: r.id, tier: tierSaid(r.plan), months: r.months, until: r.until, note: r.note || '', expires: r.expires_at })) };
}

/* What the person has now, for their card and for the page that gives: the plan the app names to them, and the owner's
   gift if there is one. worker/admin.js card. */
export async function planOfPerson(env, id, now) {
  const t = now || Date.now(), e = await entitlement(env, id, t);
  const g = await env.DB.prepare(`SELECT plan, started_at, period_end, note FROM billing_subs WHERE user_id = ?1 AND source = 'grant' AND ${RUNS} ORDER BY started_at DESC LIMIT 1`).bind(id, t).first();
  return { pro: e.pro, tier: e.pro ? e.tier || null : null, source: e.source, status: e.status, until: e.until, renews: e.renews,
    gift: g ? { tier: tierSaid(g.plan), since: g.started_at, until: g.period_end, note: g.note || '' } : null };
}

export async function giveRoute({ env, p, body, me }) {
  const t = Date.now(), route = p.slice(6);
  const log = async o => { try { await adminLog(env, me, Object.assign({ route }, o)); return true; } catch (e) { console.log('admin log', e && e.message); return false; } };
  const done = async (o, id) => json(Object.assign({ ok: true }, o, { given: await given(env, t), plan: id ? await planOfPerson(env, id, t) : null }));
  if (p === 'admin/pro/given') return await log({ scope: 'aggregate' }) ? json(await given(env, t)) : fail('admin.log', 500);
  await billingTables(env);

  if (p === 'admin/pro/revoke' && body.wait != null) {
    if (!waits(env)) return fail('admin.none', 404);
    await giveTables(env);
    if (!(await log({ scope: 'aggregate' }))) return fail('admin.log', 500);
    const r = await env.DB.prepare('DELETE FROM pro_wait WHERE id = ?1').bind(str(body.wait, 64)).run();
    return done({ revoked: (r.meta && r.meta.changes) || 0 });
  }

  const give = p === 'admin/pro/grant', mail = give && body.user_id == null && body.email != null ? mailOf(body.email) : null;
  if (mail === '') return fail('admin.mail');
  if (give && body.tier != null && !GIVE.plans.includes(body.tier)) return fail('admin.plan');
  const tier = tierSaid(body.tier), span = give ? spanOf(body, t) : null, note = str(body.reason, 200) || null;
  if (give && !span) return fail('admin.until');
  const u = mail ? await env.DB.prepare('SELECT id FROM users WHERE email = ?1').bind(mail).first()
    : await env.DB.prepare('SELECT id FROM users WHERE id = ?1').bind(str(body.user_id, 64)).first();

  if (!u && mail) {
    if (!waits(env)) return fail('admin.wait', 404);
    await giveTables(env);
    if (!(await log({ scope: 'aggregate', note: said(tier, span) }))) return fail('admin.log', 500);   // never the address
    await env.DB.prepare(`INSERT INTO pro_wait (id, hash, plan, months, until, note, made_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
      ON CONFLICT(hash) DO UPDATE SET plan = excluded.plan, months = excluded.months, until = excluded.until, note = excluded.note, made_at = excluded.made_at, expires_at = excluded.expires_at`)
      .bind(uid(), await waitHash(env, mail), tier, span.months, span.until, note, t, t + GIVE.waitDays * DAY).run();
    return done({ waiting: true });
  }
  if (!u) return fail('admin.none', 404);
  if (!(await log({ target: u.id, scope: 'account', note: give ? said(tier, span) : null }))) return fail('admin.log', 500);

  if (!give) {
    const r = await env.DB.prepare(`UPDATE billing_subs SET ended_at = ?2, status = 'expired', updated_at = ?2
      WHERE user_id = ?1 AND source = 'grant' AND ended_at IS NULL`).bind(u.id, t).run();
    return done({ revoked: (r.meta && r.meta.changes) || 0 }, u.id);
  }
  const until = span.months ? addMonths(t, span.months) : span.until;
  /* One transaction: the gift that runs is changed, and only where none runs is one written. */
  await env.DB.batch([
    env.DB.prepare(`UPDATE billing_subs SET plan = ?3, period_end = ?4, note = ?5, updated_at = ?2 WHERE user_id = ?1 AND source = 'grant' AND ${RUNS}`).bind(u.id, t, tier, until, note),
    env.DB.prepare(`INSERT INTO billing_subs (id, user_id, source, ext_id, status, plan, started_at, period_end, note, updated_at)
      SELECT ?6, ?1, 'grant', ?6, 'active', ?3, ?2, ?4, ?5, ?2 WHERE NOT EXISTS (SELECT 1 FROM billing_subs WHERE user_id = ?1 AND source = 'grant' AND ${RUNS})`).bind(u.id, t, tier, until, note, uid()),
  ]);
  return done({ until }, u.id);
}

/* A new account, its address just proved (worker/index.js userForEmail): a gift that waited for it becomes its own. */
export async function openWaiting(env, u, now) {
  if (!waits(env)) return false;
  const t = now || Date.now();
  await giveTables(env); await billingTables(env);
  const w = await env.DB.prepare('SELECT * FROM pro_wait WHERE hash = ?1 AND expires_at > ?2').bind(await waitHash(env, mailOf(u.email)), t).first();
  if (!w) return false;
  const until = w.months ? addMonths(t, w.months) : w.until, late = until != null && until <= t;
  await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO billing_subs (id, user_id, source, ext_id, status, plan, started_at, period_end, note, updated_at)
      SELECT ?1, ?2, 'grant', ?1, 'active', ?3, ?4, ?5, ?6, ?4 WHERE ?7 = 0`).bind(w.id, u.id, tierSaid(w.plan), t, until, w.note, late ? 1 : 0),
    env.DB.prepare('DELETE FROM pro_wait WHERE id = ?1').bind(w.id),
  ]);
  return !late;
}
