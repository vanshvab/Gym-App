/* OVERHUMAN — Cloudflare Worker: API + static app.
   Sign-in is passwordless and deliberately two-step. The emailed button only
   opens a page (a GET, safe for the scanners that follow every link in an
   inbox). Signing in needs the code posted from that page or typed into the
   app — an action no scanner takes. */

import { mapFile } from './map.js';
import { researchPut, researchDrop, researchGet } from './research.js';
import { notify, saveSub, dropSub, vapidPublic, saveReminder, runReminders, saveSupps, runSupps, L, saveLang, setRest, clearRest, saveSettings, savePlan, runPlans, runInviteSoon } from './push.js';
export { RestTimer } from './push.js';
import { oauthStart, oauthCallback, oauthExchange, oauthPhoto, oauthNew, newKeep, newDrop, newCookie, issueExchange, oauthSweep, OA_STATE_COOKIE, oaStateFromCookie } from './oauth.js';
import { readBody, readRaw, readForm, str, list, recs } from './input.js';
import { secure } from './headers.js';
import { appPreflight, appReadable } from './native.js';
import { swapRoute, weeklyRoute, weeklyPrefsRoute, runWeekly, draftRoute } from './ai-coach.js';
import { suppLabelRoute } from './supp-lookup.js';
import { mealRoute, MEAL } from './meal.js';
import { gscanRoute, GSCAN } from './gear-scan.js';
import { voiceRoute, voiceSeen, VOICE } from './voice.js';
import { gymFindRoute } from './gym-find.js';
import { weatherRoute } from './weather.js';
import { avatarRoute, avatarTables } from './avatar.js';
import { importStructureRoute } from './import-ai.js';
import { aiGuard, aiBudgetWatch, ownerAlert, guardLimits, aiNewAccount, aiSpentByAge, aiSeat, aiSeatMove, aiMonthOver, aiVendor } from './ai-guard.js';
import { aiFault, aiFaultOf, aiKeyAlarm, aiKeyOk, aiSweep } from './ai-fault.js';
import { noThink } from './ai-think.js';
import { bodyAiRoute } from './body-ai.js';
import { accountRoute } from './account.js';
import { consentRoute, consentGranted, consentNote, aiFeatOff, withoutCycle, consentSettle, consentVersion, withoutPreg, pregMarks, CYCLE_PG_V } from './consent.js';
import { ageRoute, accountAge, ageGate, ageNew, ageBirth, MINOR_SYSTEM, minorScreen, minorSignal, minorLog } from './age.js';
import { safetyRoute, safetyTables, notBlockedSql, blockBetween, isOwner, notHiddenSql, modRefusal, feedShownSql, mutedHandles } from './safety.js';
import { photoRoute, photoResolve, photoRecheck, heldCount, wordsRefused } from './moderation.js';
import { shareRoute, shareOpen, sharesFor, shareReportText } from './shares.js';
import { inviteRoute, inviteWho, socialWithin, PENDING_OUT_MAX } from './invite.js';
import { socialRoute, socialTables, canSeeWorkouts, followRequests, followStateOf, canMessage, chatStateOf, chatRequests } from './social.js';
import { profileRoute, profileTables, profPrefs, profOpen, profCutPost, profShownSql, profFace, profFaces } from './profile.js';
import { reactRoute, reactionsFor } from './reactions.js';
import { replyTarget, editText, msgEdit, msgDelete, msgExtra } from './messages.js';
import { competeRoute } from './compete.js';
import { familyRoute } from './family.js';
import { liveRoute, liveOpen, liveSweep } from './live.js';
import { mcpHandle, mcpProtectedResource, mcpAuthServer, mcpRegister, mcpAuthorize, mcpToken, mcpRevoke, mcpRequestInfo, mcpDecide, mcpGrants, mcpServices, mcpGrantRevoke, mcpGrantWrite, mcpGrantCycle, mcpTables, mcpSweep, mcpOrigin } from './mcp.js';
import { canComment } from './social.js';
import { claudeWaits, mcpChanges, mcpChangesDone, mcpAdvicePut } from './mcp-write.js';
import { ownApiList, ownApiMake, ownApiDrop, ownApiRead } from './own-api.js';
import { linksStatus, linkConnect, linkCallback, linkDisconnect, linkWaiting, linkFile, linkTaken, linkHook, linksSweep, linksHeld } from './links.js';
import { garminStatus, garminConnect, garminCallback, garminDisconnect, garminWaitlist, garminData, garminWebhook, garminPersonalKey, garminPersonalPull, garminPersonalFile, garminCron, garminCapture, garminWorkouts, garminWorkoutRows, gmStateFromCookie } from './garmin.js';
import { sha256Hex as sha256, randomHex, sixDigits, sameHex, uid } from './lib/crypto.js';
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { schemaReady } from './schema.js';
import { dispatch, checkRoutes } from './router.js';
import { appleReady, appleNonce, appleSignIn, appleStart, appleCallback, appleEvents, appleSweep } from './apple.js';
import { reviewCode, reviewId } from './review.js';
import { foodFixSubmit, foodFixGet, foodFixRollback, foodFixSweep } from './food-fix.js';
import { retentionSweep } from './retention.js';
import { billingRoute, stripeWebhook, billingCron, planRefuses, aiMax, integrationsFull, freePlan, proShown, proItemsRoute, proAmong } from './billing.js';
import { giveRoute, planOfPerson, openWaiting } from './give.js';
import { giftRoute } from './gift.js';
import { adminGate, adminMe, adminRoute, adminAccessFor, adminDaily } from './admin.js';

const CODE_TTL = 10 * 60 * 1000;          // a login code lives 10 minutes
const SESSION_TTL = 180 * 24 * 3600 * 1000;
const MAX_ATTEMPTS = 5;                    // wrong codes per code
/* Limits on guessing. A code has a million values; without a daily cap one
   address could be tried about 2,400 times a day (5 wrong per code, a new code
   every 3 minutes). These bound it per address and per network. */
const CODE_FAILS_DAY = 15;                // wrong codes per address per 24 h
const CODE_REQS_DAY = 12;                 // codes requested per address per 24 h
const IP_WINDOW = 15 * 60 * 1000, IP_MAX = 40;   // sign-in calls per network per 15 min

const now = () => Date.now();
/* The one rule for a message waiting to be read by ?1 (Rule E): the More badge (/api/pulse) and
   each row of the list of chats (/api/messages) both count with it, so they cannot disagree.
   A chat that is open — a friend's, or one opened by a yes (chat_perms) — not across a block, and
   no message held for moderation. `m` is the alias of the messages table in the query. Someone
   no longer a friend, with no yes, is not counted (worker-social-preview.test.js); the list showed
   "1" on such a chat while the badge showed none (worker-chat-list-unread.test.js). */
const unreadSql = m => `${m}.to_id=?1 AND ${m}.read_at IS NULL AND ${m}.deleted_at IS NULL
  AND ${m}.from_id IN (SELECT friend_id FROM friends WHERE user_id=?1 AND status='accepted'
                       UNION SELECT owner_id FROM chat_perms WHERE asker_id=?1 AND status='ok'
                       UNION SELECT asker_id FROM chat_perms WHERE owner_id=?1 AND status='ok')
  AND ${notBlockedSql(m + '.from_id', '?1')} AND ${notHiddenSql('message', m + '.id', m + '.from_id', '?1')}`;
const bad = (msg, status = 400) => json({ error: msg }, status);

const normEmail = e => String(e || '').trim().toLowerCase();
const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* The nickname a new account starts with, until the person picks their own:
   random, the same for every way of signing in. */
const newHandle = () => 'athlete' + randomHex(4);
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

/* ---------- letters ----------
   One layout for every letter the app sends: the wordmark, a heading, the
   body, an optional block (the code), an optional button, a quiet footnote.
   Light, because mail apps repaint letters on their own: Gmail turned the dark
   version light and left the white wordmark invisible on white. A light
   letter is what every client either shows as is or darkens consistently, and
   the wordmark is a badge with its own dark tile, readable on either. System
   fonts, tables only. Each letter is written in the reader's language. */
const MAIL = {
  uk: { h: 'Запит на вхід', lead: 'Твій код доступу. Введи його у застосунку:',
    or: 'Або, якщо ти читаєш цей лист на тому ж пристрої, увійди одним дотиком. Застосунок додано на головний екран? Тоді введи код у ньому: кнопка відкриє браузер, а не застосунок.',
    btn: 'Увійти без коду', foot: 'Код дійсний 10 хвилин. Вхід запитано не тобою? Просто видали цей лист — нічого не станеться.',
    subj: c => `${c} — код входу в OVERHUMAN` },
  en: { h: 'Sign-in request', lead: 'Your access code. Enter it in the app:',
    or: 'Or, if you are reading this on the same device, sign in with one tap. Added the app to your Home Screen? Then enter the code there: the button opens the browser, not the app.',
    btn: 'Sign in without a code', foot: 'The code works for 10 minutes. If you did not ask to sign in, delete this letter — nothing will happen.',
    subj: c => `${c} — your OVERHUMAN sign-in code` },
};
/* The letter that confirms deleting an account (worker/account.js). */
const ERASE_MAIL = {
  uk: { h: 'Видалення акаунта', lead: 'Код, щоб підтвердити видалення акаунта OVERHUMAN і всіх даних на сервері:',
    foot: 'Код дійсний 10 хвилин. Видалення запитано не тобою? Нічого не роби: без коду акаунт лишиться.',
    subj: c => `${c} — підтвердження видалення акаунта OVERHUMAN` },
  en: { h: 'Deleting your account', lead: 'Your code to confirm deleting your OVERHUMAN account and all its data on our server:',
    foot: 'The code works for 10 minutes. Did not ask for this? Do nothing: without the code the account stays.',
    subj: c => `${c} — confirm deleting your OVERHUMAN account` },
};
/* rows: [[label, text], …], a list of labelled lines (worker/billing-mail.js) */
function letter({ lang, heading, lead, block, more, rows, button, foot }) {
  const t = MAIL[lang] || MAIL.uk;
  return `<!doctype html><html lang="${lang === 'en' || lang === 'no' ? lang : 'uk'}"><head><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"></head>
<body style="margin:0;background:#F2F3F5;padding:32px 12px;font-family:-apple-system,Segoe UI,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:460px;background:#FFFFFF;border-radius:18px" cellpadding="0" cellspacing="0"><tr><td style="padding:28px 26px 30px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td><img src="https://overhuman.app/img/mail-badge.png" width="200" height="48" alt="OVERHUMAN" style="display:block;border:0;border-radius:12px;color:#0B0D12;font-size:17px;font-weight:800;letter-spacing:.06em"></td></tr>
<tr><td style="color:#0B0D12;font-size:19px;font-weight:700;padding-top:26px">${esc(heading)}</td></tr>
${lead ? `<tr><td style="color:#4A5260;font-size:15px;line-height:1.55;padding-top:8px">${esc(lead)}</td></tr>` : ''}
${block ? `<tr><td style="padding-top:16px"><div style="display:inline-block;background:#F2F3F5;border:1px solid #E1E4E9;border-radius:12px;
padding:16px 26px;color:#0B0D12;font-size:36px;font-weight:800;letter-spacing:.22em;font-family:ui-monospace,SFMono-Regular,Menlo,monospace">${esc(block)}</div></td></tr>` : ''}
${more ? `<tr><td style="color:#4A5260;font-size:15px;line-height:1.55;padding-top:24px">${esc(more)}</td></tr>` : ''}
${(rows || []).map(([k, v]) => `<tr><td style="color:#4A5260;font-size:15px;line-height:1.55;padding-top:14px"><b style="color:#0B0D12">${esc(k)}</b><br>${esc(v)}</td></tr>`).join('')}
${button ? `<tr><td style="padding-top:14px"><a href="${button.href}" style="display:inline-block;background:#0B0D12;color:#FFFFFF;text-decoration:none;
padding:14px 24px;border-radius:12px;font-weight:600;font-size:15px">${esc(button.label)}</a></td></tr>` : ''}
${foot ? `<tr><td style="color:#7A828F;font-size:13px;line-height:1.55;padding-top:24px">${esc(foot)}</td></tr>` : ''}
</table></td></tr></table></td></tr></table></body></html>`;
}

async function sendLoginEmail(env, email, code, token, origin, lang) {
  const url = `${origin}/login?t=${token}`;
  const t = MAIL[lang] || MAIL.uk;
  // The button is a plain link to a page that only displays. Nothing here signs anyone in.
  const html = letter({ lang, heading: t.h, lead: t.lead, block: code, more: t.or, button: { href: url, label: t.btn }, foot: t.foot });
  return sendLetter(env, email, t.subj(code), html);
}
async function sendEraseEmail(env, email, code, lang) {
  const t = ERASE_MAIL[lang] || ERASE_MAIL.uk;
  return sendLetter(env, email, t.subj(code), letter({ lang, heading: t.h, lead: t.lead, block: code, foot: t.foot }));
}

async function sendLetter(env, email, subject, html, replyTo, extraHeaders) {
  const key = env.RESEND_API_KEY;
  const from = env.MAIL_FROM || 'OVERHUMAN <onboarding@resend.dev>';
  /* Returns whether the letter actually left. The caller must not tell
     anyone a code was sent unless it was: a rotated API key, an unverified
     sending domain or a provider outage all end here, and when this function
     swallowed them the app showed "Code sent", a six-box code field and a
     Sign in button over a letter that was never going to arrive. Nothing on
     the screen could tell the difference, and the only trace was a line in a
     log nobody reads. */
  /* Never the code itself in a log: a log is read by more people than a mailbox. */
  if (!key) { console.log('RESEND_API_KEY missing; no letter sent'); return false; }
  /* A deadline and a catch: unreachable or hanging, Resend ends here as "not
     sent", and the caller shows its message instead of a 500 or a spinner. */
  let res;
  try { res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    /* One subject per letter. With the same subject every time, Gmail and
       Apple Mail stacked every code into one conversation, the newest buried
       under the old, expired ones. The code in the subject also lets it be
       read off the notification. The header is the one Gmail honours for
       "do not thread this". */
    body: JSON.stringify({ from, to: [email], subject, html, reply_to: replyTo,
      headers: Object.assign({ 'X-Entity-Ref-ID': randomHex(12) }, extraHeaders || {}) }),
  }); } catch (e) { console.log('resend unreachable', e && e.name); return false; }
  /* The status and Resend's error name (a fixed code), never its message:
     a provider's text has no place in a log. */
  if (!res.ok) {
    let name = '';
    try { const j = await res.json(); name = j && typeof j.name === 'string' && /^[a-z_]{1,40}$/.test(j.name) ? j.name : '' } catch (e) {}
    console.log('resend failed', res.status, name);
    return false;
  }
  return true;
}

/* The page the emailed button opens. It does not sign in on its own — a
   scanner following every link in an inbox only ever GETs it — and it no
   longer shows the code, which is kept only as a hash. Signing in here is a
   POST of the link's own one-time token, which only the mailbox has. */
/* A request a browser sent from another site. Browsers name where a POST
   came from in Sec-Fetch-Site and Origin; either one saying "not this
   origin" (an opaque "null" included) is enough. A client that sends
   neither is not a browser following a page, and is let through. */
function crossSite(req, url) {
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return true;
  const origin = req.headers.get('origin');
  return !!origin && origin !== url.origin;
}
function loginPage(ready, token, msg, status = 200) {
  const body = ready
    ? `<p class="lead">Увійти в OVERHUMAN у цьому браузері?</p>
       <p class="hint">Код із листа можна ввести і в застосунку.</p>
       <form method="POST" action="/api/auth/browser-login">
         <input type="hidden" name="t" value="${esc(token)}">
         <button type="submit">Увійти в цьому браузері</button>
       </form>`
    : `<p class="lead">${esc(msg || 'Посилання недійсне або застаріле.')}</p>
       <p class="hint">Запроси новий код у застосунку.</p>`;
  return new Response(`<!doctype html><html lang="uk"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>OVERHUMAN — код доступу</title>
<style>
/* The app's own fonts, from this origin: no CDN (CLAUDE.md), and the CSP
   allows fonts only from 'self'. */
@font-face{font-family:'Onest';font-weight:400;font-display:swap;src:url(/fonts/onest-latin-400.woff2) format('woff2'),url(/fonts/onest-cyrillic-400.woff2) format('woff2')}
@font-face{font-family:'Onest';font-weight:700;font-display:swap;src:url(/fonts/onest-latin-700.woff2) format('woff2'),url(/fonts/onest-cyrillic-700.woff2) format('woff2')}
@font-face{font-family:'Unbounded';font-weight:800;font-display:swap;src:url(/fonts/unbounded-latin-800.woff2) format('woff2'),url(/fonts/unbounded-cyrillic-800.woff2) format('woff2')}
:root{--bg:#06080C;--bg2:#0C1016;--line:#1F2835;--fg:#F2F6FB;--fg2:#8694A8;--fg3:#515C6B;--sig:#9FC4FF}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:400 15px/1.6 'Onest',-apple-system,sans-serif;
 min-height:100vh;display:grid;place-items:center;padding:32px max(18px,env(safe-area-inset-left,0px))}
.wrap{width:100%;max-width:420px;text-align:center}
.mark{display:block;margin:0 auto;width:235px;height:40px}
.lead{color:var(--fg2);font-size:14px;margin:34px 0 0}
.code{font-family:'Unbounded',Arial,sans-serif;font-weight:800;font-size:46px;
 letter-spacing:.22em;margin:16px 0 0;font-variant-numeric:tabular-nums;text-indent:.22em}
.hint{color:var(--fg3);font-size:13px;margin:18px 0 0}
form{margin-top:26px}
button{width:100%;background:#fff;color:var(--bg);border:0;border-radius:9px;padding:15px;
 font-family:'Onest',Arial,sans-serif;font-weight:700;letter-spacing:.07em;text-transform:uppercase;
 font-size:13px;cursor:pointer}
.ok{color:var(--sig);font-size:15px;margin-top:26px}
</style></head><body><div class="wrap">
<img class="mark" src="/img/mail-mark.png" width="235" height="40" alt="OVERHUMAN">
${body}
</div></body></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

async function createSession(env, userId) {
  const token = randomHex(32);
  await env.DB.prepare(
    'INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?1,?2,?3,?4)'
  ).bind(await sha256(token), userId, now(), now() + SESSION_TTL).run();
  return token;
}

/* A code is stored only as a hash salted with its own row id, so the table
   alone does not let anybody sign in, and compared in constant time. */
const codeHash = (id, code) => sha256('login:' + id + ':' + code);
/* The columns and table the limits need, added to databases made before
   them. Once per database (lib/db.js), not once per isolate: tests and the
   two Cloudflare accounts each have their own. */
async function authTables(env) { return once(env, 'auth', authMake); }
async function authMake(env) {
  await env.DB.prepare('ALTER TABLE login_codes ADD COLUMN code_hash TEXT').run().catch(() => {});
  await env.DB.prepare('DROP TABLE IF EXISTS auth_hits').run().catch(() => {});   // replaced by rate_hits
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS rate_hits (k TEXT NOT NULL, at INTEGER NOT NULL, until INTEGER NOT NULL)`).run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_rate_hits ON rate_hits(k, at)').run();
}
/* Calls per network, per bucket. One more call from this address in this
   bucket; false when it is over the limit. The address is kept only as a
   hash salted with the bucket, and each row carries its own expiry, so the
   nightly sweep never cuts a long window short. */
const RATE = {
  auth:     { max: IP_MAX, win: IP_WINDOW },              // sign-in: codes, verify, the letter page
  hevy:     { max: 20, win: 60 * 60 * 1000 },             // reading a Hevy key
  usda:     { max: 60, win: 15 * 60 * 1000 },             // generic food search
  gymfind:  { max: 30, win: 15 * 60 * 1000 },             // a gym on the map, on Search only (worker/gym-find.js)
  weather:  { max: 30, win: 15 * 60 * 1000 },             // the forecast for a workout outside (worker/weather.js)
  research: { max: 10, win: 7 * 24 * 3600 * 1000 },       // a phone sends at most once a week
  ownkey:   { max: 60, win: 15 * 60 * 1000 },             // wrong keys to a person's own API (worker/own-api.js)
  links:    { max: 3000, win: 60 * 1000 },                // notices from Wahoo, Polar and Hammerhead, all users behind few addresses
  garmin:   { max: 6000, win: 60 * 1000 },                // Garmin's push servers, all users behind few addresses
  garminplan: { max: 120, win: 15 * 60 * 1000 },          // planned workouts for a Garmin (worker/garmin-plan.js)
  billing:  { max: 60, win: 15 * 60 * 1000 },             // Pro: checkout, portal, cancel, withdraw (worker/billing.js)
  apple:    { max: 3000, win: 60 * 1000 },                // Apple's notices about accounts, all from its few addresses; signed
  stripe:   { max: 6000, win: 60 * 1000 },                // Stripe's notifications, all from its few addresses; signed
  claude:   { max: 3000, win: 60 * 1000 },
  admin:    { max: 120, win: 60 * 1000 },                // the owner's admin panel, counted after the owner gate (worker/admin.js)
  share:    { max: 60, win: 15 * 60 * 1000 },             // a program behind a link, before an account (worker/shares.js)
  live:     { max: 400, win: 15 * 60 * 1000 },
  liveme:   { max: 240, win: 15 * 60 * 1000 },            // the phone sharing where it is: a batch of places every ~15 s, Start, Stop, addresses (worker/live.js)            // a relative's map from a letter, polled every ~15 s, a few people behind one network (worker/live.js)
  invite:   { max: 30, win: 15 * 60 * 1000 },             // who is behind an invite link, before an account (worker/invite.js)                // Claude's sign-in calls: every Claude user comes from Anthropic's few addresses
};
/* The network an address stands for. An IPv6 address is counted by its /64:
   one connection is normally handed a whole /64, so each address in it is
   the same caller. IPv4 is the address itself. */
function ipNet(ip) {
  ip = String(ip || '').trim().toLowerCase();
  if (ip.indexOf(':') < 0) return ip;
  const four = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);      // an IPv4 address written as IPv6
  if (four) return four[1];
  const [head, tail] = ip.split('::');
  const h = head ? head.split(':') : [], tl = tail != null && tail !== '' ? tail.split(':') : [];
  const groups = tail == null ? h : h.concat(Array(Math.max(0, 8 - h.length - tl.length)).fill('0'), tl);
  return groups.slice(0, 4).map(g => (parseInt(g, 16) || 0).toString(16)).join(':') + '::/64';
}
async function rateAllowed(env, req, bucket) {
  const ip = ipNet(req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') || '');
  if (!ip) return true;
  await authTables(env);
  const R = RATE[bucket], k = await sha256(bucket + ':' + ip), t = now();
  await env.DB.prepare('DELETE FROM rate_hits WHERE k = ?1 AND at < ?2').bind(k, t - R.win).run();
  /* Counted and recorded in one statement: calls arriving together cannot
     all read the count from before any of them. */
  const r = await env.DB.prepare(
    'INSERT INTO rate_hits (k, at, until) SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM rate_hits WHERE k = ?1) < ?4'
  ).bind(k, t, t + R.win, R.max).run();
  return !!(r && r.meta && r.meta.changes);
}
const ipAllowed = (env, req) => rateAllowed(env, req, 'auth');
const tooMany = () => bad('Забагато запитів з цієї мережі. Спробуй пізніше', 429);
/* What one account may keep in the feed (POST /api/workouts). The app sends
   at most 40 sessions a call, each about 0.2–1 KB ({stim, exercises: name and
   set count}); a 5-year Hevy import is about 1,300–2,500 sessions, sent in a
   day. Each limit is several times that, and together they keep one account
   from filling the database:
   - perRequest: 50 sessions a call (as before);
   - payload: 16 KB a session (was cut at 200 KB, which broke the JSON);
   - rows: 20,000 sessions an account (two a day for 27 years);
   - bytes: 32 MB of payload an account;
   - newPerDay: 5,000 new sessions in 24 hours (a 5-year import in one day, twice). */
const WK_LIMITS = { perRequest: 50, payload: 16 * 1024, rows: 20000, bytes: 32 * 1024 * 1024, newPerDay: 5000 };
/* A code, worded on the phone (data/api.js SRV_SAY → strings net.tooMany). */
const tooManyMine = () => json({ error: 'social.many' }, 429);

async function consumeCode(env, email, code) {
  const day = await env.DB.prepare(
    'SELECT COALESCE(SUM(attempts), 0) AS n FROM login_codes WHERE email = ?1 AND created_at > ?2'
  ).bind(email, now() - 24 * 3600 * 1000).first();
  if (day && day.n >= CODE_FAILS_DAY) return { error: 'Забагато невдалих спроб. Спробуй завтра', status: 429 };
  const row = await env.DB.prepare(
    `SELECT * FROM login_codes WHERE email = ?1 AND used_at IS NULL AND expires_at > ?2
     ORDER BY created_at DESC, rowid DESC LIMIT 1`
  ).bind(email, now()).first();
  if (!row) return { error: 'Код не знайдено або він застарів', status: 401 };
  if (row.attempts >= MAX_ATTEMPTS) return { error: 'Забагато спроб. Запроси новий код', status: 429 };
  /* The attempt is claimed before the code is compared, in one statement that
     also checks both limits, so answers sent at the same moment each take a
     try of their own: no two of them can read the same count. A right code
     gives its try back below, so the counts stay wrong guesses only. */
  const claim = await env.DB.prepare(
    `UPDATE login_codes SET attempts = attempts + 1
      WHERE id = ?1 AND used_at IS NULL AND attempts < ?2
        AND (SELECT COALESCE(SUM(attempts), 0) FROM login_codes WHERE email = ?3 AND created_at > ?4) < ?5
      RETURNING attempts`
  ).bind(row.id, MAX_ATTEMPTS, email, now() - 24 * 3600 * 1000, CODE_FAILS_DAY).first();
  if (!claim) {
    const again = await env.DB.prepare(
      'SELECT COALESCE(SUM(attempts), 0) AS n FROM login_codes WHERE email = ?1 AND created_at > ?2'
    ).bind(email, now() - 24 * 3600 * 1000).first();
    if (again && again.n >= CODE_FAILS_DAY) return { error: 'Забагато невдалих спроб. Спробуй завтра', status: 429 };
    return { error: 'Забагато спроб. Запроси новий код', status: 429 };
  }
  const typed = str(code, 12);
  /* A row written before codes were hashed lives at most ten minutes. */
  const good = row.code_hash ? sameHex(await codeHash(row.id, typed), row.code_hash)
    : !!row.code && sameHex(row.code, typed);
  if (!good) return { error: 'Код не збігається', status: 401 };
  /* Single use even when two answers arrive together. */
  const r = await env.DB.prepare('UPDATE login_codes SET used_at = ?1, attempts = attempts - 1 WHERE id = ?2 AND used_at IS NULL').bind(now(), row.id).run();
  if (!r || !r.meta || !r.meta.changes) return { error: 'Код не знайдено або він застарів', status: 401 };
  return { ok: true };
}

async function userForEmail(env, email) {
  let u = await env.DB.prepare('SELECT * FROM users WHERE email = ?1').bind(email).first();
  if (u) return u;
  const id = reviewId(env, email, uid());
  let handle = newHandle();
  for (let i = 0; i < 5; i++) {
    const taken = await env.DB.prepare('SELECT 1 FROM users WHERE handle = ?1').bind(handle).first();
    if (!taken) break;
    handle = newHandle();
  }
  await env.DB.prepare(
    'INSERT INTO users (id, email, handle, name, created_at) VALUES (?1,?2,?3,?4,?5)'
  ).bind(id, email, handle, null, now()).run();
  await openWaiting(env, { id, email }).catch(e => console.log('gift waiting', e && e.message));   // never in the way of a sign-in
  return await env.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(id).first();
}

const pub = u => ({ id: u.id, handle: u.handle, name: u.name || u.handle, last_seen: u.last_seen });
/* What every door answers to the person themselves: the session, and whose account it is. The address is the account's own,
   not the one typed on this phone; `named` is the account's name, '' when it has none (pub() puts the nickname there). */
const signedInAs = async (env, u, via, photo) => ({ token: await createSession(env, u.id), user: pub(u), email: u.email, named: u.name || '', via: via || '', photo: !!photo });

/* ---------- friends ---------- */
async function areFriends(env, a, b) {
  const r = await env.DB.prepare(
    `SELECT 1 FROM friends WHERE user_id = ?1 AND friend_id = ?2 AND status = 'accepted'`
  ).bind(a, b).first();
  return !!r;
}

/* ---------- the AI layer: who answers, and what it is allowed to cost ----------

   One provider: Anthropic. AI requests go to Anthropic and nowhere else;
   AI_UP holds that one host, and test/ai-hosts.test.js fails on any other
   model host in worker/.
   The domain never learns which model answered: aiAsk() takes a prompt and
   returns text, or {off}. Without its key the layer is off and every feature
   shows its rule-made answer — the app keeps working with nothing configured.

   A route with a fixed plan of models (opt.plan) tries them in order: a 429,
   any 5xx, a timeout or a reply that is not JSON moves to the next. A 400
   does NOT: a request refused as malformed would be refused again, and
   retrying it only spends money twice to get the same answer.

   THE BACKUP MODEL (Ivan, 21 Dec: «як бекап, якщо один перестає працювати,
   його підхоплює інший», then «роби те, що доступно і не перешкоджає, не
   ламає закон»). When a Claude model has a bad minute — 529 overloaded, any
   5xx, Anthropic's own 429, or the connection failing before an answer — the
   same question goes ONCE to the other model of the pair in AI_FALLBACK, at
   the same provider, under the same key, the same consent and the same age
   rules (checked once, before the first call; the child-safety brief rides
   on the retry too). Nothing goes to another company: a new provider for
   health data is a contract and a privacy-page change, not a retry.
   Not retried:
     a 400 or any other 4xx          our request; the other model refuses it too
     a key, permission or credit     the account, not the model (ai-fault.js)
     our own ceilings                aiReserve said no before anything was sent
     our own deadline                the call was sent and is usually billed,
                                     and a second full wait would run past what
                                     the phone waits (30 s on most routes)
   The money follows the call actually made: before the backup is asked, the
   call's ONE ledger row is re-reserved at the backup model's price and tier
   (aiRetake) and every ceiling is checked again with it; refused, the person
   hears the same "did not answer" as when nobody answered. One row, so a
   retry is not a second request in the abuse guard's minute. Body fat from
   photos never takes a backup here (worker/body-ai.js has its own plan:
   Sonnet, Sonnet again, Opus — never a weaker model; when all of them are
   busy it says "did not answer" instead of a worse number).
   Anthropic's server-side `fallbacks` (beta, for a refusal) is not used:
   every route here runs Claude Haiku 5.5, which has none, and a body-photo
   refusal is an answer the body-fat route handles itself.
   The log line says the feature, which model, which model next and the
   kind of failure — never the question, never the answer.

   MONEY. What one account and the whole app may spend:
     every model         the account's month (worker/ai-guard.js aiSeat;
                         Ivan, 24 Dec): $1 at each provider, $2 in all,
                         every feature together
     the strong ones (Sonnet, Opus and up)  a generous allowance a day
                         (AI_STRONG_DAY, 30): a body-fat photo is one call
     abuse, any model    worker/ai-guard.js (🛡): calls a minute and an hour,
                         far past a hand on a phone
     the whole app       AI_DAY_USD is a SIGNAL: Ivan gets a letter at half,
                         80 % and all of it, and people are still served;
                         AI_DAY_USD_MAX is the circuit breaker for a loop in
                         our own code
   When a ceiling is hit the answer is {off:true,reason:'limit',limit,retry}
   (and left, the percent of the month unspent, when the month has no room)
   — retry is how many milliseconds until the person can ask again, which the
   phone turns into "try again at 14:30" (aiLimitText) — and the feature falls
   back to its rules, the same path as nothing configured.

   KEYS never leave this file: not to the client, not into a log line, not
   into an error message. The upstreams are fixed constants here; nothing in
   a request chooses where it goes (SECURITY.md: a proxy, never a relay). */

const AI_UP = {
  claude:   { url: 'https://api.anthropic.com/v1/messages', key: 'AI_IMPORT_KEY',    model: 'AI_IMPORT_MODEL' },
};
/* Prices per 1M tokens, read on 24 Dec 2026 at
   https://platform.claude.com/docs/en/about-claude/pricing. The ledger and
   every ceiling, the account's month included, are counted with them, so a
   price that changes there is changed here. Claude Haiku 5.5 is the tier for
   prompts up to 100 000 tokens, the only one our prompts can reach. */
const AI_PRICE = {
  'claude-haiku-5-5':  { in: 0.10, out: 0.50 },
  'claude-sonnet-5-5': { in: 2.00, out: 10.00 },
  'claude-opus-5-5':   { in: 4.00, out: 20.00 },
};
const AI_PRICE_FALLBACK = { in: 1.00, out: 4.00 };   /* an unknown model is assumed dear */
/* The backup for each model, at the same provider (see THE BACKUP MODEL
   above). Sonnet → Haiku: every route that reaches aiAsk or aiAskImage is a
   reading or a short text Haiku is the default for, so the backup does the
   same job. Haiku → Sonnet: the stronger model, re-reserved at its price and
   counted on the strong allowance like any Sonnet call. */
const AI_FALLBACK = {
  'claude-sonnet-5-5': 'claude-haiku-5-5',
  'claude-haiku-5-5':  'claude-sonnet-5-5',
};
/* Features that never take a backup model: a body-fat number from a weaker
   model would be a worse number shown as the same thing. */
const AI_NO_FALLBACK = ['bodyfat_photo'];
function aiFallbackOf(kind, model) { return AI_NO_FALLBACK.includes(kind) ? '' : (AI_FALLBACK[model] || ''); }
/* Which models have an allowance: Sonnet and anything above it. Decided by
   the name, so a new Opus or Mythos model is limited the day it is set,
   without an edit here. */
const AI_STRONG = /sonnet|opus|mythos|fable/i;
const aiTier = model => AI_STRONG.test(String(model || '')) ? 'strong' : 'light';
const AI_TIMEOUT = 20000;
const AI_IMG_TIMEOUT = 25000;

const aiNum = (v, d) => { const n = parseFloat(v); return isFinite(n) && n >= 0 ? n : d; };
function aiLimits(env) {
  return {
    strongDay: aiNum(env.AI_STRONG_DAY, 30),
    dayUsd:    aiNum(env.AI_DAY_USD, 2),
    dayUsdMax: aiNum(env.AI_DAY_USD_MAX, 25),
    maxTokens: Math.round(aiNum(env.AI_MAX_TOKENS, 600)),
    inChars:   Math.round(aiNum(env.AI_IN_CHARS, 8000)),
    imgDays:   Math.round(aiNum(env.AI_IMG_CACHE_D, 30)),
  };
}
function aiProviders(env) {
  return String(env.AI_PROVIDERS || 'claude').split(',')
    .map(s => s.trim().toLowerCase())
    .filter(p => AI_UP[p] && env[AI_UP[p].key] && env[AI_UP[p].model]);
}
/* The most tokens one picture can cost as input, for the reservation: the
   high-resolution tier's ceiling
   (https://platform.claude.com/docs/en/build-with-claude/vision). */
const AI_IMG_TOKENS = 4784;
/* The most tokens a text can be, for a reservation: a token is at least one
   byte of UTF-8. Four characters a token is right for English and far too
   little for Ukrainian, and a reservation under the bill lets the month pass
   its cap. The row is settled at the real count. */
function aiTextTokens(s) { return new TextEncoder().encode(String(s || '')).length; }
function aiCost(model, tin, tout) {
  const p = AI_PRICE[model] || AI_PRICE_FALLBACK;
  return (tin / 1e6) * p.in + (tout / 1e6) * p.out;
}

/* The ledger. Columns beyond the original four are added on first use, so a
   database made before this existed needs no migration run by hand. */
async function aiTables(env) { return once(env, 'ai', aiMake); }
async function aiMake(env) {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS ai_calls (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, created_at INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_ai_calls_user ON ai_calls(user_id, created_at)`),
    env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_ai_calls_at ON ai_calls(created_at)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS ai_cache (
      hash TEXT PRIMARY KEY, kind TEXT NOT NULL, text TEXT NOT NULL, created_at INTEGER NOT NULL)`),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS owner_alerts (k TEXT PRIMARY KEY, at INTEGER NOT NULL)'),
  ]);
  for (const c of ['provider TEXT', 'model TEXT', 'tok_in INTEGER', 'tok_out INTEGER', 'usd REAL', 'tier TEXT', 'job TEXT', 'fresh INTEGER', 'vendor TEXT'])
    await env.DB.prepare('ALTER TABLE ai_calls ADD COLUMN ' + c).run().catch(() => {});
}
/* The allowances, checked with the call's own reservation counted (`own`,
   taken back out of the totals). Returns null, or {no, retry}: which one,
   and how many ms until the person may ask again.
     strong   Sonnet and up: AI_STRONG_DAY calls a person a day
     breaker  the whole app past AI_DAY_USD_MAX in a day — a loop in our code
   The account's month is checked by aiSeat (worker/ai-guard.js). The day's AI_DAY_USD is
   a signal only: aiBudgetWatch writes to Ivan, nobody is refused for it.
   The abuse guard (bursts, the new accounts' pools) is worker/ai-guard.js. */
async function aiRoom(env, me, own) {
  const L = aiLimits(env), t = now(), day = t - 24 * 3600 * 1000;
  const oid = own && own.id || '';
  if (own && own.tier === 'strong') {
    const s = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM ai_calls WHERE user_id = ?1 AND created_at > ?2 AND tier = 'strong' AND id != ?3"
    ).bind(me.id, day, oid).first();
    if (s && (s.n || 0) >= L.strongDay) {
      /* free again when the strongDay-th call back leaves the 24 h window */
      const r = await env.DB.prepare(
        "SELECT created_at FROM ai_calls WHERE user_id = ?1 AND created_at > ?2 AND tier = 'strong' AND id != ?3 ORDER BY created_at DESC LIMIT 1 OFFSET ?4"
      ).bind(me.id, day, oid, Math.max(0, L.strongDay - 1)).first();
      return { no: 'strong', retry: Math.max(1000, (r ? r.created_at : t) + 24 * 3600 * 1000 - t) };
    }
  }
  /* The breaker counts the accounts past their first days (this call's own
     reservation included when its account is one of them). New accounts
     have their own shared pool (worker/ai-guard.js), so fresh sign-ups
     cannot switch AI off for everyone. The side is the one stamped on the
     row when it was reserved (ai_calls.fresh), so it holds after the account
     is erased; older rows without one are read by the account's age. One sum
     for the refusal and the letter: aiSpentByAge in worker/ai-guard.js. */
  const spent = (await aiSpentByAge(env, '')).old;
  if (spent >= L.dayUsdMax) return { no: 'breaker', retry: 3600 * 1000 };
  return null;
}
/* The abuse guard (worker/ai-guard.js): null, or { no, retry } — the refusal
   and its wait read together, from one look at the account's calls. */
async function aiGuardRoom(env, me, own) {
  return aiGuard(env, me, own);
}
/* A call is RESERVED before it is made, and the ceilings are checked with the
   reservation already counted. Checked first and written after the answer,
   twenty requests sent at once all saw room and all went through; written
   first, the database orders them, and no more than the ceiling can pass —
   at worst a few are refused that could have squeezed in. `model` is the
   dearest the call may reach (it decides the tier). Returns { id } to go
   ahead, or { no, retry }. The account's month is stricter still: aiSeat writes
   the row only if the month has room for it, in one statement. */
/* job: the parts of one import share it, and the per-minute guard counts
   them as one request (Ivan, 12 Dec); every other ceiling counts each call. */
function aiJob(kind, job) { return typeof job === 'string' && /^[A-Za-z0-9-]{8,40}$/.test(job) ? kind + ':' + job : null; }
/* take: a kind with ceilings of its own writes its row itself (aiVoiceSeat): null when written, else the refusal. */
async function aiReserve(env, me, kind, estUsd, model, job, take) {
  /* Pro, asked once more where the money is spent, before any row: a new
     feature that reaches a model cannot forget it (worker/billing.js). */
  if (await planRefuses(env, me, kind)) return { no: 'plan' };
  const id = uid(), at = now(), usd = estUsd || 0, tier = aiTier(model);
  /* which side of the breaker this call is on, decided now and kept on the row */
  const fresh = (await aiNewAccount(env, me)) ? 1 : 0;
  const jb = aiJob(kind, job);
  const max = await aiMax(env, me.id);   // Max has a month of its own (worker/ai-guard.js monthCap)
  const row = { id, user: me.id, kind, at, model, usd, tier, job: jb, fresh, max };
  if (take) { const full = await take(row); if (full) return full; }
  else if (!(await aiSeat(env, row))) return aiMonthOver(env, me.id, at, model, max);
  /* The allowances first (aiRoom: the strong models' day, the breaker), then
     the abuse guard (worker/ai-guard.js), which holds on every model. */
  const no = await aiRoom(env, me, { id, usd, tier }) || await aiGuardRoom(env, me, { id, usd, job: jb, kind });
  if (no) { await aiRelease(env, id); return no; }
  return { id, at, max };
}
/* Before the backup model is asked: the same row, re-reserved at what has
   been spent so far plus the most the backup can cost, at the backup's tier,
   and every ceiling checked again with it (the strong allowance when the
   backup is Sonnet, the breaker, the abuse guard, the account's month).
   `seat` is what aiReserve returned: { id, at }. Returns null to go ahead,
   or {no, retry}; refused, the row is put back as it was. */
async function aiRetake(env, me, kind, seat, usd, model, job, back) {
  const tier = aiTier(model), id = seat.id;
  if (!(await aiSeatMove(env, { id, user: me.id, at: seat.at, usd, model, tier, max: seat.max }))) return { no: 'month' };
  const no = await aiRoom(env, me, { id, usd, tier }) || await aiGuardRoom(env, me, { id, usd, job: aiJob(kind, job), kind });
  if (no) await env.DB.prepare('UPDATE ai_calls SET usd = ?2, model = ?3, tier = ?4, vendor = ?5 WHERE id = ?1').bind(id, back.usd, back.model, aiTier(back.model), aiVendor(back.model)).run();
  return no;
}
/* What the call really was, written over its reservation. r.tier 'failed'
   (a paid call that gave nothing usable) counts in money and in the abuse
   guards, but not against the strong allowance. */
async function aiSettle(env, id, r) {
  await env.DB.prepare('UPDATE ai_calls SET provider = ?2, model = ?3, tok_in = ?4, tok_out = ?5, usd = ?6, tier = ?7 WHERE id = ?1')
    .bind(id, r.provider || '', r.model || '', r.tin | 0, r.tout | 0, r.usd || 0, r.tier === 'failed' ? 'failed' : aiTier(r.model)).run();
  /* Tells Ivan when the day's spending crosses half, 80 % and all of the
     signal, and when it reaches the breaker (worker/ai-guard.js). */
  const L = aiLimits(env);
  await aiBudgetWatch(env, L.dayUsd, L.dayUsdMax).catch(() => {});
}
/* A call that never happened (every provider down) costs nothing and counts nothing. */
async function aiRelease(env, id) {
  await env.DB.prepare('DELETE FROM ai_calls WHERE id = ?1').bind(id).run();
}

/* The message content: plain text, or Anthropic's base64 image blocks
   followed by the text. */
function aiContent(prompt, images) {
  if (!images || !images.length) return prompt;
  const parts = images.map(u => {
    const m = /^data:(image\/(?:jpeg|png|webp));base64,(.*)$/.exec(u) || [];
    return { type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } };
  });
  return parts.concat([{ type: 'text', text: prompt }]);
}
/* Reads that copy, not reason: what is on the page goes into a fixed JSON
   shape, and the app checks every row itself. Both import models think by
   default, and the thinking is paid out of max_tokens before a word of the
   answer exists — Ivan, 14 Dec: «Не розпізнає навіть звичайний текст з аі»
   (a pasted program came back "the reader's answer made no sense": the
   6000-token budget was spent thinking, the JSON came back empty or cut).
   The same happened to every short answer (27 Dec: "Look it up", the swap and
   "why" came back empty or shapeless on the live app), so every question asked
   through aiAsk is on the list. The switch for each model: worker/ai-think.js. */
const AI_NO_THINK = ['import', 'explain', 'swap', 'meal', 'weekly', 'draft'];
/* One provider, once. Returns {text,tin,tout} or throws {retry:true} when
   the next provider should be tried instead. opt: {model} to ask a fixed
   model instead of the provider's configured one, {images}, {json} to ask
   for a JSON object where the provider supports it, {timeout}, {think:false}
   to switch the model's thinking off. */
async function aiCall(env, name, prompt, maxTokens, opt) {
  opt = opt || {};
  const up = AI_UP[name], model = opt.model || env[up.model];
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opt.timeout || AI_TIMEOUT);
  try {
    const content = aiContent(prompt, opt.images);
    const res = await fetch(up.url, {
      method: 'POST',
      signal: ctl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': env[up.key], 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(Object.assign(
        { model, max_tokens: maxTokens, messages: [{ role: 'user', content }] },
        opt.system ? { system: opt.system } : {},
        opt.think === false ? noThink(model) : {})),
    });
    /* 429 and 5xx are this provider having a bad day; 4xx is our request,
       and the next provider would refuse it the same way — except a key,
       permission or credit fault (worker/ai-fault.js), which is ours and is
       named: logged, the owner told once a day, the app told 'provider'. */
    if (!res.ok) {
      const f = await aiFaultOf(res);
      await aiKeyAlarm(env, name, f, opt.kind);
      if (f.cls === 'busy') throw { retry: true, busy: f.status };
      throw { retry: false, key: f.cls === 'key' };
    }
    const d = await res.json();
    await aiKeyOk(env, name);
    const text = ((d.content || []).find(x => x.type === 'text') || {}).text || '';
    const u = d.usage || {};
    return {
      text: String(text || ''),
      tin: u.input_tokens || 0,
      tout: u.output_tokens || 0,
      model, provider: name,
    };
  } catch (e) {
    if (e && (e.retry === false || e.busy)) throw e;
    /* abort, network, bad JSON: try the next. A call cut at our deadline was
       sent and is usually billed, so it says so (slow). */
    throw { retry: true, slow: !!(e && e.name === 'AbortError') };
  } finally { clearTimeout(timer); }
}
/* The kind of a failure that may hand over to the backup model, for the log:
   'busy 529', 'network' — or '' when the backup must not be asked. */
function aiTransient(e) {
  if (!e || e.retry !== true || e.slow) return '';
  return e.busy ? 'busy ' + e.busy : e.status ? 'busy ' + e.status : 'network';
}

/* The only way anything in this Worker asks a model a question.
   Returns {text,...} on success, or {off:true,reason} — never a key, never
   an upstream's own error text. */
/* A fixed plan of {up, model}, kept to the steps whose provider has its key. */
function aiPlanReady(env, plan) {
  return (plan || []).filter(s => AI_UP[s.up] && env[AI_UP[s.up].key]);
}
/* The account's age class for AI (worker/age.js): '' for an adult (or no
   account), 'under' below 16, otherwise 'minor' — 16, 17, or not known. */
async function aiMinor(env, me) {
  if (!me || !me.id) return '';
  const a = await accountAge(env, me.id, stateProfile);
  return a.cls === 'adult' ? '' : a.cls === 'under' ? 'under' : 'minor';
}
async function aiAsk(env, me, kind, prompt, opt) {
  opt = opt || {};
  /* Nothing goes to an AI provider without the person's consent (worker/consent.js). */
  if (me && !(await consentGranted(env, me.id, 'ai'))) return { off: true, reason: 'consent' };
  /* …nor from a feature the person turned off on its own (worker/consent.js, ai.<kind>). */
  if (me && (await aiFeatOff(env, me.id, kind))) return { off: true, reason: 'consent' };
  /* The account's age, from its own record (worker/age.js), never from the
     request: under 16 nothing goes; not known to be 18, the child-safety brief
     goes with every call, only Claude answers, nothing is shared through the
     cache with adults, and the reply is screened before anyone sees it. */
  const minor = await aiMinor(env, me);
  if (minor === 'under') return { off: true, reason: 'age' };
  /* Pro (worker/billing.js): only once it is launched and can be bought. */
  if (await planRefuses(env, me, kind)) return { off: true, reason: 'plan' };
  const L = aiLimits(env);
  /* opt.plan: a route that has its own fixed models (the import reader)
     names them; everything else follows AI_PROVIDERS and each provider's
     configured model. */
  const steps = (opt.plan ? aiPlanReady(env, opt.plan)
    : aiProviders(env).map(up => ({ up, model: env[AI_UP[up].model] })))
    .filter(s => !minor || s.up === 'claude');
  if (!steps.length) return { off: true, reason: 'unset' };
  await aiTables(env);
  if (minor && minorSignal(prompt)) await minorLog(env, me.id, kind, 'signal');

  /* The same picture, asked twice, is one answer. Checked before the
     ceilings: a cached reply costs nothing, so it must not be refused for
     being over a budget it does not touch. */
  if (opt.hash && !minor) {
    const hit = await env.DB.prepare(
      'SELECT text FROM ai_cache WHERE hash = ?1 AND created_at > ?2'
    ).bind(opt.hash, now() - L.imgDays * 24 * 3600 * 1000).first();
    if (hit && hit.text) return { text: hit.text, cached: true };
  }

  const body = String(prompt || '').slice(0, opt.inChars || L.inChars);
  const maxOut = opt.maxTokens || L.maxTokens;
  /* The most this call can cost on the first provider (aiTextTokens, and the
     most tokens a picture can be), the child-safety brief included. */
  const picTok = (opt.images || []).length * AI_IMG_TOKENS;
  const inTok = aiTextTokens(body) + (minor ? aiTextTokens(MINOR_SYSTEM) : 0) + picTok;
  const est = aiCost(steps[0].model, inTok, maxOut);
  /* The tier of the dearest step: a route that may end on a strong model is
     counted against the strong allowance from the start. */
  const dear = steps.map(s => s.model).find(m => aiTier(m) === 'strong') || steps[0].model;
  const seat = await aiReserve(env, me, kind, est, dear, opt.job);
  if (seat.no) return { off: true, reason: 'limit', limit: seat.no, retry: seat.retry, left: seat.left };

  /* What the earlier steps already cost: a reply that failed the caller's
     check (opt.next) was still paid for. */
  let spent = 0, tin = 0, tout = 0, reached = false, keyFault = false, replied = false;
  /* What the ledger row says now (the reservation, then each settle or
     re-reservation), so a backup that is refused or fails can put it back. */
  let rowUsd = est, rowModel = dear, lastSettle = null, backed = false;
  const planned = new Set(steps.map(s => s.model));
  const queue = steps.slice();
  for (let i = 0; i < queue.length; i++) {
    const step = queue[i];
    /* The backup model (THE BACKUP MODEL above): re-reserved at its own
       price and tier first; refused by a ceiling, it is not asked. */
    if (step.backup) {
      const usd = spent + aiCost(step.model, inTok, maxOut);
      const no = await aiRetake(env, me, kind, seat, usd, step.model, opt.job, { usd: rowUsd, model: rowModel });
      if (no) { console.log('ai.fallback.held ' + kind + ' ' + step.model + ' ' + no.no); continue; }
      rowUsd = usd; rowModel = step.model;
    }
    try {
      const r = await aiCall(env, step.up, body, maxOut,
        { model: step.model, images: opt.images, json: opt.json, timeout: opt.timeout, kind,
          think: AI_NO_THINK.includes(kind) ? false : undefined, system: minor ? MINOR_SYSTEM : undefined });
      replied = true;
      spent += aiCost(r.model, r.tin, r.tout); tin += r.tin; tout += r.tout;
      r.usd = spent;
      lastSettle = { provider: r.provider, model: r.model, tin, tout, usd: spent };
      await aiSettle(env, seat.id, lastSettle);
      rowUsd = spent; rowModel = r.model;
      /* opt.next: a reply the caller's check refuses is a failed step — try
         the next model, as for a timeout. */
      if (minor) {
        await minorLog(env, me.id, kind, 'call');
        if (minorScreen(r.text)) { await minorLog(env, me.id, kind, 'screened'); return { off: true, reason: 'screened' }; }
      }
      if (opt.next && opt.valid && !opt.valid(r.text)) continue;
      /* opt.valid: the caller's own check of the reply. An answer it would
         refuse is not cached — or the cache would serve the refusal for a
         month, and the person would never get a real explanation. */
      if (opt.hash && !minor && r.text && (!opt.valid || opt.valid(r.text))) await env.DB.prepare(
        'INSERT OR REPLACE INTO ai_cache (hash,kind,text,created_at) VALUES (?1,?2,?3,?4)'
      ).bind(opt.hash, kind, r.text, now()).run();
      return r;
    } catch (e) {
      /* A refused request (4xx) is not billed, so nothing is counted: the
         reservation is released, never left 'reserved' (it was, for every
         call while the Claude key failed, 9 Dec). A key, permission or
         credit fault says 'provider'. With opt.next (a route whose fixed
         models differ in what they accept — one sees pictures, one may
         not) the next model is tried. */
      if (e && e.retry === false) {
        reached = true; if (e.key) keyFault = true;
        if (!opt.next) {
          if (!spent) await aiRelease(env, seat.id);
          else if (rowUsd !== spent && lastSettle) await aiSettle(env, seat.id, lastSettle);
          return { off: true, reason: e.key ? 'provider' : 'refused' };
        }
      }
      /* Cut at our deadline: the provider usually bills it anyway, so it is
         counted at this step's estimate, the most it could have cost. */
      if (e && e.slow) {
        spent += aiCost(step.model, inTok, maxOut);
        lastSettle = { provider: step.up, model: step.model, tin, tout, usd: spent };
        await aiSettle(env, seat.id, lastSettle);
        rowUsd = spent; rowModel = step.model;
      }
      /* A bad minute at the provider: the backup model is asked next, once
         per call, unless the plan already holds it. */
      const why = aiTransient(e), to = why && !backed ? aiFallbackOf(kind, step.model) : '';
      if (to && !planned.has(to)) {
        backed = true;
        console.log('ai.fallback ' + kind + ' ' + step.model + ' > ' + to + ' ' + why);
        queue.splice(i + 1, 0, { up: step.up, model: to, backup: true });
      }
      /* try the next provider */
    }
  }
  /* Nothing was paid for — nobody answered, or every answer was a refusal:
     the call counts nothing. Paid for (an answer refused by the check, or a
     step cut at our deadline): it stays counted at what was spent (aiSettle
     wrote it; a backup re-reserved after it is taken back out), and says so. */
  if (!spent) await aiRelease(env, seat.id);
  else if (rowUsd !== spent && lastSettle) await aiSettle(env, seat.id, lastSettle);
  if (!replied) return { off: true, reason: keyFault ? 'provider' : reached ? 'refused' : 'down' };
  return { off: true, reason: 'shape' };
}
/* ---------- asking a model about a picture ----------
   The same reservation, ledger and cache as aiAsk, for a question that comes
   with an image, one call each, reserved, counted and cached on its own. The
   label reader asks Claude Haiku, and the phone decides whether the answer
   holds (domain/food-label.js checks it). */
function aiImageParts(dataUrl) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  return m ? { type: m[1], b64: m[2] } : null;
}
async function aiCallImage(env, name, prompt, dataUrl, maxTokens, system, kind, asModel) {
  const up = AI_UP[name], model = asModel || env[up.model], img = aiImageParts(dataUrl);
  if (!img) throw { retry: false };
  const ctl = new AbortController();
  /* A picture takes a model longer than text: 25 s, inside the phone's
     30 s for a step, so the phone hears the real reason, not its own timeout. */
  const timer = setTimeout(() => ctl.abort(), AI_IMG_TIMEOUT);
  try {
    /* Anthropic's documented shape for an image in a message: a base64 image block. */
    const content = [{ type: 'image', source: { type: 'base64', media_type: img.type, data: img.b64 } }, { type: 'text', text: prompt }];
    const res = await fetch(up.url, {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': env[up.key], 'anthropic-version': '2023-06-01' },
      /* No temperature: on Claude Haiku 5.5 a non-default temperature is a
         400 on every request ("temperature must be 1" on 2023-06-01;
         https://platform.claude.com/docs/en/build-with-claude/thinking),
         so the label reader was refused before it read. And no thinking first: it is paid
         out of max_tokens, and a label came back with no word of the table (worker/ai-think.js). */
      body: JSON.stringify(Object.assign({ model, max_tokens: maxTokens, messages: [{ role: 'user', content }] }, system ? { system } : {}, noThink(model))),
    });
    if (!res.ok) {
      /* Only the status and the provider's error TYPE (a fixed code such as
         "invalid_request_error") travel back and into the log, so the phone
         can tell a refused request from a provider having a bad day. The
         provider's message never does: it is free text about our request
         and our key, and has no place on a screen or in a log (ai-fault.js
         reads it only to name a key fault, and does not keep it). */
      let why = '', j = null;
      try { j = await res.json(); const ty = j && j.error && j.error.type; why = typeof ty === 'string' && /^[a-z_]{1,40}$/.test(ty) ? ty : '' } catch (x) {}
      console.warn('ai image', name, model, res.status, why);
      /* A key, permission or credit fault is named (worker/ai-fault.js). */
      const f = aiFault(res.status, j);
      if (f) await aiKeyAlarm(env, name, f, kind);
      throw { retry: f ? f.cls === 'busy' : res.status === 429 || res.status >= 500, status: res.status, why, key: !!f && f.cls === 'key' };
    }
    const d = await res.json();
    await aiKeyOk(env, name);
    const text = ((d.content || []).find(x => x.type === 'text') || {}).text || '';
    const u = d.usage || {};
    return { text: String(text || ''), tin: u.input_tokens || 0, tout: u.output_tokens || 0, model, provider: name };
  } catch (e) {
    if (e && (e.retry === false || e.status)) throw e;
    const slow = e && e.name === 'AbortError';
    console.warn('ai image', name, model, slow ? 'timeout' : 'network');
    throw { retry: true, slow };
  } finally { clearTimeout(timer); }
}
/* Returns {text,provider,model,cached?} or {off:true,reason}. `opt.hash`
   caches; `opt.valid(text)` decides whether an answer may be cached (a reply
   that is not even the asked-for JSON is not kept for a month). */
async function aiAskImage(env, me, kind, name, prompt, dataUrl, opt) {
  opt = opt || {};
  if (me && !(await consentGranted(env, me.id, 'ai'))) return { off: true, reason: 'consent', provider: name };
  if (me && (await aiFeatOff(env, me.id, kind))) return { off: true, reason: 'consent', provider: name };
  /* As in aiAsk: under 16 nothing; not known to be 18, the brief goes with
     the call, nothing is shared through the cache, and the reply is screened. */
  const minor = await aiMinor(env, me);
  if (minor === 'under') return { off: true, reason: 'age', provider: name };
  if (await planRefuses(env, me, kind)) return { off: true, reason: 'plan', provider: name };
  const L = aiLimits(env);
  if (!aiProviders(env).includes(name)) return { off: true, reason: 'unset', provider: name };
  await aiTables(env);
  if (opt.hash && !minor) {
    const hit = await env.DB.prepare('SELECT text FROM ai_cache WHERE hash = ?1 AND created_at > ?2')
      .bind(opt.hash, now() - L.imgDays * 24 * 3600 * 1000).first();
    if (hit && hit.text) return { text: hit.text, cached: true, provider: name, model: env[AI_UP[name].model] };
  }
  const maxOut = opt.maxTokens || L.maxTokens;
  const model = env[AI_UP[name].model];
  const inTok = AI_IMG_TOKENS + aiTextTokens(prompt) + (minor ? aiTextTokens(MINOR_SYSTEM) : 0);
  const est = aiCost(model, inTok, maxOut);
  const seat = await aiReserve(env, me, kind, est, model);
  if (seat.no) return { off: true, reason: 'limit', limit: seat.no, retry: seat.retry, left: seat.left, provider: name };
  /* The configured model, then — after a bad minute at the provider — its
     backup once (THE BACKUP MODEL above), re-reserved at the backup's price. */
  let use = model, rowUsd = est, backed = false, settled = false;
  for (;;) {
    try {
      const r = await aiCallImage(env, name, prompt, dataUrl, maxOut, minor ? MINOR_SYSTEM : undefined, kind, use);
      r.usd = aiCost(r.model, r.tin, r.tout);
      await aiSettle(env, seat.id, r); settled = true;
      if (minor) {
        await minorLog(env, me.id, kind, 'call');
        if (minorScreen(r.text)) { await minorLog(env, me.id, kind, 'screened'); return { off: true, reason: 'screened', provider: name, model: r.model }; }
      }
      if (opt.hash && !minor && r.text && (!opt.valid || opt.valid(r.text))) await env.DB.prepare(
        'INSERT OR REPLACE INTO ai_cache (hash,kind,text,created_at) VALUES (?1,?2,?3,?4)'
      ).bind(opt.hash, kind, r.text, now()).run();
      return { text: r.text, provider: r.provider, model: r.model };
    } catch (e) {
      /* Answered and counted, then something of ours failed: it stays counted. */
      if (settled) return { off: true, provider: name, model: use, status: 0, why: '', reason: 'down' };
      const why = aiTransient(e), to = why && !backed ? aiFallbackOf(kind, use) : '';
      if (to) {
        backed = true;
        const usd = aiCost(to, inTok, maxOut);
        const no = await aiRetake(env, me, kind, seat, usd, to, null, { usd: rowUsd, model: use });
        console.log('ai.fallback' + (no ? '.held' : '') + ' ' + kind + ' ' + use + ' > ' + to + ' ' + (no ? no.no : why));
        if (!no) { use = to; rowUsd = usd; continue; }
      }
      /* provider: Claude's key, permission or credit failed (worker/ai-fault.js);
         refused: the provider said no to this request (4xx — a model that
         takes no pictures); down: it did not answer (5xx, 429, a network
         error); none of them is billed, so each is released — a refusal used
         to stay 'reserved' for ever (9 Dec). slow: past AI_IMG_TIMEOUT; it was
         sent and is usually billed, so it is kept at its reserved estimate. */
      const out = { off: true, provider: name, model: use, status: (e && e.status) || 0, why: (e && e.why) || '' };
      if (!(e && e.slow)) await aiRelease(env, seat.id);
      /* The cause (spend limit, credit, key) is for the owner's letter only
         (Ivan, 15 Dec: «лише мені, не користувачам, бо не професійно»): the
         phone gets no status and no provider text, and says "didn't answer". */
      if (e && e.key) return Object.assign(out, { reason: 'provider', status: 0, why: '' });
      if (e && e.retry === false) return Object.assign(out, { reason: 'refused' });
      if (e && e.slow) {
        await aiSettle(env, seat.id, { provider: name, model: use, tin: 0, tout: 0, usd: rowUsd });
        return Object.assign(out, { reason: 'slow' });
      }
      return Object.assign(out, { reason: 'down' });
    }
  }
}
/* Every number an explanation is allowed to say: the ones the rules counted,
   plus 1, 2 and 3, which a short list and an ordinary sentence need. Kept
   here as well as in the client because the client can be modified and this
   cannot. */
function aiGivenNumbers(brief) {
  const out = Object.create(null);
  const add = v => { if (v != null && isFinite(+v)) out[String(Math.round(+v * 10) / 10)] = 1 };
  [1, 2, 3].forEach(add);
  (brief.nums || []).forEach(n => { add(n.v); add(n.of) });
  (String(brief.line || '').match(/\d+(?:[.,]\d+)?/g) || []).forEach(x => add(x.replace(',', '.')));
  (String(brief.title || '').match(/\d+(?:[.,]\d+)?/g) || []).forEach(x => add(x.replace(',', '.')));
  return out;
}
/* Why an explanation cannot be shown, or '' when it can: a figure nobody
   counted, more than the ~80 words asked for (100 is the hard stop), or
   markup and links, which a plain explanation never needs. */
function aiExplainFault(text, given) {
  const t = String(text || '').trim();
  if (!t) return 'empty';
  if (t.split(/\s+/).length > 100) return 'long';
  if (/[<>]|https?:|www\./i.test(t)) return 'markup';
  return aiInventedNumber(t, given) ? 'invented' : '';
}
/* The first number in the text that was never given, or '' when it is clean. */
function aiInventedNumber(text, given) {
  const found = String(text || '').match(/\d+(?:[.,]\d+)?/g) || [];
  for (const raw of found) {
    const v = Math.round(parseFloat(raw.replace(',', '.')) * 10) / 10;
    if (!given[String(v)]) return raw;
  }
  return '';
}

/* What worker/ai-coach.js is given instead of importing this file. */
const AI_DEP = { aiAsk, aiHash: s => aiHash(s), aiProviders, json, bad };
/* Body fat from photos has its own call (pictures, one provider, no cache) but the same ledger. */
const BODY_AI_DEP = { json, bad, aiTables, aiReserve, aiSettle, aiRelease, aiCost, ageOf: (env, id) => accountAge(env, id, stateProfile), consentGranted, consentNote };
/* A meal from a photo or a sentence (worker/meal.js). */
const MEAL_DEP = { aiAsk, aiAskImage, aiImageParts, json, bad, ageOf: (env, id) => accountAge(env, id, stateProfile) };
/* A part of the person's gear from its photo (worker/gear-scan.js). */
const GSCAN_DEP = { aiAskImage, aiImageParts, json, bad, ageOf: (env, id) => accountAge(env, id, stateProfile) };
/* Speech (worker/voice.js) runs on Cloudflare, not on Anthropic, but in the same ledger. */
const VOICE_DEP = { json, bad, aiTables, aiReserve, aiSettle, aiRelease, ageOf: (env, id) => accountAge(env, id, stateProfile) };
/* SHA-256 of whatever is being asked about, for the cache key. */
async function aiHash(s) { return sha256(s); }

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
const AI_CELL = /^(?:[\d\s.,:\/\-+%TZ]*(?:[ap]m)?|\d{1,2} [a-z]{3,9} \d{4}(?:, \d{1,2}:\d{2})?|‹text \d{1,6}›)$/i;
const AI_FIELDS = ['date','time','kg','fat','kcal','p','c','f','name','meal','g','qty',
  'ex','w','reps','title','rpe','type','note','ss','end',
  'neck','shoulder','chest','bicepL','bicepR','forearmL','forearmR','abdomen','waist','hips',
  'thighL','thighR','calfL','calfR'];

async function importSuggest(env, me, body) {
  if (!aiProviders(env).length) return json({ off: true, reason: 'unset' });
  const cols = Array.isArray(body.columns) ? body.columns : null;
  const rows = Array.isArray(body.samples) ? body.samples : [];
  const okCol = c => typeof c === 'string' && c.length <= 60;
  const okCell = c => typeof c === 'string' && c.length <= 24 && AI_CELL.test(c);
  if (!cols || !cols.length || cols.length > 80 || rows.length > 3 || !cols.every(okCol) ||
      !rows.every(r => Array.isArray(r) && r.length <= 80 && r.every(okCell)))
    return bad('Запит не схожий на перелік стовпців');

  const prompt =
    'A CSV export from a fitness or nutrition app. Decide which column holds which field.\n' +
    'Fields: ' + AI_FIELDS.join(', ') + '.\n' +
    'date = day or start of a workout; kg = body weight; fat = body fat percent; kcal, p, c, f = energy and macros eaten; ' +
    'name = food name; meal = meal name; g = amount eaten in grams; qty = serving multiplier; ex = exercise name; ' +
    'w = load lifted; reps; title = workout name; the rest are tape measurements in cm.\n' +
    'Cells shown as \u2039text N\u203a are text that was withheld. Map only columns you are confident about.\n' +
    'Columns: ' + JSON.stringify(cols) + '\nSample rows: ' + JSON.stringify(rows) + '\n' +
    'Answer with JSON only: {"app": the app this export is from or null, "cols": {field: exact column name}, ' +
    '"why": one or two sentences in Ukrainian for the person who will confirm the mapping}';

  /* The same export, mapped twice, is one answer: the header of a file does
     not change between two attempts at importing it. */
  const r = await aiAsk(env, me, 'import', prompt,
    { hash: await aiHash('import:' + JSON.stringify(cols) + JSON.stringify(rows)) });
  if (r.off) return json(r);

  /* the reply is somebody else's text: only what fits the shape goes back */
  let out = null;
  try { out = JSON.parse(r.text.slice(r.text.indexOf('{'), r.text.lastIndexOf('}') + 1)); } catch (e) {}
  if (!out || typeof out.cols !== 'object' || !out.cols) return json({ off: true, reason: 'shape' });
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
async function stateTables(env) { return once(env, 'state', stateMake); }
async function stateMake(env) {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS user_state (
      user_id TEXT PRIMARY KEY, rev INTEGER NOT NULL, enc TEXT NOT NULL,
      parts INTEGER NOT NULL, bytes INTEGER NOT NULL, updated_at INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS user_state_parts (
      user_id TEXT NOT NULL, part INTEGER NOT NULL, data TEXT NOT NULL,
      PRIMARY KEY (user_id, part))`),
    /* One row per revision ever claimed, so that claiming one twice is a
       primary-key violation and the losing write rolls back whole. */
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS user_state_rev (
      user_id TEXT NOT NULL, rev INTEGER NOT NULL, at INTEGER NOT NULL,
      PRIMARY KEY (user_id, rev))`),
  ]);
}
async function readStateRaw(env, userId) {
  const meta = await env.DB.prepare('SELECT * FROM user_state WHERE user_id = ?1').bind(userId).first();
  if (!meta) return { rev: 0 };
  const rows = await env.DB.prepare('SELECT data FROM user_state_parts WHERE user_id = ?1 ORDER BY part')
    .bind(userId).all();
  return { rev: meta.rev, enc: meta.enc, updated_at: meta.updated_at, data: (rows.results || []).map(r => r.data).join('') };
}
/* The account's copy as it is handed out — to a device, the Claude connector or the
   owner's screens: without the cycle unless its consent stands (worker/consent.js). */
async function readState(env, userId) {
  const st = await readStateRaw(env, userId);
  if (!st.data || await consentGranted(env, userId, 'cycle')) return st;
  const w = await withoutCycle(st.enc, st.data);
  return w ? { ...st, data: w.data } : st;
}
/* The profile out of the account's stored copy — {born, bday} or null — for
   the age check (worker/age.js). Read only when the age record has no date. */
async function stateProfile(env, userId) {
  await stateTables(env);
  const st = await readStateRaw(env, userId);
  if (!st || !st.data) return null;
  let text = st.data;
  if (st.enc === 'gzip64') {
    const bin = atob(st.data), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  const p = (JSON.parse(text) || {}).profile || {};
  const born = Number.isInteger(+p.born) && +p.born > 1900 ? +p.born : null;
  const bday = typeof p.bday === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.bday) ? p.bday : null;
  return born || bday ? { born, bday } : null;
}
/* On how many days the account's stored copy has food — for who may count
   toward a shared food correction (worker/food-fix.js). Read, never kept. */
async function stateFoodDays(env, userId) {
  await stateTables(env);
  const st = await readStateRaw(env, userId);
  if (!st || !st.data) return 0;
  let text = st.data;
  if (st.enc === 'gzip64') {
    const bin = atob(st.data), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  const log = ((JSON.parse(text) || {}).food || {}).log;
  return Array.isArray(log) ? new Set(log.map(e => e && e.date).filter(Boolean)).size : 0;
}
const FOODFIX_DEP = { ageOf: (env, id) => accountAge(env, id, stateProfile), foodDaysOf: stateFoodDays };
async function writeState(env, me, body, note) {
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
  /* The check above and the write below are two round trips, and between
     them another device can do the same thing. Both read rev N, both find
     their base matches, and both write N+1 — the second silently replaces
     the first, and since both are told they are at N+1, neither ever sees a
     conflict. Whatever the first device had written is simply gone.
     One of the two has to lose, and the loser gets the 409 it knows how to
     handle. Claiming the revision is the first statement of the batch and
     the claim is a primary key, so the second claim raises and D1 rolls the
     whole batch back: nothing of the losing write is left behind. */
  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO user_state_rev (user_id, rev, at) VALUES (?1,?2,?3)').bind(me.id, rev, at),
      env.DB.prepare('DELETE FROM user_state_parts WHERE user_id = ?1').bind(me.id),
      ...parts.map((d, i) => env.DB.prepare('INSERT INTO user_state_parts (user_id, part, data) VALUES (?1,?2,?3)').bind(me.id, i, d)),
      env.DB.prepare(`INSERT INTO user_state (user_id, rev, enc, parts, bytes, updated_at) VALUES (?1,?2,?3,?4,?5,?6)
        ON CONFLICT(user_id) DO UPDATE SET rev = ?2, enc = ?3, parts = ?4, bytes = ?5, updated_at = ?6`)
        .bind(me.id, rev, enc, parts.length, data.length, at),
      /* The claims are a lock, not a history: only the newest is of any use. */
      env.DB.prepare('DELETE FROM user_state_rev WHERE user_id = ?1 AND rev < ?2').bind(me.id, rev),
    ]);
  } catch (e) {
    /* Someone else claimed this revision first. Nothing was written. */
    return json({ conflict: true, ...(await readState(env, me.id)) }, 409);
  }
  return json({ rev, updated_at: at, ...note });
}

/* ---------- bringing a program over from Hevy ----------
   Official routes only (CLAUDE.md, Integrations; Ivan, 20 Dec): the person's
   own Hevy API key (Hevy → Settings → Developer, a Pro feature), read-only,
   to a fixed Hevy address — nothing in the request chooses where the Worker
   connects (SECURITY.md: a proxy, never a relay). The key is used for this
   one request and not stored anywhere: not in D1, not in a log. We read their
   routine folders and routines and hand them back; the browser turns them
   into a plan. Hevy's CSV export is read on the phone (data/hevy.js).
   A share link is not read: opening Hevy's public web pages is scraping. */
const HEVY_API = 'https://api.hevyapp.com/v1/';
async function hevyGet(key, path) {
  const res = await fetch(HEVY_API + path, { headers: { 'api-key': key, accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
  if (res.status === 401 || res.status === 403) throw Object.assign(new Error('key'), { code: 401 });
  if (!res.ok) throw Object.assign(new Error('upstream'), { code: 502 });
  return res.json();
}
/* One request to Hevy per page, and a Worker may make only so many requests
   while answering one (Cloudflare's subrequest limit, 50 on the free plan).
   So a big account is read in turns: each call reads what fits, says which
   page of routines comes next, and the phone asks again from there. Nothing
   is cut off quietly. Hevy's pages hold at most 10 (developers.hevy.com/docs:
   GET /v1/routines and /v1/routine_folders, pageSize "Max 10"). */
const HEVY_PAGES = 40;
/* A set as Hevy's API documents it for a routine (developers.hevy.com/docs,
   Routine → exercises → sets): everything the person wrote, passed on as it
   is — the weight, the reps or the range, the time, the distance and the
   custom metric (steps or floors on a stair machine). */
function hevySet(x) {
  const num = v => (typeof v === 'number' && isFinite(v) ? v : null);
  const rr = x.rep_range && typeof x.rep_range === 'object' ? { start: num(x.rep_range.start), end: num(x.rep_range.end) } : null;
  return { type: x.type, reps: num(x.reps), rep_range: rr, weight_kg: num(x.weight_kg),
    distance_meters: num(x.distance_meters), duration_seconds: num(x.duration_seconds), custom_metric: num(x.custom_metric) };
}
async function hevyImport(body) {
  const key = typeof body.key === 'string' ? body.key.trim() : '';
  if (!/^[A-Za-z0-9-]{20,80}$/.test(key)) return bad('Ключ Hevy виглядає не так');
  const from = Number.isInteger(body.from) && body.from > 1 && body.from < 10000 ? body.from : 1;
  try {
    const folders = [], routines = [];
    let used = 0, foldersDone = from > 1;
    /* the folders once, on the first turn */
    for (let page = 1; !foldersDone && used < HEVY_PAGES - 5; page++) {
      const d = await hevyGet(key, 'routine_folders?page=' + page + '&pageSize=10'); used++;
      (d.routine_folders || []).forEach(f => folders.push({ id: f.id, title: f.title, index: f.index }));
      if (!d.page_count || page >= d.page_count) foldersDone = true;
    }
    let page = from, next = null;
    for (; used < HEVY_PAGES; page++) {
      const d = await hevyGet(key, 'routines?page=' + page + '&pageSize=10'); used++;
      (d.routines || []).forEach(r => routines.push({
        id: r.id, title: r.title, folder_id: r.folder_id, index: r.index,
        exercises: (r.exercises || []).map(e => ({
          title: e.title, exercise_template_id: e.exercise_template_id, rest_seconds: e.rest_seconds, notes: e.notes,
          superset_id: e.superset_id == null ? null : e.superset_id,   // a superset is how the day is done (audit H7)
          sets: (e.sets || []).map(hevySet)
        }))
      }));
      if (!d.page_count || page >= d.page_count) break;
      if (used >= HEVY_PAGES) next = page + 1;
    }
    /* folders that did not fit (over 350 of them) are said, not dropped */
    return json({ folders, routines, next, foldersLeft: !foldersDone });
  } catch (e) {
    if (e.code === 401) return bad('Hevy не прийняв цей ключ', 401);
    return bad('Hevy зараз не відповідає. Спробуй пізніше', 502);
  }
}
/* ---------- reading a food label with a model that sees the picture ---------- */
/* The back of a food packet, read by a model that sees the picture. The
   answer is strict JSON and is NOT trusted as it comes: the phone checks it
   (domain/food-label.js — energy against 4/4/9/2 with fibre, ranges, the
   sum of the grams, saturates under fat, sugars under carbohydrate) and asks
   the person when it does not hold. Bump the version
   when the wording changes: it is part of the cache key. */
const AI_LABEL_V = 'label-2';
/* The JSON object in a model's answer: the whole answer, or the span from
   its first "{" to its last "}" when the model wrapped it in a sentence or a
   code fence despite being told not to. */
function aiJsonObject(t) {
  const s = String(t || ''), a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { const o = JSON.parse(s.slice(a, b + 1)); return o && typeof o === 'object' ? o : null } catch (e) { return null }
}
const AI_LABEL_PROMPT = [
  'You read the nutrition declaration on a photo of a food package and return ONLY a JSON object, no prose, no code fence.',
  'The declaration may be a table or a paragraph, in any language (Norwegian bokmål or nynorsk, Swedish, Danish, Finnish, Estonian, Latvian, Lithuanian, English, German, Italian, Ukrainian), with several languages on one row separated by "/".',
  'Shape:',
  '{"basis":"g"|"ml","per100":{"kj":n,"kcal":n,"fat":n,"sat":n,"carbs":n,"sugar":n,"fiber":n,"protein":n,"salt":n},',
  ' "portion":{"size":n,"unit":"g"|"ml","values":{same keys as per100}}|null,',
  ' "name":string|null,"pack":{"amount":n,"unit":"g"|"ml"}|null,',
  ' "confidence":{"kj":0..1,"kcal":0..1,"fat":0..1,"sat":0..1,"carbs":0..1,"sugar":0..1,"fiber":0..1,"protein":0..1,"salt":0..1}}',
  'Rules:',
  '1. per100 is the "per 100 g" or "per 100 ml" column. Never take the per-portion column, a "%" / reference-intake column, or the per-package column for per100. basis says whether it is per 100 g or per 100 ml.',
  '2. Copy numbers exactly as printed, with a point as decimal separator (print "4,4" -> 4.4). Do not compute, convert or round. "<0,1" or "<0,5" or "trace" -> 0.',
  '3. A value that is not printed, or not legible (cut off, folded, glare), is null and its confidence is 0. Never guess and never fill a value from your own knowledge of the product.',
  '4. kj and kcal as printed; if only one is printed the other is null.',
  '5. "of which saturates" (hvorav mettede, varav mättat, heraf mættede, з них насичені, ...) is sat, never fat. "of which sugars" (sukkerarter, sockerarter, цукри, ...) is sugar, never carbs. fiber is dietary fibre (kostfiber, kostfibre, харчові волокна). salt is salt in g; if only sodium is printed, salt is null.',
  '6. ROW SHIFT: on many Nordic labels each number is printed one line ABOVE or BELOW its name (for example "345 kJ (82 kcal)" on the heading line, so every following number sits one line higher than its name). Match numbers to names by their ORDER in the declaration, not by which line they share. Check your matching: kcal should be about 4*protein + 4*carbs + 9*fat + 2*fiber (within 10 %). If it is not, try shifting all numbers by one row up or down and keep the matching that passes.',
  '7. portion: only if the package prints a per-portion column or line; size and unit from its heading (e.g. "per boks 60 g" -> 60 g), values from that column. Otherwise null.',
  '8. name: brand and product name if printed on this photo, else null. pack: the net quantity if printed ("Nettovekt 675 g", "Маса нетто 300 g", "1,75 L" -> 1750 ml); ignore tolerances like "minus 3%". Otherwise null.',
  '9. confidence: how sure you are that each per100 value is exactly what is printed, 0 to 1.'
].join('\n');

/* ---------- USDA FoodData Central ----------
   Only Foundation and SR Legacy: the measured generic foods. The Branded
   set is the same packets Open Food Facts already has, worse. The answer is
   cut down to what the phone reads — the description, the nutrient numbers
   with their values, and the household portions — and the phone maps the
   numbers (domain/nutrients.js), so the mapping lives in one place. */
const FDC = 'https://api.nal.usda.gov/fdc/v1/';
async function fdcGet(env, path) {
  /* A key pasted with a line break, a space or quotes round it is still the key. */
  const own = String((env && env.FDC_API_KEY) || '').replace(/[\s"']/g, '');
  const ask = key => fetch(FDC + path + (path.indexOf('?') >= 0 ? '&' : '?') + 'api_key=' + encodeURIComponent(key),
    { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const ck = new Request('https://fdc.cache/' + path);
  if (cache) { const hit = await cache.match(ck); if (hit) return hit.json(); }
  let r = await ask(own || 'DEMO_KEY');
  /* USDA refuses our key (mistyped, not confirmed, revoked): the search goes on with the shared one, and the log says why. */
  if (own && (r.status === 401 || r.status === 403)) { console.log('fdc: USDA refuses FDC_API_KEY', r.status); r = await ask('DEMO_KEY'); }
  if (!r.ok) { const e = new Error('fdc ' + r.status); e.status = r.status; throw e; }
  const j = await r.json();
  if (cache) await cache.put(ck, new Response(JSON.stringify(j), {
    headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=604800' } })).catch(() => {});
  return j;
}
const fdcNuts = list => (list || []).map(x => ({
  n: String(x.nutrientNumber || (x.nutrient && x.nutrient.number) || ''),
  v: x.value != null ? x.value : x.amount
})).filter(x => x.n && x.v != null && isFinite(+x.v));
async function usdaSearch(env, q) {
  q = String(q || '').trim().slice(0, 100);
  if (q.length < 2) return bad('Запит закороткий');
  try {
    const j = await fdcGet(env, 'foods/search?query=' + encodeURIComponent(q) +
      '&dataType=' + encodeURIComponent('Foundation,SR Legacy') + '&pageSize=20');
    return json({ foods: (j.foods || []).map(f => ({ fdc: f.fdcId, name: f.description, type: f.dataType, nut: fdcNuts(f.foodNutrients) })) });
  } catch (e) { return bad('USDA не відповідає', e.status === 429 ? 429 : 502); }
}
async function usdaFood(env, id) {
  if (!/^\d{1,10}$/.test(String(id))) return bad('Невідомий продукт');
  try {
    const f = await fdcGet(env, 'food/' + id);
    const units = (f.foodPortions || []).map(x => {
      const amt = +x.amount || 1, g = +x.gramWeight;
      const what = String(x.modifier && !/^\d+$/.test(x.modifier) ? x.modifier
        : (x.portionDescription || (x.measureUnit && x.measureUnit.name) || '')).trim();
      return what && g > 0 && !/undetermined/i.test(what) ? { n: (amt !== 1 ? amt + ' ' : '') + what, g: Math.round(g / amt * 10) / 10 } : null;
    }).filter(Boolean).slice(0, 8);
    return json({ fdc: f.fdcId, name: f.description, nut: fdcNuts(f.foodNutrients), units });
  } catch (e) { return bad('USDA не відповідає', e.status === 429 ? 429 : 502); }
}

/* Sign-in through Google: how oauth.js finds or reads an account. */
const OA_DEPS = { userForEmail, userById: (e, id) =>
  e.DB.prepare('SELECT * FROM users WHERE id = ?1').bind(id).first() };
/* Deleting the account: the letter with its code. */
const ERASE_DEP = env => ({ fixed: me => reviewCode(env, me.email), mail: (to, code, lang) => sendEraseEmail(env, to, code, lang) });
/* A post as the feed and the post screen give it. `whole`: every set of every
   movement, each only {w, r, k, pr} — weight (for a body-weight movement the
   added kilos, `bw`; for an assisted one the help, `asst`), reps, the kind
   (w warm-up, d drop, f failure) and a record mark. The feed carries the
   movements' names and set counts only. */
const POST_EX_FEED = 6;                     // movements a feed card receives; the card draws 3 and counts the rest
const POST_SETS_MAX = 40;                   // sets per movement on the post screen
const KINDS = { w: 1, d: 1, f: 1 };
function postSet(x) {
  const w = +(x && x.w), r = +(x && x.r);
  return {
    w: Number.isFinite(w) && w >= 0 && w < 2000 ? Math.round(w * 100) / 100 : 0,
    r: Number.isFinite(r) && r >= 0 && r < 1000 ? Math.round(r) : 0,
    k: KINDS[x && x.k] ? x.k : '', pr: x && x.pr === 1 ? 1 : 0,
  };
}
function postEx(x, whole) {
  const o = { id: typeof x.id === 'string' ? x.id.slice(0, 80) : undefined, name: String(x.name || '').slice(0, 120), sets: x.sets | 0 };
  if (whole) {
    if (x.bw === 1) o.bw = 1;
    if (x.asst === 1) o.asst = 1;
    if (Array.isArray(x.rows)) o.rows = x.rows.slice(0, POST_SETS_MAX).map(postSet);
  }
  return o;
}
/* pro: the ids that have Pro (worker/billing.js proAmong). A post is served only to who may see its author. */
function postRow(r, me, chat, whole, pro) {
  let p = {}; try { p = JSON.parse(r.payload) || {}; } catch { p = {}; }
  const ex = Array.isArray(p.exercises) ? p.exercises.filter(x => x && typeof x === 'object') : [];
  return {
    /* The photo is a friend's to see (worker/avatar.js): someone only followed shows the letter. */
    id: r.id, mine: r.user_id === me.id, friend: !!r.friend, handle: r.handle, name: r.name || r.handle,
    ava: r.ava != null && (r.friend || r.user_id === me.id) ? r.ava : null,
    pro: !!pro && pro.has(r.user_id), max: !!pro && !!pro.max && pro.max.has(r.user_id),
    date: r.date, at: r.created_at, title: r.title, meso: r.meso, week: r.week,
    duration_min: r.duration_min, volume_kg: r.volume_kg, sets: r.sets,
    likes: r.likes, liked: !!r.liked, comments: r.comments,
    // Stimulating reps travel in the payload; rows written before them have none.
    stim: Number.isFinite(p.stim) ? p.stim : null,
    exercises: (whole ? ex : ex.slice(0, POST_EX_FEED)).map(x => postEx(x, whole)),
    ex_n: ex.length,
    // The mannequin a friend's workout is drawn on: theirs, for a friend only. Older rows have none.
    fig: (r.friend || r.user_id === me.id) && (p.fig === 'm' || p.fig === 'f') ? p.fig : null,
    // Lifts with a new record in the session (data/api.js toPayload); older rows have none.
    prs: Number.isFinite(p.prs) ? p.prs : null,
    chat: r.user_id === me.id ? null : r.friend ? 'friend' : (chat || null),
  };
}

/* Who may see a workout: oneself, a friend, an accepted follower (worker/social.js). */
const canSee = (env, a, b) => canSeeWorkouts(env, a, b, areFriends);
/* ... and the workout itself: the same people, while its owner keeps their workouts open (worker/profile.js). */
const canSeeWork = async (env, a, b) => await canSee(env, a, b) && (a === b || profOpen((await profPrefs(env, [b]))[b], 'history'));
const profSees = (env, me) => (_e, _me, id) => profFace(env, me, id, areFriends);
/* A page of one person's workouts, the feed's rows (worker/profile.js cuts them). `where` binds ?1 the owner, ?2 the viewer. */
async function profPosts(env, me, where, args, from, n) {
  await avatarTables(env); await socialTables(env);
  const { results } = await env.DB.prepare(
    `SELECT w.id, w.user_id, w.date, w.title, w.meso, w.week, w.duration_min, w.volume_kg, w.sets,
            w.payload, w.created_at, u.handle, u.name, a.v AS ava,
            EXISTS (SELECT 1 FROM friends fr WHERE fr.user_id = ?2 AND fr.friend_id = w.user_id AND fr.status = 'accepted') AS friend,
            (SELECT COUNT(*) FROM likes l WHERE l.workout_id = w.id) AS likes,
            (SELECT COUNT(*) FROM likes l WHERE l.workout_id = w.id AND l.user_id = ?2) AS liked,
            (SELECT COUNT(*) FROM comments c WHERE c.workout_id = w.id AND ${notBlockedSql('c.user_id', '?2')}) AS comments
     FROM workouts w JOIN users u ON u.id = w.user_id LEFT JOIN avatars a ON a.user_id = w.user_id
     WHERE ${where} ORDER BY w.date DESC, w.created_at DESC LIMIT ?3 OFFSET ?4`
  ).bind(...args, n, from).all();
  return (results || []).map(r => postRow(r, me, null, false, null));
}
const PROFILE_DEP = { areFriends, canSee, posts: profPosts, proAmong, chatState: chatStateOf, followState: followStateOf };
/* a program sent is announced as the message it is (worker/shares.js) */
const shareSent = (env, url, later, me) => ({ sent: (to, line) => later(notify(env, to, { kind: 'msg', title: me.name || me.handle, body: line.slice(0, 140), tag: 'dm-' + me.handle, url: '/?open=chat:' + me.handle }, url.origin)) });
/* A family's notices: someone asked in, someone joined (worker/family.js). */
const FAMILY_DEP = { notify, L };
const LIVE_DEP = { send: (env, to, subj, html, h) => sendLetter(env, to, subj, html, undefined, h), letter, notify };
const SAFETY_DEP = { areFriends, canSee, ownerAlert, programWords: shareReportText };
/* 18+ moderation of the photos others see (worker/moderation.js): the same ledger, ceilings and cache as every AI call. */
const MOD_DEP = { aiTables, aiReserve, aiSettle, aiRelease, aiCost, ageOf: (env, id) => accountAge(env, id, stateProfile) };
/* Pro (worker/billing.js): who is 18, and letters a person can answer. */
const BILL_DEP = { ageOf: (env, id) => accountAge(env, id, stateProfile), ownerAlert,
  mail: (env, to, l) => sendLetter(env, to, l.subject, letter(l), 'hello@overhuman.app') };
/* Invite links and the exact-nickname lookup (worker/invite.js, 🎨F; for 🛡 review). */
const INVITE_DEP = { areFriends, faces: profFaces, followState: followStateOf, chatState: chatStateOf, notifyFriend: async (env, uid, me, origin) => {
  try { await notify(env, uid, { kind: 'friend', title: me.name || me.handle, body: L('Тепер ви друзі', 'You are now friends'), tag: 'fr-' + me.handle, url: '/?open=friends' }, origin); } catch (e) {}
} };

/* Every /api route, in one table (worker/router.js applies auth, the rate
   limit and the body read in that order, the same for all). The sign-in
   routes are public by nature; everything else that is public says why. */
/* The person's own API key (worker/own-api.js): the copy it reads, the consent and the age it asks about. */
const OWN_API_DEP = { ready: authTables, network: (env, req) => rateAllowed(env, req, 'ownkey'), origin: mcpOrigin,
  readState: async (env, id) => { await stateTables(env); return readState(env, id); }, consent: (env, id) => consentGranted(env, id, 'sync'),
  under: async (env, id, p) => (await accountAge(env, id, p ? async () => ({ born: +p.born || null, bday: p.bday || null }) : stateProfile)).cls === 'under' };
/* The other services an account holds connected, one list for the plan's limit: apps that read it (worker/mcp.js) and
   the bike computers and watches (worker/links.js). Garmin never counts (worker/billing.js). */
const servicesHeld = async (env, id) => [...await mcpServices(env, id), ...await linksHeld(env, id)];
const servicesFull = env => async id => integrationsFull(env, id, (await servicesHeld(env, id)).length);
const ROUTES = checkRoutes([
  /* --- public --- */
  { method: 'POST', path: 'auth/request', auth: 'public', rate: 'auth', handler: async ({ env, url, body }) => {
    const email = normEmail(body.email);
    if (!validEmail(email)) return bad('Вкажи робочу адресу пошти');
    await authTables(env);
    const today = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_codes WHERE email = ?1 AND created_at > ?2')
      .bind(email, now() - 24 * 3600 * 1000).first();
    if (today && today.n >= CODE_REQS_DAY) return bad('Забагато кодів за добу. Спробуй завтра', 429);
    const recent = await env.DB.prepare(
      'SELECT COUNT(*) AS n FROM login_codes WHERE email = ?1 AND created_at > ?2'
    ).bind(email, now() - 15 * 60 * 1000).first();
    if (recent && recent.n >= 5) return bad('Забагато запитів. Спробуй за 15 хвилин', 429);

    /* Only the newest code works. Earlier unused ones expire now (their
       wrong attempts still count toward the day), so there is never a choice
       between two live codes — two made in the same millisecond used to be
       picked between at random. */
    await env.DB.prepare('UPDATE login_codes SET expires_at = ?2 WHERE email = ?1 AND used_at IS NULL AND expires_at > ?2')
      .bind(email, now()).run();
    const fixed = await reviewCode(env, email);        // the store reviewer's account (worker/review.js)
    const code = fixed || sixDigits(), token = randomHex(24), id = uid();
    /* `code` stays empty: the column predates hashing and is NOT NULL in the
       databases already made. Only the salted hash is kept. */
    await env.DB.prepare(
      `INSERT INTO login_codes (id, email, code, code_hash, token_hash, expires_at, created_at)
       VALUES (?1,?2,'',?3,?4,?5,?6)`
    ).bind(id, email, await codeHash(id, code), await sha256(token), now() + CODE_TTL, now()).run();
    /* The row is written first and kept even when the letter fails: it is
       what makes a code typed from a log or from a letter that arrives late
       still work, and it costs nothing — the code expires on its own. What
       is not kept is the claim that a letter was sent. */
    const sent = fixed ? true : await sendLoginEmail(env, email, code, token, url.origin, body.lang === 'en' ? 'en' : 'uk');
    if (!sent) return bad('Лист не вдалось надіслати. Це не твоя помилка — пошта застосунку не відповідає. Спробуй за кілька хвилин.', 502);
    return json({ sent: true });
  } },

  /* ---------- signing in with a provider ----------
     Above the session gate, because nobody doing this has a session yet.
     The browser is sent away and comes back; everything that matters
     happens in oauth.js, and the two deps below are the only things it
     needs from this file. */

  /* Apple answers with a form, so it has its own pair (worker/apple.js), ahead of the shared one. */
  { method: 'GET', path: 'auth/apple/start', auth: 'public', handler: async ({ env, url }) => appleStart(env, url) },
  { method: 'POST', path: 'auth/apple/callback', auth: 'public', rate: 'auth', raw: true, handler: async ({ req, env, url, body }) => appleCallback(env, url, body, req.headers.get('cookie'), OA_DEPS) },
  { method: 'GET', path: /^auth\/([a-z]+)\/start$/, auth: 'public', handler: async ({ env, url, m }) => {
    const r = await oauthStart(env, url, m[1]);
    if (r.error) return bad(r.error, r.status || 400);
    /* The state, pinned to this browser for the ten minutes the flow lives.
       Lax is what lets it ride along on Google's top-level redirect back. */
    return new Response(null, { status: 302, headers: { location: r.redirect,
      'set-cookie': `${OA_STATE_COOKIE}=${r.state}; Path=/api/auth; Max-Age=600; HttpOnly; Secure; SameSite=Lax` } });
  } },
  { method: 'GET', path: /^auth\/([a-z]+)\/callback$/, auth: 'public', handler: async ({ req, env, url, m }) => {
    const r = await oauthCallback(env, url, m[1], OA_DEPS, oaStateFromCookie(req.headers.get('cookie')));
    /* The pin is spent either way. */
    const clear = `${OA_STATE_COOKIE}=; Path=/api/auth; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
    /* A failure here is read by a person looking at a browser, not by the
       app: send them back to the sign-in screen with a reason rather than
       leaving them on a bare JSON page they cannot do anything with. */
    const to = r.error ? url.origin + '/?signin_error=' + encodeURIComponent(r.error) : r.redirect;
    const h = new Headers({ location: to, 'set-cookie': clear });
    if (r.fresh) h.append('set-cookie', newCookie(r.fresh));
    return new Response(null, { status: 302, headers: h });
  } },
  /* The one-time code, traded for a session. This is the only step that
     hands out a token, and it happens over a POST the app makes itself —
     so the token is never in a URL, a history entry or a Referer header. */
  { method: 'POST', path: 'auth/exchange', auth: 'public', handler: async ({ env, body }) => {
    const r = await oauthExchange(env, body.code, OA_DEPS);
    if (r.error) return bad(r.error, r.status || 401);
    return json(await signedInAs(env, r.user, r.via, r.photo));
  } },
  /* Google or Apple proved an address nobody has here (worker/oauth.js newKeep). "No, a new account" makes it and signs in; "yes" is
     answered by signing in to the account they have, whose session then adds the new way in. */
  { method: 'POST', path: 'auth/new', auth: 'public', rate: 'auth', handler: async ({ req, env, body }) => {
    /* 18 and over (worker/age.js). No date: what was proven keeps waiting. Under 18, or the person went back (`no`): it is let go, and nothing is made. */
    const age = ageNew(body.bday);
    if (age === 'age.under18' || body.no === true) await newDrop(env, req.headers.get('cookie'), body.key);
    if (age) return ageNo(age);
    const r = await oauthNew(env, req.headers.get('cookie'), body.key, null, OA_DEPS, id => ageBirth(env, id, body.bday));
    return r.error ? bad(r.error, r.status) : json(await signedInAs(env, r.user, r.via, r.photo));
  } },
  { method: 'POST', path: 'auth/link', auth: 'user', ageOpen: true, handler: async ({ req, env, me, body }) => {
    const r = await oauthNew(env, req.headers.get('cookie'), body.key, me, OA_DEPS);
    return r.error ? bad(r.error, r.status) : json({ via: r.via, named: r.user.name || '', photo: !!r.photo });
  } },
  /* Google's picture for an empty profile, once, right after signing in (worker/oauth.js oauthPhoto). */
  { method: 'POST', path: 'auth/photo', auth: 'user', handler: async ({ env, me }) => json(await oauthPhoto(env, me.id)) },

  /* Which ways in this server has besides the code: the App Store app shows Google only beside Apple's own, the website Apple once it is set up. */
  { method: 'GET', path: 'auth/options', auth: 'public', handler: async ({ env }) => json({ google: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET), apple: appleReady(env, 'app'), appleWeb: appleReady(env, 'web') }) },
  /* --- Sign in with Apple (worker/apple.js) --- */
  { method: 'POST', path: 'auth/apple/nonce', auth: 'public', rate: 'auth', handler: async ({ env, body }) => appleNonce(env, body) },
  { method: 'POST', path: 'auth/apple', auth: 'public', rate: 'auth', handler: async ({ env, body }) => {
    const r = await appleSignIn(env, body, OA_DEPS);
    if (r.fresh) return json({ fresh: 'apple', key: r.fresh });       // the phone app has no cookies here (worker/native.js)
    return r.res || json(await signedInAs(env, r.user, 'apple'));
  } },
  { method: 'POST', path: 'auth/apple/events', auth: 'public', rate: 'apple', handler: async ({ env, body }) => appleEvents(env, body) },

  { method: 'POST', path: 'auth/verify', auth: 'public', rate: 'auth', handler: async ({ env, body }) => {
    const email = normEmail(body.email);
    if (!validEmail(email)) return bad('Вкажи адресу пошти');
    await authTables(env);
    const r = await consumeCode(env, email, body.code);
    if (r.error) return bad(r.error, r.status || 401);
    /* `have`: the person said they already have an account. A mistyped address does not make a second one. */
    if (body.have && !(await env.DB.prepare('SELECT 1 FROM users WHERE email = ?1').bind(email).first())) return bad('link.none', 409);
    const u = await env.DB.prepare('SELECT * FROM users WHERE email = ?1').bind(email).first();
    if (u) return json(await signedInAs(env, u));
    /* Nobody has this address: the account is made only once the date of birth says 18 or over (auth/new). The address
       proven here waits for that as Google's and Apple's do; an app that cannot ask yet is told to open again. */
    if (!body.date) return ageNo('age.ask');
    return json({ fresh: 'email', key: await newKeep(env, 'email', { sub: email, email }) });
  } },

  /* Program import from Hevy: no account needed, nothing stored. */
  { method: 'POST', path: 'import/hevy', auth: 'public', rate: 'hevy', handler: async ({ body }) => hevyImport(body) },

  /* --- pooled, anonymous research: no session on purpose, so nothing sent
     here can be tied to an account (worker/research.js) --- */
  /* A refusal is a 400 with its code (research.cid), not a 200 carrying an error. */
  { method: ['POST', 'DELETE'], path: 'research', auth: 'public', rate: 'research', handler: async ({ env, method, body }) => {
    const r = method === 'POST' ? await researchPut(env, body) : await researchDrop(env, body.cid);
    return r && r.error ? bad('research.' + r.error, 400) : json(r);
  } },
  { method: 'GET', path: 'research', auth: 'public', handler: async ({ env, url }) => json(await researchGet(env, { cat: url.searchParams.get('cat'), label: url.searchParams.get('label') })) },

  /* --- generic foods from USDA FoodData Central: no account needed, nothing
     stored about the person. The key stays here (FDC_API_KEY; DEMO_KEY when
     unset, which USDA rate-limits per address), answers are cached at the
     edge for a week because the SR tables do not change. --- */
  { method: 'GET', path: 'food/usda', auth: 'public', rate: 'usda', handler: async ({ env, url }) => usdaSearch(env, url.searchParams.get('q')) },
  { method: 'GET', path: /^food\/usda\/(.+)$/, auth: 'public', rate: 'usda', handler: async ({ env, m }) => usdaFood(env, m[1]) },
  /* --- shared corrections of a product's numbers (worker/food-fix.js): the
     agreed values are about products, not people, so reading them needs no
     account, as the USDA search does not; contributing needs one, and the
     owner alone rolls a value back by hand. --- */
  /* public: the map's own files, open data and the same for everyone (worker/map.js) */
  { method: 'GET', path: /^map\/((?:[a-z0-9][a-z0-9_-]{0,40}\/){0,2}-?[a-z0-9][a-z0-9_-]{0,60}\.(pmtiles|json))$/i, auth: 'public', handler: async ({ env, req, m }) => mapFile(env, req, m) },
  { method: 'GET', path: 'food/fix', auth: 'public', rate: 'usda', handler: async ({ env, url }) => foodFixGet(env, url) },
  { method: 'POST', path: 'food/fix', auth: 'user', handler: async ({ env, body, me }) => foodFixSubmit(env, me, body, FOODFIX_DEP) },
  { method: 'POST', path: 'food/fix/rollback', auth: 'user', handler: async ({ env, body, me }) => isOwner(env, me) ? foodFixRollback(env, body) : fail('foodfix.owner', 403) },

  /* --- everything below needs a session --- */

  /* --- the profile photo friends see (worker/avatar.js) --- */
  /* A suspended or banned person uploads no photo, as they post nothing else
     (worker/safety.js modRefusal); reading and deleting their own stay open. */
  { method: ['GET', 'POST', 'DELETE'], path: 'avatar', auth: 'user', handler: async ({ env, p, method, body, me }) => (method === 'POST' && await modRefusal(env, me)) || avatarRoute(env, me, p, method, body, profSees(env, me), MOD_DEP) },
  { method: 'GET', path: /^avatar\/.+$/, auth: 'user', handler: async ({ env, p, method, body, me }) => avatarRoute(env, me, p, method, body, profSees(env, me), MOD_DEP) },
  /* --- a workout's photo, through the 18+ check (worker/moderation.js) --- */
  { method: ['GET', 'POST'], path: 'photo', auth: 'user', handler: async ({ env, url, method, body, me }) => (method === 'POST' && await modRefusal(env, me)) || photoRoute(env, me, method, body, url, MOD_DEP) },

  /* --- deleting the account and everything about the person (worker/account.js) --- */
  /* --- Garmin Connect (worker/garmin.js, docs/GARMIN.md) --- */
  { method: 'GET', path: 'integrations/garmin/status', auth: 'user', handler: async ({ env, me }) => garminStatus(env, me) },
  { method: 'POST', path: 'integrations/garmin/connect', auth: 'user', handler: async ({ env, url, me }) => garminConnect(env, url, me) },
  { method: 'GET', path: 'integrations/garmin/oauth/callback', auth: 'public', handler: async ({ req, env, url, later }) => garminCallback(env, url, later, gmStateFromCookie(req.headers.get('cookie'))) },
  { method: 'POST', path: 'integrations/garmin/disconnect', auth: 'user', ageOpen: true, handler: async ({ env, url, me }) => garminDisconnect(env, url, me) },
  { method: ['POST', 'DELETE'], path: 'integrations/garmin/waitlist', auth: 'user', handler: async ({ env, method, me }) => garminWaitlist(env, me, method) },
  { method: ['GET', 'DELETE'], path: 'integrations/garmin/capture', auth: 'user', handler: async ({ env, method, me }) => garminCapture(env, me, method) },
  { method: ['GET', 'POST'], path: 'integrations/garmin/workouts', auth: 'user', rate: 'garminplan', handler: async ({ env, method, body, me, later }) => method === 'GET' ? garminWorkoutRows(env, me) : garminWorkouts(env, me, body, later) },
  { method: 'GET', path: 'integrations/garmin/data', auth: 'user', handler: async ({ env, url, me }) => garminData(env, url, me) },
  { method: 'POST', path: /^integrations\/garmin\/webhooks\/([A-Za-z0-9_-]{16,128})\/([A-Za-z_]{2,40})$/, auth: 'public', rate: 'garmin', handler: async ({ env, later, body, m }) => garminWebhook(env, m[1], body, later) },
  { method: ['POST', 'DELETE'], path: 'integrations/garmin/personal/key', auth: 'user', ageOpen: ['DELETE'], handler: async ({ env, method, body, me }) => garminPersonalKey(env, me, method, body) },
  /* --- Wahoo, Polar, Hammerhead (worker/links.js, docs/links.md) --- */
  { method: 'GET', path: 'links/status', auth: 'user', handler: async ({ env, me }) => linksStatus(env, me, await servicesHeld(env, me.id)) },
  { method: 'POST', path: /^links\/(wahoo|polar|hammerhead)\/connect$/, auth: 'user', handler: async ({ env, url, me, m }) => linkConnect(env, url, me, m[1], servicesFull(env)) },
  { method: 'GET', path: /^links\/(wahoo|polar|hammerhead)\/callback$/, auth: 'public', handler: async ({ req, env, url, m }) => linkCallback(env, url, m[1], req.headers.get('cookie'), servicesFull(env)) },
  { method: 'POST', path: /^links\/(wahoo|polar|hammerhead)\/disconnect$/, auth: 'user', ageOpen: true, handler: async ({ env, me, m }) => linkDisconnect(env, me, m[1]) },
  { method: 'GET', path: /^links\/(wahoo|polar|hammerhead)\/waiting$/, auth: 'user', handler: async ({ env, me, m }) => linkWaiting(env, me, m[1]) },
  { method: 'GET', path: /^links\/(wahoo|polar|hammerhead)\/file\/([A-Za-z0-9._-]{1,100})$/, auth: 'user', handler: async ({ env, me, m }) => linkFile(env, me, m[1], m[2]) },
  { method: 'POST', path: /^links\/(wahoo|polar|hammerhead)\/taken$/, auth: 'user', handler: async ({ env, me, body, m }) => linkTaken(env, me, m[1], body) },
  { method: 'POST', path: /^links\/(wahoo|polar|hammerhead)\/hook$/, auth: 'public', rate: 'links', raw: true, handler: async ({ req, env, body, m }) => linkHook(env, m[1], body, req.headers) },
  /* --- Claude connector (worker/mcp.js, docs/CLAUDE-CONNECTOR.md): the app's side of sign-in and the list of connections --- */
  { method: 'GET', path: 'claude/request', auth: 'user', handler: async ({ env, url, me }) => mcpRequestInfo(env, url, me) },
  /* Connecting one's own Claude account stays 18+: claude.ai itself is (worker/age.js). */
  { method: 'POST', path: 'claude/decide', auth: 'user', handler: async ({ env, body, me }) => {
    const cls = body && body.allow === true ? (await accountAge(env, me.id, stateProfile)).cls : 'adult';
    if (cls !== 'adult') return json({ error: cls === 'unknown' ? 'claude.born' : 'claude.age' }, 403);
    return mcpDecide(env, me, body, () => servicesFull(env)(me.id)); } },
  { method: 'GET', path: 'claude/grants', auth: 'user', ageOpen: true, handler: async ({ env, me }) => mcpGrants(env, me, await servicesHeld(env, me.id)) },
  { method: 'POST', path: 'claude/revoke', auth: 'user', ageOpen: true, handler: async ({ env, body, me }) => mcpGrantRevoke(env, me, body) },
  { method: 'POST', path: 'claude/write', auth: 'user', handler: async ({ env, body, me }) => mcpGrantWrite(env, me, body) },
  { method: 'POST', path: 'claude/cycle', auth: 'user', handler: async ({ env, body, me }) => mcpGrantCycle(env, me, body) },
  /* What Claude asked to add, taken by the person's own app, and the app's advice left for Claude (worker/mcp-write.js). */
  { method: 'GET', path: 'claude/changes', auth: 'user', handler: async ({ env, me }) => { await mcpTables(env); return mcpChanges(env, me); } },
  { method: 'POST', path: 'claude/changes', auth: 'user', handler: async ({ env, body, me }) => { await mcpTables(env); return mcpChangesDone(env, me, body); } },
  { method: 'POST', path: 'claude/advice', auth: 'user', handler: async ({ env, body, me }) => { await mcpTables(env); return mcpAdvicePut(env, me, body); } },
  /* --- A person's own key to their own records (worker/own-api.js, docs/own-api.md). GET api/v1/… is public by
     nature: a program has the key, not a session, and the handler asks for the key first. --- */
  { method: 'GET', path: 'own-api', auth: 'user', handler: async ({ env, me }) => ownApiList(env, me, OWN_API_DEP) },
  { method: 'POST', path: 'own-api', auth: 'user', handler: async ({ env, body, me }) => ownApiMake(env, me, body, OWN_API_DEP) },
  { method: 'POST', path: 'own-api/drop', auth: 'user', ageOpen: true, handler: async ({ env, body, me }) => ownApiDrop(env, me, body) },
  { method: 'GET', path: /^v1(?:\/(.*))?$/, auth: 'public', handler: async ({ req, env, url, m }) => ownApiRead({ req, env, url, what: m[1] || '', dep: OWN_API_DEP }) },
  { method: 'POST', path: 'integrations/garmin/personal/pull', auth: 'user', handler: async ({ env, body, me }) => garminPersonalPull(env, me, body) },
  { method: 'GET', path: /^integrations\/garmin\/personal\/file\/(\d{1,20})$/, auth: 'user', handler: async ({ env, me, m }) => garminPersonalFile(env, me, m[1]) },
  /* Reporting and blocking (worker/safety.js). */
  { method: ['GET', 'POST', 'DELETE'], path: 'blocks', auth: 'user', ageOpen: true, handler: async ({ env, p, method, body, me }) => safetyRoute(env, me, p, method, body, SAFETY_DEP) },
  { method: ['GET', 'POST'], path: 'reports', auth: 'user', ageOpen: true, handler: async ({ env, p, method, body, me }) => safetyRoute(env, me, p, method, body, SAFETY_DEP) },
  { method: 'POST', path: 'reports/resolve', auth: 'user', handler: async ({ env, p, method, body, me }) => safetyRoute(env, me, p, method, body, SAFETY_DEP) },
  /* "Not interested" in a post, and muting someone's posts: my own feed only (worker/safety.js, Ivan 22 Dec). */
  { method: ['GET', 'POST', 'DELETE'], path: 'feed/hide', auth: 'user', handler: async ({ env, p, method, body, me }) => safetyRoute(env, me, p, method, body, SAFETY_DEP) },
  { method: ['POST', 'DELETE'], path: 'feed/mute', auth: 'user', handler: async ({ env, p, method, body, me }) => safetyRoute(env, me, p, method, body, SAFETY_DEP) },
  /* What the owner decided about me, with the rule and where to appeal (DSA Art. 17). */
  { method: ['GET', 'POST'], path: 'mod/notice', auth: 'user', ageOpen: true, handler: async ({ env, p, method, body, me }) => safetyRoute(env, me, p, method, body, SAFETY_DEP) },
  { method: 'POST', path: 'reports/photo', auth: 'user', handler: async ({ env, body, me }) => isOwner(env, me) ? photoResolve(env, body) : fail('report.owner', 403) },
  /* Invite links (one per person, revocable), accepting one, and looking a person up by exact nickname (worker/invite.js). */
  { method: ['GET', 'POST'], path: 'invite/link', auth: 'user', handler: async ({ env, url, p, method, body, me }) => inviteRoute(env, me, p, method, body, url, INVITE_DEP) },
  /* public: who is behind an invite link, shown before the person has an account (worker/invite.js) */
  { method: 'GET', path: 'invite/who', auth: 'public', rate: 'invite', handler: async ({ env, url }) => inviteWho(env, url) },
  { method: 'GET', path: 'invite/peek', auth: 'user', handler: async ({ env, url, p, method, body, me }) => inviteRoute(env, me, p, method, body, url, INVITE_DEP) },
  { method: 'POST', path: 'invite/accept', auth: 'user', handler: async ({ env, url, p, method, body, me }) => inviteRoute(env, me, p, method, body, url, INVITE_DEP) },
  { method: 'GET', path: 'users/lookup', auth: 'user', handler: async ({ env, url, p, method, body, me }) => inviteRoute(env, me, p, method, body, url, INVITE_DEP) },
  /* Following, who sees one's workouts, Find athletes (worker/social.js). */
  { method: ['GET', 'POST'], path: 'social/me', auth: 'user', handler: async ({ env, url, p, method, body, me }) => socialRoute(env, me, p, method, body, url) },
  { method: ['POST', 'DELETE'], path: 'follow', auth: 'user', handler: async ({ env, url, p, method, body, me }) => socialRoute(env, me, p, method, body, url) },
  { method: 'POST', path: 'follow/respond', auth: 'user', handler: async ({ env, url, p, method, body, me }) => socialRoute(env, me, p, method, body, url) },
  { method: 'GET', path: 'discover', auth: 'user', handler: async ({ env, url, p, method, body, me }) => socialRoute(env, me, p, method, body, url, { faces: profFaces }) },
  /* a program or a folder sent in a chat or behind a link (worker/shares.js, Ivan 23 Dec) */
  { method: 'POST', path: 'share/send', auth: 'user', handler: async ({ env, url, later, p, method, body, me }) => shareRoute(env, me, p, method, body, url, shareSent(env, url, later, me)) },
  { method: 'GET', path: 'share/get', auth: 'user', handler: async ({ env, url, later, p, method, body, me }) => shareRoute(env, me, p, method, body, url, shareSent(env, url, later, me)) },
  { method: ['GET', 'POST', 'DELETE'], path: 'share/link', auth: 'user', handler: async ({ env, url, later, p, method, body, me }) => shareRoute(env, me, p, method, body, url, shareSent(env, url, later, me)) },
  { method: 'GET', path: 'share/open', auth: 'public', rate: 'share', handler: async ({ env, url }) => shareOpen(env, url) },
  /* messages only after a follow and a yes (worker/social.js, Ivan 15 Dec) */
  { method: 'POST', path: 'chat/ask', auth: 'user', handler: async ({ env, url, p, method, body, me }) => socialRoute(env, me, p, method, body, url) },
  { method: 'POST', path: 'chat/respond', auth: 'user', handler: async ({ env, url, p, method, body, me }) => socialRoute(env, me, p, method, body, url) },
  /* friend competitions: the board, the 1-on-1 Compare, the weekly plan shared by consent (worker/compete.js) */
  { method: 'GET', path: 'compete', auth: 'user', handler: async ({ env, url, p, method, body, me }) => competeRoute(env, me, p, method, body, url, SAFETY_DEP) },
  { method: 'GET', path: 'compete/vs', auth: 'user', handler: async ({ env, url, p, method, body, me }) => competeRoute(env, me, p, method, body, url, SAFETY_DEP) },
  { method: 'POST', path: 'compete/plan', auth: 'user', handler: async ({ env, url, p, method, body, me }) => competeRoute(env, me, p, method, body, url, SAFETY_DEP) },
  /* a family and its one shopping list (worker/family.js) */
  { method: 'GET', path: 'family', auth: 'user', handler: async ({ env, url, p, method, body, me }) => familyRoute(env, me, p, method, body, url, FAMILY_DEP) },
  { method: 'POST', path: 'family/create', auth: 'user', handler: async ({ env, url, p, method, body, me }) => familyRoute(env, me, p, method, body, url, FAMILY_DEP) },
  { method: 'POST', path: 'family/invite', auth: 'user', handler: async ({ env, url, p, method, body, me }) => familyRoute(env, me, p, method, body, url, FAMILY_DEP) },
  { method: 'POST', path: 'family/link', auth: 'user', handler: async ({ env, url, p, method, body, me }) => familyRoute(env, me, p, method, body, url, FAMILY_DEP) },
  { method: 'POST', path: 'family/join', auth: 'user', handler: async ({ env, url, p, method, body, me }) => familyRoute(env, me, p, method, body, url, FAMILY_DEP) },
  { method: 'POST', path: 'family/respond', auth: 'user', handler: async ({ env, url, p, method, body, me }) => familyRoute(env, me, p, method, body, url, FAMILY_DEP) },
  { method: 'POST', path: 'family/cancel', auth: 'user', handler: async ({ env, url, p, method, body, me }) => familyRoute(env, me, p, method, body, url, FAMILY_DEP) },
  { method: 'POST', path: 'family/remove', auth: 'user', handler: async ({ env, url, p, method, body, me }) => familyRoute(env, me, p, method, body, url, FAMILY_DEP) },
  { method: 'POST', path: 'family/leave', auth: 'user', handler: async ({ env, url, p, method, body, me }) => familyRoute(env, me, p, method, body, url, FAMILY_DEP) },
  /* where you are now, for the family you pick, Start to Finish only (worker/live.js; off until Ivan's yes) */
  { method: 'GET', path: 'live', auth: 'user', handler: async ({ env, url, p, method, body, me }) => liveRoute(env, me, p, method, body, url, LIVE_DEP) },
  { method: 'POST', path: 'live/start', auth: 'user', rate: 'liveme', handler: async ({ env, url, p, method, body, me }) => liveRoute(env, me, p, method, body, url, LIVE_DEP) },
  { method: 'POST', path: 'live/at', auth: 'user', rate: 'liveme', handler: async ({ env, url, p, method, body, me }) => liveRoute(env, me, p, method, body, url, LIVE_DEP) },
  { method: ['GET', 'POST'], path: 'live/contacts', auth: 'user', rate: 'liveme', handler: async ({ env, url, p, method, body, me }) => liveRoute(env, me, p, method, body, url, LIVE_DEP) },
  { method: 'POST', path: 'live/picks', auth: 'user', rate: 'liveme', handler: async ({ env, url, p, method, body, me }) => liveRoute(env, me, p, method, body, url, LIVE_DEP) },
  { method: 'POST', path: 'live/contacts/drop', auth: 'user', rate: 'liveme', handler: async ({ env, url, p, method, body, me }) => liveRoute(env, me, p, method, body, url, LIVE_DEP) },
  { method: 'GET', path: 'live/open', auth: 'public', rate: 'live', handler: async ({ env, url, req }) => liveOpen(env, url, 'GET', req) },
  { method: 'POST', path: 'live/out', auth: 'public', rate: 'live', handler: async ({ env, url, req }) => liveOpen(env, url, 'POST', req) },
  { method: 'POST', path: 'live/yes', auth: 'public', rate: 'live', handler: async ({ env, url, req }) => liveOpen(env, url, 'POST', req) },
  { method: 'POST', path: 'live/stop', auth: 'user', rate: 'liveme', handler: async ({ env, url, p, method, body, me }) => liveRoute(env, me, p, method, body, url, LIVE_DEP) },
  { method: 'GET', path: 'family/list', auth: 'user', handler: async ({ env, url, p, method, body, me }) => familyRoute(env, me, p, method, body, url, FAMILY_DEP) },
  { method: 'POST', path: 'family/list', auth: 'user', handler: async ({ env, url, p, method, body, me }) => familyRoute(env, me, p, method, body, url, FAMILY_DEP) },
  /* the profile as others see it, and what its owner shows (worker/profile.js, Ivan 27 Dec) */
  { method: 'POST', path: 'profile/me', auth: 'user', handler: async ({ env, url, p, method, body, me }) => profileRoute(env, me, p, method, body, url, PROFILE_DEP) },
  { method: 'GET', path: 'profile', auth: 'user', handler: async ({ env, url, p, method, body, me }) => profileRoute(env, me, p, method, body, url, PROFILE_DEP) },
  { method: 'GET', path: 'profile/history', auth: 'user', handler: async ({ env, url, p, method, body, me }) => profileRoute(env, me, p, method, body, url, PROFILE_DEP) },
  { method: 'DELETE', path: 'chat', auth: 'user', handler: async ({ env, url, p, method, body, me }) => socialRoute(env, me, p, method, body, url) },
  { method: 'POST', path: /^account\/erase(?:\/request)?$/, auth: 'user', ageOpen: true, handler: async ({ env, p, method, body, me }) => accountRoute(env, me, p, method, body, ERASE_DEP(env)) },

  /* owner/owner_until only for the owner (worker/admin.js adminMe): absent, not false, for everyone else. */
  { method: 'GET', path: 'me', auth: 'user', ageOpen: true, handler: async ({ env, req, me }) => json(Object.assign({ user: pub(me), email: me.email }, await adminMe(env, req, me))) },
  /* A2: when the owner opened this person's data, with why (worker/admin.js). */
  { method: 'GET', path: 'me/admin-access', auth: 'user', ageOpen: true, handler: async ({ env, me }) => json({ access: await adminAccessFor(env, me.id) }) },
  /* Location (docs/redesign/location.md): the country this request came from, as Cloudflare
     reads it off the connection — the phone compares it with its own time zone and keeps it only
     when the two agree. Nothing is stored here; XX (unknown) and T1 (Tor) are no country. */
  /* a gym on OpenStreetMap by its name or street: only the words go out (worker/gym-find.js) */
  { method: 'GET', path: 'gym/find', auth: 'user', rate: 'gymfind', handler: async ({ url }) => gymFindRoute(url) },
  /* the forecast for a workout outside: a rounded place in the body, and the handler is not told who asks (worker/weather.js) */
  { method: 'POST', path: 'weather', auth: 'user', rate: 'weather', handler: async ({ body }) => weatherRoute(body) },
  { method: 'GET', path: 'location/guess', auth: 'user', handler: async ({ req }) => {
    const cc = String((req.cf && req.cf.country) || '').toUpperCase();
    return json({ country: /^[A-Z]{2}$/.test(cc) && cc !== 'XX' && cc !== 'T1' ? cc : '' });
  } },

  /* --- what is waiting: the counts behind every badge, in one cheap call --- */
  { method: 'GET', path: 'pulse', auth: 'user', handler: async ({ env, me }) => {
    /* The unread count is unreadSql, the same rule as the list of chats (Ivan, 20 Dec: the badge
       counts what the tab shows). */
    await safetyTables(env);
    const r = await env.DB.prepare(
      `SELECT
         (SELECT COUNT(*) FROM friends WHERE user_id=?1 AND status='pending' AND requested_by<>?1) AS requests,
         (SELECT COUNT(*) FROM messages mu WHERE ${unreadSql('mu')}) AS unread,
         (SELECT COUNT(*) FROM invite_guests g JOIN invites i ON i.id=g.invite_id
            WHERE g.user_id=?1 AND g.status='pending' AND i.cancelled_at IS NULL AND i.starts_at>?2) AS invites`
    ).bind(me.id, now()).first();
    /* The preview is held to what the count and the thread show: a message
       from a current friend, not blocked either way, not reported or held. */
    await safetyTables(env);
    const last = await env.DB.prepare(
      `SELECT m.id, m.body, m.created_at, u.handle, u.name FROM messages m JOIN users u ON u.id=m.from_id
       WHERE m.to_id=?1 AND m.read_at IS NULL AND m.deleted_at IS NULL
         AND m.from_id IN (SELECT friend_id FROM friends WHERE user_id=?1 AND status='accepted')
         AND ${notBlockedSql('m.from_id', '?1')} AND ${notHiddenSql('message', 'm.id', 'm.from_id', '?1')}
       ORDER BY m.created_at DESC LIMIT 1`
    ).bind(me.id).first();
    await env.DB.prepare('UPDATE users SET last_seen=?1 WHERE id=?2').bind(now(), me.id).run().catch(() => {});
    await mcpTables(env);
    const cl = await claudeWaits(env, me.id);
    return json({
      claude: cl.changes, advice: cl.advice,
      requests: r.requests || 0, unread: r.unread || 0, invites: r.invites || 0, voice: voiceSeen(env, me) ? 1 : 0,
      last: last ? { id: last.id, body: String(last.body).slice(0, 80), at: last.created_at, handle: last.handle, name: last.name || last.handle } : null,
    });
  } },

  /* --- push subscriptions --- */
  { method: 'GET', path: 'push/key', auth: 'user', handler: async ({ env }) => json({ key: await vapidPublic(env) }) },
  { method: 'POST', path: 'push/sub', auth: 'user', handler: async ({ env, body, me }) => {
    const saved = await saveSub(env, me.id, body.sub);
    if (saved === 'bad') return bad('Неповна підписка');
    /* The endpoint is another account's: not handed over. The app starts a
       fresh subscription (a new endpoint) and sends that instead. */
    if (saved === 'taken') return bad('push.sub_taken', 409);
    if (body.lang) await saveLang(env, me.id, body.lang);
    return json({ ok: true });
  } },
  { method: 'POST', path: 'push/lang', auth: 'user', handler: async ({ env, body, me }) => {
    if (!(await saveLang(env, me.id, body.lang))) return bad('Невідома мова');
    return json({ ok: true });
  } },
  { method: 'POST', path: 'push/plan', auth: 'user', handler: async ({ env, body, me }) => {
    if (!(await savePlan(env, me.id, body))) return bad('Невідомий план');
    return json({ ok: true });
  } },
  { method: 'POST', path: 'push/prefs', auth: 'user', handler: async ({ env, body, me }) => { await saveSettings(env, me.id, body); return json({ ok: true }); } },
  { method: 'POST', path: 'push/rest', auth: 'user', handler: async ({ env, url, body, me }) => {
    if (!(await setRest(env, me.id, body, url.origin))) return bad('Невірний час відпочинку');
    return json({ ok: true });
  } },
  { method: 'DELETE', path: 'push/rest', auth: 'user', ageOpen: true, handler: async ({ env, me }) => { await clearRest(env, me.id); return json({ ok: true }); } },
  { method: 'POST', path: 'supps', auth: 'user', handler: async ({ env, body, me }) => (await saveSupps(env, me.id, body)) ? json({ ok: true }) : json({ error: 'supps.size' }, 413) },
  { method: 'POST', path: 'reminders', auth: 'user', handler: async ({ env, body, me }) => {
    if (!(await saveReminder(env, me.id, body))) return bad('Неповне нагадування');
    return json({ ok: true });
  } },
  { method: 'DELETE', path: 'push/sub', auth: 'user', ageOpen: true, handler: async ({ env, body, me }) => { await dropSub(env, me.id, body.endpoint); return json({ ok: true }); } },

  { method: 'POST', path: 'import/suggest', auth: 'user', handler: async ({ env, body, me }) => importSuggest(env, me, body) },
  /* A program or logged workouts, read by a model into the app's fixed shape
     (worker/import-ai.js). Replaces import/vision: nothing basic reads a
     picture any more, on the phone or here. */
  { method: 'POST', path: 'import/structure', auth: 'user', handler: async ({ env, body, me }) => importStructureRoute(env, me, body, { bad, json, aiAsk, aiHash, aiPlanReady }) },

  /* ---------- why the analysis says what it says ----------
     The rules have already decided. This route explains their decision in
     plain words, and it is given nothing except that decision: the verdict's
     code, the line the app already shows, and the figures the rule counted.
     No note, no food name, no date, no history.

     The answer is checked before it is returned. A model asked to explain
     reaches for a number to sound certain, and a number nobody counted is
     worse than no explanation — so a reply carrying a figure that was not in
     the brief is discarded and the caller falls back to the rule's own text.
     The client validates again with the same rule (domain/explain.js); this
     is the half that cannot be skipped by a modified client. */
  /* The coach's other AI features (worker/ai-coach.js): each checks its own
     body and reaches a model only through aiAsk(). */
  { method: 'POST', path: 'ai/swap', auth: 'user', handler: async ({ env, body, me }) => swapRoute(env, me, body, AI_DEP) },
  /* The look-up of a name by AI is gone (Ivan, 24 Dec). An app still open on an older version asks for it: the answer it
     shows as "not available now", with nothing sent to a model and the name not read. */
  { method: 'POST', path: 'ai/supp-lookup', auth: 'user', handler: async ({ env }) => json({ off: true, reason: 'gone' }) },
  /* which foods are on a photo or in a sentence, and about how many grams: names and grams only (worker/meal.js) */
  { method: 'POST', path: 'ai/meal', auth: 'user', max: MEAL.bodyMax, handler: async ({ env, body, me }) => mealRoute(env, me, body, MEAL_DEP) },
  /* which part of the person's gear is on a photo: words only, the photo alone goes (worker/gear-scan.js) */
  { method: 'POST', path: 'ai/gear', auth: 'user', max: GSCAN.bodyMax, handler: async ({ env, body, me }) => gscanRoute(env, me, body, GSCAN_DEP) },
  /* a short recording → its words; nothing of it is kept (worker/voice.js) */
  { method: 'POST', path: 'ai/voice', auth: 'user', max: VOICE.bodyMax, handler: async ({ env, body, me }) => voiceRoute(env, me, body, VOICE_DEP) },
  /* a supplement's label from a photo, Claude only (worker/supp-lookup.js) */
  { method: 'POST', path: 'ai/supp-label', auth: 'user', handler: async ({ env, body, me }) => suppLabelRoute(env, me, body, { aiAskImage, aiImageParts, aiHash: s => aiHash(s), json, bad }) },
  { method: 'POST', path: 'ai/weekly', auth: 'user', handler: async ({ env, body, me }) => weeklyRoute(env, me, body, AI_DEP) },
  { method: 'POST', path: 'ai/weekly-prefs', auth: 'user', handler: async ({ env, body, me }) => weeklyPrefsRoute(env, me, body, AI_DEP) },
  { method: 'POST', path: 'ai/draft', auth: 'user', handler: async ({ env, body, me }) => draftRoute(env, me, body, AI_DEP) },
  { method: 'POST', path: 'ai/bodyfat-photo', auth: 'user', handler: async ({ env, body, me }) => bodyAiRoute(env, me, body, BODY_AI_DEP) },
  { method: 'POST', path: 'ai/explain', auth: 'user', handler: async ({ env, body, me }) => {
    const brief = body && body.brief;
    if (!brief || typeof brief.code !== 'string' || !brief.code)
      return bad('Очікується вердикт правила: {brief:{code,…}}');
    const lang = body.lang === 'en' ? 'en' : 'uk';

    /* Only these fields travel, whatever else the client sent. */
    const nums = Array.isArray(brief.nums) ? brief.nums.slice(0, 8).map(n => ({
      l: String(n.l || '').slice(0, 24),
      v: Number(n.v), of: n.of == null ? null : Number(n.of),
      u: String(n.u || '').slice(0, 12),
    })).filter(n => isFinite(n.v)) : [];
    const safe = {
      code: String(brief.code).slice(0, 24),
      k: String(brief.k || 'info').slice(0, 8),
      title: String(brief.title || '').slice(0, 80),
      line: String(brief.line || '').slice(0, 120),
      nums,
    };

    const given = aiGivenNumbers(safe);
    const ask = (lang === 'en'
      ? 'You are a strength coach. Explain one verdict already reached by the app\'s own rules, to the lifter, in English, in at most 80 words.\n'
      : 'Ти тренер. Поясни один вердикт, який уже винесли правила застосунку, самому атлету, українською, не більше 80 слів.\n')
      + (lang === 'en'
        ? 'Two parts: why it matters, then 1 to 3 concrete actions. Plain words, "ти"-level directness, no jargon. Never name a coach, a brand, another app or a method called after them.\n'
          + 'USE ONLY THE NUMBERS GIVEN BELOW. Do not calculate, estimate or invent any other number — not a percentage, not a total, not a target.\n'
        : 'Дві частини: чому це важливо, тоді 1–3 конкретні дії. Простими словами, на «ти», без жаргону. Не називай тренерів, брендів, інших застосунків і методів, названих на їхню честь.\n'
          + 'ВИКОРИСТОВУЙ ЛИШЕ ЧИСЛА, НАВЕДЕНІ НИЖЧЕ. Не рахуй, не оцінюй і не вигадуй жодного іншого числа — ні відсотка, ні суми, ні цілі.\n')
      + JSON.stringify(safe);

    const hash = await aiHash(lang + '|' + JSON.stringify(safe));
    const r = await aiAsk(env, me, 'explain', ask,
      { hash, maxTokens: 300, valid: txt => !aiExplainFault(txt, given) });
    if (r.off) return json({ off: true, reason: r.reason, limit: r.limit || null, retry: r.retry || null, left: r.left });

    const fault = aiExplainFault(r.text, given);
    if (fault) return json({ off: true, reason: fault });
    return json({ text: String(r.text || '').trim(), cached: !!r.cached });
  } },

  /* A photo of a nutrition declaration, read by Claude Haiku; the phone then
     checks the answer (domain/food-label.js). Nothing else reads labels: no
     Tesseract, no Workers AI. There is one step; `step` 2, which a phone with
     the older script still sends, is the same question to the same model,
     and the cache key (the picture and the prompt version, not the step)
     answers it from the first read for nothing. */
  { method: 'POST', path: 'food/label', auth: 'user', handler: async ({ env, body, me }) => {
    const img = String(body.image || '');
    if (!aiImageParts(img)) return bad('Очікується зображення: data:image/jpeg|png|webp у base64');
    if (img.length > 8 * 1024 * 1024) return bad('Зображення завелике', 413);
    const step = body.step === 2 ? 2 : body.step === 1 || body.step == null ? 1 : 0;
    if (!step) return bad('step: 1 або 2');
    const hash = await aiHash(AI_LABEL_V + ':' + img);
    const r = await aiAskImage(env, me, 'label', 'claude', AI_LABEL_PROMPT, img, {
      hash, maxTokens: 1500,      // three groups of nine figures, also when the model sets each on its own line
      /* Only an answer that holds a JSON object with per100 is kept; whether
         its numbers hold is the phone's call, after it arrives. */
      valid: t => { const o = aiJsonObject(t); return !!o && !!o.per100 },
    });
    return json(r);
  } },

  { method: 'GET', path: 'state', auth: 'user', ageOpen: true, handler: async ({ env, me }) => { await stateTables(env); return json(await readState(env, me.id)); } },
  /* The account keeps a copy only with the person's consent (worker/consent.js, legal R3). */
  { method: 'POST', path: 'state', auth: 'user', handler: async ({ env, body, me }) => {
    if (!(await consentGranted(env, me.id, 'sync'))) return json({ error: 'consent.sync' }, 403);
    /* Under 18 the account keeps nothing new: ageGate said so before this; here once more (worker/age.js). */
    if ((await accountAge(env, me.id, stateProfile)).cls === 'under') return json({ error: 'age.under18' }, 403);
    /* The cycle goes into the copy only with its own consent (worker/consent.js, GDPR Art. 9): without
       it the state is stored without the cycle, and the reply says so, whichever version of the app sent it. */
    const cycle = await consentGranted(env, me.id, 'cycle');
    let left = false;
    if (!cycle && typeof body.data === 'string' && body.data && body.data.length <= STATE_MAX) {
      const w = await withoutCycle(body.enc, body.data);
      if (!w) return fail('consent.state');
      if (w.cut) { body = { ...body, data: w.data }; left = true; }
    }
    await stateTables(env);
    /* A yes to the cycle that did not name a pregnancy keeps none (worker/consent.js pregCut). */
    if (cycle && typeof body.data === 'string' && body.data && body.data.length <= STATE_MAX && (await consentVersion(env, me.id, 'cycle')) < CYCLE_PG_V) {
      const old = await readStateRaw(env, me.id);
      const w = await withoutPreg(body.enc, body.data, await pregMarks(old.enc, old.data));
      if (!w) return fail('consent.state');
      if (w.cut) body = { ...body, data: w.data };
    }
    const r = await writeState(env, me, body, left ? { left: ['cycle'] } : null);
    if (r.status === 200) await consentSettle(env, me.id, { cycle });
    return r; } },
  /* The account's date of birth (worker/age.js). */
  { method: ['GET', 'POST'], path: 'age', auth: 'user', ageOpen: true, handler: async ({ env, method, body, me }) => ageRoute(env, me, method, body, stateProfile) },
  { method: ['GET', 'POST'], path: 'consents', auth: 'user', ageOpen: true, handler: async ({ env, p, method, body, me }) => { await stateTables(env); return consentRoute(env, me, p, method, body); } },

  { method: 'POST', path: 'me', auth: 'user', handler: async ({ env, body, me }) => {
    /* A name taken off is '', an answer no sign-in fills again (worker/oauth.js nameFill); one never given stays NULL. */
    const name = str(body.name, 40) || (me.name == null ? null : '');
    let handle = str(body.handle, 60).toLowerCase();
    /* Others read both: nothing clearly sexual, no threat, no hate (worker/moderation.js). */
    const words = wordsRefused(name) || wordsRefused(handle && handle.replace(/_/g, ' ')); if (words) return fail(words);
    if (handle && handle !== me.handle) {
      if (!validHandle(handle)) return bad('Нікнейм: 3–20 символів, латиниця, цифри, _');
      const taken = await env.DB.prepare('SELECT 1 FROM users WHERE handle = ?1').bind(handle).first();
      if (taken) return bad('Цей нікнейм уже зайнятий');
    } else handle = me.handle;
    await env.DB.prepare('UPDATE users SET handle = ?1, name = ?2 WHERE id = ?3')
      .bind(handle, name, me.id).run();
    return json({ user: { ...pub(me), handle, name: name || handle } });
  } },

  { method: 'POST', path: 'auth/logout', auth: 'user', ageOpen: true, handler: async ({ req, env }) => {
    const m = (req.headers.get('authorization') || '').match(/^Bearer\s+(.+)$/i);
    if (m) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(await sha256(m[1])).run();
    return json({ ok: true });
  } },

  /* --- workouts --- */
  { method: 'POST', path: 'workouts', auth: 'user', handler: async ({ env, body, me }) => {
    /* A suspended or banned person posts nothing (worker/safety.js); the phone keeps them unsent. */
    const held = await modRefusal(env, me); if (held) return held;
    /* What friends see in the feed is a copy kept on the server, so it is
       kept only with the account's consent to keep a copy, like the state. */
    if (!(await consentGranted(env, me.id, 'sync'))) return json({ error: 'consent.sync' }, 403);
    const items = recs(body.workouts, WK_LIMITS.perRequest);
    /* A workout id is the whole table's primary key, so an id that is already
       someone else's row is answered as refused and left as it is: the update
       below also only ever touches a row this account owns. */
    const valid = items.filter(w => str(w.id, 40) && /^\d{4}-\d\d-\d\d$/.test(str(w.date, 10)));
    const ids = [...new Set(valid.map(w => str(w.id, 40)))];
    const theirs = new Set(), mine = new Map();
    if (ids.length) {
      const { results } = await env.DB.prepare(
        `SELECT id, user_id, LENGTH(payload) AS len FROM workouts WHERE id IN (${ids.map((_, i) => '?' + (i + 1)).join(',')})`
      ).bind(...ids).all();
      (results || []).forEach(r => r.user_id === me.id ? mine.set(r.id, r.len) : theirs.add(r.id));
    }
    /* The account's room (WK_LIMITS): rows, bytes and new rows today. An
       item that does not fit is not saved and the answer is 429, so the app
       keeps it unsent and tries again later; what did fit is saved. */
    const use = await env.DB.prepare(
      `SELECT COUNT(*) AS n, COALESCE(SUM(LENGTH(payload)), 0) AS bytes,
              COALESCE(SUM(CASE WHEN created_at > ?2 THEN 1 ELSE 0 END), 0) AS today
         FROM workouts WHERE user_id = ?1`
    ).bind(me.id, now() - 24 * 3600 * 1000).first();
    let n = +(use && use.n) || 0, bytes = +(use && use.bytes) || 0, today = +(use && use.today) || 0;
    const over = [], seen = new Set(), fit = [];
    for (const w of valid) {
      const id = str(w.id, 40);
      if (theirs.has(id) || seen.has(id)) continue;
      seen.add(id);
      const payload = JSON.stringify(w.payload || {});
      const had = mine.has(id), grow = payload.length - (had ? mine.get(id) : 0);
      if (payload.length > WK_LIMITS.payload || bytes + grow > WK_LIMITS.bytes ||
          (!had && (n + 1 > WK_LIMITS.rows || today + 1 > WK_LIMITS.newPerDay))) { over.push(id); continue; }
      bytes += grow; if (!had) { n++; today++; }
      fit.push([w, payload]);
    }
    const stmt = env.DB.prepare(
      `INSERT INTO workouts (id,user_id,date,title,meso,week,duration_min,volume_kg,sets,payload,created_at)
       VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)
       ON CONFLICT(id) DO UPDATE SET date=excluded.date, title=excluded.title, meso=excluded.meso,
         week=excluded.week, duration_min=excluded.duration_min, volume_kg=excluded.volume_kg,
         sets=excluded.sets, payload=excluded.payload
       WHERE workouts.user_id = excluded.user_id`
    );
    /* A title friends would read that is clearly sexual, a threat or hate is not shared: the
       workout is, under no title (worker/moderation.js). The sync runs in the
       background, so the answer names them (`untitled`) rather than failing the batch. */
    const untitled = valid.filter(w => wordsRefused(str(w.title, 120)) || wordsRefused(str(w.meso, 60))).map(w => str(w.id, 40));
    const batch = fit.map(([w, payload]) => stmt.bind(
      str(w.id, 40), me.id, str(w.date, 10),
      untitled.includes(str(w.id, 40)) ? '' : str(w.title, 120), untitled.includes(str(w.id, 40)) ? '' : str(w.meso, 60),
      w.week | 0, w.duration_min | 0, +w.volume_kg || 0, w.sets | 0,
      payload, now()
    ));
    if (batch.length) await env.DB.batch(batch);
    const extra = untitled.length ? { untitled } : {};
    if (over.length) return json({ error: 'workouts.full', saved: batch.length, refused: [...theirs], over, ...extra }, 429);
    return json({ saved: batch.length, refused: [...theirs], ...extra });
  } },
  /* One published workout taken back by the person who posted it, with what
     friends left on it. Someone else's id, or one that is not there, is 404. */
  { method: 'DELETE', path: 'workouts', auth: 'user', handler: async ({ env, body, me }) => {
    const id = str(body.id, 40);
    const w = id ? await env.DB.prepare('SELECT 1 FROM workouts WHERE id = ?1 AND user_id = ?2').bind(id, me.id).first() : null;
    if (!w) return json({ error: 'workouts.gone' }, 404);
    await safetyTables(env);
    await env.DB.batch([
      env.DB.prepare("DELETE FROM feed_hides WHERE kind = 'workout' AND target_id = ?1").bind(id),
      env.DB.prepare('DELETE FROM likes WHERE workout_id = ?1').bind(id),
      env.DB.prepare('DELETE FROM comments WHERE workout_id = ?1').bind(id),
      env.DB.prepare('DELETE FROM workout_photos WHERE workout_id = ?1').bind(id),
      env.DB.prepare('DELETE FROM workouts WHERE id = ?1 AND user_id = ?2').bind(id, me.id),
    ]);
    return json({ deleted: 1 });
  } },

  { method: 'GET', path: 'feed', auth: 'user', handler: async ({ env, p, me }) => {
    await avatarTables(env); await safetyTables(env); await socialTables(env); await profileTables(env);
    /* Friends are joined in SQL, not bound one parameter each: D1 allows 100
       bound parameters, so a person with 99 friends got a 500 for a feed.
       People followed with an ACCEPTED follow are in it too (worker/social.js):
       a request waiting for an answer shows nothing. */
    const { results } = await env.DB.prepare(
      `SELECT w.id, w.user_id, w.date, w.title, w.meso, w.week, w.duration_min, w.volume_kg, w.sets,
              w.payload, w.created_at, u.handle, u.name, a.v AS ava,
              EXISTS (SELECT 1 FROM friends fr WHERE fr.user_id = ?1 AND fr.friend_id = w.user_id AND fr.status = 'accepted') AS friend,
              (SELECT COUNT(*) FROM likes l WHERE l.workout_id = w.id) AS likes,
              (SELECT COUNT(*) FROM likes l WHERE l.workout_id = w.id AND l.user_id = ?1) AS liked,
              (SELECT COUNT(*) FROM comments c WHERE c.workout_id = w.id AND ${notBlockedSql('c.user_id', '?1')} AND ${notHiddenSql('comment', 'c.id', 'c.user_id', '?1')}) AS comments
       FROM workouts w JOIN users u ON u.id = w.user_id
       LEFT JOIN avatars a ON a.user_id = w.user_id
       WHERE (w.user_id = ?1 OR w.user_id IN (SELECT friend_id FROM friends WHERE user_id = ?1 AND status = 'accepted')
          OR w.user_id IN (SELECT followee_id FROM follows WHERE follower_id = ?1 AND status = 'accepted'))
         AND ${notBlockedSql('w.user_id', '?1')}
         AND ${notHiddenSql('workout', 'w.id', 'w.user_id', '?1')}
         AND ${feedShownSql('w.id', 'w.user_id', '?1')}
         AND ${profShownSql('w.user_id', '?1', 'history')}
       ORDER BY w.date DESC, w.created_at DESC LIMIT 40`
    ).bind(me.id).all();
    /* Whether I may write to each author not a friend: follow, then a yes, then the chat. */
    const chat = {};
    for (const r of results || []) if (!r.friend && r.user_id !== me.id && !(r.user_id in chat)) chat[r.user_id] = await chatStateOf(env, me, r.user_id);
    const pro = await proAmong(env, (results || []).map(r => r.user_id)), pref = await profPrefs(env, (results || []).map(r => r.user_id));
    /* muted: whose posts I put away, so their profile says so and can undo it */
    return json({ feed: (results || []).map(r => profCutPost(postRow(r, me, chat[r.user_id], false, pro), pref[r.user_id])), muted: (await mutedHandles(env, me.id)).map(x => x.handle) });
  } },

  /* One post, whole: every set as it was done, for the post screen. Served
     exactly where the feed would serve it (canSee); otherwise nobody by that
     id. Each set says only weight, reps, kind and a record mark — the body
     weight is never in it: a weighted pull-up's set is the added kilos. */
  { method: 'GET', path: 'workout', auth: 'user', handler: async ({ env, url, me }) => {
    await avatarTables(env); await safetyTables(env); await socialTables(env);
    const id = String(url.searchParams.get('id') || '').slice(0, 40);
    const r = id && await env.DB.prepare(
      `SELECT w.id, w.user_id, w.date, w.title, w.meso, w.week, w.duration_min, w.volume_kg, w.sets,
              w.payload, w.created_at, u.handle, u.name, a.v AS ava,
              EXISTS (SELECT 1 FROM friends fr WHERE fr.user_id = ?2 AND fr.friend_id = w.user_id AND fr.status = 'accepted') AS friend,
              (SELECT COUNT(*) FROM likes l WHERE l.workout_id = w.id) AS likes,
              (SELECT COUNT(*) FROM likes l WHERE l.workout_id = w.id AND l.user_id = ?2) AS liked,
              (SELECT COUNT(*) FROM comments c WHERE c.workout_id = w.id AND ${notBlockedSql('c.user_id', '?2')}) AS comments
       FROM workouts w JOIN users u ON u.id = w.user_id LEFT JOIN avatars a ON a.user_id = w.user_id
       WHERE w.id = ?1`
    ).bind(id, me.id).first();
    if (!r || !(await canSeeWork(env, me.id, r.user_id))) return fail('workout.none', 404);
    const chat = r.user_id === me.id || r.friend ? null : await chatStateOf(env, me, r.user_id);
    const out = profCutPost(postRow(r, me, chat, true, await proAmong(env, [r.user_id])), (await profPrefs(env, [r.user_id]))[r.user_id]);
    /* who else liked it, a few, newest first — never the reader (their own like is `liked`), never anyone blocked either way */
    out.likers = ((await env.DB.prepare(
      `SELECT u.handle, u.name FROM likes l JOIN users u ON u.id = l.user_id
        WHERE l.workout_id = ?1 AND l.user_id <> ?2 AND ${notBlockedSql('l.user_id', '?2')} ORDER BY l.created_at DESC LIMIT 3`
    ).bind(id, me.id).all()).results || []).map(x => ({ handle: x.handle, name: x.name || x.handle }));
    return json({ workout: out });
  } },

  /* A word under someone's workout. Readable by exactly whoever can see the
     workout itself, which is the same rule likes run on, so the check lives
     in one place: a comment must never be the thing that leaks a session.
     Writing one is for friends (canComment, worker/social.js); `can_comment`
     tells the phone whether to show the field. */
  { method: ['GET', 'POST', 'DELETE'], path: 'comments', auth: 'user', handler: async ({ env, url, method, body, me }) => {
    const wid = String((method === 'GET' ? url.searchParams.get('workout_id') : body.workout_id) || '');
    const w = await env.DB.prepare('SELECT user_id FROM workouts WHERE id = ?1').bind(wid).first();
    if (!w) return bad('Тренування не знайдено', 404);
    /* One's own word under a workout its owner has hidden since can still be taken back. */
    if (!(await (method === 'DELETE' ? canSee : canSeeWork)(env, me.id, w.user_id)))
      return bad('Це тренування тобі не видно', 403);

    if (method === 'GET') {
      /* Two people who blocked each other do not see each other's words,
         even under a friend they share (worker/safety.js). */
      await safetyTables(env);
      const { results } = await env.DB.prepare(
        `SELECT c.id, c.user_id, c.body, c.created_at, u.handle, u.name
           FROM comments c JOIN users u ON u.id = c.user_id
          WHERE c.workout_id = ?1 AND ${notBlockedSql('c.user_id', '?2')} AND ${notHiddenSql('comment', 'c.id', 'c.user_id', '?2')}
          ORDER BY c.created_at LIMIT 200`
      ).bind(wid, me.id).all();
      return json({
        can_comment: await canComment(env, me.id, w.user_id),
        comments: (results || []).map(r => ({
          id: r.id, mine: r.user_id === me.id, handle: r.handle,
          name: r.name || r.handle, body: r.body, at: r.created_at,
        })),
      });
    }
    if (method === 'POST') {
      const held = await modRefusal(env, me); if (held) return held;
      /* An app from before this rule still shows the field and says the message as it comes, so it is in both languages. */
      if (!(await canComment(env, me.id, w.user_id)))
        return json({ error: { code: 'comment.friends', message: 'Only friends can comment · Коментувати можуть лише друзі' } }, 403);
      const text = String(body.body || '').trim().slice(0, 500);
      if (!text) return bad('Порожній коментар');
      if (!(await socialWithin(env, me, 'comment'))) return tooManyMine();
      const words = wordsRefused(text); if (words) return fail(words);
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
  } },

  { method: ['POST', 'DELETE'], path: 'likes', auth: 'user', handler: async ({ env, method, body, me }) => {
    const wid = String(body.workout_id || '');
    const w = await env.DB.prepare('SELECT user_id FROM workouts WHERE id = ?1').bind(wid).first();
    if (!w) return bad('Тренування не знайдено', 404);
    if (!(await (method === 'DELETE' ? canSee : canSeeWork)(env, me.id, w.user_id)))
      return bad('Це тренування тобі не видно', 403);
    if (method === 'POST')
      await env.DB.prepare('INSERT OR IGNORE INTO likes (workout_id,user_id,created_at) VALUES (?1,?2,?3)')
        .bind(wid, me.id, now()).run();
    else
      await env.DB.prepare('DELETE FROM likes WHERE workout_id = ?1 AND user_id = ?2').bind(wid, me.id).run();
    const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM likes WHERE workout_id = ?1').bind(wid).first();
    return json({ likes: c.n, liked: method === 'POST' });
  } },

  /* --- friends --- */
  { method: 'GET', path: 'friends', auth: 'user', handler: async ({ env, me }) => {
    await avatarTables(env); await safetyTables(env);
    const nb = await env.DB.prepare('SELECT COUNT(*) AS n FROM blocks WHERE user_id = ?1').bind(me.id).first();
    /* The owner also gets the number of open reports: the friends tab is where they are acted on. */
    const mod = isOwner(env, me) ? await env.DB.prepare("SELECT COUNT(*) AS n FROM reports WHERE status = 'open'").first() : null;
    /* ... and the photos held for a person to look at (worker/moderation.js). */
    if (mod) mod.n += await heldCount(env);
    const { results } = await env.DB.prepare(
      `SELECT f.friend_id, f.status, f.requested_by, f.created_at, u.handle, u.name, u.last_seen, a.v AS ava
       FROM friends f JOIN users u ON u.id = f.friend_id
       LEFT JOIN avatars a ON a.user_id = f.friend_id WHERE f.user_id = ?1`
    ).bind(me.id).all();
    const pro = await proAmong(env, (results || []).filter(r => r.status === 'accepted').map(r => r.friend_id));
    /* what each friend shows of themselves (worker/profile.js); a request says only who is asking */
    const pref = await profPrefs(env, (results || []).map(r => r.friend_id));
    const shows = (r, k) => r.status === 'accepted' && profOpen(pref[r.friend_id], k);
    return json({
      blocked: nb ? nb.n : 0, reports: mod ? mod.n : null,
      /* People asking to follow (worker/social.js), answered on the same tab. */
      follow_requests: await followRequests(env, me),
      /* People asking to write to me: follow, then a yes, then the chat. */
      chat_requests: await chatRequests(env, me),
      friends: (results || []).map(r => ({
        handle: r.handle, name: r.name || r.handle, status: r.status,
        incoming: r.status === 'pending' && r.requested_by !== me.id, last_seen: shows(r, 'online') ? r.last_seen : null,
        // the photo's version, for friends only: a request does not show it yet
        ava: shows(r, 'photo') && r.ava != null ? r.ava : null,
        bio: shows(r, 'bio') && pref[r.friend_id] ? pref[r.friend_id].bio : null,
        // since when you are friends (a friend's profile); a request has no such date
        since: r.status === 'accepted' ? r.created_at : null,
        // the frame and the label beside a friend's name: yes or no and nothing more; a request says nothing
        pro: r.status === 'accepted' ? pro.has(r.friend_id) : null, max: r.status === 'accepted' ? pro.max.has(r.friend_id) : null,
      })),
    });
  } },

  { method: 'POST', path: 'friends/request', auth: 'user', handler: async ({ env, url, later, body, me }) => {
    const h = String(body.handle || '').trim().toLowerCase();
    if (h === me.handle) return bad('Це ти');
    if (!(await socialWithin(env, me, 'request'))) return tooManyMine();
    const other = await env.DB.prepare('SELECT * FROM users WHERE handle = ?1').bind(h).first();
    if (!other) return bad('Такого нікнейма немає', 404);
    /* A blocked person is told what a stranger would be: no such nickname.
       The one who blocked is told to unblock first. */
    const blocked = await blockBetween(env, me.id, other.id);
    if (blocked === 'by-them') return bad('Такого нікнейма немає', 404);
    if (blocked === 'by-me') return json({ error: 'block.first' }, 409);
    const existing = await env.DB.prepare('SELECT status FROM friends WHERE user_id = ?1 AND friend_id = ?2')
      .bind(me.id, other.id).first();
    if (existing) {
      /* They asked first: asking back is saying yes. */
      const inc = await env.DB.prepare('SELECT requested_by FROM friends WHERE user_id = ?1 AND friend_id = ?2').bind(me.id, other.id).first();
      if (existing.status === 'pending' && inc && inc.requested_by === other.id) {
        await env.DB.batch([
          env.DB.prepare(`UPDATE friends SET status='accepted', created_at=?3 WHERE user_id=?1 AND friend_id=?2`).bind(me.id, other.id, now()),
          env.DB.prepare(`UPDATE friends SET status='accepted', created_at=?3 WHERE user_id=?1 AND friend_id=?2`).bind(other.id, me.id, now()),
        ]);
        later(notify(env, other.id, { kind: 'friend', title: me.name || me.handle, body: L('Тепер ви друзі', 'You are now friends'), tag: 'fr-' + me.handle, url: '/?open=friends' }, url.origin));
        return json({ status: 'accepted' });
      }
      return json({ status: existing.status });
    }
    const waiting = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM friends WHERE user_id = ?1 AND status = 'pending' AND requested_by = ?1"
    ).bind(me.id).first();
    if (waiting && waiting.n >= PENDING_OUT_MAX) return tooManyMine();
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO friends (user_id,friend_id,status,requested_by,created_at)
                      VALUES (?1,?2,'pending',?3,?4)`).bind(me.id, other.id, me.id, now()),
      env.DB.prepare(`INSERT INTO friends (user_id,friend_id,status,requested_by,created_at)
                      VALUES (?1,?2,'pending',?3,?4)`).bind(other.id, me.id, me.id, now()),
    ]);
    later(notify(env, other.id, { kind: 'request', title: me.name || me.handle, body: L('Хоче додати тебе в друзі · @' + me.handle, 'Wants to add you as a friend · @' + me.handle), tag: 'fr-' + me.handle, url: '/?open=friends' }, url.origin));
    return json({ status: 'pending' });
  } },

  { method: 'POST', path: 'friends/respond', auth: 'user', handler: async ({ env, url, later, body, me }) => {
    const h = String(body.handle || '').trim().toLowerCase();
    const other = await env.DB.prepare('SELECT * FROM users WHERE handle = ?1').bind(h).first();
    if (!other) return bad('Користувача не знайдено', 404);
    /* Only the person a request was sent to can say yes, and only while it is
       still a request. An accepted row is what opens someone's feed, comments
       and messages, so the sender must never be able to grant it to herself. */
    const req0 = await env.DB.prepare('SELECT status, requested_by FROM friends WHERE user_id = ?1 AND friend_id = ?2')
      .bind(me.id, other.id).first();
    if (!req0) return bad('Запиту немає', 404);
    if (req0.status !== 'pending') return bad('На цей запит вже відповіли', 409);
    if (body.accept === true) {
      if (req0.requested_by !== other.id) return bad('Прийняти запит може лише той, кому його надіслали', 403);
      /* The conditions are repeated in the UPDATE, so two answers arriving at
         once cannot both win: the second touches no row. */
      const [r1] = await env.DB.batch([
        /* created_at becomes the moment the friendship began: a profile says "Friends since" */
        env.DB.prepare(`UPDATE friends SET status='accepted', created_at=?3 WHERE user_id=?1 AND friend_id=?2 AND status='pending' AND requested_by=?2`).bind(me.id, other.id, now()),
        env.DB.prepare(`UPDATE friends SET status='accepted', created_at=?3 WHERE user_id=?1 AND friend_id=?2 AND status='pending' AND requested_by=?1`).bind(other.id, me.id, now()),
      ]);
      if (!r1 || !r1.meta || !r1.meta.changes) return bad('На цей запит вже відповіли', 409);
      later(notify(env, other.id, { kind: 'friend', title: me.name || me.handle, body: L('Запит у друзі прийнято', 'Friend request accepted'), tag: 'fr-' + me.handle, url: '/?open=friends' }, url.origin));
      return json({ status: 'accepted' });
    }
    /* Declining, or the sender taking her request back. An accepted
       friendship is ended with DELETE /friends, never by "declining" it. */
    await env.DB.batch([
      env.DB.prepare('DELETE FROM friends WHERE user_id=?1 AND friend_id=?2').bind(me.id, other.id),
      env.DB.prepare('DELETE FROM friends WHERE user_id=?1 AND friend_id=?2').bind(other.id, me.id),
    ]);
    return json({ status: 'none' });
  } },

  { method: 'DELETE', path: 'friends', auth: 'user', handler: async ({ env, body, me }) => {
    const h = String(body.handle || '').trim().toLowerCase();
    const other = await env.DB.prepare('SELECT id FROM users WHERE handle = ?1').bind(h).first();
    if (!other) return bad('Користувача не знайдено', 404);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM friends WHERE user_id=?1 AND friend_id=?2').bind(me.id, other.id),
      env.DB.prepare('DELETE FROM friends WHERE user_id=?1 AND friend_id=?2').bind(other.id, me.id),
    ]);
    return json({ status: 'none' });
  } },

  /* --- messages --- */
  { method: 'GET', path: 'messages', auth: 'user', handler: async ({ env, url, me, m }) => {
    const h = (url.searchParams.get('with') || '').trim().toLowerCase();
    if (!h) {
      await safetyTables(env);      // unreadSql reads the moderation holds
      const { results } = await env.DB.prepare(
        `SELECT u.id, u.handle, u.name,
                (SELECT body FROM messages m WHERE ((m.from_id=u.id AND m.to_id=?1) OR (m.to_id=u.id AND m.from_id=?1)) AND m.deleted_at IS NULL
                 ORDER BY m.created_at DESC LIMIT 1) AS last_body,
                (SELECT created_at FROM messages m WHERE ((m.from_id=u.id AND m.to_id=?1) OR (m.to_id=u.id AND m.from_id=?1)) AND m.deleted_at IS NULL
                 ORDER BY m.created_at DESC LIMIT 1) AS last_at,
                (SELECT COUNT(*) FROM messages m WHERE m.from_id=u.id AND ${unreadSql('m')}) AS unread
         FROM users u
         WHERE u.id IN (SELECT friend_id FROM friends WHERE user_id=?1 AND status='accepted'
                        UNION SELECT owner_id FROM chat_perms WHERE asker_id=?1 AND status='ok'
                        UNION SELECT asker_id FROM chat_perms WHERE owner_id=?1 AND status='ok'
                        UNION SELECT to_id FROM messages WHERE from_id=?1
                        UNION SELECT from_id FROM messages WHERE to_id=?1)
           AND ${notBlockedSql('u.id', '?1')}`
      ).bind(me.id).all();
      /* Pro is said of those whose profile I may see, not of everyone I once wrote to. */
      const sees = new Set(((await env.DB.prepare(`SELECT friend_id AS id FROM friends WHERE user_id = ?1 AND status = 'accepted'
        UNION SELECT followee_id FROM follows WHERE follower_id = ?1 AND status = 'accepted'`).bind(me.id).all()).results || []).map(r => r.id));
      const pro = await proAmong(env, (results || []).map(r => r.id).filter(id => sees.has(id)));
      return json({ threads: (results || []).map(({ id, ...r }) => ({ ...r, pro: pro.has(id), max: pro.max.has(id) })).sort((a, b) => (b.last_at || 0) - (a.last_at || 0)) });
    }
    const other = await env.DB.prepare('SELECT id, handle, name FROM users WHERE handle = ?1').bind(h).first();
    if (!other) return bad('Користувача не знайдено', 404);
    /* A thread is read while new messages are allowed, or when there already is one
       (a yes taken back stops new messages; the old ones stay). Never across a block. */
    const can = await canMessage(env, me.id, other.id);
    if (!can) {
      const had = (await blockBetween(env, me.id, other.id)) ? null : await env.DB.prepare(
        'SELECT 1 FROM messages WHERE (from_id=?1 AND to_id=?2) OR (from_id=?2 AND to_id=?1) LIMIT 1').bind(me.id, other.id).first();
      if (!had) return bad('Листування доступне лише друзям', 403);
    }
    const mine = await env.DB.prepare("SELECT 1 FROM chat_perms WHERE asker_id=?1 AND owner_id=?2 AND status='ok'").bind(other.id, me.id).first();
    await safetyTables(env);
    const { results } = await env.DB.prepare(
      `SELECT messages.id, messages.from_id, messages.body, messages.created_at, messages.edited_at, messages.reply_to,
              r.body AS r_body, r.from_id AS r_from, r.deleted_at AS r_gone
       FROM messages LEFT JOIN messages r ON r.id = messages.reply_to
         AND ((r.from_id=?1 AND r.to_id=?2) OR (r.from_id=?2 AND r.to_id=?1))
       WHERE ((messages.from_id=?1 AND messages.to_id=?2) OR (messages.from_id=?2 AND messages.to_id=?1)) AND messages.deleted_at IS NULL
         AND ${notHiddenSql('message', 'messages.id', 'messages.from_id', '?1')}
       ORDER BY messages.created_at DESC, messages.rowid DESC LIMIT 100`
    ).bind(me.id, other.id).all();
    await env.DB.prepare('UPDATE messages SET read_at=?1 WHERE from_id=?2 AND to_id=?3 AND read_at IS NULL')
      .bind(now(), other.id, me.id).run();
    /* each message's reactions (worker/reactions.js), only where there are some */
    const ids = (results || []).map(m => m.id), rx = await reactionsFor(env, ids, me, other), cards = await sharesFor(env, ids);
    return json({
      with: { handle: other.handle, name: other.name || other.handle,
        ...await (async () => { const p = await canSee(env, me.id, other.id) && await proAmong(env, [other.id]);
          return { pro: !!p && p.has(other.id), max: !!p && p.max.has(other.id) }; })() },
      can_send: can, revoke: !!mine,
      messages: (results || []).reverse().map(m => Object.assign({ id: m.id, mine: m.from_id === me.id, body: m.body, at: m.created_at }, msgExtra(m, me.id),
        rx[m.id] ? { reactions: rx[m.id] } : {}, cards[m.id] ? { share: cards[m.id] } : {})),
    });
  } },

  /* A reaction to a message, changed or taken back (worker/reactions.js). Whoever may
     write in the thread may react in it: friends, or a chat the owner allowed. */
  { method: 'POST', path: 'messages/react', auth: 'user', handler: async ({ env, body, me }) => reactRoute(env, me, body, { areFriends: canMessage }) },

  { method: 'POST', path: 'messages', auth: 'user', handler: async ({ env, url, later, body, me }) => {
    const h = String(body.to || '').trim().toLowerCase();
    const held = await modRefusal(env, me); if (held) return held;
    const text = String(body.body || '').trim().slice(0, 2000);
    if (!text) return bad('Порожнє повідомлення');
    const words = wordsRefused(text); if (words) return fail(words);
    const other = await env.DB.prepare('SELECT id FROM users WHERE handle = ?1').bind(h).first();
    if (!other) return bad('Користувача не знайдено', 404);
    if (!(await canMessage(env, me.id, other.id))) return fail('chat.ask', 403);
    const rep = await replyTarget(env, me.id, other.id, body.reply_to); if (rep.error) return rep.error;
    if (!(await socialWithin(env, me, 'msg'))) return tooManyMine();
    const id = uid(), at = now();
    await env.DB.prepare('INSERT INTO messages (id,from_id,to_id,body,created_at,reply_to) VALUES (?1,?2,?3,?4,?5,?6)')
      .bind(id, me.id, other.id, text, at, rep.id).run();
    later(notify(env, other.id, { kind: 'msg', title: me.name || me.handle, body: text.slice(0, 140), tag: 'dm-' + me.handle, url: '/?open=chat:' + me.handle }, url.origin));
    return json({ ok: true, id, at });
  } },

  /* Changing one's own words, or taking the message back (worker/messages.js). */
  { method: 'POST', path: 'messages/edit', auth: 'user', handler: async ({ env, body, me }) => {
    const held = await modRefusal(env, me); if (held) return held;
    const e = editText(body); if (e.error) return e.error;
    const words = wordsRefused(e.text); if (words) return fail(words);
    if (!(await socialWithin(env, me, 'msg'))) return tooManyMine();
    return msgEdit(env, me, body, e.text, { canMessage });
  } },
  { method: 'POST', path: 'messages/delete', auth: 'user', handler: async ({ env, body, me }) => {
    if (!(await socialWithin(env, me, 'msg'))) return tooManyMine();
    return msgDelete(env, me, body);
  } },

  /* --- joint sessions --- */
  { method: 'GET', path: 'invites', auth: 'user', handler: async ({ env, me }) => {
    await safetyTables(env);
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
         WHERE g.invite_id = ?1 AND (u.id = ?2 OR ${notBlockedSql('u.id', '?2')})`
      ).bind(i.id, me.id).all();
      const mine = (g.results || []).find(x => x.handle === me.handle);
      out.push({
        id: i.id, host: i.host_handle, host_name: i.host_name || i.host_handle,
        is_host: i.host_id === me.id, starts_at: i.starts_at, place: i.place, note: i.note,
        guests: g.results || [], my_status: i.host_id === me.id ? 'host' : (mine ? mine.status : 'pending'),
      });
    }
    return json({ invites: out });
  } },

  { method: 'POST', path: 'invites', auth: 'user', handler: async ({ env, url, later, body, me }) => {
    const at = +body.starts_at;
    if (!at || at < now() - 3600 * 1000) return bad('Вкажи час у майбутньому');
    const handles = list(body.guests, 20).map(h => str(h, 60).toLowerCase()).filter(Boolean);
    if (!handles.length) return bad('Обери, кого кличеш');
    const place = str(body.place, 80), note = str(body.note, 200);
    const words = wordsRefused(place) || wordsRefused(note); if (words) return fail(words);
    const id = uid();
    const stmts = [env.DB.prepare(
      'INSERT INTO invites (id,host_id,starts_at,place,note,created_at) VALUES (?1,?2,?3,?4,?5,?6)'
    ).bind(id, me.id, at, place || null, note || null, now())];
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
    for (const gid of guests) later(notify(env, gid, { kind: 'invite', title: me.name || me.handle, body: L('Кличе на тренування', 'Invites you to train'), at: when, tag: 'inv-' + id, url: '/?open=invites' }, url.origin));
    return json({ id });
  } },

  { method: 'POST', path: 'invites/respond', auth: 'user', handler: async ({ env, body, me }) => {
    const st = body.status === 'going' ? 'going' : 'declined';
    const r = await env.DB.prepare(
      'UPDATE invite_guests SET status=?1, responded_at=?2 WHERE invite_id=?3 AND user_id=?4'
    ).bind(st, now(), str(body.id, 60), me.id).run();
    /* Nothing changed means no such invitation for this person: not "ok". */
    if (!r || !r.meta || !r.meta.changes) return bad('Запрошення не знайдено', 404);
    return json({ status: st });
  } },

  { method: 'POST', path: 'invites/cancel', auth: 'user', handler: async ({ env, body, me }) => {
    const r = await env.DB.prepare('UPDATE invites SET cancelled_at=?1 WHERE id=?2 AND host_id=?3 AND cancelled_at IS NULL')
      .bind(now(), str(body.id, 60), me.id).run();
    if (!r || !r.meta || !r.meta.changes) return bad('Запрошення не знайдено', 404);
    return json({ ok: true });
  } },
  /* OVERHUMAN Pro (worker/billing.js). The webhook is public because Stripe has
     no session: its body is signed, and `raw` leaves it unread so the signature
     is checked over the bytes that arrived. */
  { method: 'POST', path: 'billing/webhook/stripe', auth: 'public', rate: 'stripe', raw: true, handler: async ({ req, env, body }) => stripeWebhook(env, body, req.headers, BILL_DEP) },
  /* what the free plan holds, the same for everyone: the Pro screen of someone not signed in */
  { method: 'GET', path: 'billing/plan', auth: 'public', handler: async ({ env }) => json({ free: await freePlan(env), shown: proShown(env) }) },
  { method: 'GET', path: 'billing/me', auth: 'user', ageOpen: true, handler: async ({ env, url, p, body, me, req }) => billingRoute({ env, url, p, body, me, country: req && req.cf && req.cf.country }, BILL_DEP) },
  { method: 'POST', path: 'billing/checkout', auth: 'user', rate: 'billing', handler: async ({ env, url, p, body, me, req }) => billingRoute({ env, url, p, body, me, country: req && req.cf && req.cf.country }, BILL_DEP) },
  { method: 'POST', path: 'billing/portal', auth: 'user', ageOpen: true, rate: 'billing', handler: async ({ env, url, p, body, me, req }) => billingRoute({ env, url, p, body, me, country: req && req.cf && req.cf.country }, BILL_DEP) },
  { method: 'POST', path: 'billing/cancel', auth: 'user', ageOpen: true, rate: 'billing', handler: async ({ env, url, p, body, me, req }) => billingRoute({ env, url, p, body, me, country: req && req.cf && req.cf.country }, BILL_DEP) },
  { method: 'POST', path: 'billing/withdraw', auth: 'user', ageOpen: true, rate: 'billing', handler: async ({ env, url, p, body, me, req }) => billingRoute({ env, url, p, body, me, country: req && req.cf && req.cf.country }, BILL_DEP) },
  { method: 'POST', path: 'admin/pro/grant', auth: 'owner', rate: 'admin', handler: async ({ env, p, body, me }) => giveRoute({ env, p, body, me }) },
  { method: 'GET', path: 'admin/pro/given', auth: 'owner', rate: 'admin', handler: async ({ env, p, body, me }) => giveRoute({ env, p, body, me }) },
  /* Pro given to a friend or an email (worker/gift.js): only the account's own gifts, never anyone else's */
  { method: 'GET', path: 'gift/inbox', auth: 'user', handler: async ({ env, p, body, me }) => giftRoute({ env, p, body, me }, { areFriends }) },
  { method: 'POST', path: 'gift/create', auth: 'user', rate: 'billing', handler: async ({ env, p, body, me }) => giftRoute({ env, p, body, me }, { areFriends }) },
  { method: 'POST', path: 'gift/open', auth: 'user', rate: 'billing', handler: async ({ env, p, body, me }) => giftRoute({ env, p, body, me }, { areFriends }) },
  { method: 'POST', path: 'gift/claim', auth: 'user', rate: 'billing', handler: async ({ env, p, body, me }) => giftRoute({ env, p, body, me }, { areFriends }) },
  { method: 'GET', path: 'admin/pro/items', auth: 'owner', rate: 'admin', handler: async ({ env, p, body, me }) => proItemsRoute({ env, p, body, me }) },
  { method: 'POST', path: 'admin/pro/switch', auth: 'owner', rate: 'admin', handler: async ({ env, p, body, me }) => proItemsRoute({ env, p, body, me }) },
  { method: 'POST', path: 'admin/pro/revoke', auth: 'owner', rate: 'admin', handler: async ({ env, p, body, me }) => giveRoute({ env, p, body, me }) },
  /* The owner's admin panel (worker/admin.js, docs/team/specs/admin-panel.md). Read only; every
     answer is logged in admin_access before it is sent. Anyone else gets the unknown-path 404. */
  { method: 'GET', path: 'admin/overview', auth: 'owner', rate: 'admin', handler: async ({ env, url, p, body, me, m }) => adminRoute({ env, url, p, body, me, m }, ADMIN_DEP) },
  { method: 'GET', path: 'admin/growth', auth: 'owner', rate: 'admin', handler: async ({ env, url, p, body, me, m }) => adminRoute({ env, url, p, body, me, m }, ADMIN_DEP) },
  { method: 'GET', path: 'admin/people', auth: 'owner', rate: 'admin', handler: async ({ env, url, p, body, me, m }) => adminRoute({ env, url, p, body, me, m }, ADMIN_DEP) },
  { method: 'GET', path: /^admin\/people\/([A-Za-z0-9_-]{1,64})$/, auth: 'owner', rate: 'admin', handler: async ({ env, url, p, body, me, m }) => adminRoute({ env, url, p, body, me, m }, ADMIN_DEP) },
  { method: 'POST', path: /^admin\/people\/([A-Za-z0-9_-]{1,64})\/health$/, auth: 'owner', rate: 'admin', handler: async ({ env, url, p, body, me, m }) => adminRoute({ env, url, p, body, me, m }, ADMIN_DEP) },
  { method: 'POST', path: /^admin\/people\/([A-Za-z0-9_-]{1,64})\/health\/session\/([A-Za-z0-9_:.-]{1,80})$/, auth: 'owner', rate: 'admin', handler: async ({ env, url, p, body, me, m }) => adminRoute({ env, url, p, body, me, m }, ADMIN_DEP) },
  { method: 'POST', path: /^admin\/people\/([A-Za-z0-9_-]{1,64})\/export$/, auth: 'owner', rate: 'admin', handler: async ({ env, url, p, body, me, m }) => adminRoute({ env, url, p, body, me, m }, ADMIN_DEP) },
  { method: 'GET', path: 'admin/locations', auth: 'owner', rate: 'admin', handler: async ({ env, url, p, body, me, m }) => adminRoute({ env, url, p, body, me, m }, ADMIN_DEP) },
  { method: 'GET', path: 'admin/sync', auth: 'owner', rate: 'admin', handler: async ({ env, url, p, body, me, m }) => adminRoute({ env, url, p, body, me, m }, ADMIN_DEP) },
  { method: 'GET', path: 'admin/ai', auth: 'owner', rate: 'admin', handler: async ({ env, url, p, body, me, m }) => adminRoute({ env, url, p, body, me, m }, ADMIN_DEP) },
  { method: 'GET', path: 'admin/garmin', auth: 'owner', rate: 'admin', handler: async ({ env, url, p, body, me, m }) => adminRoute({ env, url, p, body, me, m }, ADMIN_DEP) },
  { method: 'GET', path: 'admin/push', auth: 'owner', rate: 'admin', handler: async ({ env, url, p, body, me, m }) => adminRoute({ env, url, p, body, me, m }, ADMIN_DEP) },
  { method: 'GET', path: 'admin/access', auth: 'owner', rate: 'admin', handler: async ({ env, url, p, body, me, m }) => adminRoute({ env, url, p, body, me, m }, ADMIN_DEP) },
]);

/* 18 and over (worker/age.js). The app of today reads the code; one from before it shows the words. */
const AGE_OLD = 'OVERHUMAN is for people 18 and over and asks your date of birth. Close the app and open it again. · OVERHUMAN — для дорослих від 18 років і питає дату народження. Закрий застосунок і відкрий його знову.';
function ageNo(code) { return json({ error: { code, message: AGE_OLD } }, 403); }
/* The router's refusals, in the words the app already shows. */
function refuse(kind, x) {
  if (kind === 'age') return ageNo(x.code);
  if (kind === 'auth') return bad('Потрібен вхід', 401);
  if (kind === 'large') return bad('Запит завеликий', 413);
  if (kind === 'rate') return x.bucket === 'auth' ? bad('Забагато спроб входу з цієї мережі. Спробуй за 15 хвилин', 429) : tooMany();
  if (kind === 'method') return json({ error: 'Метод не підтримано' }, 405, { allow: x.allow.join(', ') });
  return bad('Невідомий запит', 404);
}
const ADMIN_DEP = { readState: async (e, id) => { await stateTables(e); return readState(e, id); }, aiLimits, plan: planOfPerson };
const ROUTER_HOOKS = { currentUser, ageGate: (env, me) => ageGate(env, me.id, stateProfile), ownerGate: adminGate, rateAllowed, readBody, readRaw, refuse };
const api = (req, env, url, ctx) => dispatch(ROUTES, req, env, url, ctx, ROUTER_HOOKS);

/* The pause while the database moves to another Cloudflare account (SETUP.md, section 6). MOVE_PAUSE is a SECRET, so that
   a deploy does not take it off: "1" and no request and no cron run touches D1 or sends a reminder; every path that is
   the Worker's own answers an empty 503, which the app shows as its "server" message, keeping what it has on the phone. */
const moving = env => env.MOVE_PAUSE === '1';
const OWN_PATH = /^\/(api|login|mcp|oauth|\.well-known)(\/|$)/;

const SUPP_CRON = '*/5 * * * *';
export default {
  /* wrangler.toml [triggers]: every 5 minutes the supplement times and nothing else, every 15 all the rest. */
  async scheduled(event, env, ctx) {
    if (moving(env)) return;
    const origin = env.APP_ORIGIN || 'https://overhuman.app';
    await schemaReady(env);   // the tables of this version first (worker/schema.js)
    if (event && event.cron === SUPP_CRON) { ctx.waitUntil(runSupps(env, origin)); return; }
    /* The sweep rides along here: spent sign-in rows are useless within a
       minute and neither table should grow for ever. A failure must not
       stop the reminders, which are the reason this runs at all. */
    ctx.waitUntil(Promise.all([
      runReminders(env, origin),
      runPlans(env, origin).catch(e => console.log('plans', e && e.message)),
      runInviteSoon(env, origin).catch(e => console.log('invsoon', e && e.message)),
      runWeekly(env, origin, { notify, L }).catch(e => console.log('weekly', e && e.message)),
      oauthSweep(env).catch(() => {}),
      /* where someone was, for the people they picked: gone on time even if nobody calls (worker/live.js) */
      liveSweep(env, now()).catch(e => console.log('live', e && e.message)),
      appleSweep(env).catch(e => console.log('apple', e && e.message)),
      linksSweep(env).catch(e => console.log('links', e && e.message)),
      garminCron(env, origin).catch(e => console.log('garmin', e && e.message)),
      mcpSweep(env).catch(e => console.log('mcp', e && e.message)),
      /* AI reservations nobody settled or released (worker/ai-fault.js) */
      aiSweep(env).catch(e => console.log('aisweep', e && e.message)),
      /* photos held while Claude could not be asked (worker/moderation.js) */
      photoRecheck(env, BODY_AI_DEP).catch(e => console.log('photorecheck', e && e.message)),
      /* food correction tokens older than 90 days (worker/food-fix.js) */
      foodFixSweep(env).catch(e => console.log('foodfix', e && e.message)),
      /* the periods privacy.html states, for every table that has one (worker/retention.js) */
      retentionSweep(env, now(), { cacheDays: aiLimits(env).imgDays }).catch(e => console.log('retention', e && e.message)),
      /* the owner panel's daily totals, for its trend (worker/admin.js) */
      adminDaily(env, now()).catch(e => console.log('admindaily', e && e.message)),
      /* Pro: refunds and erasures Stripe has not finished, lost notifications, letters (worker/billing.js) */
      billingCron(env, BILL_DEP).catch(e => console.log('billing', e && e.message)),
      env.DB.prepare('DELETE FROM rate_hits WHERE until < ?1').bind(now()).run().catch(() => {})
    ]));
  },
  /* Every answer — page, asset, API, redirect — leaves with the security
     headers (worker/headers.js). Before the first one an isolate serves, the
     database is brought up to schema.sql (worker/schema.js): one row read
     after that. */
  async fetch(req, env, ctx) {
    const ask = appPreflight(req, new URL(req.url)); if (ask) return secure(ask);   // the phone apps (worker/native.js)
    if (moving(env)) return secure(OWN_PATH.test(new URL(req.url).pathname)
      ? appReadable(req, new Response(null, { status: 503, headers: { 'retry-after': '300', 'cache-control': 'no-store' } })) : await env.ASSETS.fetch(req));
    await schemaReady(env); return secure(appReadable(req, await serveRequest(req, env, ctx)));
  },
};

async function serveRequest(req, env, ctx) {
    const url = new URL(req.url);

    if (url.pathname === '/login' && req.method === 'GET') {
      const t = url.searchParams.get('t') || '';
      if (!t) return loginPage(null, null, 'Посилання неповне.');
      const row = await env.DB.prepare(
        'SELECT * FROM login_codes WHERE token_hash = ?1 AND used_at IS NULL AND expires_at > ?2'
      ).bind(await sha256(t), now()).first();
      if (!row) return loginPage(null, null, 'Посилання вже використане або застаріле.');
      // Shown, never acted on: a scanner's GET leaves the login unused.
      return loginPage(true, t);
    }

    if (url.pathname === '/api/auth/browser-login' && req.method === 'POST') {
      /* Anything that is not a posted form is a page that cannot sign anyone
         in — said as 400 on the page, never thrown as a 500. */
      /* Only the page /login drew may post here: a form sent from another
         site is refused before the token is read, and the token stays good
         for the person who opens their own letter. */
      if (crossSite(req, url)) return loginPage(null, null, 'Відкрий посилання з листа ще раз.', 403);
      const form = await readForm(req);
      if (!form) return loginPage(null, null, 'Посилання неповне.', 400);
      const t = str(form.get('t'), 100);
      await authTables(env);
      if (!(await ipAllowed(env, req))) return loginPage(null, null, 'Забагато спроб входу з цієї мережі. Спробуй за 15 хвилин', 429);
      const th = await sha256(t);
      const row = await env.DB.prepare(
        'SELECT * FROM login_codes WHERE token_hash = ?1 AND used_at IS NULL AND expires_at > ?2'
      ).bind(th, now()).first();
      if (!row) return loginPage(null, null, 'Посилання вже використане або застаріле.', 401);
      /* The token is the proof (24 random bytes, only in the letter). Used
         once: a second POST of the same page touches no row. */
      const used = await env.DB.prepare('UPDATE login_codes SET used_at = ?1 WHERE id = ?2 AND used_at IS NULL').bind(now(), row.id).run();
      if (!used || !used.meta || !used.meta.changes) return loginPage(null, null, 'Посилання вже використане або застаріле.', 401);
      const u = await env.DB.prepare('SELECT * FROM users WHERE email = ?1').bind(row.email).first();
      /* A new address: the app asks the date of birth first (auth/new), with the key to it in this browser's cookie. */
      if (!u) return new Response(null, { status: 303, headers: { location: '/?signin_new=email', 'set-cookie': newCookie(await newKeep(env, 'email', { sub: row.email, email: row.email })) } });
      /* Back to the app with a one-time code, the same hand-over as Google:
         the app trades it for a session over a POST (auth/exchange). No token
         in the URL and no cookie — the app authenticates with the bearer
         token it is given, and a cookie nothing reads is only a liability. */
      return new Response(null, { status: 303, headers: { location: '/?signin=' + await issueExchange(env, u.id) } });
    }

    /* The Claude connector (worker/mcp.js): the MCP endpoint, the discovery
       documents and the OAuth endpoints Claude calls. Outside /api because
       their addresses are fixed by the MCP and OAuth specifications. */
    const cp = url.pathname;
    if (cp === '/mcp') return mcpHandle(req, env, { readState: async (e, id) => { await stateTables(e); return readState(e, id); }, ready: authTables,
      adult: async (e, id) => (await accountAge(e, id, stateProfile)).cls === 'adult' });
    if (cp === '/.well-known/oauth-protected-resource' || cp === '/.well-known/oauth-protected-resource/mcp') return mcpProtectedResource(env);
    if (cp === '/.well-known/oauth-authorization-server') return mcpAuthServer(env);
    if (cp === '/oauth/register' || cp === '/oauth/authorize' || cp === '/oauth/token' || cp === '/oauth/revoke') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'GET, POST, OPTIONS' } });
      const want = cp === '/oauth/authorize' ? 'GET' : 'POST';
      if (req.method !== want) return new Response(null, { status: 405, headers: { allow: want } });
      if (!(await rateAllowed(env, req, 'claude'))) return tooMany();
      if (cp === '/oauth/register') return mcpRegister(env, (await readBody(req)) || {});
      if (cp === '/oauth/authorize') return mcpAuthorize(env, url);
      if (cp === '/oauth/token') return mcpToken(env, await readForm(req));
      return mcpRevoke(env, await readForm(req));
    }

    if (url.pathname.startsWith('/api/')) {
      try { return await api(req, env, url, ctx); }
      catch (e) { console.log('api error', e && e.stack || e); return bad('Внутрішня помилка', 500); }
    }

    return env.ASSETS.fetch(req);
}
