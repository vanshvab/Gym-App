/* OVERHUMAN — one-to-one messages between friends (🎨F, Ivan 14 Dec).

   GET  messages                 the threads: each friend with the last message, its time, unread
   GET  messages?with=<nick>     one thread, oldest first (the last 100); marks theirs read
   POST messages                 {to, body, reply_to?}            → {id, at}
   POST messages/edit            {id, body}   own, within EDIT_WINDOW → {ok, edited_at}
   POST messages/delete          {id}         own                    → {ok}

   Every route is behind a session; the router applies auth, then the body
   read; each handler checks its per-person limit, then validates, then works
   (rule 2). Errors are codes (msg.*), never sentences: the phone words them.
   A nickname nobody has is 404; someone who is not a friend (or blocked) 403.

   What a thread carries, per message: id, mine, body, at; read_at on one's own
   (when the friend opened it, or null); edited_at (or null); and reply — the
   message it answers, {id, body ≤ 140, mine}, body null when that one was
   deleted. A reply must point into the same thread (else 400).

   Delete is for both sides, like Telegram: the words are wiped on the server
   (body '' and deleted_at), the row stays so a reply to it can say "deleted",
   and it is left out of every list. Nobody but the author can edit or delete:
   someone else's message is the same 404 as one that does not exist.

   Older databases get the three columns on first use (msgTables), as
   ai_calls does; schema.sql holds them for new ones. */
import { json } from './lib/http.js';
import { once } from './lib/db.js';
import { uid } from './lib/crypto.js';
import { socialAllowed, inviteTables } from './invite.js';

export const EDIT_WINDOW = 15 * 60 * 1000;     // own message editable this long (Ivan, 14 Dec: "e.g. within 15 min")
export const MSG_MAX = 2000;                   // characters in one message
export const SENDS_PER_MINUTE = 30;            // per person: more is not a conversation
export const CHANGES_PER_HOUR = 120;           // per person: edits and deletes
const QUOTE = 140;                             // characters of the quoted message
const fail = (code, status) => json({ error: code }, status || 400);
const now = () => Date.now();
const handleOf = v => String(v == null ? '' : v).trim().replace(/^@/, '').toLowerCase();

export async function msgTables(env) {
  return once(env, 'messages', async e => {
    for (const c of ['reply_to TEXT', 'edited_at INTEGER', 'deleted_at INTEGER'])
      await e.DB.prepare('ALTER TABLE messages ADD COLUMN ' + c).run().catch(() => {});
  });
}

/* The route, or null when the path is not this module's.
   dep.areFriends(env, a, b), dep.notify(env, userId, payload, origin), dep.later(promise) */
export async function messagesRoute(env, me, p, method, body, url, dep) {
  if (p !== 'messages' && p !== 'messages/edit' && p !== 'messages/delete') return null;
  await msgTables(env);
  body = body || {};

  if (p === 'messages' && method === 'GET') {
    const h = handleOf(url.searchParams.get('with'));
    if (!h) return threads(env, me);
    const other = await env.DB.prepare('SELECT id, handle, name FROM users WHERE handle = ?1').bind(h).first();
    if (!other) return fail('msg.who', 404);
    if (!(await dep.areFriends(env, me.id, other.id))) return fail('msg.friends', 403);
    const { results } = await env.DB.prepare(
      `SELECT m.id, m.from_id, m.body, m.created_at, m.read_at, m.edited_at, m.reply_to,
              r.body AS r_body, r.from_id AS r_from, r.deleted_at AS r_gone
       FROM messages m LEFT JOIN messages r ON r.id = m.reply_to
       WHERE ((m.from_id = ?1 AND m.to_id = ?2) OR (m.from_id = ?2 AND m.to_id = ?1)) AND m.deleted_at IS NULL
       ORDER BY m.created_at DESC LIMIT 100`
    ).bind(me.id, other.id).all();
    await env.DB.prepare('UPDATE messages SET read_at = ?1 WHERE from_id = ?2 AND to_id = ?3 AND read_at IS NULL')
      .bind(now(), other.id, me.id).run();
    return json({
      with: { handle: other.handle, name: other.name || other.handle },
      messages: (results || []).reverse().map(m => {
        const mine = m.from_id === me.id, o = { id: m.id, mine, body: m.body, at: m.created_at, edited_at: m.edited_at || null,
          reply: m.reply_to ? { id: m.reply_to, body: m.r_gone ? null : String(m.r_body || '').slice(0, QUOTE), mine: m.r_from === me.id } : null };
        if (mine) o.read_at = m.read_at || null;
        return o;
      }),
    });
  }

  if (p === 'messages' && method === 'POST') {
    if (!(await allowed(env, me, 'send', SENDS_PER_MINUTE, 60 * 1000))) return fail('msg.many', 429);
    const text = typeof body.body === 'string' ? body.body.trim() : '';
    if (!text) return fail('msg.empty');
    if (text.length > MSG_MAX) return fail('msg.long');
    if (body.reply_to != null && typeof body.reply_to !== 'string') return fail('msg.reply');
    const other = await env.DB.prepare('SELECT id FROM users WHERE handle = ?1').bind(handleOf(body.to)).first();
    if (!other) return fail('msg.who', 404);
    if (!(await dep.areFriends(env, me.id, other.id))) return fail('msg.friends', 403);
    let reply = null;
    if (body.reply_to) {
      const r = await env.DB.prepare('SELECT from_id, to_id, deleted_at FROM messages WHERE id = ?1').bind(body.reply_to).first();
      const inThread = r && !r.deleted_at && ((r.from_id === me.id && r.to_id === other.id) || (r.from_id === other.id && r.to_id === me.id));
      if (!inThread) return fail('msg.reply');
      reply = body.reply_to;
    }
    const id = uid(), at = now();
    await env.DB.prepare('INSERT INTO messages (id, from_id, to_id, body, created_at, reply_to) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
      .bind(id, me.id, other.id, text, at, reply).run();
    if (dep.later) dep.later(dep.notify(env, other.id, { kind: 'msg', title: me.name || me.handle, body: text.slice(0, QUOTE),
      tag: 'dm-' + me.handle, url: '/?open=chat:' + me.handle }, url.origin));
    return json({ id, at });
  }

  if (p === 'messages/edit' && method === 'POST') {
    if (!(await allowed(env, me, 'change', CHANGES_PER_HOUR, 3600 * 1000))) return fail('msg.many', 429);
    const id = typeof body.id === 'string' ? body.id : '';
    const text = typeof body.body === 'string' ? body.body.trim() : '';
    if (!id) return fail('msg.id');
    if (!text) return fail('msg.empty');
    if (text.length > MSG_MAX) return fail('msg.long');
    const m = await env.DB.prepare('SELECT from_id, created_at, deleted_at FROM messages WHERE id = ?1').bind(id).first();
    if (!m || m.from_id !== me.id || m.deleted_at) return fail('msg.gone', 404);
    const t = now();
    if (t - m.created_at > EDIT_WINDOW) return fail('msg.late', 409);
    await env.DB.prepare('UPDATE messages SET body = ?1, edited_at = ?2 WHERE id = ?3 AND from_id = ?4').bind(text, t, id, me.id).run();
    return json({ ok: true, edited_at: t });
  }

  if (p === 'messages/delete' && method === 'POST') {
    if (!(await allowed(env, me, 'change', CHANGES_PER_HOUR, 3600 * 1000))) return fail('msg.many', 429);
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) return fail('msg.id');
    const m = await env.DB.prepare('SELECT from_id, deleted_at FROM messages WHERE id = ?1').bind(id).first();
    if (!m || m.from_id !== me.id || m.deleted_at) return fail('msg.gone', 404);
    await env.DB.prepare(`UPDATE messages SET body = '', deleted_at = ?1 WHERE id = ?2 AND from_id = ?3`).bind(now(), id, me.id).run();
    return json({ ok: true });
  }
  return fail('msg.what', 405);
}

async function allowed(env, me, kind, max, win) {
  await inviteTables(env);                        // social_hits lives there
  return socialAllowed(env, me, 'msg.' + kind, max, win);
}

/* Every friend, with the last message that is not deleted, newest thread first. */
async function threads(env, me) {
  const { results } = await env.DB.prepare(
    `SELECT u.handle, u.name,
            (SELECT body FROM messages m WHERE ((m.from_id=u.id AND m.to_id=?1) OR (m.to_id=u.id AND m.from_id=?1)) AND m.deleted_at IS NULL
             ORDER BY m.created_at DESC LIMIT 1) AS last_body,
            (SELECT created_at FROM messages m WHERE ((m.from_id=u.id AND m.to_id=?1) OR (m.to_id=u.id AND m.from_id=?1)) AND m.deleted_at IS NULL
             ORDER BY m.created_at DESC LIMIT 1) AS last_at,
            (SELECT COUNT(*) FROM messages m WHERE m.from_id=u.id AND m.to_id=?1 AND m.read_at IS NULL AND m.deleted_at IS NULL) AS unread
     FROM friends f JOIN users u ON u.id=f.friend_id
     WHERE f.user_id=?1 AND f.status='accepted'`
  ).bind(me.id).all();
  return json({ threads: (results || []).sort((a, b) => (b.last_at || 0) - (a.last_at || 0)) });
}
