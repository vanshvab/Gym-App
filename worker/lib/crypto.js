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

/* base64url without padding (PKCE, JWT), and back to a binary string. */
export function b64url(bytes) {
  let s = ''; bytes.forEach(b => { s += String.fromCharCode(b) });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function b64urlDecode(s) {
  const t = String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4);
  return atob(t);
}
