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
     admin_access   the owner's access log, ADMIN.logDays (12 months,
                    worker/admin.js).
     supp_plans     the names and times of a supplement reminder are kept while
                    it is on; one that is off holds none (worker/push.js). */
import { AGE } from './age.js';
import { COMPETE_BACK_DAYS } from './compete.js';
import { MOD } from './moderation.js';
import { ADMIN } from './admin.js';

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
    ['DELETE FROM admin_access WHERE at < ?1', t - ADMIN.logDays * DAY],
    ['DELETE FROM admin_daily WHERE at < ?1', t - ADMIN.dailyDays * DAY],
  ];
  const out = {};
  for (const [sql, arg] of lines) {
    const table = sql.split(' ')[2];
    try { const r = await env.DB.prepare(sql).bind(arg).run(); out[table] = (r && r.meta && r.meta.changes) || 0; }
    catch (e) { out[table] = null; }
  }
  try { await env.DB.prepare("UPDATE supp_plans SET items = '[]', sent = '{}' WHERE on_ = 0 AND items <> '[]'").run(); } catch (e) {}
  return out;
}
