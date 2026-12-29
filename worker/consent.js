/* OVERHUMAN — consents the server keeps, so they hold on every device.

   Four decisions, each asked once with its own screen, each changeable in
   Settings (legal R3; GDPR Art. 9(2)(a) explicit consent for health data,
   Art. 7(1) able to show it; App Store 5.1.2(i) consent before personal data
   goes to a third-party AI):

     sync  the account keeps a copy of what the person records — every
           kind of it is named in the question itself, from
           public/js/domain/copy-list.js — so every device shows the same. Without
           it the server refuses to store the state (POST /api/state → 403
           consent.sync) and the data stays on the phone. Withdrawing it
           deletes the account's copy in the same batch.
     ai    AI features may send what they need (the rule's numbers and
           verdict, a typed supplement name, a label or program the person
           sends) to Anthropic, and to no one else. Without it every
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

     ai.<feature>  one AI feature turned off on its own while `ai` stays on
           (Ivan, 20 Dec: «Так само і AI, доступи до AI мають бути… все дуже
           зручно і якісно розбито»; Settings › Access › AI). One per kind
           aiAsk / aiAskImage are called with: explain, weekly, swap, draft,
           label, supp, import. meal and voice are the other way round: no
           record is a no, each has its question first (AI_ASKED), and voice
           goes to Whisper on Cloudflare, not to Anthropic. No record is the default, allowed, as before;
           a record with granted 0 makes that feature answer {off, reason:
           'consent'} and nothing of it leaves (worker/index.js aiAsk). The
           phone keeps the decision stamped in ST.settings.aiFeat and mirrors
           it here, so the refusal holds on the server too. GET lists these
           only when one is on record.

     cycle  the menstrual cycle and "How's the day" answers are kept with the
           account's copy too. They are special-category health data (GDPR
           Art. 9), so they have this explicit consent of their own, asked
           separately from sync (Ivan, 20 Dec, with the coordinator: «Ну, це
           звучить розумно», on condition of a separate yes). Without it the
           phone keeps them to itself, and the server applies the current
           answer to every sync: whatever a device sends, the cycle is taken
           out before the state is stored (cycleCut), the rest of it is kept,
           and the reply names what was left out ({left:['cycle']}). A copy is
           handed out by the same rule (readState in worker/index.js).
           Withdrawing it takes the cycle out of the account's copy in the
           same batch.

     safety  the person read the safety screen before the first workout
           (ui/safety.js): the version of its words and when. A record, not
           a condition: nothing is refused for lack of it.

   The record is the decision, when, and which version of the wording was
   shown (`v`), so a change in wording can ask again.

   Routes (session required):
     GET  /api/consents                          → {sync:{granted,at,v}|null, ai:…}
     GET  /api/consents?log=1                    → {log:[{kind,granted,at,v}…]} every answer since 29 Dec 2026, oldest first
     POST /api/consents {kind, granted, v}       → {kind, granted, at, v}
   Errors are codes: consent.kind, consent.granted, consent.sync (state refused), consent.state (a state that cannot be read). */
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';
import { profileTables } from './profile.js';

export const CONSENT_KINDS = ['sync', 'ai', 'bodyai', 'plan', 'cycle', 'gear', 'safety'];
/* The AI features that can be turned off one by one: the `kind` aiAsk is called with. */
export const AI_FEATS = ['explain', 'weekly', 'swap', 'draft', 'label', 'meal', 'voice', 'import'];
/* Off until the person has said yes to it, not on until a no: asked by its own question at its first use.
   Its number is the wording a yes has to be for (public/js/data/ai-feat.js AI_ASKED_V): an older yes named other recipients. */
const AI_ASKED_V = { meal: 2, voice: 2 };
const AI_FEAT_KINDS = AI_FEATS.map(k => 'ai.' + k);
const knownKind = k => CONSENT_KINDS.indexOf(k) >= 0 || AI_FEAT_KINDS.indexOf(k) >= 0;

/* ---------- the cycle in a stored or arriving state ----------
   A state is JSON, or gzip in base64 (data/sync.js syncPack). */
const STATE_PART = 1500000;            // the same slice worker/index.js writes the copy in
export async function stateText(enc, data) {
  if (enc !== 'gzip64') return String(data || '');
  const bin = atob(String(data || '')), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
async function stateGzip64(text) {
  const buf = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  const b = new Uint8Array(buf); let bin = '';
  for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(bin);
}
/* Where a state can hold the cycle — every place, listed once:
     cycle     the records themselves and the two stamped answers (core/private.js);
     gone      tombstones: 'cyc:<first day>' and 'cycday:<day>' carry the date in the key;
     stamps    when a field, a list or a record was last changed ('cycle.…', 'pick:cycle.…', 'rec:cyc…');
     synclog   the sync's journal: which list was put back or held, and which days (data/sync.js syncNote);
     phlog     the phase's journal: free words beside a time — a line that names a cycle list goes;
     food.checkins[].why 'water'  the check-in was held for the water of the days around a period
               (domain/nutrition.js, cycIsWaterDay), so it dates one: the check-in stays, its reason goes;
     food.plan.last 'water', food.plan.days  the same reason, and the days the plan was measured over,
               which is the length of her cycle when it is not the common 28, 21 or 14 (loopWindow).
   The marks on the charts and the forecast are computed on the phone each time and
   stored nowhere. test/cycle-consent-sync.test.js holds the list
   against SYNC_GONE, SYNC_HISTORY, SYNC_DECISIONS and SYNC_PICKS of data/sync.js. */
const CYC_GONE = /^cyc(day)?:/;
const CYC_STAMP = /^(pick:|rec:)?cyc(le|day)?[.:]/;
const CYC_LINE = /period first days|cycle days|\bcyc(day|le)?[:.]/;
const COMMON_WINDOW = [28, 21, 14];   // DIET.LOOP: window, a week at a time down to minWindow
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
/* An empty answer: null, '', [], {} and an object of nothing but those. The blank
   state carries cycle:{has:null,ask:null,periods:[],days:[]}, which says nothing. */
const saysNothing = v => v == null || v === '' || (typeof v === 'object' && Object.values(v).every(saysNothing));
/* Takes the cycle out of a parsed state, in place; true when there was any. */
export function cycleCut(o) {
  if (!isObj(o)) return false;
  let cut = false;
  if ('cycle' in o && !saysNothing(o.cycle)) { delete o.cycle; cut = true; }
  [['gone', CYC_GONE], ['stamps', CYC_STAMP]].forEach(([f, re]) => {
    if (isObj(o[f])) Object.keys(o[f]).forEach(k => { if (re.test(k)) { delete o[f][k]; cut = true; } });
  });
  ['synclog', 'phlog'].forEach(f => {
    if (!Array.isArray(o[f])) return;
    const kept = o[f].filter(e => !CYC_LINE.test(JSON.stringify(e) || ''));
    if (kept.length !== o[f].length) { o[f] = kept; cut = true; }
  });
  const f = isObj(o.food) ? o.food : {};
  (Array.isArray(f.checkins) ? f.checkins : []).forEach(c => { if (isObj(c) && c.why === 'water') { delete c.why; cut = true; } });
  if (isObj(f.plan)) {
    if (f.plan.last === 'water') { f.plan.last = null; cut = true; }
    if (f.plan.days != null && COMMON_WINDOW.indexOf(f.plan.days) < 0 && !(isObj(o.profile) && o.profile.sex === 'm')) { delete f.plan.days; cut = true; }
  }
  return cut;
}
/* A stored or arriving state without the cycle: {cut, data}. `data` is the same
   text when there was nothing to take out. null: the state cannot be read. */
export const withoutCycle = (enc, data) => withoutPart(cycleCut, enc, data);
async function withoutPart(cut, enc, data) {
  let o;
  try { o = JSON.parse(await stateText(enc, data)); } catch { return null; }
  if (!cut(o)) return { cut: false, data };
  const text = JSON.stringify(o);
  return { cut: true, data: enc === 'gzip64' ? await stateGzip64(text) : text };
}
/* The statements that write the account's copy again without the cycle, as
   a new revision claimed like any push (worker/index.js writeState), or none
   when the copy holds nothing of it. */
const dropCycleStmts = (env, userId) => cutStmts(env, userId, cycleCut);
async function cutStmts(env, userId, cut) {
  const meta = await env.DB.prepare('SELECT rev, enc FROM user_state WHERE user_id = ?1').bind(userId).first();
  if (!meta) return [];
  const rows = await env.DB.prepare('SELECT data FROM user_state_parts WHERE user_id = ?1 ORDER BY part').bind(userId).all();
  const w = await withoutPart(cut, meta.enc, (rows.results || []).map(r => r.data).join(''));
  if (!w || !w.cut) return [];
  const data = w.data, parts = [];
  for (let i = 0; i < data.length; i += STATE_PART) parts.push(data.slice(i, i + STATE_PART));
  const rev = meta.rev + 1, at = Date.now();
  return [
    env.DB.prepare('INSERT INTO user_state_rev (user_id, rev, at) VALUES (?1,?2,?3)').bind(userId, rev, at),
    env.DB.prepare('DELETE FROM user_state_parts WHERE user_id = ?1').bind(userId),
    ...parts.map((d, i) => env.DB.prepare('INSERT INTO user_state_parts (user_id, part, data) VALUES (?1,?2,?3)').bind(userId, i, d)),
    env.DB.prepare('UPDATE user_state SET rev = ?2, parts = ?3, bytes = ?4, updated_at = ?5 WHERE user_id = ?1').bind(userId, rev, parts.length, data.length, at),
    env.DB.prepare('DELETE FROM user_state_rev WHERE user_id = ?1 AND rev < ?2').bind(userId, rev),
  ];
}
/* Takes a part out of the account's copy: `cut(state)` changes it in place and says whether it did. A state that is
   written meanwhile is read again. Throws when three tries all lost the race: the caller tries later. */
export async function stateCut(env, userId, cut) {
  for (let tries = 0; ; tries++) {
    const stmts = await cutStmts(env, userId, cut);
    if (!stmts.length) return false;
    try { await env.DB.batch(stmts); return true; } catch (e) { if (tries >= 2) throw e; }
  }
}
const dropCopyStmts = (env, userId) => [
  env.DB.prepare('DELETE FROM user_state_parts WHERE user_id = ?1').bind(userId),
  env.DB.prepare('DELETE FROM user_state_rev WHERE user_id = ?1').bind(userId),
  env.DB.prepare('DELETE FROM user_state WHERE user_id = ?1').bind(userId),
];
/* After a state was stored: an answer changed while it was being written applies to it too. */
export async function consentSettle(env, userId, had) {
  if (!(await consentGranted(env, userId, 'sync'))) { await env.DB.batch(dropCopyStmts(env, userId)); return; }
  if (!had.cycle || await consentGranted(env, userId, 'cycle')) return;
  for (let tries = 0; tries < 3; tries++) {
    const stmts = await dropCycleStmts(env, userId);
    if (!stmts.length) return;
    try { await env.DB.batch(stmts); return; } catch (e) { /* another device wrote in between: once more on its copy */ }
  }
}

export async function consentTables(env) {
  return once(env, 'consent', e => e.DB.batch([
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS consents (
    user_id TEXT NOT NULL, kind TEXT NOT NULL, granted INTEGER NOT NULL, at INTEGER NOT NULL, v TEXT NOT NULL,
    PRIMARY KEY (user_id, kind))`),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS consent_log (
    user_id TEXT NOT NULL, kind TEXT NOT NULL, granted INTEGER NOT NULL, at INTEGER NOT NULL, v TEXT NOT NULL)`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_consent_log_user ON consent_log(user_id, kind, at)'),
  ]));
}

/* The journal (GDPR Art. 7(1): able to show that a consent stood on a given
   day). `consents` holds only the latest answer, so a yes that was later
   withdrawn, or given again under new wording, left no trace. Every answer is
   also written here, in the same batch as the answer itself, and nothing ever
   changes a row: the same four facts as the record, nothing more. Read by
   nobody but the person (GET /api/consents?log=1) and erased with the account
   (worker/account.js ERASE). Answers given before 29 Dec 2026 are not in it. */
const logStmt = (env, userId, kind, granted, at, v) =>
  env.DB.prepare('INSERT INTO consent_log (user_id, kind, granted, at, v) VALUES (?1, ?2, ?3, ?4, ?5)').bind(userId, kind, granted ? 1 : 0, at, v);

/* True only for a consent given and not withdrawn. */
export async function consentGranted(env, userId, kind) {
  if (!userId) return false;
  await consentTables(env);
  const r = await env.DB.prepare('SELECT granted FROM consents WHERE user_id = ?1 AND kind = ?2').bind(userId, kind).first();
  return !!(r && r.granted);
}

/* True only for a no on record: a question never answered is not one. */
export async function consentRefused(env, userId, kind) {
  await consentTables(env);
  const r = await env.DB.prepare('SELECT granted FROM consents WHERE user_id = ?1 AND kind = ?2').bind(userId, kind).first();
  return !!(r && !r.granted);
}

/* True when this one AI feature was turned off and not turned on again; one of AI_ASKED also when it was never allowed. */
export async function aiFeatOff(env, userId, kind) {
  if (!userId || AI_FEATS.indexOf(kind) < 0) return false;
  await consentTables(env);
  const r = await env.DB.prepare('SELECT granted, v FROM consents WHERE user_id = ?1 AND kind = ?2').bind(userId, 'ai.' + kind).first();
  return AI_ASKED_V[kind] ? !(r && r.granted && +r.v >= AI_ASKED_V[kind]) : !!(r && !r.granted);
}

/* Writes a consent the person gave inside a feature's own request, the first
   time only: an answer already on record (a withdrawal included) is kept. */
export async function consentNote(env, userId, kind, v) {
  if (!userId || CONSENT_KINDS.indexOf(kind) < 0) return;
  await consentTables(env);
  const at = Date.now(), ver = String(v || '1').slice(0, 20);
  /* the journal line first, and only when there is no answer yet: the same condition the record itself is written on */
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO consent_log (user_id, kind, granted, at, v) SELECT ?1, ?2, 1, ?3, ?4
      WHERE NOT EXISTS (SELECT 1 FROM consents WHERE user_id = ?1 AND kind = ?2)`).bind(userId, kind, at, ver),
    env.DB.prepare('INSERT INTO consents (user_id, kind, granted, at, v) VALUES (?1, ?2, 1, ?3, ?4) ON CONFLICT(user_id, kind) DO NOTHING')
      .bind(userId, kind, at, ver),
  ]);
}

export async function consentRoute(env, me, p, method, body, q) {
  if (p !== 'consents') return null;
  await consentTables(env);
  if (method === 'GET' && q && q.log) {
    const { results } = await env.DB.prepare('SELECT kind, granted, at, v FROM consent_log WHERE user_id = ?1 ORDER BY at, rowid').bind(me.id).all();
    return json({ log: (results || []).map(r => ({ kind: r.kind, granted: !!r.granted, at: r.at, v: r.v })) });
  }
  if (method === 'GET') {
    const { results } = await env.DB.prepare('SELECT kind, granted, at, v FROM consents WHERE user_id = ?1').bind(me.id).all();
    const out = {};
    CONSENT_KINDS.forEach(k => { out[k] = null; });
    (results || []).forEach(r => { if (knownKind(r.kind)) out[r.kind] = { granted: !!r.granted, at: r.at, v: r.v }; });
    return json(out);
  }
  body = body || {};
  const kind = String(body.kind || '');
  if (!knownKind(kind)) return fail('consent.kind');
  if (typeof body.granted !== 'boolean') return fail('consent.granted');
  const v = String(body.v == null ? '1' : body.v).slice(0, 20) || '1', at = Date.now();
  const stmts = [env.DB.prepare(
    `INSERT INTO consents (user_id, kind, granted, at, v) VALUES (?1, ?2, ?3, ?4, ?5)
     ON CONFLICT(user_id, kind) DO UPDATE SET granted = excluded.granted, at = excluded.at, v = excluded.v`
  ).bind(me.id, kind, body.granted ? 1 : 0, at, v), logStmt(env, me.id, kind, body.granted, at, v)];
  /* Withdrawing the sync consent takes the account's copy with it, at once:
     a consent withdrawn while the data stays would be a word, not a choice. */
  if (kind === 'sync' && !body.granted) {
    stmts.push(...dropCopyStmts(env, me.id));
    /* ... and the programme and the sports others saw in the profile; the choice of what is hidden stays (worker/profile.js) */
    await profileTables(env);
    stmts.push(env.DB.prepare('UPDATE profile_prefs SET sports = NULL, program = NULL WHERE user_id = ?1').bind(me.id));
  }
  /* The weekly plan friends saw goes with its consent (worker/compete.js). */
  if (kind === 'plan' && !body.granted) {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS compete_plan (
      user_id TEXT NOT NULL, week TEXT NOT NULL, sets INTEGER NOT NULL, sessions INTEGER NOT NULL, at INTEGER NOT NULL,
      PRIMARY KEY (user_id, week))`).run();
    stmts.push(env.DB.prepare('DELETE FROM compete_plan WHERE user_id = ?1').bind(me.id));
  }
  /* Withdrawing the cycle consent takes the cycle out of the copy the same
     way. The new revision is claimed like a push: if a device pushed in
     between, the batch (the answer included) rolls back and is tried again
     on the copy that device left. */
  if (kind === 'cycle' && !body.granted) {
    for (let tries = 0; ; tries++) {
      try { await env.DB.batch(stmts.concat(await dropCycleStmts(env, me.id))); break; }
      catch (e) { if (tries >= 2) return json({ error: 'consent.busy' }, 409); }
    }
    return json({ kind, granted: body.granted, at, v });
  }
  await env.DB.batch(stmts);
  return json({ kind, granted: body.granted, at, v });
}
