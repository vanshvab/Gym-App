/* OVERHUMAN — invite links and looking a person up by nickname (🎨F, Ivan 13 Dec).

   One personal invite link per person (invite_links): a random token, never
   derived from anything about them. Revoking issues a new one and the old
   stops working at once. Someone who opens a link and signs in is shown who
   invited them and confirms; on yes the two are friends straight away — the
   inviter already said yes by sending the link.

   Who brought whom is written ONCE and kept (invite_attr: invited_by, when,
   through which link), for a new account only (one created in the last
   ATTR_NEW_DAYS days) and never for oneself. Referral rewards build on this row
   later; nothing here grants anything.

   inviteWho is the one route without a session (14 Dec: a link opened in
   Telegram's own browser has no account yet, and the person should see who
   invited them before signing up). It answers the name and nickname behind a
   LIVE token and nothing else: the token is 128 random bits the inviter chose
   to send, the router rate-limits it per network, and a dead token is the
   same 404 as one that never existed.

   Every other route here is behind a session (router: auth → rate → body), then
   validates its input, then works. A token that does not exist, has been
   revoked, belongs to oneself or to someone blocked either way all answer the
   same 404, so a link cannot be probed for who stands behind it.

   Lookup by nickname answers only an EXACT nickname (no list of people, no
   partial search — nobody can be found by guessing a few letters), never an
   email, and nothing for a person blocked either way. */
import { json } from './lib/http.js';
import { once } from './lib/db.js';
import { randomHex } from './lib/crypto.js';
import { blockBetween, discoverableSql, safetyTables } from './safety.js';
import { friendsOnly, ageGroup, befriend, YOUNG_LINK_MS } from './social-rules.js';

export const ATTR_NEW_DAYS = 30;              // an account this new can still be attributed
export const ACCEPTS_PER_DAY = 20;            // per person: more than this is not accepting invites
export const LOOKUPS_PER_HOUR = 60;           // per person: exact-nickname lookups
const DAY = 24 * 3600 * 1000;
const now = () => Date.now();
const fail = (code, status) => json({ error: code }, status || 400);
const TOKEN = /^[0-9a-f]{32}$/;
const handleOf = s => String(s == null ? '' : s).trim().replace(/^@/, '').toLowerCase().slice(0, 60);

export async function inviteTables(env) {
  return once(env, 'invite', e => e.DB.batch([
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS invite_links (
      token TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at INTEGER NOT NULL, revoked_at INTEGER)`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_invite_links_user ON invite_links(user_id, revoked_at)'),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS invite_attr (
      user_id TEXT PRIMARY KEY, invited_by TEXT NOT NULL, token TEXT NOT NULL, at INTEGER NOT NULL)`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_invite_attr_by ON invite_attr(invited_by, at)'),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS social_hits (user_id TEXT NOT NULL, kind TEXT NOT NULL, at INTEGER NOT NULL)`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_social_hits ON social_hits(user_id, kind, at)'),
  ]));
}

/* One more call of this kind by this person; false when over the limit.
   Also counts reactions (reactions.js). Counted and recorded in one
   statement, so calls sent together cannot all read the count from
   before any of them. */
export async function socialAllowed(env, me, kind, max, win) {
  const t = now();
  await env.DB.prepare('DELETE FROM social_hits WHERE user_id = ?1 AND kind = ?2 AND at < ?3').bind(me.id, kind, t - win).run();
  const r = await env.DB.prepare(
    'INSERT INTO social_hits (user_id, kind, at) SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM social_hits WHERE user_id = ?1 AND kind = ?2) < ?4'
  ).bind(me.id, kind, t, max).run();
  return !!(r && r.meta && r.meta.changes);
}
/* Per-person limits on what one account can write for other people to read.
   Each is many times what the heaviest real use needs, and low enough that a
   script cannot fill the database or a friend's phone with notifications:
   - messages: 60 in 10 minutes (one every 10 s, sustained) and 1,000 a day;
   - comments: 30 in 10 minutes and 300 a day;
   - friend requests: 60 a day, every call counted (a "no such nickname"
     answer too, so the route cannot stand in for the 60-an-hour lookup), and
     at most 100 requests of one's own still waiting for an answer. */
export const SOCIAL_LIMITS = {
  msg:     [[60, 10 * 60 * 1000], [1000, DAY]],
  comment: [[30, 10 * 60 * 1000], [300, DAY]],
  request: [[60, DAY]],
};
export const PENDING_OUT_MAX = 100;
export async function socialWithin(env, me, kind) {
  const L = SOCIAL_LIMITS[kind];
  for (let i = 0; i < L.length; i++) if (!(await socialAllowed(env, me, kind + (i ? ':' + i : ''), L[i][0], L[i][1]))) return false;
  return true;
}

async function liveLink(env, userId) {
  return env.DB.prepare('SELECT token, created_at FROM invite_links WHERE user_id = ?1 AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 1')
    .bind(userId).first();
}
async function newLink(env, userId) {
  const token = randomHex(16);
  await env.DB.prepare('INSERT INTO invite_links (token, user_id, created_at) VALUES (?1, ?2, ?3)').bind(token, userId, now()).run();
  return { token: token, created_at: now() };
}
/* The link of someone not known to be an adult: once, for a day, and it can be
   taken back with nothing in its place (worker/social-rules.js). */
const youngLink = async (env, userId) => friendsOnly(env) && (await ageGroup(env, userId)) !== 'adult';
const linkOver = async (env, row) => (await youngLink(env, row.id)) && now() - row.link_at > YOUNG_LINK_MS;
const linkSaid = (l, young) => young ? { token: l ? l.token : null, once: true, until: l ? l.created_at + YOUNG_LINK_MS : null } : { token: l.token };
/* The inviter behind a usable token for `me`, or null (unknown, revoked, own, blocked). */
async function inviterOf(env, me, token) {
  if (!TOKEN.test(String(token || ''))) return null;
  const row = await env.DB.prepare(
    `SELECT u.id, u.handle, u.name, l.created_at AS link_at FROM invite_links l JOIN users u ON u.id = l.user_id WHERE l.token = ?1 AND l.revoked_at IS NULL`
  ).bind(token).first();
  if (!row || row.id === me.id || await linkOver(env, row)) return null;
  if (await blockBetween(env, me.id, row.id)) return null;
  return row;
}

/* GET invite/who?token= — public, rate-limited per network by the router. */
export async function inviteWho(env, url) {
  const token = url.searchParams.get('token') || '';
  if (!TOKEN.test(token)) return fail('invite.token');
  await inviteTables(env);
  const row = await env.DB.prepare(
    `SELECT u.id, u.handle, u.name, l.created_at AS link_at FROM invite_links l JOIN users u ON u.id = l.user_id WHERE l.token = ?1 AND l.revoked_at IS NULL`
  ).bind(token).first();
  if (!row || await linkOver(env, row)) return fail('invite.gone', 404);
  return json({ handle: row.handle, name: row.name || row.handle });
}

/* The route, or null when the path is not this module's.
   dep.areFriends(env, a, b), dep.notifyFriend(env, userId, me) */
export async function inviteRoute(env, me, p, method, body, url, dep) {
  if (p !== 'invite/link' && p !== 'invite/peek' && p !== 'invite/accept' && p !== 'users/lookup') return null;
  await inviteTables(env);
  body = body || {};

  if (p === 'invite/link' && await youngLink(env, me.id)) {
    /* GET says what there is; POST {revoke} makes a new one, POST {cancel} only ends it. */
    if (method === 'GET') {
      const l = await liveLink(env, me.id);
      return json(linkSaid(l && now() - l.created_at <= YOUNG_LINK_MS ? l : null, true));
    }
    if (body.revoke !== true && body.cancel !== true) return fail('invite.what');
    await env.DB.prepare('UPDATE invite_links SET revoked_at = ?1 WHERE user_id = ?2 AND revoked_at IS NULL').bind(now(), me.id).run();
    return json(linkSaid(body.cancel === true ? null : await newLink(env, me.id), true));
  }
  if (p === 'invite/link' && method === 'GET') {
    const l = (await liveLink(env, me.id)) || (await newLink(env, me.id));
    return json({ token: l.token });
  }
  if (p === 'invite/link' && method === 'POST') {
    if (body.revoke !== true) return fail('invite.what');
    await env.DB.prepare('UPDATE invite_links SET revoked_at = ?1 WHERE user_id = ?2 AND revoked_at IS NULL').bind(now(), me.id).run();
    const l = await newLink(env, me.id);
    return json({ token: l.token });
  }
  if (p === 'invite/peek') {
    const token = url.searchParams.get('token') || '';
    if (!TOKEN.test(token)) return fail('invite.token');
    const who = await inviterOf(env, me, token);
    if (!who) return fail('invite.gone', 404);
    return json({ handle: who.handle, name: who.name || who.handle, friends: !!(await dep.areFriends(env, me.id, who.id)) });
  }
  if (p === 'invite/accept') {
    const token = String(body.token || '');
    if (!TOKEN.test(token)) return fail('invite.token');
    if (!(await socialAllowed(env, me, 'accept', ACCEPTS_PER_DAY, DAY))) return fail('invite.many', 429);
    const who = await inviterOf(env, me, token);
    if (!who) return fail('invite.gone', 404);
    const t = now();
    if (!(await dep.areFriends(env, me.id, who.id))) {
      /* A link that works once is claimed before anything is written: of two people opening it together one is let in. */
      if (await youngLink(env, who.id)) {
        const c = await env.DB.prepare('UPDATE invite_links SET revoked_at = ?1 WHERE token = ?2 AND revoked_at IS NULL').bind(t, token).run();
        if (!c || !c.meta || !c.meta.changes) return fail('invite.gone', 404);
      }
      if (friendsOnly(env)) await env.DB.batch(befriend(env, me.id, who.id, who.id, t));
      /* Whatever stood between them (a pending request either way) becomes the friendship. */
      else await env.DB.batch([
        env.DB.prepare('DELETE FROM friends WHERE (user_id = ?1 AND friend_id = ?2) OR (user_id = ?2 AND friend_id = ?1)').bind(me.id, who.id),
        env.DB.prepare(`INSERT INTO friends (user_id, friend_id, status, requested_by, created_at) VALUES (?1, ?2, 'accepted', ?3, ?4)`).bind(me.id, who.id, who.id, t),
        env.DB.prepare(`INSERT INTO friends (user_id, friend_id, status, requested_by, created_at) VALUES (?1, ?2, 'accepted', ?3, ?4)`).bind(who.id, me.id, who.id, t),
      ]);
      if (dep.notifyFriend) await dep.notifyFriend(env, who.id, me, url.origin);
    }
    /* Who brought whom: a new account, once, forever. */
    const mine = await env.DB.prepare('SELECT created_at FROM users WHERE id = ?1').bind(me.id).first();
    if (mine && t - mine.created_at <= ATTR_NEW_DAYS * DAY)
      await env.DB.prepare('INSERT OR IGNORE INTO invite_attr (user_id, invited_by, token, at) VALUES (?1, ?2, ?3, ?4)').bind(me.id, who.id, token, t).run();
    return json({ status: 'friends', handle: who.handle, name: who.name || who.handle });
  }
  if (p === 'users/lookup') {
    const h = handleOf(url.searchParams.get('handle'));
    if (!/^[a-z0-9_.-]{2,32}$/.test(h)) return fail('lookup.handle');
    if (!(await socialAllowed(env, me, 'lookup', LOOKUPS_PER_HOUR, 3600 * 1000))) return fail('lookup.many', 429);
    const u = await env.DB.prepare('SELECT id, handle, name FROM users WHERE handle = ?1').bind(h).first();
    if (!u || u.id === me.id || (await blockBetween(env, me.id, u.id))) return json({ user: null });
    const f = await env.DB.prepare('SELECT status, requested_by FROM friends WHERE user_id = ?1 AND friend_id = ?2').bind(me.id, u.id).first();
    const rel = !f ? 'none' : f.status === 'accepted' ? 'friends' : f.requested_by === me.id ? 'sent' : 'incoming';
    /* A suspended or banned person, or a profile held for review, is found by
       nobody new (worker/safety.js); a friend still finds a friend. */
    if (rel !== 'friends') {
      await safetyTables(env);
      const open = await env.DB.prepare(`SELECT 1 AS ok WHERE ${discoverableSql('?1')}`).bind(u.id).first();
      if (!open) return json({ user: null });
    }
    /* Following (worker/social.js): 'accepted' | 'pending' | 'none', for Find athletes. */
    const follow = dep.followState ? await dep.followState(env, me, u.id) : 'none';
    /* Messages (worker/social.js): 'friend' | 'ok' | 'pending' | 'ask' | 'follow'. */
    const chat = dep.chatState ? await dep.chatState(env, me, u.id) : 'follow';
    return json({ user: { handle: u.handle, name: u.name || u.handle, relation: rel, follow: follow, chat: chat } });
  }
  return null;
}
