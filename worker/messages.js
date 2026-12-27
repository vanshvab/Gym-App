/* OVERHUMAN — what a person can do with a message once it is written: answer
   it, change it, take it away (Ivan, 27 Dec: «Виправляй все, що виглядає на ок,
   а працює на ок», of «на повідомлення можна лише поставити реакцію. Додати
   відповідь, редагування й видалення?»).

     POST messages          {to, body, reply_to?}   reply_to: a message of the same thread
     POST messages/edit     {id, body}   one's own words, within EDIT_WINDOW → {ok, edited_at}
     POST messages/delete   {id}         one's own message, within EDIT_WINDOW, for both sides → {ok}

   index.js keeps the routes (the same permission, limits and word check as a
   message being sent); this file holds the rules they share.

   Delete is for both sides only, and like an edit only within the first hour
   (Ivan, 27 Dec: «видалятися лише для всіх … одну годину … Після однієї години
   все лишається»); after it, what was said stays. The words are wiped on the server (body '' and deleted_at), the
   row stays so a reply to it can say it was deleted, and it is left out of every
   list. A report already filed keeps its own copy of the words (reports.content),
   so taking a message back never takes it out of the owner's hands. Its program
   pack and its reactions go with it. Nobody but the author edits or deletes:
   someone else's message is the same 404 as one that does not exist.

   The thread carries, per message, edited_at (when the words last changed, or
   absent) and reply: {id, body ≤ QUOTE, mine}, body null once that message was
   deleted. The three columns are in schema.sql (worker/schema.js adds them to an
   older database). Errors are codes (msg.*); the phone words them. */
import { json, fail } from './lib/http.js';
import { shareTables } from './shares.js';

export const EDIT_WINDOW = 60 * 60 * 1000;   // one's own message can be changed or deleted this long (Ivan, 27 Dec: «одну годину … Після однієї години все лишається»)
export const MSG_MAX = 2000;                 // characters in one message, as the field's maxlength
export const QUOTE = 140;                    // characters of the answered message carried with a reply

/* The id of a message this one may answer: one of the same two people, not deleted, or an error. */
export async function replyTarget(env, meId, otherId, raw) {
  if (raw == null || raw === '') return { id: null };
  if (typeof raw !== 'string' || raw.length > 64) return { error: fail('msg.reply') };
  const r = await env.DB.prepare('SELECT from_id, to_id, deleted_at FROM messages WHERE id = ?1').bind(raw).first();
  const inThread = r && !r.deleted_at && ((r.from_id === meId && r.to_id === otherId) || (r.from_id === otherId && r.to_id === meId));
  return inThread ? { id: raw } : { error: fail('msg.reply') };
}

/* One's own message, still there, or null. A program pack is not words to edit. */
async function ownMsg(env, meId, id) {
  if (typeof id !== 'string' || !id || id.length > 64) return null;
  const m = await env.DB.prepare('SELECT id, from_id, to_id, created_at, deleted_at FROM messages WHERE id = ?1').bind(id).first();
  return m && m.from_id === meId && !m.deleted_at ? m : null;
}

/* The words of an edit, or an error: the same rules as a message being sent. */
export function editText(body) {
  const text = body && typeof body.body === 'string' ? body.body.trim() : null;
  if (text === null) return { error: fail('msg.body') };
  if (!text) return { error: fail('msg.empty') };
  if (text.length > MSG_MAX) return { error: fail('msg.long') };
  return { text };
}

/* dep.canMessage(env, a, b): new words go only where new messages may. */
export async function msgEdit(env, me, body, text, dep) {
  const m = await ownMsg(env, me.id, body && body.id);
  if (!m) return fail('msg.gone', 404);
  await shareTables(env);
  if (await env.DB.prepare('SELECT 1 FROM program_shares WHERE message_id = ?1').bind(m.id).first()) return fail('msg.share');
  const t = Date.now();
  if (t - m.created_at > EDIT_WINDOW) return fail('msg.late', 409);
  if (!(await dep.canMessage(env, me.id, m.to_id))) return fail('chat.ask', 403);
  await env.DB.prepare('UPDATE messages SET body = ?1, edited_at = ?2 WHERE id = ?3 AND from_id = ?4 AND deleted_at IS NULL')
    .bind(text, t, m.id, me.id).run();
  return json({ ok: true, edited_at: t });
}

/* Taking one's own message back within the hour is allowed even after a yes was taken back or a block. */
export async function msgDelete(env, me, body) {
  const m = await ownMsg(env, me.id, body && body.id);
  if (!m) return fail('msg.gone', 404);
  if (Date.now() - m.created_at > EDIT_WINDOW) return fail('msg.late', 409);
  await shareTables(env);
  await env.DB.batch([
    env.DB.prepare(`UPDATE messages SET body = '', deleted_at = ?1 WHERE id = ?2 AND from_id = ?3`).bind(Date.now(), m.id, me.id),
    env.DB.prepare('DELETE FROM program_shares WHERE message_id = ?1 AND user_id = ?2').bind(m.id, me.id),
    env.DB.prepare('DELETE FROM reactions WHERE message_id = ?1').bind(m.id),
  ]);
  return json({ ok: true });
}

/* What a row of the thread query adds to the message the phone gets. */
export function msgExtra(m, meId) {
  const o = {};
  if (m.edited_at) o.edited_at = m.edited_at;
  if (m.reply_to) o.reply = { id: m.reply_to, body: m.r_gone || m.r_from == null ? null : String(m.r_body || '').slice(0, QUOTE), mine: m.r_from === meId };
  return o;
}
