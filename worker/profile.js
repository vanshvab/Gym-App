/* OVERHUMAN — a person's profile as others see it, and what they chose to show.

   Ivan, 27 Dec 2026: «показувати за вибором людини що інші бачать в її профілі. Детальний вибір і одна кнопка зверху
   яка приховує або відкриває все», the programme «друзям», and strangers: «Бачать. Просто обмежено. Імʼя фото і
   можливо опис якщо є. Як в іншсті».

   ONE ROW a person (profile_prefs): the choice, stamped with `at` (the newer one wins), and the few things the server
   had no copy of: the description, the pronouns, the city, the sports and the programme. A thing that is hidden is not
   kept here at all, and what the phone sends of it anyway is dropped on the way in; what the server holds for another
   reason (the workouts of the feed, the photo) is cut on the way out, on every route that serves it.

   WHO GETS WHAT
     friend     everything that is open;
     follower   (an accepted follow) the same without the programme, online, the figure and «friends since»;
     stranger   the name and the nickname always; the photo and the description once their owner has answered this
                screen; the other open blocks only with `strangers` on, and the workouts then only of an account whose
                workouts are open to everyone (social_prefs.vis = 'all'). Never the programme, weights or repetitions.
                Of someone not KNOWN to be an adult a stranger gets the name and the nickname, whatever was chosen
                (worker/social.js holds the same line).
     blocked, or not findable (worker/safety.js): the same 404 as a nickname nobody has.
   With everything hidden (shown = 0) others still get the name, the nickname, Pro, the photo and the description
   (Ivan: «показувати профіль важливо. Щоб його можна було знайти»); each of the last two has an eye of its own.

   A person with no row has not answered: friends and followers see what they saw before this screen, and nothing new
   (the programme, the sports) is there to show.

   The programme goes only to friends. One that may be somebody else's (domain/program-share.js shareAsk) keeps its
   name and loses its days until its owner says it is theirs. No weight, note or result is in a pack at all.

   Routes (session required):
     POST profile/me {at, on, strangers, hide, bio, pron, city, sports, program} → {at, out?: what was left out}
     GET  profile?handle=                    → {profile}
     GET  profile/history?handle=&from=      → {rows, total}
   Errors are codes: profile.none (404), profile.bad (400), profile.many (429), share.big (413). */
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { blockBetween, discoverableSql, modRefusal, notHiddenSql, feedShownSql, safetyTables } from './safety.js';
import { consentGranted } from './consent.js';
import { wordsRefused } from './moderation.js';
import { socialAllowed } from './invite.js';
import { ageTables, ageYears, AGE } from './age.js';
import { avatarTables } from './avatar.js';
import PS from '../public/js/domain/program-share.js';
import PV from '../public/js/domain/profile-vis.js';

/* Every eye on the screen. The city and the weekly plan have a permission of their own (locShare; consent `plan`). */
export const PROF_KEYS = PV.PV_KEYS;
export const PROF = { perHour: 120, facesPerHour: 400, page: 20, first: 10, bio: PV.PV_BIO, pron: PV.PV_PRON_MAX, sports: 30 };
const DAY = 864e5;
const line = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '';
const handleOf = s => String(s == null ? '' : s).trim().replace(/^@/, '').toLowerCase().slice(0, 60);
const read = s => { try { return JSON.parse(s); } catch (e) { return null; } };

export async function profileTables(env) {
  return once(env, 'profile', e => e.DB.prepare(`CREATE TABLE IF NOT EXISTS profile_prefs (
    user_id TEXT PRIMARY KEY, at INTEGER NOT NULL, shown INTEGER NOT NULL, strangers INTEGER NOT NULL, hide TEXT NOT NULL,
    bio TEXT, pron TEXT, city TEXT, sports TEXT, program TEXT)`).run());
}

/* ---------- the choice, read ---------- */
/* {<user id>: row} of these people; someone who never answered is not in it. */
export async function profPrefs(env, ids) {
  const list = [...new Set((ids || []).filter(Boolean))];
  if (!list.length) return {};
  await profileTables(env);
  const { results } = await env.DB.prepare(
    'SELECT user_id, at, shown, strangers, hide, bio, pron FROM profile_prefs WHERE user_id IN (SELECT value FROM json_each(?1))'
  ).bind(JSON.stringify(list)).all();
  return Object.fromEntries((results || []).map(r => [r.user_id, r]));
}
/* May others see this at all? */
const FOUND = PV.PV_FOUND;                    // what a person is found by: the top switch leaves it, its own eye does not
export const profOpen = (r, k) => !r || ((r.shown === 1 || FOUND.indexOf(k) >= 0) && r.hide.indexOf(',' + k + ',') < 0);
/* The board and Compare show weights, so they need the workouts, the exercises and the sets open as well. */
export const profCompare = r => ['compare', 'history', 'wex', 'wsets'].every(k => profOpen(r, k));
/* In SQL: `col` is a person whose `key` is hidden from `viewer`. One's own is never hidden. */
export const profShownSql = (col, viewer, key) =>
  `(${col} = ${viewer} OR NOT EXISTS (SELECT 1 FROM profile_prefs pp WHERE pp.user_id = ${col} AND (pp.shown = 0 OR instr(pp.hide, ',${key},') > 0)))`;

/* A workout as postRow made it (worker/index.js), without what its owner hides. */
export function profCutPost(o, r) {
  if (!r || o.mine) return o;
  const open = k => profOpen(r, k), c = Object.assign({}, o);
  if (!open('photo')) c.ava = null;
  if (!open('fig')) c.fig = null;
  if (!open('wprog')) { c.meso = ''; c.week = 0; }
  if (!open('wtime')) { c.duration_min = 0; c.volume_kg = 0; c.stim = null; }
  if (!open('wpr')) c.prs = null;
  if (!open('wex')) { c.exercises = []; c.ex_n = 0; c.hid = 1; }
  else c.exercises = c.exercises.map(x => {
    if (!x.rows) return x;
    const y = Object.assign({}, x);
    if (!open('wsets')) delete y.rows;
    else if (!open('wpr')) y.rows = x.rows.map(s => Object.assign({}, s, { pr: 0 }));
    return y;
  });
  return c;
}

async function adult(env, id) {
  await ageTables(env);
  const r = await env.DB.prepare('SELECT born, bday FROM account_age WHERE user_id = ?1').bind(id).first();
  const a = r && r.born != null ? ageYears(r.born, r.bday, Date.now()) : null;
  return a != null && a >= AGE.adult;
}
const findable = async (env, id) => !!(await env.DB.prepare(`SELECT 1 AS ok WHERE ${discoverableSql('?1')}`).bind(id).first());

/* May `a` see the photo of `b`? A friend while it is open; anyone else only when its owner, an adult on record, has
   answered the profile screen, which says that strangers see it (worker/avatar.js asks). */
export async function profFace(env, me, id, areFriends) {
  const r = (await profPrefs(env, [id]))[id];
  if (!profOpen(r, 'photo')) return false;
  if (await areFriends(env, me.id, id)) return true;
  if (!r || (await blockBetween(env, me.id, id)) || !(await adult(env, id)) || !(await findable(env, id))) return false;
  return socialAllowed(env, me, 'face', PROF.facesPerHour, 3600 * 1000);
}

/* {<user id>: {ava, bio}} for lists of people the viewer may be shown anyway (the nickname lookup, Find athletes):
   the same rule as profFace, asked for many at once. The caller has dropped the blocked and the unfindable. */
export async function profFaces(env, ids) {
  const pref = await profPrefs(env, ids), some = Object.keys(pref), out = {};
  if (!some.length) return out;
  await avatarTables(env);
  await ageTables(env);
  const { results } = await env.DB.prepare(
    `SELECT g.user_id, g.born, g.bday, a.v AS ava FROM account_age g LEFT JOIN avatars a ON a.user_id = g.user_id
      WHERE g.user_id IN (SELECT value FROM json_each(?1))`).bind(JSON.stringify(some)).all();
  for (const r of results || []) {
    if (r.born == null || !(ageYears(r.born, r.bday, Date.now()) >= AGE.adult)) continue;
    const p = pref[r.user_id];
    out[r.user_id] = { ava: profOpen(p, 'photo') && r.ava != null ? r.ava : null, bio: profOpen(p, 'bio') ? p.bio || null : null };
  }
  return out;
}

/* ---------- the choice, written ---------- */
function cityOf(c) {
  if (!c || typeof c !== 'object' || !/^[A-Z]{2}$/.test(String(c.country || ''))) return null;
  return { country: c.country, city: line(c.city, 80), cityUk: line(c.cityUk, 80) };
}
/* The programme as friends get it: the pack through shareClean, its goal in a word or two, and the week it is in. */
function programOf(p, open) {
  if (!p || typeof p !== 'object') return null;
  const pack = PS.shareClean({ programs: [p.pack && p.pack.programs && p.pack.programs[0]] });
  if (!pack) return null;
  const one = pack.programs[0], mine = p.mine === true || !PS.shareAsk(pack).length;
  one.note = ''; one.days.forEach(d => d.slots.forEach(s => { delete s.note; }));
  const n = (v, hi) => Number.isInteger(v) && v >= 0 && v <= hi ? v : 0;
  const o = { name: one.name, color: one.color, icon: one.icon, days: one.days.length, goal: line(p.goal, 80), pack: null, add: false, week: null };
  if (mine && open('pdays')) { o.pack = pack; o.add = open('padd'); }
  if (open('pweek')) o.week = { w: n(p.w, 60), of: n(p.of, 60), pct: n(p.pct, 100) };
  return o;
}
async function save(env, me, body) {
  const at = Number(body.at);
  if (!(at > 0) || typeof body.on !== 'boolean' || typeof body.strangers !== 'boolean' || !Array.isArray(body.hide)) return fail('profile.bad');
  const hide = PROF_KEYS.filter(k => body.hide.indexOf(k) >= 0), open = k => body.on && hide.indexOf(k) < 0, found = k => hide.indexOf(k) < 0;
  /* The sports and the programme are part of the person's data: kept only with the consent to keep a copy. */
  const copy = await consentGranted(env, me.id, 'sync');
  /* Hiding always goes through. What may not be written is left out, and the answer names it: words of a sexual
     nature, threats and hate, and anything new from a suspended person. */
  const held = await modRefusal(env, me), out = [];
  const may = (k, v, words) => { if (v && (held || words.some(w => w && wordsRefused(w)))) { out.push(k); return null; } return v || null; };
  const bio0 = found('bio') ? line(body.bio, PROF.bio) : '', pron0 = open('pron') ? line(body.pron, PROF.pron) : '';
  const bio = may('bio', bio0, [bio0]), pron = may('pron', pron0, [pron0]);
  const city0 = body.on ? cityOf(body.city) : null, city = may('city', city0, city0 ? [city0.city, city0.cityUk] : []);
  const sports = copy && open('sports') ? line(body.sports, 400).split(',').filter(k => /^[a-z]{2,20}$/.test(k)).slice(0, PROF.sports).join(',') : '';
  const prog0 = copy && open('program') ? programOf(body.program, open) : null;
  const prog = may('program', prog0, prog0 ? [prog0.name, prog0.goal].concat(prog0.pack ? PS.shareWords(prog0.pack) : []) : []), text = prog ? JSON.stringify(prog) : null;
  if (text && text.length > PS.SHARE_MAX.chars) return fail('share.big', 413);
  await env.DB.prepare(`INSERT INTO profile_prefs (user_id, at, shown, strangers, hide, bio, pron, city, sports, program)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
    ON CONFLICT(user_id) DO UPDATE SET at = excluded.at, shown = excluded.shown, strangers = excluded.strangers, hide = excluded.hide,
      bio = excluded.bio, pron = excluded.pron, city = excluded.city, sports = excluded.sports, program = excluded.program
    WHERE excluded.at >= profile_prefs.at`)
    .bind(me.id, at, body.on ? 1 : 0, body.strangers ? 1 : 0, ',' + hide.join(',') + ',', bio, pron,
      city ? JSON.stringify(city) : null, sports || null, text).run();
  const r = await env.DB.prepare('SELECT at FROM profile_prefs WHERE user_id = ?1').bind(me.id).first();
  return json(out.length ? { at: r.at, out } : { at: r.at });
}

/* ---------- the profile, served ---------- */
const HIST = `w.user_id = ?1 AND ${notHiddenSql('workout', 'w.id', 'w.user_id', '?2')} AND ${feedShownSql('w.id', 'w.user_id', '?2')}`;
const histCount = async (env, id, me) => +((await env.DB.prepare(`SELECT COUNT(*) AS n FROM workouts w WHERE ${HIST}`).bind(id, me.id).first()) || {}).n || 0;

const relationOf = async (env, a, b) => {
  const f = await env.DB.prepare('SELECT requested_by FROM friends WHERE user_id = ?1 AND friend_id = ?2').bind(a, b).first();
  return !f ? 'none' : f.requested_by === a ? 'sent' : 'incoming';
};
/* dep.areFriends, dep.canSee (a friend or an accepted follower), dep.posts(env, me, where, args, from, n) → feed rows,
   dep.chatState, dep.followState, dep.proAmong */
export async function profileRoute(env, me, p, method, body, url, dep) {
  await profileTables(env); await safetyTables(env); await avatarTables(env);
  if (p === 'profile/me') return save(env, me, body || {});

  const h = handleOf(url.searchParams.get('handle'));
  if (!/^[a-z0-9_.-]{2,60}$/.test(h)) return fail('profile.none', 404);
  const u = await env.DB.prepare('SELECT u.id, u.handle, u.name, u.last_seen, a.v AS ava FROM users u LEFT JOIN avatars a ON a.user_id = u.id WHERE u.handle = ?1').bind(h).first();
  const own = !!u && u.id === me.id, friend = !!u && !own && await dep.areFriends(env, me.id, u.id);
  const known = own || friend || (!!u && await dep.canSee(env, me.id, u.id));
  if (!known && !(await socialAllowed(env, me, 'profile', PROF.perHour, 3600 * 1000))) return fail('profile.many', 429);
  if (!u || (!own && await blockBetween(env, me.id, u.id)) || (!known && !(await findable(env, u.id)))) return fail('profile.none', 404);

  const r = await env.DB.prepare('SELECT * FROM profile_prefs WHERE user_id = ?1').bind(u.id).first();
  const grown = known || await adult(env, u.id), stranger = !known;
  const wide = known || !!(r && r.shown === 1 && r.strangers === 1 && grown);      // the blocks, not only the face
  const open = k => own || profOpen(r, k);
  let hist = wide && open('history');
  if (hist && stranger) {
    const v = await env.DB.prepare('SELECT vis FROM social_prefs WHERE user_id = ?1').bind(u.id).first();
    hist = !!v && v.vis === 'all';
  }
  const from = Math.max(0, parseInt(url.searchParams.get('from'), 10) || 0), all = p === 'profile/history';
  const posts = async n => (await dep.posts(env, me, HIST, [u.id, me.id], from, n)).map(o => {
    const c = own ? o : profCutPost(o, r);
    /* no way into a stranger's post, so no way to like it or to answer under it either */
    return stranger ? Object.assign(c, { stranger: 1 }) : c;
  });
  if (all) return hist ? json({ rows: await posts(PROF.page), total: await histCount(env, u.id, me) }) : json({ rows: [], total: 0 });

  const out = { handle: u.handle, name: u.name || u.handle, rel: own ? 'me' : friend ? 'friend' : known ? 'follower' : 'stranger',
    follow: friend || own ? 'none' : await dep.followState(env, me, u.id), chat: own ? null : await dep.chatState(env, me, u.id),
    relation: own || friend ? 'friends' : await relationOf(env, me.id, u.id),
    hidden: !!r && r.shown !== 1 && !own, limited: stranger && !wide,
    pro: null, max: null };
  if (wide || known) { const p = await dep.proAmong(env, [u.id]); out.pro = p.has(u.id); out.max = !!p.max && p.max.has(u.id); }
  const face = own || friend || (!!r && (known ? await adult(env, u.id) : grown));
  if (face && open('photo') && u.ava != null) out.ava = u.ava;
  if (r && (known || grown) && open('bio') && r.bio) out.bio = r.bio;
  if (friend) {
    const f = await env.DB.prepare('SELECT created_at FROM friends WHERE user_id = ?1 AND friend_id = ?2').bind(me.id, u.id).first();
    out.since = f ? f.created_at : null;
    if (open('online')) out.last_seen = u.last_seen;
  }
  if (!wide || out.hidden) return json({ profile: out });
  if (r && open('pron') && r.pron) out.pron = r.pron;
  if (r && r.city) out.city = read(r.city);
  if (r && open('sports') && r.sports) out.sports = r.sports.split(',');
  if (r && (friend || own) && open('program') && r.program) out.program = read(r.program);
  if (open('stats')) {
    const { results } = await env.DB.prepare(`SELECT w.date, w.payload FROM workouts w WHERE ${HIST} AND w.date >= ?3 ORDER BY w.date DESC`)
      .bind(u.id, me.id, new Date(Date.now() - 371 * DAY).toISOString().slice(0, 10)).all();
    out.stats = PV.pvStats((results || []).map(x => ({ date: x.date, prs: (read(x.payload) || {}).prs })), new Date().toISOString().slice(0, 10));
    if (!open('wpr')) out.stats.prs = null;
  }
  out.history = hist ? { rows: await posts(PROF.first), total: await histCount(env, u.id, me) } : null;
  out.compare = own || (known && profCompare(r));
  return json({ profile: out });
}
