/* OVERHUMAN — where you are now, for the people of your family you pick, while a workout you recorded in the app
   runs (29 Dec: «щоб рідні бачили, де ти», like Strava Beacon and Garmin LiveTrack, but only inside the family).

   NOT SWITCHED ON. LIVE_OPEN stays false until Ivan has said yes to the rules and the privacy wording (Claude Doc
   «Показувати рідним, де ти зараз», 29 Dec). Until then every route answers live.off and nothing is kept.

   What the server holds, and nothing else, one row per person:
     - who sees it: members of the same family, picked one by one (never a link, a friend or a stranger);
     - the sport, when it started, when the phone last spoke, the time and the distance so far;
     - the places of THIS workout only (LIVE_TRAIL), or the last one alone.
   The row is deleted at Finish, when the person stops sharing, when a viewer or the person leaves the family (the
   viewer then reads nothing), and LIVE_HOURS after Start at the latest, even if the phone never speaks again. It is
   never in the account's copy, a backup, the workout history or a log, and never goes to an AI or another service.

   Relatives without the app (Ivan, 29 Dec, «як це робить Garmin»): up to LIVE_MAILS addresses the person types, kept for
   this alone. At Start each picked address gets a letter with its own link (only the hash is kept), at Finish one without
   a map. The link reads nothing once the workout has ended, and 24 h after Start at the latest. Every letter carries a key
   that stops all letters from that person to that address (live_optout keeps only the address's hash).

   Routes (session required):
     POST /api/live/start {sport, to:[handle…]}      → {live}: sharing, to those of my family I named
     POST /api/live/at {pts:[{t,lat,lon}…], km, s}   → {live}: new places, the time and distance so far
     POST /api/live/stop                              → {live:null}: deleted at once
     GET  /api/live                                   → {mine, them:[…]}: mine, and those who share with me now
   Errors: live.off (404) while LIVE_OPEN is false, live.none (404), live.to (400 — someone not in my family),
   live.bad (400). */

import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { profPrefs, profOpen } from './profile.js';
import { sha256Hex, randomHex, uid } from './lib/crypto.js';

export const LIVE_OPEN = false;     // Ivan's yes first: rules + wording (29 Dec)
export const LIVE_TRAIL = true;     // the way of this workout too, or only the last place: the open choice on the card
export const LIVE_HOURS = 24;       // the latest a row lives after Start, whatever the phone does
export const LIVE_GAP = 10e3;       // ms: a place closer in time than this to the last one kept adds nothing
export const LIVE_PTS_MAX = 8640;   // a day at one place per 10 s: a bound on the row, not a rule of the sport
export const LIVE_MAILS = 5;       // addresses of relatives without the app (Ivan, 29 Dec: «просто їм повинні надсилатися мейли … як це робить Garmin»)
const SPORTS = ['run', 'ride', 'walk', 'hike', 'ski', 'swim', 'other'];
const HOUR = 36e5;

export async function liveTables(env) {
  return once(env, 'live', e => e.DB.batch([
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS family_live (user_id TEXT PRIMARY KEY, family_id TEXT NOT NULL, to_ids TEXT NOT NULL,
      sport TEXT NOT NULL, started_at INTEGER NOT NULL, at INTEGER NOT NULL, km REAL NOT NULL DEFAULT 0, s INTEGER NOT NULL DEFAULT 0,
      pts TEXT NOT NULL DEFAULT '[]')`),
    e.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_family_live_f ON family_live(family_id)`),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS live_contacts (user_id TEXT NOT NULL, id TEXT NOT NULL, email TEXT NOT NULL, name TEXT,
      created_at INTEGER NOT NULL, out_hash TEXT, PRIMARY KEY (user_id, id))`),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS live_links (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, contact_id TEXT NOT NULL,
      email_hash TEXT NOT NULL, started_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)`),
    e.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_live_links_u ON live_links(user_id)`),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS live_optout (email_hash TEXT NOT NULL, from_id TEXT NOT NULL, at INTEGER NOT NULL,
      PRIMARY KEY (email_hash, from_id))`),
  ]));
}

const famId = (env, userId) => env.DB.prepare('SELECT family_id FROM family_members WHERE user_id = ?1').bind(userId).first();

/* A place as the phone sends it: rounded to about 1 m, inside the world, at a moment between Start and now. */
function cleanPt(p, start, now) {
  if (!p || typeof p !== 'object') return null;
  const lat = +p.lat, lon = +p.lon, t = Math.round(+p.t);
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || !isFinite(t)) return null;
  if (t < start || t > now + 6e4) return null;
  return [Math.round(lat * 1e5) / 1e5, Math.round(lon * 1e5) / 1e5, t];
}

/* Rows past their time are gone before anything is read or written. */
const sweep = (env, now) => env.DB.batch([
  env.DB.prepare('DELETE FROM family_live WHERE started_at < ?1').bind(now - LIVE_HOURS * HOUR),
  env.DB.prepare('DELETE FROM live_links WHERE expires_at < ?1').bind(now),
]);
const mailOk = e => typeof e === 'string' && e.length <= 254 && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e);
const mailHash = e => sha256Hex('live-mail:' + e.trim().toLowerCase());

/* The letters, in the language the sender's app speaks. They name the sport and the person, never a place. */
const SPORT_WORD = {
  en: { run: 'a run', ride: 'a ride', walk: 'a walk', hike: 'a hike', ski: 'a ski day', swim: 'a swim', other: 'a workout' },
  uk: { run: 'пробіжка', ride: 'їзда', walk: 'прогулянка', hike: 'похід', ski: 'день на лижах', swim: 'запливи', other: 'тренування' },
};
const LIVE_MAIL = {
  en: {
    subjGo: (n, sp) => `${n} started ${sp}`, subjDone: (n, sp) => `${n} finished ${sp}`,
    go: (n) => `${n} added this address in OVERHUMAN so you can see where they are while they train. The map shows where they are now and the way they have come, until they finish.`,
    done: (n, at) => `${n} finished at ${at}. The map is closed.`,
    btn: 'Open the map',
    foot: 'Please do not pass this link on: anyone who has it can see the map until the workout ends. It is not an emergency service. Don\'t want these letters?',
    out: 'Stop letters from this person',
  },
  uk: {
    subjGo: (n, sp) => `${n} · ${sp} почалася`, subjDone: (n, sp) => `${n} · ${sp} завершилася`,
    go: (n) => `${n} додає цю адресу в OVERHUMAN, щоб тобі було видно, де ця людина під час тренування. На мапі видно, де вона зараз і яким шляхом іде, аж до Фінішу.`,
    done: (n, at) => `${n} · завершено о ${at}. Мапу закрито.`,
    btn: 'Відкрити мапу',
    foot: 'Будь ласка, не пересилай це посилання: поки триває тренування, мапу бачить кожен, у кого воно є. Це не рятувальна служба. Не хочеш таких листів?',
    out: 'Більше не надсилати листів від цієї людини',
  },
};

function mineOf(r) {
  return r ? { sport: r.sport, started: r.started_at, at: r.at, km: r.km, s: r.s, to: JSON.parse(r.to_ids).length,
    ends: r.started_at + LIVE_HOURS * HOUR } : null;
}

/* One letter per contact who has not said stop. A link per contact and workout; only its hash is kept. */
async function mailOut(env, me, dep, lang, contacts, kind, sport, now, url, tz) {
  if (!contacts.length || !dep || !dep.send) return 0;
  const L = LIVE_MAIL[lang] || LIVE_MAIL.en, sp = (SPORT_WORD[lang] || SPORT_WORD.en)[sport], who = me.name || me.handle;
  let n = 0;
  for (const c of contacts) {
    const eh = await mailHash(c.email);
    if (await env.DB.prepare('SELECT 1 FROM live_optout WHERE email_hash = ?1 AND from_id = ?2').bind(eh, me.id).first()) continue;
    let k = null;
    if (kind === 'go') {
      k = randomHex(24);
      await env.DB.prepare('INSERT INTO live_links (token_hash, user_id, contact_id, email_hash, started_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
        .bind(await sha256Hex('live:' + k), me.id, c.id, eh, now, now + LIVE_HOURS * HOUR).run();
    } else {
      const row = await env.DB.prepare('SELECT token_hash FROM live_links WHERE user_id = ?1 AND contact_id = ?2').bind(me.id, c.id).first();
      if (!row) continue;
    }
    const origin = url && url.origin || 'https://overhuman.app';
    let at = '';
    try { at = new Date(now).toLocaleTimeString(lang === 'uk' ? 'uk-UA' : 'en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz || 'Europe/Oslo' }); } catch (e) { at = new Date(now).toISOString().slice(11, 16); }
    const outK = randomHex(24);
    /* every letter's stop key keeps working: the last 50 hashes, so an old letter still stops the next ones */
    await env.DB.prepare(`UPDATE live_contacts SET out_hash = (SELECT json_group_array(value) FROM (SELECT value FROM json_each(
      json_insert(COALESCE(out_hash, '[]'), '$[#]', ?3)) ORDER BY key DESC LIMIT 50)) WHERE user_id = ?1 AND id = ?2`)
      .bind(me.id, c.id, await sha256Hex('live-out:' + outK)).run();
    const html = dep.letter({ lang: lang === 'uk' ? 'uk' : 'en', heading: kind === 'go' ? L.subjGo(who, sp) : L.subjDone(who, sp),
      lead: kind === 'go' ? L.go(who) : L.done(who, at),
      button: kind === 'go' ? { href: origin + '/live.html#k=' + k, label: L.btn } : null,
      foot: L.foot + ' ' + L.out + ': ' + origin + '/live.html#out=' + outK });
    if (await dep.send(env, c.email, kind === 'go' ? L.subjGo(who, sp) : L.subjDone(who, sp), html)) n++;
  }
  return n;
}

/* The two routes a relative without the app reaches from a letter, no account needed. */
export async function liveOpen(env, url, method) {
  if (!LIVE_OPEN && !env.LIVE_TEST) return fail('live.off', 404);
  await liveTables(env); const now = Date.now(); await sweep(env, now);
  const p = url.pathname.replace(/^\/api\//, '');
  if (p === 'live/open') {
    const k = url.searchParams.get('k') || '';
    if (!/^[0-9a-f]{48}$/.test(k)) return fail('live.gone', 410);
    const l = await env.DB.prepare('SELECT * FROM live_links WHERE token_hash = ?1').bind(await sha256Hex('live:' + k)).first();
    const r = l && await env.DB.prepare('SELECT f.*, u.name, u.handle FROM family_live f JOIN users u ON u.id = f.user_id WHERE f.user_id = ?1 AND f.started_at = ?2')
      .bind(l.user_id, l.started_at).first();
    if (!r) return json({ done: true });
    return json({ name: r.name || r.handle, sport: r.sport, started: r.started_at, at: r.at, km: r.km, s: r.s, pts: JSON.parse(r.pts) });
  }
  if (p === 'live/out' && method === 'POST') {
    const k = url.searchParams.get('k') || '';
    if (!/^[0-9a-f]{48}$/.test(k)) return fail('live.bad', 400);
    const c = await env.DB.prepare('SELECT user_id, id, email FROM live_contacts WHERE EXISTS (SELECT 1 FROM json_each(COALESCE(out_hash, \'[]\')) WHERE value = ?1)').bind(await sha256Hex('live-out:' + k)).first();
    if (!c) return json({ out: true });
    const eh = await mailHash(c.email);
    await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO live_optout (email_hash, from_id, at) VALUES (?1, ?2, ?3)').bind(eh, c.user_id, now),
      env.DB.prepare('DELETE FROM live_links WHERE email_hash = ?1 AND user_id = ?2').bind(eh, c.user_id)]);
    return json({ out: true });
  }
  return fail('live.bad', 400);
}

export async function liveRoute(env, me, p, method, body, url, dep) {
  if (p !== 'live' && p.indexOf('live/') !== 0) return null;
  if (!LIVE_OPEN && !env.LIVE_TEST) return fail('live.off', 404);
  await liveTables(env);
  const now = Date.now(); body = body || {};
  await sweep(env, now);
  const own = () => env.DB.prepare('SELECT * FROM family_live WHERE user_id = ?1').bind(me.id).first();

  if (p === 'live/start' && method === 'POST') {
    const f = await famId(env, me.id) || { family_id: '' };
    const sport = SPORTS.indexOf(body.sport) >= 0 ? body.sport : null; if (!sport) return fail('live.bad', 400);
    const handles = Array.isArray(body.to) ? [...new Set(body.to.filter(h => typeof h === 'string'))].slice(0, 5) : [];
    const mailIds = Array.isArray(body.mail) ? [...new Set(body.mail.filter(h => typeof h === 'string'))].slice(0, LIVE_MAILS) : [];
    if (!handles.length && !mailIds.length) return fail('live.to', 400);
    let contacts = [];
    if (mailIds.length) {
      ({ results: contacts } = await env.DB.prepare(
        'SELECT id, email FROM live_contacts WHERE user_id = ?1 AND id IN (SELECT value FROM json_each(?2))').bind(me.id, JSON.stringify(mailIds)).all());
      if ((contacts || []).length !== mailIds.length) return fail('live.to', 400);
    }
    const { results } = await env.DB.prepare(
      `SELECT u.id, u.handle FROM users u JOIN family_members m ON m.user_id = u.id
       WHERE m.family_id = ?1 AND u.id != ?2 AND u.handle IN (SELECT value FROM json_each(?3))`
    ).bind(f.family_id, me.id, JSON.stringify(handles)).all();
    if (handles.length && (results || []).length !== handles.length) return fail('live.to', 400);
    await env.DB.prepare(
      `INSERT INTO family_live (user_id, family_id, to_ids, sport, started_at, at, km, s, pts) VALUES (?1, ?2, ?3, ?4, ?5, ?5, 0, 0, '[]')
       ON CONFLICT(user_id) DO UPDATE SET family_id = ?2, to_ids = ?3, sport = ?4, started_at = ?5, at = ?5, km = 0, s = 0, pts = '[]'`
    ).bind(me.id, f.family_id, JSON.stringify((results || []).map(r => r.id)), sport, now).run();
    await env.DB.prepare('DELETE FROM live_links WHERE user_id = ?1').bind(me.id).run();
    const sent = await mailOut(env, me, dep, body.lang, contacts || [], 'go', sport, now, url);
    return json({ live: mineOf(await own()), sent });
  }

  if (p === 'live/at' && method === 'POST') {
    const r = await own(); if (!r) return fail('live.none', 404);
    const got = (Array.isArray(body.pts) ? body.pts : []).slice(0, 500).map(x => cleanPt(x, r.started_at, now)).filter(Boolean)
      .sort((a, b) => a[2] - b[2]);
    let pts = JSON.parse(r.pts);
    for (const x of got) {
      const l = pts[pts.length - 1];
      if (l && x[2] - l[2] < LIVE_GAP) continue;
      if (!LIVE_TRAIL) pts = [];
      pts.push(x);
    }
    if (pts.length > LIVE_PTS_MAX) pts = pts.slice(pts.length - LIVE_PTS_MAX);
    const km = isFinite(+body.km) && +body.km >= 0 ? Math.min(+body.km, 2000) : r.km;
    const s = isFinite(+body.s) && +body.s >= 0 ? Math.min(Math.round(+body.s), LIVE_HOURS * 3600) : r.s;
    await env.DB.prepare('UPDATE family_live SET pts = ?2, at = ?3, km = ?4, s = ?5 WHERE user_id = ?1')
      .bind(me.id, JSON.stringify(pts), now, Math.round(km * 1000) / 1000, s).run();
    return json({ live: mineOf(await own()) });
  }

  if (p === 'live/contacts' && method === 'GET') {
    const { results } = await env.DB.prepare('SELECT id, email, name FROM live_contacts WHERE user_id = ?1 ORDER BY created_at').bind(me.id).all();
    return json({ contacts: results || [], max: LIVE_MAILS });
  }
  if (p === 'live/contacts' && method === 'POST') {
    const e = typeof body.email === 'string' ? body.email.trim() : '';
    if (!mailOk(e)) return fail('live.mail', 400);
    const have = (await env.DB.prepare('SELECT email FROM live_contacts WHERE user_id = ?1').bind(me.id).all()).results || [];
    if (have.some(x => x.email.toLowerCase() === e.toLowerCase())) return fail('live.have', 409);
    if (have.length >= LIVE_MAILS) return fail('live.full', 409);
    await env.DB.prepare('INSERT INTO live_contacts (user_id, id, email, name, created_at) VALUES (?1, ?2, ?3, ?4, ?5)')
      .bind(me.id, uid(), e, typeof body.name === 'string' ? body.name.trim().slice(0, 60) || null : null, now).run();
    const { results } = await env.DB.prepare('SELECT id, email, name FROM live_contacts WHERE user_id = ?1 ORDER BY created_at').bind(me.id).all();
    return json({ contacts: results || [], max: LIVE_MAILS });
  }
  if (p === 'live/contacts/drop' && method === 'POST') {
    await env.DB.batch([env.DB.prepare('DELETE FROM live_contacts WHERE user_id = ?1 AND id = ?2').bind(me.id, String(body.id || '')),
      env.DB.prepare('DELETE FROM live_links WHERE user_id = ?1 AND contact_id = ?2').bind(me.id, String(body.id || ''))]);
    const { results } = await env.DB.prepare('SELECT id, email, name FROM live_contacts WHERE user_id = ?1 ORDER BY created_at').bind(me.id).all();
    return json({ contacts: results || [], max: LIVE_MAILS });
  }

  if (p === 'live/stop' && method === 'POST') {
    const r = await own();
    if (r && body.done) {
      const { results } = await env.DB.prepare(
        'SELECT c.id, c.email FROM live_links l JOIN live_contacts c ON c.user_id = l.user_id AND c.id = l.contact_id WHERE l.user_id = ?1 AND l.started_at = ?2'
      ).bind(me.id, r.started_at).all();
      await mailOut(env, me, dep, body.lang, results || [], 'done', r.sport, now, url, body.tz);
    }
    await env.DB.batch([env.DB.prepare('DELETE FROM family_live WHERE user_id = ?1').bind(me.id),
      env.DB.prepare('DELETE FROM live_links WHERE user_id = ?1').bind(me.id)]);
    return json({ live: null });
  }

  if (p === 'live' && method === 'GET') {
    const f = await famId(env, me.id);
    let them = [];
    if (f) {
      /* both still in the same family, and I am one of those picked */
      const { results } = await env.DB.prepare(
        `SELECT l.*, u.handle, u.name, a.v AS ava FROM family_live l JOIN family_members m ON m.user_id = l.user_id AND m.family_id = ?1
         JOIN users u ON u.id = l.user_id LEFT JOIN avatars a ON a.user_id = l.user_id
         WHERE l.family_id = ?1 AND l.user_id != ?2 AND EXISTS (SELECT 1 FROM json_each(l.to_ids) WHERE value = ?2)`
      ).bind(f.family_id, me.id).all();
      const rows = results || [], pref = await profPrefs(env, rows.map(r => r.user_id));
      them = rows.map(r => ({ handle: r.handle, name: r.name || r.handle, ava: r.ava != null && profOpen(pref[r.user_id], 'photo') ? r.ava : null,
        sport: r.sport, started: r.started_at, at: r.at, km: r.km, s: r.s, pts: JSON.parse(r.pts) }));
    }
    return json({ mine: mineOf(await own()), them });
  }

  return fail('live.bad', 400);
}
