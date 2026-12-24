/* OVERHUMAN — the Worker's small crypto helpers, in one place (D2).

   Before this file there were four SHA-256-to-hex functions, two constant-time
   comparisons and two six-digit code makers across the worker modules. A
   security primitive copied is a security primitive fixed in one copy and not
   the other. Everything here uses only Web Crypto, available in Workers and in
   Node 20+. No other worker module may hash, compare secrets or make codes
   itself (test/worker-lib.test.js). */

const enc = new TextEncoder();
const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');

/* SHA-256 of a string, as bytes or as lowercase hex. */
export async function sha256Raw(s) { return new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(s)))); }
export async function sha256Hex(s) { return hex(await sha256Raw(s)); }
/* SHA-256 of raw bytes (a photo), as lowercase hex. */
export async function sha256BytesHex(b) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', b))); }

/* HMAC-SHA256 of a text under a secret, as bytes (a webhook's signature). */
export async function hmacSha256(secret, text) {
  const k = await crypto.subtle.importKey('raw', enc.encode(String(secret)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(String(text))));
}
/* The same as lowercase hex (Stripe's webhook signature, worker/billing.js). */
export async function hmacHex(secret, text) {
  return hex(await hmacSha256(secret, text));
}

/* A signed web token (JWT / JWS compact form), for a provider that signs with a key pair.
   jwtParts takes one apart without believing it; jwtSigned says whether `jwk` (the provider's published key) signed it:
   the algorithm is the key's own, never the one a token asks for. */
export function jwtParts(token) {
  const p = String(token || '').split('.');
  if (p.length !== 3) return null;
  const bytes = s => Uint8Array.from(b64urlDecode(s), c => c.charCodeAt(0));
  try {
    const read = s => JSON.parse(new TextDecoder().decode(bytes(s)));
    const head = read(p[0]), claims = read(p[1]);
    return head && claims && typeof head === 'object' && typeof claims === 'object' ? { head, claims, data: p[0] + '.' + p[1], sig: bytes(p[2]) } : null;
  } catch (e) { return null; }
}
const JWS = {
  RS256: { kty: 'RSA', imp: { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, use: 'RSASSA-PKCS1-v1_5' },
  ES256: { kty: 'EC', imp: { name: 'ECDSA', namedCurve: 'P-256' }, use: { name: 'ECDSA', hash: 'SHA-256' } },
};
export async function jwtSigned(jwk, parts) {
  const a = jwk && JWS[jwk.alg];
  if (!a || jwk.kty !== a.kty || !parts || parts.head.alg !== jwk.alg) return false;
  try {
    const pub = a.kty === 'RSA' ? { kty: 'RSA', n: jwk.n, e: jwk.e } : { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y };
    const k = await crypto.subtle.importKey('jwk', pub, a.imp, false, ['verify']);
    return await crypto.subtle.verify(a.use, k, parts.sig, enc.encode(parts.data));
  } catch (e) { return false; }
}
/* A token of our own, signed ES256 with a PKCS#8 key as its file holds it (.p8, PEM). */
export async function jwtSignEs256(pem, head, claims) {
  const der = Uint8Array.from(atob(String(pem).replace(/\\n/g, '').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), c => c.charCodeAt(0));
  const k = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const part = o => b64url(enc.encode(JSON.stringify(o))), data = part(Object.assign({ alg: 'ES256' }, head)) + '.' + part(claims);
  return data + '.' + b64url(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, enc.encode(data))));
}

/* `bytes` random bytes as hex (2 characters a byte). */
export function randomHex(bytes) { const a = new Uint8Array(bytes); crypto.getRandomValues(a); return hex(a); }

/* A six-digit code, leading zeros kept. The modulo bias over 2^32 is under
   one part in four thousand — immaterial for a code that lives ten minutes
   and allows five tries. */
export function sixDigits() { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(a[0] % 1000000).padStart(6, '0'); }

/* A short random id for a row (20 hex characters, 80 bits). */
export const uid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 20);

/* Two hex strings compared in time that does not depend on where they differ. */
export function sameHex(a, b) {
  a = String(a || ''); b = String(b || '');
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) | 0) ^ (b.charCodeAt(i) | 0);
  return d === 0;
}

/* Secrets kept at rest (Garmin access and refresh tokens, the owner's personal
   API key): AES-GCM with a 256-bit key given as base64 in a Worker secret, a
   fresh 96-bit IV per value, stored as "v1.<iv>.<ciphertext>" in base64url.
   null when the key is missing or the value does not open: a token that
   cannot be read is treated as no token, never as an error page. */
async function aesKey(b64) {
  const raw = Uint8Array.from(atob(String(b64 || '')), c => c.charCodeAt(0));
  if (raw.length !== 32) throw new Error('the encryption key must be 32 bytes (base64)');
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export async function sealText(b64key, text) {
  const k = await aesKey(b64key), iv = new Uint8Array(12); crypto.getRandomValues(iv);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(String(text))));
  return 'v1.' + b64url(iv) + '.' + b64url(ct);
}
export async function openText(b64key, sealed) {
  try {
    const [v, ivs, cts] = String(sealed || '').split('.');
    if (v !== 'v1' || !ivs || !cts) return null;
    const bin = s => Uint8Array.from(b64urlDecode(s), c => c.charCodeAt(0));
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bin(ivs) }, await aesKey(b64key), bin(cts));
    return new TextDecoder().decode(pt);
  } catch (e) { return null; }
}

/* base64url without padding (PKCE, JWT), and back to a binary string. */
export function b64url(bytes) {
  let s = ''; bytes.forEach(b => { s += String.fromCharCode(b) });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function b64urlDecode(s) {
  const t = String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4);
  return atob(t);
}
