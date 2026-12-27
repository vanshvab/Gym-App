/* OVERHUMAN — reactions to a message, like iMessage (Ivan, 15 Dec: «Також мені
   треба реакції на повідомлення смайлами, як у iMessage»; the design approved:
   «всі дизайни круті»).

   One reaction per person per message: (message_id, user_id) is the key, the
   emoji is the answer and `at` is when the person gave it. Changing it is the
   same row with a newer answer; taking it back writes emoji '' with a newer
   `at`, never a DELETE — two phones of the same person can disagree, and the
   later decision must win whichever arrives first (a stamped decision, as in
   CLAUDE.md "State"). An answer older than the one kept changes nothing.

   Who: only the two people of the thread, and only while they are friends —
   the same rule messages run on (blocking ends the friendship, so a blocked
   person cannot react, and the reactions of someone blocked are not shown).
   Checked here on the server, whatever the app sends: the message must be one
   the person sent or received and can still see (not one they reported, not
   one held for review — safety.js notHiddenSql); a block either way refuses
   even if a friends row were left; a suspended or banned account is refused as
   it is for messages (modRefusal); and one person gives at most
   REACTS_PER_HOUR reactions an hour (social_hits, as invite.js counts its
   social writes). The table is created by schema.sql (worker/schema.js).
   Erased with the account (account.js ERASE).

   Routes (a session needed; the router has answered 401 already):
     POST /api/messages/react {id, emoji, at?} → {ok:true, emoji, at}
          emoji: one emoji ('' takes it back); at: when it was chosen, ms
          (never later than now; missing = now)
   GET /api/messages?with= carries each message's reactions:
     reactions: [{handle, emoji, at, mine}]  — given ones only, oldest first */
import { json, fail } from './lib/http.js';
import { blockBetween, modRefusal, notHiddenSql, safetyTables } from './safety.js';
import { socialAllowed } from './invite.js';

export const REACT_MAX = 16;          // characters: one emoji with its modifiers and joiners fits; a sentence does not
export const REACTS_PER_HOUR = 120;   // per person: two a minute for an hour is more than any chat; a script is more
const HOUR = 3600 * 1000;

/* One emoji, or '' for none. Letters, digits and words are refused. */
export function reactEmoji(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return '';
  if (s.length > REACT_MAX) return null;
  if (!/^(?:\p{Extended_Pictographic}|\p{Regional_Indicator})/u.test(s)) return null;
  if (/[\p{L}\p{N}\s]/u.test(s.replace(/[‍️⃣]/g, ''))) return null;
  return s;
}

/* POST messages/react. dep.areFriends(env, a, b) is index.js's own check. */
export async function reactRoute(env, me, body, dep) {
  const held = await modRefusal(env, me); if (held) return held;
  const id = String((body && body.id) || '');
  const emoji = reactEmoji(body && body.emoji);
  if (!id) return fail('react.id');
  if (emoji === null) return fail('react.emoji');
  await safetyTables(env);
  /* Only a message of my own thread that I can still see: one I reported, or
     one held for review, is out of my sight and out of my reach. */
  const m = await env.DB.prepare(
    `SELECT id, from_id, to_id FROM messages
     WHERE id = ?1 AND (from_id = ?2 OR to_id = ?2) AND deleted_at IS NULL AND ${notHiddenSql('message', 'messages.id', 'from_id', '?2')}`
  ).bind(id, me.id).first();
  if (!m) return fail('react.gone', 404);
  const other = m.from_id === me.id ? m.to_id : m.from_id;
  if (await blockBetween(env, me.id, other)) return fail('react.friends', 403);
  if (!(await dep.areFriends(env, me.id, other))) return fail('react.friends', 403);
  if (!(await socialAllowed(env, me, 'react', REACTS_PER_HOUR, HOUR))) return fail('react.many', 429);
  const now = Date.now();
  const at = Number.isFinite(+body.at) && +body.at > 0 ? Math.min(+body.at, now) : now;
  /* The later decision wins; an older one arriving late is a no-op. */
  await env.DB.prepare(
    `INSERT INTO reactions (message_id, user_id, emoji, at) VALUES (?1, ?2, ?3, ?4)
     ON CONFLICT (message_id, user_id) DO UPDATE SET emoji = excluded.emoji, at = excluded.at
     WHERE excluded.at > reactions.at`
  ).bind(id, me.id, emoji, at).run();
  const kept = await env.DB.prepare('SELECT emoji, at FROM reactions WHERE message_id = ?1 AND user_id = ?2').bind(id, me.id).first();
  return json({ ok: true, emoji: kept ? kept.emoji : emoji, at: kept ? kept.at : at });
}

/* The reactions given to these messages, by the two people of the thread
   (me and other), as {message_id: [{handle, emoji, at, mine}]}. */
export async function reactionsFor(env, ids, me, other) {
  const out = {};
  if (!ids.length) return out;
  const { results } = await env.DB.prepare(
    `SELECT r.message_id, r.user_id, r.emoji, r.at FROM reactions r
     JOIN messages m ON m.id = r.message_id
     WHERE r.message_id IN (SELECT value FROM json_each(?3))
       AND r.emoji <> '' AND r.user_id IN (?1, ?2)
       AND ((m.from_id = ?1 AND m.to_id = ?2) OR (m.from_id = ?2 AND m.to_id = ?1))
     ORDER BY r.at ASC`
  ).bind(me.id, other.id, JSON.stringify(ids)).all();
  const want = new Set(ids);
  (results || []).forEach(r => {
    if (!want.has(r.message_id)) return;
    (out[r.message_id] = out[r.message_id] || []).push({
      handle: r.user_id === me.id ? me.handle : other.handle, emoji: r.emoji, at: r.at, mine: r.user_id === me.id });
  });
  return out;
}
