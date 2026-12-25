/* OVERHUMAN — profile photos on the server, so friends can see them.

   The app cuts the photo to a 256 px square JPEG on the phone (avaLoad in
   ui/screen-profile.js); the server keeps exactly that and nothing bigger.
   What it accepts is checked here from the bytes themselves, never from what
   the caller says they are:
     - a JPEG: starts FF D8 FF, ends FF D9, a frame header (SOF) inside;
     - 1 KB to 64 KB;
     - each side 64 to 512 px, read from the frame header.
   PNG, WebP, GIF, SVG (which can carry script) and anything else is refused.
   The bytes are served back only as base64 inside JSON to the owner and to
   accepted friends, so a browser never renders them as a document from our
   origin.

   Nothing is published unchecked (worker/moderation.js, Ivan 15 Dec: «Контент
   18+ має присікатись»): a photo that passes the bytes check goes through
   photoModerate(), and only an allowed one reaches the avatars table friends
   read. One that waits for the owner, or was blocked, leaves the photo friends
   saw before where it was.

   Routes (all need a session):
     POST   /api/avatar           {data: base64 or data:image/jpeg;base64,…} → {v, mod:'ok'};
                                  202 {mod:'held'}; 422 photo.blocked {category, appeal}
     DELETE /api/avatar           → {ok}
     GET    /api/avatar           → {status, category}: where your last photo stands
     GET    /api/avatar/<handle>  → {handle, v, data} for yourself or a friend; 404 otherwise
   `v` is the time of the upload; the feed and the friends list carry it so a
   phone fetches a photo only when it changed.

   Errors are codes (avatar.type, avatar.size, avatar.dims, avatar.empty,
   avatar.limit), turned into words on the phone. */
import { friendsOnly, askingMe } from './social-rules.js';
import { once } from './lib/db.js';
import { json, fail } from './lib/http.js';
import { photoModerate, photoStatus, photoForget, modAnswer } from './moderation.js';

export const AVA_MIN = 1024, AVA_MAX = 64 * 1024;
export const AVA_EDGE_MIN = 64, AVA_EDGE_MAX = 512;
export const AVA_PUTS = 20, AVA_WIN = 24 * 3600 * 1000;   // uploads per person per day

const out = (d, s = 200) => json(d, s);
const no = (code, s = 400) => fail(code, s);

/* Width and height from a JPEG's frame header, or null when there is none.
   Walks the marker segments from the start; every SOF marker except DHT
   (C4), JPG (C8) and DAC (CC) carries the size. */
export function jpegSize(b) {
  if (!b || b.length < 4 || b[0] !== 0xFF || b[1] !== 0xD8) return null;
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xFF) return null;
    let m = b[i + 1];
    while (m === 0xFF && i + 2 < b.length) { i++; m = b[i + 1]; }   // fill bytes
    if (m === 0xD9 || m === 0xDA) return null;                         // end, or image data before any frame
    const len = (b[i + 2] << 8) | b[i + 3];
    if (len < 2 || i + 2 + len > b.length) return null;
    if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
      if (len < 7) return null;
      return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8] };
    }
    i += 2 + len;
  }
  return null;
}

/* The upload as bytes, or {error}. Accepts plain base64 or a data URL that
   says image/jpeg; the bytes decide in the end either way. */
export function avatarCheck(data) {
  if (typeof data !== 'string' || !data) return { error: 'avatar.empty' };
  let s = data;
  const m = s.match(/^data:([^;,]*);base64,/);
  if (m) { if (m[1] !== 'image/jpeg') return { error: 'avatar.type' }; s = s.slice(m[0].length); }
  /* Base64 that would decode past the cap is refused before decoding. */
  if (s.length > Math.ceil(AVA_MAX / 3) * 4 + 4) return { error: 'avatar.size' };
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return { error: 'avatar.type' };
  let b;
  try { b = Uint8Array.from(atob(s), c => c.charCodeAt(0)); } catch (e) { return { error: 'avatar.type' }; }
  if (b.length > AVA_MAX) return { error: 'avatar.size' };
  if (b[0] !== 0xFF || b[1] !== 0xD8 || b[2] !== 0xFF || b[b.length - 2] !== 0xFF || b[b.length - 1] !== 0xD9) return { error: 'avatar.type' };
  if (b.length < AVA_MIN) return { error: 'avatar.size' };
  const d = jpegSize(b);
  if (!d) return { error: 'avatar.type' };
  if (d.w < AVA_EDGE_MIN || d.h < AVA_EDGE_MIN || d.w > AVA_EDGE_MAX || d.h > AVA_EDGE_MAX) return { error: 'avatar.dims' };
  return { bytes: b, w: d.w, h: d.h };
}

export const avatarB64 = b => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };

/* The table, on first use, for the databases made before it (both Cloudflare
   accounts); schema.sql has it for new ones. */
export async function avatarTables(env) {
  return once(env, 'avatar:avatarTables', async env => {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS avatars (
      user_id TEXT PRIMARY KEY, data BLOB NOT NULL, v INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS avatar_hits (user_id TEXT NOT NULL, at INTEGER NOT NULL)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_avatar_hits ON avatar_hits(user_id, at)'),
  ]);
  });
}

/* One more upload today for this person; false when over the cap. */
async function avatarAllowed(env, userId, t) {
  await env.DB.prepare('DELETE FROM avatar_hits WHERE user_id = ?1 AND at < ?2').bind(userId, t - AVA_WIN).run();
  const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM avatar_hits WHERE user_id = ?1').bind(userId).first();
  if (c && c.n >= AVA_PUTS) return false;
  await env.DB.prepare('INSERT INTO avatar_hits (user_id, at) VALUES (?1, ?2)').bind(userId, t).run();
  return true;
}

/* The route, once the session is known. `areFriends(a, b)` comes from the
   Worker so there is one definition of who may see whom; `modDep` is what
   worker/moderation.js needs from the AI layer. Returns null for a path that
   is not ours. */
export async function avatarRoute(env, me, p, method, body, areFriends, modDep) {
  if (p !== 'avatar' && !p.startsWith('avatar/')) return null;
  await avatarTables(env);
  if (p === 'avatar' && method === 'POST') {
    const t = Date.now();
    if (!(await avatarAllowed(env, me.id, t))) return no('avatar.limit', 429);
    const r = avatarCheck(body && body.data);
    if (r.error) return no(r.error, 400);
    const m = await photoModerate(env, me, 'avatar', me.id, r.bytes, modDep);
    return modAnswer(m, { v: m.at });
  }
  if (p === 'avatar' && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM avatars WHERE user_id = ?1').bind(me.id).run();
    await photoForget(env, 'avatar', me.id);
    return out({ ok: true });
  }
  if (p === 'avatar' && method === 'GET') return out(await photoStatus(env, 'avatar', me.id));
  if (p.startsWith('avatar/') && method === 'GET') {
    let h = '';
    try { h = decodeURIComponent(p.slice(7)).trim().toLowerCase(); } catch (e) { return no('avatar.none', 404); }
    if (!/^[a-z0-9_.]{1,32}$/.test(h)) return no('avatar.none', 404);
    const u = await env.DB.prepare('SELECT id, handle FROM users WHERE handle = ?1').bind(h).first();
    /* Someone who is not a friend gets the same answer as someone with no
       photo, so the route cannot be used to learn who has one. */
    if (!u || (u.id !== me.id && !(await areFriends(env, me.id, u.id)) && !(friendsOnly(env) && await askingMe(env, me.id, u.id)))) return no('avatar.none', 404);
    const a = await env.DB.prepare('SELECT data, v FROM avatars WHERE user_id = ?1').bind(u.id).first();
    if (!a) return no('avatar.none', 404);
    const bytes = a.data instanceof Uint8Array ? a.data : new Uint8Array(a.data);
    return out({ handle: u.handle, v: a.v, data: avatarB64(bytes) });
  }
  return no('avatar.method', 405);
}
