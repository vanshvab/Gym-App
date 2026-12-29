/* OVERHUMAN — Sign in with Apple, in the App Store app and on the website (Ivan, 24 Dec; App Review Guideline 4.8).

   Read on developer.apple.com, 24 Dec 2026:
     verifying a user        documentation/signinwithapple/verifying-a-user
     /auth/token, /auth/revoke  documentation/signinwithapplerestapi/generate-and-validate-tokens, revoke-tokens
     the client secret       documentation/accountorganizationaldatasharing/creating-a-client-secret
     deletion                documentation/technotes/tn3194-…
     account changes         documentation/signinwithapple/processing-changes-for-sign-in-with-apple-accounts
     the website             documentation/signinwithapple/incorporating-sign-in-with-apple-into-other-platforms

   The phone shows Apple's own sheet (the native shell) and hands over what Apple gave it; everything is decided here:
     POST /api/auth/apple/nonce   → {id, nonce}: `nonce` goes into Apple's request, `id` comes back with the answer
     POST /api/auth/apple         {id, token, code, given?, family?} → {token, user}, the same as the other ways in
     POST /api/auth/apple/events  {payload}: Apple's signed notice that a person changed something at Apple

   The identity token must be signed by a key Apple publishes, be from Apple, for this app, unexpired, and carry the
   nonce made here for this one sign-in. The authorization code is then traded at Apple for a refresh token, kept
   sealed for one purpose: taking the app's access back when the account is deleted.

   The website goes to Apple's own page and comes back, as with Google (worker/oauth.js):
     GET  /api/auth/apple/start     → 302 to Apple, with this browser's pin in a cookie
     POST /api/auth/apple/callback  ← Apple's form (code, id_token, state, user) → 303 to /?signin=<one-time code>, never a token,
                                      or /?signin_error=<code>
   The return is a POST from another site, which a SameSite=Lax cookie does not ride on, so this one is SameSite=None. What
   protects the person is unchanged: the cookie is a secret only their browser holds, `state` is its hash, and both must
   meet. A form sent from elsewhere brings no cookie, or one whose hash is not its state, and is refused before the
   sign-in under way is touched. Apple documents no PKCE; the nonce, single use and the client secret stand in its place.

   Who it is: worker/oauth.js oauthUser, the same rule as Google — Apple's stable id first, and an address only
   when Apple says it is verified. A private relay address is an address like any other.

   Secrets, by name (SETUP.md): APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (the .p8 file's text), APPLE_CLIENT_ID (the
   app's bundle id), APPLE_WEB_CLIENT_ID (the website's Services ID). The first three serve both; without its own id a
   way in answers 503 apple.off and shows no button. A token for one id is never taken in the other's way, and both open
   the same account: Apple's id of a person is one for all of a team's apps and sites.

   Errors are codes, worded on the phone (strings/signin.js): apple.off, apple.token, apple.mail, apple.down. */

import { randomHex, sha256Hex, sameHex, uid, jwtParts, jwtSigned, jwtSignEs256, hmacSha256, sealText, openText } from './lib/crypto.js';
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { str } from './input.js';
import { oauthTables, oauthUser, issueExchange, newDrop, newCookie, OA_NEW_TTL } from './oauth.js';
import { sexualText } from './moderation.js';

const APPLE = 'https://appleid.apple.com';
const FLOW_TTL = 10 * 60 * 1000;          // long enough for Apple's sheet
const KEYS_TTL = 24 * 3600 * 1000;        // Apple's published keys are asked for again after a day…
const KEYS_GAP = 5 * 60 * 1000;           // …or when a token names a new one, at most this often
const SECRET_TTL = 5 * 60;                // seconds; a client secret is made for one call
const GONE_MAX = 30 * 24 * 3600 * 1000;   // how long a revocation Apple does not answer is tried
const TIMEOUT = 10000;
const now = () => Date.now();

/* `way`: 'app' (the bundle id) or 'web' (the Services ID); null when that way is not set up. */
const CLIENT_OF = { app: 'APPLE_CLIENT_ID', web: 'APPLE_WEB_CLIENT_ID' };
function conf(env, way) {
  const v = k => String((env && env[k]) || '').trim();
  const c = { team: v('APPLE_TEAM_ID'), key: v('APPLE_KEY_ID'), pem: v('APPLE_PRIVATE_KEY'), client: v(CLIENT_OF[way]) };
  return c.team && c.key && c.pem && c.client ? c : null;
}
export const appleReady = (env, way) => !!conf(env, way);

export async function appleTables(env) {
  return once(env, 'apple', async e => {
    await e.DB.prepare(`CREATE TABLE IF NOT EXISTS apple_tokens (
      id TEXT PRIMARY KEY, user_id TEXT, subject TEXT, client TEXT NOT NULL, refresh TEXT NOT NULL, created_at INTEGER NOT NULL, gone_at INTEGER)`).run();
    await e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_apple_tokens_user ON apple_tokens(user_id)').run();
  });
}

/* ---------- Apple's keys and tokens ---------- */
let KEYS = { at: 0, list: [] };
async function appleKey(kid) {
  const find = () => KEYS.list.find(k => k && k.kid === kid), age = now() - KEYS.at;
  if (age < (find() ? KEYS_TTL : KEYS_GAP)) return find() || null;
  const r = await fetch(APPLE + '/auth/keys', { signal: AbortSignal.timeout(TIMEOUT) });
  const d = r.ok ? await r.json() : null;
  if (!d || !Array.isArray(d.keys)) throw new Error('apple keys ' + r.status);
  KEYS = { at: now(), list: d.keys };
  return find() || null;
}
/* The claims of a token Apple signed for this client id, or null. Throws when Apple's keys cannot be read. */
async function appleClaims(c, token) {
  const p = jwtParts(token);
  if (!p || typeof p.head.kid !== 'string') return null;
  const k = await appleKey(p.head.kid);
  if (!k || !(await jwtSigned(k, p))) return null;
  return p.claims.iss === APPLE && p.claims.aud === c.client ? p.claims : null;
}
async function post(c, path, form) {
  const t = Math.floor(now() / 1000);
  const secret = await jwtSignEs256(c.pem, { kid: c.key }, { iss: c.team, iat: t, exp: t + SECRET_TTL, aud: APPLE, sub: c.client });
  return fetch(APPLE + path, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(Object.assign({ client_id: c.client, client_secret: secret }, form)).toString(), signal: AbortSignal.timeout(TIMEOUT) });
}
/* What seals a refresh token at rest: made from the private key, so there is no fifth secret to set. */
async function sealKey(c) { return btoa(String.fromCharCode(...await hmacSha256(c.pem, 'overhuman: apple refresh token'))); }

/* ---------- signing in ---------- */
const FLOW = { app: 'apple', web: 'apple-web' };
async function flowNew(env, way, ask) {
  await oauthTables(env);
  const id = randomHex(32), nonce = await sha256Hex(id);
  await env.DB.prepare("INSERT INTO oauth_flow (state, provider, verifier, origin, created_at, expires_at, ask) VALUES (?1,?2,'','',?3,?4,?5)")
    .bind(nonce, FLOW[way], now(), now() + FLOW_TTL, ask ? 1 : null).run();
  return { id, nonce };
}
export async function appleNonce(env, body) {
  return conf(env, 'app') ? json(await flowNew(env, 'app', body && body.ask)) : fail('apple.off', 503);
}

/* {user}, {fresh}: nobody has this address yet (worker/oauth.js newKeep), or {res}: the refusal to answer with. */
export async function appleSignIn(env, body, deps) {
  const r = await signIn(env, 'app', body, deps);
  return r.user || r.fresh ? r : { res: fail(r.code, r.status) };
}

/* ---------- the website ---------- */
const PIN = '__Secure-oh_apple', PIN_ATTR = '; Path=/api/auth/apple; HttpOnly; Secure; SameSite=None';
const back = url => url.origin + '/api/auth/apple/callback';     // registered at Apple letter for letter
export async function appleStart(env, url) {
  const c = conf(env, 'web'); if (!c) return fail('apple.off', 503);
  const f = await flowNew(env, 'web', url.searchParams.get('ask'));
  const q = new URLSearchParams({ client_id: c.client, redirect_uri: back(url), response_type: 'code id_token', scope: 'name email',
    response_mode: 'form_post', state: f.nonce, nonce: f.nonce }).toString().replace(/\+/g, '%20');
  return new Response(null, { status: 302, headers: { location: APPLE + '/auth/authorize?' + q, 'cache-control': 'no-store',
    'set-cookie': PIN + '=' + f.id + '; Max-Age=' + FLOW_TTL / 1000 + PIN_ATTR } });
}
export async function appleCallback(env, url, raw, cookie, deps) {
  const f = new URLSearchParams(typeof raw === 'string' ? raw : ''), home = q => new Response(null, { status: 303,
    headers: { location: url.origin + '/' + q, 'cache-control': 'no-store', 'set-cookie': PIN + '=; Max-Age=0' + PIN_ATTR } });
  const m = String(cookie || '').match(new RegExp('(?:^|;\\s*)' + PIN + '=([0-9a-f]{64})(?:;|$)')), id = m ? m[1] : '';
  if (!id || !sameHex(f.get('state') || '', await sha256Hex(id))) {
    const r = home('?signin_error=apple.token'); r.headers.delete('set-cookie'); return r;     // a stranger's form does not end the real sign-in
  }
  if (f.get('error')) return home(f.get('error') === 'user_cancelled_authorize' ? '' : '?signin_error=apple.token');
  let n = {}; try { n = (JSON.parse(f.get('user') || '{}') || {}).name || {}; } catch (e) { n = {}; }
  const r = await signIn(env, 'web', { id, token: f.get('id_token'), code: f.get('code'), given: n.firstName, family: n.lastName, redirect: back(url) }, deps);
  if (r.fresh) { const h = home('?signin_new=apple'); h.headers.append('set-cookie', newCookie(r.fresh)); return h; }
  return home(r.user ? '?signin=' + await issueExchange(env, r.user.id, { via: 'apple' }) : '?signin_error=' + r.code);
}

/* ---------- both ways ----------
   {user}, {fresh}, or {code, status}. body: {id, token, code, given?, family?}, and on the website the address Apple came back to. */
async function signIn(env, way, body, deps) {
  const c = conf(env, way), no = (code, status) => ({ code, status });
  if (!c) return no('apple.off', 503);
  await oauthTables(env); await appleTables(env);
  const id = str(body.id, 100), token = str(body.token, 8000), code = str(body.code, 2000);
  if (!id || !token || !code) return no('apple.token', 400);
  /* Spent before anything is looked at, so one answer from Apple opens one session. */
  const nonce = await sha256Hex(id);
  const used = await env.DB.prepare("UPDATE oauth_flow SET used_at = ?1 WHERE state = ?2 AND provider = ?3 AND used_at IS NULL AND expires_at > ?1").bind(now(), nonce, FLOW[way]).run();
  if (!used.meta || !used.meta.changes) return no('apple.token', 401);
  const flow = await env.DB.prepare('SELECT ask FROM oauth_flow WHERE state = ?1').bind(nonce).first();
  let who, tok;
  try {
    who = await appleClaims(c, token);
    if (!who || !who.sub || !(who.exp * 1000 > now()) || !sameHex(who.nonce, nonce)) return no('apple.token', 401);
    const r = await post(c, '/auth/token', Object.assign({ grant_type: 'authorization_code', code }, body.redirect ? { redirect_uri: body.redirect } : null));
    tok = await r.json().catch(() => null);
    if (!r.ok || !tok) { console.log('apple token', r.status, tok && tok.error); return tok && tok.error === 'invalid_grant' ? no('apple.token', 401) : no('apple.down', 502); }
    /* The code is the same person's as the token. */
    const same = await appleClaims(c, tok.id_token);
    if (!same || same.sub !== who.sub || !tok.refresh_token) return no('apple.token', 401);
  } catch (e) { console.log('apple', e && e.message); return no('apple.down', 502); }
  const verified = who.email_verified === true || who.email_verified === 'true';
  /* Apple gives the name to the phone alone, once. It fills an empty one, and friends will read it. */
  const name = str([body.given, body.family].map(x => str(x, 40).trim()).filter(Boolean).join(' '), 40);
  const user = await oauthUser(env, 'apple', { sub: String(who.sub), email: verified && who.email ? String(who.email).trim().toLowerCase() : null,
    name: name && !sexualText(name) ? name : null }, deps);
  if (!user) return no('apple.mail', 409);
  /* An app from before the date of birth was asked: it is told to open again (worker/index.js ageNo), and nothing waits. */
  if (way === 'app' && user.fresh && !(flow && flow.ask)) { await newDrop(env, '', user.fresh); return no('age.ask', 403); }
  /* Until the person answers, the access is nobody's and is taken back at Apple when the time is up (appleSweep). */
  const gone = user.fresh ? now() + OA_NEW_TTL : null;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM apple_tokens WHERE subject = ?1 AND client = ?2').bind(String(who.sub), c.client),
    env.DB.prepare('INSERT INTO apple_tokens (id, user_id, subject, client, refresh, created_at, gone_at) VALUES (?1,?2,?3,?4,?5,?6,?7)')
      .bind(uid(), user.fresh ? null : user.id, String(who.sub), c.client, await sealText(await sealKey(c), tok.refresh_token), now(), gone),
  ]);
  return user.fresh ? { fresh: user.fresh } : { user };
}

/* ---------- letting go ---------- */
/* The access of deleted accounts taken back at Apple. Called by the deletion itself, and by the cron for what Apple did
   not answer; after 30 days the row goes either way. */
export async function appleSweep(env) {
  await appleTables(env);
  await env.DB.prepare('DELETE FROM apple_tokens WHERE gone_at < ?1').bind(now() - GONE_MAX).run();
  /* A question nobody answered in time: only the sealed key waits for Apple, not whose it was. */
  await env.DB.prepare('UPDATE apple_tokens SET subject = NULL WHERE user_id IS NULL AND gone_at <= ?1').bind(now()).run();
  const c = conf(env, 'app') || conf(env, 'web'); if (!c) return;
  const { results } = await env.DB.prepare('SELECT id, client, refresh FROM apple_tokens WHERE gone_at <= ?1 ORDER BY gone_at LIMIT 10').bind(now()).all();
  for (const r of results || []) {
    const token = await openText(await sealKey(c), r.refresh);
    if (token) {
      const a = await post({ ...c, client: r.client }, '/auth/revoke', { token, token_type_hint: 'refresh_token' });
      if (!a.ok) { console.log('apple revoke', a.status); continue; }
    }
    await env.DB.prepare('DELETE FROM apple_tokens WHERE id = ?1').bind(r.id).run();
  }
}

/* Apple's notice. consent-revoked: the person stopped using their Apple Account with the app. account-deleted: the
   Apple Account itself is gone. Either way the person is signed out everywhere and the token, void now, goes; the second
   also ends the link, since that Apple id never returns. The account and its records stay the person's: they delete it
   themselves, and may have another way in. Notices about mail forwarding need nothing from us. */
export async function appleEvents(env, body) {
  const ways = ['app', 'web'].map(w => conf(env, w)).filter(Boolean); if (!ways.length) return fail('apple.off', 503);
  let p;
  try { for (const c of ways) p = p || await appleClaims(c, str(body.payload, 8000)); }
  catch (e) { console.log('apple', e && e.message); return fail('apple.down', 502); }
  let ev = p && p.events;
  if (typeof ev === 'string') { try { ev = JSON.parse(ev); } catch (e) { ev = null; } }
  if (!ev || typeof ev.sub !== 'string') return fail('apple.token', 401);
  if (ev.type !== 'consent-revoked' && ev.type !== 'account-deleted') return json({ ok: true });
  await oauthTables(env); await appleTables(env);
  const link = await env.DB.prepare("SELECT user_id FROM identities WHERE provider = 'apple' AND subject = ?1").bind(ev.sub).first();
  if (!link) return json({ ok: true });
  /* A notice that arrives late, after the person signed in with Apple again, is about the time before. */
  const at = +ev.event_time > 1e12 ? +ev.event_time : +ev.event_time * 1000;
  const tk = await env.DB.prepare('SELECT MAX(created_at) AS created_at FROM apple_tokens WHERE subject = ?1').bind(ev.sub).first();
  if (ev.type === 'consent-revoked' && (!tk || !tk.created_at || !(at >= tk.created_at - 1000))) return json({ ok: true });
  await env.DB.batch([
    env.DB.prepare('DELETE FROM apple_tokens WHERE subject = ?1').bind(ev.sub),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(link.user_id),
    ...(ev.type === 'account-deleted' ? [env.DB.prepare("DELETE FROM identities WHERE provider = 'apple' AND subject = ?1").bind(ev.sub)] : []),
  ]);
  return json({ ok: true });
}
