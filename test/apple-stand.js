/* Apple's side of Sign in with Apple, stood in by what its documentation says it does (the pages are named in
   worker/apple.js): a published key set, identity tokens signed with it, /auth/token that takes a code once and checks
   our client secret — ES256, by the key registered for the team, iss / aud / sub / exp as "Creating a client secret"
   lists them — and /auth/revoke. Used by test/worker-apple.test.js and test/signin-apple.test.js. */
const crypto = require('crypto');
const CLIENT = 'app.example.ios', WEB = 'app.example.web', BACK = 'https://overhuman.app/api/auth/apple/callback', TEAM = 'DEF123GHIJ', KID = 'ABC123DEFG', ISS = 'https://appleid.apple.com';
const ours = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const PEM = ours.privateKey.export({ type: 'pkcs8', format: 'pem' });
const SECRETS = { APPLE_TEAM_ID: TEAM, APPLE_KEY_ID: KID, APPLE_PRIVATE_KEY: PEM, APPLE_CLIENT_ID: CLIENT };
const WEB_SECRETS = Object.assign({}, SECRETS, { APPLE_CLIENT_ID: '', APPLE_WEB_CLIENT_ID: WEB });
const rsa = () => crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const sec = () => Math.floor(Date.now() / 1000);

const KEY = rsa();          // one for the file: the Worker keeps Apple's published keys for a day
function apple() {
  const A = { kid: 'K1', key: KEY, codes: {}, web: {}, revoked: [], down: {}, keyReads: 0, secrets: [] };
  A.jwt = (claims, o) => { o = o || {}; const d = b64({ alg: o.alg || 'RS256', kid: o.kid || A.kid }) + '.' + b64(claims);
    return d + '.' + (o.sig != null ? o.sig : crypto.sign('sha256', Buffer.from(d), (o.key || A.key).privateKey).toString('base64url')); };
  A.id = (sub, nonce, x) => Object.assign({ iss: ISS, aud: CLIENT, exp: sec() + 86400, iat: sec(), sub, nonce, email_verified: 'true' }, x);
  /* Apple's page: what it was asked for, and the form it sends back ("Incorporating Sign in with Apple into other platforms"). */
  A.page = (location, sub, x, o) => { const u = new URL(location), q = u.searchParams, code = 'w' + (++A.n); A.codes[code] = sub; A.web[code] = true;
    if (u.origin + u.pathname !== ISS + '/auth/authorize' || q.get('redirect_uri') !== BACK || q.get('client_id') !== WEB || q.get('response_mode') !== 'form_post' || q.get('response_type') !== 'code id_token') throw new Error('Apple refuses ' + location);
    return new URLSearchParams(Object.assign({ state: q.get('state'), code, id_token: A.jwt(A.id(sub, q.get('nonce'), Object.assign({ aud: WEB }, x)), o) }, o && o.form)).toString(); };
  A.n = 0;
  A.net = async (url, init) => {
    url = String(url); const answer = (d, s) => new Response(d == null ? null : JSON.stringify(d), { status: s || 200, headers: { 'content-type': 'application/json' } });
    if (url === ISS + '/auth/keys') { A.keyReads++; if (A.down.keys) throw new Error('down');
      return answer({ keys: [Object.assign(A.key.publicKey.export({ format: 'jwk' }), { kid: A.kid, use: 'sig', alg: 'RS256' })] }); }
    if (url === ISS + '/auth/token' || url === ISS + '/auth/revoke') {
      if (A.down.api) throw new Error('down');
      const f = Object.fromEntries(new URLSearchParams(init.body)), [h, c, s] = f.client_secret.split('.');
      const good = crypto.verify('sha256', Buffer.from(h + '.' + c), { key: ours.publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'));
      const H = JSON.parse(Buffer.from(h, 'base64url')), C = JSON.parse(Buffer.from(c, 'base64url'));
      if (!good || H.alg !== 'ES256' || H.kid !== KID || C.iss !== TEAM || ![CLIENT, WEB].includes(C.sub) || C.aud !== ISS || !(C.exp > sec()) || C.exp - sec() > 15777000 || f.client_id !== C.sub) return answer({ error: 'invalid_client' }, 400);
      if (/revoke$/.test(url)) { A.revoked.push(f.token + ':' + f.token_type_hint + (f.client_id === WEB ? ':web' : '')); return answer(null); }
      /* a code is for the client id it was given to, and the website's for the address it was sent to */
      const who = A.codes[f.code], web = f.client_id === WEB; if (!who || !!A.web[f.code] !== web || (web && f.redirect_uri !== BACK) || f.grant_type !== 'authorization_code') return answer({ error: 'invalid_grant' }, 400);
      delete A.codes[f.code];
      return answer({ access_token: 'a', token_type: 'Bearer', expires_in: 3600, refresh_token: 'refresh-of-' + f.code, id_token: A.jwt(A.id(who, undefined, { aud: f.client_id })) });
    }
    if (url === 'https://api.resend.com/emails') { A.mail = JSON.parse(init.body); return answer({ id: '4ef9a417' }); }
    throw new Error('network unavailable in tests');
  };
  return A;
}
module.exports = { apple, rsa, sec, SECRETS, WEB_SECRETS, PEM, CLIENT, WEB, BACK, ISS };
