/* OVERHUMAN — reporting and blocking between people (legal R8; App Store 1.2).

   What people write to each other here — comments, messages, a workout's
   title, a name — is content from users, so a person can report it and can
   block whoever sent it, and the owner can act on a report.

   BLOCKING is mutual and total. Blocking someone ends the friendship (and a
   request either way), takes them off each other's joint-session invites,
   and from then on neither can see the other: no feed (it is friends-only),
   no comments under a common friend's workout (hidden on every read, both
   directions — notBlockedSql), no messages, no new request (the blocked
   person is told the nickname does not exist; the blocker is told to unblock
   first). Unblocking does not bring the friendship back.

   REPORTING keeps a copy of what was reported at the moment it was reported
   (`content`), so the owner can judge it even if it is deleted meanwhile. A
   person can report only what they can see: a comment under a workout they
   may read, a message sent TO them, a friend's workout, anyone by nickname.
   Reporting the same thing twice is one report. Each report sends the owner
   one letter (ownerAlert).

   The OWNER (OWNER_EMAIL, both wrangler environments) sees the open reports
   and either removes the reported content or dismisses the report. Nobody
   else can: 403.

   Routes (all need a session; the router has answered 401 already):
     GET    /api/blocks                          → {blocked:[{handle,name,at}]}
     POST   /api/blocks    {handle}              → {status:'blocked'}
     DELETE /api/blocks    {handle}              → {status:'none'}
     POST   /api/reports   {kind,id,reason}      → {ok:true}
            kind: comment | message | workout (id = its id) | user (id = nickname)
     GET    /api/reports                         → {reports:[…]}       owner only
     POST   /api/reports/resolve {id,action}     → {ok:true}           owner only
            action: remove (the comment, message or workout goes) | dismiss
   Errors are codes, turned into words on the phone (rule 14). */
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { uid } from './lib/crypto.js';

export const REPORT_REASONS = ['spam', 'abuse', 'sexual', 'hate', 'violence', 'other'];
export const REPORT_KINDS = ['comment', 'message', 'workout', 'user'];
export const REPORTS_PER_DAY = 30;            // per person: more than this is not reporting
const DAY = 24 * 3600 * 1000;
const CONTENT_MAX = 2000;

export async function safetyTables(env) {
  return once(env, 'safety', e => e.DB.batch([
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS blocks (
      user_id TEXT NOT NULL, blocked_id TEXT NOT NULL, created_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, blocked_id))`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_blocks_b ON blocks(blocked_id)'),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY, reporter_id TEXT NOT NULL, kind TEXT NOT NULL, target_id TEXT NOT NULL,
      target_user_id TEXT NOT NULL, reason TEXT NOT NULL, content TEXT, status TEXT NOT NULL DEFAULT 'open',
      created_at INTEGER NOT NULL, resolved_at INTEGER, action TEXT,
      UNIQUE (reporter_id, kind, target_id))`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_reports_open ON reports(status, created_at)'),
  ]));
}

/* SQL that is true when the user in column `col` and the user bound as
   parameter `p` have not blocked each other in either direction. */
export const notBlockedSql = (col, p) =>
  `NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.user_id = ${p} AND b.blocked_id = ${col}) OR (b.user_id = ${col} AND b.blocked_id = ${p}))`;

/* 'by-me' when a blocked b, 'by-them' when b blocked a, otherwise null. */
export async function blockBetween(env, a, b) {
  await safetyTables(env);
  const { results } = await env.DB.prepare(
    'SELECT user_id FROM blocks WHERE (user_id = ?1 AND blocked_id = ?2) OR (user_id = ?2 AND blocked_id = ?1)'
  ).bind(a, b).all();
  if (!results || !results.length) return null;
  return results.some(r => r.user_id === a) ? 'by-me' : 'by-them';
}

export function isOwner(env, me) {
  const owner = String(env.OWNER_EMAIL || '').trim().toLowerCase();
  return !!owner && !!me && String(me.email || '').toLowerCase() === owner;
}

const handleOf = s => String(s == null ? '' : s).trim().replace(/^@/, '').toLowerCase().slice(0, 60);
const clip = s => String(s == null ? '' : s).slice(0, CONTENT_MAX);

/* The route, or null when the path is not this module's.
   dep.areFriends(env, a, b), dep.ownerAlert(env, key, subject, text). */
export async function safetyRoute(env, me, p, method, body, dep) {
  if (p !== 'blocks' && p !== 'reports' && p !== 'reports/resolve') return null;
  await safetyTables(env);
  body = body || {};
  if (p === 'blocks') return blocksRoute(env, me, method, body);
  if (p === 'reports' && method === 'POST') return reportRoute(env, me, body, dep);
  if (!isOwner(env, me)) return fail('report.owner', 403);
  if (p === 'reports' && method === 'GET') return openReports(env);
  if (p === 'reports/resolve' && method === 'POST') return resolveReport(env, me, body);
  return null;
}

/* ---------- blocking ---------- */
async function blocksRoute(env, me, method, body) {
  if (method === 'GET') {
    const { results } = await env.DB.prepare(
      `SELECT u.handle, u.name, b.created_at FROM blocks b JOIN users u ON u.id = b.blocked_id
        WHERE b.user_id = ?1 ORDER BY b.created_at DESC LIMIT 500`
    ).bind(me.id).all();
    return json({ blocked: (results || []).map(r => ({ handle: r.handle, name: r.name || r.handle, at: r.created_at })) });
  }
  const h = handleOf(body.handle);
  if (!h) return fail('block.handle');
  if (h === String(me.handle || '').toLowerCase()) return fail('block.self');
  const other = await env.DB.prepare('SELECT id FROM users WHERE handle = ?1').bind(h).first();
  if (!other) return fail('block.user', 404);
  if (method === 'DELETE') {
    await env.DB.prepare('DELETE FROM blocks WHERE user_id = ?1 AND blocked_id = ?2').bind(me.id, other.id).run();
    return json({ status: 'none' });
  }
  /* POST: the block, the end of the friendship and of shared invites, at once. */
  await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO blocks (user_id, blocked_id, created_at) VALUES (?1, ?2, ?3)').bind(me.id, other.id, Date.now()),
    env.DB.prepare('DELETE FROM friends WHERE (user_id = ?1 AND friend_id = ?2) OR (user_id = ?2 AND friend_id = ?1)').bind(me.id, other.id),
    env.DB.prepare(`DELETE FROM invite_guests WHERE
        (user_id = ?2 AND invite_id IN (SELECT id FROM invites WHERE host_id = ?1))
     OR (user_id = ?1 AND invite_id IN (SELECT id FROM invites WHERE host_id = ?2))`).bind(me.id, other.id),
  ]);
  return json({ status: 'blocked' });
}

/* ---------- reporting ---------- */
async function reportRoute(env, me, body, dep) {
  const kind = String(body.kind || ''), reason = String(body.reason || '');
  if (REPORT_KINDS.indexOf(kind) < 0) return fail('report.kind');
  if (REPORT_REASONS.indexOf(reason) < 0) return fail('report.reason');
  const id = String(body.id == null ? '' : body.id).slice(0, 80).trim();
  if (!id) return fail('report.id');

  const target = await reportTarget(env, me, kind, id, dep);
  if (target.error) return fail(target.error, target.status);

  const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE reporter_id = ?1 AND created_at > ?2')
    .bind(me.id, Date.now() - DAY).first();
  if (recent && recent.n >= REPORTS_PER_DAY) return fail('report.many', 429);

  const rid = uid();
  const r = await env.DB.prepare(
    `INSERT OR IGNORE INTO reports (id, reporter_id, kind, target_id, target_user_id, reason, content, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`
  ).bind(rid, me.id, kind, target.id, target.userId, reason, clip(target.content), Date.now()).run();
  /* A repeat is one report: nothing new stored, no second letter. */
  if (r && r.meta && r.meta.changes === 1 && dep && dep.ownerAlert) {
    await dep.ownerAlert(env, 'report:' + rid, `Report: ${kind} (${reason})`,
      `@${me.handle} reported a ${kind} by @${target.handle}.\nReason: ${reason}\n\n` +
      `What was reported:\n${clip(target.content)}\n\nReport ${rid}. ` +
      `Act on it in the app: Friends → Reports (remove the content or dismiss). Apple expects a response within 24 hours.`);
  }
  return json({ ok: true });
}

/* What is being reported, if the reporter may see it:
   {id, userId, handle, content} or {error, status}. */
async function reportTarget(env, me, kind, id, dep) {
  if (kind === 'comment') {
    const c = await env.DB.prepare(
      `SELECT c.id, c.user_id, c.body, w.user_id AS owner, u.handle FROM comments c
         JOIN workouts w ON w.id = c.workout_id JOIN users u ON u.id = c.user_id WHERE c.id = ?1`
    ).bind(id).first();
    if (!c) return { error: 'report.gone', status: 404 };
    if (c.owner !== me.id && !(await dep.areFriends(env, me.id, c.owner))) return { error: 'report.gone', status: 404 };
    if (c.user_id === me.id) return { error: 'report.own' };
    return { id: c.id, userId: c.user_id, handle: c.handle, content: c.body };
  }
  if (kind === 'message') {
    /* Only a message sent to the reporter: the sender's own words are not
       theirs to report, and someone else's thread is not theirs to see. */
    const m = await env.DB.prepare(
      'SELECT m.id, m.from_id, m.to_id, m.body, u.handle FROM messages m JOIN users u ON u.id = m.from_id WHERE m.id = ?1'
    ).bind(id).first();
    if (!m || m.to_id !== me.id) return { error: m && m.from_id === me.id ? 'report.own' : 'report.gone', status: m && m.from_id === me.id ? 400 : 404 };
    return { id: m.id, userId: m.from_id, handle: m.handle, content: m.body };
  }
  if (kind === 'workout') {
    const w = await env.DB.prepare(
      'SELECT w.id, w.user_id, w.date, w.title, u.handle FROM workouts w JOIN users u ON u.id = w.user_id WHERE w.id = ?1'
    ).bind(id).first();
    if (!w) return { error: 'report.gone', status: 404 };
    if (w.user_id === me.id) return { error: 'report.own' };
    if (!(await dep.areFriends(env, me.id, w.user_id))) return { error: 'report.gone', status: 404 };
    return { id: w.id, userId: w.user_id, handle: w.handle, content: `${w.date} · ${w.title || ''}` };
  }
  /* user: by nickname. Their name, and the last messages they sent the
     reporter — what a report from a conversation is usually about. */
  const h = handleOf(id);
  const u = await env.DB.prepare('SELECT id, handle, name FROM users WHERE handle = ?1').bind(h).first();
  if (!u) return { error: 'report.gone', status: 404 };
  if (u.id === me.id) return { error: 'report.own' };
  const { results } = await env.DB.prepare(
    'SELECT body FROM messages WHERE from_id = ?1 AND to_id = ?2 ORDER BY created_at DESC, rowid DESC LIMIT 5'
  ).bind(u.id, me.id).all();
  const said = (results || []).map(r => '> ' + r.body).reverse().join('\n');
  return { id: u.handle, userId: u.id, handle: u.handle, content: `Name: ${u.name || u.handle}` + (said ? `\nLast messages to the reporter:\n${said}` : '') };
}

/* ---------- the owner ---------- */
async function openReports(env) {
  const { results } = await env.DB.prepare(
    `SELECT r.id, r.kind, r.target_id, r.reason, r.content, r.created_at, a.handle AS by_handle, t.handle AS about_handle
       FROM reports r LEFT JOIN users a ON a.id = r.reporter_id LEFT JOIN users t ON t.id = r.target_user_id
      WHERE r.status = 'open' ORDER BY r.created_at ASC LIMIT 100`
  ).all();
  return json({ reports: (results || []).map(r => ({
    id: r.id, kind: r.kind, reason: r.reason, content: r.content, at: r.created_at,
    by: r.by_handle || null, about: r.about_handle || null,
  })) });
}

async function resolveReport(env, me, body) {
  const action = String(body.action || '');
  if (action !== 'remove' && action !== 'dismiss') return fail('report.action');
  const r = await env.DB.prepare("SELECT id, kind, target_id, target_user_id FROM reports WHERE id = ?1 AND status = 'open'")
    .bind(String(body.id || '').slice(0, 80)).first();
  if (!r) return fail('report.gone', 404);
  if (action === 'remove' && r.kind === 'user') return fail('report.action');
  const stmts = [];
  if (action === 'remove') {
    /* Only what the reported person wrote is removed: each delete names the
       author the report was about, so a row that belongs to someone else by
       the time the owner acts is left alone. */
    const u = r.target_user_id;
    if (r.kind === 'comment') stmts.push(env.DB.prepare('DELETE FROM comments WHERE id = ?1 AND user_id = ?2').bind(r.target_id, u));
    if (r.kind === 'message') stmts.push(env.DB.prepare('DELETE FROM messages WHERE id = ?1 AND from_id = ?2').bind(r.target_id, u));
    if (r.kind === 'workout') {
      const his = 'EXISTS (SELECT 1 FROM workouts WHERE id = ?1 AND user_id = ?2)';
      stmts.push(
        env.DB.prepare(`DELETE FROM likes WHERE workout_id = ?1 AND ${his}`).bind(r.target_id, u),
        env.DB.prepare(`DELETE FROM comments WHERE workout_id = ?1 AND ${his}`).bind(r.target_id, u),
        env.DB.prepare(`DELETE FROM workout_photos WHERE workout_id = ?1 AND ${his}`).bind(r.target_id, u),
        env.DB.prepare('DELETE FROM workouts WHERE id = ?1 AND user_id = ?2').bind(r.target_id, u));
    }
  }
  /* Every open report about the same thing is closed with it. */
  stmts.push(env.DB.prepare(
    "UPDATE reports SET status = 'closed', resolved_at = ?1, action = ?2 WHERE kind = ?3 AND target_id = ?4 AND status = 'open'"
  ).bind(Date.now(), action, r.kind, r.target_id));
  await env.DB.batch(stmts);
  return json({ ok: true });
}
