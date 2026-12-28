/* OVERHUMAN — a family: up to five people who keep one shopping list together (Ivan, 28 Dec: «створити сім'ю в
   нашому Overhuman і бачити там, умовно, свою дружину, що вона хоче купити»; the pictures of steps 1–3 approved the
   same day; a family is five people, not six).

   What the server holds, and nothing else:
     - who is in which family, and who runs it (the one who made it, until they hand it on);
     - invitations: to a friend by nickname, or one link for one person, seven days;
     - the list itself: each line's food or words, how much, who put it on, who has it in the bag;
     - what changed on the list, 30 days, so anything taken off can be put back.
   Never a food diary, a weight, a workout or anything of health: a family sees the list and the names on it.

   Two phones at once, and a phone in a shop with no connection: every change comes as an operation with the moment
   the person made it (`at`, clamped to the last week and to now). The later decision about a line wins; ticking a line
   that is already in the bag keeps the first name and adds the second (`also`), so two people who bought the same
   thing see it.

   Routes (session required):
     GET  /api/family                     → {fam:null|{id,mine,members:[{handle,name,ava,runs,me}],sent:[…]},incoming:[…],max}
     POST /api/family/create              → the family, with me running it
     POST /api/family/invite {handle}     → a friend asked; family.full, family.friend, family.runs
     POST /api/family/link                → {token}: one person, seven days
     POST /api/family/join {token}        → {invite}: the link's invitation, now addressed to me
     POST /api/family/respond {id,accept} → in, or not; family.have when I am in another one
     POST /api/family/cancel {id}         → an invitation taken back
     POST /api/family/remove {handle}     → someone out (only the one who runs it)
     POST /api/family/leave {to}          → me out; the one who runs it names who runs it next
     GET  /api/family/list                → {items:[…],log:[…],at}
     POST /api/family/list {ops:[…]}      → the same, after the operations
   Errors are codes, as everywhere: family.none (404), family.runs (403), family.full, family.friend, family.have (409),
   family.gone (410), family.bad (400). */
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { uid, sha256Hex } from './lib/crypto.js';
import { notBlockedSql, safetyTables } from './safety.js';
import { profPrefs, profOpen } from './profile.js';

export const FAMILY_MAX = 5;                     // people in a family, invitations still open included (Ivan, 28 Dec: «сім'я з 5 людей, не 6»)
export const FAMILY_LINK_DAYS = 7;               // how long a link waits for its one person
export const FAMILY_LOG_DAYS = 30;               // what changed, and what can be put back
export const FAMILY_ITEMS_MAX = 300;             // lines on one list, those taken off in the last 30 days included
export const FAMILY_OPS_MAX = 100;               // operations in one POST (a phone back from a shop)
const DAY = 864e5;
const OPS = ['put', 'got', 'off', 'back', 'new'];

export async function familyTables(env) {
  return once(env, 'family', e => e.DB.batch([
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS families (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, created_at INTEGER NOT NULL)`),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS family_members (user_id TEXT PRIMARY KEY, family_id TEXT NOT NULL, joined_at INTEGER NOT NULL)`),
    e.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_family_members_f ON family_members(family_id)`),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS family_invites (id TEXT PRIMARY KEY, family_id TEXT NOT NULL, from_id TEXT NOT NULL,
      to_id TEXT, token_hash TEXT, state TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, answered_at INTEGER)`),
    e.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_family_invites_to ON family_invites(to_id, state)`),
    e.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_family_invites_f ON family_invites(family_id, state)`),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS family_items (family_id TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, gm TEXT NOT NULL DEFAULT '{}',
      n INTEGER NOT NULL DEFAULT 0, on_ INTEGER NOT NULL, got INTEGER NOT NULL DEFAULT 0, by_id TEXT NOT NULL, got_by TEXT, also TEXT,
      got_at INTEGER, at INTEGER NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (family_id, id))`),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS family_log (family_id TEXT NOT NULL, at INTEGER NOT NULL, user_id TEXT NOT NULL, kind TEXT NOT NULL,
      item_id TEXT, name TEXT, g REAL)`),
    e.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_family_log_f ON family_log(family_id, at)`),
  ]));
}

const famOf = (env, userId) => env.DB.prepare(
  'SELECT f.id, f.owner_id FROM family_members m JOIN families f ON f.id = m.family_id WHERE m.user_id = ?1').bind(userId).first();

async function people(env, me, ids) {
  if (!ids.length) return {};
  const { results } = await env.DB.prepare(
    `SELECT u.id, u.handle, u.name, a.v AS ava FROM users u LEFT JOIN avatars a ON a.user_id = u.id WHERE u.id IN (SELECT value FROM json_each(?1))`
  ).bind(JSON.stringify(ids)).all();
  const pref = await profPrefs(env, ids), by = {};
  for (const u of results || []) by[u.id] = { handle: u.handle, name: u.name || u.handle,
    ava: u.ava != null && (u.id === me.id || profOpen(pref[u.id], 'photo')) ? u.ava : null, me: u.id === me.id };
  return by;
}

async function view(env, me) {
  const now = Date.now(), f = await famOf(env, me.id);
  const { results: inc } = await env.DB.prepare(
    `SELECT i.id, i.from_id, i.family_id, (SELECT COUNT(*) FROM family_members m WHERE m.family_id = i.family_id) AS n FROM family_invites i
     WHERE i.to_id = ?1 AND i.state = 'open' AND i.expires_at > ?2 AND ${notBlockedSql('i.from_id', '?1')} ORDER BY i.created_at DESC`
  ).bind(me.id, now).all();
  const incoming = (inc || []).filter(i => !f || i.family_id !== f.id);
  let fam = null, mem = [], sent = [];
  if (f) {
    ({ results: mem } = await env.DB.prepare('SELECT user_id, joined_at FROM family_members WHERE family_id = ?1 ORDER BY joined_at').bind(f.id).all());
    ({ results: sent } = await env.DB.prepare(
      `SELECT id, to_id, token_hash FROM family_invites WHERE family_id = ?1 AND state = 'open' AND expires_at > ?2 ORDER BY created_at`).bind(f.id, now).all());
  }
  const ids = [...new Set([...(mem || []).map(m => m.user_id), ...(sent || []).map(s => s.to_id).filter(Boolean), ...incoming.map(i => i.from_id)])];
  const by = await people(env, me, ids);
  if (f) fam = {
    id: f.id, mine: f.owner_id === me.id,
    members: (mem || []).filter(m => by[m.user_id]).map(m => Object.assign({}, by[m.user_id], { runs: m.user_id === f.owner_id })),
    sent: (sent || []).map(s => s.to_id && by[s.to_id] ? Object.assign({ id: s.id }, by[s.to_id]) : { id: s.id, link: 1 }),
  };
  return { fam, incoming: incoming.filter(i => by[i.from_id]).map(i => ({ id: i.id, from: by[i.from_id], n: i.n })), max: FAMILY_MAX };
}

async function seats(env, famId, now) {
  const r = await env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM family_members WHERE family_id = ?1) + (SELECT COUNT(*) FROM family_invites WHERE family_id = ?1 AND state = 'open' AND expires_at > ?2) AS n`
  ).bind(famId, now).first();
  return r ? r.n : 0;
}

const logStmt = (env, famId, at, userId, kind, itemId, name, g) => env.DB.prepare(
  'INSERT INTO family_log (family_id, at, user_id, kind, item_id, name, g) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)'
).bind(famId, at, userId, kind, itemId || null, name ? String(name).slice(0, 80) : null, g == null ? null : g);

/* A line's food or words, as the phone sends them (domain/recipe-rules.js shopRecOf): a food of the catalogue by id
   (b), one of the person's own (f, its core, small), or words (t). Anything else is refused. */
function cleanData(d) {
  if (!d || typeof d !== 'object') return null;
  const out = {};
  if (typeof d.b === 'string' && /^[a-z0-9_\-]{1,60}$/.test(d.b)) out.b = d.b;
  else if (d.f && typeof d.f === 'object') { const s = JSON.stringify(d.f); if (s.length > 1500) return null; out.f = d.f; }
  else if (typeof d.t === 'string' && d.t.trim()) out.t = d.t.trim().replace(/\s+/g, ' ').slice(0, 60);
  else return null;
  if (typeof d.name === 'string') out.name = d.name.slice(0, 80);
  if (Array.isArray(d.rc)) out.rc = d.rc.filter(x => typeof x === 'string').slice(0, 6).map(x => x.slice(0, 60));
  return out;
}
const nameOf = d => d && (d.name || d.t || d.b) || '';
const gSum = gm => Object.values(gm || {}).reduce((s, g) => s + (+g > 0 ? +g : 0), 0);

async function listOf(env, me, famId) {
  const since = Date.now() - FAMILY_LOG_DAYS * DAY;
  const { results: it } = await env.DB.prepare(
    'SELECT * FROM family_items WHERE family_id = ?1 AND (on_ = 1 OR at > ?2) ORDER BY created_at').bind(famId, since).all();
  const { results: lg } = await env.DB.prepare(
    'SELECT at, user_id, kind, item_id, name, g FROM family_log WHERE family_id = ?1 AND at > ?2 ORDER BY at DESC LIMIT 200').bind(famId, since).all();
  const ids = [...new Set([...(it || []).flatMap(r => [r.by_id, r.got_by, r.also]), ...(lg || []).map(l => l.user_id)].filter(Boolean))];
  const by = await people(env, me, ids), who = id => id && by[id] ? by[id].handle : null;
  return {
    items: (it || []).map(r => {
      let d = {}, gm = {}; try { d = JSON.parse(r.data); } catch (e) {} try { gm = JSON.parse(r.gm); } catch (e) {}
      const g = gSum(gm), mine = +gm[me.id] || 0;
      return Object.assign({ id: r.id, g, mine, n: r.n, on: r.on_, got: r.got, by: who(r.by_id), gotBy: who(r.got_by), also: who(r.also), gotAt: r.got_at, at: r.at }, d);
    }),
    log: (lg || []).map(l => ({ at: l.at, who: who(l.user_id), kind: l.kind, id: l.item_id, name: l.name, g: l.g })),
    people: Object.values(by).map(p => ({ handle: p.handle, name: p.name, ava: p.ava, me: p.me })),
    at: Date.now(),
  };
}

async function applyOps(env, me, famId, ops) {
  const now = Date.now(), floor = now - 7 * DAY;
  const { results } = await env.DB.prepare('SELECT * FROM family_items WHERE family_id = ?1').bind(famId).all();
  const rows = {}; for (const r of results || []) rows[r.id] = r;
  let count = (results || []).filter(r => r.on_ || r.at > now - FAMILY_LOG_DAYS * DAY).length;
  const stmts = [];
  for (const o of ops) {
    if (!o || OPS.indexOf(o.op) < 0) continue;
    const at = Math.min(now, Math.max(floor, +o.at || now));
    if (o.op === 'new') {                                     // a new list: whatever is in the bag goes off it, kept 30 days
      for (const r of Object.values(rows)) if (r.on_ && r.got && r.at <= at) {
        r.on_ = 0; r.at = at;
        stmts.push(env.DB.prepare('UPDATE family_items SET on_ = 0, at = ?3 WHERE family_id = ?1 AND id = ?2').bind(famId, r.id, at));
      }
      stmts.push(logStmt(env, famId, at, me.id, 'new', null, null, null));
      continue;
    }
    const id = typeof o.id === 'string' && o.id.length <= 120 && /^[^\u0000-\u001f]+$/.test(o.id) ? o.id : null; if (!id) continue;   // the phone's own key of the line (food id, own:…, txt:words)
    const r = rows[id];
    if (o.op === 'put') {
      const d = cleanData(o.data); if (!d) continue;
      const g = +o.g > 0 ? Math.min(1e5, Math.round(+o.g)) : 0, n = +o.n > 0 ? Math.min(999, Math.round(+o.n)) : 0;
      if (!r) {
        if (count >= FAMILY_ITEMS_MAX) continue;
        const gm = g ? { [me.id]: g } : {};
        rows[id] = { id, on_: 1, got: 0, at, gm: JSON.stringify(gm), n, by_id: me.id, data: JSON.stringify(d) }; count++;
        stmts.push(env.DB.prepare(`INSERT INTO family_items (family_id, id, data, gm, n, on_, got, by_id, at, created_at) VALUES (?1, ?2, ?3, ?4, ?5, 1, 0, ?6, ?7, ?8)`)
          .bind(famId, id, JSON.stringify(d), JSON.stringify(gm), n, me.id, at, now));
        stmts.push(logStmt(env, famId, at, me.id, 'add', id, nameOf(d), g || null));
        continue;
      }
      let gm = {}; try { gm = JSON.parse(r.gm); } catch (e) {}
      const was = +gm[me.id] || 0; if (g) gm[me.id] = g; else delete gm[me.id];
      const back = !r.on_ && at >= r.at, kind = back ? 'add' : was !== g || (n && n !== r.n) ? 'qty' : null;
      if (!back && !kind) continue;
      if (back) { r.on_ = 1; r.got = 0; r.by_id = me.id; }
      r.gm = JSON.stringify(gm); if (n) r.n = n; r.at = Math.max(r.at, at);
      stmts.push(env.DB.prepare(`UPDATE family_items SET gm = ?3, n = ?4, on_ = ?5, got = ?6, by_id = ?7, data = ?8, at = ?9${back ? ', got_by = NULL, also = NULL, got_at = NULL' : ''} WHERE family_id = ?1 AND id = ?2`)
        .bind(famId, id, r.gm, r.n, r.on_, r.got, r.by_id, JSON.stringify(d), r.at));
      stmts.push(logStmt(env, famId, at, me.id, kind, id, nameOf(d), g || null));
      continue;
    }
    if (!r) continue;
    let d = {}; try { d = JSON.parse(r.data); } catch (e) {}
    if (o.op === 'got') {
      const on = o.on ? 1 : 0;
      if (on && r.got) {                                      // in the bag already: the first name stays, a second one is kept
        if (r.got_by !== me.id && !r.also) { r.also = me.id;
          stmts.push(env.DB.prepare('UPDATE family_items SET also = ?3 WHERE family_id = ?1 AND id = ?2').bind(famId, id, me.id));
          stmts.push(logStmt(env, famId, at, me.id, 'got', id, nameOf(d), null)); }
        continue;
      }
      if (!on && !r.got) continue;
      if (at < (r.got_at || 0)) continue;                     // a later decision about the line stands
      r.got = on; r.got_at = at; r.got_by = on ? me.id : null; r.also = null; r.at = Math.max(r.at, at);
      stmts.push(env.DB.prepare('UPDATE family_items SET got = ?3, got_by = ?4, also = NULL, got_at = ?5, at = ?6 WHERE family_id = ?1 AND id = ?2')
        .bind(famId, id, on, r.got_by, at, r.at));
      stmts.push(logStmt(env, famId, at, me.id, on ? 'got' : 'ungot', id, nameOf(d), null));
    } else if (o.op === 'off' || o.op === 'back') {
      const on = o.op === 'back' ? 1 : 0;
      if (r.on_ === on || at < r.at) continue;
      r.on_ = on; r.at = at; if (on) { r.got = 0; r.got_by = null; r.also = null; }
      stmts.push(env.DB.prepare(`UPDATE family_items SET on_ = ?3, at = ?4${on ? ', got = 0, got_by = NULL, also = NULL, got_at = NULL' : ''} WHERE family_id = ?1 AND id = ?2`)
        .bind(famId, id, on, at));
      stmts.push(logStmt(env, famId, at, me.id, on ? 'back' : 'off', id, nameOf(d), null));
    }
  }
  if (stmts.length) await env.DB.batch(stmts);
}

/* Everything of a family, when the last person leaves it or an account goes. */
const dropFamily = (env, famId) => [
  env.DB.prepare('DELETE FROM family_items WHERE family_id = ?1').bind(famId),
  env.DB.prepare('DELETE FROM family_log WHERE family_id = ?1').bind(famId),
  env.DB.prepare('DELETE FROM family_invites WHERE family_id = ?1').bind(famId),
  env.DB.prepare('DELETE FROM family_members WHERE family_id = ?1').bind(famId),
  env.DB.prepare('DELETE FROM families WHERE id = ?1').bind(famId),
];

/* Someone out of a family (left, removed, account erased): the family goes on with the others; with nobody left it
   is gone whole. The one who ran it hands it to the person named, or to whoever joined first. */
async function outOf(env, userId, f, to) {
  const { results } = await env.DB.prepare('SELECT user_id FROM family_members WHERE family_id = ?1 ORDER BY joined_at').bind(f.id).all();
  const rest = (results || []).map(r => r.user_id).filter(id => id !== userId);
  if (!rest.length) { await env.DB.batch(dropFamily(env, f.id)); return; }
  const stmts = [env.DB.prepare('DELETE FROM family_members WHERE user_id = ?1').bind(userId),
    env.DB.prepare(`UPDATE family_invites SET state = 'cancelled', answered_at = ?2 WHERE from_id = ?1 AND state = 'open'`).bind(userId, Date.now())];
  if (f.owner_id === userId) stmts.push(env.DB.prepare('UPDATE families SET owner_id = ?2 WHERE id = ?1').bind(f.id, rest.indexOf(to) >= 0 ? to : rest[0]));
  await env.DB.batch(stmts);
}

/* Erasing an account is worker/account.js's ERASE: out of its family the same way, the next person running it, its
   name off every line and every change. */
export async function familyRoute(env, me, p, method, body, url, dep) {
  if (p !== 'family' && p.indexOf('family/') !== 0) return null;
  await safetyTables(env); await familyTables(env);
  const now = Date.now(); body = body || {};
  const f = await famOf(env, me.id);
  const hey = (to, en, uk) => dep && dep.notify ? dep.notify(env, to, { kind: 'friend', title: me.name || me.handle, body: dep.L(uk, en), tag: 'fam', url: '/?open=family' }, url.origin) : null;

  if (p === 'family' && method === 'GET') return json(await view(env, me));

  if (p === 'family/create') {
    if (f) return fail('family.have', 409);
    const id = uid();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO families (id, owner_id, created_at) VALUES (?1, ?2, ?3)').bind(id, me.id, now),
      env.DB.prepare('INSERT INTO family_members (user_id, family_id, joined_at) VALUES (?1, ?2, ?3)').bind(me.id, id, now),
    ]);
    return json(await view(env, me));
  }

  if (p === 'family/invite' || p === 'family/link') {
    if (!f) return fail('family.none', 404);
    if (f.owner_id !== me.id) return fail('family.runs', 403);
    if (await seats(env, f.id, now) >= FAMILY_MAX) return fail('family.full', 409);
    if (p === 'family/link') {
      const token = uid() + uid();
      await env.DB.prepare(`INSERT INTO family_invites (id, family_id, from_id, to_id, token_hash, state, created_at, expires_at) VALUES (?1, ?2, ?3, NULL, ?4, 'open', ?5, ?6)`)
        .bind(uid(), f.id, me.id, await sha256Hex('family:' + token), now, now + FAMILY_LINK_DAYS * DAY).run();
      return json({ token });
    }
    const h = String(body.handle || '').toLowerCase().slice(0, 40);
    const u = h && await env.DB.prepare('SELECT id FROM users WHERE handle = ?1').bind(h).first();
    if (!u || u.id === me.id) return fail('family.friend', 409);
    const friend = await env.DB.prepare(`SELECT 1 FROM friends WHERE user_id = ?1 AND friend_id = ?2 AND status = 'accepted' AND ${notBlockedSql('?2', '?1')}`).bind(me.id, u.id).first();
    if (!friend) return fail('family.friend', 409);
    const inside = await env.DB.prepare('SELECT 1 FROM family_members WHERE user_id = ?1 AND family_id = ?2').bind(u.id, f.id).first();
    const open = await env.DB.prepare(`SELECT 1 FROM family_invites WHERE family_id = ?1 AND to_id = ?2 AND state = 'open' AND expires_at > ?3`).bind(f.id, u.id, now).first();
    if (!inside && !open) {
      await env.DB.prepare(`INSERT INTO family_invites (id, family_id, from_id, to_id, token_hash, state, created_at, expires_at) VALUES (?1, ?2, ?3, ?4, NULL, 'open', ?5, ?6)`)
        .bind(uid(), f.id, me.id, u.id, now, now + FAMILY_LINK_DAYS * DAY).run();
      await hey(u.id, 'invites you to a family: one shopping list together', 'кличе до сімʼї: один список покупок на всіх');
    }
    return json(await view(env, me));
  }

  if (p === 'family/join') {
    const hash = await sha256Hex('family:' + String(body.token || '').slice(0, 80));
    const i = await env.DB.prepare(`SELECT * FROM family_invites WHERE token_hash = ?1`).bind(hash).first();
    if (!i || i.state !== 'open' || i.expires_at <= now || (i.to_id && i.to_id !== me.id)) return fail('family.gone', 410);
    if (i.from_id === me.id) return fail('family.bad', 400);
    if (await env.DB.prepare(`SELECT 1 FROM blocks WHERE (user_id = ?1 AND blocked_id = ?2) OR (user_id = ?2 AND blocked_id = ?1)`).bind(me.id, i.from_id).first()) return fail('family.gone', 410);
    await env.DB.prepare('UPDATE family_invites SET to_id = ?2 WHERE id = ?1').bind(i.id, me.id).run();
    return json(await view(env, me));
  }

  if (p === 'family/respond') {
    const i = await env.DB.prepare(`SELECT * FROM family_invites WHERE id = ?1 AND to_id = ?2`).bind(String(body.id || ''), me.id).first();
    if (!i || i.state !== 'open' || i.expires_at <= now) return fail('family.gone', 410);
    if (!body.accept) {
      await env.DB.prepare(`UPDATE family_invites SET state = 'declined', answered_at = ?2 WHERE id = ?1`).bind(i.id, now).run();
      return json(await view(env, me));
    }
    if (f) return fail('family.have', 409);
    const fam = await env.DB.prepare('SELECT id FROM families WHERE id = ?1').bind(i.family_id).first();
    if (!fam) return fail('family.gone', 410);
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM family_members WHERE family_id = ?1').bind(fam.id).first();
    if (n.n >= FAMILY_MAX) return fail('family.full', 409);
    await env.DB.batch([
      env.DB.prepare('INSERT INTO family_members (user_id, family_id, joined_at) VALUES (?1, ?2, ?3)').bind(me.id, fam.id, now),
      env.DB.prepare(`UPDATE family_invites SET state = 'accepted', answered_at = ?2 WHERE id = ?1`).bind(i.id, now),
      env.DB.prepare(`UPDATE family_invites SET state = 'declined', answered_at = ?2 WHERE to_id = ?1 AND state = 'open'`).bind(me.id, now),
      logStmt(env, fam.id, now, me.id, 'join', null, null, null),
    ]);
    await hey(i.from_id, 'is in your family now', 'тепер у твоїй сімʼї');
    return json(await view(env, me));
  }

  if (p === 'family/cancel') {
    if (!f) return fail('family.none', 404);
    if (f.owner_id !== me.id) return fail('family.runs', 403);
    await env.DB.prepare(`UPDATE family_invites SET state = 'cancelled', answered_at = ?3 WHERE id = ?1 AND family_id = ?2 AND state = 'open'`)
      .bind(String(body.id || ''), f.id, now).run();
    return json(await view(env, me));
  }

  if (p === 'family/remove') {
    if (!f) return fail('family.none', 404);
    if (f.owner_id !== me.id) return fail('family.runs', 403);
    const u = await env.DB.prepare('SELECT u.id FROM users u JOIN family_members m ON m.user_id = u.id WHERE u.handle = ?1 AND m.family_id = ?2')
      .bind(String(body.handle || '').toLowerCase(), f.id).first();
    if (!u || u.id === me.id) return fail('family.bad', 400);
    await outOf(env, u.id, f, null);
    await logStmt(env, f.id, now, me.id, 'out', null, null, null).run();
    return json(await view(env, me));
  }

  if (p === 'family/leave') {
    if (!f) return json(await view(env, me));
    let to = null;
    if (body.to) { const u = await env.DB.prepare('SELECT id FROM users WHERE handle = ?1').bind(String(body.to).toLowerCase()).first(); to = u ? u.id : null; }
    await outOf(env, me.id, f, to);
    if (await env.DB.prepare('SELECT 1 FROM families WHERE id = ?1').bind(f.id).first()) await logStmt(env, f.id, now, me.id, 'left', null, null, null).run();
    return json(await view(env, me));
  }

  if (p === 'family/list') {
    if (!f) return fail('family.none', 404);
    if (method === 'POST') {
      const ops = Array.isArray(body.ops) ? body.ops.slice(0, FAMILY_OPS_MAX) : null;
      if (!ops) return fail('family.bad', 400);
      await applyOps(env, me, f.id, ops);
    }
    return json(await listOf(env, me, f.id));
  }
  return null;
}
