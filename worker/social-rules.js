/* OVERHUMAN — who may write, and who may ask to be friends (Ivan, 25 Dec:
   «Писати можна лише після дружби всім»). Behind a switch: with SOCIAL_FRIENDS
   anything but "1" every route answers exactly as before.

   MESSAGES. Only two friends write to each other: any age, any role. A mutual
   follow or an old yes (chat_perms) opens nothing, and there is no asking to
   chat. canMessage in social.js is the one check, for text, reactions and
   programs sent. A conversation of people who are not friends stays readable
   to both. An ask that was waiting is shown as a friend request: chat_perms
   is read, never deleted, so turning the switch off loses nothing. An ask
   never carried a text, so there is none to show.

   REQUESTS. Between an adult and a person of 16–17 the younger one makes the
   first step: their own request, their own link, or opening the adult's link.
   A request passes when the one asked is an adult on record, or the one asking
   is 16–17 on record; an age nobody knows is neither, so the stricter rule
   holds. Friends in common change nothing. Everything else gets one answer,
   `request.closed`, which says nothing about why.

   A NO IS QUIET. The one who asked goes on seeing a request that waits. The
   no is kept (request_nos), so taking the request back and sending it again
   does not reach the person twice. Asking them oneself, or a link, ends it.

   A LINK of someone not known to be an adult works once and for a day. */
import { ageTables, ageYears, AGE } from './age.js';
import { notBlockedSql } from './safety.js';

export const friendsOnly = env => env.SOCIAL_FRIENDS === '1';
export const YOUNG_LINK_MS = 24 * 3600 * 1000;

/* 'adult' | 'teen' (16 or 17) | null: nothing on record, or under 16. */
export async function ageGroup(env, userId) {
  await ageTables(env);
  const r = await env.DB.prepare('SELECT born, bday FROM account_age WHERE user_id = ?1').bind(userId).first();
  const a = r && r.born != null ? ageYears(r.born, r.bday, Date.now()) : null;
  return a == null ? null : a >= AGE.adult ? 'adult' : a >= AGE.min ? 'teen' : null;
}
export async function mayRequest(env, fromId, toId) {
  return (await ageGroup(env, toId)) === 'adult' || (await ageGroup(env, fromId)) === 'teen';
}

/* ---------- a quiet no ---------- */
export async function saidNo(env, kind, fromId, toId) {
  return !!(await env.DB.prepare('SELECT 1 FROM request_nos WHERE kind = ?1 AND from_id = ?2 AND to_id = ?3').bind(kind, fromId, toId).first());
}
export const keepNo = (env, kind, fromId, toId) =>
  env.DB.prepare('INSERT OR REPLACE INTO request_nos (kind, from_id, to_id, at) VALUES (?1, ?2, ?3, ?4)').bind(kind, fromId, toId, Date.now());
/* Friends now: no old no stands between them, either way. */
export const forgetNos = (env, a, b) =>
  env.DB.prepare('DELETE FROM request_nos WHERE (from_id = ?1 AND to_id = ?2) OR (from_id = ?2 AND to_id = ?1)').bind(a, b);

/* Both rows of a friendship, whatever stood there before. */
export function befriend(env, a, b, askedBy, at) {
  const row = env.DB.prepare("INSERT OR REPLACE INTO friends (user_id, friend_id, status, requested_by, created_at) VALUES (?1, ?2, 'accepted', ?3, ?4)");
  return [row.bind(a, b, askedBy, at), row.bind(b, a, askedBy, at), forgetNos(env, a, b)];
}

/* Has `fromId` asked `toId` — as a friend, or the old way, to chat? A no that
   `toId` gave is still an ask: answering it with a request of one's own is a yes. */
export async function askedMe(env, fromId, toId) {
  return !!(await env.DB.prepare(
    `SELECT 1 WHERE EXISTS (SELECT 1 FROM friends WHERE user_id = ?1 AND friend_id = ?2 AND status = 'pending' AND requested_by = ?1)
        OR EXISTS (SELECT 1 FROM chat_perms WHERE asker_id = ?1 AND owner_id = ?2 AND status = 'pending')`
  ).bind(fromId, toId).first());
}

/* The old asks to chat that wait for ?1, as friend requests: not the ones that
   are already a friend request, and not across a block. */
const WAITING = `c.owner_id = ?1 AND c.status = 'pending'
  AND NOT EXISTS (SELECT 1 FROM friends f WHERE f.user_id = ?1 AND f.friend_id = c.asker_id)
  AND ${notBlockedSql('c.asker_id', '?1')}`;
export async function chatAsksAsFriends(env, meId) {
  const { results } = await env.DB.prepare(
    `SELECT u.id AS friend_id, u.handle, u.name, u.last_seen, a.v AS ava, 'pending' AS status, c.asker_id AS requested_by, c.at AS created_at
       FROM chat_perms c JOIN users u ON u.id = c.asker_id LEFT JOIN avatars a ON a.user_id = u.id
      WHERE ${WAITING} ORDER BY c.at DESC LIMIT 200`).bind(meId).all();
  const out = [];
  for (const r of results || []) if (await mayRequest(env, r.friend_id, meId)) out.push(r);
  return out;
}

/* Who the people asking are friends with that I am friends with too:
   {asker id: [{handle, name}]}. Shown to the one asked, to nobody else. */
export async function mutualFriends(env, meId, ids) {
  const out = {};
  if (!ids.length) return out;
  const { results } = await env.DB.prepare(
    `SELECT t.user_id AS who, u.handle, u.name FROM friends t
       JOIN friends m ON m.user_id = ?1 AND m.friend_id = t.friend_id AND m.status = 'accepted'
       JOIN users u ON u.id = t.friend_id
      WHERE t.status = 'accepted' AND t.user_id IN (SELECT value FROM json_each(?2))
      ORDER BY u.handle`).bind(meId, JSON.stringify(ids)).all();
  (results || []).forEach(r => (out[r.who] = out[r.who] || []).push({ handle: r.handle, name: r.name || r.handle }));
  return out;
}
/* The photo of someone who asked me: I see who it is before I answer. */
export async function askingMe(env, meId, otherId) {
  return !!(await env.DB.prepare(
    "SELECT 1 FROM friends WHERE user_id = ?1 AND friend_id = ?2 AND status = 'pending' AND requested_by = ?2").bind(meId, otherId).first())
    || (await chatAsksAsFriends(env, meId)).some(r => r.friend_id === otherId);
}
