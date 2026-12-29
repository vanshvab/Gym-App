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
   - The month: what one account may spend on AI in a calendar month (UTC),
     every feature together, imports and photo checks included (Ivan, 24 Dec:
     «якщо 2 моделі, це $2, це максимум, тотал по моделях»): $1 at each
     provider and $2 in all (AI_MONTH_CLAUDE_USD, AI_MONTH_OPENAI_USD,
     AI_MONTH_USD). It replaces the daily $2 and the daily $1 for imports, and
     Ivan's "no limits on the light models" of 7 Dec. See aiSeat() below: the
     sum is checked in the same statement that writes the reservation.
   - The day's budget (AI_DAY_USD) is a SIGNAL since Ivan's rule of 7 Dec
     (nobody is refused for it); the hard stop is the breaker AI_DAY_USD_MAX,
     checked by aiRoom(). This file tells Ivan when the day reaches half of
     the signal, 80 % and all of it, when it reaches the breaker (once each a
     day), and when an account uses up its month (once a month), by
     letter to ALERT_EMAIL (default hello@overhuman.app, which forwards to
     him). The letter carries numbers and an opaque account id, nothing a
     person typed.
   - New accounts (younger than AI_NEW_DAYS, default 7 days) share one pool
     of AI_NEW_DAY_USD a day between all of them (default $5), on top of
     their own cap. Their spending does not count toward the breaker: a
     handful of fresh sign-ups each spending their own cap could otherwise
     switch AI off for everyone. When the pool is full only new accounts
     wait, and Ivan gets a letter. An account that has been here a week
     costs a week to make, so the breaker stays a breaker for a loop in our
     own code, not a switch anyone can reach with fresh accounts.

   - Reading an imported file (kind 'import': a file or program read, a
     column mapping) is outside the new-account pool above and has a pool of
     its own (AI_NEW_IMPORT_DAY_USD), so new people bringing their history in
     do not use up the others' AI. It counts in the account's month like
     everything else (Ivan, 24 Dec), and the bursts, the breaker, the size
     caps of worker/import-ai.js and the age rules (aiAsk) hold for it too.

   Everything is counted in ai_calls, the same ledger aiReserve() writes
   first, so twenty calls sent at once are ordered by the database and no
   more than the limit can pass. */

const num = (v, d) => { const n = parseFloat(v); return isFinite(n) && n >= 0 ? n : d; };

export function guardLimits(env) {
  return {
    perMin: num(env.AI_BURST_MIN, 10),
    /* calls of ONE job in a minute — a job id is the client's word, so it is capped */
    perJob: num(env.AI_BURST_JOB, 30),
    perHour: num(env.AI_BURST_HOUR, 120),
    /* one account in a calendar month: at each provider, and in all */
    monthUsd: num(env.AI_MONTH_USD, 2),
    monthClaudeUsd: num(env.AI_MONTH_CLAUDE_USD, 1),
    monthOpenaiUsd: num(env.AI_MONTH_OPENAI_USD, 1),
    /* speech (worker/voice.js), a UTC day: recordings of one account, of the owner while he checks it, and the neurons
       of Workers AI all of them together may use. 10 000 a day are free; the rest is left for whatever else uses them. */
    voiceDay: num(env.VOICE_DAY, 20),
    voiceOwnerDay: 100,
    voiceNeurons: num(env.VOICE_NEURONS_DAY, 8000),
    /* an account younger than this is new: its spending goes to the shared new-account pool */
    newDays: num(env.AI_NEW_DAYS, 7),
    newDayUsd: num(env.AI_NEW_DAY_USD, 5),
    /* Import reads of all new accounts together in 24 hours. Rationale, not a
       source: the dearest read (Haiku 5.5, worker/index.js AI_PRICE: 5 000
       tokens of text and 4 pictures in, 6 000 out) is about $0.0041, so $15
       is about 3 600 full reads a day, room for
       hundreds of new people bringing their history in on the same day. Only new accounts' imports wait when it is full. */
    newImportDayUsd: num(env.AI_NEW_IMPORT_DAY_USD, 15),
  };
}

/* ---------- the account's month ---------- */

/* The calendar month `t` falls in, in UTC: [from, next). UTC because the
   server must decide alone: a month read off the phone's clock or time zone
   could be started again by changing it. */
export function aiMonth(t) {
  const d = new Date(t), y = d.getUTCFullYear(), m = d.getUTCMonth();
  return { from: Date.UTC(y, m, 1), next: Date.UTC(y, m + 1, 1) };
}
/* Whose bill a model is on. */
export const aiVendor = model => (/^(gpt|chatgpt|o\d)/i.test(String(model || '')) ? 'openai'
  : /^@cf\//.test(String(model || '')) ? 'cloudflare' : /^azure-/.test(String(model || '')) ? 'azure' : 'claude');
const vendorCap = (G, vendor) => (vendor === 'openai' ? G.monthOpenaiUsd : G.monthClaudeUsd);   // the same $1 at any other

/* The three statements below add up one account's ledger rows of a month the
   same way (?1 user, ?2 from, ?3 next, ?4 vendor), written out whole so that
   test/worker-schema.test.js checks them against schema.sql. A row from
   before the vendor column is Claude's. */
/* Sums of small REALs: a call that lands exactly on the cap still fits. */
const EPS = 1e-9;

/* Writes the reservation of one call, if the month has room for it, and says
   whether it did. The room is checked INSIDE the INSERT: D1 runs one statement
   at a time, so of any number of calls sent at once each sees the
   reservations before it, and the sum cannot pass the cap. `row`: { id,
   user, kind, at, model, usd, tier, job, fresh }. */
export async function aiSeat(env, row) {
  const G = guardLimits(env), M = aiMonth(row.at), vendor = aiVendor(row.model);
  const r = await env.DB.prepare(
    `INSERT INTO ai_calls (id, user_id, kind, created_at, provider, model, tok_in, tok_out, usd, tier, job, fresh, vendor)
     SELECT ?5, ?1, ?6, ?7, 'reserved', ?8, 0, 0, ?9, ?10, ?11, ?12, ?4
       FROM (SELECT COALESCE(SUM(usd), 0) AS total,
                    COALESCE(SUM(CASE WHEN COALESCE(vendor, 'claude') = ?4 THEN usd ELSE 0 END), 0) AS own
               FROM ai_calls WHERE user_id = ?1 AND created_at >= ?2 AND created_at < ?3) AS m
      WHERE m.own + ?9 <= ?13 AND m.total + ?9 <= ?14`
  ).bind(row.user, M.from, M.next, vendor, row.id, row.kind, row.at, row.model || '', row.usd, row.tier, row.job, row.fresh,
    vendorCap(G, vendor) * (row.x || 1) + EPS, G.monthUsd * (row.x || 1) + EPS).run();
  return !!(r.meta && r.meta.changes === 1);
}
/* What Cloudflare asks for one neuron: $0.011 a thousand. */
export const NEURON_USD = 0.011 / 1000;
/* The seat of one recording (worker/voice.js): the account's month as above, and in the same statement its recordings
   of this UTC day and everybody's neurons of it. The day is UTC because Workers AI starts its allowance again then.
   null when the row was written, else { no: 'voice' | 'voiceall' | 'month', retry }. */
export async function aiVoiceSeat(env, row, owner) {
  const G = guardLimits(env), M = aiMonth(row.at), vendor = aiVendor(row.model), day = Math.floor(row.at / 86400e3) * 86400e3;
  const most = owner ? G.voiceOwnerDay : G.voiceDay, cf = vendor === 'cloudflare' ? row.usd : 0;
  const r = await env.DB.prepare(
    `INSERT INTO ai_calls (id, user_id, kind, created_at, provider, model, tok_in, tok_out, usd, tier, job, fresh, vendor)
     SELECT ?5, ?1, 'voice', ?6, 'reserved', ?7, 0, 0, ?8, ?9, NULL, ?10, ?4
       FROM (SELECT COALESCE(SUM(usd), 0) AS total,
                    COALESCE(SUM(CASE WHEN COALESCE(vendor, 'claude') = ?4 THEN usd ELSE 0 END), 0) AS own,
                    COALESCE(SUM(CASE WHEN kind = 'voice' AND created_at >= ?11 THEN 1 ELSE 0 END), 0) AS n
               FROM ai_calls WHERE user_id = ?1 AND created_at >= ?2 AND created_at < ?3) AS m,
            (SELECT COALESCE(SUM(usd), 0) AS usd FROM ai_calls WHERE vendor = 'cloudflare' AND created_at >= ?11) AS d
      WHERE m.own + ?8 <= ?12 AND m.total + ?8 <= ?13 AND m.n < ?14 AND (?15 = 0 OR d.usd + ?15 <= ?16)`
  ).bind(row.user, M.from, M.next, vendor, row.id, row.at, row.model, row.usd, row.tier, row.fresh, day,
    vendorCap(G, vendor) + EPS, G.monthUsd + EPS, most, cf, G.voiceNeurons * NEURON_USD + EPS).run();
  if (r.meta && r.meta.changes === 1) return null;
  const retry = Math.max(1000, day + 86400e3 - Date.now());
  const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM ai_calls WHERE user_id = ?1 AND kind = 'voice' AND created_at >= ?2").bind(row.user, day).first();
  if (((n && n.n) || 0) >= most) return { no: 'voice', retry };
  const d = await env.DB.prepare("SELECT COALESCE(SUM(usd), 0) AS usd FROM ai_calls WHERE vendor = 'cloudflare' AND created_at >= ?1").bind(day).first();
  if (cf && ((d && d.usd) || 0) + cf > G.voiceNeurons * NEURON_USD + EPS) {
    await ownerAlert(env, 'voicecap', 'Voice: our own ceiling for the day is reached',
      `Speech has used ${Math.round(((d && d.usd) || 0) / NEURON_USD)} neurons this UTC day, its ceiling is ${G.voiceNeurons} (VOICE_NEURONS_DAY). ` +
      'Until 00:00 UTC people type instead; every other feature is served.');
    return { no: 'voiceall', retry };
  }
  return aiMonthOver(env, row.user, row.at, row.model);
}
/* The same for a reservation moved to another model (the backup): the new
   price must fit beside everything else of the month the call began in. */
export async function aiSeatMove(env, row) {
  const G = guardLimits(env), M = aiMonth(row.at), vendor = aiVendor(row.model);
  const r = await env.DB.prepare(
    `UPDATE ai_calls SET usd = ?6, model = ?7, tier = ?8, vendor = ?4
      WHERE id = ?5 AND EXISTS (SELECT 1 FROM (SELECT COALESCE(SUM(usd), 0) AS total,
                    COALESCE(SUM(CASE WHEN COALESCE(vendor, 'claude') = ?4 THEN usd ELSE 0 END), 0) AS own
               FROM ai_calls WHERE user_id = ?1 AND created_at >= ?2 AND created_at < ?3 AND id != ?5) AS m
                     WHERE m.own + ?6 <= ?9 AND m.total + ?6 <= ?10)`
  ).bind(row.user, M.from, M.next, vendor, row.id, row.usd, row.model, row.tier, vendorCap(G, vendor) * (row.x || 1) + EPS, G.monthUsd * (row.x || 1) + EPS).run();
  return !!(r.meta && r.meta.changes === 1);
}
/* The refusal for a month without room: { no:'month', retry, left }. `left` is
   the whole percent of the month still unspent (0 when it is used up; more
   when only this call is too dear for what is left), `retry` the ms until the
   next month. Ivan hears of an account that used its month up, once a month. */
export async function aiMonthOver(env, user, at, model, x) {
  const G = guardLimits(env), M = aiMonth(at), vendor = aiVendor(model), k = x || 1, cap = vendorCap(G, vendor) * k;
  const s = await env.DB.prepare(
    `SELECT COALESCE(SUM(usd), 0) AS total,
            COALESCE(SUM(CASE WHEN COALESCE(vendor, 'claude') = ?4 THEN usd ELSE 0 END), 0) AS own
       FROM ai_calls WHERE user_id = ?1 AND created_at >= ?2 AND created_at < ?3`
  ).bind(user, M.from, M.next, vendor).first();
  const own = (s && s.own) || 0, total = (s && s.total) || 0;
  const part = (cap_, used) => (cap_ > 0 ? (cap_ - used) / cap_ : 0);
  const left = Math.max(0, Math.floor(100 * Math.min(part(cap, own), part(G.monthUsd * k, total))));
  if (!left) await ownerAlert(env, 'month:' + vendor + ':' + user, 'AI: one account used up its month',
    `Account ${user} has spent $${own.toFixed(4)} at ${vendor} (its cap is $${cap.toFixed(2)}) and $${total.toFixed(4)} in all ` +
    `(its cap is $${G.monthUsd.toFixed(2)}) this calendar month. Its AI calls wait for the next month; the app works on its rules. ` +
    `Few people get near this: if it happened within days, look for a loop or a stolen session.`, 'month');
  return { no: 'month', retry: Math.max(1000, M.next - Date.now()), left };
}

/* When an account was made (ms), from the session's row or the users table;
   0 when unknown: an account the ledger cannot place is treated as old. */
async function accountBorn(env, me) {
  if (me && typeof me.created_at === 'number') return me.created_at;
  const r = me && me.id ? await env.DB.prepare('SELECT created_at FROM users WHERE id = ?1').bind(me.id).first() : null;
  return (r && r.created_at) || 0;
}
/* True for an account younger than newDays. */
export async function aiNewAccount(env, me) {
  return (await accountBorn(env, me)) > Date.now() - guardLimits(env).newDays * 86400e3;
}
/* Which side of the breaker a ledger row is on (a: ai_calls, u: users joined
   on it, ?3 the cut-off: born after it is new). The side stamped at
   reservation (a.fresh) wins, so erasing an account (user_id 'erased')
   does not move its spending; a row from before the stamp is read by the
   account's age, and one whose account is gone counts as old. */
const FRESH_NEW = '(a.fresh = 1 OR (a.fresh IS NULL AND u.created_at > ?3))';

/* The spending of the last 24 hours, split by the age of the account that
   made it: { old, young, youngImp }. `old` is the breaker's own sum
   (aiRoom in worker/index.js refuses on it, aiBudgetWatch writes on it), so
   the refusal and the letter cannot disagree; it counts every kind. `young`
   is the new-account pool (imports are not part of it); `youngImp` the new
   accounts' imports, which have their own pool. */
export async function aiSpentByAge(env, exceptId) {
  const t = Date.now(), cut = t - guardLimits(env).newDays * 86400e3;
  const r = await env.DB.prepare(
    `SELECT COALESCE(SUM(CASE WHEN ${FRESH_NEW} THEN 0 ELSE a.usd END), 0) AS old,
            COALESCE(SUM(CASE WHEN ${FRESH_NEW} AND a.kind != 'import' THEN a.usd ELSE 0 END), 0) AS young,
            COALESCE(SUM(CASE WHEN ${FRESH_NEW} AND a.kind = 'import' THEN a.usd ELSE 0 END), 0) AS youngImp
       FROM ai_calls a LEFT JOIN users u ON u.id = a.user_id
      WHERE a.created_at > ?1 AND a.id != ?2`
  ).bind(t - 86400e3, exceptId || '', cut).first();
  return { old: (r && r.old) || 0, young: (r && r.young) || 0, youngImp: (r && r.youngImp) || 0 };
}

/* null to go ahead, or { no: 'burst' | 'breaker', retry } — why not, and how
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
   The account's month is not here: aiSeat() checks it as it writes. */
export async function aiGuard(env, me, own) {
  const G = guardLimits(env), t = Date.now();
  const oid = own && own.id || '';
  const one = own && !oid ? 1 : 0, mine = own ? (own.usd || 0) : 0;
  const rows = (await env.DB.prepare(
    `SELECT created_at, id, job FROM ai_calls WHERE user_id = ?1 AND created_at > ?2 AND id != ?3 ORDER BY created_at DESC`
  ).bind(me.id, t - 3600e3, oid).all()).results || [];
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
  /* A new account also has to fit in the pool all new accounts share;
     imports have a pool of their own. */
  if (await aiNewAccount(env, me)) {
    const s = await aiSpentByAge(env, oid);
    if (own && own.kind === 'import') {
      if (s.youngImp + mine < G.newImportDayUsd) return null;
      await ownerAlert(env, 'newimport', `AI: new accounts' imports reached the daily pool`,
        `Accounts younger than ${G.newDays} days have spent $${s.youngImp.toFixed(4)} on import reads in the last 24 hours, ` +
        `their shared pool ($${G.newImportDayUsd.toFixed(2)}, AI_NEW_IMPORT_DAY_USD). New accounts' imports wait; older accounts and every other AI feature are still served.`);
      return { no: 'breaker', retry: 3600 * 1000 };
    }
    if (s.young + mine >= G.newDayUsd) {
      await ownerAlert(env, 'newpool', `AI: new accounts reached their shared daily pool`,
        `Accounts younger than ${G.newDays} days have spent $${s.young.toFixed(4)} on AI in the last 24 hours, ` +
        `their shared pool ($${G.newDayUsd.toFixed(2)}, AI_NEW_DAY_USD). New accounts wait; older accounts are still served. ` +
        `Many new accounts spending at once: look for sign-ups made to use AI.`);
      return { no: 'breaker', retry: 3600 * 1000 };
    }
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
  /* the breaker reads what aiRoom reads: the spending of accounts past their first days */
  const old = maxUsd > 0 ? (await aiSpentByAge(env, '')).old : 0;
  for (const mark of BUDGET_MARKS) {
    if (spent < dayUsd * mark) continue;
    await ownerAlert(env, 'budget:' + mark, `AI: ${Math.round(mark * 100)} % of the day's budget spent`,
      `$${spent.toFixed(4)} of $${dayUsd.toFixed(2)} in the last 24 hours, ${s.n} calls.` +
      (mark >= 1 ? ' People are still served: this is a signal. Only the breaker ($' + (maxUsd > 0 ? maxUsd.toFixed(2) : '—') + ') stops AI calls.' : ''));
  }
  if (maxUsd > 0 && old >= maxUsd)
    await ownerAlert(env, 'breaker', `AI stopped by the breaker`,
      `$${old.toFixed(4)} by accounts older than ${guardLimits(env).newDays} days in the last 24 hours reached the breaker ($${maxUsd.toFixed(2)}). AI calls are refused and the app runs on its rules until spending rolls off. Most likely a loop in our code: check ai_calls.`);
}

/* One letter per key per UTC day (per 'month': per UTC month): the first
   INSERT wins, every later one finds the row and sends nothing. Never throws — an alert that fails must
   not fail the call it rode on. */
export async function ownerAlert(env, key, subject, text, per) {
  try {
    const k = key + ':' + new Date().toISOString().slice(0, per === 'month' ? 7 : 10);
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
