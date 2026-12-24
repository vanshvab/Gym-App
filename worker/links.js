/* OVERHUMAN — Wahoo, Polar and Hammerhead (docs/links.md)

   Three services, one shape: the person approves on the service's own page (OAuth 2 code), the service tells us a
   workout is there, and the PHONE fetches its .FIT file through us and reads it with the same reader as a file
   picked by hand (domain/fit.js). So the server never keeps a workout: only the link (tokens sealed with AES-GCM)
   and, until a phone has taken it, the id of each waiting workout.

   Off until its keys are set: without them a service answers 503 links.unset and the status says ready:false.
   What each service's own pages say was read on 23 Dec 2026; the addresses are in docs/links.md. */

import { randomHex, sealText, openText, sameHex, sha256Hex, hmacSha256 } from './lib/crypto.js';
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { stateCut } from './consent.js';

const now = () => Date.now();
const FLOW_TTL = 10 * 60 * 1000;
const TIMEOUT = 15000;
const FILE_MAX = 20 * 1024 * 1024;
const LIST_EVERY = 6 * 3600 * 1000;      // a missed notice is caught by asking for the list, at most this often
const LIST_BACK = 30 * 86400 * 1000;     // how far back the first list goes
const NOFILE_WAIT = 3 * 86400 * 1000;    // a workout without a file is asked for this long
const LOST_KEEP = 7 * 86400 * 1000;      // ended on the service's side: what it brought waits this long (data/links.js LINK_LOST_KEEP)
const ERASE_AT_ONCE = 20;                // accounts erased in one hourly run: 960 in the 48 hours Wahoo gives
const WAIT_MAX = 200;                    // waiting workouts kept for a person

const basic = (id, secret) => 'Basic ' + btoa(id + ':' + secret);
const form = o => new URLSearchParams(o).toString();
const FORM = 'application/x-www-form-urlencoded';
const day = t => new Date(t).toISOString().slice(0, 10);

/* What differs between them, and nothing else.
     who(token answer, get)   the service's id of the person
     list(get)                ids of finished workouts lately
     file(id, get)            the Response holding the .FIT
     revoke(conn, token, c)   tells the service the link is over
     hook(raw, headers, c)    {ping} | {ext, id} | null when it is not from the service */
const SERVICES = {
  wahoo: {
    /* Its agreement (docs/legal/connection-terms.md): what it brought is deleted when the link ends, and nothing may be
       charged for the connection, so it takes no place in the free plan. */
    drops: true, free: true,
    name: 'Wahoo', auth: 'https://api.wahooligan.com/oauth/authorize', token: 'https://api.wahooligan.com/oauth/token',
    api: 'https://api.wahooligan.com/v1', scope: 'user_read workouts_read workouts_write plans_read plans_write offline_data',
    who: async (tk, get) => (await read(await get('/user'))).id,
    list: async get => ((await read(await get('/workouts?per_page=30'))).workouts || []).filter(w => w && w.workout_summary !== null && Date.parse(w.starts) <= now()).map(w => w.id),
    file: async (id, get) => {
      const r = await get('/workouts/' + id + '/workout_summary'); if (!r.ok) return r;
      const f = ((await r.json()) || {}).file, u = f && String(f.url || '');
      return /^https:\/\//.test(u) ? fetch(u, { signal: AbortSignal.timeout(TIMEOUT) }) : new Response(null, { status: 404 });
    },
    revoke: (conn, token, c) => fetch('https://api.wahooligan.com/v1/permissions', { method: 'DELETE', headers: { authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(TIMEOUT) }),
    /* No signature: a token of ours comes back inside the body. */
    hook: async (raw, h, c) => {
      const b = parse(raw); if (!b || !sameHex(await sha256Hex(b.webhook_token || ''), await sha256Hex(c.hook))) return null;
      const w = b.workout_summary && b.workout_summary.workout;
      return b.event_type === 'workout_summary' && b.user && w ? { ext: b.user.id, id: w.id } : { ping: true };
    },
  },
  polar: {
    name: 'Polar', auth: 'https://flow.polar.com/oauth2/authorization', token: 'https://polarremote.com/v2/oauth2/token', basic: true,
    api: 'https://www.polaraccesslink.com/v3', scope: 'accesslink.read_all',
    /* The person must be registered before anything can be read; 409 says they already are. */
    who: async (tk, get) => {
      const r = await get('/users', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ 'member-id': randomHex(16) }) });
      return r.ok || r.status === 409 ? tk.x_user_id : null;
    },
    list: async get => ((await read(await get('/exercises'))) || []).map(x => x && x.id),
    file: (id, get) => get('/exercises/' + id + '/fit'),
    revoke: (conn, token) => fetch('https://www.polaraccesslink.com/v3/users/' + encodeURIComponent(conn.ext_user), { method: 'DELETE', headers: { authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(TIMEOUT) }),
    pingFirst: true,
    hook: async (raw, h, c) => {
      if (!(await signed(raw, h.get('polar-webhook-signature'), c.hook))) return null;
      const b = parse(raw) || {};
      return b.event === 'EXERCISE' ? { ext: b.user_id, id: b.entity_id } : { ping: true };
    },
  },
  hammerhead: {
    name: 'Hammerhead', auth: 'https://api.hammerhead.io/v1/auth/oauth/authorize', token: 'https://api.hammerhead.io/v1/auth/oauth/token',
    api: 'https://api.hammerhead.io/v1/api', scope: 'activity:read workout:write',
    who: async tk => tk.user_id,
    list: async get => ((await read(await get('/activities?perPage=50&startDate=' + day(now() - LIST_BACK)))).data || []).map(x => x && x.id),
    file: (id, get) => get('/activities/' + id + '/file'),
    revoke: (conn, token, c) => fetch('https://api.hammerhead.io/v1/auth/oauth/deauthorize', { method: 'POST', headers: { 'content-type': FORM }, body: form({ client_id: c.id, client_secret: c.secret, token }), signal: AbortSignal.timeout(TIMEOUT) }),
    hook: async (raw, h, c) => {
      if (!(await signed(raw, h.get('x-hmac-signature'), c.hook))) return null;
      const b = parse(raw) || {};
      return b.activityId && b.userId ? { ext: b.userId, id: b.activityId } : { ping: true };
    },
  },
};
/* One we only write to: planned workouts into the person's calendar, and nothing is read. Its rules (read 24 Dec 2026):
   forum.intervals.icu/t/2759 (sign-in: a token with no end and no renewal, a new one replaces the old) and /t/63624
   (events/bulk with upsert: an external_id is matched only among the events this app made). */
SERVICES.intervals = {
  name: 'Intervals.icu', sends: true, auth: 'https://intervals.icu/oauth/authorize', token: 'https://intervals.icu/api/oauth/token',
  api: 'https://intervals.icu/api/v1', scope: 'CALENDAR:WRITE',
  who: async tk => tk.athlete && tk.athlete.id,
  revoke: (conn, token) => fetch('https://intervals.icu/api/v1/disconnect-app', { method: 'DELETE', headers: { authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(TIMEOUT) }),
  put: (list, get) => get('/athlete/0/events/bulk?upsert=true&upsertOnUid=false&updatePlanApplied=false', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(list.map(x => ({
    category: 'WORKOUT', start_date_local: x.date + 'T00:00:00', type: x.sport === 'run' ? 'Run' : 'Ride', name: x.name, filename: x.file, file_contents_base64: x.data, external_id: x.id }))) }),
  del: (ids, get) => get('/athlete/0/events/bulk-delete', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ids.map(id => ({ external_id: id }))) }),
};
export const LINK_IDS = Object.keys(SERVICES);

/* An answer that is not a yes is an error, never "nothing there"; 401 is kept apart, because it ends the link. */
async function read(r) { if (!r.ok) { const e = new Error('api ' + r.status); e.status = r.status; throw e; } return r.status === 204 ? null : r.json(); }
function parse(raw) { try { const v = JSON.parse(raw); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch (e) { return null; } }
/* HMAC-SHA256 of the body. Polar writes it in hex; Hammerhead's page does not say, so its base64 is read too. */
async function signed(raw, sig, secret) {
  if (!sig || !secret) return false;
  const mac = await hmacSha256(secret, raw), hex = [...mac].map(b => b.toString(16).padStart(2, '0')).join('');
  return sameHex(await sha256Hex(sig.trim().toLowerCase()), await sha256Hex(hex)) || sameHex(await sha256Hex(sig.trim()), await sha256Hex(btoa(String.fromCharCode(...mac))));
}

/* Secrets: LINKS_TOKEN_KEY for all; <SERVICE>_CLIENT_ID, _CLIENT_SECRET, _HOOK_SECRET for each. */
function config(env, p) {
  const P = p.toUpperCase(), c = { id: env[P + '_CLIENT_ID'] || '', secret: env[P + '_CLIENT_SECRET'] || '', hook: env[P + '_HOOK_SECRET'] || '', key: env.LINKS_TOKEN_KEY || '' };
  c.set = !!(c.id && c.secret && c.key);
  c.ready = c.set && !/^all\b/.test(env[P + '_ERASE'] || '');      // while everything of it is being erased nobody connects
  return c;
}
const redirect = (url, p) => url.origin + '/api/links/' + p + '/callback';

async function tables(env) { return once(env, 'links', make); }
async function make(env) {
  /* The same statements as schema.sql, for a database made before them. */
  await env.DB.batch([
    'CREATE TABLE IF NOT EXISTS link_accounts (user_id TEXT NOT NULL, service TEXT NOT NULL, ext_user TEXT NOT NULL, access_enc TEXT, refresh_enc TEXT, access_exp INTEGER, listed_at INTEGER, lost_at INTEGER, created_at INTEGER NOT NULL, PRIMARY KEY (user_id, service))',
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_link_accounts_ext ON link_accounts(service, ext_user)',
    'CREATE TABLE IF NOT EXISTS link_flow (state TEXT PRIMARY KEY, user_id TEXT NOT NULL, service TEXT NOT NULL, expires_at INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS link_waiting (user_id TEXT NOT NULL, service TEXT NOT NULL, ext_id TEXT NOT NULL, created_at INTEGER NOT NULL, taken_at INTEGER, PRIMARY KEY (user_id, service, ext_id))',
    'CREATE TABLE IF NOT EXISTS link_sent (user_id TEXT NOT NULL, service TEXT NOT NULL, ext_id TEXT NOT NULL, date TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, service, ext_id))',
  ].map(s => env.DB.prepare(s)));
}

/* ---------- tokens ---------- */
async function askToken(p, c, fields) {
  const S = SERVICES[p], h = { 'content-type': FORM, accept: 'application/json' };
  if (S.basic) h.authorization = basic(c.id, c.secret); else Object.assign(fields, { client_id: c.id, client_secret: c.secret });
  const r = await fetch(S.token, { method: 'POST', headers: h, body: form(fields), signal: AbortSignal.timeout(TIMEOUT) });
  if (!r.ok) { const e = new Error('token ' + r.status); e.status = r.status; throw e; }
  return r.json();
}
async function sealed(c, tk) {
  return [await sealText(c.key, tk.access_token), tk.refresh_token ? await sealText(c.key, tk.refresh_token) : null, tk.expires_in ? now() + Math.max(0, +tk.expires_in - 120) * 1000 : null];
}
const conn = (env, userId, p) => env.DB.prepare('SELECT * FROM link_accounts WHERE user_id = ?1 AND service = ?2').bind(userId, p).first();
/* The service no longer honours the link (taken back on its side): the tokens go, and the status says so. */
const lose = (env, a) => env.DB.prepare('UPDATE link_accounts SET access_enc = NULL, refresh_enc = NULL, lost_at = ?3 WHERE user_id = ?1 AND service = ?2').bind(a.user_id, a.service, now()).run();

/* A working access token, renewed when it is near its end; null when the link is gone. */
async function access(env, a, c) {
  if (a.access_enc && (!a.access_exp || a.access_exp > now())) return openText(c.key, a.access_enc);
  const rt = a.refresh_enc ? await openText(c.key, a.refresh_enc) : null;
  if (!rt) { await lose(env, a); return null; }
  let tk;
  try { tk = await askToken(a.service, c, { grant_type: 'refresh_token', refresh_token: rt }); }
  catch (e) {
    if (e.status !== 400 && e.status !== 401) throw e;
    /* Another phone may have renewed it a moment ago: a pair that changed meanwhile is the good one. */
    const again = await conn(env, a.user_id, a.service);
    if (again && again.refresh_enc && again.refresh_enc !== a.refresh_enc) return openText(c.key, again.access_enc);
    await lose(env, a); return null;
  }
  const [ac, re, ex] = await sealed(c, tk);
  await env.DB.prepare('UPDATE link_accounts SET access_enc = ?3, refresh_enc = COALESCE(?4, refresh_enc), access_exp = ?5 WHERE user_id = ?1 AND service = ?2').bind(a.user_id, a.service, ac, re, ex).run();
  return tk.access_token;
}
const getter = (p, token) => (path, init) => fetch(SERVICES[p].api + path, Object.assign({}, init || {}, { headers: Object.assign({ authorization: 'Bearer ' + token }, (init && init.headers) || {}), signal: AbortSignal.timeout(TIMEOUT) }));

/* ---------- connect ---------- */
const COOKIE = 'oh_ln';
/* What the free plan counts (worker/billing.js, integrations): the services on now. One that dropped us is not on, but
   connecting it again is never "one more". `full(held)`: whether the plan has no room (worker/index.js). */
export async function linksHeld(env, userId) {
  await tables(env);
  return ((await env.DB.prepare('SELECT service FROM link_accounts WHERE user_id = ?1 AND lost_at IS NULL').bind(userId).all()).results || []).filter(r => !SERVICES[r.service].free).map(r => SERVICES[r.service].name.toLowerCase());
}
const noRoom = async (env, userId, p, full) => !!full && !SERVICES[p].free && !(await conn(env, userId, p)) && await full(userId);
export async function linkConnect(env, url, me, p, full) {
  const S = SERVICES[p], c = config(env, p); if (!c.ready) return fail('links.unset', 503);
  await tables(env);
  if (await noRoom(env, me.id, p, full)) return fail('links.plan', 402);
  const state = randomHex(24);
  await env.DB.prepare('INSERT INTO link_flow (state, user_id, service, expires_at) VALUES (?1, ?2, ?3, ?4)').bind(state, me.id, p, now() + FLOW_TTL).run();
  /* The state is pinned to this browser too: an approval link made by one account and opened in another person's
     browser links nothing (as in garmin.js). */
  return json({ url: S.auth + '?' + form({ response_type: 'code', client_id: c.id, redirect_uri: redirect(url, p), scope: S.scope, state }) }, 200,
    { 'set-cookie': `${COOKIE}=${state}; Path=/api/links; Max-Age=${FLOW_TTL / 1000}; HttpOnly; Secure; SameSite=Lax` });
}
export async function linkCallback(env, url, p, cookies, full) {
  const back = s => new Response(null, { status: 303, headers: { location: '/?link=' + p + '&s=' + s, 'set-cookie': `${COOKIE}=; Path=/api/links; Max-Age=0; HttpOnly; Secure; SameSite=Lax` } });
  const S = SERVICES[p], c = config(env, p); if (!c.ready) return back('error');
  await tables(env);
  const state = url.searchParams.get('state') || '', code = url.searchParams.get('code') || '', pin = (String(cookies || '').match(new RegExp('(?:^|;\\s*)' + COOKIE + '=([0-9a-f]{48})')) || [])[1];
  if (!state || !pin || !sameHex(pin, state)) return back('expired');
  /* Taken in one statement, so a state works once. */
  const flow = await env.DB.prepare('DELETE FROM link_flow WHERE state = ?1 AND service = ?2 RETURNING user_id, expires_at').bind(state, p).first();
  if (!flow || flow.expires_at < now()) return back('expired');
  if (!code) return back('denied');
  if (await noRoom(env, flow.user_id, p, full)) return back('plan');     // the last place went to another service meanwhile
  let tk, ext;
  try { tk = await askToken(p, c, { grant_type: 'authorization_code', code, redirect_uri: redirect(url, p) }); ext = await S.who(tk, getter(p, tk.access_token)); }
  catch (e) { console.log('link', p, e && e.message); return back('error'); }
  if (ext == null || ext === '') return back('error');
  ext = String(ext).slice(0, 80);
  /* The service's account already linked to someone else here: refused, so data never lands in two people's apps. */
  const other = await env.DB.prepare('SELECT user_id FROM link_accounts WHERE service = ?1 AND ext_user = ?2 AND user_id <> ?3').bind(p, ext, flow.user_id).first();
  if (other) return back('taken');
  const [ac, re, ex] = await sealed(c, tk);
  /* Another account of the service than before: what waited, and what was sent, belonged to the old one. */
  await env.DB.prepare('DELETE FROM link_sent WHERE user_id = ?1 AND service = ?2 AND NOT EXISTS (SELECT 1 FROM link_accounts a WHERE a.user_id = ?1 AND a.service = ?2 AND a.ext_user = ?3)').bind(flow.user_id, p, ext).run();
  await env.DB.prepare('DELETE FROM link_waiting WHERE user_id = ?1 AND service = ?2 AND NOT EXISTS (SELECT 1 FROM link_accounts a WHERE a.user_id = ?1 AND a.service = ?2 AND a.ext_user = ?3)').bind(flow.user_id, p, ext).run();
  try { await env.DB.prepare(`INSERT INTO link_accounts (user_id, service, ext_user, access_enc, refresh_enc, access_exp, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
    ON CONFLICT(user_id, service) DO UPDATE SET ext_user = excluded.ext_user, access_enc = excluded.access_enc, refresh_enc = excluded.refresh_enc, access_exp = excluded.access_exp, listed_at = NULL, lost_at = NULL`)
    .bind(flow.user_id, p, ext, ac, re, ex, now()).run(); }
  catch (e) { return back('taken'); }   // two people at the same moment: the unique index decides
  return back('connected');
}

/* ---------- disconnect: the service is told, then everything of it here goes ---------- */
export async function linkForget(env, userId, p) {
  await tables(env);
  const a = await conn(env, userId, p), c = config(env, p);
  if (a && c.set && a.access_enc) { try { const tk = await access(env, a, c); if (tk) await SERVICES[p].revoke(a, tk, c); } catch (e) { console.log('link revoke', p, e && e.message); } }
  await env.DB.batch([
    'DELETE FROM link_waiting WHERE user_id = ?1 AND service = ?2',
    'DELETE FROM link_sent WHERE user_id = ?1 AND service = ?2',
    'DELETE FROM link_flow WHERE user_id = ?1 AND service = ?2',
    'DELETE FROM link_accounts WHERE user_id = ?1 AND service = ?2',
  ].map(sql => env.DB.prepare(sql).bind(userId, p)));
}
/* What a service brought, out of a state, in place: its workouts with a tombstone each, and what it filled in on a
   workout of another source. The same as linkPurge on the phone (data/links.js). */
export function linkCut(o, p) {
  if (!o || !Array.isArray(o.activities)) return false;
  let cut = false; const at = now(), gone = {};
  o.activities = o.activities.filter(a => {
    if (!a) return true;
    if (a.via === p) { gone['act:' + a.id] = at; cut = true; return false; }
    const theirs = (Array.isArray(a.srcs) ? a.srcs : []).filter(s => s && s.via === p);
    if (theirs.length) { theirs.forEach(s => (s.keys || []).forEach(k => { a[k] = null; })); a.srcs = a.srcs.filter(s => !(s && s.via === p)); cut = true; }
    return true;
  });
  if (Object.keys(gone).length) o.gone = Object.assign(o.gone && typeof o.gone === 'object' ? o.gone : {}, gone);
  return cut;
}
/* The copy first: if it cannot be written now, the link is still on record and the sweep comes back to it. */
async function linkEnd(env, userId, p) {
  if (SERVICES[p].drops) await stateCut(env, userId, o => linkCut(o, p));
  await linkForget(env, userId, p);
}
export async function linkDisconnect(env, me, p) { await linkEnd(env, me.id, p); return json({ ok: true }); }
export async function linksForget(env, me) { for (const p of LINK_IDS) { try { await linkForget(env, me.id, p); } catch (e) { console.log('links forget', p, e && e.message); } } }

/* ---------- what is there ---------- */
export async function linksStatus(env, me, services) {
  await tables(env);
  const { results } = await env.DB.prepare('SELECT service, lost_at, created_at FROM link_accounts WHERE user_id = ?1').bind(me.id).all();
  const w = await env.DB.prepare('SELECT service, COUNT(*) AS n FROM link_waiting WHERE user_id = ?1 AND taken_at IS NULL GROUP BY service').bind(me.id).all();
  const sent = {}; ((await env.DB.prepare('SELECT service, ext_id, at FROM link_sent WHERE user_id = ?1 AND date >= ?2').bind(me.id, day(now() - 86400e3)).all()).results || []).forEach(r => { (sent[r.service] = sent[r.service] || {})[r.ext_id] = r.at; });
  return json({ services: services || [], links: LINK_IDS.map(p => {
    const a = (results || []).find(r => r.service === p), q = (w.results || []).find(r => r.service === p);
    return { id: p, name: SERVICES[p].name, ready: config(env, p).ready, on: !!a && !a.lost_at, lost: !!(a && a.lost_at), lostAt: a && a.lost_at || null, free: !!SERVICES[p].free, ...(SERVICES[p].sends ? { sends: true, sent: sent[p] || {} } : {}), since: a ? a.created_at : null, waiting: q ? q.n : 0 };
  }) });
}
const cleanId = v => { const s = String(v == null ? '' : v); return /^[A-Za-z0-9._-]{1,100}$/.test(s) && !/^\.+$/.test(s) ? s : null; };
async function wait(env, userId, p, ids) {
  const l = ids.map(cleanId).filter(Boolean).slice(0, WAIT_MAX);
  if (l.length) await env.DB.batch(l.map(id => env.DB.prepare('INSERT OR IGNORE INTO link_waiting (user_id, service, ext_id, created_at) VALUES (?1, ?2, ?3, ?4)').bind(userId, p, id, now())));
}
/* The ids waiting for this person's phone. Every few hours the service itself is asked too: Hammerhead does not
   repeat a notice that failed, and the first time brings what was there before (Polar has nothing from before). */
export async function linkWaiting(env, me, p) {
  const c = config(env, p); if (!c.ready) return fail('links.unset', 503);
  await tables(env);
  const a = await conn(env, me.id, p); if (!a || a.lost_at) return fail('links.off', 409);
  if (!a.listed_at || a.listed_at < now() - LIST_EVERY) {
    try {
      const tk = await access(env, a, c); if (!tk) return fail('links.off', 409);
      await wait(env, me.id, p, await SERVICES[p].list(getter(p, tk)));
      await env.DB.prepare('UPDATE link_accounts SET listed_at = ?3 WHERE user_id = ?1 AND service = ?2').bind(me.id, p, now()).run();
    } catch (e) { if (e.status === 401) { await lose(env, a); return fail('links.off', 409); } console.log('link list', p, e && e.message); }
  }
  const { results } = await env.DB.prepare('SELECT ext_id FROM link_waiting WHERE user_id = ?1 AND service = ?2 AND taken_at IS NULL ORDER BY created_at LIMIT ?3').bind(me.id, p, WAIT_MAX).all();
  return json({ ids: (results || []).map(r => r.ext_id) });
}
/* One file, passed straight through; only an id that is waiting for this very person. */
export async function linkFile(env, me, p, id) {
  const c = config(env, p); if (!c.ready) return fail('links.unset', 503);
  await tables(env);
  const a = await conn(env, me.id, p); if (!a || a.lost_at) return fail('links.off', 409);
  const w = await env.DB.prepare('SELECT 1 AS x FROM link_waiting WHERE user_id = ?1 AND service = ?2 AND ext_id = ?3').bind(me.id, p, id).first();
  if (!w) return fail('links.none', 404);
  let r;
  try { const tk = await access(env, a, c); if (!tk) return fail('links.off', 409); r = await SERVICES[p].file(id, getter(p, tk)); }
  catch (e) { console.log('link file', p, e && e.message); return fail('links.later', 502); }
  if (r.status === 401) { await lose(env, a); return fail('links.off', 409); }
  if (r.status === 404 || r.status === 204) {
    /* A file may follow its notice by a while; one that never came (a workout typed by hand) stops being offered. */
    await env.DB.prepare('UPDATE link_waiting SET taken_at = ?4 WHERE user_id = ?1 AND service = ?2 AND ext_id = ?3 AND created_at < ?5').bind(me.id, p, id, now(), now() - NOFILE_WAIT).run();
    return fail('links.nofile', 404);
  }
  if (r.status === 429) return fail('links.busy', 429);
  if (!r.ok) return fail('links.later', 502);
  if (+(r.headers.get('content-length') || 0) > FILE_MAX) return fail('links.large', 413);
  const b = await r.arrayBuffer(); if (b.byteLength > FILE_MAX) return fail('links.large', 413);
  return new Response(b, { status: 200, headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
}
/* The phone has these (or they hold nothing it can read): not offered again. */
export async function linkTaken(env, me, p, body) {
  await tables(env);
  const ids = (Array.isArray(body && body.ids) ? body.ids : []).map(cleanId).filter(Boolean).slice(0, WAIT_MAX);
  if (ids.length) await env.DB.batch(ids.map(id => env.DB.prepare('UPDATE link_waiting SET taken_at = ?4 WHERE user_id = ?1 AND service = ?2 AND ext_id = ?3 AND taken_at IS NULL').bind(me.id, p, id, now())));
  return json({ ok: true });
}

/* ---------- a plan sent to a service ----------
   {put: [{id, at, date, sport, name, file, data}], del: [{id, at}]}: `id` and `at` are the calendar entry's own
   (public/js/domain/calendar.js). A version decided earlier than the one sent never replaces it, so a phone that has
   not synced yet cannot bring an old plan back; `data` is the file in base64. Answers what is there now: {sent: {id: at}}. */
const PLAN_MAX = 60, PLAN_FILE = 100000;
const planId = v => typeof v === 'string' && /^[A-Za-z0-9._:-]{1,80}$/.test(v), planAt = v => Number.isSafeInteger(v) && v > 0;
export async function linkPlan(env, me, p, body) {
  const S = SERVICES[p], c = config(env, p); if (!c.ready) return fail('links.unset', 503);
  const put = body && body.put || [], del = body && body.del || [];
  if (!Array.isArray(put) || !Array.isArray(del) || put.length + del.length > PLAN_MAX || !del.every(x => x && planId(x.id) && planAt(x.at)) ||
    !put.every(x => x && planId(x.id) && planAt(x.at) && /^\d{4}-\d\d-\d\d$/.test(x.date) && !isNaN(Date.parse(x.date)) && ['bike', 'run'].includes(x.sport) && typeof x.name === 'string' && x.name.length <= 200 &&
      typeof x.file === 'string' && x.file.length <= 80 && /\.(zwo|fit)$/.test(x.file) && typeof x.data === 'string' && x.data.length <= PLAN_FILE && /^[A-Za-z0-9+/]+=*$/.test(x.data))) return fail('links.plan_bad', 400);
  await tables(env);
  const a = await conn(env, me.id, p); if (!a || a.lost_at) return fail('links.off', 409);
  const read1 = async () => { const o = {}; ((await env.DB.prepare('SELECT ext_id, at FROM link_sent WHERE user_id = ?1 AND service = ?2').bind(me.id, p).all()).results || []).forEach(r => { o[r.ext_id] = r.at; }); return o; };
  const had = await read1(), up = put.filter(x => !(had[x.id] >= x.at)), off = del.filter(x => had[x.id] != null && x.at >= had[x.id]);
  const go = async (what, work, note) => {
    if (!what.length) return null;
    let r;
    try { const tk = await access(env, a, c); if (!tk) return fail('links.off', 409); r = await work(getter(p, tk)); }
    catch (e) { console.log('link plan', p, e && e.message); return fail('links.later', 502); }
    if (r.status === 401) { await lose(env, a); return fail('links.off', 409); }
    if (r.status === 429) return fail('links.busy', 429);
    if (!r.ok) { console.log('link plan', p, r.status); return fail('links.later', 502); }
    await env.DB.batch(what.map(note)); return null;
  };
  const no = await go(up, get => S.put(up, get), x => env.DB.prepare('INSERT INTO link_sent (user_id, service, ext_id, date, at) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(user_id, service, ext_id) DO UPDATE SET date = excluded.date, at = excluded.at WHERE excluded.at > link_sent.at').bind(me.id, p, x.id, x.date, x.at))
    || await go(off, get => S.del(off.map(x => x.id), get), x => env.DB.prepare('DELETE FROM link_sent WHERE user_id = ?1 AND service = ?2 AND ext_id = ?3').bind(me.id, p, x.id));
  return no || json({ sent: await read1() });
}

/* ---------- notices ----------
   Anyone can POST here, so nothing is done before the sender is proven, and a notice only ever adds an id to wait. */
export async function linkHook(env, p, raw, headers) {
  const c = config(env, p); if (!c.ready) return fail('not_found', 404);
  /* Polar gives its signing key only once the webhook is made, and makes it only if this address answers a ping with
     200. So before the key is set a ping is answered and nothing else is: it is told, and changes nothing here. */
  if (!c.hook) return SERVICES[p].pingFirst && (parse(raw) || {}).event === 'PING' ? new Response(null, { status: 200 }) : fail('not_found', 404);
  const n = await SERVICES[p].hook(raw, headers, c); if (!n) return fail('links.sign', 401);
  if (!n.ping && n.ext != null) {
    await tables(env);
    const a = await env.DB.prepare('SELECT user_id FROM link_accounts WHERE service = ?1 AND ext_user = ?2 AND lost_at IS NULL').bind(p, String(n.ext).slice(0, 80)).first();
    if (a) await wait(env, a.user_id, p, [n.id]);
  }
  return new Response(null, { status: 200 });
}
export async function linksSweep(env) {
  await tables(env);
  for (const p of LINK_IDS.filter(x => SERVICES[x].drops)) {
    /* Ended on its side a week ago; or the service asked us to erase: <SERVICE>_ERASE is 'all' or its user ids. */
    const ask = String(env[p.toUpperCase() + '_ERASE'] || '').split(/[\s,]+/).filter(Boolean), all = ask[0] === 'all';
    const { results } = await env.DB.prepare('SELECT user_id FROM link_accounts WHERE service = ?1 AND (lost_at < ?2 OR ?3 = 1 OR ext_user IN (SELECT value FROM json_each(?4))) ORDER BY created_at LIMIT ?5')
      .bind(p, now() - LOST_KEEP, all ? 1 : 0, JSON.stringify(ask), ERASE_AT_ONCE).all();
    for (const r of results || []) { try { await linkEnd(env, r.user_id, p); } catch (e) { console.log('link erase', p, e && e.message); } }
  }
  await env.DB.batch([env.DB.prepare('DELETE FROM link_flow WHERE expires_at < ?1').bind(now()),
    env.DB.prepare('DELETE FROM link_sent WHERE date < ?1').bind(day(now() - 30 * 86400e3)),
    env.DB.prepare('DELETE FROM link_waiting WHERE taken_at IS NULL AND created_at < ?1').bind(now() - 90 * 86400 * 1000)]);
}
