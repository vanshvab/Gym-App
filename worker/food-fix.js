/* OVERHUMAN — shared corrections of a product's numbers (Ivan, 20 Dec 2026).

   «якщо… один користувач змінює… воно змінюється лише для неї. Якщо… 3
   людини… це стає правилом»; «Людину не питати»; «Не повинна бути
   інформація, хто виправив, чому виправив».

   The rules are public/js/domain/food-crowd.js, the same file the phone
   decides with. This module only keeps what they need, and nothing more:

   food_fix_pending  product, nutrient, value, tok, day — one row per
                     contributor still waiting for agreement. `tok` is
                     HMAC-SHA256(FOOD_FIX_KEY, account id + product): it tells
                     two contributors to one product apart and cannot be turned
                     back into an account or matched across products. No
                     account id, no name, no reason, no time finer than a day.
   food_fix_shared   product, nutrient, value, n, day — the agreed value, how
                     many agreed, the day. Nothing about who.

   A product's tokens are deleted the moment its value is decided (set or
   rolled back), after FIX_TOKEN_DAYS if it never is, and when an account is
   erased (foodFixForget: the key recomputes that account's tokens for each
   pending product). Who may contribute (adult, account age, days with food)
   is checked when the correction arrives and never stored.

   Without FOOD_FIX_KEY (a Worker secret the owner sets) nothing is accepted
   and no shared values are served: the app works as before. */
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import FC from '../public/js/domain/food-crowd.js';

export async function foodFixTables(env) {
  return once(env, 'foodfix', e => e.DB.batch([
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS food_fix_pending (product TEXT NOT NULL, nutrient TEXT NOT NULL,
      value REAL NOT NULL, tok TEXT NOT NULL, day TEXT NOT NULL, PRIMARY KEY (product, nutrient, tok))`),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS food_fix_shared (product TEXT NOT NULL, nutrient TEXT NOT NULL,
      value REAL NOT NULL, n INTEGER NOT NULL, day TEXT NOT NULL, PRIMARY KEY (product, nutrient))`),
  ]));
}

const enc = new TextEncoder();
const dayOf = t => new Date(t).toISOString().slice(0, 10);
const PRODUCT_RE = /^(\d{8,14}|b:[a-z0-9-]{1,40})$/;

async function tokenOf(key, userId, product) {
  const k = await crypto.subtle.importKey('raw', enc.encode(String(key)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(String(userId) + '\n' + product)));
  return Array.from(sig, b => b.toString(16).padStart(2, '0')).join('');
}

/* dep: { ageOf(env, id) → {cls}, foodDaysOf(env, id) → number } */
export async function foodFixSubmit(env, me, body, dep) {
  if (!env.FOOD_FIX_KEY) return fail('foodfix.off', 503);
  const s = FC.fixSendable({ code: /^\d/.test(String(body.product || '')) ? body.product : null,
    base: /^b:/.test(String(body.product || '')) ? String(body.product).slice(2) : null }, body, false);
  if (!s || !PRODUCT_RE.test(s.product)) return fail('foodfix.bad', 400);
  await foodFixTables(env);
  const t = Date.now();
  const u = await env.DB.prepare('SELECT created_at FROM users WHERE id = ?1').bind(me.id).first();
  const ok = FC.fixEligible({
    cls: (await dep.ageOf(env, me.id)).cls,
    ageDays: u ? (t - u.created_at) / 86400000 : 0,
    foodDays: await dep.foodDaysOf(env, me.id),
  });
  /* Someone who does not count yet still has their own value on the phone;
     the answer does not say why, so nothing about them is told back either. */
  if (!ok) return json({ ok: true, counted: false });
  const tok = await tokenOf(env.FOOD_FIX_KEY, me.id, s.product), day = dayOf(t);
  await env.DB.batch(FC.FIX_NUTRIENTS.map(n => env.DB.prepare(
    `INSERT INTO food_fix_pending (product, nutrient, value, tok, day) VALUES (?1, ?2, ?3, ?4, ?5)
     ON CONFLICT(product, nutrient, tok) DO UPDATE SET value = excluded.value, day = excluded.day`)
    .bind(s.product, n, s[n], tok, day)));
  await foodFixDecide(env, s.product, day);
  return json({ ok: true, counted: true });
}

/* Run the review for every nutrient of one product; a decision deletes the
   tokens of that nutrient. */
export async function foodFixDecide(env, product, day) {
  for (const n of FC.FIX_NUTRIENTS) {
    const rows = (await env.DB.prepare('SELECT tok, value AS v FROM food_fix_pending WHERE product = ?1 AND nutrient = ?2')
      .bind(product, n).all()).results || [];
    const cur = await env.DB.prepare('SELECT value FROM food_fix_shared WHERE product = ?1 AND nutrient = ?2').bind(product, n).first();
    const r = FC.fixReview(cur ? cur.value : null, rows);
    if (r.act === 'keep') continue;
    const gone = env.DB.prepare('DELETE FROM food_fix_pending WHERE product = ?1 AND nutrient = ?2').bind(product, n);
    if (r.act === 'set') await env.DB.batch([gone, env.DB.prepare(
      `INSERT INTO food_fix_shared (product, nutrient, value, n, day) VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT(product, nutrient) DO UPDATE SET value = excluded.value, n = excluded.n, day = excluded.day`)
      .bind(product, n, r.v, r.n, day)]);
    else await env.DB.batch([gone, env.DB.prepare('DELETE FROM food_fix_shared WHERE product = ?1 AND nutrient = ?2').bind(product, n)]);
  }
}

/* GET food/fix?p=code,code… → {fix:{code:{p:4.4,…}}}. At most 40 products a call. */
export async function foodFixGet(env, url) {
  if (!env.FOOD_FIX_KEY) return json({ fix: {} });
  const ps = String(url.searchParams.get('p') || '').split(',').map(x => x.trim()).filter(x => PRODUCT_RE.test(x)).slice(0, 40);
  if (!ps.length) return json({ fix: {} });
  await foodFixTables(env);
  /* One whole statement per product, in one batch: the SQL is checked against schema.sql as written. */
  const got = await env.DB.batch(ps.map(p => env.DB.prepare('SELECT product, nutrient, value FROM food_fix_shared WHERE product = ?1').bind(p)));
  const fix = {};
  (got || []).forEach(g => (g && g.results || []).forEach(r => { (fix[r.product] = fix[r.product] || {})[r.nutrient] = r.value; }));
  return json({ fix });
}

/* The owner rolls a shared value back by hand: {product, nutrient} or the whole product. */
export async function foodFixRollback(env, body) {
  const product = String(body.product || ''), n = body.nutrient;
  if (!PRODUCT_RE.test(product) || (n != null && FC.FIX_NUTRIENTS.indexOf(n) < 0)) return fail('foodfix.bad', 400);
  await foodFixTables(env);
  await env.DB.batch(n == null
    ? [env.DB.prepare('DELETE FROM food_fix_shared WHERE product = ?1').bind(product),
      env.DB.prepare('DELETE FROM food_fix_pending WHERE product = ?1').bind(product)]
    : [env.DB.prepare('DELETE FROM food_fix_shared WHERE product = ?1 AND nutrient = ?2').bind(product, n),
      env.DB.prepare('DELETE FROM food_fix_pending WHERE product = ?1 AND nutrient = ?2').bind(product, n)]);
  return json({ ok: true });
}

/* The daily sweep: tokens older than FIX_TOKEN_DAYS go. */
export async function foodFixSweep(env, t) {
  await foodFixTables(env);
  const cut = dayOf((t || Date.now()) - FC.FIX_TOKEN_DAYS * 86400000);
  await env.DB.prepare('DELETE FROM food_fix_pending WHERE day < ?1').bind(cut).run();
}

/* The statements that erase one account's pending tokens, for its erasure
   batch: the key recomputes its token for each product still pending. */
export async function foodFixForget(env, userId) {
  if (!env.FOOD_FIX_KEY) return [];
  const have = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'food_fix_pending'").first();
  if (!have) return [];
  const { results } = await env.DB.prepare('SELECT DISTINCT product FROM food_fix_pending').all();
  const out = [];
  for (const r of results || []) out.push(env.DB.prepare('DELETE FROM food_fix_pending WHERE product = ?1 AND tok = ?2')
    .bind(r.product, await tokenOf(env.FOOD_FIX_KEY, userId, r.product)));
  return out;
}
