/* Abuse protection for the AI calls — the part that stays whatever the
   per-person allowances are (those belong to the AI features and may be
   lifted entirely on the cheap models). It answers one question for every
   call, on every model, before any money is spent: is this a person using
   the app, or a script?

   - A session is required before anything here runs (the routes refuse
     without one: 401), so a call always has an account behind it.
   - Bursts: more than AI_BURST_MIN calls in a minute or AI_BURST_HOUR in an
     hour from one account. A person reading explanations taps a few a
     minute; the defaults (10 and 120) are far past that and far short of a
     loop. A cached answer never reaches this check, so asking the same
     thing again costs nothing and counts nothing.
   - Share: one account may not spend more than AI_USER_DAY_USD in 24 hours
     (default $2, never below USER_DAY_USD_FLOOR, $1). That is hundreds of
     label scans or table reads on Haiku/DeepSeek — no person gets near it;
     it only stops one runaway client or a stolen session. In money, not in
     calls, so it scales with the model. It does NOT depend on AI_DAY_USD:
     a quarter of the signal budget ($0.125 of $0.50) was a wall a person
     hit after a few imports (Ivan, 7 Dec: no limits on the cheap models).
   - The day's budget (AI_DAY_USD) is a SIGNAL since Ivan's rule of 7 Dec
     (nobody is refused for it); the hard stop is the breaker AI_DAY_USD_MAX,
     checked by aiRoom(). This file tells Ivan when the day reaches half of
     the signal, 80 % and all of it, when it reaches the breaker, and when an
     account hits its cap — once each a day, by
     letter to ALERT_EMAIL (default hello@overhuman.app, which forwards to
     him). The letter carries numbers and an opaque account id, nothing a
     person typed.

   Everything is counted in ai_calls, the same ledger aiReserve() writes
   first, so twenty calls sent at once are ordered by the database and no
   more than the limit can pass. */

const num = (v, d) => { const n = parseFloat(v); return isFinite(n) && n >= 0 ? n : d; };

/* The per-account cap never goes under this, whatever the variable says:
   below ~$1 a day the cap stops being about abuse and starts refusing people. */
export const USER_DAY_USD_FLOOR = 1;

export function guardLimits(env) {
  return {
    perMin: num(env.AI_BURST_MIN, 10),
    /* calls of ONE job in a minute — a job id is the client's word, so it is capped */
    perJob: num(env.AI_BURST_JOB, 30),
    perHour: num(env.AI_BURST_HOUR, 120),
    userDayUsd: Math.max(USER_DAY_USD_FLOOR, num(env.AI_USER_DAY_USD, 2)),
  };
}

/* null to go ahead, or { no: 'burst' | 'share', retry } — why not, and how
   many ms until this account may ask again. `own` is the reservation already
   written for this call ({ id, usd }); it is left out of the counts (by id;
   without one, one call is taken off).
   The refusal and its wait come from ONE reading of the account's calls.
   They used to come from two: aiGuard counted and refused, then index.js
   counted the minute again to pick the wait — and in between a refused
   sibling released its reservation (a long PDF reads three parts at once) or
   a call aged out of the minute, the second count came out at the limit, and
   a person refused for a minute was told to wait an hour (11 Dec).
   The wait is exact: a window frees when the call that put it at its limit
   leaves it, not a whole minute or hour later.
   The fourth argument (the day's signal budget, which index.js still passes)
   is ignored on purpose: the cap is the account's own, see above. */
export async function aiGuard(env, me, own) {
  const G = guardLimits(env), t = Date.now();
  const oid = own && own.id || '';
  const one = own && !oid ? 1 : 0, mine = own ? (own.usd || 0) : 0;
  const rows = (await env.DB.prepare(
    `SELECT created_at, id, job FROM ai_calls WHERE user_id = ?1 AND created_at > ?2 AND id != ?3 ORDER BY created_at DESC`
  ).bind(me.id, t - 3600e3, oid).all()).results || [];
  const r = await env.DB.prepare(
    'SELECT COALESCE(SUM(usd), 0) AS usd FROM ai_calls WHERE user_id = ?1 AND created_at > ?2'
  ).bind(me.id, t - 86400e3).first();
  /* rows: the account's other calls in the last hour, newest first */
  const inHour = rows.length - one;
  /* a window of `span` ms holding `limit` calls frees when the limit-th
     newest of them leaves it */
  const frees = (list, limit, span) => Math.max(1000, (list[limit - 1 + one] ? list[limit - 1 + one].created_at : t) + span - t);
  /* The minute counts REQUESTS: the parts of one job (one PDF read in parts,
     own.job) are one request, so a long document does not wait a minute
     between its rounds (Ivan, 12 Dec). A part of a job already in the minute
     adds nothing; a job of its own is capped at perJob calls a minute. The
     hour, the day and the money count every call, as before. */
  const minute = rows.filter(x => x.created_at > t - 60e3);
  const seen = new Set(), reqs = [];
  minute.forEach(x => { const k = x.job || x.id; if (!seen.has(k)) { seen.add(k); reqs.push(x); } });
  const joins = !!(own && own.job && seen.has(own.job));
  let wait = 0;
  if (!joins && reqs.length - one >= G.perMin) wait = Math.max(wait, frees(reqs, G.perMin, 60e3));
  if (joins) {
    const mine = minute.filter(x => x.job === own.job);
    if (mine.length >= G.perJob) wait = Math.max(wait, Math.max(1000, mine[G.perJob - 1].created_at + 60e3 - t));
  }
  if (inHour >= G.perHour) wait = Math.max(wait, frees(rows, G.perHour, 3600e3));
  if (wait) return { no: 'burst', retry: wait };
  if ((r.usd || 0) - mine >= G.userDayUsd) {
    await ownerAlert(env, 'share:' + me.id, `AI: one account reached its daily cap`,
      `Account ${me.id} has spent $${(r.usd || 0).toFixed(4)} on AI in the last 24 hours, ` +
      `its cap ($${G.userDayUsd.toFixed(2)}, AI_USER_DAY_USD). Its further calls are refused until the 24 hours roll on. ` +
      `No person gets near this: look for a loop or a stolen session.`);
    return { no: 'share', retry: 24 * 3600 * 1000 };
  }
  return null;
}

/* After a call is settled: has the day's spending crossed a mark? */
export const BUDGET_MARKS = [0.5, 0.8, 1];
export async function aiBudgetWatch(env, dayUsd, maxUsd) {
  if (!(dayUsd > 0)) return;
  const s = await env.DB.prepare('SELECT COALESCE(SUM(usd), 0) AS usd, COUNT(*) AS n FROM ai_calls WHERE created_at > ?1')
    .bind(Date.now() - 86400e3).first();
  const spent = (s && s.usd) || 0;
  for (const mark of BUDGET_MARKS) {
    if (spent < dayUsd * mark) continue;
    await ownerAlert(env, 'budget:' + mark, `AI: ${Math.round(mark * 100)} % of the day's budget spent`,
      `$${spent.toFixed(4)} of $${dayUsd.toFixed(2)} in the last 24 hours, ${s.n} calls.` +
      (mark >= 1 ? ' People are still served: this is a signal. Only the breaker ($' + (maxUsd > 0 ? maxUsd.toFixed(2) : '—') + ') stops AI calls.' : ''));
  }
  if (maxUsd > 0 && spent >= maxUsd)
    await ownerAlert(env, 'breaker', `AI stopped by the breaker`,
      `$${spent.toFixed(4)} in the last 24 hours reached the breaker ($${maxUsd.toFixed(2)}). AI calls are refused and the app runs on its rules until spending rolls off. Most likely a loop in our code: check ai_calls.`);
}

/* One letter per key per UTC day: the first INSERT wins, every later one
   finds the row and sends nothing. Never throws — an alert that fails must
   not fail the call it rode on. */
export async function ownerAlert(env, key, subject, text) {
  try {
    const k = key + ':' + new Date().toISOString().slice(0, 10);
    const r = await env.DB.prepare('INSERT OR IGNORE INTO owner_alerts (k, at) VALUES (?1, ?2)').bind(k, Date.now()).run();
    if (!r.meta || r.meta.changes !== 1) return false;
    if (!env.RESEND_API_KEY) { console.log('owner alert (no RESEND_API_KEY):', subject); return false; }
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(10000),
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: env.MAIL_FROM || 'OVERHUMAN <onboarding@resend.dev>',
        to: [env.ALERT_EMAIL || 'hello@overhuman.app'],
        subject: 'OVERHUMAN · ' + subject, text,
      }),
    });
    if (!res.ok) console.log('owner alert not sent', res.status);
    return res.ok;
  } catch (e) {
    console.log('owner alert failed', e && e.name);
    return false;
  }
}
