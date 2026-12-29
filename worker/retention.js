/* OVERHUMAN — the periods privacy.html states, kept by the server itself.

   Every period on the privacy page ("How long") is kept where the data
   lives, on a schedule.
   This sweep rides on the cron that already runs every 15 minutes
   (wrangler.toml [triggers], worker/index.js scheduled()); each line is
   independent, so a table that does not exist yet (created on first use) or a
   failure in one never stops the others, nor the reminders.

     ai_cache       an answer is read back only while it is younger than its
                    window (aiLimits imgDays, MOD.cacheDays; 30 days); older
                    rows are deleted. privacy.html: "kept … for 30 days".
     sessions       a sign-in lasts 180 days (SESSION_TTL); an expired one is
                    deleted.
     login_codes    a code works for 10 minutes; its fingerprint is kept a day,
                    because the daily limits on codes count the last 24 hours,
                    then deleted.
     account_erase  a deletion code works for 10 minutes; deleted a day later.
     ai_minor_log   the safety note for people under 18 is kept 90 days
                    (AGE.logDays).
     compete_plan   the weekly plan friends see, at most COMPETE_BACK_DAYS back
                    (privacy.html: "at most 14 weeks").
     family_log     what changed on a family's list, and the lines taken off it,
                    FAMILY_LOG_DAYS (30): long enough to put one back.
     admin_access   the owner's access log, ADMIN.logDays (12 months,
                    worker/admin.js).
     billing_subs   a Pro subscription that has ended, BILL.keepYears (5) years
                    after the end of that year, its letters with it;
     billing_events the numbers of Stripe's notifications, BILL.eventDays (90)
     pro_wait       a gift waiting for an address nobody signed in with, GIVE.waitDays (90). */
import { AGE } from './age.js';
import { COMPETE_BACK_DAYS } from './compete.js';
import { MOD } from './moderation.js';
import { ADMIN } from './admin.js';
import { BILL } from './billing.js';
import { FAMILY_LOG_DAYS } from './family.js';

const DAY = 864e5;
const iso = t => new Date(t).toISOString().slice(0, 10);

export async function retentionSweep(env, t, o) {
  t = t || Date.now();
  const cacheDays = Math.max(MOD.cacheDays, (o && o.cacheDays) || 0);
  const lines = [
    ['DELETE FROM ai_cache WHERE created_at < ?1', t - cacheDays * DAY],
    ['DELETE FROM sessions WHERE expires_at < ?1', t],
    ['DELETE FROM login_codes WHERE created_at < ?1', t - DAY],
    ['DELETE FROM account_erase WHERE expires_at < ?1', t - DAY],
    ['DELETE FROM ai_minor_log WHERE at < ?1', t - AGE.logDays * DAY],
    ['DELETE FROM compete_plan WHERE week < ?1', iso(t - COMPETE_BACK_DAYS * DAY)],
    ['DELETE FROM family_log WHERE at < ?1', t - FAMILY_LOG_DAYS * DAY],
    ['DELETE FROM family_items WHERE on_ = 0 AND at < ?1', t - FAMILY_LOG_DAYS * DAY],
    ["DELETE FROM family_invites WHERE expires_at < ?1 OR (state != 'open' AND answered_at < ?1)", t - FAMILY_LOG_DAYS * DAY],
    ['DELETE FROM admin_access WHERE at < ?1', t - ADMIN.logDays * DAY],
    ['DELETE FROM admin_daily WHERE at < ?1', t - ADMIN.dailyDays * DAY],
    ['DELETE FROM billing_msgs WHERE sub_id IN (SELECT id FROM billing_subs WHERE ended_at < ?1)', Date.UTC(new Date(t).getUTCFullYear() - BILL.keepYears, 0, 1)],
    ['DELETE FROM billing_subs WHERE ended_at < ?1', Date.UTC(new Date(t).getUTCFullYear() - BILL.keepYears, 0, 1)],
    ['DELETE FROM billing_events WHERE at < ?1', t - BILL.eventDays * DAY],
    ['DELETE FROM pro_wait WHERE expires_at < ?1', t],
  ];
  const out = {};
  for (const [sql, arg] of lines) {
    const table = sql.split(' ')[2];
    try { const r = await env.DB.prepare(sql).bind(arg).run(); out[table] = (r && r.meta && r.meta.changes) || 0; }
    catch (e) { out[table] = null; }
  }
  return out;
}
