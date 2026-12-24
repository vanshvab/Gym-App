/* OVERHUMAN — a program, or a folder of programs, sent in a chat or behind a link.

   What a pack may hold is public/js/domain/program-share.js, the same file the
   phone builds it with: everything that arrives is read through shareClean, so
   nothing else is ever stored. A pack is a snapshot; the receiver adds a copy
   of their own on their phone, and nothing here writes into anyone's data.

   In a chat (message_id set): a message like any other — the same permission
   (canMessage), the same limits and the same check of words — with its pack
   beside it. Only the two people of that message can open it, as long as the
   message is there and neither blocked the other. Deleted with the message.

   Behind a link (token set): anybody who has the link sees the program and the
   sender's name and nickname, without an account. The token is 128 random bits;
   turning the link off deletes the row, and a dead link is the same 404 as one
   that never existed. One link per program or folder (`ref`): asking again
   gives the same link with the program as it is now. A program read from a file
   or sent by a friend is refused behind a link (share.owner; Ivan, 23 Dec).

     POST   share/send   {to, pack, body}   → {ok, id}
     GET    share/get?id=                   → {pack, from, id}
     GET    share/link                      → {links:[{id, token, meta, at}]}
     POST   share/link   {ref, pack}        → {id, token}
     DELETE share/link   {id}               → {ok}
     GET    share/open?token=               → {pack, from, id}     no session */
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { randomHex } from './lib/crypto.js';
import { blockBetween, discoverableSql, modRefusal, notHiddenSql, safetyTables } from './safety.js';
import { wordsRefused } from './moderation.js';
import { canMessage } from './social.js';
import { socialWithin } from './invite.js';
import PS from '../public/js/domain/program-share.js';

export const LINKS_MAX = 50;                  // live links a person keeps
const TOKEN = /^[0-9a-f]{32}$/;
const now = () => Date.now();

export async function shareTables(env) {
  return once(env, 'shares', e => e.DB.batch([
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS program_shares (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, message_id TEXT, token TEXT, ref TEXT,
      meta TEXT NOT NULL, pack TEXT NOT NULL, created_at INTEGER NOT NULL)`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_program_shares_msg ON program_shares(message_id)'),
    e.DB.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_program_shares_token ON program_shares(token)'),
    e.DB.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_program_shares_ref ON program_shares(user_id, ref)'),
  ]));
}

/* A pack that may be stored, as {pack, text}, or {error}. */
function packOf(raw) {
  const pack = PS.shareClean(raw);
  if (!pack) return { error: fail('share.empty') };
  const text = JSON.stringify(pack);
  if (text.length > PS.SHARE_MAX.chars) return { error: fail('share.big', 413) };
  const words = PS.shareWords(pack).map(wordsRefused).find(Boolean); if (words) return { error: fail(words) };
  return { pack, text };
}
const seenAs = (row, handle, name) => json({ id: row.id, pack: JSON.parse(row.pack), from: { handle, name: name || handle } });

export async function shareRoute(env, me, p, method, body, url, dep) {
  await shareTables(env); await safetyTables(env);
  body = body && typeof body === 'object' && !Array.isArray(body) ? body : {};

  if (p === 'share/send') {
    const held = await modRefusal(env, me); if (held) return held;
    const k = packOf(body.pack); if (k.error) return k.error;
    const line = String(body.body || '').replace(/\s+/g, ' ').trim().slice(0, 200) || PS.shareMeta(k.pack).name;
    const words = wordsRefused(line); if (words) return fail(words);
    const other = await env.DB.prepare('SELECT id FROM users WHERE handle = ?1').bind(String(body.to || '').trim().toLowerCase()).first();
    if (!other) return fail('share.nobody', 404);
    if (!(await canMessage(env, me.id, other.id))) return fail('chat.ask', 403);
    if (!(await socialWithin(env, me, 'msg'))) return fail('social.many', 429);
    const id = randomHex(16), mid = randomHex(16), t = now();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?1,?2,?3,?4,?5)').bind(mid, me.id, other.id, line, t),
      env.DB.prepare('INSERT INTO program_shares (id,user_id,message_id,meta,pack,created_at) VALUES (?1,?2,?3,?4,?5,?6)')
        .bind(id, me.id, mid, JSON.stringify(PS.shareMeta(k.pack)), k.text, t),
    ]);
    dep.sent(other.id, line);
    return json({ ok: true, id });
  }
  if (p === 'share/get') {
    const row = await env.DB.prepare(
      `SELECT s.id, s.pack, messages.from_id, messages.to_id, u.handle, u.name FROM program_shares s
         JOIN messages ON messages.id = s.message_id JOIN users u ON u.id = s.user_id
        WHERE s.id = ?2 AND (messages.from_id = ?1 OR messages.to_id = ?1) AND ${notHiddenSql('message', 'messages.id', 'from_id', '?1')}`
    ).bind(me.id, String(url.searchParams.get('id') || '').slice(0, 64)).first();
    if (!row || (await blockBetween(env, row.from_id, row.to_id))) return fail('share.gone', 404);
    return seenAs(row, row.handle, row.name);
  }
  if (p === 'share/link' && method === 'GET') {
    const { results } = await env.DB.prepare('SELECT id, token, meta, created_at FROM program_shares WHERE user_id = ?1 AND token IS NOT NULL ORDER BY created_at DESC')
      .bind(me.id).all();
    return json({ links: (results || []).map(r => ({ id: r.id, token: r.token, meta: JSON.parse(r.meta), at: r.created_at })) });
  }
  if (p === 'share/link' && method === 'POST') {
    const held = await modRefusal(env, me); if (held) return held;
    const ref = String(body.ref || '');
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(ref)) return fail('share.ref');
    const k = packOf(body.pack); if (k.error) return k.error;
    if (PS.shareLinkable(k.pack).length < k.pack.programs.length) return fail('share.owner');
    if (!(await socialWithin(env, me, 'msg'))) return fail('social.many', 429);
    /* Counted and written in one statement, so links asked for together cannot pass the limit. */
    await env.DB.prepare(
      `INSERT INTO program_shares (id,user_id,token,ref,meta,pack,created_at)
       SELECT ?1,?2,?3,?4,?5,?6,?7 WHERE EXISTS (SELECT 1 FROM program_shares WHERE user_id = ?2 AND ref = ?4)
          OR (SELECT COUNT(*) FROM program_shares WHERE user_id = ?2 AND token IS NOT NULL) < ?8
       ON CONFLICT(user_id, ref) DO UPDATE SET meta = excluded.meta, pack = excluded.pack, created_at = excluded.created_at`
    ).bind(randomHex(16), me.id, randomHex(16), ref, JSON.stringify(PS.shareMeta(k.pack)), k.text, now(), LINKS_MAX).run();
    const row = await env.DB.prepare('SELECT id, token FROM program_shares WHERE user_id = ?1 AND ref = ?2').bind(me.id, ref).first();
    return row ? json({ id: row.id, token: row.token }) : fail('share.links', 409);
  }
  if (p === 'share/link' && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM program_shares WHERE id = ?1 AND user_id = ?2 AND token IS NOT NULL').bind(String(body.id || ''), me.id).run();
    return json({ ok: true });
  }
  return fail('share.what', 404);
}

/* GET share/open?token= — public, rate-limited per network by the router. A
   suspended person's links do not open while the suspension stands. */
export async function shareOpen(env, url) {
  const token = url.searchParams.get('token') || '';
  if (!TOKEN.test(token)) return fail('share.token');
  await shareTables(env); await safetyTables(env);
  const row = await env.DB.prepare(
    `SELECT s.id, s.pack, u.handle, u.name FROM program_shares s JOIN users u ON u.id = s.user_id WHERE s.token = ?1 AND ${discoverableSql('u.id')}`
  ).bind(token).first();
  return row ? seenAs(row, row.handle, row.name) : fail('share.gone', 404);
}

/* The cards of these messages, as {message_id: {id, …meta}}. */
export async function sharesFor(env, ids) {
  if (!ids.length) return {};
  await shareTables(env);
  const { results } = await env.DB.prepare('SELECT id, message_id, meta FROM program_shares WHERE message_id IN (SELECT value FROM json_each(?1))')
    .bind(JSON.stringify(ids)).all();
  return Object.fromEntries((results || []).map(r => [r.message_id, Object.assign({ id: r.id }, JSON.parse(r.meta))]));
}
/* The words inside a message's program, for a report about it ('' for a plain message). */
export async function shareReportText(env, messageId) {
  await shareTables(env);
  const r = await env.DB.prepare('SELECT pack FROM program_shares WHERE message_id = ?1').bind(messageId).first();
  return r ? PS.shareWords(JSON.parse(r.pack)).join('\n').slice(0, 4000) : '';
}
