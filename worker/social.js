/* OVERHUMAN — following, who sees a person's workouts, and finding athletes
   (Ivan, 15 Dec: «Ці ок» — the Hevy-like feed, Find athletes, the choice
   «Хто бачить твої тренування»).

   WHO SEES WHAT
     A person's workouts are seen by: themselves, their friends (a friendship
     is two people saying yes — worker/index.js), and the people who follow
     them with an ACCEPTED follow. Nobody else, whatever the person chose.
     The choice (social_prefs.vis) only decides how a follow starts:
       'all'      «Усі»: a follow is accepted at once;
       'approve'  «Лише ті, кого я схвалю»: a follow is a request, and only
                  the person turns it into an accepted one.
     A person who has not answered yet (no row) is treated as 'approve' and is
     never listed: Ivan's default is «Усі», but GDPR Art. 25 wants the choice
     shown, not made silently, so nothing is open until the person confirms it
     on the sheet the app shows the first time they open the Feed.
     Followers accepted while the account was open stay when it is closed
     (switching to «approve» changes how new follows start, as on Hevy).

   FINDING PEOPLE (GET discover) lists only people who answered 'all', are
   not blocked either way, are findable (not suspended, banned or held for
   review — worker/safety.js discoverableSql), and are not oneself or already
   a friend. Under-18s
   (Ivan, 15 Dec, «Це ок», as on Instagram; DSA Art. 28): an account not KNOWN
   to be an adult (an age on record of 18 or more — worker/age.js; no age on
   record counts as not known) is
     - seen as usual by friends, friends of friends and those it approved: it
       is in the friends-of-friends list when it answered 'all';
     - hidden from Active athletes until it opens itself (social_prefs.teen_open,
       the extra choice the app shows only under 18, decided with the same `at`);
     - never in the same-city list, whatever it chose.
   Three lists:
     know    friends of one's friends, most friends in common first;
     active  the most workouts in the last 7 days;
     near    the same city as the one asking (only when the asker sends their
             city, and only people who chose to show it: social_prefs.city_id
             is written only while the person's "Visible" switch on the
             Location screen is on). A city id, never coordinates.
   Rate-limited per person (social_hits, as the nickname lookup). A follow of
   someone not known to be an adult is always a request, whatever they chose.

   Routes (session required):
     GET  social/me                       → {vis, teen, at}
     POST social/me {vis, teen, at, city_id} → {vis, teen, at}; an older `at` than
                                            the one stored does not overwrite it
     POST follow {handle}                 → {status: 'accepted'|'pending'}
     DELETE follow {handle}               → {status: 'none'} (unfollow, or take a request back)
     POST follow/respond {handle, accept} → {status}
     GET  discover?city=<id>              → {know, active, near}
     POST chat/ask {handle}               → {chat}: ask to message someone I follow
     POST chat/respond {handle, allow, at} → {chat}: the person asked says yes or no
     DELETE chat {handle, at}             → {chat: 'no'}: take a yes back
   Errors are codes: social.vis, follow.handle, follow.self, follow.user,
   follow.none, social.many, chat.follow, chat.closed, chat.none.

   WHO MAY WRITE TO WHOM (Ivan, 15 Dec: «Всім писати треба лише після підписки»,
   then «має бути підписка, потім апрув, потім чат»). For everyone:
     1. A follows B (an accepted follow);
     2. B allows A (chat_perms, a decision with `at`: the newer one wins, and B
        can take it back — new messages stop, the old ones stay readable);
     3. then A and B can write to each other.
   On a closed account B approving the follow IS the yes (follow/respond).
   Friends (two people who said yes to each other) write as they always did:
   that is the yes both ways, and the chats that exist keep working.
   Under 18: a request reaches a non-adult only from someone it follows itself,
   and a message to it only while it still follows the sender (or they are
   friends). Not across a block, ever. */
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { blockBetween, notBlockedSql, discoverableSql, safetyTables } from './safety.js';
import { ageTables, ageYears, AGE } from './age.js';
import { notReviewSql } from './review.js';
import { socialAllowed, socialWithin, PENDING_OUT_MAX, inviteTables } from './invite.js';

export const FOLLOWS_PER_DAY = 200;           // per person: more than this is not following people
export const DISCOVER_PER_HOUR = 60;          // per person: Find athletes, the strip and the screen
export const DISCOVER_DAYS = 7;               // "active": workouts in the last 7 days
export const DISCOVER_MAX = 20;               // people per list
const DAY = 24 * 3600 * 1000;
const VIS = ['all', 'approve'];
const handleOf = s => String(s == null ? '' : s).trim().replace(/^@/, '').toLowerCase().slice(0, 60);

export async function socialTables(env) {
  return once(env, 'social', e => e.DB.batch([
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS follows (
      follower_id TEXT NOT NULL, followee_id TEXT NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL,
      PRIMARY KEY (follower_id, followee_id))`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_follows_followee ON follows(followee_id, status)'),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS social_prefs (
      user_id TEXT PRIMARY KEY, vis TEXT NOT NULL, vis_at INTEGER NOT NULL, city_id INTEGER,
      teen_open INTEGER NOT NULL DEFAULT 0)`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_social_prefs_city ON social_prefs(city_id)'),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS chat_perms (
      asker_id TEXT NOT NULL, owner_id TEXT NOT NULL, status TEXT NOT NULL, at INTEGER NOT NULL,
      PRIMARY KEY (asker_id, owner_id))`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_chat_perms_owner ON chat_perms(owner_id, status)'),
  ]));
}

/* An adult on record: the age table holds a year (or date) of 18 or more. */
export function adultRow(r, at) {
  if (!r || r.born == null || r.store === 'under' || r.store === 'minor') return false;
  const a = ageYears(r.born, r.bday, at);
  return a != null && a >= AGE.adult;
}
async function isAdult(env, userId) {
  await ageTables(env);
  return adultRow(await env.DB.prepare('SELECT born, bday, store FROM account_age WHERE user_id = ?1').bind(userId).first(), Date.now());
}
async function visOf(env, userId) {
  const r = await env.DB.prepare('SELECT vis FROM social_prefs WHERE user_id = ?1').bind(userId).first();
  return r ? r.vis : null;
}

/* May `viewerId` see the workouts of `ownerId`? One rule for the feed, likes,
   reading comments and reports: oneself, a friend, or an accepted follower — and never
   across a block. `areFriends` comes from index.js. */
export async function canSeeWorkouts(env, viewerId, ownerId, areFriends) {
  if (viewerId === ownerId) return true;
  if (await blockBetween(env, viewerId, ownerId)) return false;
  if (await areFriends(env, viewerId, ownerId)) return true;
  await socialTables(env);
  const f = await env.DB.prepare(
    "SELECT 1 FROM follows WHERE follower_id = ?1 AND followee_id = ?2 AND status = 'accepted'"
  ).bind(viewerId, ownerId).first();
  return !!f;
}

/* May `userId` write a comment under a workout of `ownerId`? One rule for every
   path that writes one: oneself or a friend, never across a block (Ivan, 28 Dec:
   «в коментарі звичайним людям можуть писати лише друзі»). An accepted follower
   reads and likes, but does not write. The rule is for ordinary people: whatever
   is decided for the workouts of a professional goes here, before the last line. */
export async function canComment(env, userId, ownerId) {
  if (userId === ownerId) return true;
  if (await blockBetween(env, userId, ownerId)) return false;
  return friendsQ(env, userId, ownerId);
}

/* ---------- messages: follow, then a yes, then the chat ---------- */
export const CHAT_ASKS_PER_DAY = 50;          // per person: asking more people than this a day is not a conversation
async function friendsQ(env, a, b) {
  return !!(await env.DB.prepare("SELECT 1 FROM friends WHERE user_id = ?1 AND friend_id = ?2 AND status = 'accepted'").bind(a, b).first());
}
async function followsQ(env, a, b) {
  return !!(await env.DB.prepare("SELECT 1 FROM follows WHERE follower_id = ?1 AND followee_id = ?2 AND status = 'accepted'").bind(a, b).first());
}
/* May `a` send a new message to `b`? One rule for every path that writes one. */
export async function canMessage(env, a, b) {
  if (a === b) return false;
  await socialTables(env); await safetyTables(env);
  if (await blockBetween(env, a, b)) return false;
  if (await friendsQ(env, a, b)) return true;
  /* an under-18 talks only with people it still follows, either way round */
  if (!(await isAdult(env, b)) && !(await followsQ(env, b, a))) return false;
  if (!(await isAdult(env, a)) && !(await followsQ(env, a, b))) return false;
  /* and the one who asked still follows the one who said yes */
  const p = await env.DB.prepare("SELECT asker_id, owner_id FROM chat_perms WHERE status = 'ok' AND ((asker_id = ?1 AND owner_id = ?2) OR (asker_id = ?2 AND owner_id = ?1))").bind(a, b).all();
  for (const r of p.results || []) if (await followsQ(env, r.asker_id, r.owner_id)) return true;
  return false;
}
/* For a button: 'friend' | 'ok' | 'pending' (asked; a no looks the same to the
   one who asked) | 'ask' (I follow them, not asked yet) | 'follow' (follow first)
   | 'closed' (they hear only from people they follow — said without saying why,
   so a stranger never learns that someone is under 18). */
export async function chatStateOf(env, me, otherId) {
  await socialTables(env);
  if (await friendsQ(env, me.id, otherId)) return 'friend';
  if (await canMessage(env, me.id, otherId)) return 'ok';
  const mine = await env.DB.prepare('SELECT status FROM chat_perms WHERE asker_id = ?1 AND owner_id = ?2').bind(me.id, otherId).first();
  if (!(await followsQ(env, me.id, otherId))) return 'follow';
  if (!(await isAdult(env, otherId)) && !(await followsQ(env, otherId, me.id))) return 'closed';
  if (mine) return 'pending';
  return 'ask';
}
/* People asking to write to me, for the Friends tab. */
export async function chatRequests(env, me) {
  await socialTables(env); await safetyTables(env);
  const { results } = await env.DB.prepare(
    `SELECT u.handle, u.name, c.at FROM chat_perms c JOIN users u ON u.id = c.asker_id
      WHERE c.owner_id = ?1 AND c.status = 'pending' AND ${notBlockedSql('c.asker_id', '?1')}
      ORDER BY c.at DESC LIMIT 200`
  ).bind(me.id).all();
  return (results || []).map(r => ({ handle: r.handle, name: r.name || r.handle, at: r.at }));
}
/* The yes or no of `owner` about `asker`, the newer decision winning. */
async function permSet(env, askerId, ownerId, status, at) {
  await env.DB.prepare(`INSERT INTO chat_perms (asker_id, owner_id, status, at) VALUES (?1, ?2, ?3, ?4)
    ON CONFLICT(asker_id, owner_id) DO UPDATE SET
      status = CASE WHEN ?4 >= chat_perms.at THEN ?3 ELSE chat_perms.status END,
      at = MAX(?4, chat_perms.at)`).bind(askerId, ownerId, status, at).run();
  const r = await env.DB.prepare('SELECT status FROM chat_perms WHERE asker_id = ?1 AND owner_id = ?2').bind(askerId, ownerId).first();
  return r.status;
}

/* Incoming follow requests, for the Friends tab. */
export async function followRequests(env, me) {
  await socialTables(env); await safetyTables(env);
  const { results } = await env.DB.prepare(
    `SELECT u.handle, u.name, f.created_at FROM follows f JOIN users u ON u.id = f.follower_id
      WHERE f.followee_id = ?1 AND f.status = 'pending' AND ${notBlockedSql('f.follower_id', '?1')}
      ORDER BY f.created_at DESC LIMIT 200`
  ).bind(me.id).all();
  return (results || []).map(r => ({ handle: r.handle, name: r.name || r.handle, at: r.created_at }));
}

/* A person's relation to me, for a button: 'accepted' | 'pending' | 'none'. */
async function followState(env, me, otherId) {
  const f = await env.DB.prepare('SELECT status FROM follows WHERE follower_id = ?1 AND followee_id = ?2').bind(me.id, otherId).first();
  return f ? f.status : 'none';
}
export async function followStateOf(env, me, otherId) { await socialTables(env); return followState(env, me, otherId); }

/* The candidates of one list, then the checks every list shares.
   `who`: 'any' (friends of friends), 'teen' (an under-18 only when it opened
   itself: rows carry teen_open), 'adult' (the same city). */
async function listed(env, me, rows, at, who) {
  if (!rows.length) return [];
  /* At most 60 ids: well under D1's 100 bound parameters. */
  const ids = rows.map(r => r.id), adults = {}, follow = {};
  const qs = from => ids.map((_, i) => '?' + (i + from)).join(',');
  (await env.DB.prepare(`SELECT user_id, born, bday, store FROM account_age WHERE user_id IN (${qs(1)})`)
    .bind(...ids).all()).results.forEach(r => { if (adultRow(r, at)) adults[r.user_id] = 1; });
  (await env.DB.prepare(`SELECT followee_id, status FROM follows WHERE follower_id = ?1 AND followee_id IN (${qs(2)})`)
    .bind(me.id, ...ids).all()).results.forEach(r => { follow[r.followee_id] = r.status; });
  const may = r => adults[r.id] || who === 'any' || (who === 'teen' && r.teen_open === 1);
  return rows.filter(may).slice(0, DISCOVER_MAX)
    .map(r => ({ handle: r.handle, name: r.name || r.handle, why: r.why, rel: follow[r.id] || 'none' }));
}

/* The people who could be listed at all: answered 'all', not me, not a friend,
   not blocked either way. `extra` narrows it; ?1 is me. */
const OPEN = `sp.vis = 'all' AND u.id <> ?1
  AND NOT EXISTS (SELECT 1 FROM friends fr WHERE fr.user_id = ?1 AND fr.friend_id = u.id AND fr.status = 'accepted')
  AND ${notReviewSql('u.id')} AND ${notBlockedSql('u.id', '?1')} AND ${discoverableSql('u.id')}`;

async function discover(env, me, url, dep) {
  const at = Date.now();
  /* friends of friends, with how many friends in common and one of their names */
  const know = (await env.DB.prepare(
    `SELECT u.id, u.handle, u.name, COUNT(*) AS n, MIN(m.name) AS via_name, MIN(m.handle) AS via_handle
       FROM friends a JOIN friends b ON b.user_id = a.friend_id AND b.status = 'accepted'
       JOIN users u ON u.id = b.friend_id JOIN users m ON m.id = a.friend_id
       JOIN social_prefs sp ON sp.user_id = u.id
      WHERE a.user_id = ?1 AND a.status = 'accepted' AND ${OPEN}
      GROUP BY u.id ORDER BY n DESC, u.handle LIMIT 60`
  ).bind(me.id).all()).results.map(r => Object.assign(r, {
    why: r.n > 1 ? { k: 'mutual', n: r.n } : { k: 'via', name: r.via_name || r.via_handle } }));
  /* the most workouts in the last week */
  const since = new Date(at - (DISCOVER_DAYS - 1) * DAY).toISOString().slice(0, 10);
  const active = (await env.DB.prepare(
    `SELECT u.id, u.handle, u.name, sp.teen_open, COUNT(*) AS n FROM workouts w JOIN users u ON u.id = w.user_id
       JOIN social_prefs sp ON sp.user_id = u.id
      WHERE w.date >= ?2 AND ${OPEN}
      GROUP BY u.id ORDER BY n DESC, u.handle LIMIT 60`
  ).bind(me.id, since).all()).results.map(r => Object.assign(r, { why: { k: 'active', n: r.n } }));
  /* the same city, when the asker says which */
  const city = +(url.searchParams.get('city') || 0);
  const near = Number.isInteger(city) && city > 0 ? (await env.DB.prepare(
    `SELECT u.id, u.handle, u.name FROM social_prefs sp JOIN users u ON u.id = sp.user_id
      WHERE sp.city_id = ?2 AND ${OPEN} ORDER BY u.last_seen DESC LIMIT 60`
  ).bind(me.id, city).all()).results.map(r => Object.assign(r, { why: { k: 'city' } })) : [];
  const out = {
    know: await listed(env, me, know, at, 'any'),
    active: await listed(env, me, active, at, 'teen'),
    near: await listed(env, me, near, at, 'adult'),
  };
  /* the photo and the description a person is found by (worker/profile.js) */
  const id = {}; know.concat(active, near).forEach(r => { id[r.handle] = r.id; });
  const all = out.know.concat(out.active, out.near), faces = dep && dep.faces ? await dep.faces(env, all.map(p => id[p.handle])) : {};
  all.forEach(p => { const f = faces[id[p.handle]]; if (f) { p.ava = f.ava; p.bio = f.bio; } });
  return json(out);
}

/* The route, or null when the path is not this module's.
   dep.faces(env, ids) (worker/profile.js), for Find athletes */
export async function socialRoute(env, me, p, method, body, url, dep) {
  if (p !== 'social/me' && p !== 'follow' && p !== 'follow/respond' && p !== 'discover'
    && p !== 'chat/ask' && p !== 'chat/respond' && p !== 'chat') return null;
  await socialTables(env); await safetyTables(env); await ageTables(env); await inviteTables(env);
  body = body || {};

  if (p === 'social/me' && method === 'GET') {
    const r = await env.DB.prepare('SELECT vis, vis_at, teen_open FROM social_prefs WHERE user_id = ?1').bind(me.id).first();
    return json(r ? { vis: r.vis, teen: r.teen_open === 1, at: r.vis_at } : { vis: null, teen: false, at: 0 });
  }
  if (p === 'social/me') {
    const vis = String(body.vis || ''), at = Number(body.at);
    if (VIS.indexOf(vis) < 0 || !(at > 0)) return fail('social.vis');
    if (body.teen != null && typeof body.teen !== 'boolean') return fail('social.vis');
    const city = Number.isInteger(body.city_id) && body.city_id > 0 ? body.city_id : null;
    const teen = body.teen === true ? 1 : 0;
    /* The newer decision wins, both answers together; the city follows every call (null: not shown). */
    await env.DB.prepare(`INSERT INTO social_prefs (user_id, vis, vis_at, city_id, teen_open) VALUES (?1, ?2, ?3, ?4, ?5)
      ON CONFLICT(user_id) DO UPDATE SET
        vis = CASE WHEN ?3 >= social_prefs.vis_at THEN ?2 ELSE social_prefs.vis END,
        teen_open = CASE WHEN ?3 >= social_prefs.vis_at THEN ?5 ELSE social_prefs.teen_open END,
        vis_at = MAX(?3, social_prefs.vis_at), city_id = ?4`).bind(me.id, vis, at, city, teen).run();
    const r = await env.DB.prepare('SELECT vis, vis_at, teen_open FROM social_prefs WHERE user_id = ?1').bind(me.id).first();
    return json({ vis: r.vis, teen: r.teen_open === 1, at: r.vis_at });
  }
  if (p === 'discover') {
    if (!(await socialAllowed(env, me, 'discover', DISCOVER_PER_HOUR, 3600 * 1000))) return fail('social.many', 429);
    return discover(env, me, url, dep);
  }

  const h = handleOf(body.handle);
  if (!/^[a-z0-9_.-]{2,60}$/.test(h)) return fail('follow.handle');
  if (h === String(me.handle || '').toLowerCase()) return fail('follow.self');
  const other = await env.DB.prepare('SELECT id FROM users WHERE handle = ?1').bind(h).first();
  /* A blocked person is told what a stranger would be: nobody by that name. */
  if (!other || (await blockBetween(env, me.id, other.id))) return fail('follow.user', 404);

  if (p === 'follow' && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM follows WHERE follower_id = ?1 AND followee_id = ?2').bind(me.id, other.id).run();
    return json({ status: 'none' });
  }
  if (p === 'follow') {
    const had = await followState(env, me, other.id);
    if (had !== 'none') return json({ status: had });
    if (!(await socialAllowed(env, me, 'follow', FOLLOWS_PER_DAY, DAY))) return fail('social.many', 429);
    const open = (await visOf(env, other.id)) === 'all' && (await isAdult(env, other.id));
    const status = open ? 'accepted' : 'pending';
    /* A request to a closed account waits for its owner, like a friend
       request: it counts in the same daily budget, and at most
       PENDING_OUT_MAX of one's own wait for an answer at once. */
    if (status === 'pending') {
      if (!(await socialWithin(env, me, 'request'))) return fail('social.many', 429);
      const w = await env.DB.prepare("SELECT COUNT(*) AS n FROM follows WHERE follower_id = ?1 AND status = 'pending'").bind(me.id).first();
      if (w && w.n >= PENDING_OUT_MAX) return fail('social.many', 429);
    }
    await env.DB.prepare('INSERT OR IGNORE INTO follows (follower_id, followee_id, status, created_at) VALUES (?1, ?2, ?3, ?4)')
      .bind(me.id, other.id, status, Date.now()).run();
    return json({ status });
  }
  if (p === 'follow/respond') {
    /* Only the person followed answers, and only a request. */
    const f = await env.DB.prepare("SELECT status FROM follows WHERE follower_id = ?1 AND followee_id = ?2").bind(other.id, me.id).first();
    if (!f || f.status !== 'pending') return fail('follow.none', 404);
    if (body.accept === true) {
      await env.DB.prepare("UPDATE follows SET status = 'accepted' WHERE follower_id = ?1 AND followee_id = ?2 AND status = 'pending'")
        .bind(other.id, me.id).run();
      /* approving a follow on a closed account is also the yes to messages */
      await permSet(env, other.id, me.id, 'ok', Date.now());
      return json({ status: 'accepted' });
    }
    await env.DB.prepare('DELETE FROM follows WHERE follower_id = ?1 AND followee_id = ?2').bind(other.id, me.id).run();
    return json({ status: 'none' });
  }
  if (p === 'chat/ask') {
    const st = await chatStateOf(env, me, other.id);
    if (st === 'friend' || st === 'ok' || st === 'pending') return json({ chat: st });
    if (st === 'follow') return fail('chat.follow', 403);
    if (st === 'closed') return fail('chat.closed', 403);
    if (!(await socialAllowed(env, me, 'chatask', CHAT_ASKS_PER_DAY, DAY))) return fail('social.many', 429);
    /* at most PENDING_OUT_MAX of one's own asks wait for an answer at once */
    const w = await env.DB.prepare("SELECT COUNT(*) AS n FROM chat_perms WHERE asker_id = ?1 AND status = 'pending'").bind(me.id).first();
    if (w && w.n >= PENDING_OUT_MAX) return fail('social.many', 429);
    await env.DB.prepare("INSERT OR IGNORE INTO chat_perms (asker_id, owner_id, status, at) VALUES (?1, ?2, 'pending', ?3)")
      .bind(me.id, other.id, Date.now()).run();
    return json({ chat: 'pending' });
  }
  const at = Number(body.at) > 0 ? Number(body.at) : Date.now();
  if (p === 'chat/respond') {
    const r = await env.DB.prepare('SELECT status FROM chat_perms WHERE asker_id = ?1 AND owner_id = ?2').bind(other.id, me.id).first();
    if (!r) return fail('chat.none', 404);
    return json({ chat: await permSet(env, other.id, me.id, body.allow === true ? 'ok' : 'no', at) });
  }
  if (p === 'chat' && method === 'DELETE') {
    const r = await env.DB.prepare('SELECT status FROM chat_perms WHERE asker_id = ?1 AND owner_id = ?2').bind(other.id, me.id).first();
    if (!r) return fail('chat.none', 404);
    return json({ chat: await permSet(env, other.id, me.id, 'no', at) });
  }
  return null;
}
