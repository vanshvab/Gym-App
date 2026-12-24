/* OVERHUMAN — Claude connector: a remote MCP server with its own OAuth (docs/CLAUDE-CONNECTOR.md)

   A person adds https://overhuman.app/mcp as a custom connector in Claude
   (claude.ai, Desktop, mobile, Claude Code). Claude asks this server who
   handles sign-in (RFC 9728 protected resource metadata, then RFC 8414
   authorization server metadata), registers itself (RFC 7591 dynamic client
   registration, public client) and sends the person to /oauth/authorize with
   PKCE (S256). That page belongs to the app: the server keeps the request and
   sends the browser to /?claude=<id>, where the signed-in app shows what
   Claude asks for and the person allows or refuses. Allowing issues a one-time
   code bound to the client, the redirect URI and the PKCE challenge; Claude
   trades it at /oauth/token for an access token (1 hour) and a refresh token
   (60 days, rotated on every use; a reused one revokes the whole grant).

   READ ONLY. The tools read the account's synced snapshot (user_state) and
   return training, food, body and recovery data of the person who signed in
   — never anyone else's, never the private store (core/private.js is not in
   the snapshot), never friends, drafts or settings. Nothing here writes the
   state. A grant is withdrawn in the app (Settings > Integrations > Claude),
   in Claude, or by deleting the account.

   Tokens are random and stored only as SHA-256. Claude's requests all come
   from Anthropic's few addresses, so the limit on tool calls is per account,
   not per network but per connection. */

import { randomHex, sha256Raw, sha256Hex, b64url, uid } from './lib/crypto.js';
import { json } from './lib/http.js';
import { once } from './lib/db.js';
import { LINK_IDS } from './links.js';
/* A set is read by the app's own rules, not a copy of them: what counts as a
   work set, its reps in reserve, the load it put on the body (the lifter's
   weight on a pull-up or a dip) and the estimated 1RM — so the number Claude
   is given is the number on the progress screen (audit A5, one function per
   number). */
import SETS from '../public/js/domain/stimulus.js';
import LOAD from '../public/js/domain/load.js';
import CATBW from '../public/js/domain/catalog.js';

const now = () => Date.now();
const MCP_REQ_TTL = 10 * 60 * 1000, MCP_CODE_TTL = 60 * 1000;
const MCP_ACCESS_TTL = 3600 * 1000, MCP_REFRESH_TTL = 60 * 86400 * 1000;
const MCP_CALLS_PER_HOUR = 300;
const SCOPE = 'read';
const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];

export const mcpOrigin = env => String(env.APP_ORIGIN || 'https://overhuman.app').replace(/\/+$/, '');
const mcpUrl = env => mcpOrigin(env) + '/mcp';
const prmUrl = env => mcpOrigin(env) + '/.well-known/oauth-protected-resource/mcp';

export async function mcpTables(env) { return once(env, 'mcp', mcpMake); }
async function mcpMake(env) {
  /* The same statements as schema.sql, for a database made before them. */
  await env.DB.batch([
    'CREATE TABLE IF NOT EXISTS mcp_clients (client_id TEXT PRIMARY KEY, name TEXT, redirect_uris TEXT NOT NULL, created_at INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS mcp_requests (id TEXT PRIMARY KEY, client_id TEXT NOT NULL, redirect_uri TEXT NOT NULL, challenge TEXT NOT NULL, state TEXT, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, user_id TEXT, code_hash TEXT UNIQUE, code_exp INTEGER, used_at INTEGER)',
    'CREATE TABLE IF NOT EXISTS mcp_grants (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, client_id TEXT NOT NULL, client_name TEXT, created_at INTEGER NOT NULL, last_used_at INTEGER, revoked_at INTEGER)',
    'CREATE INDEX IF NOT EXISTS idx_mcp_grants_user ON mcp_grants(user_id, revoked_at)',
    'CREATE TABLE IF NOT EXISTS mcp_tokens (hash TEXT PRIMARY KEY, grant_id TEXT NOT NULL, user_id TEXT NOT NULL, kind TEXT NOT NULL, expires_at INTEGER NOT NULL, used_at INTEGER)',
    'CREATE INDEX IF NOT EXISTS idx_mcp_tokens_grant ON mcp_tokens(grant_id)',
  ].map(s => env.DB.prepare(s)));
}

/* ---------- discovery ---------- */
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const pub = (d, s = 200) => json(d, s, CORS);
export function mcpProtectedResource(env) {
  return pub({ resource: mcpUrl(env), authorization_servers: [mcpOrigin(env)], scopes_supported: [SCOPE, 'offline_access'],
    bearer_methods_supported: ['header'], resource_name: 'OVERHUMAN' });
}
export function mcpAuthServer(env) {
  const o = mcpOrigin(env);
  return pub({ issuer: o, authorization_endpoint: o + '/oauth/authorize', token_endpoint: o + '/oauth/token',
    registration_endpoint: o + '/oauth/register', revocation_endpoint: o + '/oauth/revoke',
    response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'],
    revocation_endpoint_auth_methods_supported: ['none'], scopes_supported: [SCOPE, 'offline_access'] });
}

/* ---------- registration (RFC 7591) ----------
   Public clients only. A redirect URI is https, or a loopback address for a
   native client (Claude Code), matched without its port (RFC 8252 7.3). */
const loopback = u => /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?(\/[^\s#]*)?$/.test(u);
const okRedirect = u => typeof u === 'string' && u.length <= 500 && !/[#\s]/.test(u) && (/^https:\/\/[^\s/]+(\/[^\s]*)?$/.test(u) || loopback(u));
const noPort = u => u.replace(/^(http:\/\/(?:localhost|127\.0\.0\.1)):\d{1,5}/, '$1');
export async function mcpRegister(env, body) {
  await mcpTables(env);
  const uris = Array.isArray(body.redirect_uris) ? body.redirect_uris.slice(0, 10) : [];
  if (!uris.length || !uris.every(okRedirect)) return pub({ error: 'invalid_redirect_uri', error_description: 'redirect_uris: https, or a loopback address (RFC 8252)' }, 400);
  const name = typeof body.client_name === 'string' ? body.client_name.trim().slice(0, 80) : '';
  const id = 'c_' + randomHex(16), t = now();
  await env.DB.prepare('INSERT INTO mcp_clients (client_id, name, redirect_uris, created_at) VALUES (?1, ?2, ?3, ?4)').bind(id, name || null, JSON.stringify(uris), t).run();
  return pub({ client_id: id, client_id_issued_at: Math.floor(t / 1000), client_name: name || undefined, redirect_uris: uris,
    grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' }, 201);
}
async function clientOf(env, id) {
  const c = id ? await env.DB.prepare('SELECT * FROM mcp_clients WHERE client_id = ?1').bind(String(id).slice(0, 80)).first() : null;
  if (!c) return null;
  try { c.uris = JSON.parse(c.redirect_uris); } catch (e) { c.uris = []; }
  return c;
}
const redirectOk = (c, u) => !!u && c.uris.some(r => r === u || (loopback(r) && loopback(u) && noPort(r) === noPort(u)));

/* ---------- authorize ----------
   Bad client or redirect: an error page here, never a redirect to an address
   nobody has vouched for. Anything else wrong goes back to the client. */
const back = (uri, q) => { const u = new URL(uri); Object.keys(q).forEach(k => q[k] != null && u.searchParams.set(k, q[k])); return u.toString(); };
const page = (msg, s = 400) => new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>OVERHUMAN</title><body style="font:16px system-ui;padding:24px;background:#000;color:#fff"><p>' + msg + '</p><p><a style="color:#fff" href="/">OVERHUMAN</a></p>', { status: s, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
export async function mcpAuthorize(env, url) {
  await mcpTables(env);
  const q = k => url.searchParams.get(k) || '';
  const c = await clientOf(env, q('client_id'));
  if (!c) return page('Unknown client. Add the connector in Claude again. / Невідомий клієнт. Додай конектор у Claude ще раз.');
  const ru = q('redirect_uri');
  if (!redirectOk(c, ru)) return page('This return address is not registered for the client. / Ця адреса повернення не зареєстрована.');
  const state = q('state').slice(0, 500) || null;
  if (q('response_type') !== 'code') return Response.redirect(back(ru, { error: 'unsupported_response_type', state }), 302);
  if (q('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(q('code_challenge')))
    return Response.redirect(back(ru, { error: 'invalid_request', error_description: 'PKCE S256 required', state }), 302);
  const res = q('resource');
  if (res && res.replace(/\/+$/, '') !== mcpUrl(env) && res.replace(/\/+$/, '') !== mcpOrigin(env))
    return Response.redirect(back(ru, { error: 'invalid_target', state }), 302);
  const id = randomHex(16), t = now();
  await env.DB.prepare('INSERT INTO mcp_requests (id, client_id, redirect_uri, challenge, state, created_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)')
    .bind(id, c.client_id, ru, q('code_challenge'), state, t, t + MCP_REQ_TTL).run();
  return new Response(null, { status: 302, headers: { location: '/?claude=' + id } });
}
const hostOf = u => { try { return new URL(u).host; } catch (e) { return ''; } };
/* The app asks what it is about to allow: who, and where the answer goes. */
export async function mcpRequestInfo(env, url, me) {
  await mcpTables(env);
  const r = await env.DB.prepare('SELECT r.*, c.name FROM mcp_requests r JOIN mcp_clients c ON c.client_id = r.client_id WHERE r.id = ?1').bind(String(url.searchParams.get('id') || '').slice(0, 40)).first();
  if (!r || r.used_at || r.user_id || r.expires_at < now()) return json({ error: 'claude.expired' }, 410);
  return json({ client: r.name || null, host: hostOf(r.redirect_uri), local: loopback(r.redirect_uri) });
}
/* The services connected now, each once however often it was connected again: a grant that still has a token to go on
   with, and a yes whose code is not traded yet (so two at the same moment are both seen). Claude is one; Claude Code or
   another app that speaks MCP is another. */
const serviceKey = (name, client) => String(name || '').trim().toLowerCase() || client;
export async function mcpServices(env, userId) {
  await mcpTables(env);
  const t = now();
  const { results } = await env.DB.prepare(`SELECT g.client_id, g.client_name AS name FROM mcp_grants g
      WHERE g.user_id = ?1 AND g.revoked_at IS NULL AND EXISTS (SELECT 1 FROM mcp_tokens k WHERE k.grant_id = g.id AND k.used_at IS NULL AND k.expires_at > ?2)
    UNION ALL SELECT r.client_id, c.name FROM mcp_requests r JOIN mcp_clients c ON c.client_id = r.client_id
      WHERE r.user_id = ?1 AND r.used_at IS NULL AND r.code_exp > ?2`).bind(userId, t).all();
  return [...new Set((results || []).map(g => serviceKey(g.name, g.client_id)))];
}
/* Allow or refuse. Either way the request is spent, and the app is told
   where to send the browser. full(n): the plan has no room for one more beside
   n (worker/billing.js); refused so, the request is not spent, and connecting
   again what is connected already is never refused. */
export async function mcpDecide(env, me, body, full) {
  await mcpTables(env);
  const id = typeof body.id === 'string' ? body.id.slice(0, 40) : '';
  const r = await env.DB.prepare('SELECT r.*, c.name FROM mcp_requests r JOIN mcp_clients c ON c.client_id = r.client_id WHERE r.id = ?1').bind(id).first();
  if (!r || r.used_at || r.user_id || r.expires_at < now()) return json({ error: 'claude.expired' }, 410);
  if (body.allow !== true) {
    await env.DB.prepare('UPDATE mcp_requests SET used_at = ?1 WHERE id = ?2').bind(now(), id).run();
    return json({ redirect: back(r.redirect_uri, { error: 'access_denied', state: r.state }) });
  }
  const held = full ? await mcpServices(env, me.id) : [];
  if (full && !held.includes(serviceKey(r.name, r.client_id)) && await full(held.length)) return json({ error: 'claude.plan' }, 402);
  const code = randomHex(32);
  const done = await env.DB.prepare('UPDATE mcp_requests SET user_id = ?1, code_hash = ?2, code_exp = ?3 WHERE id = ?4 AND user_id IS NULL AND used_at IS NULL')
    .bind(me.id, await sha256Hex(code), now() + MCP_CODE_TTL, id).run();
  if (!done.meta || !done.meta.changes) return json({ error: 'claude.expired' }, 410);
  return json({ redirect: back(r.redirect_uri, { code, state: r.state, iss: mcpOrigin(env) }) });
}

/* ---------- token ---------- */
const tokErr = (error, d, s = 400) => pub({ error, error_description: d }, s);
async function issue(env, grantId, userId) {
  const access = 'oha_' + randomHex(32), refresh = 'ohr_' + randomHex(32), t = now();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO mcp_tokens (hash, grant_id, user_id, kind, expires_at) VALUES (?1, ?2, ?3, ?4, ?5)').bind(await sha256Hex(access), grantId, userId, 'access', t + MCP_ACCESS_TTL),
    env.DB.prepare('INSERT INTO mcp_tokens (hash, grant_id, user_id, kind, expires_at) VALUES (?1, ?2, ?3, ?4, ?5)').bind(await sha256Hex(refresh), grantId, userId, 'refresh', t + MCP_REFRESH_TTL),
  ]);
  return { access_token: access, token_type: 'Bearer', expires_in: MCP_ACCESS_TTL / 1000, refresh_token: refresh, scope: SCOPE };
}
async function revokeGrant(env, grantId) {
  await env.DB.batch([
    env.DB.prepare('UPDATE mcp_grants SET revoked_at = ?1 WHERE id = ?2 AND revoked_at IS NULL').bind(now(), grantId),
    env.DB.prepare('DELETE FROM mcp_tokens WHERE grant_id = ?1').bind(grantId),
  ]);
}
export async function mcpToken(env, form) {
  await mcpTables(env);
  if (!form) return tokErr('invalid_request', 'form body expected');
  const f = k => String(form.get(k) || '');
  const c = await clientOf(env, f('client_id'));
  if (!c) return tokErr('invalid_client', 'unknown client', 401);
  if (f('grant_type') === 'authorization_code') {
    const code = f('code'), ver = f('code_verifier');
    if (!code || !/^[A-Za-z0-9._~-]{43,128}$/.test(ver)) return tokErr('invalid_request', 'code and code_verifier required');
    const r = await env.DB.prepare('SELECT * FROM mcp_requests WHERE code_hash = ?1').bind(await sha256Hex(code)).first();
    if (!r || r.client_id !== c.client_id || r.used_at || !r.code_exp || r.code_exp < now()) return tokErr('invalid_grant', 'code unknown, used or expired');
    /* Spent before anything else, so a second exchange of the same code fails. */
    const spent = await env.DB.prepare('UPDATE mcp_requests SET used_at = ?1 WHERE id = ?2 AND used_at IS NULL').bind(now(), r.id).run();
    if (!spent.meta || !spent.meta.changes) return tokErr('invalid_grant', 'code already used');
    if (f('redirect_uri') && f('redirect_uri') !== r.redirect_uri) return tokErr('invalid_grant', 'redirect_uri differs');
    if (b64url(await sha256Raw(ver)) !== r.challenge) return tokErr('invalid_grant', 'PKCE verification failed');
    const user = await env.DB.prepare('SELECT id FROM users WHERE id = ?1').bind(r.user_id).first();
    if (!user) return tokErr('invalid_grant', 'account gone');
    const gid = uid();
    await env.DB.prepare('INSERT INTO mcp_grants (id, user_id, client_id, client_name, created_at) VALUES (?1, ?2, ?3, ?4, ?5)').bind(gid, r.user_id, c.client_id, c.name, now()).run();
    return pub(await issue(env, gid, r.user_id));
  }
  if (f('grant_type') === 'refresh_token') {
    const h = await sha256Hex(f('refresh_token'));
    const tk = await env.DB.prepare("SELECT t.*, g.client_id, g.revoked_at FROM mcp_tokens t JOIN mcp_grants g ON g.id = t.grant_id WHERE t.hash = ?1 AND t.kind = 'refresh'").bind(h).first();
    if (!tk || tk.revoked_at || tk.client_id !== c.client_id || tk.expires_at < now()) return tokErr('invalid_grant', 'refresh token unknown or expired');
    /* Rotation: a refresh token works once. Shown a second time, it was
       copied — the whole grant goes. */
    if (tk.used_at) { await revokeGrant(env, tk.grant_id); return tokErr('invalid_grant', 'refresh token reused; access revoked'); }
    const spent = await env.DB.prepare('UPDATE mcp_tokens SET used_at = ?1 WHERE hash = ?2 AND used_at IS NULL').bind(now(), h).run();
    if (!spent.meta || !spent.meta.changes) { await revokeGrant(env, tk.grant_id); return tokErr('invalid_grant', 'refresh token reused; access revoked'); }
    await env.DB.prepare("DELETE FROM mcp_tokens WHERE grant_id = ?1 AND kind = 'access'").bind(tk.grant_id).run();
    return pub(await issue(env, tk.grant_id, tk.user_id));
  }
  return tokErr('unsupported_grant_type', 'authorization_code or refresh_token');
}
/* RFC 7009: always 200, whatever the token was. */
export async function mcpRevoke(env, form) {
  await mcpTables(env);
  const tk = form && form.get('token') ? await env.DB.prepare('SELECT grant_id FROM mcp_tokens WHERE hash = ?1').bind(await sha256Hex(String(form.get('token')))).first() : null;
  if (tk) await revokeGrant(env, tk.grant_id);
  return new Response(null, { status: 200, headers: CORS });
}

/* ---------- the app's list of connections ---------- */
export async function mcpGrants(env, me, services) {
  await mcpTables(env);
  const { results } = await env.DB.prepare('SELECT id, client_name, created_at, last_used_at FROM mcp_grants WHERE user_id = ?1 AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 50').bind(me.id).all();
  return json({ url: mcpUrl(env), services: services || await mcpServices(env, me.id), grants: (results || []).map(g => ({ id: g.id, name: g.client_name || null, since: g.created_at, used: g.last_used_at || null })) });
}
export async function mcpGrantRevoke(env, me, body) {
  await mcpTables(env);
  const g = await env.DB.prepare('SELECT id FROM mcp_grants WHERE id = ?1 AND user_id = ?2').bind(String(body.id || '').slice(0, 40), me.id).first();
  if (!g) return json({ error: 'claude.noGrant' }, 404);
  await revokeGrant(env, g.id);
  return json({ ok: true });
}
/* Account deletion: everything this file holds about the person. */
export async function mcpForget(env, userId) {
  await mcpTables(env);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM mcp_tokens WHERE user_id = ?1').bind(userId),
    env.DB.prepare('DELETE FROM mcp_grants WHERE user_id = ?1').bind(userId),
    env.DB.prepare('DELETE FROM mcp_requests WHERE user_id = ?1').bind(userId),
  ]);
}
export async function mcpSweep(env) {
  await mcpTables(env);
  const t = now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM mcp_requests WHERE expires_at < ?1').bind(t - 86400000),
    env.DB.prepare('DELETE FROM mcp_tokens WHERE expires_at < ?1').bind(t),
    /* A client registered and never used: Claude registers one per new connection. */
    env.DB.prepare('DELETE FROM mcp_clients WHERE created_at < ?1 AND client_id NOT IN (SELECT client_id FROM mcp_grants WHERE revoked_at IS NULL) AND client_id NOT IN (SELECT client_id FROM mcp_requests)').bind(t - 7 * 86400000),
  ]);
}

/* ---------- the MCP endpoint (streamable HTTP, JSON answers) ---------- */
const unauth = (env, why) => new Response(JSON.stringify({ error: 'invalid_token', error_description: why }), { status: 401, headers: Object.assign({
  'content-type': 'application/json', 'cache-control': 'no-store',
  'www-authenticate': 'Bearer resource_metadata="' + prmUrl(env) + '", scope="' + SCOPE + '"' + (why ? ', error="invalid_token"' : '') }, CORS) });
async function bearer(env, req) {
  const m = (req.headers.get('authorization') || '').match(/^Bearer\s+(\S+)$/i);
  if (!m) return null;
  await mcpTables(env);
  const tk = await env.DB.prepare("SELECT t.user_id, t.grant_id, t.expires_at, g.revoked_at FROM mcp_tokens t JOIN mcp_grants g ON g.id = t.grant_id WHERE t.hash = ?1 AND t.kind = 'access'").bind(await sha256Hex(m[1])).first();
  if (!tk || tk.revoked_at || tk.expires_at < now()) return false;
  return tk;
}
/* Keyed by the grant, a random id deleted with the account, so the row in
   rate_hits leads back to nobody afterwards. */
async function overLimit(env, grantId) {
  const k = await sha256Hex('mcp:' + grantId), t = now();
  await env.DB.prepare('DELETE FROM rate_hits WHERE k = ?1 AND at < ?2').bind(k, t - 3600000).run();
  const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM rate_hits WHERE k = ?1').bind(k).first();
  if (c && c.n >= MCP_CALLS_PER_HOUR) return true;
  await env.DB.prepare('INSERT INTO rate_hits (k, at, until) VALUES (?1, ?2, ?3)').bind(k, t, t + 3600000).run();
  return false;
}
const rpcOk = (id, result) => ({ jsonrpc: '2.0', id, result });
const rpcErr = (id, code, message) => ({ jsonrpc: '2.0', id: id === undefined ? null : id, error: { code, message } });

/* deps: { readState(env, userId) → { enc, data }, ensureRate(env) } from worker/index.js */
export async function mcpHandle(req, env, deps) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: Object.assign({ allow: 'POST, OPTIONS' }, CORS) });
  const who = await bearer(env, req);
  if (!who) return unauth(env, who === false ? 'expired or revoked' : '');
  if (deps.ready) await deps.ready(env);                 // rate_hits, for the per-account limit
  let msg;
  try { msg = JSON.parse(await req.text()); } catch (e) { return pub(rpcErr(null, -32700, 'Parse error'), 400); }
  const batch = Array.isArray(msg), list = (batch ? msg : [msg]).slice(0, 20);
  const out = [];
  for (const m of list) {
    const r = await answer(env, who, m, deps);
    if (r) out.push(r);
  }
  env.DB.prepare('UPDATE mcp_grants SET last_used_at = ?1 WHERE id = ?2').bind(now(), who.grant_id).run().catch(() => {});
  if (!out.length) return new Response(null, { status: 202, headers: CORS });
  return pub(batch ? out : out[0]);
}
async function answer(env, who, m, deps) {
  if (!m || typeof m !== 'object' || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return rpcErr(m && m.id, -32600, 'Invalid Request');
  const note = m.id === undefined || m.id === null;
  if (note) return null;                                     // notifications/initialized and the like
  const p = m.params && typeof m.params === 'object' ? m.params : {};
  if (m.method === 'initialize') {
    const v = VERSIONS.indexOf(p.protocolVersion) >= 0 ? p.protocolVersion : VERSIONS[0];
    return rpcOk(m.id, { protocolVersion: v, capabilities: { tools: { listChanged: false } },
      serverInfo: { name: 'overhuman', title: 'OVERHUMAN', version: '1.0.0' },
      instructions: 'Read-only access to one OVERHUMAN account: strength sessions, food log, bodyweight and measurements, sleep/HRV/activities. Dates are YYYY-MM-DD in the person\'s own calendar. Weights in kg. Only what the person has synced to their account is visible. Start with get_overview.' });
  }
  if (m.method === 'ping') return rpcOk(m.id, {});
  if (m.method === 'tools/list') return rpcOk(m.id, { tools: TOOLS.map(t => ({ name: t.name, title: t.title, description: t.description, inputSchema: t.schema, annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false, title: t.title } })) });
  if (m.method === 'resources/list') return rpcOk(m.id, { resources: [] });
  if (m.method === 'prompts/list') return rpcOk(m.id, { prompts: [] });
  if (m.method === 'tools/call') {
    const tool = TOOLS.find(t => t.name === p.name);
    if (!tool) return rpcErr(m.id, -32602, 'Unknown tool: ' + String(p.name).slice(0, 60));
    if (await overLimit(env, who.grant_id)) return rpcOk(m.id, { isError: true, content: [{ type: 'text', text: 'Too many calls this hour (limit ' + MCP_CALLS_PER_HOUR + '). Try again later.' }] });
    let st;
    try { st = await loadState(env, who.user_id, deps); } catch (e) { return rpcOk(m.id, { isError: true, content: [{ type: 'text', text: 'Could not read the account data.' }] }); }
    if (!st) return rpcOk(m.id, { content: [{ type: 'text', text: JSON.stringify({ note: 'This account has no synced data yet. The person needs to sign in to the OVERHUMAN app with sync on.' }) }] });
    let res;
    try { res = tool.run(st, p.arguments && typeof p.arguments === 'object' ? p.arguments : {}); }
    catch (e) { return rpcOk(m.id, { isError: true, content: [{ type: 'text', text: String(e && e.message || e).slice(0, 300) }] }); }
    let text = JSON.stringify(res);
    if (text.length > 200000) text = JSON.stringify({ note: 'Result too large; ask for a shorter date range.', size: text.length });
    return rpcOk(m.id, { content: [{ type: 'text', text }], structuredContent: res });
  }
  return rpcErr(m.id, -32601, 'Method not found');
}
async function loadState(env, userId, deps) {
  const s = await deps.readState(env, userId);
  if (!s || !s.data) return null;
  if (s.enc !== 'gzip64') return JSON.parse(s.data);
  const bin = Uint8Array.from(atob(s.data), c => c.charCodeAt(0));
  const txt = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  return JSON.parse(txt);
}

/* ---------- tools: pure reads of the snapshot ---------- */
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const iso = d => d.toISOString().slice(0, 10);
const addD = (s, n) => iso(new Date(Date.parse(s + 'T00:00:00Z') + n * 86400000));
/* from/to as given, else the last N days up to the newest date the data has
   (the server's clock is UTC; the person's "today" may differ by a day). */
function range(a, defDays, maxDays) {
  let to = DAY.test(a.to || '') ? a.to : iso(new Date(now() + 14 * 3600000));
  let from = DAY.test(a.from || '') ? a.from : addD(to, -(defDays - 1));
  if (from > to) [from, to] = [to, from];
  if (addD(from, maxDays - 1) < to) from = addD(to, -(maxDays - 1));
  return { from, to };
}
const inR = (d, r) => typeof d === 'string' && d >= r.from && d <= r.to;
const r1 = v => Math.round(+v * 10) / 10;
const gone = st => { const g = st.gone && typeof st.gone === 'object' ? st.gone : {}; return (k, id) => !!g[k + ':' + id]; };
function exName(st) {
  const custom = {}; (Array.isArray(st.customEx) ? st.customEx : []).forEach(e => { if (e && e.id) custom[e.id] = e.name || e.en || e.id; });
  return id => custom[id] || String(id || '').replace(/^s_/, '').replace(/_/g, ' ');
}
/* The best work set of one exercise in one session by estimated 1RM, the way
   domain/meso.js topSet() picks it: load with the lifter's weight where the
   movement carries it (the weigh-in nearest the day), Epley with RIR. */
function bestSet(st, exId, sets, date) {
  const bw = st.profile && Array.isArray(st.profile.bw) ? st.profile.bw.filter(b => b && DAY.test(b.date || '')) : [];
  const f = +CATBW.BWF[exId] || 0, body = f ? LOAD.bwNearest(bw, date) : 0;
  let best = null, top = -1;
  sets.forEach(x => {
    const L = LOAD.loadFrom(+x.w || 0, f, !!CATBW.ASSIST[exId], body);
    const e = SETS.e1rm(L, +x.reps || 0, SETS.setRIR(x));
    if (e > top) { top = e; best = { set: x, load: L, e1rm: e }; }
  });
  return best;
}
/* Two dumbbells of the logged weight or one: the app's own rule (domain/load.js bellsOf), so the volume matches its screens. */
function bells(st, exId) {
  const e = (Array.isArray(st.customEx) ? st.customEx : []).find(x => x && x.id === exId) || CATBW.CAT.find(x => x.id === exId);
  return e ? LOAD.bellsOf(e, LOAD.sideOf(e, e.uk || ''), ((st.settings || {}).wmode || {})[exId], CATBW) : 1;
}
function sessionsOf(st) {
  const isGone = gone(st);
  return (Array.isArray(st.sessions) ? st.sessions : []).filter(s => s && DAY.test(s.date || '') && !isGone('sess', s.id));
}
function sessionOut(st, s) {
  const nm = exName(st);
  return { date: s.date, name: s.dayName || null, duration_min: +s.durationMin || null,
    exercises: (s.entries || []).map(e => ({ exercise: nm(e.exId), id: e.exId,
      sets: (e.sets || []).filter(x => x && x.done !== false).map(x => Object.assign({ kg: +x.w || 0, reps: +x.reps || 0 }, x.rir != null ? { rir: +x.rir } : {}, x.warm ? { warmup: true } : {})),
      note: e.note || undefined })) };
}
const TOOLS = [
  { name: 'get_overview', title: 'Overview',
    description: 'Profile, goal, latest bodyweight, current training block, food targets, and how much data exists. Call first.',
    schema: { type: 'object', properties: {}, additionalProperties: false },
    run(st) {
      const p = st.profile || {}, ss = sessionsOf(st), bw = (p.bw || []).filter(b => b && DAY.test(b.date || '')).sort((a, b) => a.date < b.date ? 1 : -1);
      const meso = (st.mesos || []).find(m => m && m.active) || null;
      const food = (st.food && Array.isArray(st.food.log) ? st.food.log : []);
      const days = Object.keys(st.daily || {}).filter(d => DAY.test(d)).sort();
      return { profile: { goal: p.goal || null, sex: p.sex || null, born_year: p.born || null, height_cm: p.height || null, unit: (st.settings || {}).unit || 'kg' },
        bodyweight_latest: bw[0] ? { date: bw[0].date, kg: bw[0].kg } : null,
        training_block: meso ? { name: meso.name || null, start: meso.start || null, weeks: meso.weeks || null, goal: meso.goal || null, days: (meso.days || []).map(d => d && d.name) } : null,
        food_targets: st.food && st.food.goals ? st.food.goals : null,
        data: { sessions: ss.length, first_session: ss.length ? ss.map(s => s.date).sort()[0] : null, last_session: ss.length ? ss.map(s => s.date).sort().pop() : null,
          food_entries: food.length, bodyweight_entries: bw.length, measurement_entries: (p.ms || []).length,
          recovery_days: days.length, activities: (st.activities || []).filter(x => x && !LINK_IDS.includes(x.via)).length } };
    } },
  { name: 'get_workouts', title: 'Strength sessions',
    description: 'Strength sessions in a date range with every exercise and working set (kg, reps, RIR). For dumbbells and kettlebells kg is the weight of one. Default: last 28 days. Max 180 days.',
    schema: { type: 'object', properties: { from: { type: 'string', description: 'YYYY-MM-DD' }, to: { type: 'string', description: 'YYYY-MM-DD' }, limit: { type: 'integer', minimum: 1, maximum: 100 } }, additionalProperties: false },
    run(st, a) {
      const r = range(a, 28, 180), lim = Math.max(1, Math.min(100, +a.limit || 50));
      const ss = sessionsOf(st).filter(s => inR(s.date, r)).sort((x, y) => x.date < y.date ? 1 : -1).slice(0, lim);
      return { range: r, sessions: ss.map(s => sessionOut(st, s)) };
    } },
  { name: 'get_exercise_history', title: 'One exercise over time',
    description: 'Every session of one exercise (name or part of it, e.g. "bench"): best work set and estimated 1RM per session, newest first. 1RM = Epley with reps in reserve, kg × (1 + (reps + RIR) / 30); on a bodyweight movement load_kg includes the lifter\'s weight that day. For dumbbells and kettlebells kg is the weight of one, and volume_kg counts both of a pair.',
    schema: { type: 'object', properties: { exercise: { type: 'string' }, limit: { type: 'integer', minimum: 1, maximum: 200 } }, required: ['exercise'], additionalProperties: false },
    run(st, a) {
      const q = String(a.exercise || '').trim().toLowerCase(); if (!q) throw new Error('exercise is required');
      const nm = exName(st), lim = Math.max(1, Math.min(200, +a.limit || 60)), rows = [], names = new Set();
      sessionsOf(st).sort((x, y) => x.date < y.date ? 1 : -1).forEach(s => (s.entries || []).forEach(e => {
        const n = nm(e.exId); if (n.toLowerCase().indexOf(q) < 0 && String(e.exId).toLowerCase().indexOf(q) < 0) return;
        const sets = (e.sets || []).filter(x => SETS.isWork(x) && +x.reps > 0);
        if (!sets.length) return;
        names.add(n);
        const b = bestSet(st, e.exId, sets, s.date), rir = SETS.setRIR(b.set);
        rows.push(Object.assign({ date: s.date, exercise: n, sets: sets.length,
          best_set: Object.assign({ kg: +b.set.w || 0, reps: +b.set.reps }, rir != null ? { rir } : {}) },
          b.load !== (+b.set.w || 0) ? { load_kg: r1(b.load) } : {},
          { e1rm_kg: b.e1rm > 0 ? r1(b.e1rm) : null,
            volume_kg: CATBW.ASSIST[e.exId] ? 0 : Math.round(sets.reduce((v, x) => v + (+x.w || 0) * (+x.reps || 0), 0) * bells(st, e.exId)) }));
      }));
      return { matched: [...names], history: rows.slice(0, lim) };
    } },
  { name: 'get_nutrition', title: 'Food by day',
    description: 'Daily totals of calories, protein, carbs and fat in a date range, with targets; set entries=true for each logged food. Default: last 14 days. Max 120 days.',
    schema: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' }, entries: { type: 'boolean' } }, additionalProperties: false },
    run(st, a) {
      const r = range(a, 14, 120), isGone = gone(st), days = {};
      (st.food && Array.isArray(st.food.log) ? st.food.log : []).forEach(x => {
        if (!x || !inR(x.date, r) || isGone('food', x.id) || !x.per) return;
        const k = (+x.g || 0) / 100, d = days[x.date] || (days[x.date] = { date: x.date, kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, items: 0, entries: a.entries ? [] : undefined });
        const kc = (+x.per.kcal || 0) * k, p = (+x.per.p || 0) * k, c = (+x.per.c || 0) * k, f = (+x.per.f || 0) * k;
        d.kcal += kc; d.protein_g += p; d.carbs_g += c; d.fat_g += f; d.items++;
        if (a.entries) d.entries.push({ name: x.name, g: +x.g, meal: x.meal || null, kcal: Math.round(kc), protein_g: r1(p) });
      });
      const out = Object.values(days).sort((x, y) => x.date < y.date ? 1 : -1).map(d => Object.assign(d, { kcal: Math.round(d.kcal), protein_g: r1(d.protein_g), carbs_g: r1(d.carbs_g), fat_g: r1(d.fat_g) }));
      return { range: r, targets: st.food && st.food.goals ? st.food.goals : null, note: 'Days with nothing logged are absent, not zero.', days: out };
    } },
  { name: 'get_body', title: 'Bodyweight and measurements',
    description: 'Bodyweight entries and body measurements (waist, chest, etc., cm) in a date range. Default: last 90 days. Max 730 days.',
    schema: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' } }, additionalProperties: false },
    run(st, a) {
      const r = range(a, 90, 730), p = st.profile || {};
      return { range: r,
        bodyweight: (p.bw || []).filter(b => b && inR(b.date, r)).map(b => ({ date: b.date, kg: +b.kg })).sort((x, y) => x.date < y.date ? 1 : -1),
        measurements: (p.ms || []).filter(m => m && inR(m.date, r)).map(m => ({ date: m.date, what: m.k, value: +m.v })).sort((x, y) => x.date < y.date ? 1 : -1) };
    } },
  { name: 'get_recovery', title: 'Sleep, HRV, activities',
    description: 'Per-day watch readings (sleep, HRV, resting heart rate, steps, stress, Body Battery) and non-strength activities (runs, rides, walks) in a date range. Default: last 14 days. Max 120 days.',
    schema: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' } }, additionalProperties: false },
    run(st, a) {
      const r = range(a, 14, 120), isGone = gone(st), d = st.daily && typeof st.daily === 'object' ? st.daily : {};
      const xg = new Set(Array.isArray(st.extGone) ? st.extGone : []);
      /* What came through Garmin's Starter connection is left out: Garmin's
         Developer Program Agreement (§5.2(o)) forbids passing it to a third
         party's product without Garmin's written approval. The phone marks
         those readings (via 'garmin_starter', gk = which fields). */
      const GK = ['rhr', 'steps', 'akcal', 'stress', 'im', 'sleep', 'hrv', 'bb'];
      const strip = o => { const c = Object.assign({}, o);
        if (c.via === 'garmin_starter' || Array.isArray(c.gk)) { (Array.isArray(c.gk) ? c.gk : GK).forEach(k => { delete c[k]; }); if (c.via === 'garmin_starter') delete c.dev; }
        delete c.via; delete c.at; delete c.gk; return c; };
      /* A night the person typed over the watch's (domain/activities.js dayRead): their own words, not Garmin's data. */
      const fix = st.sleepFix && typeof st.sleepFix === 'object' ? st.sleepFix : {};
      const night = k => { const f = fix[k]; return f && f.on ? { sleep: { total: ((+f.to - +f.from) % 1440 + 1440) % 1440 || 1440, typed_by_hand: true } } : {}; };
      /* A connected service's workouts too: Wahoo's agreement forbids passing them to anyone, with consent as well; the
         others wait for a question of their own (docs/legal/connection-terms.md). What one filled in on another workout is left out. */
      const own = x => { const c = Object.assign({}, x); (Array.isArray(x.srcs) ? x.srcs : []).forEach(q => { if (q && LINK_IDS.includes(q.via)) (q.keys || []).forEach(k => { delete c[k]; }); }); return c; };
      return { range: r,
        days: [...new Set(Object.keys(d).concat(Object.keys(fix).filter(k => fix[k] && fix[k].on)))].filter(k => inR(k, r)).sort().reverse()
          .map(k => Object.assign({ date: k }, strip(d[k] || {}), night(k))).filter(x => Object.keys(x).length > 1),
        activities: (Array.isArray(st.activities) ? st.activities : []).filter(x => x && x.via !== 'garmin_starter' && !LINK_IDS.includes(x.via) && inR(x.date, r) && !isGone('act', x.id) && !xg.has(x.ext)).map(own)
          .sort((x, y) => x.date < y.date ? 1 : -1).map(x => ({ date: x.date, time: x.t || null, type: x.type || null, name: x.name || null, duration_min: x.dur || null, distance_km: x.dist || null, avg_hr: x.hr || null, kcal: x.kcal || null, source: x.source || null, device: x.dev || null })) };
    } },
];
export const MCP_TOOLS = TOOLS;
