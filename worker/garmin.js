/* OVERHUMAN — Garmin Connect (docs/GARMIN.md)

   Two ways in, kept apart on purpose:

   STARTER ACCESS — anyone signed in. OAuth2 with PKCE on Garmin's consent
   page; Garmin then PUSHES summaries (activities, sleep, HRV, stress, daily
   wellness) to our webhooks as the person's watch syncs. Starter has no
   history and no pull. It is capped at about a thousand connected users by
   Garmin, so a slot is taken only while
       active connections + slots offered to the waitlist  <  GARMIN_STARTER_MAX_ACTIVE_USERS
   (900 by default, never above 990), checked when Connect is pressed and
   again, in the same statement that writes the link, when Garmin sends the
   person back. Anyone over the line is put on garmin_waitlist; a slot that
   frees (Disconnect, Garmin's own deregistration, an erased account) is
   offered to the longest-waiting person for 48 hours.

   PERSONAL API — the accounts on GARMIN_PERSONAL_EMAILS only (a secret). Garmin's
   Personal API is one person reading their own data: a key made on Garmin
   Connect Web, exchanged for a 24-hour access token (there is no refresh
   token; a new token is asked for with the key), pull only. It never feeds
   the Starter pipeline and is refused (403) to everyone else on the server,
   whatever the app shows.

   Nothing here is medical: the records are training and recovery signals as
   the watch reports them, with the device named.

   Tokens and the personal key are sealed with AES-GCM (lib/crypto.js) and
   never logged or sent to the phone. A webhook is answered at once (200);
   the summaries are stored, deduplicated, and turned into records after the
   answer (waitUntil) and by the cron for anything left over.            */

import { ageGate } from './age.js';
import { randomHex, sha256Raw, sha256Hex, b64url, sameHex, uid, sealText, openText } from './lib/crypto.js';
import { json } from './lib/http.js';
import { once } from './lib/db.js';
import { notify, L } from './push.js';
import { gwPlanOn, gwPlanForget, gwPlanTake, gwPlanRun, gwPlanRows, gwPlanClean } from './garmin-plan.js';

const now = () => Date.now();
const FLOW_TTL = 10 * 60 * 1000;
const INVITE_HOLD = 48 * 3600 * 1000;
const out = (d, s = 200) => json(d, s);

/* ---------- configuration ---------- */
/* The Personal API's read endpoints, as Garmin's own client calls them
   (github.com/garmin/connect-personal-api-python, client.py). Ranges are
   inclusive calendar dates; stress allows 28 days a call, sleep 31. */
const PERSONAL_PATHS = {
  activities: '/activitylist-service/activities/search/activities?start=0&limit=100&startDate={fromDate}&endDate={toDate}',
  dailies: '/usersummary-service/v2/dailysummaries?startDate={fromDate}&endDate={toDate}',
  sleep: '/sleep-service/sleep/dailySleepSummariesByDate?startDate={fromDate}&endDate={toDate}',
  hrv: '/hrv-service/hrv/daily/{fromDate}/{toDate}',
  stress: '/usersummary-service/stats/stress/daily/{fromDate}/{toDate}',
};
/* The original file of one activity, as Garmin's own client asks for it (download_activity: a ZIP). */
const PERSONAL_FILE = '/download-service/files/activity/';
const PERSONAL_FILE_MAX = 20 * 1024 * 1024;
/* What the pushed summary calls the metres descended and the top speed (m/s). Garmin publishes the names only inside its Developer
   Portal, and none has been seen in a real push, so they are not guessed: until GARMIN_SNOW_FIELDS names them
   ({"down":"…","vmax":"…"}, copied from the portal's page or a recorded push) nothing is read. */
function snowFields(env) {
  try { const f = JSON.parse(env.GARMIN_SNOW_FIELDS || '{}') || {}; return { down: typeof f.down === 'string' ? f.down : '', vmax: typeof f.vmax === 'string' ? f.vmax : '' }; }
  catch (e) { return { down: '', vmax: '' }; }
}
export function garminConfig(env) {
  const cap = Math.max(1, Math.min(990, parseInt(env.GARMIN_STARTER_MAX_ACTIVE_USERS || '900', 10) || 900));
  let paths = PERSONAL_PATHS;
  try { if (env.GARMIN_PERSONAL_PATHS) paths = JSON.parse(env.GARMIN_PERSONAL_PATHS) || {}; } catch (e) { paths = PERSONAL_PATHS; }
  return {
    clientId: env.GARMIN_CLIENT_ID || '', secret: env.GARMIN_CLIENT_SECRET || '',
    key: env.GARMIN_TOKEN_KEY || '', hook: env.GARMIN_WEBHOOK_SECRET || '', cap,
    /* Who may use the Personal API: GARMIN_PERSONAL_EMAILS, comma-separated;
       GARMIN_OWNER_EMAIL, the single address it replaced, still counts when the
       list is not set. The first address is the app's owner (sees the Starter
       capacity). */
    personalEmails: String(env.GARMIN_PERSONAL_EMAILS || env.GARMIN_OWNER_EMAIL || 'hello@overhuman.app').split(',').map(x => x.trim().toLowerCase()).filter(Boolean),
    authUrl: env.GARMIN_AUTH_URL || 'https://connect.garmin.com/oauth2Confirm',
    tokenUrl: env.GARMIN_TOKEN_URL || 'https://diauth.garmin.com/di-oauth2-service/oauth/token',
    api: env.GARMIN_API_BASE || 'https://apis.garmin.com/wellness-api/rest',
    personal: { tokenUrl: env.GARMIN_PERSONAL_TOKEN_URL || 'https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token',
      base: env.GARMIN_PERSONAL_API_BASE || 'https://personal.connectapi.garmin.com', paths },
  };
}
const starterReady = c => !!(c.clientId && c.secret && c.key && c.hook);
const personalReady = c => !!(c.key && c.personal.tokenUrl && c.personal.base && Object.keys(c.personal.paths).length);
/* The one test for the Personal API: the signed-in account's own address,
   which every sign-in here has verified (a code by mail, or Google's verified
   address), is on the list. Each such account has its own key, its own token
   and its own records (garmin_personal and garmin_records by user_id). */
const myEmail = me => String(me && me.email || '').trim().toLowerCase();
export const isGarminPersonal = (env, me) => !!(myEmail(me) && garminConfig(env).personalEmails.includes(myEmail(me)));
const isGarminAdmin = (env, me) => !!(myEmail(me) && garminConfig(env).personalEmails[0] === myEmail(me));

export async function garminTables(env) { return once(env, 'garmin', garminMake); }
async function garminMake(env) {
  /* The same statements as schema.sql, for a database made before them. */
  const ddl = [
    'CREATE TABLE IF NOT EXISTS garmin_connections (user_id TEXT PRIMARY KEY, garmin_user_id TEXT NOT NULL, status TEXT NOT NULL, access_enc TEXT, refresh_enc TEXT, access_exp INTEGER, refresh_exp INTEGER, permissions TEXT, device_name TEXT, last_push_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)',
    'CREATE INDEX IF NOT EXISTS idx_garmin_conn_gid ON garmin_connections(garmin_user_id, status)',
    'CREATE INDEX IF NOT EXISTS idx_garmin_conn_status ON garmin_connections(status)',
    'CREATE TABLE IF NOT EXISTS garmin_oauth_flow (state TEXT PRIMARY KEY, user_id TEXT NOT NULL, verifier TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, used_at INTEGER)',
    'CREATE TABLE IF NOT EXISTS garmin_events (id TEXT PRIMARY KEY, garmin_user_id TEXT NOT NULL, user_id TEXT, kind TEXT NOT NULL, ext_id TEXT NOT NULL, payload_hash TEXT NOT NULL, payload TEXT, received_at INTEGER NOT NULL, processed_at INTEGER, attempts INTEGER NOT NULL DEFAULT 0, error TEXT, UNIQUE (garmin_user_id, kind, ext_id, payload_hash))',
    'CREATE INDEX IF NOT EXISTS idx_garmin_events_todo ON garmin_events(processed_at, received_at)',
    'CREATE TABLE IF NOT EXISTS garmin_records (user_id TEXT NOT NULL, source_type TEXT NOT NULL, kind TEXT NOT NULL, ext_id TEXT NOT NULL, date TEXT, device_name TEXT, data TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (user_id, source_type, kind, ext_id))',
    'CREATE INDEX IF NOT EXISTS idx_garmin_records_since ON garmin_records(user_id, updated_at)',
    'CREATE TABLE IF NOT EXISTS garmin_waitlist (user_id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, invited_at INTEGER)',
    'CREATE INDEX IF NOT EXISTS idx_garmin_wait_order ON garmin_waitlist(invited_at, created_at)',
    'CREATE TABLE IF NOT EXISTS garmin_purges (user_id TEXT PRIMARY KEY, activity_at INTEGER, health_at INTEGER)',
    'CREATE TABLE IF NOT EXISTS garmin_capture (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL, created_at INTEGER NOT NULL)',
    'CREATE INDEX IF NOT EXISTS idx_garmin_capture_user ON garmin_capture(user_id, created_at)',
    'CREATE TABLE IF NOT EXISTS garmin_personal (user_id TEXT PRIMARY KEY, key_enc TEXT NOT NULL, access_enc TEXT, access_exp INTEGER, last_pull_at INTEGER, backoff_until INTEGER, fails INTEGER NOT NULL DEFAULT 0, last_error TEXT, updated_at INTEGER NOT NULL)',
  ];
  await env.DB.batch(ddl.map(s => env.DB.prepare(s)));
}

/* ---------- capacity ---------- */
async function capacity(env, userId) {
  const c = garminConfig(env), t = now();
  const a = await env.DB.prepare("SELECT COUNT(*) AS n FROM garmin_connections WHERE status = 'active' AND user_id <> ?1").bind(userId).first();
  const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM garmin_waitlist WHERE invited_at > ?1 AND user_id <> ?2').bind(t - INVITE_HOLD, userId).first();
  const mine = await env.DB.prepare("SELECT 1 AS x FROM garmin_connections WHERE user_id = ?1 AND status = 'active'").bind(userId).first();
  const used = (a ? a.n : 0) + (r ? r.n : 0);
  return { cap: c.cap, used, mine: !!mine, free: !!mine || used < c.cap };
}
async function waitlistAdd(env, userId) {
  await env.DB.prepare('INSERT OR IGNORE INTO garmin_waitlist (user_id, created_at, invited_at) VALUES (?1, ?2, NULL)').bind(userId, now()).run();
  return waitlistPos(env, userId);
}
async function waitlistPos(env, userId) {
  const me = await env.DB.prepare('SELECT created_at, invited_at FROM garmin_waitlist WHERE user_id = ?1').bind(userId).first();
  if (!me) return null;
  const ahead = await env.DB.prepare('SELECT COUNT(*) AS n FROM garmin_waitlist WHERE invited_at IS NULL AND created_at < ?1').bind(me.created_at).first();
  return { position: (ahead ? ahead.n : 0) + 1, invited: !!(me.invited_at && me.invited_at > now() - INVITE_HOLD) };
}
/* A slot came free: offer it to whoever has waited longest. */
async function inviteNext(env, origin) {
  const c = garminConfig(env), t = now();
  const cap = await capacity(env, '');
  if (cap.used >= c.cap) return null;
  const next = await env.DB.prepare('SELECT user_id FROM garmin_waitlist WHERE invited_at IS NULL OR invited_at <= ?1 ORDER BY created_at LIMIT 1').bind(t - INVITE_HOLD).first();
  if (!next) return null;
  await env.DB.prepare('UPDATE garmin_waitlist SET invited_at = ?1 WHERE user_id = ?2').bind(t, next.user_id).run();
  await notify(env, next.user_id, { kind: 'garmin', title: 'Garmin', body: L('Місце для Garmin звільнилося — можна підключити протягом 48 годин', 'A Garmin slot is open — you can connect within 48 hours'), tag: 'garmin-slot', url: '/?open=garmin' }, origin).catch(() => {});
  return next.user_id;
}

/* ---------- Garmin's endpoints ---------- */
async function tokenCall(c, form) {
  const res = await fetch(c.tokenUrl, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form).toString(), signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw Object.assign(new Error('token ' + res.status), { status: res.status });
  return res.json();
}
async function api(c, token, path, init) {
  return fetch(c.api + path, Object.assign({}, init || {}, { headers: Object.assign({ authorization: 'Bearer ' + token }, (init && init.headers) || {}), signal: AbortSignal.timeout(10000) }));
}
async function storeTokens(env, userId, tk) {
  const c = garminConfig(env), t = now();
  /* only while connected: a renewal that ends after Disconnect writes nothing. → whether it was written */
  const res = await env.DB.prepare("UPDATE garmin_connections SET access_enc = ?1, refresh_enc = ?2, access_exp = ?3, refresh_exp = ?4, updated_at = ?5 WHERE user_id = ?6 AND status = 'active'")
    .bind(await sealText(c.key, tk.access_token), tk.refresh_token ? await sealText(c.key, tk.refresh_token) : null,
      t + Math.max(0, (+tk.expires_in || 86400) - 600) * 1000, t + (+tk.refresh_token_expires_in || 90 * 86400) * 1000, t, userId).run();
  return !!(res.meta && res.meta.changes);
}
/* A working access token for a connection, refreshed when it is near its end. */
async function accessFor(env, conn) {
  const c = garminConfig(env);
  if (conn.access_enc && conn.access_exp > now()) return openText(c.key, conn.access_enc);
  const rt = conn.refresh_enc ? await openText(c.key, conn.refresh_enc) : null;
  if (!rt) return null;
  const tk = await tokenCall(c, { grant_type: 'refresh_token', client_id: c.clientId, client_secret: c.secret, refresh_token: rt });
  return await storeTokens(env, conn.user_id, tk) ? tk.access_token : null;
}
/* Garmin requires this when consent is withdrawn on our side (Disconnect,
   account deletion). Best effort: the local link goes either way. */
async function deregister(env, conn) {
  try { const tk = await accessFor(env, conn); if (tk) await api(garminConfig(env), tk, '/user/registration', { method: 'DELETE' }); }
  catch (e) { console.log('garmin deregister', e && e.message); }
}

/* ---------- connect (Starter) ---------- */
export async function garminConnect(env, url, me) {
  const c = garminConfig(env);
  if (!starterReady(c)) return out({ error: 'garmin.unset' }, 503);
  await garminTables(env);
  const cap = await capacity(env, me.id);
  if (!cap.free) {
    const w = await waitlistAdd(env, me.id);
    return out({ error: 'garmin.full', waitlist: w }, 409);
  }
  const state = randomHex(24), verifier = randomHex(48), t = now();
  await env.DB.prepare('INSERT INTO garmin_oauth_flow (state, user_id, verifier, created_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5)')
    .bind(state, me.id, verifier, t, t + FLOW_TTL).run();
  const q = new URLSearchParams({ response_type: 'code', client_id: c.clientId, code_challenge: b64url(await sha256Raw(verifier)),
    code_challenge_method: 'S256', redirect_uri: url.origin + '/api/integrations/garmin/oauth/callback', state });
  /* The state is also pinned to this browser, for as long as the flow lives:
     the callback links a Garmin account only in the browser that asked, so a
     consent link started by one account and approved in another person's
     browser links nothing. Lax rides along on Garmin's redirect back. */
  const res = out({ url: c.authUrl + '?' + q.toString() });
  res.headers.append('set-cookie', `${GM_STATE_COOKIE}=${state}; Path=/api/integrations/garmin; Max-Age=${Math.round(FLOW_TTL / 1000)}; HttpOnly; Secure; SameSite=Lax`);
  return res;
}
export const GM_STATE_COOKIE = 'oh_gm';
const GM_CLEAR = `${GM_STATE_COOKIE}=; Path=/api/integrations/garmin; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
/* The state from a Cookie header, or ''. */
export function gmStateFromCookie(header) {
  const m = String(header || '').match(new RegExp('(?:^|;\\s*)' + GM_STATE_COOKIE + '=([0-9a-f]{16,128})'));
  return m ? m[1] : '';
}

/* Garmin sends the browser back here. Always a redirect into the app, with
   a word saying how it went; never a page of its own. */
export async function garminCallback(env, url, later, cookieState) {
  /* The pin is spent either way. */
  const back = s => new Response(null, { status: 303, headers: { location: '/?garmin=' + s, 'set-cookie': GM_CLEAR } });
  const c = garminConfig(env);
  if (!starterReady(c)) return back('error');
  await garminTables(env);
  const state = url.searchParams.get('state') || '', code = url.searchParams.get('code') || '';
  if (!state) return back('error');
  /* Not the browser that started this connection: nothing is linked, and the
     flow is left for the browser that did. */
  if (!cookieState || !sameHex(cookieState, state)) return back('expired');
  const flow = await env.DB.prepare('SELECT * FROM garmin_oauth_flow WHERE state = ?1').bind(state).first();
  if (!flow || flow.used_at || flow.expires_at < now()) return back('expired');
  const used = await env.DB.prepare('UPDATE garmin_oauth_flow SET used_at = ?1 WHERE state = ?2 AND used_at IS NULL').bind(now(), state).run();
  if (!used.meta || !used.meta.changes) return back('expired');
  if (!code) return back('denied');                  // the person said no on Garmin's page
  let tk, gid;
  try {
    tk = await tokenCall(c, { grant_type: 'authorization_code', client_id: c.clientId, client_secret: c.secret, code,
      code_verifier: flow.verifier, redirect_uri: url.origin + '/api/integrations/garmin/oauth/callback' });
    const r = await api(c, tk.access_token, '/user/id');
    gid = r.ok ? String((await r.json()).userId || '') : '';
  } catch (e) { console.log('garmin callback', e && e.message); return back('error'); }
  if (!gid) return back('error');
  /* The same Garmin account linked to someone else here: refused, so data
     never lands in two people's apps. */
  const other = await env.DB.prepare("SELECT user_id FROM garmin_connections WHERE garmin_user_id = ?1 AND status = 'active' AND user_id <> ?2").bind(gid, flow.user_id).first();
  if (other) { later(deregisterToken(c, tk.access_token)); return back('taken'); }
  /* The cap, checked again in the statement that writes the link: two people
     coming back at the same moment cannot both take the last slot. */
  const t = now(), cutoff = t - INVITE_HOLD;
  const was = await env.DB.prepare('SELECT garmin_user_id FROM garmin_connections WHERE user_id = ?1').bind(flow.user_id).first();
  const res = await env.DB.prepare(`INSERT INTO garmin_connections (user_id, garmin_user_id, status, created_at, updated_at)
      SELECT ?1, ?2, 'active', ?3, ?3
      WHERE EXISTS (SELECT 1 FROM garmin_connections WHERE user_id = ?1 AND status = 'active')
         OR ((SELECT COUNT(*) FROM garmin_connections WHERE status = 'active' AND user_id <> ?1)
           + (SELECT COUNT(*) FROM garmin_waitlist WHERE invited_at > ?4 AND user_id <> ?1)) < ?5
      ON CONFLICT(user_id) DO UPDATE SET garmin_user_id = excluded.garmin_user_id, status = 'active', updated_at = excluded.updated_at`)
    .bind(flow.user_id, gid, t, cutoff, c.cap).run();
  if (!res.meta || !res.meta.changes) {
    later(deregisterToken(c, tk.access_token));
    await waitlistAdd(env, flow.user_id);
    return back('full');
  }
  if (was && was.garmin_user_id !== gid) await gwPlanForget(env, flow.user_id);      // another Garmin account: its calendar is empty
  await storeTokens(env, flow.user_id, tk);
  await env.DB.prepare('DELETE FROM garmin_waitlist WHERE user_id = ?1').bind(flow.user_id).run();
  later((async () => {
    try { const p = await api(c, tk.access_token, '/user/permissions'); if (p.ok) await env.DB.prepare('UPDATE garmin_connections SET permissions = ?1 WHERE user_id = ?2').bind(JSON.stringify(await p.json()), flow.user_id).run(); } catch (e) {}
  })());
  return back('connected');
}
async function deregisterToken(c, token) { try { await api(c, token, '/user/registration', { method: 'DELETE' }); } catch (e) {} }

/* ---------- consent: what a withdrawal removes ----------
   Garmin's permissions (OAuth2 PKCE spec, user/permissions): ACTIVITY_EXPORT
   covers the activities, HEALTH_EXPORT the day, sleep, HRV and stress
   summaries. A person who takes one back in Garmin Connect, disconnects here
   or deregisters there has the data it covered removed from the server, and
   the time is kept (garmin_purges) so each of their phones removes its own
   copy when it next asks for the status. */
const CAT_OF = { activity: 'activity', daily: 'health', sleep: 'health', hrv: 'health', stress: 'health' };
const PERM_OF = { activity: 'ACTIVITY_EXPORT', health: 'HEALTH_EXPORT' };
const KINDS_OF = { activity: ['activity'], health: ['daily', 'sleep', 'hrv', 'stress'] };
async function purge(env, userId, cats) {
  const t = now(), st = [];
  for (const cat of cats) {
    const ks = KINDS_OF[cat];
    st.push(env.DB.prepare("DELETE FROM garmin_records WHERE user_id = ?1 AND source_type = 'garmin_starter' AND kind IN (" + ks.map((_, i) => '?' + (i + 2)).join(',') + ')').bind(userId, ...ks));
  }
  st.push(env.DB.prepare('INSERT INTO garmin_purges (user_id, activity_at, health_at) VALUES (?1, ?2, ?3) ON CONFLICT(user_id) DO UPDATE SET activity_at = COALESCE(?2, activity_at), health_at = COALESCE(?3, health_at)')
    .bind(userId, cats.includes('activity') ? t : null, cats.includes('health') ? t : null));
  await env.DB.batch(st);
}
/* What a connection may still receive: every category until Garmin has said otherwise. */
const permitted = (conn, cat) => { try { const p = JSON.parse(conn.permissions || 'null'); return !Array.isArray(p) || p.includes(PERM_OF[cat]); } catch (e) { return true; } };

/* ---------- disconnect, and everything that frees a slot ---------- */
async function release(env, userId, origin, opts) {
  const conn = await env.DB.prepare('SELECT * FROM garmin_connections WHERE user_id = ?1').bind(userId).first();
  if (conn && conn.status === 'active' && !(opts && opts.fromGarmin)) await deregister(env, conn);
  await env.DB.batch([
    env.DB.prepare("UPDATE garmin_connections SET status = 'revoked', access_enc = NULL, refresh_enc = NULL, access_exp = NULL, refresh_exp = NULL, updated_at = ?2 WHERE user_id = ?1").bind(userId, now()),
    env.DB.prepare("DELETE FROM garmin_records WHERE user_id = ?1 AND source_type = 'garmin_starter'").bind(userId),
    env.DB.prepare('DELETE FROM garmin_events WHERE user_id = ?1').bind(userId),
  ]);
  await gwPlanForget(env, userId);
  if (conn) await purge(env, userId, ['activity', 'health']);
  if (conn && conn.status === 'active') await inviteNext(env, origin);
}
export async function garminDisconnect(env, url, me) {
  await garminTables(env);
  await release(env, me.id, url.origin);
  return out({ ok: true });
}
/* Account deletion: Garmin is told first, then worker/account.js erases the rows. */
export async function garminForget(env, me, origin) {
  try { await garminTables(env); await release(env, me.id, origin || 'https://overhuman.app'); } catch (e) { console.log('garmin forget', e && e.message); }
}

/* ---------- status, waitlist ---------- */
export async function garminStatus(env, me) {
  const c = garminConfig(env);
  await garminTables(env);
  const conn = await env.DB.prepare('SELECT status, device_name, last_push_at, created_at, permissions FROM garmin_connections WHERE user_id = ?1').bind(me.id).first();
  const cap = await capacity(env, me.id);
  const last = await env.DB.prepare('SELECT MAX(updated_at) AS t FROM garmin_records WHERE user_id = ?1').bind(me.id).first();
  const o = {
    available: starterReady(c), training: gwPlanOn(env),
    connected: conn && conn.status === 'active' ? { since: conn.created_at, device: conn.device_name || null, lastPush: conn.last_push_at || null } : null,
    full: !cap.free, waitlist: await waitlistPos(env, me.id), lastRecord: last && last.t || null,
    purged: await purgedAt(env, me.id),
  };
  if (isGarminPersonal(env, me)) {
    const p = await env.DB.prepare('SELECT last_pull_at, backoff_until, last_error, access_exp FROM garmin_personal WHERE user_id = ?1').bind(me.id).first();
    o.personal = { ready: personalReady(c), key: !!p, lastPull: p && p.last_pull_at || null, backoffUntil: p && p.backoff_until || null, error: p && p.last_error || null,
      capacity: isGarminAdmin(env, me) ? { used: cap.used + (cap.mine ? 1 : 0), cap: c.cap } : null,
      capture: String(env.GARMIN_CAPTURE || '') === '1' ? ((await env.DB.prepare('SELECT COUNT(*) AS n FROM garmin_capture WHERE user_id = ?1').bind(me.id).first()) || {}).n || 0 : null };
  }
  return out(o);
}
async function purgedAt(env, userId) {
  const p = await env.DB.prepare('SELECT activity_at, health_at FROM garmin_purges WHERE user_id = ?1').bind(userId).first();
  return { activity: p && p.activity_at || null, health: p && p.health_at || null };
}
export async function garminWaitlist(env, me, method) {
  await garminTables(env);
  if (method === 'DELETE') { await env.DB.prepare('DELETE FROM garmin_waitlist WHERE user_id = ?1').bind(me.id).run(); return out({ ok: true }); }
  return out({ waitlist: await waitlistAdd(env, me.id) });
}

/* ---------- the app reads its records ---------- */
export async function garminData(env, url, me) {
  await garminTables(env);
  const since = Math.max(0, +url.searchParams.get('since') || 0);
  const { results } = await env.DB.prepare('SELECT source_type, kind, ext_id, date, device_name, data, updated_at FROM garmin_records WHERE user_id = ?1 AND updated_at > ?2 ORDER BY updated_at LIMIT 500')
    .bind(me.id, since).all();
  const rows = (results || []).map(r => { const data = JSON.parse(r.data); if (data) delete data.bbm;   // the curve stays here: bbWakeFor / bbFollow read it
    return { source: r.source_type, kind: r.kind, ext: r.ext_id, date: r.date, device: r.device_name, data, at: r.updated_at }; });
  return out({ records: rows, next: rows.length ? rows[rows.length - 1].at : since, more: rows.length === 500 });
}

/* ---------- webhooks (Starter push) ----------
   /api/integrations/garmin/webhooks/<GARMIN_WEBHOOK_SECRET>/<kind>. Garmin
   does not sign its pushes, so the secret in the path is what tells a push
   from anybody else's POST; it is compared in constant time. Whatever the
   body holds, the answer is 200 at once: an error here would only make
   Garmin send it again. */
const PUSH_KINDS = { activities: 'activity', dailies: 'daily', sleeps: 'sleep', hrv: 'hrv', stressDetails: 'stress', stress: 'stress',
  deregistrations: 'dereg', userPermissionsChange: 'perm', permissions: 'perm' };
export async function garminWebhook(env, secret, body, later) {
  const c = garminConfig(env);
  if (!c.hook || !sameHex(await sha256Hex(secret), await sha256Hex(c.hook))) return new Response(null, { status: 404 });
  await garminTables(env);
  const t = now(), rows = [];
  for (const key of Object.keys(body || {})) {
    const kind = PUSH_KINDS[key]; if (!kind || !Array.isArray(body[key])) continue;
    for (const it of body[key].slice(0, 1000)) {
      if (!it || typeof it !== 'object' || !it.userId) continue;
      const ext = String(it.summaryId || it.activityId || (kind + ':' + (it.calendarDate || it.startTimeInSeconds || t))).slice(0, 120);
      const text = JSON.stringify(it);
      rows.push(env.DB.prepare('INSERT OR IGNORE INTO garmin_events (id, garmin_user_id, kind, ext_id, payload_hash, payload, received_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)')
        .bind(uid(), String(it.userId).slice(0, 80), kind, ext, await sha256Hex(text), text, t));
    }
  }
  for (let i = 0; i < rows.length; i += 50) await env.DB.batch(rows.slice(i, i + 50));
  if (rows.length) later(garminProcess(env, 'https://overhuman.app').catch(e => console.log('garmin process', e && e.message)));
  return new Response(null, { status: 200 });
}

/* ---------- turning pushes into records ---------- */
const TYPE = { RUNNING: 'run', TRAIL_RUNNING: 'run', TRACK_RUNNING: 'run', STREET_RUNNING: 'run', VIRTUAL_RUN: 'run', TREADMILL_RUNNING: 'treadmill', INDOOR_RUNNING: 'treadmill',
  CYCLING: 'bike', ROAD_BIKING: 'bike', MOUNTAIN_BIKING: 'bike', GRAVEL_CYCLING: 'bike', INDOOR_CYCLING: 'spin', VIRTUAL_RIDE: 'spin',
  LAP_SWIMMING: 'swim', OPEN_WATER_SWIMMING: 'swim', SWIMMING: 'swim', HIKING: 'hike', WALKING: 'walk',
  RESORT_SKIING_SNOWBOARDING: 'ski', RESORT_SKIING: 'ski', CROSS_COUNTRY_SKIING: 'ski', BACKCOUNTRY_SKIING: 'ski', SNOWBOARDING: 'snowboard',
  STRENGTH_TRAINING: 'strength', FITNESS_EQUIPMENT: 'other',
  /* The rest of what the archive reader knows (GARMIN_TYPE, domain/garmin.js): read here as 'other',
     the same walk was a walk or "other" by which of the two arrived first (audit G5, 15 Dec). */
  ULTRA_RUN: 'run', CYCLOCROSS: 'bike', E_BIKE_FITNESS: 'bike', E_BIKE_MOUNTAIN: 'bike', BMX: 'bike', RECUMBENT_CYCLING: 'bike',
  MOUNTAINEERING: 'hike', CASUAL_WALKING: 'walk', SPEED_WALKING: 'walk',
  RESORT_SNOWBOARDING: 'snowboard', BACKCOUNTRY_SNOWBOARDING: 'snowboard',
  RESORT_SKIING_SNOWBOARDING_WS: 'ski', CROSS_COUNTRY_SKIING_WS: 'ski', SKATE_SKIING_WS: 'ski' };
const num = (v, d) => { v = +v; if (!isFinite(v)) return undefined; const k = Math.pow(10, d || 0); return Math.round(v * k) / k; };
const localIso = (sec, off) => { const v = (+sec + (+off || 0)) * 1000; return isFinite(v) && sec ? new Date(v).toISOString() : null; };
const clean = o => { Object.keys(o).forEach(k => { if (o[k] === undefined || o[k] === null || (typeof o[k] === 'number' && !isFinite(o[k]))) delete o[k]; }); return o; };

/* One summary → {kind, ext, date, device, data} in the app's own field names
   (the same ones domain/garmin.js gives an archive import), or null. Accepts
   the Health API's names; the Personal API's are mapped to them first. */
export function garminNormalize(kind, it, snow) {
  if (!it || typeof it !== 'object') return null;
  const device = it.deviceName ? String(it.deviceName).slice(0, 60) : null;
  if (kind === 'activity') {
    const t = String(it.activityType || '').toUpperCase();
    if (/^(BREATHWORK|MEDITATION|SLEEP|GOLF|DRIVING|MOTORCYCLING|FLYING|TRANSITION|MULTI_SPORT)/.test(t)) return null;
    const iso = localIso(it.startTimeInSeconds, it.startTimeOffsetInSeconds); if (!iso) return null;
    const type = TYPE[t] || 'other', id = String(it.activityId || it.summaryId || '');
    if (!id) return null;
    const hill = snow && (type === 'snowboard' || type === 'ski' && !/CROSS_COUNTRY|SKATE/.test(t)), own = k => hill && snow[k] ? +it[snow[k]] : 0;
    return { kind, ext: 'garmin:' + id, date: iso.slice(0, 10), device, data: clean({ type, date: iso.slice(0, 10), t: iso.slice(11, 16), ext: 'garmin:' + id, gtype: t.toLowerCase(),
      name: it.activityName ? String(it.activityName).slice(0, 60) : undefined, dur: num((+it.durationInSeconds || 0) / 60, 1) || undefined,
      dist: type === 'strength' ? undefined : (num((+it.distanceInMeters || 0) / 1000, 2) || undefined), elev: num(it.totalElevationGainInMeters, 0), down: num(own('down'), 0) || undefined, vmax: num(own('vmax') * 3.6, 1) || undefined,
      hr: num(it.averageHeartRateInBeatsPerMinute, 0), hrMax: num(it.maxHeartRateInBeatsPerMinute, 0),
      /* Which kind of energy, set here where it arrives (audit F4): the Health API names its field
         activeKilocalories — above rest — so it is akcal and never kcal, which the app reads as a total
         and takes the resting part off (domain/energy.js). Written into kcal it overwrote the archive's
         total for the same ride and lost the resting energy twice. Connect's own "calories" (the
         Personal API, the same field the archive export carries) is stored as the archive stores it. */
      akcal: num(it.activeKilocalories, 0), kcal: num(it.calories, 0) }) };
  }
  const date = String(it.calendarDate || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const ext = kind + ':' + date;
  if (kind === 'daily') {
    const im = (+it.moderateIntensityDurationInSeconds || 0) / 60 + 2 * (+it.vigorousIntensityDurationInSeconds || 0) / 60;
    return { kind, ext, date, device, data: clean({ rhr: num(it.restingHeartRateInBeatsPerMinute, 0), steps: num(it.steps, 0), akcal: num(it.activeKilocalories, 0),
      stress: it.averageStressLevel >= 0 ? num(it.averageStressLevel, 0) : undefined, im: im ? Math.round(im) : undefined }) };
  }
  if (kind === 'sleep') {
    const m = x => Math.round((+x || 0) / 60);
    const sl = { deep: m(it.deepSleepDurationInSeconds), light: m(it.lightSleepDurationInSeconds), rem: m(it.remSleepInSeconds), awake: m(it.awakeDurationInSeconds) };
    sl.total = sl.deep + sl.light + sl.rem;
    const sc = it.overallSleepScore && it.overallSleepScore.value; if (sc != null) sl.score = +sc;
    if (it.startTimeInSeconds) { sl.s = +it.startTimeInSeconds; if (it.durationInSeconds) sl.e = +it.startTimeInSeconds + +it.durationInSeconds; }
    /* The clock the watch was on: night.js stays silent for 48 h after it moves. */
    if (it.startTimeOffsetInSeconds != null && isFinite(+it.startTimeOffsetInSeconds)) sl.o = +it.startTimeOffsetInSeconds;
    return sl.total > 0 ? { kind, ext, date, device, data: { sleep: sl } } : null;
  }
  if (kind === 'hrv') { const v = num(it.lastNightAvg, 0); return v ? { kind, ext, date, device, data: { hrv: v } } : null; }
  if (kind === 'stress') {
    const vals = Object.values(it.bodyBatteryValuesTimeOffsetMap || {}).map(Number).filter(isFinite);
    const d = clean({ stress: it.averageStressLevel >= 0 ? num(it.averageStressLevel, 0) : undefined });
    if (vals.length) d.bb = { hi: Math.max(...vals), lo: Math.min(...vals) };
    /* The curve itself, kept on the server only (garminData leaves it out):
       Body Battery on waking is its value at the end of the night, and the
       night comes in its own push, before or after this one (bbWakeFor, bbFollow). */
    const t0 = +it.startTimeInSeconds;
    if (vals.length && t0) d.bbm = Object.entries(it.bodyBatteryValuesTimeOffsetMap).map(([k, v]) => [t0 + +k, +v])
      .filter(p => isFinite(p[0]) && isFinite(p[1])).sort((a, b) => a[0] - b[0]);
    return Object.keys(d).length ? { kind, ext, date, device, data: d } : null;
  }
  return null;
}
/* Body Battery on waking, as the archive's SLEEPEND: the last reading taken
   during the night (from its start to its end). None in the night: none. */
export function bbWakeOf(bbm, sleep) {
  if (!Array.isArray(bbm) || !sleep || !sleep.s || !sleep.e) return undefined;
  let w;
  for (const [t, v] of bbm) if (t >= sleep.s && t <= sleep.e) w = v;
  return w;
}
/* A night and a day's Body Battery arrive as two pushes, in either order.
   The day's push takes the waking value with it (bbWakeFor, before it is
   written); a night that comes later writes it onto the day's record
   (bbFollow). Either way it then travels to the app with a new time. */
async function bbRows(env, userId, source, date) {
  const { results } = await env.DB.prepare("SELECT kind, data, updated_at FROM garmin_records WHERE user_id = ?1 AND source_type = ?2 AND kind IN ('sleep','stress') AND ext_id IN (?3, ?4)")
    .bind(userId, source, 'sleep:' + date, 'stress:' + date).all();
  const row = k => { const r = (results || []).find(x => x.kind === k); return r ? { data: JSON.parse(r.data) || {}, raw: r.data, at: r.updated_at } : null; };
  return { sleep: row('sleep'), stress: row('stress') };
}
/* A day's push: the waking value from its own curve and the stored night. A
   curve with no reading inside the night (the watch off, a gap) keeps the
   waking value the record already had, rather than wiping it. */
async function bbWakeFor(env, userId, source, r) {
  if (!r.data.bb) return;
  const { sleep, stress } = await bbRows(env, userId, source, r.date);
  let w = sleep ? bbWakeOf(r.data.bbm, sleep.data.sleep) : undefined;
  if (w == null && stress && stress.data.bb && stress.data.bb.wake != null) w = stress.data.bb.wake;
  if (w != null) r.data.bb.wake = w;
}
/* A night's push: only the waking value is written, and only if the day's
   record is still the one read — a newer push of the day in between wins. */
async function bbFollow(env, userId, source, date) {
  const { sleep, stress } = await bbRows(env, userId, source, date);
  if (!sleep || !stress || !stress.data.bb) return;
  const w = bbWakeOf(stress.data.bbm, sleep.data.sleep);
  if (w == null || stress.data.bb.wake === w) return;
  await env.DB.prepare("UPDATE garmin_records SET data = json_set(data, '$.bb.wake', ?1), updated_at = ?2 WHERE user_id = ?3 AND source_type = ?4 AND kind = 'stress' AND ext_id = ?5 AND updated_at = ?6 AND data = ?7")
    .bind(w, now(), userId, source, 'stress:' + date, stress.at, stress.raw).run();
}
async function putRecord(env, userId, source, r) {
  await env.DB.prepare(`INSERT INTO garmin_records (user_id, source_type, kind, ext_id, date, device_name, data, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
    ON CONFLICT(user_id, source_type, kind, ext_id) DO UPDATE SET date = excluded.date, device_name = COALESCE(excluded.device_name, garmin_records.device_name), data = excluded.data, updated_at = excluded.updated_at`)
    .bind(userId, source, r.kind, r.ext, r.date, r.device, JSON.stringify(r.data), now()).run();
}
/* Up to 200 waiting events. Called after each webhook answer and by the cron. */
export async function garminProcess(env, origin) {
  await garminTables(env);
  const { results } = await env.DB.prepare('SELECT * FROM garmin_events WHERE processed_at IS NULL AND attempts < 5 ORDER BY received_at LIMIT 200').all();
  for (const ev of results || []) {
    try {
      await env.DB.prepare('UPDATE garmin_events SET attempts = attempts + 1 WHERE id = ?1').bind(ev.id).run();
      const it = JSON.parse(ev.payload || '{}');
      const conn = await env.DB.prepare("SELECT user_id, permissions FROM garmin_connections WHERE garmin_user_id = ?1 AND status = 'active'").bind(ev.garmin_user_id).first();
      /* 18 and over (worker/age.js): a stopped account takes in nothing. */
      const open = conn && await ageGate(env, conn.user_id) !== 'age.under18';
      if (open) await capture(env, conn.user_id, ev.kind, it);
      if (ev.kind === 'dereg') { if (conn) await release(env, conn.user_id, origin, { fromGarmin: true }); }
      else if (ev.kind === 'perm') {
        if (conn) {
          const perms = Array.isArray(it.permissions) ? it.permissions.map(String) : [];
          await env.DB.prepare('UPDATE garmin_connections SET permissions = ?1, updated_at = ?2 WHERE user_id = ?3').bind(JSON.stringify(perms), now(), conn.user_id).run();
          const gone = Object.keys(PERM_OF).filter(cat => !perms.includes(PERM_OF[cat]));
          if (gone.length) await purge(env, conn.user_id, gone);
        }
      }
      else if (open && CAT_OF[ev.kind] && permitted(conn, CAT_OF[ev.kind])) {
        const r = garminNormalize(ev.kind, it, snowFields(env));
        if (r) {
          if (r.kind === 'stress') await bbWakeFor(env, conn.user_id, 'garmin_starter', r);
          await putRecord(env, conn.user_id, 'garmin_starter', r);
          if (r.kind === 'sleep') await bbFollow(env, conn.user_id, 'garmin_starter', r.date);
          await env.DB.prepare('UPDATE garmin_connections SET last_push_at = ?1, device_name = COALESCE(?2, device_name) WHERE user_id = ?3').bind(now(), r.device, conn.user_id).run();
        }
      }
      /* Done: the payload goes. A push for someone not connected is dropped. */
      await env.DB.prepare('UPDATE garmin_events SET processed_at = ?1, user_id = ?2, payload = NULL, error = NULL WHERE id = ?3').bind(now(), conn ? conn.user_id : null, ev.id).run();
    } catch (e) {
      await env.DB.prepare('UPDATE garmin_events SET error = ?1 WHERE id = ?2').bind(String(e && e.message || e).slice(0, 200), ev.id).run();
    }
  }
  /* A week is long enough to drop a resent copy; then the log goes. */
  await env.DB.prepare('DELETE FROM garmin_events WHERE processed_at IS NOT NULL AND processed_at < ?1').bind(now() - 7 * 86400 * 1000).run();
}

/* ---------- recording a Personal API account's own pushes (GARMIN_CAPTURE=1) ----------
   Garmin publishes its summary formats only inside the Developer Portal, so
   the tests' payloads stay invented until real ones are recorded. With
   GARMIN_CAPTURE=1 the OWN pushes of the accounts on GARMIN_PERSONAL_EMAILS (nobody else's) are kept here,
   de-identified — the Garmin user id becomes a marker, tokens, callback URLs
   and coordinates are dropped, ids are replaced by a hash — at most 60, for
   14 days, for test/fixtures/garmin-push/ (its README says how). */
const ARRAY_OF = { activity: 'activities', daily: 'dailies', sleep: 'sleeps', hrv: 'hrv', stress: 'stressDetails', perm: 'userPermissionsChange', dereg: 'deregistrations' };
async function deid(v, key) {
  if (Array.isArray(v)) { const o = []; for (const x of v) o.push(await deid(x)); return o; }
  if (v && typeof v === 'object') {
    const o = {};
    for (const k of Object.keys(v)) {
      if (/token|callback|latitude|longitude|polyline|samples/i.test(k)) continue;
      if (k === 'userId') { o[k] = 'GARMIN_USER'; continue; }
      if (k === 'summaryId' || k === 'activityId' || k === 'parentSummaryId') { o[k] = (typeof v[k] === 'number' ? 'n' : 's') + (await sha256Hex(String(v[k]))).slice(0, 10); continue; }
      o[k] = await deid(v[k], k);
    }
    return o;
  }
  return v;
}
async function capture(env, userId, kind, it) {
  if (String(env.GARMIN_CAPTURE || '') !== '1') return;
  const u = await env.DB.prepare('SELECT email FROM users WHERE id = ?1').bind(userId).first();
  if (!isGarminPersonal(env, { email: u && u.email })) return;
  const t = now();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO garmin_capture (id, user_id, kind, payload, created_at) VALUES (?1, ?2, ?3, ?4, ?5)').bind(uid(), userId, kind, JSON.stringify(await deid(it)), t),
    env.DB.prepare('DELETE FROM garmin_capture WHERE user_id = ?1 AND (created_at < ?2 OR id NOT IN (SELECT id FROM garmin_capture WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 60))').bind(userId, t - 14 * 86400 * 1000),
  ]);
}
/* GET: the recorded pushes, each as the body Garmin sent ({activities:[…]}); DELETE: forget them. */
export async function garminCapture(env, me, method) {
  const no = personalOnly(env, me); if (no) return no;
  await garminTables(env);
  if (method === 'DELETE') { await env.DB.prepare('DELETE FROM garmin_capture WHERE user_id = ?1').bind(me.id).run(); return out({ ok: true }); }
  const { results } = await env.DB.prepare('SELECT kind, payload, created_at FROM garmin_capture WHERE user_id = ?1 ORDER BY created_at, kind').bind(me.id).all();
  return out({ pushes: (results || []).map(r => ({ kind: r.kind, at: r.created_at, body: { [ARRAY_OF[r.kind] || r.kind]: [JSON.parse(r.payload)] } })) });
}

/* ---------- workouts to the watch (Training API) ----------
   The app builds each workout as FIT workout steps (public/js/domain/garmin-workout.js): a gym day, a ride, a run, a
   swim. The queue that carries them, with changes, removals and repeated tries, is worker/garmin-plan.js; Garmin's own
   request, documented only in the Garmin Developer Portal, has one marked place there (GW_API) and is not written yet.
   Until it is and GARMIN_TRAINING_ON is "1", a request is checked in full and refused honestly (503 garmin.training_off):
   nothing is stored and nothing goes to Garmin. */
const GW_LIMIT = { workouts: 60, steps: 100, name: 60, key: 80 };
const GW_SPORTS = ['', 'gym', 'bike', 'run', 'swim'];
const GW_NUMS = ['messageIndex', 'intensity', 'durationType', 'durationValue', 'targetType', 'targetValue', 'customTargetValueLow', 'customTargetValueHigh',
  'secondaryTargetType', 'secondaryTargetValue', 'secondaryCustomTargetValueLow', 'secondaryCustomTargetValueHigh', 'exerciseCategory', 'exerciseName', 'exerciseWeight', 'equipment'];
const GW_REPEAT_STEP = 6;                                              // FIT durationType "repeat until steps complete"
const gwDay = d => typeof d === 'string' && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d);
/* Only what was checked goes on. */
const gwClean = ws => ws.map(w => ({ key: w.key, name: w.name, date: w.date || null, sport: w.sport || '', steps: w.steps.map(st => {
  const o = {}; if (st.wktStepName != null) o.wktStepName = st.wktStepName;
  for (const k of GW_NUMS) if (st[k] != null) o[k] = st[k];
  return o;
}) }));
function gwCheck(body) {
  const ws = body && body.workouts;
  if (body && body.whole != null && !gwDay(body.whole)) return 'whole';
  /* an empty list is an answer only when it is the whole calendar: "nothing is planned any more" */
  if (!Array.isArray(ws) || (!ws.length && !body.whole) || ws.length > GW_LIMIT.workouts) return 'workouts';
  const keys = new Set();
  for (const w of ws) {
    if (!w || typeof w !== 'object') return 'workout';
    if (typeof w.key !== 'string' || !w.key || w.key.length > GW_LIMIT.key || keys.has(w.key)) return 'key';
    keys.add(w.key);
    if (typeof w.name !== 'string' || w.name.length > GW_LIMIT.name) return 'name';
    if (w.date != null && !gwDay(w.date)) return 'date';
    if (w.sport != null && !GW_SPORTS.includes(w.sport)) return 'sport';
    if (!Array.isArray(w.steps) || !w.steps.length || w.steps.length > GW_LIMIT.steps) return 'steps';
    for (const [i, st] of w.steps.entries()) {
      if (!st || typeof st !== 'object') return 'step';
      for (const k of GW_NUMS)
        if (st[k] != null && !(typeof st[k] === 'number' && isFinite(st[k]) && st[k] >= 0 && st[k] < 1e8)) return 'step.' + k;
      if (st.customTargetValueLow > st.customTargetValueHigh) return 'step.customTargetValueLow';
      if (st.secondaryCustomTargetValueLow > st.secondaryCustomTargetValueHigh) return 'step.secondaryCustomTargetValueLow';
      /* a repeat goes back to a step before it, at least twice */
      if (st.durationType === GW_REPEAT_STEP && !(st.durationValue < i && st.targetValue >= 2)) return 'step.repeat';
      if (st.wktStepName != null && (typeof st.wktStepName !== 'string' || st.wktStepName.length > 50)) return 'step.name';
    }
  }
  return null;
}
/* A token for the queue; `fresh` after Garmin refused the last one. null: not connected any more. */
const gwAccess = env => async (userId, fresh) => {
  const conn = await env.DB.prepare("SELECT * FROM garmin_connections WHERE user_id = ?1 AND status = 'active'").bind(userId).first();
  if (!conn) return null;
  if (fresh) conn.access_exp = 0;
  return accessFor(env, conn);
};
async function gwMay(env, me) {
  const off = () => out({ error: 'garmin.training_off' }, 503);
  if (String(env.GARMIN_TRAINING_ON || '') !== '1') return off();
  await garminTables(env);
  const conn = await env.DB.prepare("SELECT permissions FROM garmin_connections WHERE user_id = ?1 AND status = 'active'").bind(me.id).first();
  if (!conn) return out({ error: 'garmin.not_connected' }, 409);
  let perms = null; try { perms = JSON.parse(conn.permissions || 'null'); } catch (e) {}
  if (Array.isArray(perms) && !perms.includes('WORKOUT_IMPORT')) return out({ error: 'garmin.no_workout_permission' }, 403);
  return gwPlanOn(env) ? null : off();                                 // switched on before Garmin's request was written
}
/* POST {workouts:[{key, name, date, sport, steps}], whole?: 'yyyy-mm-dd', again?} → {rows:[{key, date, state, error}]}.
   The queue is written before the answer, so what was accepted is not lost; it is sent after it. GET: the rows alone. */
export async function garminWorkouts(env, me, body, later) {
  const bad = gwCheck(body); if (bad) return out({ error: 'garmin.bad_workout', field: bad }, 400);
  const no = await gwMay(env, me); if (no) return no;
  const took = await gwPlanTake(env, me.id, gwClean(body.workouts), { whole: body.whole || null, again: body.again === true });
  if (!took) return out({ error: 'garmin.bad_workout', field: 'workouts' }, 400);
  const run = gwPlanRun(env, me.id, gwAccess(env)).catch(e => console.log('garmin workouts', e && e.message));
  if (later) later(run); else await run;
  return out({ rows: await gwPlanRows(env, me.id) });
}
export async function garminWorkoutRows(env, me) { return await gwMay(env, me) || out({ rows: await gwPlanRows(env, me.id) }); }

/* ---------- the Personal API (accounts on GARMIN_PERSONAL_EMAILS) ---------- */
function personalOnly(env, me) { return isGarminPersonal(env, me) ? null : out({ error: 'garmin.personal' }, 403); }
export async function garminPersonalKey(env, me, method, body) {
  const no = personalOnly(env, me); if (no) return no;
  const c = garminConfig(env);
  await garminTables(env);
  if (method === 'DELETE') { await env.DB.prepare('DELETE FROM garmin_personal WHERE user_id = ?1').bind(me.id).run(); await env.DB.prepare("DELETE FROM garmin_records WHERE user_id = ?1 AND source_type = 'garmin_personal'").bind(me.id).run(); return out({ ok: true }); }
  const key = typeof body.key === 'string' ? body.key.trim() : '';
  if (key.length < 16 || key.length > 4000) return out({ error: 'garmin.key' }, 400);
  if (!c.key) return out({ error: 'garmin.unset' }, 503);
  await env.DB.prepare(`INSERT INTO garmin_personal (user_id, key_enc, updated_at) VALUES (?1, ?2, ?3)
    ON CONFLICT(user_id) DO UPDATE SET key_enc = excluded.key_enc, access_enc = NULL, access_exp = NULL, fails = 0, last_error = NULL, backoff_until = NULL, updated_at = excluded.updated_at`)
    .bind(me.id, await sealText(c.key, key), now()).run();
  return out({ ok: true });
}
/* The key is exchanged for a 24-hour access token; there is no refresh token,
   so a new token is asked for with the key when the old one is near its end. */
async function personalAccess(env, row) {
  const c = garminConfig(env);
  if (row.access_enc && row.access_exp > now()) return openText(c.key, row.access_enc);
  const key = await openText(c.key, row.key_enc); if (!key) throw Object.assign(new Error('key unreadable'), { code: 'key' });
  /* Garmin's Personal API page: POST with the key as 'Authorization: ApiKey <key>', no body. */
  const res = await fetch(c.personal.tokenUrl, { method: 'POST', headers: { authorization: 'ApiKey ' + key }, signal: AbortSignal.timeout(10000) });
  if (res.status === 429) throw Object.assign(new Error('429'), { code: 429, retry: +res.headers.get('retry-after') || 0 });
  if (!res.ok) throw Object.assign(new Error('token ' + res.status), { code: res.status });
  /* Garmin answers with the token itself as plain text, a JWT whose exp says
     when it ends (Garmin's client, auth.py); JSON is read too, in case. */
  const text = (await res.text()).trim();
  let access = text, exp = 0;
  if (text[0] === '{') { try { const tk = JSON.parse(text); access = tk.access_token || tk.accessToken || ''; exp = +tk.expires_in ? now() / 1000 + +tk.expires_in : 0; } catch (e) { access = ''; } }
  if (!access) throw new Error('no token');
  if (!exp) { try { const p = access.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); exp = +JSON.parse(atob(p + '='.repeat((4 - p.length % 4) % 4))).exp || 0; } catch (e) { exp = 0; } }
  if (!exp) exp = now() / 1000 + 86400;
  await env.DB.prepare('UPDATE garmin_personal SET access_enc = ?1, access_exp = ?2 WHERE user_id = ?3')
    .bind(await sealText(c.key, access), Math.max(now() + 60000, exp * 1000 - 3600000), row.user_id).run();
  return access;
}
/* The Personal API speaks Garmin Connect's own format, not the Health API's
   that the pushes use: the list may be bare or inside an object. */
function personalItems(data) {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== 'object') return [];
  const arr = Object.values(data).find(Array.isArray);
  if (arr) return arr;
  return data.dailySleepDTO ? [data] : [];
}
const sec = ms => +ms ? Math.round(+ms / 1000) : undefined;
/* One Connect-format record in the Health API's field names, so one
   normalizer reads both. A record already in those names passes as it is. */
export function fromConnect(kind, it) {
  if (!it || typeof it !== 'object') return it;
  if (kind === 'activity') {
    if (it.startTimeInSeconds) return it;
    const typeKey = it.activityType && typeof it.activityType === 'object' ? it.activityType.typeKey : it.activityType;
    const loc = String(it.startTimeLocal || ''), gmt = String(it.startTimeGMT || '');
    const tl = Date.parse(loc.replace(' ', 'T') + 'Z'), tg = Date.parse(gmt.replace(' ', 'T') + 'Z');
    if (!isFinite(tl)) return null;
    return { activityId: it.activityId, activityName: it.activityName, activityType: String(typeKey || '').toUpperCase(),
      startTimeInSeconds: Math.round((isFinite(tg) ? tg : tl) / 1000), startTimeOffsetInSeconds: isFinite(tg) ? Math.round((tl - tg) / 1000) : 0,
      durationInSeconds: it.duration, distanceInMeters: it.distance, totalElevationGainInMeters: it.elevationGain,
      averageHeartRateInBeatsPerMinute: it.averageHR, maxHeartRateInBeatsPerMinute: it.maxHR, calories: it.calories,
      deviceName: it.deviceName || undefined };
  }
  const s = it.dailySleepDTO || it;
  if (kind === 'sleep') {
    if (s.deepSleepDurationInSeconds != null) return s;
    const sc = s.sleepScores && s.sleepScores.overall ? s.sleepScores.overall.value : undefined;
    const st = sec(s.sleepStartTimestampGMT), en = sec(s.sleepEndTimestampGMT);
    return { calendarDate: s.calendarDate, deepSleepDurationInSeconds: s.deepSleepSeconds, lightSleepDurationInSeconds: s.lightSleepSeconds,
      remSleepInSeconds: s.remSleepSeconds, awakeDurationInSeconds: s.awakeSleepSeconds, overallSleepScore: sc != null ? { value: sc } : undefined,
      startTimeInSeconds: st, durationInSeconds: st && en ? en - st : undefined };
  }
  if (kind === 'daily') {
    if (it.restingHeartRateInBeatsPerMinute != null || it.steps != null) return it;
    const pick = (...v) => v.find(x => x != null && isFinite(+x));
    const mv = it.movement || {}, hr = it.heartRate || {}, st = it.stress || {}, en = it.energy || it.calories || {};
    return { calendarDate: it.calendarDate, steps: pick(it.totalSteps, mv.steps, mv.totalSteps),
      restingHeartRateInBeatsPerMinute: pick(it.restingHeartRate, hr.restingValue, hr.resting, hr.restingHeartRate),
      activeKilocalories: pick(it.activeKilocalories, en.active, en.activeKilocalories),
      averageStressLevel: pick(it.averageStressLevel, st.averageLevel, st.avgLevel, st.overall),
      moderateIntensityDurationInSeconds: pick(it.moderateIntensityMinutes * 60), vigorousIntensityDurationInSeconds: pick(it.vigorousIntensityMinutes * 60) };
  }
  if (kind === 'stress') {
    if (it.averageStressLevel != null) return it;
    const v = it.values || {};
    const lvl = [v.overallStressLevel, v.avgStressLevel, v.averageStressLevel, it.overallStressLevel, it.avgStressLevel].find(x => x != null && isFinite(+x));
    return { calendarDate: it.calendarDate, averageStressLevel: lvl };
  }
  return it;                                               // hrv: lastNightAvg and calendarDate, the same names
}
const PERSONAL_KIND = { activities: 'activity', dailies: 'daily', sleep: 'sleep', hrv: 'hrv', stress: 'stress' };
export async function garminPersonalPull(env, me, body) {
  const no = personalOnly(env, me); if (no) return no;
  const c = garminConfig(env);
  if (!personalReady(c)) return out({ error: 'garmin.personalUnset' }, 503);
  await garminTables(env);
  const row = await env.DB.prepare('SELECT * FROM garmin_personal WHERE user_id = ?1').bind(me.id).first();
  if (!row) return out({ error: 'garmin.noKey' }, 409);
  if (row.backoff_until && row.backoff_until > now()) return out({ error: 'garmin.backoff', retryAt: row.backoff_until }, 429);
  const days = Math.max(1, Math.min(28, parseInt(body.days, 10) || 7));
  const to = Math.floor(now() / 1000), from = to - days * 86400;
  const dates = { from, to, fromDate: new Date(from * 1000).toISOString().slice(0, 10), toDate: new Date(to * 1000).toISOString().slice(0, 10) };
  let n = 0;
  const got = {}, bad = [];
  try {
    const token = await personalAccess(env, row);
    for (const k of Object.keys(PERSONAL_KIND)) {
      const tpl = c.personal.paths[k]; if (!tpl) continue;
      const path = String(tpl).replace(/{(from|to|fromDate|toDate)}/g, (_, x) => dates[x]);
      const res = await fetch(c.personal.base + path, { headers: { authorization: 'Bearer ' + token, accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
      if (res.status === 429) throw Object.assign(new Error('429'), { code: 429, retry: +res.headers.get('retry-after') || 0 });
      if (res.status === 401) throw Object.assign(new Error('401'), { code: 401 });
      /* One kind Garmin refuses (a permission not granted, a device that does
         not measure it) does not cost the others. */
      if (!res.ok) { bad.push(k + ' ' + res.status); continue; }
      const text = await res.text(); if (!text.trim()) { got[k] = 0; continue; }
      got[k] = 0;
      for (const it of personalItems(JSON.parse(text)).slice(0, 2000)) {
        const r = garminNormalize(PERSONAL_KIND[k], fromConnect(PERSONAL_KIND[k], it));
        if (r) { await putRecord(env, me.id, 'garmin_personal', r); n++; got[k]++; }
      }
    }
    await env.DB.prepare('UPDATE garmin_personal SET last_pull_at = ?1, fails = 0, last_error = ?2, backoff_until = NULL WHERE user_id = ?3').bind(now(), bad.length ? bad.join(', ').slice(0, 120) : null, me.id).run();
    return out({ ok: true, records: n, days, kinds: got, refused: bad });
  } catch (e) {
    /* 429: wait as Garmin says, else 15 minutes doubling to a day. */
    const fails = (row.fails || 0) + 1;
    const wait = e.code === 429 ? (e.retry ? e.retry * 1000 : Math.min(86400000, 15 * 60000 * Math.pow(2, fails - 1))) : (fails >= 3 ? 3600000 : 0);
    await env.DB.prepare('UPDATE garmin_personal SET fails = ?1, last_error = ?2, backoff_until = ?3, access_enc = CASE WHEN ?4 = 401 THEN NULL ELSE access_enc END WHERE user_id = ?5')
      .bind(fails, String(e.message || e).slice(0, 120), wait ? now() + wait : null, e.code || 0, me.id).run();
    return out({ error: e.code === 429 ? 'garmin.backoff' : 'garmin.pull', retryAt: wait ? now() + wait : null, records: n }, e.code === 429 ? 429 : 502);
  }
}

/* One activity's original file for the phone, which reads the runs and lifts of a day on snow out of it (public/js/data/snow-files.js).
   Passed through and never kept. The same key, the same wait after a 429 as the pull. */
export async function garminPersonalFile(env, me, id) {
  const no = personalOnly(env, me); if (no) return no;
  const c = garminConfig(env); if (!personalReady(c)) return out({ error: 'garmin.personalUnset' }, 503);
  if (!/^\d{1,20}$/.test(String(id))) return out({ error: 'garmin.badId' }, 400);
  await garminTables(env);
  const row = await env.DB.prepare('SELECT * FROM garmin_personal WHERE user_id = ?1').bind(me.id).first();
  if (!row) return out({ error: 'garmin.noKey' }, 409);
  if (row.backoff_until && row.backoff_until > now()) return out({ error: 'garmin.backoff', retryAt: row.backoff_until }, 429);
  let res;
  try { res = await fetch(c.personal.base + PERSONAL_FILE + id, { headers: { authorization: 'Bearer ' + await personalAccess(env, row) }, signal: AbortSignal.timeout(20000) }); }
  catch (e) { res = { status: e.code === 429 ? 429 : 502, headers: new Headers(e.retry ? { 'retry-after': String(e.retry) } : {}) }; }
  if (res.status === 429) {
    const until = now() + (+res.headers.get('retry-after') || 900) * 1000;
    await env.DB.prepare("UPDATE garmin_personal SET backoff_until = ?1, last_error = '429' WHERE user_id = ?2").bind(until, me.id).run();
    return out({ error: 'garmin.backoff', retryAt: until }, 429);
  }
  if (res.status === 404 || res.status === 204) return out({ error: 'garmin.noFile' }, 404);
  if (!res.ok || +res.headers.get('content-length') > PERSONAL_FILE_MAX) return out({ error: 'garmin.pull' }, 502);
  return new Response(res.body, { headers: { 'content-type': 'application/zip', 'cache-control': 'no-store' } });
}

/* ---------- the cron ---------- */
export async function garminCron(env, origin) {
  const c = garminConfig(env);
  if (!c.key) return;
  await garminTables(env);
  await garminProcess(env, origin);
  await env.DB.prepare('DELETE FROM garmin_oauth_flow WHERE expires_at < ?1').bind(now() - FLOW_TTL).run();
  if (gwPlanOn(env)) for (const go of [() => gwPlanRun(env, null, gwAccess(env)), () => gwPlanClean(env)]) await go().catch(e => console.log('garmin workouts', e && e.message));
  /* Starter is push-only, so a refresh token is never used on its own — and
     it lapses after about 90 days, after which Disconnect could no longer
     tell Garmin. Refreshed a month before its end. */
  const { results } = await env.DB.prepare("SELECT * FROM garmin_connections WHERE status = 'active' AND refresh_exp IS NOT NULL AND refresh_exp < ?1 LIMIT 20").bind(now() + 30 * 86400 * 1000).all();
  for (const conn of results || []) { try { conn.access_exp = 0; await accessFor(env, conn); } catch (e) { console.log('garmin refresh', e && e.message); } }
  /* Each listed account's daily pull, with its own key, when the Personal API is set up. */
  if (personalReady(c)) {
    const p = await env.DB.prepare('SELECT g.user_id, u.email FROM garmin_personal g JOIN users u ON u.id = g.user_id WHERE (g.last_pull_at IS NULL OR g.last_pull_at < ?1) AND (g.backoff_until IS NULL OR g.backoff_until < ?2)')
      .bind(now() - 24 * 3600 * 1000, now()).all();
    for (const r of p.results || []) if (isGarminPersonal(env, { email: r.email })) await garminPersonalPull(env, { id: r.user_id, email: r.email }, { days: 2 });
  }
}
