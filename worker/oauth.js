/* OVERHUMAN — signing in with Google (Apple: worker/apple.js, which finds its person here too)

   The only thing a provider has to give us is a VERIFIED email address.
   Everything after that already exists: userForEmail() finds or makes the
   person, createSession() issues the token, currentUser() reads it back. So
   this file is a way in, not a second kind of account.

   Why the whole dance happens in the Worker. The client secret may never
   reach the phone, so the code exchange cannot happen there; and the
   session token may never travel in a URL, because a URL is kept in
   history, handed to the next site in Referer, and copied into logs by
   everything it passes. The browser therefore comes back carrying a
   one-time code that is worth nothing on its own: it lives sixty seconds,
   dies the first time it is used, and is traded for the real token over a
   POST the app makes itself.

   PKCE is here even though this is a confidential client with a secret. It
   costs two fields and it closes the case where an authorization code is
   intercepted on the way back — a redirect through a phone's browser passes
   through more hands than a server-to-server call.                         */

import { randomHex, sha256Raw, sha256Hex, b64url, b64urlDecode, sameHex } from './lib/crypto.js';
import { once } from './lib/db.js';
import { sexualText } from './moderation.js';
import { avatarCheck, avatarB64, AVA_MAX } from './avatar.js';

const OA_FLOW_TTL = 10 * 60 * 1000;   /* long enough to pick an account */
const OA_CODE_TTL = 60 * 1000;        /* the app redeems it immediately */
const OA_NEW_TTL = 30 * 60 * 1000;    /* long enough to sign in to the account they already have, by a letter too */
const OA_NEW_COOKIE = '__Secure-oh_new';

const GOOGLE = {
  id: 'google',
  auth: 'https://accounts.google.com/o/oauth2/v2/auth',
  token: 'https://oauth2.googleapis.com/token',
  scope: 'openid email profile',
  iss: ['https://accounts.google.com', 'accounts.google.com']
};
const PROVIDERS = { google: GOOGLE };

const oaNow = () => Date.now();
const oaRandom = randomHex;
const oaSha256Raw = sha256Raw;
const oaSha256Hex = sha256Hex;
/* base64url, which is what PKCE and JWT both speak and what btoa does not. */
const oaB64Url = b64url;
const oaB64UrlDecode = b64urlDecode;

async function oauthTables(env) { return once(env, 'oauth', oauthMake); }
async function oauthMake(env) {
  await env.DB.batch([
    /* The link is to the provider's own stable subject, not to the address.
       An address can change hands, and Apple hands out a different one per
       app; a subject is the same person forever. The email is kept only to
       show which account is linked. */
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS identities (
      provider TEXT NOT NULL, subject TEXT NOT NULL, user_id TEXT NOT NULL,
      email TEXT, created_at INTEGER NOT NULL,
      PRIMARY KEY (provider, subject))`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_identities_user ON identities(user_id)'),
    /* One row per trip to the provider. Holds the PKCE verifier, which must
       never leave the server, and the state, which is what proves the
       browser coming back is the one that left. */
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS oauth_flow (
      state TEXT PRIMARY KEY, provider TEXT NOT NULL, verifier TEXT NOT NULL,
      origin TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
      used_at INTEGER, ask INTEGER)`),
    /* The one-time code the browser carries home. It holds a user id and no
       token: nothing worth stealing is written down, and the session is
       minted only when the app asks for it over a POST. */
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS oauth_exchange (
      code_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL, used_at INTEGER, via TEXT, photo TEXT)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS oauth_new (
      id TEXT PRIMARY KEY, provider TEXT NOT NULL, subject TEXT NOT NULL, email TEXT NOT NULL,
      name TEXT, photo TEXT, expires_at INTEGER NOT NULL)`)
  ]);
}

/* The address to come back to. Built from the request, never from anything
   the caller sent: a redirect target that a caller can choose is an open
   redirect, and this one also has to match a URI registered with Google
   character for character. */
const oaRedirect = (url, provider) => url.origin + '/api/auth/' + provider + '/callback';

/* ---------- leaving ---------- */
async function oauthStart(env, url, providerKey) {
  const P = PROVIDERS[providerKey];
  if (!P) return { error: 'Невідомий провайдер', status: 404 };
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET)
    return { error: 'Вхід через Google тут не налаштовано', status: 503 };
  await oauthTables(env);

  const state = oaRandom(32);
  /* 64 hex characters: inside the 43-128 the spec allows, and made of
     characters it permits unescaped. */
  const verifier = oaRandom(32);
  const challenge = oaB64Url(await oaSha256Raw(verifier));

  await env.DB.prepare(
    `INSERT INTO oauth_flow (state, provider, verifier, origin, created_at, expires_at, ask)
     VALUES (?1,?2,?3,?4,?5,?6,?7)`
  ).bind(state, P.id, verifier, url.origin, oaNow(), oaNow() + OA_FLOW_TTL, url.searchParams.get('ask') ? 1 : null).run();

  const q = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: oaRedirect(url, P.id),
    response_type: 'code',
    scope: P.scope,
    state: state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    /* No refresh token is wanted: this is a way in, not a licence to act on
       anyone's behalf afterwards. */
    access_type: 'online',
    /* Always ask which account, rather than silently reusing whichever one
       the browser is already signed in to. */
    prompt: 'select_account'
  });
  /* The caller pins `state` to this browser in a cookie (OA_STATE_COOKIE). */
  return { redirect: P.auth + '?' + q.toString(), state };
}

/* ---------- the ID token ----------
   The token arrived over TLS straight from Google's token endpoint, in
   answer to a request carrying our client secret, so OpenID Connect allows
   the signature check to be skipped here (§3.1.3.7). What still has to be
   checked is who it is about and who it was for: a token minted for another
   application, or by another issuer, must not sign anybody in.             */
function oaReadIdToken(idToken, clientId, P, nowMs) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) return { error: 'Відповідь Google не розпізнано' };
  let c;
  try { c = JSON.parse(oaB64UrlDecode(parts[1])) } catch (e) { return { error: 'Відповідь Google не розпізнано' }; }
  if (P.iss.indexOf(c.iss) < 0) return { error: 'Відповідь Google не розпізнано' };
  const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
  if (aud.indexOf(clientId) < 0) return { error: 'Відповідь Google не розпізнано' };
  if (!c.exp || c.exp * 1000 <= nowMs) return { error: 'Відповідь Google застаріла' };
  if (!c.sub) return { error: 'Відповідь Google не розпізнано' };
  /* The rule the whole design rests on. An address nobody has proved they
     own is not an identity: let it through and anyone who can register that
     address at some careless provider walks into the matching account here.
     Google states this per address, and states it false often enough that
     it has to be read rather than assumed. */
  const verified = c.email_verified === true || c.email_verified === 'true';
  if (!c.email || !verified) return { error: 'Google не підтвердив цю адресу пошти' };
  return { sub: String(c.sub), email: String(c.email).trim().toLowerCase(), name: oaName(c.name), photo: oaPhotoUrl(c.picture) };
}
/* Friends read the name: 40 characters like a typed one, and never one the app would refuse (Apple's: worker/apple.js). */
function oaName(v) {
  const n = typeof v === 'string' ? v.trim().slice(0, 40).trim() : '';
  return n && !sexualText(n) ? n : null;
}
/* Google's own picture host and nothing else, since the server is what fetches it; 256 px, the size of a profile photo. */
function oaPhotoUrl(v) {
  const m = String(v || '').match(/^https:\/\/lh[0-9]\.googleusercontent\.com\/[A-Za-z0-9_\/.-]{1,900}/);
  return m ? m[0] + '=s256-c' : null;
}

/* ---------- coming back ---------- */
/* The cookie that ties a sign-in to the browser that started it. Without it,
   a callback URL made in someone else's browser — their state, their Google
   code — could be opened in yours and sign you in to their account
   (login CSRF): the state alone proves the server issued it, not to whom. */
const OA_STATE_COOKIE = 'oh_oa';
/* Equal in constant time, and never equal when empty (no cookie is not a match). */
const oaSame = (a, b) => String(a || '').length > 0 && sameHex(a, b);
/* The state from a Cookie header, or ''. */
function oaStateFromCookie(header) {
  const m = String(header || '').match(new RegExp('(?:^|;\\s*)' + OA_STATE_COOKIE + '=([0-9a-f]{16,128})'));
  return m ? m[1] : '';
}

async function oauthCallback(env, url, providerKey, deps, cookieState) {
  const P = PROVIDERS[providerKey];
  if (!P) return { error: 'Невідомий провайдер', status: 404 };
  await oauthTables(env);

  const err = url.searchParams.get('error');
  if (err) return { error: err === 'access_denied' ? 'Вхід скасовано' : 'Google відмовив у вході', status: 400 };
  const code = url.searchParams.get('code'), state = url.searchParams.get('state');
  if (!code || !state) return { error: 'Неповна відповідь від Google', status: 400 };
  /* Checked before the state is claimed, so a forged callback leaves the
     real flow in the real browser untouched. */
  if (!oaSame(cookieState, state)) return { error: 'Вхід почато в іншому браузері. Спробуй ще раз', status: 400 };

  /* The state row is claimed before anything else happens, and claiming it
     is what makes it single use: a replayed callback finds it already
     spent. UPDATE ... WHERE used_at IS NULL does that in one step, so two
     requests arriving together cannot both win. */
  const claim = await env.DB.prepare(
    `UPDATE oauth_flow SET used_at = ?1
     WHERE state = ?2 AND provider = ?3 AND used_at IS NULL AND expires_at > ?1`
  ).bind(oaNow(), state, P.id).run();
  if (!claim.meta || !claim.meta.changes) return { error: 'Посилання вже використано або застаріло', status: 400 };
  const flow = await env.DB.prepare('SELECT * FROM oauth_flow WHERE state = ?1').bind(state).first();
  if (!flow) return { error: 'Посилання вже використано або застаріло', status: 400 };

  const body = new URLSearchParams({
    code: code,
    client_id: env.GOOGLE_CLIENT_ID,
    client_secret: env.GOOGLE_CLIENT_SECRET,
    redirect_uri: oaRedirect(url, P.id),
    grant_type: 'authorization_code',
    code_verifier: flow.verifier
  });
  /* Google down or slow is a reason on the sign-in screen, never a 500. */
  let res;
  try {
    res = await fetch(P.token, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: AbortSignal.timeout(10000)
    });
  } catch (e) { return { error: 'Google не відповідає. Спробуй ще раз', status: 502 }; }
  if (!res.ok) return { error: 'Google не підтвердив вхід', status: 502 };
  const tok = await res.json().catch(() => null);
  if (!tok || !tok.id_token) return { error: 'Google не підтвердив вхід', status: 502 };

  const who = oaReadIdToken(tok.id_token, env.GOOGLE_CLIENT_ID, P, oaNow());
  if (who.error) return { error: who.error, status: 401 };

  const user = await oauthUser(env, P.id, who, deps);
  if (user.fresh) return { redirect: flow.origin + '/?signin_new=' + P.id, fresh: user.fresh };
  /* Home, carrying the one-time code and nothing else. */
  return { redirect: flow.origin + '/?signin=' + await issueExchange(env, user.id, { via: P.id, photo: who.photo }) };
}

/* A one-time code the app trades for a session over a POST (oauthExchange).
   Every door that ends in a browser redirect — Google, the letter's link page —
   hands over this and never the session token, so a token is never in a URL,
   a history entry or a Referer. */
async function issueExchange(env, userId, from) {
  await oauthTables(env);
  const once = oaRandom(32);
  await env.DB.prepare(
    'INSERT INTO oauth_exchange (code_hash, user_id, expires_at, via, photo) VALUES (?1,?2,?3,?4,?5)'
  ).bind(await oaSha256Hex(once), userId, oaNow() + OA_CODE_TTL, from && from.via || null, from && from.photo || null).run();
  return once;
}

/* Which person this is.

   By the provider's subject first, because that is the thing that does not
   change. Only if no link exists do we fall back to the address, and only
   because the provider has just sworn it is verified — the check above has
   already refused anything else. */
async function oauthUser(env, provider, who, deps) {
  const link = await env.DB.prepare(
    'SELECT user_id FROM identities WHERE provider = ?1 AND subject = ?2'
  ).bind(provider, who.sub).first();
  if (link) {
    const u = await deps.userById(env, link.user_id);
    if (u) return nameFill(env, u, who.name);
    /* The account was deleted under a live link: drop the link and start
       over rather than hand back nothing. */
    await env.DB.prepare('DELETE FROM identities WHERE provider = ?1 AND subject = ?2')
      .bind(provider, who.sub).run();
  }
  if (!who.email) return null;           // Apple can leave the address out; nobody new is made without one
  if (!deps.make && !(await env.DB.prepare('SELECT 1 FROM users WHERE email = ?1').bind(who.email).first())) return { fresh: await newKeep(env, provider, who) };
  const u = await deps.userForEmail(env, who.email);
  await env.DB.prepare(
    `INSERT OR IGNORE INTO identities (provider, subject, user_id, email, created_at)
     VALUES (?1,?2,?3,?4,?5)`
  ).bind(provider, who.sub, u.id, who.email, oaNow()).run();
  return nameFill(env, u, who.name);
}

/* ---------- nobody has this address yet ----------
   Ivan, 24 Dec: a second account is never made in silence. The person may have one under another address (Apple can give a
   hidden one), so the app asks first; and, since 28 Dec, the date of birth, without which no account is made (worker/age.js).
   An address proven by a code or a letter waits here in the same way, as the provider 'email'.
   What the provider proved waits in oauth_new, and the browser that proved it holds the key to it in a cookie no script and
   no address bar sees. That is the lock: with a key in a link, a stranger could have a person add the stranger's Google to
   the person's own account. Taken once, by a yes or a no; not taken, it is gone in half an hour. */
async function newKeep(env, provider, who) {
  const key = oaRandom(32);
  await env.DB.prepare('INSERT INTO oauth_new (id, provider, subject, email, name, photo, expires_at) VALUES (?1,?2,?3,?4,?5,?6,?7)')
    .bind(await oaSha256Hex(key), provider, who.sub, who.email, who.name || null, who.photo || null, oaNow() + OA_NEW_TTL).run();
  return key;
}
const newCookie = key => OA_NEW_COOKIE + '=' + (key || '') + '; Path=/api/auth; Max-Age=' + (key ? OA_NEW_TTL / 1000 : 0) + '; HttpOnly; Secure; SameSite=Lax';
/* {user, via, photo} or {error, status}. `sent`: the key as the App Store app sends it, which has no cookies here
   (worker/native.js) and got it in the answer to its own request, never in an address. `me`: the account to add it to, with its own session already proven; without one
   the answer was "no, a new one". */
const newKey = (cookie, sent) => (/^[0-9a-f]{64}$/.test(sent) ? sent : '') || (String(cookie || '').match(new RegExp('(?:^|;\\s*)' + OA_NEW_COOKIE + '=([0-9a-f]{64})(?:;|$)')) || [])[1] || '';
/* Under 18 (worker/age.js): what waited goes at once — the address, the name, the codes sent to it, and Apple's access,
   which the cron then takes back at Apple as it does for a question nobody answered. */
async function newDrop(env, cookie, sent) {
  await oauthTables(env);
  const key = newKey(cookie, sent);
  const w = key && await env.DB.prepare('DELETE FROM oauth_new WHERE id = ?1 RETURNING *').bind(await oaSha256Hex(key)).first();
  if (!w) return;
  await env.DB.prepare('DELETE FROM login_codes WHERE email = ?1').bind(w.email).run();
  if (w.provider === 'apple')
    await env.DB.prepare('UPDATE apple_tokens SET gone_at = ?1, subject = NULL WHERE subject = ?2 AND user_id IS NULL').bind(oaNow(), w.subject).run();
}
async function oauthNew(env, cookie, sent, me, deps, made) {
  await oauthTables(env);
  const key = newKey(cookie, sent);
  const w = key && await env.DB.prepare('DELETE FROM oauth_new WHERE id = ?1 AND expires_at > ?2 RETURNING *').bind(await oaSha256Hex(key), oaNow()).first();
  if (!w) return { error: 'link.gone', status: 409 };
  if (me && w.provider === 'email') return { error: 'link.gone', status: 409 };       // an address alone is no way in to add
  if (me) {
    await env.DB.prepare('INSERT OR IGNORE INTO identities (provider, subject, user_id, email, created_at) VALUES (?1,?2,?3,?4,?5)')
      .bind(w.provider, w.subject, me.id, w.email, oaNow()).run();
  }
  /* Finds the link just made, or the one another phone made meanwhile; otherwise makes the account. */
  const u = w.provider === 'email' ? await deps.userForEmail(env, w.email)
    : await oauthUser(env, w.provider, { sub: w.subject, email: w.email, name: w.name }, Object.assign({}, deps, { make: true }));
  if (made) await made(u.id);
  if (me && u.id !== me.id) return { error: 'link.taken', status: 409 };
  if (w.provider === 'apple')
    await env.DB.prepare('UPDATE apple_tokens SET user_id = ?1, gone_at = NULL WHERE subject = ?2 AND user_id IS NULL').bind(u.id, w.subject).run();
  return oauthExchange(env, await issueExchange(env, u.id, { via: w.provider === 'email' ? '' : w.provider, photo: w.photo }), deps);
}

/* A name from Google or Apple fills an empty one and never overwrites a chosen one: the person's own name is theirs, not
   the provider's. '' is a name taken off on purpose (POST me) and stays. On every sign-in, a known link's too: Google's was dropped for everyone linked before they had a name. */
async function nameFill(env, u, name) {
  if (!name || u.name != null) return u;
  await env.DB.prepare("UPDATE users SET name = ?1 WHERE id = ?2 AND name IS NULL").bind(name, u.id).run();
  return Object.assign({}, u, { name });
}

/* ---------- the trade ---------- */
async function oauthExchange(env, code, deps) {
  await oauthTables(env);
  const h = await oaSha256Hex(String(code || ''));
  /* Claimed the same way as the state, and for the same reason. */
  const claim = await env.DB.prepare(
    'UPDATE oauth_exchange SET used_at = ?1 WHERE code_hash = ?2 AND used_at IS NULL AND expires_at > ?1'
  ).bind(oaNow(), h).run();
  if (!claim.meta || !claim.meta.changes) return { error: 'Код входу вже використано або він застарів', status: 401 };
  const row = await env.DB.prepare('SELECT user_id, via, photo FROM oauth_exchange WHERE code_hash = ?1').bind(h).first();
  if (!row) return { error: 'Код входу вже використано або він застарів', status: 401 };
  const u = await deps.userById(env, row.user_id);
  if (!u) return { error: 'Акаунт не знайдено', status: 401 };
  return { user: u, via: row.via || '', photo: !!row.photo };
}
/* The Google picture of a sign-in that has just happened, for a profile that has none: {data} in base64, or {data: null}
   (Ivan, 24 Dec: «Профіль має заповнюватись автоматично з входу через еппл та гугл»). Asked for by the phone after the
   sign-in, so a slow or missing picture never holds one up. Once: the address is forgotten before it is fetched, and the
   photo then lives where a chosen one does, under the same checks. */
async function oauthPhoto(env, userId) {
  await oauthTables(env);
  const none = { data: null }, t = oaNow();
  const row = await env.DB.prepare('SELECT photo FROM oauth_exchange WHERE user_id = ?1 AND photo IS NOT NULL AND used_at IS NOT NULL AND expires_at > ?2 ORDER BY expires_at DESC')
    .bind(userId, t - OA_CODE_TTL).first();
  await env.DB.prepare('UPDATE oauth_exchange SET photo = NULL WHERE user_id = ?1').bind(userId).run();
  if (!row) return none;
  try {
    const r = await fetch(row.photo, { redirect: 'manual', headers: { accept: 'image/jpeg' }, signal: AbortSignal.timeout(8000) });
    if (!r.ok || +(r.headers.get('content-length') || 0) > AVA_MAX) return none;
    const data = avatarB64(new Uint8Array(await r.arrayBuffer()));
    return avatarCheck(data).error ? none : { data };
  } catch (e) { return none; }
}

/* Rows that have done their job. Called from the same sweep as the rest, so
   neither table grows without end. */
async function oauthSweep(env) {
  await oauthTables(env);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM oauth_flow WHERE expires_at < ?1').bind(oaNow() - OA_FLOW_TTL),
    env.DB.prepare('DELETE FROM oauth_exchange WHERE expires_at < ?1').bind(oaNow() - OA_CODE_TTL),
    env.DB.prepare('DELETE FROM oauth_new WHERE expires_at < ?1').bind(oaNow())
  ]);
}

export { oauthNew, newKeep, newDrop, newCookie, OA_NEW_TTL, oauthStart, oauthCallback, oauthExchange, oauthPhoto, issueExchange, OA_STATE_COOKIE, oaStateFromCookie, oauthUser, oauthTables, oauthSweep,
         oaReadIdToken, oaB64Url, oaB64UrlDecode, PROVIDERS, OA_FLOW_TTL, OA_CODE_TTL };
