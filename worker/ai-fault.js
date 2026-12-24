/* When Claude says no to US, not to the question.

   Production, 9–15 Dec 2026: from 9 Dec 11:22 UTC no Claude call was settled.
   Every swap, draft, weekly and label call sat in ai_calls as
   provider='reserved' for ever, and the body-fat estimate answered "the
   estimate service did not answer". Nobody was told why, because the
   Worker treated any 4xx as "our request was bad" and said nothing more.

   This file reads Anthropic's own error reply — the documented JSON error
   shape, {type:'error', error:{type, message}} with the HTTP status
   (https://platform.claude.com/docs/en/api/errors) — and decides which of
   three things it was:

     key      the account behind AI_IMPORT_KEY cannot be used, for one of
              three causes, each named in the owner's letter with what to do:
                limit   «spend limit reached» — 400 invalid_request_error
                        "You have reached your specified API usage limits.
                        You will regain access on …" (the org's monthly spend
                        limit; the real cause of 8–9 Dec 2026)
                credit  «no credits» — 400 invalid_request_error "Your credit
                        balance is too low …", or 402 billing_error
                auth    «key revoked or invalid» — 401 authentication_error,
                        403 permission_error
              The letter goes once a UTC day (ownerAlert, worker/ai-guard.js)
              with the cause, the type, the status and since when. The app
              hears 'provider' and shows its existing "the service did not
              answer" text.
     busy     429 rate_limit_error, 529 overloaded_error, any 5xx: the
              provider having a bad minute. Logged, never a letter.
     request  any other 4xx: our request. Logged.

   What is read and logged is the status and the error TYPE, never the key,
   never the prompt, never a picture; the provider's message is read only to
   see whether it is about credit and is not kept.

   The sweep (aiSweep) is the other half of the same incident: a reservation
   is written before a call is made (aiReserve, worker/index.js) and must be
   settled or released after. One that is still 'reserved' an hour later was
   left by a path that did neither — or by an isolate stopped mid-call — and
   nobody knows whether it was billed. The cron closes it. */
import { ownerAlert } from './ai-guard.js';

/* A reservation older than this is not a call still running: every AI call
   gives up after at most 25 s (AI_IMG_TIMEOUT), the body-fat estimate after
   its whole budget (BODYAI.budget, under a minute). */
export const AI_STALE_MS = 3600 * 1000;

/* Two 400 invalid_request_errors are about the account, not the request,
   and only their message tells them apart:
     "You have reached your specified API usage limits. You will regain
      access on 2027-01-01 at 00:00 UTC."                   the spend limit
     "Your credit balance is too low to access the Anthropic API. Please go
      to Plans & Billing to upgrade or purchase credits."   the credit */
const LIMIT = /usage limit|spend(ing)? limit/i;
const CREDIT = /credit balance/i;

/* What each cause is called in the letter, and what to do about it. */
export const AI_KEY_CAUSE = {
  limit:  { say: 'spend limit reached', todo: 'Raise the organization\'s spend limit in the Claude Console → Settings → Limits (or wait for the date the API names).' },
  credit: { say: 'no credits', todo: 'Add credits in the Claude Console → Settings → Billing.' },
  auth:   { say: 'key revoked or invalid', todo: 'Create a key in the Claude Console → API keys and replace the secret AI_IMPORT_KEY in Cloudflare (wrangler secret put AI_IMPORT_KEY).' },
};

/* The fault in one non-ok reply:
   { status, type, cls: 'key'|'busy'|'request', cause: 'limit'|'credit'|'auth'|'' }.
   `body` is the parsed JSON, or null when the reply was not JSON. */
export function aiFault(status, body) {
  const e = body && typeof body === 'object' && body.error && typeof body.error === 'object' ? body.error : {};
  const raw = typeof e.type === 'string' && /^[a-z_]{1,40}$/.test(e.type) ? e.type : '';
  const msg = typeof e.message === 'string' ? e.message : '';
  const cause = LIMIT.test(msg) ? 'limit'
    : status === 402 || raw === 'billing_error' || CREDIT.test(msg) ? 'credit'
    : status === 401 || status === 403 || raw === 'authentication_error' || raw === 'permission_error' ? 'auth' : '';
  const type = raw || 'http_' + status;
  const busy = !cause && (status === 429 || status >= 500);
  return { status, type, cls: cause ? 'key' : busy ? 'busy' : 'request', cause };
}

/* Reads the reply's body (it may be empty or not JSON) and returns its fault. */
export async function aiFaultOf(res) {
  let body = null;
  try { body = await res.json(); } catch (e) {}
  return aiFault(res.status, body);
}

/* One line for wrangler tail: which provider, which code, the status, the
   type and the feature. Nothing a person sent. */
export function aiFaultLog(provider, f, kind) {
  console.log('ai.' + (f.cls === 'key' ? 'key.' + f.cause : f.cls === 'busy' ? 'busy' : 'refused') + ' ' + provider + ' ' + f.status + ' ' + f.type + ' ' + (kind || ''));
}

/* Since when the key has been failing is one row, kept until a call with
   it answers again: owner_alerts, k = 'aikey-since:<provider>'. */
const sinceKey = p => 'aikey-since:' + p;
/* This isolate saw the key fail (or has not yet seen it work): the next
   answer clears the row. One write per isolate while all is well. */
const DIRTY = Object.create(null);

/* A key, permission or credit fault: the log line, the first time noted,
   and the owner's letter — once a UTC day. Never throws: telling the owner
   must not fail the call it rode on. */
export async function aiKeyAlarm(env, provider, f, kind) {
  aiFaultLog(provider, f, kind);
  if (f.cls !== 'key') return false;
  DIRTY[provider] = true;
  try {
    const t = Date.now();
    await env.DB.prepare('INSERT OR IGNORE INTO owner_alerts (k, at) VALUES (?1, ?2)').bind(sinceKey(provider), t).run();
    const row = await env.DB.prepare('SELECT at FROM owner_alerts WHERE k = ?1').bind(sinceKey(provider)).first();
    const since = new Date((row && row.at) || t).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
    const name = provider === 'claude' ? 'Claude' : provider;
    const c = AI_KEY_CAUSE[f.cause] || AI_KEY_CAUSE.auth;
    return await ownerAlert(env, 'aikey:' + provider, `${name} API: ${c.say}`,
      `${name} API key is failing: ${c.say} (${f.type}, ${f.status}), since ${since}.\n\n` +
      `What to do: ${c.todo}\n\n` +
      `Until then every call to ${name} is refused; the app shows "the service did not answer" and falls back to its rules. ` +
      `Last seen on: ${kind || 'a call'}.`);
  } catch (e) {
    console.log('ai.key alarm failed', e && e.name);
    return false;
  }
}

/* A call with this provider's key answered: the outage, if one was noted,
   is over, and the next one starts its own "since". */
export async function aiKeyOk(env, provider) {
  if (DIRTY[provider] === false) return;
  try {
    await env.DB.prepare('DELETE FROM owner_alerts WHERE k = ?1').bind(sinceKey(provider)).run();
    DIRTY[provider] = false;
  } catch (e) {}
}

/* The sweep: every reservation still 'reserved' after AI_STALE_MS is closed at
   its estimate and keeps counting in the account's month, as a call cut at our
   deadline does: every path that knows a call was not billed releases it
   itself, so what is left was most likely sent. 'failed': not on the strong
   allowance. Returns how many. */
export async function aiSweep(env, now) {
  const t = now || Date.now();
  const r = await env.DB.prepare("UPDATE ai_calls SET provider = COALESCE(vendor, 'claude'), tier = 'failed' WHERE provider = 'reserved' AND created_at < ?1").bind(t - AI_STALE_MS).run();
  const n = (r && r.meta && r.meta.changes) || 0;
  if (n) console.log('ai.sweep closed ' + n + ' stale reservations, counted at their estimate');
  return n;
}
