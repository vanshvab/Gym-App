/* OVERHUMAN — Cloudflare Worker: API + static app.
   Sign-in is passwordless and deliberately two-step. The emailed button only
   opens a page (a GET, safe for the scanners that follow every link in an
   inbox). Signing in needs the code posted from that page or typed into the
   app — an action no scanner takes. */

import { notify, saveSub, dropSub, vapidPublic, saveReminder, runReminders } from './push.js';

const JSON_H = { 'content-type': 'application/json; charset=utf-8' };
const CODE_TTL = 10 * 60 * 1000;          // a login code lives 10 minutes
const SESSION_TTL = 180 * 24 * 3600 * 1000;
const MAX_ATTEMPTS = 5;

const now = () => Date.now();
const uid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 20);
const json = (data, status = 200, extra) =>
  new Response(JSON.stringify(data), { status, headers: { ...JSON_H, ...(extra || {}) } });
const bad = (msg, status = 400) => json({ error: msg }, status);

async function sha256(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function randomHex(bytes) {
  const a = new Uint8Array(bytes); crypto.getRandomValues(a);
  return [...a].map(b => b.toString(16).padStart(2, '0')).join('');
}
function sixDigits() {
  const a = new Uint32Array(1); crypto.getRandomValues(a);
  return String(a[0] % 1000000).padStart(6, '0');
}
const normEmail = e => String(e || '').trim().toLowerCase();
const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function handleFromEmail(email) {
  const base = email.split('@')[0].replace(/[^a-z0-9_]/gi, '').toLowerCase().slice(0, 16) || 'athlete';
  return base + randomHex(2);
}
const validHandle = h => /^[a-z0-9_]{3,20}$/.test(h);

/* ---------- auth ---------- */
async function currentUser(req, env) {
  const auth = req.headers.get('authorization') || '';
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  const th = await sha256(m[1]);
  const row = await env.DB.prepare(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?1 AND s.expires_at > ?2`
  ).bind(th, now()).first();
  if (row) env.DB.prepare('UPDATE users SET last_seen = ?1 WHERE id = ?2').bind(now(), row.id).run();
  return row || null;
}

async function sendLoginEmail(env, email, code, token, origin) {
  const key = env.RESEND_API_KEY;
  const from = env.MAIL_FROM || 'OVERHUMAN <onboarding@resend.dev>';
  const url = `${origin}/login?t=${token}`;
  // The button is a plain link to a page that only displays. Nothing here signs anyone in.
  const html = `<!doctype html><html><body style="margin:0;background:#06080C;padding:40px 16px;font-family:-apple-system,Segoe UI,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:440px" cellpadding="0" cellspacing="0">
<tr><td style="color:#F2F6FB;font-size:20px;font-weight:800;letter-spacing:.14em">OVERHUMAN</td></tr>
<tr><td style="color:#9FC4FF;font-size:11px;letter-spacing:.24em;text-transform:uppercase;padding-top:8px">Built, not born</td></tr>
<tr><td style="color:#F2F6FB;font-size:17px;font-weight:600;padding-top:30px">Запит на вхід</td></tr>
<tr><td style="color:#8694A8;font-size:14px;line-height:1.6;padding-top:10px">
Твій код доступу. Введи його у застосунку:
</td></tr>
<tr><td style="padding-top:18px">
<div style="display:inline-block;background:#11161F;border:1px solid #223049;border-radius:12px;
padding:18px 28px;color:#F2F6FB;font-size:38px;font-weight:800;letter-spacing:.22em;
font-family:ui-monospace,SFMono-Regular,Menlo,monospace">${esc(code)}</div>
</td></tr>
<tr><td style="color:#8694A8;font-size:14px;line-height:1.6;padding-top:26px">
Або, якщо ти читаєш цей лист на тому ж пристрої, увійди одним дотиком.
Застосунок додано на головний екран? Тоді введи код у ньому: кнопка відкриє браузер, а не застосунок.
</td></tr>
<tr><td style="padding-top:14px">
<a href="${url}" style="display:inline-block;background:#FFFFFF;color:#06080C;text-decoration:none;
padding:14px 26px;border-radius:9px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;font-size:13px">Увійти без коду</a>
</td></tr>
<tr><td style="color:#515C6B;font-size:12px;line-height:1.6;padding-top:24px">
Код дійсний 10 хвилин. Якщо входу ти не запитував — просто видали цей лист, нічого не станеться.
</td></tr>
</table></td></tr></table></body></html>`;

  if (!key) { console.log('RESEND_API_KEY missing; login code for', email, 'is', code); return; }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    /* One subject per letter. With the same subject every time, Gmail and
       Apple Mail stacked every code into one conversation, the newest buried
       under the old, expired ones. The code in the subject also lets it be
       read off the notification. The header is the one Gmail honours for
       "do not thread this". */
    body: JSON.stringify({ from, to: [email], subject: `${code} — код входу в OVERHUMAN`, html,
      headers: { 'X-Entity-Ref-ID': randomHex(12) } }),
  });
  if (!res.ok) console.log('resend failed', res.status, await res.text());
}

/* The page the emailed button opens. Renders the code; signing in is a POST. */
function loginPage(code, token, msg) {
  const body = code
    ? `<p class="lead">Твій код доступу:</p>
       <div class="code">${esc(code)}</div>
       <p class="hint">Введи його у застосунку OVERHUMAN. Або увійди просто тут, у цьому браузері.</p>
       <form method="POST" action="/api/auth/browser-login">
         <input type="hidden" name="t" value="${esc(token)}">
         <input type="hidden" name="code" value="${esc(code)}">
         <button type="submit">Увійти в цьому браузері</button>
       </form>`
    : `<p class="lead">${esc(msg || 'Посилання недійсне або застаріле.')}</p>
       <p class="hint">Запроси новий код у застосунку.</p>`;
  return new Response(`<!doctype html><html lang="uk"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>OVERHUMAN — код доступу</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,500..900&family=Inter:wght@400;500;600;700&display=swap">
<style>
:root{--bg:#06080C;--bg2:#0C1016;--line:#1F2835;--fg:#F2F6FB;--fg2:#8694A8;--fg3:#515C6B;--sig:#9FC4FF}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:400 15px/1.6 'Inter',-apple-system,sans-serif;
 min-height:100vh;display:grid;place-items:center;padding:32px max(18px,env(safe-area-inset-left,0px))}
.wrap{width:100%;max-width:420px;text-align:center}
.mark{font-family:'Archivo',Arial,sans-serif;font-weight:900;font-stretch:125%;font-size:26px;letter-spacing:.14em}
.tag{font-family:'Archivo',Arial,sans-serif;font-size:10px;font-weight:700;letter-spacing:.3em;
 text-transform:uppercase;color:var(--sig);margin-top:9px}
.lead{color:var(--fg2);font-size:14px;margin:34px 0 0}
.code{font-family:'Archivo',Arial,sans-serif;font-weight:900;font-stretch:118%;font-size:46px;
 letter-spacing:.22em;margin:16px 0 0;font-variant-numeric:tabular-nums;text-indent:.22em}
.hint{color:var(--fg3);font-size:13px;margin:18px 0 0}
form{margin-top:26px}
button{width:100%;background:#fff;color:var(--bg);border:0;border-radius:9px;padding:15px;
 font-family:'Archivo',Arial,sans-serif;font-weight:700;letter-spacing:.07em;text-transform:uppercase;
 font-size:13px;cursor:pointer}
.ok{color:var(--sig);font-size:15px;margin-top:26px}
</style></head><body><div class="wrap">
<div class="mark">OVERHUMAN</div><div class="tag">Built, not born</div>
${body}
</div></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });
}

async function createSession(env, userId) {
  const token = randomHex(32);
  await env.DB.prepare(
    'INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?1,?2,?3,?4)'
  ).bind(await sha256(token), userId, now(), now() + SESSION_TTL).run();
  return token;
}

async function consumeCode(env, email, code) {
  const row = await env.DB.prepare(
    `SELECT * FROM login_codes WHERE email = ?1 AND used_at IS NULL AND expires_at > ?2
     ORDER BY created_at DESC LIMIT 1`
  ).bind(email, now()).first();
  if (!row) return { error: 'Код не знайдено або він застарів' };
  if (row.attempts >= MAX_ATTEMPTS) return { error: 'Забагато спроб. Запроси новий код' };
  if (row.code !== String(code).trim()) {
    await env.DB.prepare('UPDATE login_codes SET attempts = attempts + 1 WHERE id = ?1').bind(row.id).run();
    return { error: 'Код не збігається' };
  }
  await env.DB.prepare('UPDATE login_codes SET used_at = ?1 WHERE id = ?2').bind(now(), row.id).run();
  return { ok: true };
}

async function userForEmail(env, email) {
  let u = await env.DB.prepare('SELECT * FROM users WHERE email = ?1').bind(email).first();
  if (u) return u;
  const id = uid();
  let handle = handleFromEmail(email);
  for (let i = 0; i < 5; i++) {
    const taken = await env.DB.prepare('SELECT 1 FROM users WHERE handle = ?1').bind(handle).first();
    if (!taken) break;
    handle = handleFromEmail(email);
  }
  await env.DB.prepare(
    'INSERT INTO users (id, email, handle, name, created_at) VALUES (?1,?2,?3,?4,?5)'
  ).bind(id, email, handle, null, now()).run();
  return await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(id).first();
}

const pub = u => ({ id: u.id, handle: u.handle, name: u.name || u.handle, last_seen: u.last_seen });

/* ---------- friends ---------- */
async function friendIds(env, userId) {
  const { results } = await env.DB.prepare(
    `SELECT friend_id FROM friends WHERE user_id = ?1 AND status = 'accepted'`
  ).bind(userId).all();
  return (results || []).map(r => r.friend_id);
}
async function areFriends(env, a, b) {
  const r = await env.DB.prepare(
    `SELECT 1 FROM friends WHERE user_id = ?1 AND friend_id = ?2 AND status = 'accepted'`
  ).bind(a, b).first();
  return !!r;
}

/* ---------- router ---------- */
/* ---------- the import assistant ----------
   One question for one model: "which column of this file is which?" Off until
   AI_IMPORT_KEY (a secret) and AI_IMPORT_MODEL (a var) are both set; without
   them the route answers {off:true} and the app's own mapper stands alone.

   What it accepts is column names and at most three rows of cells that are a
   number, a date or a time. The browser already replaces every other cell —
   a food name, a note — with a mark of its length (public/js/data/import-ai.js).
   The same pattern is enforced again here: a request with any cell that does
   not fit is refused, not trimmed, so a client that forgot to redact gets an
   error instead of sending somebody's food diary to a third party.

   The upstream is fixed in this file. Nothing in the request chooses where it
   goes (SECURITY.md: a proxy, never a relay). */
const AI_UPSTREAM = 'https://api.anthropic.com/v1/messages';
const AI_CELL = /^(?:[\d\s.,:\/\-+%TZ]*(?:[ap]m)?|\d{1,2} [a-z]{3,9} \d{4}(?:, \d{1,2}:\d{2})?|‹text \d{1,6}›)$/i;
const AI_FIELDS = ['date','time','kg','fat','kcal','p','c','f','name','meal','g','qty',
  'ex','w','reps','title','rpe','type','note','ss','end',
  'neck','shoulder','chest','bicepL','bicepR','forearmL','forearmR','abdomen','waist','hips',
  'thighL','thighR','calfL','calfR'];
const AI_PER_HOUR = 30;

async function importSuggest(env, me, body) {
  if (!env.AI_IMPORT_KEY || !env.AI_IMPORT_MODEL) return json({ off: true });
  const cols = Array.isArray(body.columns) ? body.columns : null;
  const rows = Array.isArray(body.samples) ? body.samples : [];
  const okCol = c => typeof c === 'string' && c.length <= 60;
  const okCell = c => typeof c === 'string' && c.length <= 24 && AI_CELL.test(c);
  if (!cols || !cols.length || cols.length > 80 || rows.length > 3 || !cols.every(okCol) ||
      !rows.every(r => Array.isArray(r) && r.length <= 80 && r.every(okCell)))
    return bad('Запит не схожий на перелік стовпців');

  /* a stolen session must not be able to burn the key's budget */
  const recent = await env.DB.prepare(
    'SELECT COUNT(*) AS n FROM ai_calls WHERE user_id = ?1 AND created_at > ?2'
  ).bind(me.id, now() - 3600 * 1000).first();
  if (recent && recent.n >= AI_PER_HOUR) return bad('Забагато запитів до помічника. Спробуй за годину', 429);
  await env.DB.prepare('INSERT INTO ai_calls (id, user_id, kind, created_at) VALUES (?1,?2,?3,?4)')
    .bind(uid(), me.id, 'import', now()).run();

  const prompt =
    'A CSV export from a fitness or nutrition app. Decide which column holds which field.\n' +
    'Fields: ' + AI_FIELDS.join(', ') + '.\n' +
    'date = day or start of a workout; kg = body weight; fat = body fat percent; kcal, p, c, f = energy and macros eaten; ' +
    'name = food name; meal = meal name; g = amount eaten in grams; qty = serving multiplier; ex = exercise name; ' +
    'w = load lifted; reps; title = workout name; the rest are tape measurements in cm.\n' +
    'Cells shown as ‹text N› are text that was withheld. Map only columns you are confident about.\n' +
    'Columns: ' + JSON.stringify(cols) + '\nSample rows: ' + JSON.stringify(rows) + '\n' +
    'Answer with JSON only: {"app": the app this export is from or null, "cols": {field: exact column name}, ' +
    '"why": one or two sentences in Ukrainian for the person who will confirm the mapping}';
  let text = '';
  try {
    const res = await fetch(AI_UPSTREAM, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': env.AI_IMPORT_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: env.AI_IMPORT_MODEL, max_tokens: 600, messages: [{ role: 'user', content: prompt }] }),
    });
    if (!res.ok) return json({ off: true });
    const data = await res.json();
    text = ((data.content || []).find(x => x.type === 'text') || {}).text || '';
  } catch (e) { return json({ off: true }); }

  /* the reply is somebody else's text: only what fits the shape goes back */
  let out = null;
  try { out = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch (e) {}
  if (!out || typeof out.cols !== 'object' || !out.cols) return json({ off: true });
  const clean = {};
  for (const k of Object.keys(out.cols))
    if (AI_FIELDS.includes(k) && cols.includes(out.cols[k])) clean[k] = out.cols[k];
  return json({ cols: clean,
    app: typeof out.app === 'string' ? out.app.slice(0, 40) : '',
    why: typeof out.why === 'string' ? out.why.slice(0, 400) : '' });
}

/* ---------- the account's own data, on every device ----------
   One snapshot of the app's state per account, with a revision number. A
   device sends the revision its copy started from; if another device wrote in
   between, it gets the newer snapshot back (409) instead of overwriting it,
   merges, and sends again. The intimate store (core/private.js) is not part
   of the snapshot and never reaches this code — SECURITY.md.

   The snapshot arrives gzip-compressed and base64-encoded by the app, and is
   stored as text in parts: a D1 row holds at most 2 MB, and years of food
   logs are more than that. The tables are created here on first use, so no
   deploy needs a manual migration; schema.sql lists them too. */
const STATE_PART = 1500000, STATE_MAX = 40 * 1024 * 1024;
let stateReady = false;
async function stateTables(env) {
  if (stateReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS user_state (
      user_id TEXT PRIMARY KEY, rev INTEGER NOT NULL, enc TEXT NOT NULL,
      parts INTEGER NOT NULL, bytes INTEGER NOT NULL, updated_at INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS user_state_parts (
      user_id TEXT NOT NULL, part INTEGER NOT NULL, data TEXT NOT NULL,
      PRIMARY KEY (user_id, part))`),
  ]);
  stateReady = true;
}
/* The feed's two newer tables, created on first use for the same reason as
   the state tables: the database was made before they existed and nobody
   should have to run a migration by hand to get a comment. */
let feedReady = false;
async function feedTables(env) {
  if (feedReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY, workout_id TEXT NOT NULL, user_id TEXT NOT NULL,
      body TEXT NOT NULL, created_at INTEGER NOT NULL)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_comments_w ON comments(workout_id, created_at)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS workout_photos (
      workout_id TEXT PRIMARY KEY, user_id TEXT NOT NULL,
      data TEXT NOT NULL, created_at INTEGER NOT NULL)`),
  ]);
  feedReady = true;
}
async function readState(env, userId) {
  const meta = await env.DB.prepare('SELECT * FROM user_state WHERE user_id = ?1').bind(userId).first();
  if (!meta) return { rev: 0 };
  const rows = await env.DB.prepare('SELECT data FROM user_state_parts WHERE user_id = ?1 ORDER BY part')
    .bind(userId).all();
  return { rev: meta.rev, enc: meta.enc, updated_at: meta.updated_at, data: (rows.results || []).map(r => r.data).join('') };
}
async function writeState(env, me, body) {
  const base = Number(body.base) || 0, enc = body.enc === 'gzip64' ? 'gzip64' : 'json';
  const data = typeof body.data === 'string' ? body.data : '';
  if (!data) return bad('Порожні дані');
  if (data.length > STATE_MAX) return bad('Забагато даних для синхронізації', 413);
  const meta = await env.DB.prepare('SELECT rev FROM user_state WHERE user_id = ?1').bind(me.id).first();
  const cur = meta ? meta.rev : 0;
  if (cur !== base) return json({ conflict: true, ...(await readState(env, me.id)) }, 409);
  const parts = [];
  for (let i = 0; i < data.length; i += STATE_PART) parts.push(data.slice(i, i + STATE_PART));
  const rev = cur + 1, at = now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM user_state_parts WHERE user_id = ?1').bind(me.id),
    ...parts.map((d, i) => env.DB.prepare('INSERT INTO user_state_parts (user_id, part, data) VALUES (?1,?2,?3)').bind(me.id, i, d)),
    env.DB.prepare(`INSERT INTO user_state (user_id, rev, enc, parts, bytes, updated_at) VALUES (?1,?2,?3,?4,?5,?6)
      ON CONFLICT(user_id) DO UPDATE SET rev = ?2, enc = ?3, parts = ?4, bytes = ?5, updated_at = ?6`)
      .bind(me.id, rev, enc, parts.length, data.length, at),
  ]);
  return json({ rev, updated_at: at });
}


/* ---------- bringing a program over from Hevy ----------
   Two ways in, both read-only, both to fixed Hevy addresses — nothing in the
   request chooses where the Worker connects (SECURITY.md: a proxy, never a
   relay).

   1. The person's own Hevy API key (Hevy → Settings → Developer, a Pro
      feature). It is used for this one request and not stored anywhere: not in
      D1, not in a log. We read their routine folders and routines and hand
      them back; the browser turns them into a plan.
   2. A shared link, hevy.com/routine/… or hevy.com/folder/…. Hevy renders those
      pages in the browser, so the HTML a server gets is a shell with no
      routine in it. We ask for the page three times over, each a step more
      expensive than the last: the plain HTML (free, instant, and right on the
      day Hevy starts server-rendering), then the same page opened in a REAL
      browser on Cloudflare's edge, which is what finally makes the link work,
      and from that browser's result either the embedded JSON or, failing
      that, the page's own text — which the program reader already handles,
      because it is exactly what a person copying the page would have pasted.
      Only when all three come back empty do we say the link cannot be read. */
const HEVY_API = 'https://api.hevyapp.com/v1/';
async function hevyGet(key, path) {
  const res = await fetch(HEVY_API + path, { headers: { 'api-key': key, accept: 'application/json' } });
  if (res.status === 401 || res.status === 403) throw Object.assign(new Error('key'), { code: 401 });
  if (!res.ok) throw Object.assign(new Error('upstream'), { code: 502 });
  return res.json();
}
async function hevyImport(body) {
  const key = typeof body.key === 'string' ? body.key.trim() : '';
  if (!/^[A-Za-z0-9-]{20,80}$/.test(key)) return bad('Ключ Hevy виглядає не так');
  try {
    const folders = [], routines = [];
    for (let page = 1; page <= 10; page++) {
      const d = await hevyGet(key, 'routine_folders?page=' + page + '&pageSize=10');
      (d.routine_folders || []).forEach(f => folders.push({ id: f.id, title: f.title, index: f.index }));
      if (!d.page_count || page >= d.page_count) break;
    }
    for (let page = 1; page <= 30; page++) {
      const d = await hevyGet(key, 'routines?page=' + page + '&pageSize=10');
      (d.routines || []).forEach(r => routines.push({
        id: r.id, title: r.title, folder_id: r.folder_id, index: r.index,
        exercises: (r.exercises || []).map(e => ({
          title: e.title, exercise_template_id: e.exercise_template_id, rest_seconds: e.rest_seconds, notes: e.notes,
          sets: (e.sets || []).map(x => ({ type: x.type, reps: x.reps, rep_range: x.rep_range || null }))
        }))
      }));
      if (!d.page_count || page >= d.page_count) break;
    }
    return json({ folders, routines });
  } catch (e) {
    if (e.code === 401) return bad('Hevy не прийняв цей ключ', 401);
    return bad('Hevy зараз не відповідає. Спробуй пізніше', 502);
  }
}
/* Anything in a page's scripts shaped like a routine: a title and a list of
   exercises. Works on the shell's HTML and on a rendered page alike. */
function hevyRoutinesIn(html) {
  const found = [];
  const walk = (o, d) => {
    if (!o || typeof o !== 'object' || d > 12) return;
    if (Array.isArray(o)) { o.forEach(x => walk(x, d + 1)); return; }
    if (Array.isArray(o.exercises) && o.exercises.length && o.exercises.every(e => e && typeof e.title === 'string'))
      found.push({ title: o.title || o.name || '', folder_id: null, index: found.length,
        exercises: o.exercises.map(e => ({ title: e.title, rest_seconds: e.rest_seconds, notes: e.notes,
          sets: (e.sets || []).map(x => ({ type: x.type || x.indicator, reps: x.reps, rep_range: x.rep_range || null })) })) });
    Object.keys(o).forEach(k => walk(o[k], d + 1));
  };
  /* Next.js puts it in one known place; other frameworks put it in any
     script, so every script that looks like JSON is tried. */
  const nd = html.match(/<script[^>]+id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (nd) { try { walk(JSON.parse(nd[1]), 0); } catch (e) {} }
  if (!found.length) {
    const re = /<script[^>]*>([\s\S]{40,400000}?)<\/script>/g;
    let mm, n = 0;
    while ((mm = re.exec(html)) && n < 40) {
      n++;
      const body = mm[1].trim();
      const i = body.indexOf('{'), j = body.lastIndexOf('}');
      if (i < 0 || j <= i) continue;
      try { walk(JSON.parse(body.slice(i, j + 1)), 0); } catch (e) {}
      if (found.length) break;
    }
  }
  return found;
}
/* The page's own words, in order, the way a person who selected all and
   copied would have them. Scripts and styles out, every tag a line break,
   entities back to characters, blank lines collapsed. */
function htmlText(html) {
  return String(html || '')
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6]|section|article)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, (x, n) => String.fromCharCode(+n))
    .split('\n').map(l => l.replace(/[ \t\u00a0]+/g, ' ').trim()).filter(Boolean).join('\n');
}
/* The page as a real browser sees it, rendered on Cloudflare's edge.

   This is the answer to "why can't you just open it in a browser": a Worker
   has no browser, and a page whose content arrives by JavaScript is empty to
   fetch(). Browser Rendering gives the Worker one. It is on the free plan,
   ten minutes of browser time a day — a share page settles in two or three
   seconds, so that is a hundred-odd imports a day, and the only person
   importing is the one who asked.

   Needs two secrets: CF_ACCOUNT_ID and CF_BROWSER_TOKEN, a token with the
   Browser Rendering: Edit permission. Without them this returns null and the
   old behaviour stands, which is why the sheet explaining the manual ways is
   still there and still correct. */
async function renderPage(env, url) {
  const acc = env && env.CF_ACCOUNT_ID, tok = env && env.CF_BROWSER_TOKEN;
  if (!acc || !tok) return null;
  try {
    const res = await fetch('https://api.cloudflare.com/client/v4/accounts/' + acc + '/browser-rendering/content', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok },
      body: JSON.stringify({
        url,
        gotoOptions: { waitUntil: 'networkidle0', timeout: 20000 },
        /* Pictures and fonts are most of the bytes and none of the meaning,
           and browser time is the thing being spent. */
        rejectResourceTypes: ['image', 'media', 'font']
      })
    });
    /* 429 is the free plan's two limits: ten minutes of browser time a day,
       and one of these calls every ten seconds. Worth telling apart from a
       page that rendered and could not be read — one is "wait a moment",
       the other is "this link will never work". */
    if (res.status === 429) return { limited: true };
    if (!res.ok) return null;
    const d = await res.json().catch(() => null);
    return d && d.success && typeof d.result === 'string' ? { html: d.result } : null;
  } catch (e) { return null; }
}
/* What a share link says about itself without anyone opening it.
   The page is a shell, but its head is filled in on the server for the sake
   of link previews, and that head carries the routine's real title and how
   many movements it holds. It is not an import, but it is true, it is free,
   and it is enough for the screen to say "D1 / CUT MESO1 W1 / Upper Heavy,
   11 exercises" instead of "could not read this link". */
function hevyMeta(html) {
  const pick = (re) => { const m = re.exec(html); return m ? m[1].trim() : ''; };
  const dec = (t) => String(t || '')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const title = dec(pick(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i)
    || pick(/<title[^>]*>([^<]*)<\/title>/i));
  const n = pick(/<meta[^>]+name=["']twitter:data2["'][^>]+content=["']([^"']*)["']/i);
  const img = dec(pick(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']*)["']/i));
  const count = /^\d+$/.test(n) ? +n : null;
  if (!title && !count && !img) return null;
  return { title, count, image: img };
}

/* The picture Hevy draws of the routine for those link previews. It is made
   on their server, so it holds what the page would have shown — and it costs
   no browser time, no account id and no token, which is the whole trouble
   with the rendering path. The bytes come back through here rather than
   being fetched by the browser directly, because the browser would be
   refused by CORS; this is a proxy to one fixed address, not a relay. */
async function hevyPreview(url) {
  if (!/^https:\/\/(?:api\.)?hevyapp\.com\/[A-Za-z0-9/_-]+\.jpg$/.test(url)) return null;
  try {
    const res = await fetch(url, { headers: { accept: 'image/jpeg' } });
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    /* A preview is a couple of hundred kilobytes; anything far over that is
       not the picture we asked for. */
    if (!buf.byteLength || buf.byteLength > 4 * 1024 * 1024) return null;
    const b = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return 'data:image/jpeg;base64,' + btoa(s);
  } catch (e) { return null; }
}

async function hevyLink(body, env) {
  const m = String(body.url || '').trim().match(/^https?:\/\/(?:www\.)?hevy(?:app)?\.com\/(routine|folder|workout)\/([A-Za-z0-9_-]{4,40})\/?(?:[?#].*)?$/);
  if (!m) return bad('Це не посилання Hevy на програму чи папку');
  const target = 'https://hevy.com/' + m[1] + '/' + m[2];
  /* 1. the plain HTML: free, instant, and right the day Hevy renders on the server */
  let found = [], meta = null;
  try {
    const res = await fetch(target, { headers: { accept: 'text/html', 'user-agent': 'Mozilla/5.0 OVERHUMAN' } });
    if (res.ok) { const html = await res.text(); found = hevyRoutinesIn(html); meta = hevyMeta(html); }
  } catch (e) {}
  if (found.length) return json({ folders: [], routines: found, meta: meta });
  /* 2. the picture Hevy drew of it for link previews — free, and it needs
     neither an account id nor a token, so it is tried before the browser
     rather than after it. The reading is done in the browser, where the OCR
     already lives for imported screenshots. */
  if (meta && meta.image) {
    const img = await hevyPreview(meta.image);
    if (img) return json({ folders: [], routines: [], meta: meta, image: img });
  }
  /* 3. the same page in a real browser */
  const r = await renderPage(env, target);
  if (r && r.limited) return json({ unreadable: true, limited: true, meta: meta });
  if (r && r.html) {
    found = hevyRoutinesIn(r.html);
    if (found.length) return json({ folders: [], routines: found, rendered: true, meta: meta });
    /* 3. and if its data has moved somewhere this cannot see, the words on
       the page — which is what the person would have copied by hand. */
    const text = htmlText(r.html);
    if (text.length > 60) return json({ folders: [], routines: [], text: text.slice(0, 40000), rendered: true, meta: meta });
  }
  /* `browser` says whether the rendering step was even possible: with no
     CF_ACCOUNT_ID and CF_BROWSER_TOKEN set it never ran, and the screen
     should say that rather than blaming the link. */
  return json({ unreadable: true, rendered: !!(r && r.html), meta: meta,
    browser: !!(env && env.CF_ACCOUNT_ID && env.CF_BROWSER_TOKEN) });
}

/* ---------- reading a picture of a program with a vision model ----------
   The reader on the phone is Tesseract, and Tesseract reads what is written
   rather than what it means: on a Hevy "save as image" it gets the words but
   has to be told the page is in columns, and on a photograph of a screen,
   at an angle, under a lamp, it gets a good deal of nothing.

   This is the second try, not the first. The phone reads every picture; this
   runs only when that came back thin, because it costs an account's Workers
   AI allowance and the on-device read costs nothing and is usually right.

   It is a binding, not a key: with no [ai] binding the function returns null
   and the import carries on with whatever the phone read. The app loses a
   fallback, not a feature (SECURITY.md: the app works without the AI layer).

   WHAT LEAVES THE DEVICE: the picture the person chose to import, and
   nothing else — no store, no history, no account. It is sent to the
   account's own Workers AI, not to a third party.                          */
const AI_VISION_MODEL = '@cf/meta/llama-3.2-11b-vision-instruct';
const AI_VISION_PROMPT =
  'This image is a workout program. List every exercise exactly as written, ' +
  'one per line, in the form: NAME | SETS | REP RANGE. Keep the day headings ' +
  'on their own line, written exactly as they appear. Do not translate, do not ' +
  'rename, do not invent an exercise that is not in the image, and do not add ' +
  'any commentary. If a value is not shown, leave it out rather than guessing.';

async function aiReadProgramImage(env, dataUrl) {
  if (!env || !env.AI) return null;
  const m = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) return null;
  const bin = atob(m[1]);
  /* Eight megabytes of base64 is not a screenshot of a program. */
  if (bin.length > 6 * 1024 * 1024) return null;
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  try {
    const r = await env.AI.run(AI_VISION_MODEL, {
      image: [...bytes],
      prompt: AI_VISION_PROMPT,
      max_tokens: 2048
    });
    const text = (r && (r.response || r.description || r.text)) || '';
    return typeof text === 'string' && text.trim().length > 20 ? text : null;
  } catch (e) { return null; }
}

async function api(req, env, url, ctx) {
  /* Pushes go out after the answer: a slow push service must not slow a send. */
  const later = pr => { if (ctx && ctx.waitUntil) ctx.waitUntil(pr); else return pr; };
  const p = url.pathname.replace(/^\/api\//, '');
  const method = req.method;
  const body = method === 'POST' || method === 'DELETE'
    ? await req.json().catch(() => ({})) : {};

  /* Second-chance reading of an imported picture. The phone asks for this
     only when its own read came back thin, and the answer is parsed by the
     same program reader as everything else — a model that invents an
     exercise gets no more trust than a person who typed one. */
  if (p === 'import/vision' && method === 'POST') {
    if (!env.AI) return json({ off: true });
    const text = await aiReadProgramImage(env, body.image);
    return json({ text: text || '' });
  }

  /* --- public --- */
  if (p === 'auth/request' && method === 'POST') {
    const email = normEmail(body.email);
    if (!validEmail(email)) return bad('Вкажи робочу адресу пошти');
    const recent = await env.DB.prepare(
      'SELECT COUNT(*) AS n FROM login_codes WHERE email = ?1 AND created_at > ?2'
    ).bind(email, now() - 15 * 60 * 1000).first();
    if (recent && recent.n >= 5) return bad('Забагато запитів. Спробуй за 15 хвилин', 429);

    const code = sixDigits(), token = randomHex(24);
    await env.DB.prepare(
      `INSERT INTO login_codes (id, email, code, token_hash, expires_at, created_at)
       VALUES (?1,?2,?3,?4,?5,?6)`
    ).bind(uid(), email, code, await sha256(token), now() + CODE_TTL, now()).run();
    await sendLoginEmail(env, email, code, token, url.origin);
    return json({ sent: true });
  }

  if (p === 'auth/verify' && method === 'POST') {
    const email = normEmail(body.email);
    if (!validEmail(email)) return bad('Вкажи адресу пошти');
    const r = await consumeCode(env, email, body.code);
    if (r.error) return bad(r.error, 401);
    const u = await userForEmail(env, email);
    return json({ token: await createSession(env, u.id), user: pub(u) });
  }

  /* Program import from Hevy: no account needed, nothing stored. */
  if (p === 'import/hevy' && method === 'POST') return hevyImport(body);
  if (p === 'import/hevy-link' && method === 'POST') return hevyLink(body, env);

  /* --- everything below needs a session --- */
  const me = await currentUser(req, env);
  if (!me) return bad('Потрібен вхід', 401);

  if (p === 'me' && method === 'GET') return json({ user: pub(me), email: me.email });

  /* --- what is waiting: the counts behind every badge, in one cheap call --- */
  if (p === 'pulse' && method === 'GET') {
    const r = await env.DB.prepare(
      `SELECT
         (SELECT COUNT(*) FROM friends WHERE user_id=?1 AND status='pending' AND requested_by<>?1) AS requests,
         (SELECT COUNT(*) FROM messages WHERE to_id=?1 AND read_at IS NULL
            AND from_id IN (SELECT friend_id FROM friends WHERE user_id=?1 AND status='accepted')) AS unread,
         (SELECT COUNT(*) FROM invite_guests g JOIN invites i ON i.id=g.invite_id
            WHERE g.user_id=?1 AND g.status='pending' AND i.cancelled_at IS NULL AND i.starts_at>?2) AS invites`
    ).bind(me.id, now()).first();
    const last = await env.DB.prepare(
      `SELECT m.id, m.body, m.created_at, u.handle, u.name FROM messages m JOIN users u ON u.id=m.from_id
       WHERE m.to_id=?1 AND m.read_at IS NULL ORDER BY m.created_at DESC LIMIT 1`
    ).bind(me.id).first();
    await env.DB.prepare('UPDATE users SET last_seen=?1 WHERE id=?2').bind(now(), me.id).run().catch(() => {});
    return json({
      requests: r.requests || 0, unread: r.unread || 0, invites: r.invites || 0,
      last: last ? { id: last.id, body: String(last.body).slice(0, 80), at: last.created_at, handle: last.handle, name: last.name || last.handle } : null,
    });
  }

  /* --- push subscriptions --- */
  if (p === 'push/key' && method === 'GET') return json({ key: await vapidPublic(env) });
  if (p === 'push/sub' && method === 'POST') {
    if (!(await saveSub(env, me.id, body.sub))) return bad('Неповна підписка');
    return json({ ok: true });
  }
  if (p === 'reminders' && method === 'POST') {
    if (!(await saveReminder(env, me.id, body))) return bad('Неповне нагадування');
    return json({ ok: true });
  }
  if (p === 'push/sub' && method === 'DELETE') { await dropSub(env, me.id, body.endpoint); return json({ ok: true }); }

  if (p === 'import/suggest' && method === 'POST') return importSuggest(env, me, body);

  if (p === 'state' && method === 'GET') { await stateTables(env); return json(await readState(env, me.id)); }
  if (p === 'state' && method === 'POST') { await stateTables(env); return writeState(env, me, body); }

  if (p === 'me' && method === 'POST') {
    const name = (body.name || '').trim().slice(0, 40) || null;
    let handle = (body.handle || '').trim().toLowerCase();
    if (handle && handle !== me.handle) {
      if (!validHandle(handle)) return bad('Нікнейм: 3–20 символів, латиниця, цифри, _');
      const taken = await env.DB.prepare('SELECT 1 FROM users WHERE handle = ?1').bind(handle).first();
      if (taken) return bad('Цей нікнейм уже зайнятий');
    } else handle = me.handle;
    await env.DB.prepare('UPDATE users SET handle = ?1, name = ?2 WHERE id = ?3')
      .bind(handle, name, me.id).run();
    return json({ user: { ...pub(me), handle, name: name || handle } });
  }

  if (p === 'auth/logout' && method === 'POST') {
    const m = (req.headers.get('authorization') || '').match(/^Bearer\s+(.+)$/i);
    if (m) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(await sha256(m[1])).run();
    return json({ ok: true });
  }

  /* --- workouts --- */
  if (p === 'workouts' && method === 'POST') {
    const list = Array.isArray(body.workouts) ? body.workouts.slice(0, 50) : [];
    const stmt = env.DB.prepare(
      `INSERT INTO workouts (id,user_id,date,title,meso,week,duration_min,volume_kg,sets,payload,created_at)
       VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)
       ON CONFLICT(id) DO UPDATE SET date=excluded.date, title=excluded.title, meso=excluded.meso,
         week=excluded.week, duration_min=excluded.duration_min, volume_kg=excluded.volume_kg,
         sets=excluded.sets, payload=excluded.payload`
    );
    const batch = list.filter(w => w && w.id && w.date).map(w => stmt.bind(
      String(w.id).slice(0, 40), me.id, String(w.date).slice(0, 10),
      (w.title || '').slice(0, 120), (w.meso || '').slice(0, 60),
      w.week | 0, w.duration_min | 0, +w.volume_kg || 0, w.sets | 0,
      JSON.stringify(w.payload || {}).slice(0, 200000), now()
    ));
    if (batch.length) await env.DB.batch(batch);
    return json({ saved: batch.length });
  }

  if (p === 'feed' && method === 'GET') {
    const ids = await friendIds(env, me.id);
    const all = [me.id, ...ids];
    const ph = all.map((_, i) => '?' + (i + 1)).join(',');
    const { results } = await env.DB.prepare(
      `SELECT w.id, w.user_id, w.date, w.title, w.meso, w.week, w.duration_min, w.volume_kg, w.sets,
              w.payload, u.handle, u.name,
              (SELECT COUNT(*) FROM likes l WHERE l.workout_id = w.id) AS likes,
              (SELECT COUNT(*) FROM likes l WHERE l.workout_id = w.id AND l.user_id = ?${all.length + 1}) AS liked,
              (SELECT COUNT(*) FROM comments c WHERE c.workout_id = w.id) AS comments
       FROM workouts w JOIN users u ON u.id = w.user_id
       WHERE w.user_id IN (${ph})
       ORDER BY w.date DESC, w.created_at DESC LIMIT 40`
    ).bind(...all, me.id).all();
    return json({
      feed: (results || []).map(r => {
        let p = {}; try { p = JSON.parse(r.payload) || {}; } catch { p = {}; }
        return {
          id: r.id, mine: r.user_id === me.id, handle: r.handle, name: r.name || r.handle,
          date: r.date, title: r.title, meso: r.meso, week: r.week,
          duration_min: r.duration_min, volume_kg: r.volume_kg, sets: r.sets,
          likes: r.likes, liked: !!r.liked, comments: r.comments,
          // Stimulating reps travel in the payload; rows written before them have none.
          stim: Number.isFinite(p.stim) ? p.stim : null,
          exercises: (Array.isArray(p.exercises) ? p.exercises : []).slice(0, 6),
        };
      }),
    });
  }

  /* A word under someone's workout. Readable by exactly whoever can see the
     workout itself, which is the same rule likes run on, so the check lives
     in one place: a comment must never be the thing that leaks a session. */
  if (p === 'comments') {
    const wid = String((method === 'GET' ? url.searchParams.get('workout_id') : body.workout_id) || '');
    const w = await env.DB.prepare('SELECT user_id FROM workouts WHERE id = ?1').bind(wid).first();
    if (!w) return bad('Тренування не знайдено', 404);
    if (w.user_id !== me.id && !(await areFriends(env, me.id, w.user_id)))
      return bad('Це тренування тобі не видно', 403);

    if (method === 'GET') {
      const { results } = await env.DB.prepare(
        `SELECT c.id, c.user_id, c.body, c.created_at, u.handle, u.name
           FROM comments c JOIN users u ON u.id = c.user_id
          WHERE c.workout_id = ?1 ORDER BY c.created_at LIMIT 200`
      ).bind(wid).all();
      return json({
        comments: (results || []).map(r => ({
          id: r.id, mine: r.user_id === me.id, handle: r.handle,
          name: r.name || r.handle, body: r.body, at: r.created_at,
        })),
      });
    }
    if (method === 'POST') {
      const text = String(body.body || '').trim().slice(0, 500);
      if (!text) return bad('Порожній коментар');
      const id = crypto.randomUUID();
      await env.DB.prepare(
        'INSERT INTO comments (id,workout_id,user_id,body,created_at) VALUES (?1,?2,?3,?4,?5)'
      ).bind(id, wid, me.id, text, now()).run();
      return json({ id });
    }
    if (method === 'DELETE') {
      /* Your own word, or anything under your own workout: the author of a
         session stays able to clear what was written under it. */
      const cid = String(body.id || '');
      const c = await env.DB.prepare('SELECT user_id, workout_id FROM comments WHERE id = ?1').bind(cid).first();
      if (!c || c.workout_id !== wid) return bad('Коментар не знайдено', 404);
      if (c.user_id !== me.id && w.user_id !== me.id) return bad('Не твій коментар', 403);
      await env.DB.prepare('DELETE FROM comments WHERE id = ?1').bind(cid).run();
      return json({ deleted: 1 });
    }
    return bad('Метод не підтримано', 405);
  }

  if (p === 'likes' && (method === 'POST' || method === 'DELETE')) {
    const wid = String(body.workout_id || '');
    const w = await env.DB.prepare('SELECT user_id FROM workouts WHERE id = ?1').bind(wid).first();
    if (!w) return bad('Тренування не знайдено', 404);
    if (w.user_id !== me.id && !(await areFriends(env, me.id, w.user_id)))
      return bad('Це тренування тобі не видно', 403);
    if (method === 'POST')
      await env.DB.prepare('INSERT OR IGNORE INTO likes (workout_id,user_id,created_at) VALUES (?1,?2,?3)')
        .bind(wid, me.id, now()).run();
    else
      await env.DB.prepare('DELETE FROM likes WHERE workout_id = ?1 AND user_id = ?2').bind(wid, me.id).run();
    const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM likes WHERE workout_id = ?1').bind(wid).first();
    return json({ likes: c.n, liked: method === 'POST' });
  }

  /* --- friends --- */
  if (p === 'friends' && method === 'GET') {
    const { results } = await env.DB.prepare(
      `SELECT f.friend_id, f.status, f.requested_by, u.handle, u.name, u.last_seen
       FROM friends f JOIN users u ON u.id = f.friend_id WHERE f.user_id = ?1`
    ).bind(me.id).all();
    return json({
      friends: (results || []).map(r => ({
        handle: r.handle, name: r.name || r.handle, status: r.status,
        incoming: r.status === 'pending' && r.requested_by !== me.id, last_seen: r.last_seen,
      })),
    });
  }

  if (p === 'friends/request' && method === 'POST') {
    const h = String(body.handle || '').trim().toLowerCase();
    if (h === me.handle) return bad('Це ти');
    const other = await env.DB.prepare('SELECT * FROM users WHERE handle = ?1').bind(h).first();
    if (!other) return bad('Такого нікнейма немає', 404);
    const existing = await env.DB.prepare('SELECT status FROM friends WHERE user_id = ?1 AND friend_id = ?2')
      .bind(me.id, other.id).first();
    if (existing) {
      /* They asked first: asking back is saying yes. */
      const inc = await env.DB.prepare('SELECT requested_by FROM friends WHERE user_id = ?1 AND friend_id = ?2').bind(me.id, other.id).first();
      if (existing.status === 'pending' && inc && inc.requested_by === other.id) {
        await env.DB.batch([
          env.DB.prepare(`UPDATE friends SET status='accepted' WHERE user_id=?1 AND friend_id=?2`).bind(me.id, other.id),
          env.DB.prepare(`UPDATE friends SET status='accepted' WHERE user_id=?1 AND friend_id=?2`).bind(other.id, me.id),
        ]);
        later(notify(env, other.id, { kind: 'friend', title: me.name || me.handle, body: 'Тепер ви друзі', tag: 'fr-' + me.handle, url: '/?open=friends' }, url.origin));
        return json({ status: 'accepted' });
      }
      return json({ status: existing.status });
    }
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO friends (user_id,friend_id,status,requested_by,created_at)
                      VALUES (?1,?2,'pending',?3,?4)`).bind(me.id, other.id, me.id, now()),
      env.DB.prepare(`INSERT INTO friends (user_id,friend_id,status,requested_by,created_at)
                      VALUES (?1,?2,'pending',?3,?4)`).bind(other.id, me.id, me.id, now()),
    ]);
    later(notify(env, other.id, { kind: 'request', title: me.name || me.handle, body: 'Хоче додати тебе в друзі · @' + me.handle, tag: 'fr-' + me.handle, url: '/?open=friends' }, url.origin));
    return json({ status: 'pending' });
  }

  if (p === 'friends/respond' && method === 'POST') {
    const h = String(body.handle || '').trim().toLowerCase();
    const other = await env.DB.prepare('SELECT * FROM users WHERE handle = ?1').bind(h).first();
    if (!other) return bad('Користувача не знайдено', 404);
    if (body.accept) {
      await env.DB.batch([
        env.DB.prepare(`UPDATE friends SET status='accepted' WHERE user_id=?1 AND friend_id=?2`).bind(me.id, other.id),
        env.DB.prepare(`UPDATE friends SET status='accepted' WHERE user_id=?1 AND friend_id=?2`).bind(other.id, me.id),
      ]);
      later(notify(env, other.id, { kind: 'friend', title: me.name || me.handle, body: 'Запит у друзі прийнято', tag: 'fr-' + me.handle, url: '/?open=friends' }, url.origin));
      return json({ status: 'accepted' });
    }
    await env.DB.batch([
      env.DB.prepare('DELETE FROM friends WHERE user_id=?1 AND friend_id=?2').bind(me.id, other.id),
      env.DB.prepare('DELETE FROM friends WHERE user_id=?1 AND friend_id=?2').bind(other.id, me.id),
    ]);
    return json({ status: 'none' });
  }

  if (p === 'friends' && method === 'DELETE') {
    const h = String(body.handle || '').trim().toLowerCase();
    const other = await env.DB.prepare('SELECT id FROM users WHERE handle = ?1').bind(h).first();
    if (!other) return bad('Користувача не знайдено', 404);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM friends WHERE user_id=?1 AND friend_id=?2').bind(me.id, other.id),
      env.DB.prepare('DELETE FROM friends WHERE user_id=?1 AND friend_id=?2').bind(other.id, me.id),
    ]);
    return json({ status: 'none' });
  }

  /* --- messages --- */
  if (p === 'messages' && method === 'GET') {
    const h = (url.searchParams.get('with') || '').trim().toLowerCase();
    if (!h) {
      const { results } = await env.DB.prepare(
        `SELECT u.handle, u.name,
                (SELECT body FROM messages m WHERE (m.from_id=u.id AND m.to_id=?1) OR (m.to_id=u.id AND m.from_id=?1)
                 ORDER BY m.created_at DESC LIMIT 1) AS last_body,
                (SELECT created_at FROM messages m WHERE (m.from_id=u.id AND m.to_id=?1) OR (m.to_id=u.id AND m.from_id=?1)
                 ORDER BY m.created_at DESC LIMIT 1) AS last_at,
                (SELECT COUNT(*) FROM messages m WHERE m.from_id=u.id AND m.to_id=?1 AND m.read_at IS NULL) AS unread
         FROM friends f JOIN users u ON u.id=f.friend_id
         WHERE f.user_id=?1 AND f.status='accepted'`
      ).bind(me.id).all();
      return json({ threads: (results || []).sort((a, b) => (b.last_at || 0) - (a.last_at || 0)) });
    }
    const other = await env.DB.prepare('SELECT id, handle, name FROM users WHERE handle = ?1').bind(h).first();
    if (!other) return bad('Користувача не знайдено', 404);
    if (!(await areFriends(env, me.id, other.id))) return bad('Листування доступне лише друзям', 403);
    const { results } = await env.DB.prepare(
      `SELECT id, from_id, body, created_at FROM messages
       WHERE (from_id=?1 AND to_id=?2) OR (from_id=?2 AND to_id=?1)
       ORDER BY created_at DESC LIMIT 100`
    ).bind(me.id, other.id).all();
    await env.DB.prepare('UPDATE messages SET read_at=?1 WHERE from_id=?2 AND to_id=?3 AND read_at IS NULL')
      .bind(now(), other.id, me.id).run();
    return json({
      with: { handle: other.handle, name: other.name || other.handle },
      messages: (results || []).reverse().map(m => ({ id: m.id, mine: m.from_id === me.id, body: m.body, at: m.created_at })),
    });
  }

  if (p === 'messages' && method === 'POST') {
    const h = String(body.to || '').trim().toLowerCase();
    const text = String(body.body || '').trim().slice(0, 2000);
    if (!text) return bad('Порожнє повідомлення');
    const other = await env.DB.prepare('SELECT id FROM users WHERE handle = ?1').bind(h).first();
    if (!other) return bad('Користувача не знайдено', 404);
    if (!(await areFriends(env, me.id, other.id))) return bad('Писати можна лише друзям', 403);
    await env.DB.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at) VALUES (?1,?2,?3,?4,?5)')
      .bind(uid(), me.id, other.id, text, now()).run();
    later(notify(env, other.id, { kind: 'msg', title: me.name || me.handle, body: text.slice(0, 140), tag: 'dm-' + me.handle, url: '/?open=chat:' + me.handle }, url.origin));
    return json({ ok: true });
  }

  /* --- joint sessions --- */
  if (p === 'invites' && method === 'GET') {
    const { results } = await env.DB.prepare(
      `SELECT i.*, u.handle AS host_handle, u.name AS host_name
       FROM invites i JOIN users u ON u.id = i.host_id
       WHERE i.cancelled_at IS NULL AND i.starts_at > ?1
         AND (i.host_id = ?2 OR EXISTS (SELECT 1 FROM invite_guests g WHERE g.invite_id=i.id AND g.user_id=?2))
       ORDER BY i.starts_at ASC LIMIT 30`
    ).bind(now() - 6 * 3600 * 1000, me.id).all();
    const out = [];
    for (const i of results || []) {
      const g = await env.DB.prepare(
        `SELECT u.handle, u.name, g.status FROM invite_guests g JOIN users u ON u.id=g.user_id
         WHERE g.invite_id = ?1`
      ).bind(i.id).all();
      const mine = (g.results || []).find(x => x.handle === me.handle);
      out.push({
        id: i.id, host: i.host_handle, host_name: i.host_name || i.host_handle,
        is_host: i.host_id === me.id, starts_at: i.starts_at, place: i.place, note: i.note,
        guests: g.results || [], my_status: i.host_id === me.id ? 'host' : (mine ? mine.status : 'pending'),
      });
    }
    return json({ invites: out });
  }

  if (p === 'invites' && method === 'POST') {
    const at = +body.starts_at;
    if (!at || at < now() - 3600 * 1000) return bad('Вкажи час у майбутньому');
    const handles = (Array.isArray(body.guests) ? body.guests : []).slice(0, 20)
      .map(h => String(h).trim().toLowerCase());
    if (!handles.length) return bad('Обери, кого кличеш');
    const id = uid();
    const stmts = [env.DB.prepare(
      'INSERT INTO invites (id,host_id,starts_at,place,note,created_at) VALUES (?1,?2,?3,?4,?5,?6)'
    ).bind(id, me.id, at, (body.place || '').slice(0, 80) || null, (body.note || '').slice(0, 200) || null, now())];
    const guests = [];
    for (const h of handles) {
      const o = await env.DB.prepare('SELECT id FROM users WHERE handle = ?1').bind(h).first();
      if (!o || !(await areFriends(env, me.id, o.id))) continue;
      guests.push(o.id);
      stmts.push(env.DB.prepare(
        `INSERT OR IGNORE INTO invite_guests (invite_id,user_id,status) VALUES (?1,?2,'pending')`
      ).bind(id, o.id));
    }
    if (stmts.length === 1) return bad('Ніхто з названих не є твоїм другом');
    await env.DB.batch(stmts);
    const when = new Date(at).toISOString();
    for (const gid of guests) later(notify(env, gid, { kind: 'invite', title: me.name || me.handle, body: 'Кличе на тренування', at: when, tag: 'inv-' + id, url: '/?open=invites' }, url.origin));
    return json({ id });
  }

  if (p === 'invites/respond' && method === 'POST') {
    const st = body.status === 'going' ? 'going' : 'declined';
    await env.DB.prepare(
      'UPDATE invite_guests SET status=?1, responded_at=?2 WHERE invite_id=?3 AND user_id=?4'
    ).bind(st, now(), String(body.id || ''), me.id).run();
    return json({ status: st });
  }

  if (p === 'invites/cancel' && method === 'POST') {
    await env.DB.prepare('UPDATE invites SET cancelled_at=?1 WHERE id=?2 AND host_id=?3')
      .bind(now(), String(body.id || ''), me.id).run();
    return json({ ok: true });
  }

  return bad('Невідомий запит', 404);
}

export default {
  /* Hourly (wrangler.toml [triggers]): the measurement reminders. */
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runReminders(env, env.APP_ORIGIN || 'https://overhuman.app'));
  },
  async fetch(req, env, ctx) {
    const url = new URL(req.url);

    if (url.pathname === '/login' && req.method === 'GET') {
      const t = url.searchParams.get('t') || '';
      if (!t) return loginPage(null, null, 'Посилання неповне.');
      const row = await env.DB.prepare(
        'SELECT * FROM login_codes WHERE token_hash = ?1 AND used_at IS NULL AND expires_at > ?2'
      ).bind(await sha256(t), now()).first();
      if (!row) return loginPage(null, null, 'Посилання вже використане або застаріле.');
      // The code is shown, never acted on: a scanner's GET leaves the login unused.
      return loginPage(row.code, t);
    }

    if (url.pathname === '/api/auth/browser-login' && req.method === 'POST') {
      const form = await req.formData();
      const t = String(form.get('t') || ''), code = String(form.get('code') || '');
      const row = await env.DB.prepare(
        'SELECT * FROM login_codes WHERE token_hash = ?1 AND used_at IS NULL AND expires_at > ?2'
      ).bind(await sha256(t), now()).first();
      if (!row) return loginPage(null, null, 'Посилання вже використане або застаріле.');
      const r = await consumeCode(env, row.email, code);
      if (r.error) return loginPage(null, null, r.error);
      const u = await userForEmail(env, row.email);
      const token = await createSession(env, u.id);
      // The cookie is HttpOnly, so the app's own fetch layer cannot read it —
      // it authenticates with a bearer token it holds itself. Without handing
      // the token over here, signing in on this page left the app still signed
      // out and the button looked broken. The app strips the hash on arrival.
      return new Response(null, {
        status: 303,
        headers: { location: '/#t=' + token, 'set-cookie': `oh_token=${token}; Path=/; Max-Age=${SESSION_TTL / 1000}; HttpOnly; Secure; SameSite=Lax` },
      });
    }

    if (url.pathname.startsWith('/api/')) {
      try { return await api(req, env, url, ctx); }
      catch (e) { console.log('api error', e && e.stack || e); return bad('Внутрішня помилка', 500); }
    }

    return env.ASSETS.fetch(req);
  },
};

