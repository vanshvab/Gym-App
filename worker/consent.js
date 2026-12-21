/* OVERHUMAN — consents the server keeps, so they hold on every device.

   Three decisions, each asked once with its own screen, each changeable in
   Settings (legal R3; GDPR Art. 9(2)(a) explicit consent for health data,
   Art. 7(1) able to show it; App Store 5.1.2(i) consent before personal data
   goes to a third-party AI):

     sync  the account keeps a copy of what the person records — training,
           weight and measurements, the food diary, supplements and
           medicines, the profile — so every device shows the same. Without
           it the server refuses to store the state (POST /api/state → 403
           consent.sync) and the data stays on the phone. Withdrawing it
           deletes the account's copy in the same batch.
     ai    AI features may send what they need (the rule's numbers and
           verdict, a typed supplement name, a label or program the person
           sends) to Anthropic, or DeepSeek as a fallback. Without it every
           aiAsk / aiAskImage answers {off:true, reason:'consent'} and the
           feature uses its rules and templates. The body-fat estimate needs
           this one too, and its own on top (bodyai).
     bodyai the body-fat estimate may send progress photos to Anthropic. The
           app asks on its own screen and every request carries consent:true;
           the first such request writes this record (worker/body-ai.js), so
           the server can show when it was given. A record withdrawn through
           POST /api/consents refuses the estimate until it is given again.
     plan  friends may see how much of the weekly plan the person has done
           (Ivan, 20 Dec: «Лише за згодою.»; worker/compete.js). Without it
           POST /api/compete/plan → 403 consent.plan; withdrawing it deletes
           every planned week the server holds, in the same batch.

   The record is the decision, when, and which version of the wording was
   shown (`v`), so a change in wording can ask again.

   Routes (session required):
     GET  /api/consents                          → {sync:{granted,at,v}|null, ai:…}
     POST /api/consents {kind, granted, v}       → {kind, granted, at, v}
   Errors are codes: consent.kind, consent.granted, consent.sync (state refused). */
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';

export const CONSENT_KINDS = ['sync', 'ai', 'bodyai', 'plan'];

export async function consentTables(env) {
  return once(env, 'consent', e => e.DB.prepare(`CREATE TABLE IF NOT EXISTS consents (
    user_id TEXT NOT NULL, kind TEXT NOT NULL, granted INTEGER NOT NULL, at INTEGER NOT NULL, v TEXT NOT NULL,
    PRIMARY KEY (user_id, kind))`).run());
}

/* True only for a consent given and not withdrawn. */
export async function consentGranted(env, userId, kind) {
  if (!userId) return false;
  await consentTables(env);
  const r = await env.DB.prepare('SELECT granted FROM consents WHERE user_id = ?1 AND kind = ?2').bind(userId, kind).first();
  return !!(r && r.granted);
}

/* Writes a consent the person gave inside a feature's own request, the first
   time only: an answer already on record (a withdrawal included) is kept. */
export async function consentNote(env, userId, kind, v) {
  if (!userId || CONSENT_KINDS.indexOf(kind) < 0) return;
  await consentTables(env);
  await env.DB.prepare('INSERT INTO consents (user_id, kind, granted, at, v) VALUES (?1, ?2, 1, ?3, ?4) ON CONFLICT(user_id, kind) DO NOTHING')
    .bind(userId, kind, Date.now(), String(v || '1').slice(0, 20)).run();
}

export async function consentRoute(env, me, p, method, body) {
  if (p !== 'consents') return null;
  await consentTables(env);
  if (method === 'GET') {
    const { results } = await env.DB.prepare('SELECT kind, granted, at, v FROM consents WHERE user_id = ?1').bind(me.id).all();
    const out = {};
    CONSENT_KINDS.forEach(k => { out[k] = null; });
    (results || []).forEach(r => { if (CONSENT_KINDS.indexOf(r.kind) >= 0) out[r.kind] = { granted: !!r.granted, at: r.at, v: r.v }; });
    return json(out);
  }
  body = body || {};
  const kind = String(body.kind || '');
  if (CONSENT_KINDS.indexOf(kind) < 0) return fail('consent.kind');
  if (typeof body.granted !== 'boolean') return fail('consent.granted');
  const v = String(body.v == null ? '1' : body.v).slice(0, 20) || '1', at = Date.now();
  const stmts = [env.DB.prepare(
    `INSERT INTO consents (user_id, kind, granted, at, v) VALUES (?1, ?2, ?3, ?4, ?5)
     ON CONFLICT(user_id, kind) DO UPDATE SET granted = excluded.granted, at = excluded.at, v = excluded.v`
  ).bind(me.id, kind, body.granted ? 1 : 0, at, v)];
  /* Withdrawing the sync consent takes the account's copy with it, at once:
     a consent withdrawn while the data stays would be a word, not a choice. */
  if (kind === 'sync' && !body.granted) stmts.push(
    env.DB.prepare('DELETE FROM user_state_parts WHERE user_id = ?1').bind(me.id),
    env.DB.prepare('DELETE FROM user_state_rev WHERE user_id = ?1').bind(me.id),
    env.DB.prepare('DELETE FROM user_state WHERE user_id = ?1').bind(me.id));
  /* The weekly plan friends saw goes with its consent (worker/compete.js). */
  if (kind === 'plan' && !body.granted) {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS compete_plan (
      user_id TEXT NOT NULL, week TEXT NOT NULL, sets INTEGER NOT NULL, sessions INTEGER NOT NULL, at INTEGER NOT NULL,
      PRIMARY KEY (user_id, week))`).run();
    stmts.push(env.DB.prepare('DELETE FROM compete_plan WHERE user_id = ?1').bind(me.id));
  }
  await env.DB.batch(stmts);
  return json({ kind, granted: body.granted, at, v });
}
