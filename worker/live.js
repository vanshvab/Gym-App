/* OVERHUMAN — where you are now, for the people you pick, while a workout you recorded in the app runs (Ivan, 29 Dec:
   «місце і шлях … якщо десь вдруг впаде людина … щоб можна було знайти і зрозуміти, куди йшов»; «рідні мають додаватися …
   в застосунку, або просто їм повинні надсилатися мейли … як це робить Garmin»).

   NOT SWITCHED ON. LIVE_OPEN stays false until Ivan has said yes to the finished screens and the revised wording (Claude Doc
   «Показувати рідним, де ти зараз», with the conditions of the Fable check, project files family-live-2026-12-29/fable-check.md).
   Until then every route answers live.off and nothing is kept.

   Who sees it: members of the person's own family, picked one by one, and up to LIVE_MAILS addresses of relatives without the
   app, each confirmed by its owner before any map goes to it. Never a friend, a follower or a stranger.

   How long (the Fable check, point 1; the coordinator's choice, part of the text Ivan approves as a whole):
     - new places are taken for at most LIVE_TAKE_H hours from Start;
     - Finish or Stop: the places are deleted at once; a stub without any place says "finished at 14:32" / "stopped at 14:32"
       for LIVE_STUB_H hours;
     - neither (the phone died, no signal): the last place and the way stay LIVE_KEEP_H hours after the last signal, and the
       link says "Last signal at 14:05. No Finish." It never says finished without a Finish;
     - then the row is gone and a link says it no longer works. liveSweep runs in the cron, not only on a call.

   Never in the account's copy, a backup, the workout history or a log, and never to an AI. Resend carries the letters (the
   address, the person's name, the sport and the link), never a place. A link is 192 random bits, its own per address and
   workout, kept only as a hash.

   Routes (session required):
     POST /api/live/start {sport, to:[handle…], mail:[contact id…], lang} → {live, sent, waiting, stopped}
     POST /api/live/at {pts:[{t,lat,lon}…], km, s, off}                  → {live}
     POST /api/live/stop {done, lang, tz}                                → {live:null}  done: Finish, else Stop
     GET  /api/live                                                      → {mine, them:[…]}
     GET  /api/live/contacts · POST {email, lang} · POST live/contacts/drop {id} → {contacts, max, picks}
     POST /api/live/picks {to:[handle…], mail:[contact id…]}            → whom live/start {sport} shows it to
   Public, from a letter (rate 'live'):
     GET  /api/live/open, key in x-live-key → {state:'live'|'quiet'|'done'|'stopped'|'gone', …}
     POST /api/live/yes, key in x-live-key → the address says yes to letters from this person
     POST /api/live/out, x-live-key or ?k= (List-Unsubscribe only) → no more letters from this person (also the RFC 8058 one-click List-Unsubscribe-Post)
   Errors: live.consent (403, no yes to the wording), live.off (404), live.none (404), live.to, live.bad, live.mail (400), live.full, live.have, live.out (409). */

import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { profPrefs, profOpen } from './profile.js';
import { sha256Hex, randomHex, uid } from './lib/crypto.js';
import { consentGranted } from './consent.js';

export const LIVE_OPEN = true;      // on: Ivan, 29 Dec 15:31 UTC «Ну, вмикай відразу її», after Fable's third check of the wording
export const LIVE_TRAIL = true;     // the way too, not only the last place (Ivan, 29 Dec: «Місце і шлях»)
export const LIVE_TAKE_H = 24;      // new places are taken this long from Start at most
export const LIVE_KEEP_H = 72;      // no Finish: the last place and the way stay this long after the last signal (Fable check, 29 Dec)
export const LIVE_STUB_H = 24;      // after Finish or Stop: "finished at …", no place, this long
export const LIVE_GAP = 10e3;       // ms: a place closer in time than this to the last one kept adds nothing
export const LIVE_PTS_MAX = 8640;   // a day at one place per 10 s: a bound on the row, not a rule of the sport
export const LIVE_QUIET = 5 * 6e4;  // ms without a place: the map says "last signal at …"
export const LIVE_MAILS = 5;        // addresses of relatives without the app
export const LIVE_MAIL_DAY = 12;    // letters to one address in a day, from all senders together: a bound against flooding someone
export const LIVE_ASK_GAP = 7 * 24; // hours: the same person asks the same address at most this often (Fable check 2, 29 Dec)
const SPORTS = ['run', 'ride', 'walk', 'hike', 'ski'];   // the five the text names
const HOUR = 36e5;

export async function liveTables(env) {
  return once(env, 'live', e => e.DB.batch([
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS family_live (user_id TEXT PRIMARY KEY, family_id TEXT NOT NULL, to_ids TEXT NOT NULL,
      sport TEXT NOT NULL, started_at INTEGER NOT NULL, at INTEGER NOT NULL, km REAL NOT NULL DEFAULT 0, s INTEGER NOT NULL DEFAULT 0,
      pts TEXT NOT NULL DEFAULT '[]', state TEXT NOT NULL DEFAULT 'live', ended_at INTEGER, off INTEGER NOT NULL DEFAULT 0)`),
    e.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_family_live_f ON family_live(family_id)`),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS live_contacts (user_id TEXT NOT NULL, id TEXT NOT NULL, email TEXT NOT NULL,
      created_at INTEGER NOT NULL, ok INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, id))`),
    /* one stable stop key per address and sender, kept past a drop so an old letter still stops; and when we last asked */
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS live_mail (email_hash TEXT NOT NULL, from_id TEXT NOT NULL, out_key TEXT NOT NULL UNIQUE,
      asked_at INTEGER, yes_hash TEXT, PRIMARY KEY (email_hash, from_id))`),
    /* whom the phone shows it to, kept here so the choice needs no state on the phone: family handles and contact ids */
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS live_picks (user_id TEXT PRIMARY KEY, to_h TEXT NOT NULL DEFAULT '[]', mail_ids TEXT NOT NULL DEFAULT '[]', at INTEGER NOT NULL)`),
    /* letters to one address today, from everyone together */
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS live_mail_day (email_hash TEXT PRIMARY KEY, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0)`),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS live_links (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, contact_id TEXT NOT NULL,
      email_hash TEXT NOT NULL, started_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)`),
    e.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_live_links_u ON live_links(user_id)`),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS live_optout (email_hash TEXT NOT NULL, from_id TEXT NOT NULL, at INTEGER NOT NULL,
      PRIMARY KEY (email_hash, from_id))`),
  ]));
}

const famId = (env, userId) => env.DB.prepare('SELECT family_id FROM family_members WHERE user_id = ?1').bind(userId).first();
const mailOk = e => typeof e === 'string' && e.length <= 254 && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e);
const mailHash = e => sha256Hex('live-mail:' + e.trim().toLowerCase());
const keyOk = k => /^[0-9a-f]{48}$/.test(k || '');

/* A place as the phone sends it: rounded to about 1 m, inside the world, between Start and now, within LIVE_TAKE_H. */
function cleanPt(p, start, now) {
  if (!p || typeof p !== 'object') return null;
  const lat = +p.lat, lon = +p.lon, t = Math.round(+p.t);
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || !isFinite(t)) return null;
  if (t < start || t > now + 6e4 || t > start + LIVE_TAKE_H * HOUR) return null;
  return [Math.round(lat * 1e5) / 1e5, Math.round(lon * 1e5) / 1e5, t];
}

/* Everything past its time goes: a running share LIVE_KEEP_H after its last signal, a stub LIVE_STUB_H after its end, the
   links with their row. Called on every route and by the cron (worker/index.js scheduled). */
export async function liveSweep(env, now) {
  await liveTables(env); now = now || Date.now();
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM family_live WHERE (state = 'live' AND at < ?1) OR (state != 'live' AND ended_at < ?2)`)
      .bind(now - LIVE_KEEP_H * HOUR, now - LIVE_STUB_H * HOUR),
    env.DB.prepare(`DELETE FROM live_links WHERE expires_at < ?1 OR NOT EXISTS
      (SELECT 1 FROM family_live f WHERE f.user_id = live_links.user_id AND f.started_at = live_links.started_at)`).bind(now),
    env.DB.prepare('DELETE FROM live_mail_day WHERE day < ?1').bind(new Date(now).toISOString().slice(0, 10)),
  ]);
}

/* What a viewer is told, in the app or from a letter: the state and, only while there is no Finish or Stop, the places. */
function stateOf(r, now) {
  if (r.state === 'done' || r.state === 'stopped') return { state: r.state, ended: r.ended_at };
  const take = now <= r.started_at + LIVE_TAKE_H * HOUR;
  const st = take && now - r.at < LIVE_QUIET && !r.off ? 'live' : 'quiet';
  /* off: the web version said the screen went dark, so a quiet map says that instead of "lost signal or battery" */
  return Object.assign({ state: st, at: r.at }, st === 'quiet' && r.off ? { off: true } : {});
}
function seen(r, now) {
  const st = stateOf(r, now), o = { sport: r.sport, started: r.started_at, km: r.km, s: r.s };
  return Object.assign(o, st, st.state === 'live' || st.state === 'quiet' ? { pts: JSON.parse(r.pts) } : {});
}
function mineOf(r) {
  return r && r.state === 'live' ? { sport: r.sport, started: r.started_at, at: r.at, km: r.km, s: r.s, to: JSON.parse(r.to_ids).length,
    takes: r.started_at + LIVE_TAKE_H * HOUR } : null;
}

/* ---------- the letters ----------
   In the language the sender's app speaks. They name the person and the sport, never a place, and never invite anyone to
   install the app (that would make them advertising: markedsføringsloven § 15). */
const SPORT_WORD = {
  en: { run: 'a run', ride: 'a ride', walk: 'a walk', hike: 'a hike', ski: 'a ski day' },
  uk: { run: 'пробіжка', ride: 'їзда', walk: 'прогулянка', hike: 'похід', ski: 'день на лижах' },
};
/* The notice to the family members picked, one line per kind and how it ended (Ivan, 29 Dec: «Унікальне ж має бути… про
   там хайк чи біг, чи там велосипед»). The name stands in the title; the line never says he or she, and never the place. */
const LIVE_PUSH = {
  go:   { run: ['Out for a run', 'Пробіжка почалася'], ride: ['Out for a ride', 'Велопоїздка почалася'], walk: ['Out for a walk', 'Прогулянка почалася'],
          hike: ['Out on a hike', 'Похід почався'], ski: ['Out on the slopes', 'День на лижах почався'] },
  done: { run: ['Finished the run', 'Пробіжку завершено'], ride: ['Finished the ride', 'Велопоїздку завершено'], walk: ['Finished the walk', 'Прогулянку завершено'],
          hike: ['Finished the hike', 'Похід завершено'], ski: ['Finished the ski day', 'День на лижах завершено'] },
  stopped: ['Stopped sharing their place', 'Показ місця зупинено'],
};
export function livePushLine(kind, sport) {
  const x = kind === 'stopped' ? LIVE_PUSH.stopped : (LIVE_PUSH[kind] || {})[sport];
  return x ? { en: x[0], uk: x[1] } : null;
}
/* To the family members picked, still in the family: at Start, at Finish or Stop. Never throws. */
async function pushOut(env, me, dep, r, kind, origin) {
  if (!dep || !dep.notify || !r) return 0;
  const body = livePushLine(kind, r.sport); if (!body) return 0;
  let n = 0;
  try {
    const { results } = await env.DB.prepare(
      `SELECT m.user_id FROM family_members m WHERE m.family_id = ?1 AND m.user_id != ?2 AND m.user_id IN (SELECT value FROM json_each(?3))`
    ).bind(r.family_id, me.id, r.to_ids).all();
    for (const x of results || []) {
      await dep.notify(env, x.user_id, { kind: 'live', title: me.name || me.handle, body, tag: 'live-' + me.handle, url: '/?open=family' }, origin);
      n++;
    }
  } catch (e) { console.log('live push failed', e && e.message); }
  return n;
}
const LIVE_MAIL = {
  en: {
    subjAsk: n => `${n} would like to show you where they are during a workout`,
    ask: n => `${n} added this address in OVERHUMAN, a training app, so that during a run, ride, walk, hike or ski day they start, you can see where they are now and the way they have come, as a line with the coordinates of the last place, until they finish or stop sharing. Nothing is sent until you say yes.`,
    askRows: [
      ['Who we are', 'OVERHUMAN (overhuman.app) decides how this address is used. Write to hello@overhuman.app. We do this on the ground of legitimate interest (GDPR Art. 6(1)(f)).'],
      ['What we keep', 'This address, and nothing else about you, for as long as the person keeps it or their account exists. It came from them.'],
      ['Letters', 'Resend (USA) carries them for us. Each one has a link to stop them.'],
      ['Your rights', 'You can object, have the address deleted or complain to Datatilsynet or the data protection authority where you live. More at overhuman.app/privacy.html.'],
    ],
    yes: 'Yes, send me these letters',
    subjGo: (n, sp) => `${n} started ${sp}`, subjDone: (n, sp) => `${n} finished ${sp}`, subjStop: n => `${n} stopped sharing`,
    go: n => `You can see where ${n} is now and the way they have come, as a line with the coordinates of the last place, until they finish or stop sharing.`,
    done: (n, at) => `${n} finished at ${at}. Sharing is closed.`,
    stop: (n, at) => `${n} stopped sharing at ${at}. Sharing is closed.`,
    btn: 'Open',
    sos: 'This is not an emergency service. If you are worried, call them; in an emergency call 112.',
    keep: 'Please do not pass this link on: anyone who has it can see where this person is while it works.',
    out: 'Stop letters from this person',
  },
  uk: {
    subjAsk: n => `${n} хоче показувати тобі, де ця людина під час тренування`,
    ask: n => `${n} додає цю адресу в OVERHUMAN, застосунку для тренувань, щоб під час пробіжки, їзди, прогулянки, походу чи дня на лижах тобі було видно, де ця людина зараз і яким шляхом іде: лінію шляху й координати останнього місця, аж до Фінішу чи Стопу. Поки ти не скажеш «так», нічого не надсилається.`,
    askRows: [
      ['Хто ми', 'OVERHUMAN (overhuman.app) вирішує, як використовується ця адреса. Пиши на hello@overhuman.app. Підстава: законний інтерес (GDPR, ст. 6(1)(f)).'],
      ['Що ми зберігаємо', 'Цю адресу і нічого іншого про тебе, доки людина її тримає або доки існує її акаунт. Адресу дала ця людина.'],
      ['Листи', 'Їх доставляє для нас Resend (США). У кожному є посилання, щоб їх зупинити.'],
      ['Твої права', 'Ти можеш заперечити, попросити стерти адресу або поскаржитися в Datatilsynet або орган захисту даних там, де ти живеш. Більше на overhuman.app/privacy.html.'],
    ],
    yes: 'Так, надсилайте мені такі листи',
    subjGo: (n, sp) => `${n} · ${sp} почалася`, subjDone: (n, sp) => `${n} · ${sp} завершилася`, subjStop: n => `${n} · показ зупинено`,
    go: n => `Видно, де ${n} зараз і яким шляхом іде: лінію шляху й координати останнього місця, аж до Фінішу чи Стопу.`,
    done: (n, at) => `${n} · завершено о ${at}. Показ закрито.`,
    stop: (n, at) => `${n} · показ зупинено о ${at}. Показ закрито.`,
    btn: 'Відкрити',
    sos: 'Це не рятувальна служба. Якщо хвилюєшся, подзвони; у біді дзвони 112.',
    keep: 'Будь ласка, не пересилай це посилання: поки воно працює, кожен, у кого воно є, бачить, де ця людина.',
    out: 'Не надсилати мені листів від цієї людини',
  },
};
const langOf = l => l === 'uk' ? 'uk' : 'en';
function hhmm(t, lang, tz) {
  try { return new Date(t).toLocaleTimeString(lang === 'uk' ? 'uk-UA' : 'en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz || 'Europe/Oslo' }); }
  catch (e) { return new Date(t).toISOString().slice(11, 16); }
}

/* A letter to one contact: the address's count for today (all senders) checked and raised, and the one stable stop key of
   this address and sender in the letter and in List-Unsubscribe. */
async function stopKey(env, eh, fromId) {
  const r = await env.DB.prepare('SELECT out_key FROM live_mail WHERE email_hash = ?1 AND from_id = ?2').bind(eh, fromId).first();
  if (r) return r.out_key;
  const k = randomHex(24);
  await env.DB.prepare('INSERT INTO live_mail (email_hash, from_id, out_key, asked_at) VALUES (?1, ?2, ?3, NULL) ON CONFLICT DO NOTHING').bind(eh, fromId, k).run();
  return (await env.DB.prepare('SELECT out_key FROM live_mail WHERE email_hash = ?1 AND from_id = ?2').bind(eh, fromId).first()).out_key;
}
async function letterTo(env, dep, me, c, origin, subject, html0, now) {
  const day = new Date(now).toISOString().slice(0, 10), eh = await mailHash(c.email);
  const row = await env.DB.prepare('SELECT day, n FROM live_mail_day WHERE email_hash = ?1').bind(eh).first();
  const n = row && row.day === day ? row.n : 0;
  if (n >= LIVE_MAIL_DAY) return false;
  await env.DB.prepare(`INSERT INTO live_mail_day (email_hash, day, n) VALUES (?1, ?2, ?3)
    ON CONFLICT(email_hash) DO UPDATE SET day = ?2, n = ?3`).bind(eh, day, n + 1).run();
  const outK = await stopKey(env, eh, me.id);
  const html = html0(origin + '/live.html#out=' + outK);
  return !!(await dep.send(env, c.email, subject, html, {
    'List-Unsubscribe': `<${origin}/api/live/out?k=${outK}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }));
}

async function askOne(env, dep, me, c, lang, origin, now) {
  if (!dep || !dep.send) return false;
  const L = LIVE_MAIL[lang], who = me.name || me.handle, okK = randomHex(24), eh = await mailHash(c.email);
  /* added, dropped and added again: still one asking letter a week */
  await stopKey(env, eh, me.id);
  const m = await env.DB.prepare('SELECT asked_at FROM live_mail WHERE email_hash = ?1 AND from_id = ?2').bind(eh, me.id).first();
  if (m && m.asked_at && now - m.asked_at < LIVE_ASK_GAP * HOUR) return false;
  /* the yes key lives with the address and sender too, so the first letter's yes still works after a drop and add */
  await env.DB.prepare('UPDATE live_mail SET asked_at = ?3, yes_hash = ?4 WHERE email_hash = ?1 AND from_id = ?2').bind(eh, me.id, now, await sha256Hex('live-yes:' + okK)).run();
  return letterTo(env, dep, me, c, origin, L.subjAsk(who), out => dep.letter({ lang, heading: L.subjAsk(who), lead: L.ask(who),
    rows: L.askRows.concat([[L.out, out]]), button: { href: origin + '/live.html#yes=' + okK, label: L.yes }, foot: L.sos }), now);
}

/* Letters at Start (with a link each) and at Finish or Stop (none): only to confirmed addresses that have not said stop. */
async function mailOut(env, me, dep, lang, contacts, kind, r, now, origin, tz) {
  const res = { sent: 0, waiting: 0, stopped: 0 };
  if (!contacts.length || !dep || !dep.send) return res;
  const L = LIVE_MAIL[lang], sp = SPORT_WORD[lang][r.sport], who = me.name || me.handle;
  for (const c of contacts) {
    const eh = await mailHash(c.email);
    if (await env.DB.prepare('SELECT 1 FROM live_optout WHERE email_hash = ?1 AND from_id = ?2').bind(eh, me.id).first()) { res.stopped++; continue; }
    if (!c.ok) { res.waiting++; continue; }
    let html0;
    if (kind === 'go') {
      const k = randomHex(24);
      await env.DB.prepare('INSERT INTO live_links (token_hash, user_id, contact_id, email_hash, started_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
        .bind(await sha256Hex('live:' + k), me.id, c.id, eh, r.started_at, r.started_at + (LIVE_TAKE_H + LIVE_KEEP_H) * HOUR).run();
      html0 = out => dep.letter({ lang, heading: L.subjGo(who, sp), lead: L.go(who), button: { href: origin + '/live.html#k=' + k, label: L.btn },
        rows: [[L.out, out]], foot: L.keep + ' ' + L.sos });
    } else {
      const at = hhmm(now, lang, tz);
      html0 = out => dep.letter({ lang, heading: kind === 'done' ? L.subjDone(who, sp) : L.subjStop(who),
        lead: kind === 'done' ? L.done(who, at) : L.stop(who, at), rows: [[L.out, out]] });
    }
    const subj = kind === 'go' ? L.subjGo(who, sp) : kind === 'done' ? L.subjDone(who, sp) : L.subjStop(who);
    if (await letterTo(env, dep, me, c, origin, subj, html0, now)) res.sent++;
  }
  return res;
}

async function contactsOf(env, me) {
  const { results } = await env.DB.prepare('SELECT id, email, ok FROM live_contacts WHERE user_id = ?1 ORDER BY created_at').bind(me.id).all();
  const out = [];
  for (const c of results || []) {
    const st = await env.DB.prepare('SELECT 1 FROM live_optout WHERE from_id = ?1 AND email_hash = ?2').bind(me.id, await mailHash(c.email)).first();
    out.push({ id: c.id, email: c.email, state: st ? 'out' : c.ok ? 'ok' : 'wait' });   // the sharer is told when someone stopped
  }
  const pk = await env.DB.prepare('SELECT to_h, mail_ids FROM live_picks WHERE user_id = ?1').bind(me.id).first();
  return { contacts: out, max: LIVE_MAILS, picks: pk ? { to: JSON.parse(pk.to_h), mail: JSON.parse(pk.mail_ids) } : { to: [], mail: [] } };
}

/* ---------- a relative without the app, from a letter: no account ---------- */
export async function liveOpen(env, url, method, req) {
  if (!LIVE_OPEN && !env.LIVE_TEST) return fail('live.off', 404);
  const now = Date.now(); await liveSweep(env, now);
  const p = url.pathname.replace(/^\/api\//, '');
  /* the key comes in a header, so request logs never hold it; only the mail's own List-Unsubscribe stop has it in the address,
     and that key opens no place */
  const hk = req && req.headers && req.headers.get('x-live-key') || '';
  const k = hk || (p === 'live/out' ? url.searchParams.get('k') || '' : '');
  const H = { 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex' };
  if (p === 'live/open' && method === 'GET') {
    if (!keyOk(k)) return json({ state: 'gone' }, 200, H);
    const l = await env.DB.prepare('SELECT * FROM live_links WHERE token_hash = ?1').bind(await sha256Hex('live:' + k)).first();
    const r = l && await env.DB.prepare('SELECT f.*, u.name, u.handle FROM family_live f JOIN users u ON u.id = f.user_id WHERE f.user_id = ?1 AND f.started_at = ?2')
      .bind(l.user_id, l.started_at).first();
    if (!r) return json({ state: 'gone' }, 200, H);
    return json(Object.assign({ name: r.name || r.handle }, seen(r, now)), 200, H);
  }
  if ((p === 'live/out' || p === 'live/yes') && method === 'POST') {
    if (!keyOk(k)) return json({ state: 'unknown' }, 404, H);
    if (p === 'live/yes') {
      const y = await env.DB.prepare('SELECT email_hash, from_id FROM live_mail WHERE yes_hash = ?1').bind(await sha256Hex('live-yes:' + k)).first();
      const { results: cs } = y ? await env.DB.prepare('SELECT id, email FROM live_contacts WHERE user_id = ?1').bind(y.from_id).all() : { results: [] };
      let c = null; for (const x of cs || []) if (await mailHash(x.email) === y.email_hash) c = x;
      if (!c) return json({ state: 'unknown' }, 404, H);      // honest: the address was removed, or the key never was
      await env.DB.prepare('UPDATE live_contacts SET ok = 1 WHERE user_id = ?1 AND id = ?2').bind(y.from_id, c.id).run();
      return json({ yes: true }, 200, H);
    }
    const m = await env.DB.prepare('SELECT email_hash, from_id FROM live_mail WHERE out_key = ?1').bind(k).first();
    if (!m) return json({ state: 'unknown' }, 404, H);
    await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO live_optout (email_hash, from_id, at) VALUES (?1, ?2, ?3)').bind(m.email_hash, m.from_id, now),
      env.DB.prepare('DELETE FROM live_links WHERE email_hash = ?1 AND user_id = ?2').bind(m.email_hash, m.from_id)]);
    return json({ out: true }, 200, H);
  }
  return fail('live.bad', 400);
}

/* ---------- the person sharing, and family members in the app ---------- */
export async function liveRoute(env, me, p, method, body, url, dep) {
  if (p !== 'live' && p.indexOf('live/') !== 0) return null;
  if (!LIVE_OPEN && !env.LIVE_TEST) return fail('live.off', 404);
  const now = Date.now(); body = body || {};
  await liveSweep(env, now);
  const origin = url && url.origin || 'https://overhuman.app', lang = langOf(body.lang);
  const own = () => env.DB.prepare('SELECT * FROM family_live WHERE user_id = ?1').bind(me.id).first();

  if (p === 'live/picks' && method === 'POST') {
    const ids = a => Array.isArray(a) ? [...new Set(a.filter(h => typeof h === 'string' && h.length <= 64))].slice(0, 5) : [];
    await env.DB.prepare(`INSERT INTO live_picks (user_id, to_h, mail_ids, at) VALUES (?1, ?2, ?3, ?4)
      ON CONFLICT(user_id) DO UPDATE SET to_h = ?2, mail_ids = ?3, at = ?4`).bind(me.id, JSON.stringify(ids(body.to)), JSON.stringify(ids(body.mail)), now).run();
    return json(await contactsOf(env, me));
  }
  if (p === 'live/start' && method === 'POST') {
    const sport = SPORTS.indexOf(body.sport) >= 0 ? body.sport : null; if (!sport) return fail('live.bad', 400);
    /* the person's own yes to the wording, kept with its version (GDPR Art. 7(1)); a no or none, and nothing starts */
    if (!await consentGranted(env, me.id, 'live')) return fail('live.consent', 403);
    const f = await famId(env, me.id) || { family_id: '' };
    /* no list in the call: the people picked last time (live/picks), still in the family and still on the list */
    if (!Array.isArray(body.to) && !Array.isArray(body.mail)) {
      const pk = await env.DB.prepare('SELECT to_h, mail_ids FROM live_picks WHERE user_id = ?1').bind(me.id).first();
      const fam = (await env.DB.prepare('SELECT u.handle FROM users u JOIN family_members m ON m.user_id = u.id WHERE m.family_id = ?1 AND u.id != ?2')
        .bind(f.family_id, me.id).all()).results || [];
      const mine = (await env.DB.prepare('SELECT id FROM live_contacts WHERE user_id = ?1').bind(me.id).all()).results || [];
      body.to = pk ? JSON.parse(pk.to_h).filter(h => fam.some(x => x.handle === h)) : [];
      body.mail = pk ? JSON.parse(pk.mail_ids).filter(i => mine.some(x => x.id === i)) : [];
    }
    const handles = Array.isArray(body.to) ? [...new Set(body.to.filter(h => typeof h === 'string'))].slice(0, 5) : [];
    const mailIds = Array.isArray(body.mail) ? [...new Set(body.mail.filter(h => typeof h === 'string'))].slice(0, LIVE_MAILS) : [];
    if (!handles.length && !mailIds.length) return fail('live.to', 400);
    const { results } = await env.DB.prepare(
      `SELECT u.id FROM users u JOIN family_members m ON m.user_id = u.id
       WHERE m.family_id = ?1 AND u.id != ?2 AND u.handle IN (SELECT value FROM json_each(?3))`
    ).bind(f.family_id, me.id, JSON.stringify(handles)).all();
    if ((results || []).length !== handles.length) return fail('live.to', 400);
    const { results: contacts } = await env.DB.prepare(
      'SELECT id, email, ok FROM live_contacts WHERE user_id = ?1 AND id IN (SELECT value FROM json_each(?2))').bind(me.id, JSON.stringify(mailIds)).all();
    if ((contacts || []).length !== mailIds.length) return fail('live.to', 400);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM live_links WHERE user_id = ?1').bind(me.id),
      env.DB.prepare(
        `INSERT INTO family_live (user_id, family_id, to_ids, sport, started_at, at, km, s, pts, state, ended_at) VALUES (?1, ?2, ?3, ?4, ?5, ?5, 0, 0, '[]', 'live', NULL)
         ON CONFLICT(user_id) DO UPDATE SET family_id = ?2, to_ids = ?3, sport = ?4, started_at = ?5, at = ?5, km = 0, s = 0, pts = '[]', state = 'live', ended_at = NULL, off = 0`
      ).bind(me.id, f.family_id, JSON.stringify((results || []).map(r => r.id)), sport, now),
    ]);
    const r = await own();
    const res = await mailOut(env, me, dep, lang, contacts || [], 'go', r, now, origin);
    await pushOut(env, me, dep, r, 'go', origin);
    return json(Object.assign({ live: mineOf(r) }, res));
  }

  if (p === 'live/at' && method === 'POST') {
    const r = await own(); if (!r || r.state !== 'live') return fail('live.none', 404);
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
    const s = isFinite(+body.s) && +body.s >= 0 ? Math.min(Math.round(+body.s), LIVE_TAKE_H * 3600) : r.s;
    /* the last signal is the last place taken: a call after LIVE_TAKE_H moves nothing */
    const at = got.length ? now : r.at;
    /* {off: true} from the web version when the page is hidden; any new place clears it */
    const off = got.length ? 0 : body.off === true ? 1 : body.off === false ? 0 : r.off || 0;
    await env.DB.prepare('UPDATE family_live SET pts = ?2, at = ?3, km = ?4, s = ?5, off = ?6 WHERE user_id = ?1')
      .bind(me.id, JSON.stringify(pts), at, Math.round(km * 1000) / 1000, s, off).run();
    return json({ live: mineOf(await own()) });
  }

  if (p === 'live/contacts' && method === 'GET') return json(await contactsOf(env, me));
  if (p === 'live/contacts' && method === 'POST') {
    const e = typeof body.email === 'string' ? body.email.trim() : '';
    if (!mailOk(e)) return fail('live.mail', 400);
    const have = (await env.DB.prepare('SELECT email FROM live_contacts WHERE user_id = ?1').bind(me.id).all()).results || [];
    if (have.some(x => x.email.toLowerCase() === e.toLowerCase())) return fail('live.have', 409);
    if (have.length >= LIVE_MAILS) return fail('live.full', 409);
    /* someone who said stop is not asked again by the same person */
    if (await env.DB.prepare('SELECT 1 FROM live_optout WHERE email_hash = ?1 AND from_id = ?2').bind(await mailHash(e), me.id).first()) return fail('live.out', 409);
    const c = { id: uid(), email: e };
    /* the address only: a name beside it stays on the phone */
    await env.DB.prepare('INSERT INTO live_contacts (user_id, id, email, created_at) VALUES (?1, ?2, ?3, ?4)').bind(me.id, c.id, e, now).run();
    await askOne(env, dep, me, c, lang, origin, now);
    return json(await contactsOf(env, me));
  }
  if (p === 'live/contacts/drop' && method === 'POST') {
    const id = String(body.id || '');
    await env.DB.batch([env.DB.prepare('DELETE FROM live_contacts WHERE user_id = ?1 AND id = ?2').bind(me.id, id),
      env.DB.prepare('DELETE FROM live_links WHERE user_id = ?1 AND contact_id = ?2').bind(me.id, id)]);
    return json(await contactsOf(env, me));
  }

  if (p === 'live/stop' && method === 'POST') {
    const r = await own();
    if (r && r.state === 'live') {
      const { results } = await env.DB.prepare(
        'SELECT c.id, c.email, c.ok FROM live_links l JOIN live_contacts c ON c.user_id = l.user_id AND c.id = l.contact_id WHERE l.user_id = ?1 AND l.started_at = ?2'
      ).bind(me.id, r.started_at).all();
      const kind = body.done ? 'done' : 'stopped';
      /* the places go at once; a stub says how it ended */
      await env.DB.prepare(`UPDATE family_live SET pts = '[]', state = ?2, ended_at = ?3 WHERE user_id = ?1`).bind(me.id, kind, now).run();
      await mailOut(env, me, dep, lang, results || [], kind, r, now, origin, typeof body.tz === 'string' ? body.tz : '');
      await pushOut(env, me, dep, r, kind, origin);
    }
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
      them = rows.map(r => Object.assign({ handle: r.handle, name: r.name || r.handle,
        ava: r.ava != null && profOpen(pref[r.user_id], 'photo') ? r.ava : null }, seen(r, now)));
    }
    return json({ mine: mineOf(await own()), them });
  }

  return fail('live.bad', 400);
}
