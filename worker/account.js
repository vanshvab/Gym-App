/* OVERHUMAN — deleting an account, everything about the person with it.

   GDPR Art. 17 and App Store guideline 5.1.1(v): a person who can make an
   account in the app can delete it in the app. Two steps, because the
   session token lives in localStorage (SECURITY.md) and a stolen one must not
   be enough to destroy someone's history:

     POST /api/account/erase/request  {lang}  → {sent:true, to}
          a six-digit code goes to the account's email; only its hash is kept
     POST /api/account/erase          {code}  → {ok:true}
          with the right code, every row about the person goes in ONE batch
          (D1 runs a batch as a transaction: all of it or none of it)

   What is deleted is ERASE below, table by table, and NOT_PERSONAL names the
   tables that hold nothing that leads back to a person, with why.
   test/account-erase.test.js reads schema.sql and fails on a table in
   neither list — a new table that holds a user id cannot be forgotten here.

   The AI cost ledger keeps its rows but loses the person: user_id becomes
   'erased'. The day's spending must still add up (the breaker and the budget
   letters count every row), and a ledger row carries no content anyway.

   Errors are codes, turned into words on the phone: erase.code (wrong or
   expired code), erase.locked (too many wrong tries — ask for a new code),
   erase.wait (a code was sent less than a minute ago), erase.mail (the
   letter could not be sent), erase.failed (the database refused; nothing
   was deleted). */

import { sha256Hex, sameHex, sixDigits } from './lib/crypto.js';
import { json } from './lib/http.js';
import { once } from './lib/db.js';
import { garminForget } from './garmin.js';
import { linksForget } from './links.js';
import { foodFixForget } from './food-fix.js';
import { appleSweep } from './apple.js';
import { billingOwed, billingClose } from './billing.js';

export const ERASE_TTL = 10 * 60 * 1000;      // a code works for 10 minutes
export const ERASE_TRIES = 5;                 // wrong tries before the code burns
export const ERASE_GAP = 60 * 1000;           // at most one letter a minute

/* Every statement takes the user id as ?1 and the email as ?2. Order matters
   only where a row is found through another: the rows hanging off a person's
   workouts and invites go before the workouts and invites themselves. */
export const ERASE = [
  ['likes',            'DELETE FROM likes WHERE user_id = ?1 OR workout_id IN (SELECT id FROM workouts WHERE user_id = ?1)'],
  ['comments',         'DELETE FROM comments WHERE user_id = ?1 OR workout_id IN (SELECT id FROM workouts WHERE user_id = ?1)'],
  ['workout_photos',   'DELETE FROM workout_photos WHERE user_id = ?1 OR workout_id IN (SELECT id FROM workouts WHERE user_id = ?1)'],
  ['workouts',         'DELETE FROM workouts WHERE user_id = ?1'],
  ['friends',          'DELETE FROM friends WHERE user_id = ?1 OR friend_id = ?1'],
  ['follows',          'DELETE FROM follows WHERE follower_id = ?1 OR followee_id = ?1'],
  ['social_prefs',     'DELETE FROM social_prefs WHERE user_id = ?1'],
  ['profile_prefs',    'DELETE FROM profile_prefs WHERE user_id = ?1'],
  ['chat_perms',       'DELETE FROM chat_perms WHERE asker_id = ?1 OR owner_id = ?1'],
  ['reactions',        'DELETE FROM reactions WHERE user_id = ?1 OR message_id IN (SELECT id FROM messages WHERE from_id = ?1 OR to_id = ?1)'],
  ['program_shares',   'DELETE FROM program_shares WHERE user_id = ?1 OR message_id IN (SELECT id FROM messages WHERE from_id = ?1 OR to_id = ?1)'],
  ['messages',         'DELETE FROM messages WHERE from_id = ?1 OR to_id = ?1'],
  ['consents',         'DELETE FROM consents WHERE user_id = ?1'],
  ['account_age',      'DELETE FROM account_age WHERE user_id = ?1'],
  ['ai_minor_log',     'DELETE FROM ai_minor_log WHERE user_id = ?1'],
  ['blocks',           'DELETE FROM blocks WHERE user_id = ?1 OR blocked_id = ?1'],
  ['reports',          'DELETE FROM reports WHERE reporter_id = ?1 OR target_user_id = ?1'],
  ['feed_hides',       'DELETE FROM feed_hides WHERE user_id = ?1 OR target_user_id = ?1'],
  ['mod_holds',        'DELETE FROM mod_holds WHERE target_user_id = ?1'],
  ['mod_actions',      'DELETE FROM mod_actions WHERE user_id = ?1'],
  /* A family goes on without the person (worker/family.js): the one who joined first runs it if they ran it; a family
     with nobody else in it is gone whole, its list and its changes with it. Their name leaves every line. */
  ['family_items',     "DELETE FROM family_items WHERE family_id IN (SELECT family_id FROM family_members m WHERE m.user_id = ?1 AND NOT EXISTS (SELECT 1 FROM family_members o WHERE o.family_id = m.family_id AND o.user_id != ?1))"],
  ['family_log',       "DELETE FROM family_log WHERE user_id = ?1 OR family_id IN (SELECT family_id FROM family_members m WHERE m.user_id = ?1 AND NOT EXISTS (SELECT 1 FROM family_members o WHERE o.family_id = m.family_id AND o.user_id != ?1))"],
  ['family_invites',   "DELETE FROM family_invites WHERE from_id = ?1 OR to_id = ?1 OR family_id IN (SELECT family_id FROM family_members m WHERE m.user_id = ?1 AND NOT EXISTS (SELECT 1 FROM family_members o WHERE o.family_id = m.family_id AND o.user_id != ?1))"],
  ['families',         "UPDATE families SET owner_id = (SELECT o.user_id FROM family_members o WHERE o.family_id = families.id AND o.user_id != ?1 ORDER BY o.joined_at LIMIT 1) WHERE owner_id = ?1 AND EXISTS (SELECT 1 FROM family_members o WHERE o.family_id = families.id AND o.user_id != ?1)"],
  ['families',         'DELETE FROM families WHERE owner_id = ?1'],
  ['family_items',     "UPDATE family_items SET by_id = 'erased', got_by = CASE WHEN got_by = ?1 THEN NULL ELSE got_by END, also = CASE WHEN also = ?1 THEN NULL ELSE also END WHERE by_id = ?1 OR got_by = ?1 OR also = ?1"],
  ['family_live',      'DELETE FROM family_live WHERE user_id = ?1'],
  ['live_contacts',    'DELETE FROM live_contacts WHERE user_id = ?1'],
  ['live_links',       'DELETE FROM live_links WHERE user_id = ?1'],
  ['live_optout',      'DELETE FROM live_optout WHERE from_id = ?1'],
  ['live_mail',        'DELETE FROM live_mail WHERE from_id = ?1'],
  ['live_picks',       'DELETE FROM live_picks WHERE user_id = ?1'],
  ['family_members',   'DELETE FROM family_members WHERE user_id = ?1'],
  ['invite_reminded',  'DELETE FROM invite_reminded WHERE invite_id IN (SELECT id FROM invites WHERE host_id = ?1)'],
  ['invite_guests',    'DELETE FROM invite_guests WHERE user_id = ?1 OR invite_id IN (SELECT id FROM invites WHERE host_id = ?1)'],
  ['invites',          'DELETE FROM invites WHERE host_id = ?1'],
  ['ai_calls',         "UPDATE ai_calls SET user_id = 'erased' WHERE user_id = ?1"],
  /* The owner's access log keeps that someone was looked at, not who, nor the
     note (it may quote their request) — worker/admin.js. */
  ['admin_access',     "UPDATE admin_access SET target_id = 'erased', note = NULL WHERE target_id = ?1"],
  /* What was paid stays in the books without the person (retention.js); a
     subscription is marked to end and the last order page is noted in the same
     transaction; Stripe is told after it (billingClose, below, then the cron). */
  ['billing_subs',     "UPDATE billing_subs SET user_id = 'erased', note = NULL, kill = CASE WHEN source = 'stripe' AND ended_at IS NULL THEN 1 ELSE kill END WHERE user_id = ?1"],
  /* A gift keeps its money row without the person: the words, the address's hash and the link go. */
  ['pro_gifts',        "UPDATE pro_gifts SET words = NULL, to_mail = NULL, claim = NULL, giver_id = CASE WHEN giver_id = ?1 THEN 'erased' ELSE giver_id END, to_user = CASE WHEN to_user = ?1 THEN 'erased' ELSE to_user END WHERE giver_id = ?1 OR to_user = ?1"],
  ['billing_closed',   'INSERT OR IGNORE INTO billing_closed (session_id, at) SELECT session_id, CAST(unixepoch() * 1000 AS INTEGER) FROM billing_ids WHERE user_id = ?1 AND session_id IS NOT NULL'],
  ['billing_ids',      'DELETE FROM billing_ids WHERE user_id = ?1'],
  ['ai_weekly',        'DELETE FROM ai_weekly WHERE user_id = ?1'],
  ['weekly_prefs',     'DELETE FROM weekly_prefs WHERE user_id = ?1'],
  ['weekly_push',      'DELETE FROM weekly_push WHERE user_id = ?1'],
  ['user_state_parts', 'DELETE FROM user_state_parts WHERE user_id = ?1'],
  ['user_state_rev',   'DELETE FROM user_state_rev WHERE user_id = ?1'],
  ['user_state',       'DELETE FROM user_state WHERE user_id = ?1'],
  ['oauth_new',        'DELETE FROM oauth_new WHERE email = ?2 OR subject IN (SELECT subject FROM identities WHERE user_id = ?1)'],
  ['identities',       'DELETE FROM identities WHERE user_id = ?1'],
  ['apple_tokens',     'UPDATE apple_tokens SET user_id = NULL, subject = NULL, gone_at = CAST(unixepoch() * 1000 AS INTEGER) WHERE user_id = ?1'],
  ['oauth_exchange',   'DELETE FROM oauth_exchange WHERE user_id = ?1'],
  ['push_subs',        'DELETE FROM push_subs WHERE user_id = ?1'],
  ['push_prefs',       'DELETE FROM push_prefs WHERE user_id = ?1'],
  ['push_settings',    'DELETE FROM push_settings WHERE user_id = ?1'],
  ['reminders',        'DELETE FROM reminders WHERE user_id = ?1'],
  ['supp_plans',       'DELETE FROM supp_plans WHERE user_id = ?1'],
  ['plans',            'DELETE FROM plans WHERE user_id = ?1'],
  ['compete_plan',     'DELETE FROM compete_plan WHERE user_id = ?1'],
  ['avatars',          'DELETE FROM avatars WHERE user_id = ?1'],
  ['avatar_hits',      'DELETE FROM avatar_hits WHERE user_id = ?1'],
  ['photo_mod',        "DELETE FROM photo_mod WHERE user_id = ?1 OR (kind = 'workout' AND ref IN (SELECT id FROM workouts WHERE user_id = ?1))"],
  ['invite_links',     'DELETE FROM invite_links WHERE user_id = ?1'],
  ['invite_attr',      'DELETE FROM invite_attr WHERE user_id = ?1 OR invited_by = ?1'],
  ['social_hits',      'DELETE FROM social_hits WHERE user_id = ?1'],
  ['login_codes',      'DELETE FROM login_codes WHERE email = ?2'],
  ['owner_alerts',     "DELETE FROM owner_alerts WHERE k = 'share:' || ?1"],
  ['account_erase',    'DELETE FROM account_erase WHERE user_id = ?1'],
  ['garmin_records',   'DELETE FROM garmin_records WHERE user_id = ?1'],
  ['garmin_events',    'DELETE FROM garmin_events WHERE user_id = ?1'],
  ['garmin_waitlist',  'DELETE FROM garmin_waitlist WHERE user_id = ?1'],
  ['garmin_personal',  'DELETE FROM garmin_personal WHERE user_id = ?1'],
  ['garmin_oauth_flow','DELETE FROM garmin_oauth_flow WHERE user_id = ?1'],
  ['garmin_purges',    'DELETE FROM garmin_purges WHERE user_id = ?1'],
  ['garmin_capture',   'DELETE FROM garmin_capture WHERE user_id = ?1'],
  ['garmin_workouts',  'DELETE FROM garmin_workouts WHERE user_id = ?1'],
  ['garmin_connections','DELETE FROM garmin_connections WHERE user_id = ?1'],
  ['link_waiting',     'DELETE FROM link_waiting WHERE user_id = ?1'],
  ['link_flow',        'DELETE FROM link_flow WHERE user_id = ?1'],
  ['link_accounts',    'DELETE FROM link_accounts WHERE user_id = ?1'],
  ['mcp_tokens',       'DELETE FROM mcp_tokens WHERE user_id = ?1'],
  ['mcp_grants',       'DELETE FROM mcp_grants WHERE user_id = ?1'],
  ['mcp_changes',      'DELETE FROM mcp_changes WHERE user_id = ?1'],
  ['mcp_advice',       'DELETE FROM mcp_advice WHERE user_id = ?1'],
  ['mcp_requests',     'DELETE FROM mcp_requests WHERE user_id = ?1'],
  ['api_keys',         'DELETE FROM api_keys WHERE user_id = ?1'],
  ['sessions',         'DELETE FROM sessions WHERE user_id = ?1'],
  ['users',            'DELETE FROM users WHERE id = ?1'],
];

/* Tables that hold nothing leading back to a person. */
export const NOT_PERSONAL = {
  rate_hits:  'a SHA-256 of bucket and network address, for minutes to a week; no user id',
  live_mail_day: 'a SHA-256 of an address and how many live-location letters it got today, from anyone; swept the next day; no user id (worker/live.js)',
  ai_cache:   'answers keyed by a hash of the question, shared by everyone who asks the same; no user id',
  oauth_flow: 'a sign-in in progress (state, PKCE verifier), ten minutes, before anyone is known',
  push_vapid: 'the server\'s own key pair for Web Push',
  mcp_clients: 'apps that registered to offer sign-in (Claude registers itself): a name and return addresses, no user id',
  schema_meta: 'which version of schema.sql the database has been brought up to (worker/schema.js): a hash and a time; no user id',
  food_fix_shared:  'a product\'s agreed numbers per 100 g, how many agreed and the day; nothing about who (worker/food-fix.js)',
  food_fix_pending: 'a product\'s numbers waiting for agreement under an HMAC of account and product; no user id. An erased account\'s rows are found by recomputing that HMAC (foodFixForget, below) and go in the same batch',
  pro_switch: 'which items of Pro the owner has switched, for everybody; no user id',
  pro_wait: 'a gift of a plan waiting for an address with no account yet, under an HMAC of that address with a secret key; no user id. Erased at the first sign-in with it, or after 90 days (worker/give.js)',
  pro_switch_log: 'when an item of Pro was switched; no user id',
  billing_events: 'numbers of the notifications from Stripe already handled, so one is not handled twice; no user id',
  billing_closed: 'the number of an order page whose account is gone, until Stripe says it is settled; no user id, no address, nothing about who',
  billing_msgs: 'which letter about which subscription left and when; no address, no text, no user id. The subscription row it names loses its person above',
  admin_daily: 'one line a day of totals for the owner\'s panel: accounts and how many were seen in 7 and 30 days; no user id',
  research:   'anonymous pooled patterns under a code made on the phone; the server cannot link it to an account (withdrawn from the phone, which also does it when the account is deleted there: ui/screen-erase.js)',
};

export async function accountTables(env) {
  return once(env, 'account', e => e.DB.prepare(`CREATE TABLE IF NOT EXISTS account_erase (
    user_id TEXT PRIMARY KEY, code_hash TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0,
    expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL)`).run());
}

const out = (d, s = 200) => json(d, s);
const eraseHash = (uid, code) => sha256Hex('erase:' + uid + ':' + code);

/* The route, or null when the path is not this module's. `me` is the signed-in
   person (the caller has already answered 401 without one); `body` has been
   read by worker/input.js. dep.mail(email, code, lang) sends the letter and
   says whether it left. */
export async function accountRoute(env, me, p, method, body, dep) {
  if (method !== 'POST' || (p !== 'account/erase/request' && p !== 'account/erase')) return null;
  await accountTables(env);
  const t = Date.now();

  if (p === 'account/erase/request') {
    const prev = await env.DB.prepare('SELECT created_at FROM account_erase WHERE user_id = ?1').bind(me.id).first();
    if (prev && t - prev.created_at < ERASE_GAP) return out({ error: 'erase.wait', retry: ERASE_GAP - (t - prev.created_at) }, 429);
    if (!me.email) return out({ error: 'erase.mail' }, 409);
    const fixed = dep.fixed ? await dep.fixed(me) : '';      // the store reviewer's account (worker/review.js): no letter
    const code = fixed || sixDigits();
    /* One code at a time: a new letter replaces the old code and its tries. */
    await env.DB.prepare(`INSERT INTO account_erase (user_id, code_hash, tries, expires_at, created_at) VALUES (?1, ?2, 0, ?3, ?4)
      ON CONFLICT(user_id) DO UPDATE SET code_hash = excluded.code_hash, tries = 0, expires_at = excluded.expires_at, created_at = excluded.created_at`)
      .bind(me.id, await eraseHash(me.id, code), t + ERASE_TTL, t).run();
    const sent = fixed ? true : await dep.mail(me.email, code, body.lang === 'en' ? 'en' : 'uk');
    if (!sent) {
      await env.DB.prepare('DELETE FROM account_erase WHERE user_id = ?1').bind(me.id).run();
      return out({ error: 'erase.mail' }, 502);
    }
    return out({ sent: true, to: me.email });
  }

  /* account/erase */
  const code = typeof body.code === 'string' ? body.code.replace(/\D/g, '') : '';
  if (code.length !== 6) return out({ error: 'erase.code' }, 400);
  const row = await env.DB.prepare('SELECT code_hash, tries, expires_at FROM account_erase WHERE user_id = ?1').bind(me.id).first();
  if (!row || row.expires_at <= t) return out({ error: 'erase.code' }, 400);
  if (row.tries >= ERASE_TRIES) return out({ error: 'erase.locked' }, 429);
  /* The try is claimed before the code is compared, in one statement, so
     answers sent at the same moment cannot all read the same count. */
  const claim = await env.DB.prepare(
    'UPDATE account_erase SET tries = tries + 1 WHERE user_id = ?1 AND tries < ?2 AND expires_at > ?3 RETURNING tries'
  ).bind(me.id, ERASE_TRIES, t).first();
  if (!claim) return out({ error: 'erase.locked' }, 429);
  if (!sameHex(await eraseHash(me.id, code), row.code_hash)) {
    const locked = claim.tries >= ERASE_TRIES;
    return out({ error: locked ? 'erase.locked' : 'erase.code' }, locked ? 429 : 400);
  }
  /* All or nothing (one batch). If it fails, nothing went; say so in a code. */
  try { await eraseUser(env, me); }
  catch (e) { console.log('erase failed', e && e.message); return out({ error: 'erase.failed' }, 503); }
  return out({ ok: true });
}

/* Everything about one person, in one transaction. Exported for the tests
   and for an erasure done by hand on a request by email. */
export async function eraseUser(env, me) {
  await accountTables(env);
  /* Garmin is told the consent is withdrawn before its tokens are erased
     (its terms require it), and the freed slot goes to the waitlist. */
  await garminForget(env, me);
  const owed = await billingOwed(env, me);
  await linksForget(env, me);
  /* Many tables are made on first use (push, avatars, the weekly report…), so
     a database where nobody ever used a feature does not have its table — and
     one statement on a missing table would fail the whole batch, refusing
     every deletion. A table that does not exist holds nothing to delete. */
  const { results } = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all();
  const have = new Set((results || []).map(r => r.name));
  await env.DB.batch(ERASE.filter(([tb]) => have.has(tb)).map(([, sql]) => {
    const st = env.DB.prepare(sql);
    return /\?2/.test(sql) ? st.bind(me.id, me.email || '') : st.bind(me.id);
  }).concat(await foodFixForget(env, me.id)));
  /* A paid subscription ends with the account. Stripe is told only now: an erasure that failed has changed
     nothing there, and one that went through is finished by the cron if Stripe does not answer. */
  await billingClose(env, owed).catch(e => console.log('billing close', e && e.message));
  /* Sign in with Apple: the app's access is taken back at Apple, now or by the cron. */
  await appleSweep(env).catch(e => console.log('apple', e && e.message));
}
