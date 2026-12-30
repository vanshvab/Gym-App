/* OVERHUMAN Pro — who has it, and the payments behind it.

   ONE question, one function: entitlement(env, userId, now) →
     { pro, until, source, status, renews, plan, features, seat }
   The AI gate (worker/index.js aiReserve), GET billing/me, and later the coach
   accounts and cycling all read it. Nothing else decides who has Pro.
     source  'paid' | 'grant' | 'friend' | 'tester' | 'early' | 'trial' | null — the best
             one in force wins: the latest `until`, null meaning for good; a
             subscription still charging is named before any free time
     status  'open' (not launched) | 'tester' | 'early' | 'trial' | 'active' | 'canceling' |
             'grace' | 'on_hold' | 'paused' | 'incomplete' | 'expired' |
             'refunded' | 'none'
   What Pro opens is proFeatures below, the one map.

   SHOWN. PRO_LAUNCH empty or unreadable (Ivan, 24 Dec: «Pro ховаємо й
   відкладаємо, нічого не видаляємо»): nothing of Pro is seen in the app, only
   the owner's list in Admin. The page is told so by `shown` in billing/me and
   billing/plan and decides nothing itself, by no clock of its own.

   LAUNCH. PRO_LAUNCH (wrangler.toml, an ISO date) empty, unreadable or still
   ahead: not launched, everybody has everything and nothing is sold.
   Launched: accounts made before it have Pro for 3 calendar months from it
   ('early'), accounts made since have 14 days from their creation ('trial').
   The first 30 accounts ever made, the owner's not counted, are the testers:
   12 calendar months, from the launch or from their creation if they came
   later ('tester'; Ivan, 23 Dec). seat = {n, of} is the account's own place
   among them, or null. The owner has Pro for good ('grant').
   All are computed; no row is written for them. PRO_YEARLY = "1" offers the
   yearly plan too; without it only the monthly one exists.

   ENFORCED (the free plan's limits hold) only when launched AND either the shop
   is open for real (both secrets, the monthly price and a live key) or
   PRO_SPLIT = "1": the split between free and Pro stands before the payments do
   (Ivan, 23 Dec: «воно вже є, і оплат просто немає. Уже розподілення повинно
   бути»). Nothing can be bought or charged then: canBuy and shop are false.
   Importing, photo moderation and speech are never gated (PLAN_FREE). PRO_LATER names
   items not finished yet: free for everybody and in no list.

   STRIPE (Managed Payments: Stripe's Link is the seller; hosted Checkout and
   hosted portal, no Stripe script in our page), over plain fetch, API version
   pinned. docs.stripe.com read 22 Dec 2026: payments/managed-payments,
   api/checkout/sessions/create, api/subscriptions, api/refunds/create,
   api/invoice-payment/list, webhooks/signature.
   What a notification says is never believed for the subscription's state:
   it only says WHICH subscription to read again from Stripe. So the order they
   arrive in does not matter, and the older of two reads never replaces the
   newer (read_at).

   A Stripe test key is a rehearsal: only the owner (worker/admin.js roleOf) can
   buy with it and only the owner's sandbox rows count. For everyone else the
   shop is closed, so a test card never gives a customer Pro.

   Routes (session, rate `billing`):
     GET  billing/me
     POST billing/checkout {plan:'month'|'year', now:true, lang?} → {url}
     POST billing/portal {lang?} → {url}
     POST billing/cancel    at the end of the paid period; a letter confirms it
     POST billing/withdraw {lang?}             → what would be withdrawn; changes nothing
     POST billing/withdraw {confirm: id, lang?} → does it: ends now, everything
                            paid goes back, a receipt with the date and time
   POST billing/webhook/stripe   public, signed (raw body, router `raw`)
   A plan given by the owner (admin/pro/grant, revoke, given): worker/give.js

   Letters (worker/billing-mail.js) go out once each: billing_msgs holds the key.

   Refusals are codes and never name a cause inside Stripe or our set-up:
   billing.off (not available), billing.retry (try again), billing.plan,
   billing.now, billing.age, billing.already, billing.none, billing.late. */

import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { hmacHex, sameHex, uid, sha256Hex } from './lib/crypto.js';
import { str } from './input.js';
import { adminLog, roleOf, ownerIds } from './admin.js';
import { isReviewId, notReviewSql } from './review.js';
import { billingLetter, billLang, moneyText, checkoutLine } from './billing-mail.js';

const DAY = 864e5;
export const BILL = {
  /* øre, VAT included: the one place they are written; what is charged is the Stripe price. month/year are Pro (129 kr,
     decided 28 Dec «129 звучить раціонально»; 990 a year). max: Pro and running, cycling and swimming without limits;
     famPro / famMax: up to 5 people, half = 6 months, never by the month (Ivan, 28 Dec, of the order page picture:
     «звучить логічно, ціна побудована розумно»; Max 199 kr a month, 28 Dec «Давай так»; its year and family, and the
     table of every country, «звучить розумно»). The family's were reopened at 12:20 («Максимум повинно вийти людям в
     половину»: half of five single plans of the same length, rounded up to a store price) and agreed at 12:31; the family
     is not sold yet (famShop false). Only Norway's are here: the shop sells in NOK. The other countries'
     rows (project files, group-pro-2026-12-28/prices-by-country.json) come in with the shop in their currencies. */
  prices: { month: 12900, year: 99000, currency: 'NOK', max: { month: 19900, year: 149000 },
    famPro: { half: 199000, year: 249000 }, famMax: { half: 299000, year: 379000 } },
  terms: '2026-12-28',            // the date on public/terms.html: kept with each order (test/worker-billing.test.js holds the two equal)
  earlyMonths: 3,                 // accounts that existed at launch
  trialDays: 14,                  // accounts made since, no card
  testerSeats: 30,                // the first accounts ever made, the owner's not counted
  testerMonths: 12,               // what each of them has
  graceDays: 14,                  // a failed renewal keeps Pro this long
  slackDays: 3,                   // a renewal Stripe has not told us about yet
  withdrawDays: 14,               // the day of the order not counted (withdrawEnd)
  runMonths: 6, runAhead: 14,     // "still running" letter: every 6 months, sent 14 days before each is up
  renewAhead: 15,                 // days before a yearly renewal
  firstAhead: 7,                  // days before a first payment, when a subscription starts with a free period
  keepYears: 5,                   // subscription rows after the financial year they ended in (retention.js)
  eventDays: 90,                  // handled notifications (retention.js)
  sessionMin: 60,                 // a checkout page lives an hour
  sigTolerance: 300,              // seconds a signature stays good (Stripe's own libraries' value)
  bodyMax: 512 * 1024,            // a notification, in characters
  sweep: 20,                      // subscriptions handled in one cron run, per job
};

/* Every country's prices (Ivan, 28 Dec 12:12 UTC, of the table of 16 countries: «звучить розумно»; the families at
   12:31, half of five single plans of the same length). Hundredths, VAT included, written from the project file
   group-pro-2026-12-28/prices-by-country.json:
     [currency, Pro month, Pro year, Max month, Max year, family Pro 6 months, family Pro year, family Max 6 months, family Max year]
   Norway's row is BILL.prices, the shop's own. A country of the euro not in the table pays the euro row, any other the
   dollar row, and an unknown one (XX, T1, none) Norway's. Shown in the person's money; ordered only where the shop
   sells in that money (Stripe holds NOK prices only: shopHere). */
export const PRICE_ROWS = {
  NO: ['NOK', 12900, 99000, 19900, 149000, 199000, 249000, 299000, 379000],
  SE: ['SEK', 12900, 99000, 19900, 149000, 199000, 249000, 299000, 379000],
  DK: ['DKK', 9500, 69000, 14900, 109000, 149000, 179000, 229000, 279000],
  CH: ['CHF', 1190, 8990, 1790, 13490, 17990, 22490, 26990, 33990],
  US: ['USD', 1199, 8999, 1799, 13999, 17999, 22499, 26999, 34999],
  GB: ['GBP', 1099, 8499, 1699, 12999, 16499, 21499, 25499, 32499],
  DE: ['EUR', 1249, 9499, 1899, 14499, 18999, 23999, 28499, 36499],
  FR: ['EUR', 1249, 9499, 1899, 14499, 18999, 23999, 28499, 36499],
  FI: ['EUR', 1249, 9499, 1899, 14499, 18999, 23999, 28499, 36499],
  IT: ['EUR', 1249, 9499, 1899, 14499, 18999, 23999, 28499, 36499],
  ES: ['EUR', 1249, 9499, 1899, 14499, 18999, 23999, 28499, 36499],
  PT: ['EUR', 1249, 9499, 1899, 14499, 18999, 23999, 28499, 36499],
  PL: ['PLN', 5799, 44999, 8899, 67999, 86999, 112999, 133999, 169999],
  BR: ['BRL', 2290, 17490, 3490, 26990, 34490, 43990, 52490, 67490],
  IN: ['INR', 14900, 113900, 22900, 175900, 223900, 284900, 343900, 439900],
  UA: ['UAH', 21900, 169000, 33900, 259000, 329000, 429000, 509000, 649000],
};
const EURO = /^(AT|BE|CY|EE|GR|HR|IE|LT|LU|LV|MT|NL|SI|SK)$/;
export function pricesFor(country) {
  const c = String(country || '').toUpperCase();
  const r = PRICE_ROWS[c] || (EURO.test(c) ? PRICE_ROWS.DE : /^[A-Z]{2}$/.test(c) && c !== 'XX' && c !== 'T1' ? PRICE_ROWS.US : PRICE_ROWS.NO);
  return { currency: r[0], month: r[1], year: r[2], max: { month: r[3], year: r[4] },
    famPro: { half: r[5], year: r[6] }, famMax: { half: r[7], year: r[8] } };
}
/* the shop sells in this country's money: until then the price is shown, not ordered */
const shopHere = p => p.currency === BILL.prices.currency;
const API = 'https://api.stripe.com/v1/';
const API_VERSION = '2026-12-16.endive';

/* What Pro opens. The coach and cycling work read this map; a change of what a
   plan contains is a change here and nowhere else.
   coach       a coach account needs Pro; the athlete never pays (Ivan, 22 Dec: «тренери повинні бути всі на ПРО»)
   programmes  how many programs of one's own the free plan adds up to (5), null = no limit. Over it nothing is
               locked or removed: only one more asks for Pro (domain/plan-list.js planRoom)
   statsMonths how far back the free plan's statistics look (3), null = all. The view only: recaps, export and
               import always hold everything (domain/stats.js)
   periods     two periods side by side (Ivan, 25 Dec: «Давай все робити крім чату»); a closed view, the records stay
   integrations how many other services the free plan holds connected at once (2), null = no limit (Ivan, 22 Dec:
               «обмежувати кількість інтеграцій не для про тарифу»). Garmin and the phone's health store never count
               and are never refused («Garmin, Apple Health, окей, без обмежень взагалі»), nor do files, sensors or the
               sign-in. What is connected stays connected and working: only one more asks for Pro (integrationsFull)
   mesocycles  how many programs may be in a mesocycle at once (1), null = no limit (Ivan, 25 Dec: «1 мезоцикл давати…
               пивязати до однієї програми»). One that runs always finishes; a program without a mesocycle takes no
               place (domain/own-room.js)
   api         a person's own key to their own records (worker/own-api.js; Ivan, 25 Dec: «унікальний апі ключ теж
               відкривається з про»). Asked when a key is made and again on every request; the export stays free
   workouts    interval workouts of one's own that are kept (5); the calendar takes any number
   exercises   exercises of one's own (5); imported ones are not counted
   gyms        places with their own equipment (2)
   recipes     recipes of one's own (5); every ready recipe is open to all
   The last five are the person's own synced data: the door is in the app (ui/screen-pro.js proDoor), and neither
   the sync nor an import ever asks, so nothing a person has can be refused or lost. */
/* Every item of Pro that exists in the app, in the order the owner's list shows them (Ivan, 22 Dec: «Я буду бачити весь
   список, що входить в Pro, і якщо щось що не входить, я виключу звідти»). ai: the kinds of AI call it is; free: what
   the free plan holds of it. The owner's switch (admin/pro/switch, table pro_switch) says whether an item needs Pro;
   no row: it does. What is planned and not built (coaching) is not an item. */
const PRO_ITEMS = [
  { k: 'explain', ai: ['explain'] }, { k: 'weekly', ai: ['weekly'] }, { k: 'swap', ai: ['swap'] }, { k: 'draft', ai: ['draft'] },
  { k: 'label', ai: ['label', 'supplabel'] }, { k: 'meal', ai: ['meal'] }, { k: 'voice', ai: ['voice'] }, { k: 'bodyfat', ai: ['bodyfat_photo'] },
  { k: 'mesocycles', free: 1 }, { k: 'programmes', free: 5 }, { k: 'workouts', free: 5, max: 1 }, { k: 'exercises', free: 5 }, { k: 'gyms', free: 2 },
  { k: 'recipes', free: 5 }, { k: 'statsMonths', free: 3 }, { k: 'periods' }, { k: 'year', max: 1 }, { k: 'strength' }, { k: 'start', max: 1 }, { k: 'startWeeks', free: 4, max: 1 },
  { k: 'integrations', free: 2 }, { k: 'api' },
];
/* off: the items the owner has made free for everybody. open: each item a plan either has or has not, by its name (the AI
   ones, and comparing two periods); ai: all the AI ones.
   max: the item is Max's, not Pro's (Ivan, 28 Dec: Pro is the gym and food, Max adds running, cycling and swimming;
   below Max they stay usable with a limit «щоб люди хотіли переходити»). tier 'max' has every item, 'pro' all but these.
   start       a plan to a start of more than startWeeks weeks, or a second one while one runs (ui/screen-start.js splRoom)
   startWeeks  how many weeks a plan to a start may have below Max (4); one already made runs to its end */
export function proFeatures(pro, off = [], tier) {
  const lv = !pro ? null : tier === 'pro' ? 'pro' : 'max';
  const has = i => off.includes(i.k) || (i.max ? lv === 'max' : !!lv), ai = PRO_ITEMS.filter(i => i.ai);
  return Object.assign({ tier: lv, maxOnly: PRO_ITEMS.filter(i => i.max).map(i => i.k), ai: ai.every(has), api: has({ k: 'api' }), coach: !!pro, coachSeats: pro ? 1 : 0, cycling: true,
    open: Object.fromEntries(PRO_ITEMS.filter(i => !i.free).map(i => [i.k, has(i)])) },
    Object.fromEntries(PRO_ITEMS.filter(i => i.free).map(i => [i.k, has(i) ? null : i.free])));
}
const proLater = env => String(env.PRO_LATER || '').split(',').map(s => s.trim()).filter(Boolean);
const proItems = env => PRO_ITEMS.filter(i => !proLater(env).includes(i.k));
const proOff = async env => { await billingTables(env); return ((await env.DB.prepare('SELECT k FROM pro_switch WHERE pro = 0').all()).results || []).map(r => r.k).concat(proLater(env)); };
/* Kinds of AI call no plan ever closes: reading an imported file (Ivan, 21 Dec:
   «не повинно лімітуватися Pro чи звичайною версією») and photo moderation. Speech turned into words (worker/voice.js)
   is Pro's and Max's, with its own number a day (Ivan, 29 Dec: «розпізнання по фото чи розпізнання по голосу… входить
   в Pro та Max»). */
const PLAN_FREE = ['import', 'photo_mod'];

/* ---------- configuration ---------- */
/* PRO_LAUNCH as a moment, or null. A date alone is midnight UTC. */
export function launchAt(env) {
  const s = String(env.PRO_LAUNCH || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?Z)?$/.test(s)) return null;
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}
/* Whether the app shows anything of Pro: only with a date. */
export const proShown = env => launchAt(env) != null;
const launched = (env, t) => { const at = launchAt(env); return at != null && at <= t; };
const liveKey = env => /^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY || '');
const shopSet = env => !!(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET && env.STRIPE_PRICE_MONTH);
const yearly = env => String(env.PRO_YEARLY || '') === '1' && !!env.STRIPE_PRICE_YEAR;
const maxSet = env => !!env.STRIPE_PRICE_MAX_MONTH;
const rehearsal = (env, userId) => !!env.STRIPE_SECRET_KEY && !liveKey(env) && roleOf(env, { id: userId }) === 'owner';
/* Is the shop open for this account at this moment? */
const shopOpen = (env, userId, t) => shopSet(env) && (liveKey(env) ? launched(env, t) : rehearsal(env, userId));
const shopLive = env => shopSet(env) && liveKey(env);
export const enforced = (env, t) => launched(env, t || Date.now()) && (shopLive(env) || String(env.PRO_SPLIT || '') === '1');

/* ---------- days ---------- */
/* The same day `n` months later, the last day of a shorter month (30 Nov → 28 Feb). */
export function addMonths(t, n) {
  const d = new Date(t), day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.getTime();
}
const OSLO = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Oslo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
const oslo = t => { const o = {}; OSLO.formatToParts(new Date(t)).forEach(p => { o[p.type] = +p.value; }); return o; };
/* Midnight at the start of a calendar day (given as its UTC midnight) in Oslo. */
const osloMidnight = d => [2, 1].map(h => d - h * 36e5).find(t => oslo(t).hour === 0) || d - 36e5;
/* Norwegian public holidays: the fixed ones and those counted from Easter Sunday
   (Gauss's rule in the anonymous Gregorian form). `d` is a day's UTC midnight. */
function holiday(d) {
  const x = new Date(d), y = x.getUTCFullYear();
  if (['1-1', '5-1', '5-17', '12-25', '12-26'].includes((x.getUTCMonth() + 1) + '-' + x.getUTCDate())) return true;
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - (b >> 2) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  const easter = Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1);
  return [-3, -2, 0, 1, 39, 49, 50].includes(Math.round((d - easter) / DAY));
}
/* The first moment a withdrawal is too late. The day of the order is not
   counted; the 14th day after it is the last; a last day on a Saturday, a Sunday
   or a public holiday moves to the next working day. Days are Oslo's. */
export function withdrawEnd(start) {
  const o = oslo(start);
  let d = Date.UTC(o.year, o.month - 1, o.day) + BILL.withdrawDays * DAY;
  while ([0, 6].includes(new Date(d).getUTCDay()) || holiday(d)) d += DAY;
  return osloMidnight(d + DAY);
}

/* ---------- tables (schema.sql has the same, with what each column is) ---------- */
export async function billingTables(env) {
  return once(env, 'billing', async e => { await e.DB.batch([
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS billing_subs (
      id TEXT PRIMARY KEY, user_id TEXT, source TEXT NOT NULL, ext_id TEXT NOT NULL, status TEXT NOT NULL, plan TEXT,
      renews INTEGER NOT NULL DEFAULT 0, started_at INTEGER NOT NULL, period_end INTEGER, grace_end INTEGER, ended_at INTEGER,
      price_minor INTEGER, currency TEXT, test INTEGER NOT NULL DEFAULT 0, lang TEXT, terms TEXT, asked_at INTEGER, note TEXT,
      withdraw_at INTEGER, refunded_at INTEGER, kill INTEGER NOT NULL DEFAULT 0, read_at INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL, tier TEXT, UNIQUE (source, ext_id))`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_billing_subs_user ON billing_subs(user_id)'),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_billing_subs_due ON billing_subs(source, period_end)'),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS billing_events (
      ext_id TEXT PRIMARY KEY, type TEXT NOT NULL, sub_ext TEXT, at INTEGER NOT NULL)`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_billing_events_at ON billing_events(at)'),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS billing_msgs (
      sub_id TEXT NOT NULL, kind TEXT NOT NULL, k TEXT NOT NULL, lang TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (sub_id, kind, k))`),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS billing_ids (
      user_id TEXT PRIMARY KEY, customer TEXT UNIQUE, session_id TEXT, session_at INTEGER)`),
    e.DB.prepare('CREATE TABLE IF NOT EXISTS billing_closed (session_id TEXT PRIMARY KEY, at INTEGER NOT NULL, tried_at INTEGER NOT NULL DEFAULT 0)'),
    e.DB.prepare('CREATE TABLE IF NOT EXISTS pro_switch (k TEXT PRIMARY KEY, pro INTEGER NOT NULL, at INTEGER NOT NULL)'),
    e.DB.prepare('CREATE TABLE IF NOT EXISTS pro_switch_log (id TEXT PRIMARY KEY, k TEXT NOT NULL, pro INTEGER NOT NULL, at INTEGER NOT NULL)'),
  ]);
  /* 'pro' | 'max', from the price that was bought (syncSub); a database from before Max gets the column here */
  await e.DB.prepare('ALTER TABLE billing_subs ADD COLUMN tier TEXT').run().catch(() => {}); });
}

/* ---------- one row, at one moment ---------- */
/* Stripe's subscription → our word for it. The moment-dependent half (has the
   grace run out, has the period ended) is rowNow's. */
export function billStatus(sub, refunded) {
  switch (sub.status) {
    case 'trialing': return sub.cancel_at_period_end || sub.cancel_at ? 'canceling' : 'trial';
    case 'active': return sub.cancel_at_period_end || sub.cancel_at ? 'canceling' : 'active';
    case 'past_due': return 'grace';
    case 'unpaid': return 'on_hold';
    case 'paused': return 'paused';
    case 'incomplete': return 'incomplete';
    case 'canceled': return refunded ? 'refunded' : 'expired';
    default: return 'expired';                              // incomplete_expired, and anything Stripe adds later
  }
}
function rowNow(r, t) {
  if (r.source !== 'stripe') {
    const on = !r.ended_at && (r.period_end == null || t < r.period_end);
    return { pro: on, status: on ? 'active' : 'expired', until: r.ended_at || r.period_end, end: r.period_end, renews: false };
  }
  const no = (status, until) => ({ pro: false, status, until: until == null ? null : until, renews: false });
  if (r.withdraw_at) return no('refunded', r.withdraw_at);
  if (r.kill) return no('expired', r.ended_at);
  if (r.status === 'grace')
    return t < r.grace_end ? { pro: true, status: 'grace', until: r.grace_end, end: r.grace_end, renews: !!r.renews } : no('on_hold', r.grace_end);
  if (r.status === 'trial' || r.status === 'active' || r.status === 'canceling') {
    const end = r.period_end + (r.renews ? BILL.slackDays * DAY : 0);
    return t < end ? { pro: true, status: r.status, until: r.period_end, end, renews: !!r.renews } : no('expired', r.period_end);
  }
  return no(r.status, r.ended_at || r.period_end);
}
/* A Stripe subscription that is still there: paying it twice must not be possible. */
const LIVE = ['trial', 'active', 'canceling', 'grace', 'on_hold', 'paused'];
const alive = r => r.source === 'stripe' && !r.ended_at && !r.withdraw_at && !r.kill && LIVE.includes(r.status);
const SOURCE = { stripe: 'paid', grant: 'grant', friend: 'friend' };

/* The account's rows that count: a sandbox row only in the owner's rehearsal. */
async function rowsOf(env, userId) {
  await billingTables(env);
  const { results } = await env.DB.prepare('SELECT * FROM billing_subs WHERE user_id = ?1 ORDER BY started_at DESC, updated_at DESC').bind(userId).all();
  const test = rehearsal(env, userId);
  return (results || []).filter(r => !r.test || test);
}

/* The account's place among the testers, {n, of}, or null: by the time it was made, then by id, without the owner's
   accounts. Counted, never stored: a deletion only moves the later ones forward, so nobody who has a place loses it,
   and a place left free passes to the next account. The count stops one past the last place. */
async function seatOf(env, u) {
  const own = ownerIds(env), of = BILL.testerSeats;
  if (own.includes(u.id) || isReviewId(u.id)) return null;
  const { n } = await env.DB.prepare(`SELECT COUNT(*) AS n FROM (SELECT 1 FROM users WHERE (created_at < ?1 OR (created_at = ?1 AND id <= ?2)) AND id NOT IN (SELECT value FROM json_each(?3)) AND ${notReviewSql('id')} LIMIT ?4)`)
    .bind(u.created_at, u.id, JSON.stringify(own), of + 1).first();
  return n <= of ? { n, of } : null;
}

/* Everything that gives this account Pro or once did: its rows, then the free time that comes with the account. */
function standings(env, u, rows, seat, t) {
  /* Which plan each gives: what was bought (a subscription bought before Max, tier NULL, keeps all it had: Max); a gift
     from a friend is Pro; the owner's grants and every free time from the
     app are Max, so nobody who had a plan to a start before Max loses it (Ivan, 28 Dec: «Нічого не зникає»). */
  const all = rows.map(r => Object.assign({ source: SOURCE[r.source] || null, plan: r.source === 'stripe' ? r.plan : null,
    tier: r.source === 'stripe' ? (r.tier === 'pro' ? 'pro' : 'max') : r.source === 'friend' || (r.source === 'grant' && r.plan === 'pro') ? 'pro' : 'max' }, rowNow(r, t)));
  if (!u) return all;
  const at = launchAt(env), early = u.created_at < at, name = early ? 'early' : 'trial';
  const free = (name, end) => all.push({ source: name, plan: null, tier: 'max', pro: t < end, status: t < end ? name : 'expired', until: end, end, renews: false });
  free(name, early ? addMonths(at, BILL.earlyMonths) : u.created_at + BILL.trialDays * DAY);
  if (seat) free('tester', addMonths(Math.max(at, u.created_at), BILL.testerMonths));
  if (roleOf(env, u) === 'owner') all.push({ source: 'grant', plan: null, tier: 'max', pro: true, status: 'active', until: null, end: null, renews: false });
  return all;
}
/* Which of these people have Pro now, for the frame and the label beside a name: a Set of ids. Three questions to the
   database however long the list is. Only a yes or no leaves the server, and only about someone whose profile the
   asker may already see: the caller hands in no other id. Nobody before the launch. */
export async function proAmong(env, ids, now) {
  const t = now || Date.now(), list = [...new Set((ids || []).filter(Boolean))];
  if (!list.length || !launched(env, t)) return Object.assign(new Set(), { max: new Set() });
  await billingTables(env);
  const own = JSON.stringify(ownerIds(env)), j = JSON.stringify(list);
  const [us, rs, last] = await env.DB.batch([
    env.DB.prepare('SELECT id, created_at FROM users WHERE id IN (SELECT value FROM json_each(?1))').bind(j),
    env.DB.prepare('SELECT * FROM billing_subs WHERE user_id IN (SELECT value FROM json_each(?1))').bind(j),
    /* the last tester's place: whoever is not after it has one (seatOf) */
    env.DB.prepare('SELECT created_at, id FROM users WHERE id NOT IN (SELECT value FROM json_each(?1)) ORDER BY created_at, id LIMIT 1 OFFSET ?2').bind(own, BILL.testerSeats - 1),
  ]);
  const end = (last.results || [])[0], owners = ownerIds(env);
  const seat = u => !owners.includes(u.id) && (!end || u.created_at < end.created_at || (u.created_at === end.created_at && u.id <= end.id));
  /* .max: those of them on Max, so the label beside the name says Max (Ivan, 29 Dec: «я надав людям Max, а у них ще
     досі світиться Pro») */
  const pro = new Set(), max = new Set();
  for (const u of us.results || []) {
    const all = standings(env, u, (rs.results || []).filter(r => r.user_id === u.id && (!r.test || rehearsal(env, u.id))), seat(u), t);
    if (all.some(x => x.pro)) pro.add(u.id);
    if (all.some(x => x.pro && x.tier === 'max')) max.add(u.id);
  }
  pro.max = max;
  return pro;
}

export async function entitlement(env, userId, now) {
  const t = now || Date.now();
  const u = await env.DB.prepare('SELECT id, created_at FROM users WHERE id = ?1').bind(userId).first(), seat = u ? await seatOf(env, u) : null;
  if (!launched(env, t)) return { pro: true, tier: 'max', until: null, source: null, status: 'open', renews: false, plan: null, features: proFeatures(true), seat };
  const rows = u ? await rowsOf(env, userId) : [], all = standings(env, u, rows, !!seat, t);
  const span = x => x.end == null ? Infinity : x.end;
  /* A subscription that goes on charging, or can still be withdrawn from, is the one named even when free time lasts
     longer: the page shows the way to cancel only for what it names. Over, the longest of the rest is there. */
  const back = withdrawable(rows, t), mine = all.find((x, i) => x.pro && x.source === 'paid' && (x.status !== 'canceling' || rows[i] === back));
  const best = mine || all.filter(x => x.pro).reduce((a, x) => !a || span(x) > span(a) ? x : a, null);
  /* Nothing in force: what the paid subscription says (it may need a new card),
     else simply that the free time is over. */
  const show = best || all.find(x => x.source === 'paid') || all[all.length - 1] || { status: 'none', until: null };
  /* Max held anywhere in force is Max, whichever standing the page names */
  const tier = best ? (all.some(x => x.pro && x.tier === 'max') ? 'max' : 'pro') : null;
  return { pro: !!best, tier, until: show.until == null ? null : show.until, source: best ? best.source : null,
    status: show.status, renews: !!show.renews, plan: show.plan || null, features: proFeatures(!!best, await proOff(env), tier), seat };
}

/* The AI gate: true when this call needs Pro and the account has none. One
   function for every place money is spent (worker/index.js). The owner always
   has Pro and AI (Ivan, 24 Dec: «Я завжди Pro»), whatever the switches, dates
   and payments say: asked first, of the server's own OWNER_USER_ID, so no
   later rule about plans can take it away. Consent, age and the ceilings on
   money are not about plans and hold for the owner too. */
export async function planRefuses(env, me, kind) {
  if (roleOf(env, me) === 'owner') return false;
  if (PLAN_FREE.includes(kind) || !enforced(env)) return false;
  if (!me || !me.id) return false;
  const f = (await entitlement(env, me.id)).features, item = PRO_ITEMS.find(i => (i.ai || []).includes(kind));
  return !(item ? f.open[item.k] : f.ai);                   // a kind nobody has listed yet needs Pro
}

/* Whether an item the plan either has or has not (proFeatures open) is closed for this account now. For a door on the
   server that is no AI call: the person's own API key. The owner and everybody while no limits hold have it. */
export async function proRefuses(env, userId, k) {
  if (roleOf(env, { id: userId }) === 'owner' || !enforced(env)) return false;
  return !(await entitlement(env, userId)).features.open[k];
}

/* One more service, with `held` connected already: true when the free plan has no room for it. */
export async function integrationsFull(env, userId, held) {
  if (!enforced(env) || roleOf(env, { id: userId }) === 'owner') return false;
  const n = (await entitlement(env, userId)).features.integrations;
  return n != null && held >= n;
}
/* Which AI month this account has (worker/ai-guard.js monthCap): Max's own for Max and the owner, the usual one for
   everybody else, however the plan came (Ivan, 29 Dec: «$1,5 в місяць на людину. На Pro і 2,5 на Max»). */
export async function aiMax(env, userId) {
  if (!userId) return false;
  return roleOf(env, { id: userId }) === 'owner' || (await entitlement(env, userId)).features.tier === 'max';
}
/* What the free plan holds, for the Pro screen: the same map, for anyone, signed in or not. */
export const freePlan = async env => proFeatures(false, await proOff(env));

/* ---------- Stripe over fetch ---------- */
/* Stripe's form encoding: {a:{b:1}, c:[{d:2}]} → a[b]=1&c[0][d]=2 */
function form(o, pre, out) {
  out = out || new URLSearchParams();
  for (const [k, v] of Object.entries(o)) {
    if (v == null) continue;
    const key = pre ? pre + '[' + k + ']' : k;
    if (typeof v === 'object') form(v, key, out); else out.append(key, String(v));
  }
  return out;
}
/* { ok, status, data, code, param }. Unreachable or hanging is status 0. Only
   the status and Stripe's fixed error code reach the log, never its message. */
async function stripe(env, method, path, params, idem) {
  const q = params ? form(params).toString() : '', what = method + ' ' + path.split('/')[0];
  const headers = { authorization: 'Bearer ' + env.STRIPE_SECRET_KEY, 'stripe-version': API_VERSION };
  if (method === 'POST') headers['content-type'] = 'application/x-www-form-urlencoded';
  if (idem) headers['idempotency-key'] = idem;
  let res = null, data = null;
  try {
    res = await fetch(API + path + (method === 'POST' || !q ? '' : '?' + q), { method, headers, signal: AbortSignal.timeout(10000), body: method === 'POST' ? q : undefined });
    data = await res.json();
  } catch (e) { console.log('stripe unreachable', what, e && e.name); return { ok: false, status: 0, data: null, code: '', param: '' }; }
  const er = (data && data.error) || {};
  if (!res.ok) console.log('stripe refused', what, res.status, er.code || er.type || '', er.param || '');
  return { ok: res.ok, status: res.status, data: data || {}, code: er.code || '', param: er.param || '' };
}
const idOf = v => typeof v === 'string' ? v : (v && typeof v === 'object' && typeof v.id === 'string' ? v.id : '');
const okId = (v, pre) => new RegExp('^' + pre + '_[A-Za-z0-9_]{1,120}$').test(v || '');
const httpsUrl = v => typeof v === 'string' && /^https:\/\//.test(v) ? v : null;

/* ---------- letters ---------- */
/* Once per (subscription, kind, k): whoever writes the row sends it, and a
   letter that did not leave takes the row back, so the next pass tries again. */
async function say(env, row, kind, k, dep, over) {
  if (!row.user_id || row.user_id === 'erased') return false;
  const u = await env.DB.prepare('SELECT email FROM users WHERE id = ?1').bind(row.user_id).first();
  if (!u || !u.email) return false;
  const lang = billLang((over && over.lang) || row.lang);
  const mine = await env.DB.prepare('INSERT OR IGNORE INTO billing_msgs (sub_id, kind, k, lang, at) VALUES (?1, ?2, ?3, ?4, ?5)').bind(row.id, kind, k, lang, Date.now()).run();
  if (!mine.meta || !mine.meta.changes) return true;
  const sent = await dep.mail(env, u.email, billingLetter(kind, lang, {
    plan: row.plan, price: moneyText(row.price_minor, row.currency), trial: row.status === 'trial', started: row.started_at, asked: row.asked_at,
    next: row.period_end, until: row.period_end, withdrawUntil: withdrawEnd(row.started_at) - 1, at: row.withdraw_at, terms: row.terms || BILL.terms,
    phone: str(env.SELLER_PHONE, 40), address: str(env.SELLER_ADDRESS, 200),
  })).catch(() => false);
  if (!sent) await env.DB.prepare('DELETE FROM billing_msgs WHERE sub_id = ?1 AND kind = ?2 AND k = ?3').bind(row.id, kind, k).run();
  return !!sent;
}
/* The letters a row's state calls for the moment it is read. */
async function sayState(env, row, dep) {
  if (!alive(row)) return;
  if (row.status === 'active' || row.status === 'trial') await say(env, row, 'start', '1', dep);
  if (row.status === 'canceling') await say(env, row, 'cancel', String(row.period_end), dep);
}
/* The ones the calendar calls for (the cron): 'first' before a first payment,
   'renew' before a yearly renewal, 'run' twice a year while it is running. */
async function sayDue(env, row, t, dep) {
  if (!alive(row) || !row.renews) return;
  const left = row.period_end - t;
  if (row.status === 'trial' && left > 0 && left <= BILL.firstAhead * DAY) await say(env, row, 'first', String(row.period_end), dep);
  if (row.status === 'active' && row.plan === 'year' && left > 0 && left <= BILL.renewAhead * DAY) await say(env, row, 'renew', String(row.period_end), dep);
  let n = 0;
  while (addMonths(row.started_at, (n + 1) * BILL.runMonths) - BILL.runAhead * DAY <= t) n++;
  if (n) await say(env, row, 'run', String(n), dep);
}

/* ---------- the row a subscription becomes ---------- */
/* `readAt` is when the read was STARTED: an answer that was asked for earlier
   never overwrites one asked for later. Returns the row as it now stands. */
async function storeSub(env, sub, readAt, dep, refundedInvoice, closed) {
  await billingTables(env);
  const t = Date.now(), ext = sub.id, meta = sub.metadata || {}, customer = idOf(sub.customer);
  const prev = await env.DB.prepare("SELECT user_id, refunded_at, withdraw_at FROM billing_subs WHERE source = 'stripe' AND ext_id = ?1").bind(ext).first();
  /* Whose it is: the account this row or this customer already belongs to, else
     the one our own checkout wrote into the subscription. Two that disagree, or
     an account that does not exist, is nobody's: kept, no Pro, the owner told. */
  let user = prev && prev.user_id;
  if (!user) {
    const said = typeof meta.oh_user === 'string' ? meta.oh_user : '';
    const own = await env.DB.prepare('SELECT user_id FROM billing_ids WHERE customer = ?1').bind(customer).first();
    if (own) user = said && said !== own.user_id ? null : own.user_id;
    else user = said && await env.DB.prepare('SELECT 1 AS y FROM users WHERE id = ?1').bind(said).first() ? said : null;
  }
  /* Bought on a page whose account was erased meanwhile (billing_closed): no one's, and to be ended and paid back. */
  const was = user, gone = user === 'erased' ? null : closed || (user ? null : await closedOf(env, ext));
  if (gone) user = 'erased';
  const item = (sub.items && sub.items.data && sub.items.data[0]) || {}, price = item.price || {};
  const ms = s => typeof s === 'number' ? s * 1000 : null;
  const back = refundedInvoice && refundedInvoice === idOf(sub.latest_invoice) ? t : null;
  const status = billStatus(sub, back || (prev && (prev.refunded_at || prev.withdraw_at)));
  const ended = ms(sub.ended_at) || (status === 'expired' || status === 'refunded' ? ms(sub.canceled_at) || t : null);
  const every = price.recurring && price.recurring.interval;
  const year = [env.STRIPE_PRICE_YEAR, env.STRIPE_PRICE_MAX_YEAR], month = [env.STRIPE_PRICE_MONTH, env.STRIPE_PRICE_MAX_MONTH];
  const plan = price.id && year.includes(price.id) ? 'year' : price.id && month.includes(price.id) ? 'month' : every === 'year' || every === 'month' ? every : null;
  const tier = price.id && (price.id === env.STRIPE_PRICE_MAX_MONTH || price.id === env.STRIPE_PRICE_MAX_YEAR) ? 'max' : 'pro';
  await env.DB.prepare(`INSERT INTO billing_subs (id, user_id, source, ext_id, status, plan, renews, started_at, period_end, grace_end, ended_at,
      price_minor, currency, test, lang, terms, asked_at, refunded_at, read_at, updated_at, tier)
    VALUES (?1, ?2, 'stripe', ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20)
    ON CONFLICT (source, ext_id) DO UPDATE SET user_id = COALESCE(billing_subs.user_id, excluded.user_id), status = excluded.status,
      plan = excluded.plan, tier = CASE WHEN billing_subs.tier IS NULL THEN NULL ELSE excluded.tier END, renews = excluded.renews, period_end = excluded.period_end, grace_end = excluded.grace_end,
      ended_at = excluded.ended_at, price_minor = excluded.price_minor, currency = excluded.currency, test = excluded.test,
      refunded_at = COALESCE(billing_subs.refunded_at, excluded.refunded_at), read_at = excluded.read_at, updated_at = excluded.updated_at
    WHERE excluded.read_at >= billing_subs.read_at`)
    .bind(uid(), user || null, ext, status, plan, !ended && !sub.cancel_at_period_end && !sub.cancel_at ? 1 : 0,
      ms(sub.start_date) || ms(sub.created) || t,
      ms(sub.cancel_at) || (sub.status === 'trialing' ? ms(sub.trial_end) : ms(item.current_period_end)),
      status === 'grace' ? (ms(item.current_period_start) || t) + BILL.graceDays * DAY : null, ended,
      typeof price.unit_amount === 'number' ? price.unit_amount : null, price.currency || null, sub.livemode ? 0 : 1,
      billLang(meta.lang), str(meta.terms, 20) || null, Date.parse(meta.asked_at) || null, back, readAt, t, tier).run();
  if (gone) await env.DB.batch([
    env.DB.prepare("UPDATE billing_subs SET user_id = 'erased', kill = 1, withdraw_at = COALESCE(withdraw_at, ?2) WHERE source = 'stripe' AND ext_id = ?1").bind(ext, t),
    env.DB.prepare('DELETE FROM billing_ids WHERE user_id = ?1').bind(was || ''),
    env.DB.prepare('DELETE FROM billing_closed WHERE session_id = ?1').bind(gone)]);
  const row = await env.DB.prepare("SELECT * FROM billing_subs WHERE source = 'stripe' AND ext_id = ?1").bind(ext).first();
  if (!row.user_id) {
    if (!prev) await dep.ownerAlert(env, 'billing:unclaimed', 'a subscription without an account',
      `Stripe subscription ${ext} does not match any account. Nobody got Pro for it: look it up in the Stripe Dashboard.`);
    return row;
  }
  if (row.user_id !== 'erased' && okId(customer, 'cus') && alive(row)) {
    await env.DB.prepare('INSERT INTO billing_ids (user_id, customer) VALUES (?1, ?2) ON CONFLICT(user_id) DO UPDATE SET customer = ?2')
      .bind(row.user_id, customer).run().catch(e => console.log('billing customer', e && e.message));
  }
  await sayState(env, row, dep);
  return row;
}
/* Read again from Stripe. null when Stripe has no such subscription; throws
   when Stripe could not be read, so the caller answers "later". */
async function syncSub(env, ext, dep, refundedInvoice, closed) {
  const at = Date.now(), r = await stripe(env, 'GET', 'subscriptions/' + ext);
  if (r.status === 404) return null;
  if (!r.ok || r.data.id !== ext) throw new Error('billing: subscription not read');
  return storeSub(env, r.data, at, dep, refundedInvoice, closed);
}

/* ---------- ending one now, with or without the money back ---------- */
/* Everything paid on a subscription goes back in full, each payment once
   (Stripe refuses a second refund, and the key makes a repeat the same one). */
async function refundAll(env, ext) {
  const inv = await stripe(env, 'GET', 'invoices', { subscription: ext, status: 'paid', limit: 100 });
  if (!inv.ok) return false;
  for (const i of inv.data.data || []) {
    if (!(i.amount_paid > 0)) continue;
    const ps = await stripe(env, 'GET', 'invoice_payments', { invoice: i.id, status: 'paid', limit: 100 });
    const paid = (ps.ok && ps.data.data) || [];
    if (!paid.length) return false;
    for (const p of paid) {
      const pay = p.payment || {}, pi = idOf(pay.payment_intent), ch = idOf(pay.charge);
      if (!pi && !ch) return false;
      const r = await stripe(env, 'POST', 'refunds', Object.assign(pi ? { payment_intent: pi } : { charge: ch }, { reason: 'requested_by_customer' }), 'oh-refund-' + (pi || ch));
      if (!r.ok && r.code !== 'charge_already_refunded') return false;
    }
  }
  return true;
}
/* Finishes what withdraw_at or kill asked for; safe to run again. True when
   nothing is left to do. The cron runs it until it is. */
async function finishRow(env, row, dep) {
  if (!env.STRIPE_SECRET_KEY) return false;
  if (!row.ended_at) {
    const at = Date.now(), r = await stripe(env, 'DELETE', 'subscriptions/' + row.ext_id);
    if (r.ok) row = await storeSub(env, r.data, at, dep);
    else if (r.status === 404) {
      /* Already ended, or no longer there: Stripe's own record says which. */
      const now = await syncSub(env, row.ext_id, dep);
      if (now && !now.ended_at) return false;
      if (now) row = now;
      else await env.DB.prepare("UPDATE billing_subs SET ended_at = ?2, status = 'expired' WHERE id = ?1").bind(row.id, at).run();
    } else return false;
  }
  if (!row.withdraw_at || row.refunded_at) return true;
  if (!(await refundAll(env, row.ext_id))) return false;
  await env.DB.prepare("UPDATE billing_subs SET refunded_at = ?2, status = 'refunded', updated_at = ?2 WHERE id = ?1").bind(row.id, Date.now()).run();
  return true;
}

/* ---------- the person's routes ---------- */
async function idsOf(env, userId) {
  await billingTables(env);
  return (await env.DB.prepare('SELECT customer, session_id, session_at FROM billing_ids WHERE user_id = ?1').bind(userId).first()) || {};
}
const withdrawable = (rows, t) => rows.find(r => r.source === 'stripe' && !r.withdraw_at && !r.refunded_at && !r.kill &&
  r.status !== 'incomplete' && t < withdrawEnd(r.started_at));

export async function billingMe(env, me, dep, country) {
  const t = Date.now(), e = await entitlement(env, me.id, t), rows = await rowsOf(env, me.id), ids = await idsOf(env, me.id), P = pricesFor(country);
  let canBuy = shopOpen(env, me.id, t) && shopHere(P) && !rows.some(alive);
  if (canBuy) canBuy = (await dep.ageOf(env, me.id)).cls === 'adult';
  const w = env.STRIPE_SECRET_KEY ? withdrawable(rows, t) : null;
  return Object.assign({ shown: proShown(env), launched: launched(env, t), canBuy, shop: shopOpen(env, me.id, t), enforced: enforced(env, t), rehearsal: rehearsal(env, me.id) }, e,
    { free: await freePlan(env), prices: { month: P.month, year: yearly(env) ? P.year : null, currency: P.currency,
        /* Max and the family are shown with their prices; ordering them waits for their own Stripe prices (maxShop) */
        max: { month: P.max.month, year: yearly(env) ? P.max.year : null },
        famPro: P.famPro, famMax: P.famMax }, maxShop: maxSet(env) && shopHere(P), famShop: false,
      manage: ids.customer && env.STRIPE_SECRET_KEY && rows.some(r => r.source === 'stripe') ? 'stripe' : null,
      /* the first moment billing/withdraw is no longer taken, or null: when to draw it */
      withdrawUntil: w ? withdrawEnd(w.started_at) : null });
}

const LOCALE = { en: 'en', no: 'nb' };                       // Checkout has no Ukrainian: 'auto' follows the browser
async function checkout(env, me, url, body, dep, country) {
  const t = Date.now();
  if (!shopOpen(env, me.id, t) || !shopHere(pricesFor(country))) return fail('billing.off', 503);
  if (body.plan !== 'month' && !(body.plan === 'year' && yearly(env))) return fail('billing.plan');
  /* tier 'max' only with its own prices; a family is not sold yet (no places to share) */
  const max = body.tier === 'max';
  if ((body.tier != null && body.tier !== 'pro' && !max) || (max && !maxSet(env)) || (max && body.plan === 'year' && !env.STRIPE_PRICE_MAX_YEAR) || body.who === 'family') return fail('billing.plan');
  if (body.now !== true) return fail('billing.now');
  if ((await dep.ageOf(env, me.id)).cls !== 'adult') return fail('billing.age', 403);
  if ((await rowsOf(env, me.id)).some(alive)) return fail('billing.already', 409);
  const ids = await idsOf(env, me.id);
  /* The page opened before is closed first, so two open pages can never both be
     paid. One that was paid already is read in now, not sold again. */
  if (ids.session_id && t - ids.session_at < DAY) {
    const x = await stripe(env, 'POST', 'checkout/sessions/' + ids.session_id + '/expire');
    if (!x.ok) {
      const s = await stripe(env, 'GET', 'checkout/sessions/' + ids.session_id);
      if (!s.ok && s.status !== 404) return fail('billing.retry', 503);
      if (s.ok && s.data.status === 'open') return fail('billing.retry', 503);
      const paid = s.ok && s.data.status === 'complete' ? idOf(s.data.subscription) : '';
      if (okId(paid, 'sub')) {
        try { await syncSub(env, paid, dep); } catch (e) { return fail('billing.retry', 503); }
        if ((await rowsOf(env, me.id)).some(alive)) return fail('billing.already', 409);
      }
    }
  }
  /* Two taps at once are one page: within a minute the same order has the same
     key, and Stripe gives the same session back. */
  const lang = billLang(body.lang), slot = Math.floor(t / 60000);
  const meta = { oh_user: me.id, lang, terms: BILL.terms, asked_at: new Date(slot * 60000).toISOString() };
  const ask = async customer => stripe(env, 'POST', 'checkout/sessions', {
    mode: 'subscription', managed_payments: { enabled: true },
    line_items: [{ price: max ? (body.plan === 'year' ? env.STRIPE_PRICE_MAX_YEAR : env.STRIPE_PRICE_MAX_MONTH) : body.plan === 'year' ? env.STRIPE_PRICE_YEAR : env.STRIPE_PRICE_MONTH, quantity: 1 }],
    client_reference_id: me.id, metadata: meta, subscription_data: { metadata: meta },
    customer: customer || undefined, customer_email: customer ? undefined : me.email || undefined,
    consent_collection: { terms_of_service: 'required' },
    custom_text: { terms_of_service_acceptance: { message: checkoutLine(lang, { plan: body.plan, price: moneyText((max ? BILL.prices.max : BILL.prices)[body.plan], BILL.prices.currency) }) } },
    success_url: url.origin + '/?pro=done', cancel_url: url.origin + '/?pro=back',
    locale: LOCALE[lang] || 'auto', expires_at: (slot + BILL.sessionMin) * 60,
  }, 'oh-co-' + await sha256Hex([me.id, max ? 'max-' + body.plan : body.plan, lang, customer || '', ids.session_id || '', slot].join('|')));
  let r = await ask(ids.customer);
  /* The customer belongs to another Stripe mode or was deleted there. */
  if (!r.ok && ids.customer && r.code === 'resource_missing' && r.param === 'customer') {
    await env.DB.prepare('UPDATE billing_ids SET customer = NULL WHERE user_id = ?1').bind(me.id).run();
    r = await ask(null);
  }
  const to = r.ok && httpsUrl(r.data.url);
  if (!to || !okId(r.data.id, 'cs')) return fail('billing.retry', 503);
  await env.DB.prepare(`INSERT INTO billing_ids (user_id, session_id, session_at) VALUES (?1, ?2, ?3)
    ON CONFLICT(user_id) DO UPDATE SET session_id = ?2, session_at = ?3`).bind(me.id, r.data.id, t).run();
  /* The account was erased while Stripe made the page: the page is closed too. */
  if (!(await env.DB.prepare('SELECT 1 AS y FROM users WHERE id = ?1').bind(me.id).first())) {
    await env.DB.batch([env.DB.prepare('INSERT OR IGNORE INTO billing_closed (session_id, at) VALUES (?1, ?2)').bind(r.data.id, t),
      env.DB.prepare('DELETE FROM billing_ids WHERE user_id = ?1').bind(me.id)]);
    await closeSession(env, r.data.id, dep).catch(() => false);
    return fail('billing.retry', 503);
  }
  return json({ url: to });
}

/* Two steps. Without `confirm`: which agreement it is, and nothing changes.
   With confirm = that agreement's id: the withdrawal is made. It counts from
   this moment: written down first, so a Stripe that does not answer delays the
   money, never the withdrawal (the cron finishes it). */
async function withdraw(env, me, body, dep, country) {
  const rows = await rowsOf(env, me.id), t = Date.now();
  const done = rows.find(r => r.withdraw_at && r.id === body.confirm);
  const row = done || withdrawable(rows, t);
  if (!row) return fail(rows.some(r => r.source === 'stripe' && !r.withdraw_at) ? 'billing.late' : 'billing.none', 409);
  if (body.confirm == null)
    return json({ confirm: row.id, name: me.name || me.handle || '', contract: 'OVERHUMAN Pro', plan: row.plan, ordered: row.started_at,
      to: me.email || '', amount: row.status === 'trial' ? 0 : row.price_minor, currency: row.currency ? row.currency.toUpperCase() : null, until: withdrawEnd(row.started_at) });
  if (body.confirm !== row.id) return fail('billing.none', 409);
  await env.DB.prepare('UPDATE billing_subs SET withdraw_at = ?2, updated_at = ?2 WHERE id = ?1 AND withdraw_at IS NULL').bind(row.id, t).run();
  const now = await env.DB.prepare('SELECT * FROM billing_subs WHERE id = ?1').bind(row.id).first();
  await say(env, now, 'withdraw', '1', dep, { lang: body.lang });
  const back = await finishRow(env, now, dep).catch(() => false);
  return json(Object.assign({ ok: true, at: now.withdraw_at, refund: back ? 'done' : 'pending' }, await billingMe(env, me, dep, country)));
}

/* The signed-in routes. dep: { ageOf(env, id), mail(env, to, letter) → sent?,
   ownerAlert(env, key, subject, text) }. */
export async function billingRoute({ env, url, p, body, me, country }, dep) {
  if (p === 'billing/me') return json(await billingMe(env, me, dep, country));
  if (p === 'billing/checkout') return checkout(env, me, url, body, dep, country);
  if (!env.STRIPE_SECRET_KEY) return fail('billing.off', 503);
  if (p === 'billing/withdraw') return withdraw(env, me, body, dep, country);
  if (p === 'billing/portal') {
    const ids = await idsOf(env, me.id);
    if (!ids.customer) return fail('billing.none', 409);
    const r = await stripe(env, 'POST', 'billing_portal/sessions', { customer: ids.customer, return_url: url.origin + '/?pro=back', locale: LOCALE[billLang(body.lang)] || 'auto' });
    const to = r.ok && httpsUrl(r.data.url);
    return to ? json({ url: to }) : fail('billing.retry', 503);
  }
  /* billing/cancel */
  const row = (await rowsOf(env, me.id)).find(alive);
  if (!row) return fail('billing.none', 409);
  if (row.renews) {
    const at = Date.now(), r = await stripe(env, 'POST', 'subscriptions/' + row.ext_id, { cancel_at_period_end: true });
    if (!r.ok) return fail('billing.retry', 503);
    await storeSub(env, r.data, at, dep);
  }
  return json(Object.assign({ ok: true }, await billingMe(env, me, dep, country)));
}

/* ---------- the webhook ---------- */
/* Stripe-Signature: t=<seconds>,v1=<hex>[,v1=<hex>…]; what is signed is
   "<t>.<body>" with the endpoint's secret. Every v1 is compared (there are two
   while a secret is being rolled), in constant time; other schemes are ignored. */
export async function stripeSigned(secret, header, raw, t) {
  if (!secret) return false;
  let at = null; const sigs = [];
  String(header || '').slice(0, 4000).split(',').forEach(part => {
    const i = part.indexOf('='), k = part.slice(0, i).trim(), v = part.slice(i + 1).trim();
    if (k === 't' && /^\d{1,12}$/.test(v)) at = +v;
    if (k === 'v1' && /^[0-9a-f]{64}$/.test(v)) sigs.push(v);
  });
  if (at == null || !sigs.length || Math.abs(Math.floor(t / 1000) - at) > BILL.sigTolerance) return false;
  const want = await hmacHex(secret, at + '.' + raw);
  let ok = false;
  sigs.slice(0, 10).forEach(s => { if (sameHex(s, want)) ok = true; });
  return ok;
}
const invoiceSub = o => idOf(o && o.parent && o.parent.subscription_details && o.parent.subscription_details.subscription);
/* Which subscription a payment belongs to: payment → invoice → subscription. */
async function subOfPayment(env, pi) {
  if (!okId(pi, 'pi')) return null;
  const a = await stripe(env, 'GET', 'invoice_payments', { payment: { type: 'payment_intent', payment_intent: pi }, limit: 1 });
  if (!a.ok) throw new Error('billing: payment not read');
  const inv = idOf(a.data.data && a.data.data[0] && a.data.data[0].invoice);
  if (!okId(inv, 'in')) return null;
  const b = await stripe(env, 'GET', 'invoices/' + inv);
  if (!b.ok) throw new Error('billing: invoice not read');
  return { ext: invoiceSub(b.data), invoice: inv };
}

/* raw: the body as it came (router `raw`); null never gets here, over the router's own size it is refused there. */
export async function stripeWebhook(env, raw, headers, dep) {
  if (!env.STRIPE_WEBHOOK_SECRET || !env.STRIPE_SECRET_KEY) return fail('billing.off', 503);
  if (raw.length > BILL.bodyMax) return fail('billing.size', 413);
  if (!(await stripeSigned(env.STRIPE_WEBHOOK_SECRET, headers.get('stripe-signature'), raw, Date.now()))) return fail('billing.sig');
  let ev = null; try { ev = JSON.parse(raw); } catch (e) {}
  const o = ev && ev.data && ev.data.object;
  if (!o || typeof o !== 'object' || !okId(ev.id, 'evt') || typeof ev.type !== 'string') return fail('billing.sig');
  /* A sandbox notification for a live key (or the reverse) is not ours to act on. */
  if (!!ev.livemode !== liveKey(env)) return json({ received: true });
  await billingTables(env);
  if (await env.DB.prepare('SELECT 1 AS y FROM billing_events WHERE ext_id = ?1').bind(ev.id).first()) return json({ received: true });
  let ext = '';
  try {
    let refunded = null;
    if (ev.type.startsWith('customer.subscription.')) ext = idOf(o);
    else if (ev.type.startsWith('checkout.session.')) ext = idOf(o.subscription);
    else if (ev.type.startsWith('invoice.')) ext = invoiceSub(o);
    else if (ev.type === 'charge.refunded' || ev.type === 'charge.dispute.created') {
      const x = await subOfPayment(env, idOf(o.payment_intent));
      if (x) { ext = x.ext; if (ev.type === 'charge.refunded' && o.refunded === true) refunded = x.invoice; }
    }
    if (okId(ext, 'sub')) {
      const row = await syncSub(env, ext, dep, refunded);
      /* an erased account's, still to be ended: now, or by the cron */
      if (row && row.user_id === 'erased' && row.kill && (!row.ended_at || (row.withdraw_at && !row.refunded_at))) await finishRow(env, row, dep).catch(() => false);
    } else ext = '';
  } catch (e) {
    /* No row for the event: Stripe sends it again for up to three days. */
    console.log('billing webhook', ev.type, e && e.message);
    return fail('billing.retry', 503);
  }
  await env.DB.prepare('INSERT OR IGNORE INTO billing_events (ext_id, type, sub_ext, at) VALUES (?1, ?2, ?3, ?4)')
    .bind(ev.id, ev.type.slice(0, 80), ext || null, Date.now()).run();
  return json({ received: true });
}

/* ---------- the cron (worker/index.js scheduled) ---------- */
/* What is owed first: withdrawals and erased accounts Stripe has not finished,
   and receipts that did not leave. Then the live rows whose period has passed
   or that nobody has read for a day — a lost notification is caught here — and
   the letters the calendar calls for. */
export async function billingCron(env, dep, now) {
  if (!env.STRIPE_SECRET_KEY) return;
  await billingTables(env);
  const t = now || Date.now();
  const owed = await env.DB.prepare(`SELECT s.* FROM billing_subs s WHERE s.source = 'stripe' AND ((s.kill = 1 AND s.ended_at IS NULL)
    OR (s.withdraw_at IS NOT NULL AND (s.refunded_at IS NULL OR s.ended_at IS NULL)))
    ORDER BY s.updated_at LIMIT ?1`).bind(BILL.sweep).all();
  for (const r of owed.results || []) {
    if (await finishRow(env, r, dep).catch(() => false)) continue;
    await env.DB.prepare('UPDATE billing_subs SET updated_at = ?2 WHERE id = ?1').bind(r.id, t).run();
    if (r.withdraw_at && t - r.withdraw_at > DAY) await dep.ownerAlert(env, 'billing:refund', 'a refund is waiting',
      `Stripe subscription ${r.ext_id}: a withdrawal older than a day is not refunded yet. Refund it in the Stripe Dashboard.`);
  }
  const pages = await env.DB.prepare('SELECT session_id, at FROM billing_closed ORDER BY tried_at LIMIT ?1').bind(BILL.sweep).all();
  for (const r of pages.results || []) {
    if (await closeSession(env, r.session_id, dep).catch(() => false)) continue;
    await env.DB.prepare('UPDATE billing_closed SET tried_at = ?2 WHERE session_id = ?1').bind(r.session_id, t).run();
    if (t - r.at > DAY) await dep.ownerAlert(env, 'billing:page', 'an order page is waiting',
      `Stripe checkout page ${r.session_id}: not settled for more than a day. Look it up in the Stripe Dashboard.`);
  }
  const unsaid = await env.DB.prepare(`SELECT s.* FROM billing_subs s WHERE s.withdraw_at > ?1 AND s.user_id != 'erased'
    AND NOT EXISTS (SELECT 1 FROM billing_msgs m WHERE m.sub_id = s.id AND m.kind = 'withdraw') LIMIT ?2`).bind(t - 14 * DAY, BILL.sweep).all();
  for (const r of unsaid.results || []) await say(env, r, 'withdraw', '1', dep);
  const old = await env.DB.prepare(`SELECT ext_id FROM billing_subs WHERE source = 'stripe' AND ended_at IS NULL AND kill = 0 AND withdraw_at IS NULL
    AND (period_end < ?1 OR read_at < ?2) ORDER BY read_at LIMIT ?3`).bind(t, t - DAY, BILL.sweep).all();
  for (const r of old.results || []) {
    /* read at least once a day, so this is also where the calendar is checked */
    try {
      const row = await syncSub(env, r.ext_id, dep);
      if (row) await sayDue(env, row, t, dep);
      else await env.DB.prepare("UPDATE billing_subs SET ended_at = ?2, status = 'expired', updated_at = ?2 WHERE source = 'stripe' AND ext_id = ?1").bind(r.ext_id, t).run();
    } catch (e) { /* Stripe not read: the row is first in line next time */ }
  }
}

/* ---------- deleting an account (worker/account.js) ---------- */
/* The erasure's own transaction marks every subscription to end (kill) and keeps the number of the last order page in
   billing_closed. Read before it: what to finish. Called after it: finish it at Stripe now. What Stripe does not
   answer is left on those two rows, and the cron repeats it until it is done. */
export async function billingOwed(env, me) {
  await billingTables(env);
  const { results } = await env.DB.prepare("SELECT id FROM billing_subs WHERE user_id = ?1 AND source = 'stripe' AND ended_at IS NULL").bind(me.id).all();
  return { subs: (results || []).map(r => r.id), session: (await idsOf(env, me.id)).session_id || null };
}
const QUIET = { ownerAlert: async () => false, mail: async () => false };
export async function billingClose(env, owed) {
  if (!env.STRIPE_SECRET_KEY) return;
  for (const id of owed.subs) {
    const r = await env.DB.prepare('SELECT * FROM billing_subs WHERE id = ?1 AND kill = 1').bind(id).first();
    if (r) await finishRow(env, r, QUIET).catch(() => false);
  }
  if (owed.session) await closeSession(env, owed.session, QUIET).catch(() => false);
}
/* An order page whose account is gone. Still open: closed. Paid: the subscription ends and everything paid goes back,
   unless the account had it (its row is there), then it only ends. True when the page is settled and its row is gone. */
async function closeSession(env, sid, dep) {
  const drop = async () => { await env.DB.prepare('DELETE FROM billing_closed WHERE session_id = ?1').bind(sid).run(); return true; };
  if ((await stripe(env, 'POST', 'checkout/sessions/' + sid + '/expire')).ok) return drop();
  const s = await stripe(env, 'GET', 'checkout/sessions/' + sid);
  if (s.status === 404 || (s.ok && s.data.status === 'expired')) return drop();
  const ext = s.ok && s.data.status === 'complete' ? idOf(s.data.subscription) : '';
  if (!okId(ext, 'sub')) return false;
  const row = await syncSub(env, ext, dep, null, sid);
  await drop();                                              // the subscription's own row carries what is left to do
  if (row && (row.kill || row.withdraw_at)) await finishRow(env, row, dep);
  return true;
}
/* The noted order page a subscription nobody has was bought on, or null. Asked only while a page is noted. */
async function closedOf(env, ext) {
  if (!(await env.DB.prepare('SELECT 1 AS y FROM billing_closed LIMIT 1').first())) return null;
  const r = await stripe(env, 'GET', 'checkout/sessions', { subscription: ext, limit: 1 });
  if (!r.ok) throw new Error('billing: order page not read');
  const s = (r.data.data || [])[0], sid = idOf(s);
  if (!sid || !(await env.DB.prepare('SELECT 1 AS y FROM billing_closed WHERE session_id = ?1').bind(sid).first())) return null;
  if (s.status !== 'complete') throw new Error('billing: order not settled yet');      // the money first; Stripe sends it again
  return sid;
}

/* The owner's list of what Pro contains, behind the same gate: read it, or move one item. A change is one row in
   pro_switch and one in its journal, and holds from the next request for everybody. Moving an item into Pro takes
   nothing from anyone in a paid, gift or free period: with Pro every item is open (proFeatures). */
export async function proItemsRoute({ env, p, body, me }) {
  await billingTables(env);
  const list = async () => {
    const { results } = await env.DB.prepare('SELECT k, pro, at FROM pro_switch').all();
    return json({ items: proItems(env).map(i => { const r = (results || []).find(x => x.k === i.k); return { k: i.k, free: i.free || null, pro: r ? !!r.pro : true, at: r ? r.at : null }; }) });
  };
  const say = note => adminLog(env, me, { route: 'pro/items', scope: 'aggregate', note });
  try {
    if (p === 'admin/pro/items') { await say(null); return list(); }
    const k = str(body.k, 40);
    if (!proItems(env).some(i => i.k === k) || typeof body.pro !== 'boolean') return fail('admin.item');
    await say(k + (body.pro ? ': Pro' : ': free'));
  } catch (e) { console.log('admin log', e && e.message); return fail('admin.log', 500); }
  const k = str(body.k, 40), on = body.pro ? 1 : 0, was = await env.DB.prepare('SELECT pro FROM pro_switch WHERE k = ?1').bind(k).first();
  if ((was ? was.pro : 1) !== on) {
    const t = Date.now();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO pro_switch (k, pro, at) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET pro = excluded.pro, at = excluded.at').bind(k, on, t),
      env.DB.prepare('INSERT INTO pro_switch_log (id, k, pro, at) VALUES (?1, ?2, ?3, ?4)').bind(uid(), k, on, t),
    ]);
  }
  return list();
}
