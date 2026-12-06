/* OVERHUMAN — signing in with Google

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

const OA_FLOW_TTL = 10 * 60 * 1000;   /* long enough to pick an account */
const OA_CODE_TTL = 60 * 1000;        /* the app redeems it immediately */

const GOOGLE = {
  id: 'google',
  auth: 'https://accounts.google.com/o/oauth2/v2/auth',
  token: 'https://oauth2.googleapis.com/token',
  scope: 'openid email profile',
  iss: ['https://accounts.google.com', 'accounts.google.com']
};
const PROVIDERS = { google: GOOGLE };

const oaNow = () => Date.now();
function oaRandom(bytes) {
  const a = new Uint8Array(bytes); crypto.getRandomValues(a);
  return [...a].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function oaSha256Raw(s) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
}
async function oaSha256Hex(s) {
  return [...(await oaSha256Raw(s))].map(b => b.toString(16).padStart(2, '0')).join('');
}
/* base64url, which is what PKCE and JWT both speak and what btoa does not. */
function oaB64Url(bytes) {
  let s = ''; bytes.forEach(b => { s += String.fromCharCode(b) });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function oaB64UrlDecode(s) {
  const t = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  return atob(t);
}

let oaReady = false;
async function oauthTables(env) {
  if (oaReady) return;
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
      used_at INTEGER)`),
    /* The one-time code the browser carries home. It holds a user id and no
       token: nothing worth stealing is written down, and the session is
       minted only when the app asks for it over a POST. */
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS oauth_exchange (
      code_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL,
      expires_at INTEGER NOT NULL, used_at INTEGER)`)
  ]);
  oaReady = true;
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
    `INSERT INTO oauth_flow (state, provider, verifier, origin, created_at, expires_at)
     VALUES (?1,?2,?3,?4,?5,?6)`
  ).bind(state, P.id, verifier, url.origin, oaNow(), oaNow() + OA_FLOW_TTL).run();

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
  return { sub: String(c.sub), email: String(c.email).trim().toLowerCase(), name: c.name || null };
}

/* ---------- coming back ---------- */
/* The cookie that ties a sign-in to the browser that started it. Without it,
   a callback URL made in someone else's browser — their state, their Google
   code — could be opened in yours and sign you in to their account
   (login CSRF): the state alone proves the server issued it, not to whom. */
const OA_STATE_COOKIE = 'oh_oa';
function oaSame(a, b) {
  a = String(a || ''); b = String(b || '');
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) | 0) ^ (b.charCodeAt(i) | 0);
  return d === 0 && a.length > 0;
}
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
  /* Home, carrying the one-time code and nothing else. */
  return { redirect: flow.origin + '/?signin=' + await issueExchange(env, user.id) };
}

/* A one-time code the app trades for a session over a POST (oauthExchange).
   Every door that ends in a browser redirect — Google, the letter's link page —
   hands over this and never the session token, so a token is never in a URL,
   a history entry or a Referer. */
async function issueExchange(env, userId) {
  await oauthTables(env);
  const once = oaRandom(32);
  await env.DB.prepare(
    'INSERT INTO oauth_exchange (code_hash, user_id, expires_at) VALUES (?1,?2,?3)'
  ).bind(await oaSha256Hex(once), userId, oaNow() + OA_CODE_TTL).run();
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
    if (u) return u;
    /* The account was deleted under a live link: drop the link and start
       over rather than hand back nothing. */
    await env.DB.prepare('DELETE FROM identities WHERE provider = ?1 AND subject = ?2')
      .bind(provider, who.sub).run();
  }
  const u = await deps.userForEmail(env, who.email);
  await env.DB.prepare(
    `INSERT OR IGNORE INTO identities (provider, subject, user_id, email, created_at)
     VALUES (?1,?2,?3,?4,?5)`
  ).bind(provider, who.sub, u.id, who.email, oaNow()).run();
  /* A name from Google fills an empty one and never overwrites a chosen
     one: the person's own name is theirs, not the provider's. */
  if (who.name && !u.name) {
    await env.DB.prepare('UPDATE users SET name = ?1 WHERE id = ?2').bind(who.name, u.id).run();
    u.name = who.name;
  }
  return u;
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
  const row = await env.DB.prepare('SELECT user_id FROM oauth_exchange WHERE code_hash = ?1').bind(h).first();
  if (!row) return { error: 'Код входу вже використано або він застарів', status: 401 };
  const u = await deps.userById(env, row.user_id);
  if (!u) return { error: 'Акаунт не знайдено', status: 401 };
  return { user: u };
}

/* Rows that have done their job. Called from the same sweep as the rest, so
   neither table grows without end. */
async function oauthSweep(env) {
  await oauthTables(env);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM oauth_flow WHERE expires_at < ?1').bind(oaNow() - OA_FLOW_TTL),
    env.DB.prepare('DELETE FROM oauth_exchange WHERE expires_at < ?1').bind(oaNow() - OA_CODE_TTL)
  ]);
}

export { oauthStart, oauthCallback, oauthExchange, issueExchange, OA_STATE_COOKIE, oaStateFromCookie, oauthUser, oauthTables, oauthSweep,
         oaReadIdToken, oaB64Url, oaB64UrlDecode, PROVIDERS, OA_FLOW_TTL, OA_CODE_TTL };
