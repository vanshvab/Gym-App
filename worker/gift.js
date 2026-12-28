/* OVERHUMAN Pro given to someone else (Ivan, 28 Dec: «подарувати про другу … день народження, Різдво … Новий рік
   … та і без причини … на будь-який період часу … обрати друга з списку друзів або дати емейл»).

   Anyone signed in can give Pro, for 1 to 24 months, to a friend from their list or to an email address. The giver
   pays once; nothing renews and the receiver gives no card. The receiver opens the gift with one tap and Pro starts
   then; on top of a Pro already running it starts when that one ends. An email gift waits 12 months for its link.

   THE PRICE (Ivan, 28 Dec 05:41: «за перший місяць стандартна … потім … через кожний місяць … на якийсь певний
   відсоток»). The first month is the monthly price, each next month 10 % cheaper than the one before, up to 12
   months; every month after the first year costs a twelfth of the yearly price, so a long gift never costs less than
   Pro for oneself. On 129/990: 3 months 355 kr, 6 months 625, 12 months 990, 24 months 1980. Worked out here, on the server: what
   the page shows is only a preview (domain/gift.js holds the same rule; test/worker-gift.test.js holds them equal).

   NOT SOLD YET. Nothing about Pro is sold until payments are connected (docs/ground-rules.md). gift/create checks the
   whole order and then answers gift.soon: the gift's own one-time Stripe payment is the next step, with Ivan.

   Routes (session; rate `billing` where something is written):
     GET  gift/inbox            the gifts handed to me and not opened yet; the ones I gave
     POST gift/create {to:{handle}|{email}, months, occasion, words, send_at, lang}
     POST gift/open {id}        mine, paid, handed over: Pro from now (or from the end of the Pro I have)
     POST gift/claim {token}    the letter's link: the gift becomes this account's, then gift/open
   Who may call: only a signed-in account, and each answer carries only that account's own gifts: a gift for
   someone else, or one that does not exist, is the same gift.none. The address a gift was sent to is kept only as
   its hash. */

import { json, fail } from './lib/http.js';
import { uid, sha256Hex } from './lib/crypto.js';
import { str } from './input.js';
import { BILL, addMonths, entitlement, billingTables } from './billing.js';

const DAY = 864e5;
export const GIFT = {
  maxMonths: 24,                         // the longest gift (Ivan: «на будь-який період»; the page offers 1 to 24)
  waitMonths: 12,                        // an email gift not opened by then expires and goes back to the giver
  words: 140,                            // the giver's few words
  occasions: ['bday', 'xmas', 'ny', 'any'],
  stepMonths: 12,                        // the step runs for a year, which then costs exactly the yearly price; after it a twelfth of it a month
  aheadDays: 366,                        // a gift is handed over at most this far ahead
};

/* Each next month costs the same share r of the one before, the r that makes 12 months cost exactly the yearly price
   (public/js/domain/gift.js giftStep, the same rule for the page). Øre, VAT included, rounded to whole kroner:
   129/990 → 1 → 12900, 3 → 35500, 6 → 62500, 12 → 99000, 24 → 198000. */
export function giftStep(p) {
  const want = p && p.year > 0 ? p.year / p.month : 12;
  if (!(want < 12)) return 1;
  let lo = 0, hi = 1;
  for (let i = 0; i < 60; i++) { const r = (lo + hi) / 2; let s = 0; for (let k = 0; k < 12; k++) s += Math.pow(r, k); if (s < want) lo = r; else hi = r; }
  return (lo + hi) / 2;
}
export function giftPrice(months, prices) {
  const p = prices || BILL.prices, n = Math.floor(months);
  if (!(n >= 1 && n <= GIFT.maxMonths)) return null;
  const r = giftStep(p), year = p.year > 0 ? p.year : p.month * 12;
  let s = 0;
  for (let k = 0; k < Math.min(n, GIFT.stepMonths); k++) s += p.month * Math.pow(r, k);
  s += Math.max(0, n - GIFT.stepMonths) * year / 12;
  return Math.round(s / 100) * 100;
}

const mailOk = s => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@.]{2,}$/.test(s);
export const mailHash = s => sha256Hex('gift-mail:' + String(s).trim().toLowerCase());

/* What a receiver is told about a gift: who gave it, for how long, the occasion and the words. Nothing else. */
async function asGot(env, r) {
  const u = await env.DB.prepare('SELECT handle, name FROM users WHERE id = ?1').bind(r.giver_id).first();
  return { id: r.id, months: r.months, occasion: r.occasion, words: r.words || '', at: r.send_at,
    from: u ? { handle: u.handle, name: u.name || u.handle } : null };
}

async function inbox(env, me, t) {
  const got = (await env.DB.prepare(`SELECT * FROM pro_gifts WHERE to_user = ?1 AND status = 'paid' AND send_at <= ?2
    ORDER BY send_at DESC LIMIT 20`).bind(me.id, t).all()).results || [];
  const gave = (await env.DB.prepare(`SELECT g.id, g.months, g.occasion, g.status, g.send_at, g.created_at, g.opened_at, g.to_user, u.handle, u.name
    FROM pro_gifts g LEFT JOIN users u ON u.id = g.to_user WHERE g.giver_id = ?1 AND g.status != 'unpaid' ORDER BY g.created_at DESC LIMIT 50`).bind(me.id).all()).results || [];
  return { got: await Promise.all(got.map(r => asGot(env, r))),
    gave: gave.map(r => ({ id: r.id, months: r.months, occasion: r.occasion, status: r.status, at: r.send_at, opened: r.opened_at || null,
      to: r.handle ? { handle: r.handle, name: r.name || r.handle } : { mail: true } })) };
}

/* The whole order, checked. → { order } or { error } */
async function order(env, me, body, dep, t) {
  const months = Number(body.months), occasion = str(body.occasion, 8), words = str(body.words, GIFT.words);
  if (!Number.isInteger(months) || months < 1 || months > GIFT.maxMonths) return { error: 'gift.months' };
  if (!GIFT.occasions.includes(occasion)) return { error: 'gift.occasion' };
  const at = body.send_at == null ? t : Number(body.send_at);
  if (!Number.isFinite(at) || at > t + GIFT.aheadDays * DAY) return { error: 'gift.when' };
  const to = body.to && typeof body.to === 'object' ? body.to : {};
  const handle = str(to.handle, 40).replace(/^@/, ''), email = str(to.email, 254).toLowerCase();
  let toUser = null, toMail = null;
  if (handle) {
    const u = await env.DB.prepare('SELECT id FROM users WHERE handle = ?1').bind(handle).first();
    /* not a friend and no such person are one answer: the route does not say who exists */
    if (!u || u.id === me.id || !(await dep.areFriends(env, me.id, u.id))) return { error: 'gift.friend' };
    toUser = u.id;
  } else if (email && mailOk(email)) toMail = await mailHash(email);
  else return { error: 'gift.to' };
  return { order: { months, occasion, words, toUser, toMail, sendAt: Math.max(t, at), price: giftPrice(months) } };
}

/* Opening: one row of Pro, source 'friend', from now or from the end of the Pro the account already has. */
async function open(env, me, body, t) {
  const id = str(body.id, 64);
  const g = id && await env.DB.prepare('SELECT * FROM pro_gifts WHERE id = ?1 AND to_user = ?2').bind(id, me.id).first();
  if (!g || g.send_at > t || (g.status !== 'paid' && g.status !== 'opened')) return fail('gift.none', 404);
  await billingTables(env);
  if (g.status === 'opened') {
    const s = await env.DB.prepare('SELECT started_at, period_end FROM billing_subs WHERE id = ?1').bind(g.sub_id).first();
    return json({ ok: true, from: s ? s.started_at : g.opened_at, until: s ? s.period_end : null, again: true });
  }
  const e = await entitlement(env, me.id, t);
  const from = e.pro && e.until != null && e.until > t ? e.until : t, until = addMonths(from, g.months), sub = uid();
  /* UNIQUE (source, ext_id): two taps at once give one row */
  const w = await env.DB.prepare(`INSERT OR IGNORE INTO billing_subs (id, user_id, source, ext_id, status, started_at, period_end, price_minor, currency, updated_at)
    VALUES (?1, ?2, 'friend', ?3, 'active', ?4, ?5, ?6, ?7, ?8)`).bind(sub, me.id, g.id, from, until, g.price_minor, g.currency, t).run();
  if (w.meta && w.meta.changes) await env.DB.prepare(`UPDATE pro_gifts SET status = 'opened', opened_at = ?2, sub_id = ?3, updated_at = ?2 WHERE id = ?1 AND status = 'paid'`).bind(g.id, t, sub).run();
  const s = await env.DB.prepare("SELECT started_at, period_end FROM billing_subs WHERE source = 'friend' AND ext_id = ?1").bind(g.id).first();
  return json({ ok: true, from: s.started_at, until: s.period_end });
}

/* The letter's link: a gift for an address becomes the gift of the account that opened it. A wrong token, an
   expired gift and one already taken by another account are the same gift.none. */
async function claim(env, me, body, t) {
  const tok = str(body.token, 128);
  if (!/^[0-9a-f]{32,128}$/.test(tok)) return fail('gift.none', 404);
  const g = await env.DB.prepare('SELECT * FROM pro_gifts WHERE claim = ?1').bind(await sha256Hex('gift-claim:' + tok)).first();
  if (!g || g.status !== 'paid' || (g.to_user && g.to_user !== me.id) || g.giver_id === me.id) return fail('gift.none', 404);
  if (t > addMonths(g.created_at, GIFT.waitMonths)) return fail('gift.none', 404);
  await env.DB.prepare('UPDATE pro_gifts SET to_user = ?2, send_at = MIN(send_at, ?3), updated_at = ?3 WHERE id = ?1 AND (to_user IS NULL OR to_user = ?2)').bind(g.id, me.id, t).run();
  return json({ ok: true, id: g.id });
}

/* dep: { areFriends(env, a, b) } */
export async function giftRoute({ env, p, body, me }, dep) {
  const t = Date.now();
  if (p === 'gift/inbox') return json(await inbox(env, me, t));
  if (p === 'gift/open') return open(env, me, body || {}, t);
  if (p === 'gift/claim') return claim(env, me, body || {}, t);
  /* gift/create */
  const o = await order(env, me, body || {}, dep, t);
  if (o.error) return fail(o.error);
  return fail('gift.soon', 503, { price: o.order.price, currency: BILL.prices.currency });
}
