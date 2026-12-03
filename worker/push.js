/* OVERHUMAN — Web Push, with nothing to set up.
   A message, a friend request or an invitation reaches the phone even when the
   app is closed. Standard Web Push (RFC 8030), payload encrypted to the
   subscription (RFC 8291, aes128gcm) and signed with VAPID (RFC 8292), all in
   WebCrypto, so no library and no third party sees the text.

   The VAPID key pair is made on first use and kept in D1, and both tables are
   created on first use too: a deploy needs no secret and no migration. The
   private key never leaves the database; the public one is handed to the app
   so the browser can tie the subscription to this server.

   A push that comes back 404/410 means the phone dropped the subscription
   (app removed, permission withdrawn): the row is deleted, nothing retried. */

const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ub64u = s => {
  s = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  s += '='.repeat((4 - s.length % 4) % 4);
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
};
const cat = (...a) => {
  const out = new Uint8Array(a.reduce((n, x) => n + x.length, 0));
  let o = 0; for (const x of a) { out.set(x, o); o += x.length; }
  return out;
};

let READY = false;
export async function pushTables(env) {
  if (READY) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS push_subs (
      endpoint TEXT PRIMARY KEY, user_id TEXT NOT NULL, p256dh TEXT NOT NULL,
      auth TEXT NOT NULL, created_at INTEGER NOT NULL)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_push_user ON push_subs(user_id)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS push_vapid (
      id INTEGER PRIMARY KEY, jwk TEXT NOT NULL, pub TEXT NOT NULL)`),
  ]);
  READY = true;
}

async function vapid(env) {
  await pushTables(env);
  let row = await env.DB.prepare('SELECT jwk, pub FROM push_vapid WHERE id = 1').first();
  if (!row) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const jwk = JSON.stringify(await crypto.subtle.exportKey('jwk', kp.privateKey));
    const pub = b64u(await crypto.subtle.exportKey('raw', kp.publicKey));
    /* Two first requests at once: the second insert is ignored and both read
       back whichever won, so there is only ever one key. */
    await env.DB.prepare('INSERT OR IGNORE INTO push_vapid (id, jwk, pub) VALUES (1, ?1, ?2)').bind(jwk, pub).run();
    row = await env.DB.prepare('SELECT jwk, pub FROM push_vapid WHERE id = 1').first();
  }
  const key = await crypto.subtle.importKey('jwk', JSON.parse(row.jwk), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return { key, pub: row.pub };
}

export async function vapidPublic(env) { return (await vapid(env)).pub; }

/* The "sub" claim is a way for a push service to reach the sender. The app's
   own address does; PUSH_CONTACT (a var) can name a mailbox instead. */
async function vapidHeader(env, endpoint, origin) {
  const v = await vapid(env);
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: env.PUSH_CONTACT || origin || 'https://overhuman.app',
  })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, v.key, enc.encode(head + '.' + body));
  return 'vapid t=' + head + '.' + body + '.' + b64u(sig) + ', k=' + v.pub;
}

async function hkdf(salt, ikm, info, bytes) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bytes * 8));
}

/* RFC 8291: one record, aes128gcm. */
async function encrypt(sub, payload) {
  const uaPub = ub64u(sub.p256dh), auth = ub64u(sub.auth);
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const ua = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: ua }, eph.privateKey, 256));
  const prk = await hkdf(auth, shared, cat(enc.encode('WebPush: info\0'), uaPub, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, prk, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, prk, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key,
    cat(enc.encode(payload), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);            // record size 4096
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}

/* Sends to every device the person has subscribed. Never throws: a push that
   fails must not fail the message or request that caused it. */
export async function notify(env, userId, msg, origin) {
  try {
    await pushTables(env);
    const { results } = await env.DB.prepare('SELECT * FROM push_subs WHERE user_id = ?1').bind(userId).all();
    if (!results || !results.length) return;
    const payload = JSON.stringify(msg).slice(0, 3000);
    await Promise.all(results.map(async s => {
      try {
        const r = await fetch(s.endpoint, {
          method: 'POST',
          headers: {
            authorization: await vapidHeader(env, s.endpoint, origin),
            'content-encoding': 'aes128gcm',
            'content-type': 'application/octet-stream',
            ttl: '86400', urgency: 'high',
            ...(msg.tag ? { topic: String(msg.tag).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) } : {}),
          },
          body: await encrypt(s, payload),
        });
        if (r.status === 404 || r.status === 410)
          await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?1').bind(s.endpoint).run();
      } catch (e) { console.log('push failed', e && e.message); }
    }));
  } catch (e) { console.log('notify failed', e && e.message); }
}

export async function saveSub(env, userId, sub) {
  await pushTables(env);
  const ep = String(sub && sub.endpoint || ''), k = sub && sub.keys || {};
  if (!/^https:\/\//.test(ep) || !k.p256dh || !k.auth) return false;
  await env.DB.prepare(`INSERT INTO push_subs (endpoint,user_id,p256dh,auth,created_at) VALUES (?1,?2,?3,?4,?5)
    ON CONFLICT(endpoint) DO UPDATE SET user_id=?2, p256dh=?3, auth=?4`)
    .bind(ep, userId, String(k.p256dh), String(k.auth), Date.now()).run();
  return true;
}

export async function dropSub(env, userId, endpoint) {
  await pushTables(env);
  await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?1 AND user_id = ?2').bind(String(endpoint || ''), userId).run();
}

export const _test = { encrypt, b64u, ub64u };
