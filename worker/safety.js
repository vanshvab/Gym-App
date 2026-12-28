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

   The OWNER (OWNER_USER_ID, a secret in both wrangler environments) sees the open reports
   and either removes the reported content or dismisses the report. Nobody
   else can: 403.

   MODERATION (Ivan, 15 Dec: «Мають бути репорти на людей. Якщо вони щось
   продають чи спамлять, чи пропагандою займаються, ображають інших і так
   далі»; DSA Art. 16 notice and action, Art. 17 statement of reasons). The
   reasons and numbers are public/js/domain/moderation.js, shared with the phone.
     - Whatever a person reported is hidden from THEM at once (notHiddenSql).
     - Nobody but the owner hides anything from others (Ivan, 15 Dec: «не може
       людина забанити когось просто так. Лише як відгородити себе від особи.
       Баню повністю я»). When MOD_HOLD_REPORTERS different people reported
       the same thing within MOD_HOLD_DAYS the owner gets an urgent letter, and
       it stays visible to everyone who did not report it.
     - The one exception (the coordinator's proposal, Ivan: «Це ок»): a report
       about a minor's safety or sexual content (MOD_HOLD_REASONS) holds the
       thing at once — hidden from everyone but its author until the owner
       decides (mod_holds) — with an urgent letter and a notice to the author.
     - Besides remove and dismiss the owner can warn, suspend (MOD_SUSPEND_DAYS:
       no posting, comments, messages, nor being found — discoverableSql) or
       ban (the same, for good). Warn, suspend and ban also take the reported
       content down. Every decision but dismiss is a stamped row of mod_actions
       (who it is about, what, on which rule, when, until when) and the person
       reads it as a notice with the rule and where to appeal (MOD_APPEAL).
     - Nothing the reported person can read names who reported them: the
       notice carries the decision and the rule, never a reporter.
     - One reporter makes at most REPORTS_PER_DAY reports a day and at most
       REPORTS_PER_PERSON_DAY about one person.

   NOT INTERESTED (Ivan, 22 Dec: «Пост ти можеш або приховати, або не показувати
   і вибрати чому… not interested»). A post a person put away, or a person whose
   posts they muted, is left out of THEIR feed on every device (feed_hides,
   feedShownSql). It is not a report: nobody is told, the friendship or the
   follow stays, and it is undone by the same person at any time.

   Routes (all need a session; the router has answered 401 already):
     GET    /api/feed/hide                       → {posts:[{id,at}], muted:[{handle,at}]} what I put away
     POST   /api/feed/hide {id}                  → {hidden:true}       a post I can see, not my own
     DELETE /api/feed/hide {id}                  → {hidden:false}
     POST   /api/feed/mute {handle}              → {muted:true}        someone whose posts I can see
     DELETE /api/feed/mute {handle}              → {muted:false}
     GET    /api/blocks                          → {blocked:[{handle,name,at}]}
     POST   /api/blocks    {handle}              → {status:'blocked'}
     DELETE /api/blocks    {handle}              → {status:'none'}
     POST   /api/reports   {kind,id,reason}      → {ok:true}
            kind: comment | message | workout (id = its id) | user (id = nickname)
     GET    /api/reports                         → {reports:[…], photos:[…]} owner only
            urgent first, then reason 'sexual', then the oldest;
            photos = held by the 18+ check (worker/moderation.js)
     POST   /api/reports/photo {kind,ref,action} → {ok:true}           owner only (worker/moderation.js)
            action: allow (published) | remove
     POST   /api/reports/resolve {id,action,reason?} → {ok:true}       owner only
            action: remove (the comment, message or workout goes) | dismiss
                    | warn | suspend | ban (the content goes too, when there is any);
            reason: the rule the decision rests on, the report's own by default
     GET    /api/mod/notice                      → {notices:[…], restricted, appeal}
            the decisions about me I have not read yet, and a suspension or ban in force
     POST   /api/mod/notice {id}                 → {ok:true}           read
   Errors are codes, turned into words on the phone (rule 14). */
import { roleOf } from './admin.js';
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { uid } from './lib/crypto.js';
import MOD from '../public/js/domain/moderation.js';
import { heldPhotos } from './moderation.js';

/* Every reason, old ones first in meaning: a report stored before the new
   reasons came keeps reading. The order the sheet shows is MOD.MOD_REASONS. */
export const REPORT_REASONS = MOD.MOD_REASONS.slice();
export const REPORT_KINDS = ['comment', 'message', 'workout', 'user'];
export const REPORTS_PER_DAY = 30;            // per person: more than this is not reporting
export const REPORTS_PER_PERSON_DAY = 5;      // about one person, from one reporter: not a brigade of one
export const MOD_APPEAL = MOD.MOD_APPEAL;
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
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_reports_target ON reports(kind, target_id)'),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS mod_holds (
      kind TEXT NOT NULL, target_id TEXT NOT NULL, target_user_id TEXT NOT NULL, created_at INTEGER NOT NULL,
      PRIMARY KEY (kind, target_id))`),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS mod_actions (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, action TEXT NOT NULL, reason TEXT NOT NULL,
      kind TEXT, target_id TEXT, content TEXT, created_at INTEGER NOT NULL, until INTEGER, seen_at INTEGER)`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_mod_actions_user ON mod_actions(user_id, created_at)'),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS feed_hides (
      user_id TEXT NOT NULL, kind TEXT NOT NULL, target_id TEXT NOT NULL, target_user_id TEXT NOT NULL, at INTEGER NOT NULL,
      PRIMARY KEY (user_id, kind, target_id))`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_feed_hides_target ON feed_hides(target_user_id)'),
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

/* SQL that is true when the thing in column `idCol` (of `kind`, written by
   the user in `authorCol`) may be shown to the user bound as `p`: they have
   not reported it, and it is not held for review — its author still sees it. */
export const notHiddenSql = (kind, idCol, authorCol, p) =>
  `NOT EXISTS (SELECT 1 FROM reports rh WHERE rh.kind = '${kind}' AND rh.target_id = ${idCol} AND rh.reporter_id = ${p})` +
  ` AND (${authorCol} = ${p} OR NOT EXISTS (SELECT 1 FROM mod_holds mh WHERE mh.kind = '${kind}' AND mh.target_id = ${idCol}))`;

/* SQL that is true when the post `idCol` by `authorCol` belongs in the feed of
   the user bound as `p`: they did not say "not interested", nor mute its author. */
export const feedShownSql = (idCol, authorCol, p) =>
  `NOT EXISTS (SELECT 1 FROM feed_hides fh WHERE fh.user_id = ${p} AND ((fh.kind = 'workout' AND fh.target_id = ${idCol}) OR (fh.kind = 'user' AND fh.target_id = ${authorCol})))`;
/* The nicknames of the people this user muted. */
export async function mutedHandles(env, userId) {
  const { results } = await env.DB.prepare(
    "SELECT u.handle, h.at FROM feed_hides h JOIN users u ON u.id = h.target_id WHERE h.user_id = ?1 AND h.kind = 'user' ORDER BY h.at DESC LIMIT 500"
  ).bind(userId).all();
  return results || [];
}

/* A suspension in force or a ban, as SQL over mod_actions row `x`. */
const inForce = `(x.action = 'ban' OR (x.action = 'suspend' AND x.until > CAST(strftime('%s','now') AS INTEGER) * 1000))`;

/* SQL that is true when the user in column `col` may be found by others
   (suggestions, lists of people, a nickname looked up): not suspended, not
   banned, and not a profile held for review. */
export const discoverableSql = col =>
  `NOT EXISTS (SELECT 1 FROM mod_actions x WHERE x.user_id = ${col} AND ${inForce})` +
  ` AND NOT EXISTS (SELECT 1 FROM mod_holds mh WHERE mh.kind = 'user' AND mh.target_user_id = ${col})`;

/* The suspension or ban in force for this user, or null:
   {action, reason, until} (until null for a ban). */
export async function restriction(env, userId) {
  await safetyTables(env);
  const r = await env.DB.prepare(
    `SELECT x.action, x.reason, x.until FROM mod_actions x WHERE x.user_id = ?1 AND ${inForce}
      ORDER BY (x.action = 'ban') DESC, x.until DESC LIMIT 1`
  ).bind(userId).first();
  return r ? { action: r.action, reason: r.reason, until: r.action === 'ban' ? null : r.until } : null;
}

/* The answer to a suspended or banned person who tries to post, comment or
   write: the decision, the rule and where to appeal — or null to go on. */
export async function modRefusal(env, me) {
  const r = await restriction(env, me.id);
  if (!r) return null;
  return json({ error: r.action === 'ban' ? 'mod.banned' : 'mod.suspended', reason: r.reason, until: r.until, appeal: MOD_APPEAL }, 403);
}

/* The owner is decided in one place, worker/admin.js roleOf: the account
   whose id is in the secret OWNER_USER_ID (one id or several, comma-separated,
   ownerIds). Unset, nobody is (fail closed). */
export function isOwner(env, me) {
  return roleOf(env, me) === 'owner';
}

const handleOf = s => String(s == null ? '' : s).trim().replace(/^@/, '').toLowerCase().slice(0, 60);
const clip = s => String(s == null ? '' : s).slice(0, CONTENT_MAX);

/* The route, or null when the path is not this module's.
   dep.areFriends(env, a, b), dep.ownerAlert(env, key, subject, text),
   dep.programWords(env, messageId): the words of a program sent in a message. */
export async function safetyRoute(env, me, p, method, body, dep) {
  if (p !== 'blocks' && p !== 'reports' && p !== 'reports/resolve' && p !== 'mod/notice' && p !== 'feed/hide' && p !== 'feed/mute') return null;
  await safetyTables(env);
  body = body || {};
  if (p === 'blocks') return blocksRoute(env, me, method, body);
  if (p === 'mod/notice') return noticeRoute(env, me, method, body);
  if (p === 'feed/hide') return hideRoute(env, me, method, body, dep);
  if (p === 'feed/mute') return muteRoute(env, me, method, body, dep);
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
    env.DB.prepare('DELETE FROM follows WHERE (follower_id = ?1 AND followee_id = ?2) OR (follower_id = ?2 AND followee_id = ?1)').bind(me.id, other.id),
    env.DB.prepare("DELETE FROM feed_hides WHERE kind = 'user' AND ((user_id = ?1 AND target_id = ?2) OR (user_id = ?2 AND target_id = ?1))").bind(me.id, other.id),
    env.DB.prepare('DELETE FROM chat_perms WHERE (asker_id = ?1 AND owner_id = ?2) OR (asker_id = ?2 AND owner_id = ?1)').bind(me.id, other.id),
    env.DB.prepare(`DELETE FROM invite_guests WHERE
        (user_id = ?2 AND invite_id IN (SELECT id FROM invites WHERE host_id = ?1))
     OR (user_id = ?1 AND invite_id IN (SELECT id FROM invites WHERE host_id = ?2))`).bind(me.id, other.id),
  ]);
  return json({ status: 'blocked' });
}

/* ---------- not interested: my own feed, nobody else's ---------- */
async function hideRoute(env, me, method, body, dep) {
  if (method === 'GET') {
    const { results } = await env.DB.prepare(
      "SELECT target_id, at FROM feed_hides WHERE user_id = ?1 AND kind = 'workout' ORDER BY at DESC LIMIT 500").bind(me.id).all();
    return json({ posts: (results || []).map(r => ({ id: r.target_id, at: r.at })), muted: await mutedHandles(env, me.id) });
  }
  const id = String(body.id == null ? '' : body.id).slice(0, 40);
  if (method === 'DELETE') {
    await env.DB.prepare("DELETE FROM feed_hides WHERE user_id = ?1 AND kind = 'workout' AND target_id = ?2").bind(me.id, id).run();
    return json({ hidden: false });
  }
  /* Only what is mine to see: otherwise nobody by that id, the same as the post itself. */
  const w = id ? await env.DB.prepare('SELECT user_id FROM workouts WHERE id = ?1').bind(id).first() : null;
  if (!w || (w.user_id !== me.id && !(await seen(env, me.id, w.user_id, dep)))) return fail('feed.gone', 404);
  if (w.user_id === me.id) return fail('feed.own');
  await putAway(env, me.id, 'workout', id, w.user_id);
  return json({ hidden: true });
}
async function muteRoute(env, me, method, body, dep) {
  const h = handleOf(body.handle);
  const other = h ? await env.DB.prepare('SELECT id FROM users WHERE handle = ?1').bind(h).first() : null;
  if (method === 'DELETE') {
    if (other) await env.DB.prepare("DELETE FROM feed_hides WHERE user_id = ?1 AND kind = 'user' AND target_id = ?2").bind(me.id, other.id).run();
    return json({ muted: false });
  }
  if (other && other.id === me.id) return fail('feed.own');
  if (!other || !(await seen(env, me.id, other.id, dep))) return fail('feed.gone', 404);
  await putAway(env, me.id, 'user', other.id, other.id);
  return json({ muted: true });
}
const putAway = (env, userId, kind, id, author) => env.DB.prepare(
  'INSERT OR IGNORE INTO feed_hides (user_id, kind, target_id, target_user_id, at) VALUES (?1, ?2, ?3, ?4, ?5)'
).bind(userId, kind, id, author, Date.now()).run();

/* ---------- reporting ---------- */
async function reportRoute(env, me, body, dep) {
  const kind = String(body.kind || ''), reason = String(body.reason || '');
  if (REPORT_KINDS.indexOf(kind) < 0) return fail('report.kind');
  if (REPORT_REASONS.indexOf(reason) < 0) return fail('report.reason');
  const id = String(body.id == null ? '' : body.id).slice(0, 80).trim();
  if (!id) return fail('report.id');

  const target = await reportTarget(env, me, kind, id, dep);
  if (target.error) return fail(target.error, target.status);

  const t0 = Date.now();
  const recent = await env.DB.prepare(
    'SELECT COUNT(*) AS n, SUM(CASE WHEN target_user_id = ?3 THEN 1 ELSE 0 END) AS about FROM reports WHERE reporter_id = ?1 AND created_at > ?2'
  ).bind(me.id, t0 - DAY, target.userId).first();
  if (recent && (recent.n >= REPORTS_PER_DAY || (recent.about || 0) >= REPORTS_PER_PERSON_DAY)) return fail('report.many', 429);

  const rid = uid();
  const r = await env.DB.prepare(
    `INSERT OR IGNORE INTO reports (id, reporter_id, kind, target_id, target_user_id, reason, content, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`
  ).bind(rid, me.id, kind, target.id, target.userId, reason, clip(target.content), t0).run();
  /* A repeat is one report: nothing new stored, no second letter. */
  const fresh = !!(r && r.meta && r.meta.changes === 1);
  const alert = dep && dep.ownerAlert;
  const urgent = MOD.MOD_URGENT.indexOf(reason) >= 0;
  if (fresh && alert) {
    await alert(env, (urgent ? 'urgent:' : 'report:') + rid, `${urgent ? 'URGENT · ' : ''}Report: ${kind} (${reason})`,
      `@${me.handle} reported a ${kind} by @${target.handle}.\nReason: ${reason}\n\n` +
      `What was reported:\n${clip(target.content)}\n\nReport ${rid}. ` +
      `Act on it in the app: Friends → Reports (remove, warn, suspend, ban or dismiss). ` +
      (reason === 'selfharm' ? 'Someone may be at risk: look now.' : reason === 'minor' ? 'A child may be at risk: look now, and report to the police if a child is in danger.'
        : urgent ? 'Look now: it is hidden from everyone but its author until you decide.' : 'Apple expects a response within 24 hours.'));
  }
  if (fresh && MOD.modHolds(reason)) await holdNow(env, kind, target, reason, t0);
  if (fresh) await alertIfMany(env, kind, target, t0, alert);
  return json({ ok: true });
}

/* A workout is the reporter's to see when it reaches their feed: a friend's,
   or one they follow with an accepted follow (worker/social.js, dep.canSee). */
const seen = (env, a, b, dep) => dep.canSee ? dep.canSee(env, a, b) : dep.areFriends(env, a, b);
/* A minor's safety or sexual content: held from everyone but its author until
   the owner decides, once, with one notice to its author (what is held and on
   which rule; never by whom). The report's own letter is already urgent. */
async function holdNow(env, kind, target, reason, t0) {
  const h = await env.DB.prepare('INSERT OR IGNORE INTO mod_holds (kind, target_id, target_user_id, created_at) VALUES (?1, ?2, ?3, ?4)')
    .bind(kind, target.id, target.userId, t0).run();
  if (!h || !h.meta || h.meta.changes !== 1) return;
  await env.DB.prepare(
    `INSERT INTO mod_actions (id, user_id, action, reason, kind, target_id, content, created_at)
     VALUES (?1, ?2, 'hold', ?3, ?4, ?5, ?6, ?7)`
  ).bind(uid(), target.userId, reason, kind, target.id, ownWords(kind, target.content), t0).run();
}
/* Enough different people within the window: one urgent letter to the owner.
   Nothing is hidden by it — only the owner decides that. */
async function alertIfMany(env, kind, target, t0, alert) {
  if (!alert) return;
  const { results } = await env.DB.prepare(
    "SELECT reporter_id, created_at, reason FROM reports WHERE kind = ?1 AND target_id = ?2 AND status = 'open'"
  ).bind(kind, target.id).all();
  const list = (results || []).map(x => ({ by: x.reporter_id, at: x.created_at }));
  if (!MOD.modMany(list, t0)) return;
  const why = topReason(results);
  await alert(env, 'urgent:many:' + kind + ':' + target.id, `URGENT · Many reports: ${kind} by @${target.handle}`,
    `${list.length} people reported a ${kind} by @${target.handle} within ${MOD.MOD_HOLD_DAYS} days (most said: ${why}). ` +
    `It is still visible to everyone who did not report it: only you decide.\n\nWhat was reported:\n${clip(target.content)}\n\n` +
    `Act on it in the app: Friends → Reports.`);
}
/* What the person is shown of the thing a decision is about: their own
   comment or workout title. Never a message (its only possible reporter is
   the one it was sent to) nor the copy kept for a profile report (it holds
   what was said to the reporter): the notice must not point at anyone. */
function ownWords(kind, content) {
  return kind === 'comment' || kind === 'workout' ? clip(content) : '';
}
/* The reason most reporters gave (the first given on a tie). */
function topReason(rows) {
  const n = {}; let best = 'other';
  (rows || []).forEach(x => { n[x.reason] = (n[x.reason] || 0) + 1; if (n[x.reason] > (n[best] || 0)) best = x.reason; });
  return best;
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
    if (c.owner !== me.id && !(await seen(env, me.id, c.owner, dep))) return { error: 'report.gone', status: 404 };
    if (c.user_id === me.id) return { error: 'report.own' };
    return { id: c.id, userId: c.user_id, handle: c.handle, content: c.body };
  }
  if (kind === 'message') {
    /* Only a message sent to the reporter: the sender's own words are not
       theirs to report, and someone else's thread is not theirs to see. */
    const m = await env.DB.prepare(
      'SELECT m.id, m.from_id, m.to_id, m.body, u.handle FROM messages m JOIN users u ON u.id = m.from_id WHERE m.id = ?1 AND m.deleted_at IS NULL'
    ).bind(id).first();
    if (!m || m.to_id !== me.id) return { error: m && m.from_id === me.id ? 'report.own' : 'report.gone', status: m && m.from_id === me.id ? 400 : 404 };
    const prog = dep.programWords ? await dep.programWords(env, m.id) : '';         // a program sent in it: its words are the content too
    return { id: m.id, userId: m.from_id, handle: m.handle, content: m.body + (prog ? '\n' + prog : '') };
  }
  if (kind === 'workout') {
    const w = await env.DB.prepare(
      'SELECT w.id, w.user_id, w.date, w.title, u.handle FROM workouts w JOIN users u ON u.id = w.user_id WHERE w.id = ?1'
    ).bind(id).first();
    if (!w) return { error: 'report.gone', status: 404 };
    if (w.user_id === me.id) return { error: 'report.own' };
    if (!(await seen(env, me.id, w.user_id, dep))) return { error: 'report.gone', status: 404 };
    return { id: w.id, userId: w.user_id, handle: w.handle, content: `${w.date} · ${w.title || ''}` };
  }
  /* user: by nickname. Their name, and the last messages they sent the
     reporter — what a report from a conversation is usually about. */
  const h = handleOf(id);
  const u = await env.DB.prepare('SELECT id, handle, name FROM users WHERE handle = ?1').bind(h).first();
  if (!u) return { error: 'report.gone', status: 404 };
  if (u.id === me.id) return { error: 'report.own' };
  const { results } = await env.DB.prepare(
    'SELECT body FROM messages WHERE from_id = ?1 AND to_id = ?2 AND deleted_at IS NULL ORDER BY created_at DESC, rowid DESC LIMIT 5'
  ).bind(u.id, me.id).all();
  const said = (results || []).map(r => '> ' + r.body).reverse().join('\n');
  return { id: u.handle, userId: u.id, handle: u.handle, content: `Name: ${u.name || u.handle}` + (said ? `\nLast messages to the reporter:\n${said}` : '') };
}

/* ---------- the owner ---------- */
/* Urgent first (a minor's safety or sexual content, which is held, or reported
   by MOD_HOLD_REPORTERS people or more), then oldest first. */
async function openReports(env) {
  const { results } = await env.DB.prepare(
    `SELECT r.id, r.kind, r.target_id, r.reason, r.content, r.created_at, a.handle AS by_handle, t.handle AS about_handle,
            (SELECT COUNT(DISTINCT o.reporter_id) FROM reports o WHERE o.kind = r.kind AND o.target_id = r.target_id AND o.status = 'open') AS people,
            EXISTS (SELECT 1 FROM mod_holds h WHERE h.kind = r.kind AND h.target_id = r.target_id) AS held
       FROM reports r LEFT JOIN users a ON a.id = r.reporter_id LEFT JOIN users t ON t.id = r.target_user_id
      WHERE r.status = 'open' ORDER BY CASE WHEN r.reason = 'sexual' THEN 0 ELSE 1 END, r.created_at ASC LIMIT 100`
  ).all();
  const list = (results || []).map(r => ({
    id: r.id, kind: r.kind, reason: r.reason, content: r.content, at: r.created_at,
    by: r.by_handle || null, about: r.about_handle || null,
    people: r.people || 1, held: !!r.held,
    urgent: !!r.held || MOD.MOD_URGENT.indexOf(r.reason) >= 0 || (r.people || 1) >= MOD.MOD_HOLD_REPORTERS,
  }));
  /* Urgent first, then sexual content (Ivan, 15 Dec: «Контент 18+ має
     присікатись»), then the oldest; and the photos the 18+ check held for a
     person (worker/moderation.js). */
  const sex = r => r.reason === 'sexual' ? 0 : 1;
  list.sort((a, b) => (b.urgent - a.urgent) || (sex(a) - sex(b)) || (a.at - b.at));
  return json({ reports: list, photos: await heldPhotos(env) });
}

async function resolveReport(env, me, body) {
  const action = String(body.action || '');
  if (MOD.MOD_ACTIONS.indexOf(action) < 0) return fail('report.action');
  const r = await env.DB.prepare("SELECT id, kind, target_id, target_user_id, reason, content FROM reports WHERE id = ?1 AND status = 'open'")
    .bind(String(body.id || '').slice(0, 80)).first();
  if (!r) return fail('report.gone', 404);
  if (action === 'remove' && r.kind === 'user') return fail('report.action');
  const why = body.reason == null || body.reason === '' ? r.reason : String(body.reason);
  if (REPORT_REASONS.indexOf(why) < 0) return fail('report.reason');
  const t0 = Date.now();
  const stmts = [];
  /* The decision, stamped, with its rule: what the person is told (Art. 17). */
  if (action !== 'dismiss') stmts.push(env.DB.prepare(
    `INSERT INTO mod_actions (id, user_id, action, reason, kind, target_id, content, created_at, until)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`
  ).bind(uid(), r.target_user_id, action, why, r.kind, r.target_id, ownWords(r.kind, r.content), t0,
    action === 'suspend' ? t0 + MOD.MOD_SUSPEND_DAYS * DAY : null));
  if (action !== 'dismiss' && r.kind !== 'user') {
    /* Only what the reported person wrote is removed: each delete names the
       author the report was about, so a row that belongs to someone else by
       the time the owner acts is left alone. */
    const u = r.target_user_id;
    if (r.kind === 'comment') stmts.push(env.DB.prepare('DELETE FROM comments WHERE id = ?1 AND user_id = ?2').bind(r.target_id, u));
    if (r.kind === 'message') stmts.push(env.DB.prepare('DELETE FROM program_shares WHERE message_id = ?1 AND user_id = ?2').bind(r.target_id, u),
      env.DB.prepare('DELETE FROM messages WHERE id = ?1 AND from_id = ?2').bind(r.target_id, u));
    if (r.kind === 'workout') {
      const his = 'EXISTS (SELECT 1 FROM workouts WHERE id = ?1 AND user_id = ?2)';
      stmts.push(
        env.DB.prepare(`DELETE FROM likes WHERE workout_id = ?1 AND ${his}`).bind(r.target_id, u),
        env.DB.prepare(`DELETE FROM comments WHERE workout_id = ?1 AND ${his}`).bind(r.target_id, u),
        env.DB.prepare(`DELETE FROM workout_photos WHERE workout_id = ?1 AND ${his}`).bind(r.target_id, u),
        env.DB.prepare(`DELETE FROM feed_hides WHERE kind = 'workout' AND target_id = ?1 AND ${his}`).bind(r.target_id, u),
        env.DB.prepare('DELETE FROM workouts WHERE id = ?1 AND user_id = ?2').bind(r.target_id, u));
    }
  }
  /* Every open report about the same thing is closed with it, and a hold lifted. */
  stmts.push(env.DB.prepare(
    "UPDATE reports SET status = 'closed', resolved_at = ?1, action = ?2 WHERE kind = ?3 AND target_id = ?4 AND status = 'open'"
  ).bind(t0, action, r.kind, r.target_id));
  stmts.push(env.DB.prepare('DELETE FROM mod_holds WHERE kind = ?1 AND target_id = ?2').bind(r.kind, r.target_id));
  /* The "held while we look" notice is answered by this decision: not shown on top of it. */
  stmts.push(env.DB.prepare("UPDATE mod_actions SET seen_at = ?1 WHERE action = 'hold' AND kind = ?2 AND target_id = ?3 AND seen_at IS NULL")
    .bind(t0, r.kind, r.target_id));
  await env.DB.batch(stmts);
  return json({ ok: true });
}

/* ---------- the person a decision is about ---------- */
/* What was decided about me and not read yet, the restriction in force, and
   where to appeal. Built from mod_actions alone: no reporter in it. */
async function noticeRoute(env, me, method, body) {
  if (method === 'POST') {
    await env.DB.prepare('UPDATE mod_actions SET seen_at = ?1 WHERE id = ?2 AND user_id = ?3 AND seen_at IS NULL')
      .bind(Date.now(), String(body.id || '').slice(0, 80), me.id).run();
    return json({ ok: true });
  }
  const { results } = await env.DB.prepare(
    'SELECT id, action, reason, kind, content, created_at, until FROM mod_actions WHERE user_id = ?1 AND seen_at IS NULL ORDER BY created_at DESC LIMIT 10'
  ).bind(me.id).all();
  return json({
    notices: (results || []).map(x => ({ id: x.id, action: x.action, reason: x.reason, kind: x.kind, content: x.content || '', at: x.created_at, until: x.until || null })),
    restricted: await restriction(env, me.id),
    appeal: MOD_APPEAL,
  });
}
