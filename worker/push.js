/* OVERHUMAN — Web Push, with nothing to set up.
   A message, a friend request or an invitation reaches the phone even when the
   app is closed. Standard Web Push (RFC 8030), payload encrypted to the
   subscription (RFC 8291, aes128gcm) and signed with VAPID (RFC 8292), all in
   WebCrypto, so no library and no third party sees the text.

   The VAPID key pair is made on first use and kept in D1, and both tables are
   created on first use too: a deploy needs no secret and no migration. The
   private key never leaves the database; the public one is handed to the app
   so the browser can tie the subscription to this server.

   A push that comes back 404/410 means the phone dropped the subscription
   (app removed, permission withdrawn): the row is deleted, nothing retried. */
import { ageGate } from './age.js';
import { once } from './lib/db.js';
import { recs } from './input.js';

const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ub64u = s => {
  s = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  s += '='.repeat((4 - s.length % 4) % 4);
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
};
const cat = (...a) => {
  const out = new Uint8Array(a.reduce((n, x) => n + x.length, 0));
  let o = 0; for (const x of a) { out.set(x, o); o += x.length; }
  return out;
};

export async function pushTables(env) {
  return once(env, 'push:pushTables', async env => {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS push_subs (
      endpoint TEXT PRIMARY KEY, user_id TEXT NOT NULL, p256dh TEXT NOT NULL,
      auth TEXT NOT NULL, created_at INTEGER NOT NULL)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_push_user ON push_subs(user_id)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS push_vapid (
      id INTEGER PRIMARY KEY, jwk TEXT NOT NULL, pub TEXT NOT NULL)`),
    /* The language a person reads the app in. A push is written on the
       server, long after the page that knew the language has closed. */
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS push_prefs (
      user_id TEXT PRIMARY KEY, lang TEXT NOT NULL)`),
    /* Which kinds the person turned off, and their quiet hours. */
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS push_settings (
      user_id TEXT PRIMARY KEY, off TEXT NOT NULL DEFAULT '[]', q_on INTEGER NOT NULL DEFAULT 0,
      q_from INTEGER NOT NULL DEFAULT 22, q_to INTEGER NOT NULL DEFAULT 8, tz TEXT NOT NULL DEFAULT 'UTC')`),
  ]);
  });
}

async function vapid(env) {
  await pushTables(env);
  let row = await env.DB.prepare('SELECT jwk, pub FROM push_vapid WHERE id = 1').first();
  if (!row) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const jwk = JSON.stringify(await crypto.subtle.exportKey('jwk', kp.privateKey));
    const pub = b64u(await crypto.subtle.exportKey('raw', kp.publicKey));
    /* Two first requests at once: the second insert is ignored and both read
       back whichever won, so there is only ever one key. */
    await env.DB.prepare('INSERT OR IGNORE INTO push_vapid (id, jwk, pub) VALUES (1, ?1, ?2)').bind(jwk, pub).run();
    row = await env.DB.prepare('SELECT jwk, pub FROM push_vapid WHERE id = 1').first();
  }
  const key = await crypto.subtle.importKey('jwk', JSON.parse(row.jwk), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return { key, pub: row.pub };
}

export async function vapidPublic(env) { return (await vapid(env)).pub; }

/* The "sub" claim is a way for a push service to reach the sender. The app's
   own address does; PUSH_CONTACT (a var) can name a mailbox instead. */
async function vapidHeader(env, endpoint, origin) {
  const v = await vapid(env);
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: env.PUSH_CONTACT || origin || 'https://overhuman.app',
  })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, v.key, enc.encode(head + '.' + body));
  return 'vapid t=' + head + '.' + body + '.' + b64u(sig) + ', k=' + v.pub;
}

async function hkdf(salt, ikm, info, bytes) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bytes * 8));
}

/* RFC 8291: one record, aes128gcm. */
async function encrypt(sub, payload) {
  const uaPub = ub64u(sub.p256dh), auth = ub64u(sub.auth);
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const ua = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: ua }, eph.privateKey, 256));
  const prk = await hkdf(auth, shared, cat(enc.encode('WebPush: info\0'), uaPub, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, prk, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, prk, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key,
    cat(enc.encode(payload), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]);            // record size 4096
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}

/* Text written by the app, in both languages: L('Час замірів', 'Time to measure').
   Whatever a person typed (a chat message, a name) stays a plain string. */
export const L = (uk, en) => ({ uk, en });
/* A name the app sends in both languages ({uk,en}), or one the person typed
   (a plain string, the same in both). Anything else becomes ''. */
function nameIn(v, n) {
  if (v && typeof v === 'object') return { uk: String(v.uk || v.en || '').slice(0, n), en: String(v.en || v.uk || '').slice(0, n) };
  return String(v || '').slice(0, n);
}
const pick = (v, lang) => (v && typeof v === 'object' ? (v[lang] || v.uk || v.en || '') : (v || ''));
/* A list of names as one {uk,en} line, each name in its own language. */
const namesL = (names) => L(names.map(x => pick(x, 'uk')).join(', '), names.map(x => pick(x, 'en')).join(', '));
const LANGS = ['uk', 'en'];
export async function userLang(env, userId) {
  await pushTables(env);
  const r = await env.DB.prepare('SELECT lang FROM push_prefs WHERE user_id = ?1').bind(userId).first();
  return r && LANGS.includes(r.lang) ? r.lang : 'uk';
}
export async function saveLang(env, userId, lang) {
  if (!LANGS.includes(lang)) return false;
  await pushTables(env);
  await env.DB.prepare('INSERT INTO push_prefs (user_id, lang) VALUES (?1, ?2) ON CONFLICT(user_id) DO UPDATE SET lang = ?2')
    .bind(userId, lang).run();
  return true;
}
/* Pure, for the tests: every {uk,en} field becomes the reader's string. */
function localize(msg, lang) {
  const out = {};
  for (const [k, v] of Object.entries(msg || {}))
    out[k] = v && typeof v === 'object' && 'uk' in v ? (v[lang] || v.uk) : v;
  return out;
}

/* ---------- what the person wants ----------
   Each push has a kind; kinds are grouped the way the settings screen shows
   them. Supplements and measurements are switched on and off where they are
   set up (their own on_ flag above), so only these four can be muted here. */
const CAT = { rest: 'rest', msg: 'msg', request: 'friends', friend: 'friends', invite: 'invite', invsoon: 'invsoon' };
const MUTABLE = ['rest', 'msg', 'friends', 'invite', 'invsoon'];
export async function saveSettings(env, userId, b) {
  await pushTables(env);
  const off = (Array.isArray(b.off) ? b.off : []).filter(k => MUTABLE.includes(k));
  const q = b.quiet || {};
  const hr = (v, d) => Number.isInteger(+v) && +v >= 0 && +v <= 23 ? +v : d;
  let tz = String(b.tz || 'UTC').slice(0, 64);
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); } catch (e) { tz = 'UTC'; }
  await env.DB.prepare(`INSERT INTO push_settings (user_id,off,q_on,q_from,q_to,tz) VALUES (?1,?2,?3,?4,?5,?6)
    ON CONFLICT(user_id) DO UPDATE SET off=?2, q_on=?3, q_from=?4, q_to=?5, tz=?6`)
    .bind(userId, JSON.stringify(off), q.on ? 1 : 0, hr(q.from, 22), hr(q.to, 8), tz).run();
  return true;
}
/* Pure, for the tests. 22→8 wraps past midnight; from = to means never. */
function inQuiet(from, to, hour) {
  if (from === to) return false;
  return from < to ? hour >= from && hour < to : hour >= from || hour < to;
}
/* 'drop' | 'quiet' | 'send'. Quiet hours do not drop anything: the push
   arrives without sound and waits on the lock screen. The end of a rest the
   person started themselves always rings. */
function gate(st, kind, hour) {
  if (!st) return 'send';
  let off = []; try { off = JSON.parse(st.off || '[]'); } catch (e) {}
  if (CAT[kind] && off.includes(CAT[kind])) return 'drop';
  if (st.q_on && kind !== 'rest' && inQuiet(st.q_from, st.q_to, hour)) return 'quiet';
  return 'send';
}

/* Sends to every device the person has subscribed. Never throws: a push that
   fails must not fail the message or request that caused it. */
export async function notify(env, userId, msg, origin) {
  try {
    await pushTables(env);
    const { results } = await env.DB.prepare('SELECT * FROM push_subs WHERE user_id = ?1').bind(userId).all();
    if (!results || !results.length) return;
    if (await ageGate(env, userId) === 'age.under18') return;       // 18 and over: the app is stopped, so it does not call
    const st = await env.DB.prepare('SELECT * FROM push_settings WHERE user_id = ?1').bind(userId).first();
    let hour = 12; try { if (st) hour = localNow(st.tz).hour; } catch (e) {}
    const g = gate(st, msg.kind, hour);
    if (g === 'drop') return;
    const out = localize(msg, await userLang(env, userId));
    if (g === 'quiet') out.quiet = true;
    const payload = JSON.stringify(out).slice(0, 3000);
    await Promise.all(results.filter(s => pushEndpointOk(s.endpoint)).map(async s => {
      try {
        const r = await fetch(s.endpoint, {
          method: 'POST',
          /* A push service that hangs must not hold the reminder run (rule 2: every outside call has a deadline). */
          signal: AbortSignal.timeout(10000),
          headers: {
            authorization: await vapidHeader(env, s.endpoint, origin),
            'content-encoding': 'aes128gcm',
            'content-type': 'application/octet-stream',
            ttl: '86400', urgency: 'high',
            ...(msg.tag ? { topic: String(msg.tag).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) } : {}),
          },
          body: await encrypt(s, payload),
        });
        if (r.status === 404 || r.status === 410)
          await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?1').bind(s.endpoint).run();
      } catch (e) { console.log('push failed', e && e.message); }
    }));
  } catch (e) { console.log('notify failed', e && e.message); }
}

/* Where a subscription may point. A push is a POST, signed with this app's
   VAPID key, to whatever endpoint was stored — so an endpoint is accepted only
   on the browsers' own push services, never an arbitrary https address (the
   Worker would otherwise post signed requests anywhere it was told to). */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,                    // Chrome, Edge, Android
  /^updates\.push\.services\.mozilla\.com$/,  // Firefox
  /^web\.push\.apple\.com$/,                   // Safari, iOS home-screen apps
  /^[a-z0-9-]+\.notify\.windows\.com$/,         // legacy Edge (WNS)
];
export function pushEndpointOk(ep) {
  if (typeof ep !== 'string' || ep.length > 1024) return false;
  let u; try { u = new URL(ep); } catch (e) { return false; }
  return u.protocol === 'https:' && !u.port && !u.username && !u.password && PUSH_HOSTS.some(h => h.test(u.hostname));
}
/* The keys are fixed-size: p256dh is a 65-byte P-256 point, auth 16 bytes,
   both base64url. Anything else cannot encrypt a push. */
const b64uLen = (s, n) => typeof s === 'string' && /^[A-Za-z0-9_-]+={0,2}$/.test(s) &&
  Math.floor(s.replace(/=+$/, '').length * 3 / 4) === n;

/* Save this device's subscription for this person. Returns 'ok', 'bad' (not a
   push service, or broken keys) or 'taken' (the endpoint belongs to another
   account: it is not handed over — the client starts a fresh subscription,
   which gets a new endpoint). */
export async function saveSub(env, userId, sub) {
  await pushTables(env);
  const ep = sub && sub.endpoint, k = (sub && sub.keys) || {};
  if (!pushEndpointOk(ep) || !b64uLen(k.p256dh, 65) || !b64uLen(k.auth, 16)) return 'bad';
  const r = await env.DB.prepare(`INSERT INTO push_subs (endpoint,user_id,p256dh,auth,created_at) VALUES (?1,?2,?3,?4,?5)
    ON CONFLICT(endpoint) DO UPDATE SET p256dh=?3, auth=?4 WHERE push_subs.user_id = ?2`)
    .bind(ep, userId, k.p256dh, k.auth, Date.now()).run();
  return r && r.meta && r.meta.changes ? 'ok' : 'taken';
}

export async function dropSub(env, userId, endpoint) {
  await pushTables(env);
  await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?1 AND user_id = ?2').bind(String(endpoint || ''), userId).run();
}

/* ---------- reminders ----------
   The measurement check-in. The app tells the server the due date, the hour
   and the time zone; a cron every hour sends the push at that local hour on
   the due day, twice more that day four hours apart, then once a day for two
   more days — five at most — and stops as soon as the app reports a new due
   date (which it does when the tape is written). Quiet between 22:00 and 8:00. */
async function remindTables(env) {
  return once(env, 'push:remindTables', async env => {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS reminders (
    user_id TEXT NOT NULL, kind TEXT NOT NULL, on_ INTEGER NOT NULL, due TEXT NOT NULL,
    hour INTEGER NOT NULL, tz TEXT NOT NULL, sends INTEGER NOT NULL DEFAULT 0, last_sent INTEGER,
    PRIMARY KEY (user_id, kind))`).run();
  });
}
const REMIND_MAX = 5;
export async function saveReminder(env, userId, b) {
  await remindTables(env);
  const kind = b.kind === 'measure' ? 'measure' : null;
  if (!kind || !/^\d{4}-\d\d-\d\d$/.test(String(b.due || ''))) return false;
  let tz = String(b.tz || 'UTC').slice(0, 64);
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); } catch (e) { tz = 'UTC'; }
  const hour = Math.max(6, Math.min(21, Math.round(+b.hour || 9)));
  const cur = await env.DB.prepare('SELECT due FROM reminders WHERE user_id=?1 AND kind=?2').bind(userId, kind).first();
  /* A new due date starts a new round; the same one keeps its count. */
  const reset = !cur || cur.due !== b.due;
  await env.DB.prepare(`INSERT INTO reminders (user_id,kind,on_,due,hour,tz,sends,last_sent) VALUES (?1,?2,?3,?4,?5,?6,0,NULL)
    ON CONFLICT(user_id,kind) DO UPDATE SET on_=?3, due=?4, hour=?5, tz=?6` + (reset ? ', sends=0, last_sent=NULL' : ''))
    .bind(userId, kind, b.on ? 1 : 0, b.due, hour, tz).run();
  return true;
}
function localNow(tz, at) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(at ? new Date(at) : new Date()).map(x => [x.type, x.value]));
  return { date: p.year + '-' + p.month + '-' + p.day, hour: +p.hour, minute: +p.minute };
}
const measureMsg = (sends) => ({
  kind: 'measure', title: sends ? L('Заміри ще чекають', 'Measurements are still waiting') : L('Час замірів', 'Time to measure'),
  body: L('Сантиметр і три фото — дві хвилини.', 'A tape and three photos — two minutes.'), tag: 'measure', url: '/?open=measure',
});
/* Whether this hour is one to send in. Pure, so it can be tested. */
function remindNow(r, L, now) {
  if (!r.on_ || r.sends >= REMIND_MAX) return false;
  if (L.date < r.due || L.hour < Math.max(8, r.hour) || L.hour >= 22) return false;
  const gap = r.sends < 3 ? 4 * 3600e3 - 5 * 60e3 : 20 * 3600e3;
  if (r.last_sent && now - r.last_sent < gap) return false;
  /* The round is over when the due day is more than two days behind. */
  return Math.round((Date.parse(L.date) - Date.parse(r.due)) / 864e5) <= 2;
}
/* ref quinvrabriushncpgw */
export async function runReminders(env, origin) {
  await remindTables(env);
  const { results } = await env.DB.prepare('SELECT * FROM reminders WHERE on_=1 AND sends<?1').bind(REMIND_MAX).all();
  const now = Date.now();
  for (const r of results || []) {
    let Ln; try { Ln = localNow(r.tz); } catch (e) { continue; }
    if (!remindNow(r, Ln, now)) continue;
    await notify(env, r.user_id, measureMsg(r.sends), origin);
    await env.DB.prepare('UPDATE reminders SET sends=sends+1, last_sent=?1 WHERE user_id=?2 AND kind=?3').bind(now, r.user_id, r.kind).run();
  }
}

/* ---------- supplements ----------
   The app sends the next 35 days of its plan (an older one: seven), each item already on the
   days it is due and marked when taken. Every five minutes the cron
   sends what is due in the person's own time zone: at its time, and again if it
   is still not ticked: once more an hour later, or as the entry says (rep). Items at the same minute go
   out as one notification.
   What a person takes is health data, and a notification is read on a locked
   phone by whoever is near: it names nothing until the person asks for the
   names (body.names, their own switch, off at first). Without it no name is
   even stored; an item says `show` only when it was sent with that yes, so a
   plan saved before the switch existed stays nameless too. */
async function suppTables(env) {
  return once(env, 'push:suppTables', async env => {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS supp_plans (
    user_id TEXT PRIMARY KEY, on_ INTEGER NOT NULL, tz TEXT NOT NULL, items TEXT NOT NULL, sent TEXT NOT NULL DEFAULT '{}')`).run();
  });
}
/* More doses than this are refused, never cut: a plan cut short is a reminder that
   does not come and nobody is told. The app ends its plan at a whole day before it. */
const SUPP_ITEMS_MAX = 2000;
/* The cron reads every plan every five minutes, so a dose at the same hour on
   many days is one record: its first day, and in `days` a 1 for each day from it on
   which it is due. A dose of one day is written as it always was, and reads the same. */
const dayNo = d => Math.round(Date.parse(d + 'T00:00:00Z') / 864e5);
function foldDays(items) {
  const out = [], open = new Map();
  for (const x of [...items].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))) {
    const k = JSON.stringify({ ...x, date: 0 }), g = open.get(k), n = g ? dayNo(x.date) - dayNo(g.date) : NaN;
    if (n === 0) continue;
    if (n > 0 && n < 400) { g.days = (g.days || '1').padEnd(n, '0') + '1'; continue; }
    const r = { ...x }; open.set(k, r); out.push(r);
  }
  return out;
}
const onDay = (x, d) => x.date === d || (typeof x.days === 'string' && x.days[dayNo(d) - dayNo(x.date)] === '1');
export async function saveSupps(env, userId, b) {
  if (b.on && Array.isArray(b.items) && b.items.length > SUPP_ITEMS_MAX) return false;
  await suppTables(env);
  let tz = String(b.tz || 'UTC').slice(0, 64);
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); } catch (e) { tz = 'UTC'; }
  /* Turned off, the reminder keeps nothing: neither the names nor the times. */
  const items = !b.on ? [] : recs(b.items, SUPP_ITEMS_MAX).filter(x =>
    /^\d{4}-\d\d-\d\d$/.test(x.date) && /^\d\d:\d\d$/.test(x.time)).map(x => ({
      date: x.date, time: x.time, taken: !!x.taken,
      ...(repOf(x.rep) ? { rep: repOf(x.rep) } : {}),
      /* `show: false` is one entry the person keeps nameless while others are named: it is a time and nothing that says
         which entry it is. */
      ...(b.names === true && x.show !== false ? { id: String(x.id).slice(0, 40), name: nameIn(x.name, 40), show: true } : {}) }));
  await env.DB.prepare(`INSERT INTO supp_plans (user_id,on_,tz,items,sent) VALUES (?1,?2,?3,?4,'{}')
    ON CONFLICT(user_id) DO UPDATE SET on_=?2, tz=?3, items=?4, sent=CASE WHEN ?2=1 THEN supp_plans.sent ELSE '{}' END`).bind(userId, b.on ? 1 : 0, tz, JSON.stringify(foldDays(items))).run();
  return true;
}
/* When a dose is said again if nobody ticked it: [minutes, how many times], never more than twice. */
function repOf(v) {
  if (!Array.isArray(v)) return null;
  const m = Math.round(+v[0]), n = Math.round(+v[1]);
  return m >= 10 && m <= 60 && n >= 0 && n <= 2 ? [m, n] : null;
}
const minOf = t => { const m = /^(\d\d):(\d\d)$/.exec(t || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; };
/* Which items to send now: not taken, at their time and again as their own rule
   says (an hour later, once, when they have none), not sent for that slot yet.
   A dose of late evening may be said again after midnight, so yesterday's are
   read too. P is the same clock 25 minutes ago: when it was put forward in
   between, the last word of a dose from the skipped hour still comes. Pure,
   for the tests. */
const dayOf = n => new Date(n * 864e5).toISOString().slice(0, 10);
function suppDueNow(items, sent, L, P) {
  /* A dose is known by its entry when it goes with its name and by its hour when it goes without. When that changes during
     the day (names switched on or off, an app of an earlier version sent the plan), what was said under the other key was
     said: a key counts for this dose when nothing of the plan as it stands owns it. */
  const ids = new Set((items || []).map(x => x.id).filter(Boolean)), bare = new Set((items || []).filter(x => !x.id).map(x => x.time));
  const rule = m => m === '' || /^\d+x\d$/.test(m);
  const said = (d, x, c) => Object.keys(sent).some(k => { const [kd, m, tm, kc] = k.split('|');
    return kd === d && tm === x.time && kc === c && (x.id ? rule(m) && !bare.has(x.time) : !rule(m) && !ids.has(m)); });
  const wall = v => dayNo(v.date) * 1440 + v.min, win = P ? Math.max(25, wall(L) - wall(P)) : 25;
  const out = [];
  (items || []).forEach(x => {
    const t = minOf(x.time); if (t == null || x.taken) return;
    const [every, times] = repOf(x.rep) || [60, 1];
    [L.date, dayOf(dayNo(L.date) - 1)].forEach(d => {
      if (!onDay(x, d)) return;
      const since = wall(L) - dayNo(d) * 1440 - t;
      /* the latest one its time has come for: two never go out together */
      for (let n = times; n >= 0; n--) {
        if (since < n * every) continue;
        /* nameless doses of one minute are one push; a rule of its own keeps a repeat of its own */
        const key = d + '|' + (x.id || (x.rep ? x.rep.join('x') : '')) + '|' + x.time + '|' + 'abc'[n];
        if (since < n * every + (n === times ? win : 25) && !sent[key] && !said(d, x, 'abc'[n])) out.push({ x, key, again: n > 0 });
        break;
      }
    });
  });
  return out;
}
/* The push for the supplements due now: the names only where the person asked
   for them, and all of them or none. Each name was sent in both languages
   (or as the person typed it), so the reader gets the title and every name
   in the language they read the app in at the moment it goes out. */
function suppMsg(due, date, tail) {
  const seen = {}, names = [];
  if (due.every(d => d.x.show === true)) due.forEach(d => { if (!seen[d.x.id]) { seen[d.x.id] = 1; names.push(d.x.name); } });
  /* Without names it says what kind of moment this is, for a supplement and a medicine alike, and what to do (Ivan, 27 Dec:
     «Відкрий застосунок, щоб побачити, що саме» was odd; he chose «Твоя доза турботи про себе» and «Не забудь прийняти й відмітити»). */
  const again = due.every(d => d.again), quiet = !names.length;
  return { kind: 'supp',
    title: again ? L('Ще не відмічено', 'Not ticked yet') : quiet ? L('Твоя доза турботи про себе', 'Your dose of self-care') : L('Час прийняти', 'Time to take'),
    body: !quiet ? namesL(names) : L('Не забудь прийняти й відмітити.', "Don't forget to take it and tick it off."), tag: 'supp-' + date + '-' + due[0].x.time + (tail || ''), url: '/?open=supps' };
}
export async function runSupps(env, origin) {
  await suppTables(env);
  const { results } = await env.DB.prepare('SELECT * FROM supp_plans WHERE on_=1').all();
  for (const r of results || []) {
    let Ln, was; try { const at = t => { const n = localNow(r.tz, t); return { date: n.date, min: n.hour * 60 + n.minute }; }, t = Date.now(); Ln = at(t); was = at(t - 25 * 60e3); } catch (e) { continue; }
    let items = [], sent = {};
    try { items = JSON.parse(r.items); sent = JSON.parse(r.sent || '{}'); } catch (e) { continue; }
    const due = suppDueNow(items, sent, Ln, was);
    if (!due.length) continue;
    /* An entry kept nameless goes out by itself, beside the named ones, so neither changes how the other reads. */
    const named = due.filter(d => d.x.show === true), rest = due.filter(d => d.x.show !== true);
    if (named.length) await notify(env, r.user_id, suppMsg(named, Ln.date), origin);
    if (rest.length) await notify(env, r.user_id, suppMsg(rest, Ln.date, named.length ? '-n' : ''), origin);
    due.forEach(d => { sent[d.key] = 1; });
    /* Only the keys of today and yesterday are worth keeping. */
    const y = dayOf(dayNo(Ln.date) - 1);
    Object.keys(sent).forEach(k => { if (k.slice(0, 10) < y) delete sent[k]; });
    await env.DB.prepare('UPDATE supp_plans SET sent=?1 WHERE user_id=?2').bind(JSON.stringify(sent), r.user_id).run();
  }
}

/* ---------- rest timer ----------
   iOS freezes a web app the moment it leaves the screen, so the countdown on
   the page cannot be the one that says "go". The page hands the end time to
   a Durable Object — one per person — which sets an alarm for that exact
   second and sends the push. A new rest replaces the alarm; skipping it, or
   closing the workout, deletes it. Nothing is stored beyond the one pending
   rest, and only ever for its own few minutes. */
const REST_MAX = 15 * 60e3;
/* Pure, for the tests: what the page asked for, or null for nonsense. */
function restPlan(b, now) {
  const end = Math.round(+b.end || 0);
  if (!(end > now) || end - now > REST_MAX) return null;
  const nx = b.next && typeof b.next === 'object' ? b.next : {};
  const num = (v, lo, hi) => { const x = +v; return isFinite(x) && x >= lo && x <= hi ? Math.round(x * 100) / 100 : 0; };
  return {
    end, ex: nameIn(b.ex, 60),
    next: { set: num(nx.set, 0, 99), w: num(nx.w, 0, 2000), reps: num(nx.reps, 0, 999), all: !!nx.all },
  };
}
/* "Bench press · Set 3 · 80 kg × 8", in the reader's language. */
function restMsg(r) {
  const n = r.next || {}, ex = r.ex || '';
  let uk = '', en = '';
  if (n.all) { uk = 'Усі сети виконано'; en = 'All sets done'; }
  else if (n.set) {
    uk = 'Сет ' + n.set + (n.w ? ' · ' + String(n.w).replace('.', ',') + ' кг' + (n.reps ? ' × ' + n.reps : '') : '');
    en = 'Set ' + n.set + (n.w ? ' · ' + n.w + ' kg' + (n.reps ? ' × ' + n.reps : '') : '');
  }
  const exU = pick(ex, 'uk'), exE = pick(ex, 'en');
  const join = (a, b) => [a, b].filter(Boolean).join(' · ');
  return { kind: 'rest', title: L('Відпочинок завершено', 'Rest is over'),
    body: (exU || uk) ? L(join(exU, uk), join(exE, en)) : L('Час до наступного сету', 'Time for the next set'),
    tag: 'rest', url: '/?open=log' };
}
export class RestTimer {
  constructor(state, env) { this.state = state; this.env = env; }
  async fetch(req) {
    const b = await req.json().catch(() => ({}));
    if (b.op === 'clear') {
      await this.state.storage.deleteAll(); await this.state.storage.deleteAlarm();
      return new Response('ok');
    }
    const plan = restPlan(b, Date.now());
    if (!plan || !b.user) return new Response('bad', { status: 400 });
    await this.state.storage.put('rest', { ...plan, user: b.user, origin: b.origin || '' });
    await this.state.storage.setAlarm(plan.end);
    return new Response('ok');
  }
  async alarm() {
    const r = await this.state.storage.get('rest');
    await this.state.storage.deleteAll();
    if (!r) return;
    await notify(this.env, r.user, restMsg(r), r.origin);
  }
}
const restStub = (env, userId) => env.REST.get(env.REST.idFromName(userId));
export async function setRest(env, userId, b, origin) {
  if (!env.REST) return false;
  if (!restPlan(b, Date.now())) return false;
  const r = await restStub(env, userId).fetch('https://rest/', { method: 'POST',
    body: JSON.stringify({ end: b.end, ex: b.ex, next: b.next, user: userId, origin }) });
  return r.ok;
}
export async function clearRest(env, userId) {
  if (!env.REST) return;
  await restStub(env, userId).fetch('https://rest/', { method: 'POST', body: JSON.stringify({ op: 'clear' }) });
}

/* ---------- planned reminders: training days, water ----------
   The same shape as supplements: the app knows the plan (which days are
   training days and which block day comes next; when the water goal is hit)
   and sends the next seven days of it. The cron sends what is due in the
   person's own time zone. The app re-sends whenever the plan moves, so a day
   already trained, or a goal already reached, is marked done and stays
   quiet. The words are written here, in the reader's language. */
async function planTables(env) {
  return once(env, 'push:planTables', async env => {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS plans (
      user_id TEXT NOT NULL, kind TEXT NOT NULL, on_ INTEGER NOT NULL, tz TEXT NOT NULL,
      items TEXT NOT NULL, sent TEXT NOT NULL DEFAULT '{}', PRIMARY KEY (user_id, kind))`),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS invite_reminded (invite_id TEXT PRIMARY KEY, at INTEGER NOT NULL)'),
  ]);
  });
}
const PLAN_KINDS = ['train', 'water', 'meal', 'gap'];
export async function savePlan(env, userId, b) {
  if (!PLAN_KINDS.includes(b.kind)) return false;
  await planTables(env);
  let tz = String(b.tz || 'UTC').slice(0, 64);
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); } catch (e) { tz = 'UTC'; }
  const items = recs(b.items, 60).filter(x =>
    /^\d{4}-\d\d-\d\d$/.test(x.date) && /^\d\d:\d\d$/.test(x.time)).map(x => ({
      date: x.date, time: x.time, done: !!x.done,
      p: { day: String((x.p && x.p.day) || '').slice(0, 40), week: Math.max(0, Math.min(20, Math.round(+(x.p && x.p.week) || 0))),
        deload: !!(x.p && x.p.deload), first: !!(x.p && x.p.first),
        n: Math.max(0, Math.min(8, Math.round(+(x.p && x.p.n) || 0))), of: Math.max(0, Math.min(8, Math.round(+(x.p && x.p.of) || 0))),
        /* the main meals nobody wrote down that day: b, l, d */
        miss: ['b', 'l', 'd'].filter(m => Array.isArray(x.p && x.p.miss) && x.p.miss.includes(m)),
        /* the day before a record test: the lifts' names (training zone, peak for a record) */
        peak: nameIn(x.p && x.p.peak, 80) } }));
  await env.DB.prepare(`INSERT INTO plans (user_id,kind,on_,tz,items,sent) VALUES (?1,?2,?3,?4,?5,'{}')
    ON CONFLICT(user_id,kind) DO UPDATE SET on_=?3, tz=?4, items=?5`).bind(userId, b.kind, b.on ? 1 : 0, tz, JSON.stringify(items)).run();
  return true;
}
/* Pure, for the tests: the push for one planned item. */
function planMsg(kind, x) {
  if (kind === 'meal') {
    const p = x.p || {};
    return { kind: 'meal', title: L('Час поїсти', 'Time to eat'),
      body: p.n && p.of ? L('Прийом ' + p.n + ' з ' + p.of, 'Meal ' + p.n + ' of ' + p.of) : L('Прийом їжі за твоїм розпорядком', 'A meal on your routine'),
      tag: 'meal-' + x.date + '-' + p.n, url: '/?open=food' };
  }
  if (kind === 'gap') {
    const N = { b: ['сніданок', 'breakfast'], l: ['обід', 'lunch'], d: ['вечеря', 'dinner'] }, m = ((x.p && x.p.miss) || []).filter(k => N[k]);
    return { kind: 'gap', title: L('Не записано: ' + m.map(k => N[k][0]).join(', '), 'Not logged: ' + m.map(k => N[k][1]).join(', ')),
      body: L('Додати зараз?', 'Add it now?'), tag: 'gap-' + x.date, url: '/?open=food' };
  }
  if (kind === 'water') return { kind: 'water', title: L('Вода', 'Water'),
    body: L('Час для склянки води', 'Time for a glass of water'), tag: 'water-' + x.date, url: '/?open=water' };
  const p = x.p || {};
  /* The day before a record test (Ivan, 21 Dec): only what the plan holds. */
  if (p.peak) return { kind: 'train', title: L('Завтра: тест — ' + pick(p.peak, 'uk'), 'Tomorrow: ' + pick(p.peak, 'en') + ' test'),
    body: L('Розминка і спроби готові.', 'Warm-up and attempts are ready.'), tag: 'peak-' + x.date, url: '/?open=train' };
  const wk = p.week ? [' · тиждень ' + p.week, ' · week ' + p.week] : ['', ''];
  return { kind: 'train',
    title: p.deload ? (p.first ? L('Почався тиждень розвантаження', 'Deload week starts') : L('Сьогодні розвантаження', 'Deload today'))
      : L('Сьогодні тренування', 'Training today'),
    body: p.deload ? L((p.day ? p.day + ' · ' : '') + 'половина сетів, легка вага', (p.day ? p.day + ' · ' : '') + 'half the sets, light weight')
      : (p.day ? L(p.day + wk[0], p.day + wk[1]) : L('Відкрий план на сьогодні', 'Open today\'s plan')),
    tag: 'train-' + x.date, url: '/?open=train' };
}
/* Pure: the items due now — today, not done, inside the 25 minutes after their time. */
function planDueNow(items, sent, L) {
  return (items || []).filter(x => {
    if (x.date !== L.date || x.done) return false;
    const t = minOf(x.time);
    return t != null && L.min >= t && L.min < t + 25 && !sent[x.date + '|' + x.time];
  });
}
/* Pure: which due items go out. Two water slots missed at once go out as one; the
   day-before note of a record test is a message of its own, even at the hour of
   that day's training reminder. */
function planSends(due) {
  const pk = due.filter(x => x.p && x.p.peak), rest = due.filter(x => !(x.p && x.p.peak));
  return (rest.length ? [rest[rest.length - 1]] : []).concat(pk);
}
export async function runPlans(env, origin) {
  await planTables(env);
  const { results } = await env.DB.prepare('SELECT * FROM plans WHERE on_=1').all();
  for (const r of results || []) {
    let L0; try { const n = localNow(r.tz); L0 = { date: n.date, min: n.hour * 60 + n.minute }; } catch (e) { continue; }
    let items = [], sent = {};
    try { items = JSON.parse(r.items); sent = JSON.parse(r.sent || '{}'); } catch (e) { continue; }
    const due = planDueNow(items, sent, L0);
    if (!due.length) continue;
    for (const x of planSends(due)) await notify(env, r.user_id, planMsg(r.kind, x), origin);
    due.forEach(x => { sent[x.date + '|' + x.time] = 1; });
    Object.keys(sent).forEach(k => { if (!k.startsWith(L0.date)) delete sent[k]; });
    await env.DB.prepare('UPDATE plans SET sent=?1 WHERE user_id=?2 AND kind=?3').bind(JSON.stringify(sent), r.user_id, r.kind).run();
  }
}

/* ---------- a joint session in an hour ----------
   The server already holds the invitation: the host and everyone who said
   they are going hear about it 45–60 minutes before, once. */
/* The hour-before pushes: one for the host (who is coming), one for each guest
   (whose session, and where). Names and the place are as people typed them. */
function inviteSoonMsgs(i, g) {
  const place = i.place ? ' · ' + i.place : '';
  const who = x => x.name || '@' + x.handle;
  const title = L('Тренування за годину', 'Training in an hour'), base = { kind: 'invsoon', title, tag: 'inv-' + i.id, url: '/?open=invites' };
  const out = [{ to: i.host_id, msg: Object.assign({}, base, { body: g.length === 1 ? who(g[0]) + place :
    L('Учасників: ' + g.length + place, g.length + ' going' + place) }) }];
  g.forEach(x => out.push({ to: x.user_id, msg: Object.assign({}, base, { body: who(i) + place }) }));
  return out;
}
export async function runInviteSoon(env, origin) {
  await planTables(env);
  const t = Date.now();
  const { results } = await env.DB.prepare(`SELECT i.id, i.host_id, i.starts_at, i.place, u.name, u.handle FROM invites i
    JOIN users u ON u.id = i.host_id LEFT JOIN invite_reminded r ON r.invite_id = i.id
    WHERE i.cancelled_at IS NULL AND r.invite_id IS NULL AND i.starts_at > ?1 AND i.starts_at <= ?2`)
    .bind(t + 30 * 60e3, t + 75 * 60e3).all();
  for (const i of results || []) {
    await env.DB.prepare('INSERT OR IGNORE INTO invite_reminded (invite_id, at) VALUES (?1, ?2)').bind(i.id, t).run();
    const { results: g } = await env.DB.prepare(`SELECT g.user_id, u.name, u.handle FROM invite_guests g JOIN users u ON u.id = g.user_id
      WHERE g.invite_id = ?1 AND g.status = 'going'`).bind(i.id).all();
    if (!g || !g.length) continue;
    for (const m of inviteSoonMsgs(i, g)) await notify(env, m.to, m.msg, origin);
  }
  /* Old marks are useless after the session. */
  await env.DB.prepare('DELETE FROM invite_reminded WHERE at < ?1').bind(t - 2 * 864e5).run();
}

export const _test = { encrypt, b64u, ub64u, remindNow, localNow, suppDueNow, localize, restPlan, inQuiet, gate, planMsg, planDueNow, planSends, suppMsg, restMsg, measureMsg, inviteSoonMsgs, nameIn };
