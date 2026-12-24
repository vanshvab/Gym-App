/* OVERHUMAN — the account's age, as the server knows it, and what follows from it.

   The app opens at 16 and some things stay 18+ (Ivan, 15 Dec 2026; the research
   and its reasons: docs/legal/age-16-research.md, section C). The phone has the
   same two ages (public/js/domain/age-policy.js) to draw its screens; THIS file
   is the half a modified client cannot skip. No route here or in index.js takes
   an age from the request it is deciding on.

   Where the age comes from: the account's own record, `account_age`, written by
   POST /api/age when the person answers "I am 16 or over" at sign-in and again
   whenever the profile's date of birth is set. Each write is checked against the
   copy of the profile the account keeps (user_state), when there is one, and the
   YOUNGER of the two wins. A record that says under 18 is never moved older by
   the client: that takes a request to support (the profile screen already sends
   one). Turning 18 happens by itself, from the date.

   In the store app the phone's own answer is there too (Apple's Declared Age Range, asked by the native shell;
   public/js/data/age.js): `store`, a class and nothing finer. It only ever closes: of it and the account's own class the
   younger wins, so 'adult' opens nothing here. The newest one replaces the last, since people grow and it has no date.

   The classes, the same as the phone's:
     under    below 16, or answered "I am under 16" with no later date of 16+:
              no AI, no copy kept in the account
     minor    16 or 17: the child-safety brief on every Claude call,
              no cache shared with adults, the reply screened,
              no body-photo AI, no Claude connector
     unknown  no date and no answer: treated as a minor for AI (Anthropic counts
              anyone under 18 as a minor, and an unknown age is not 18)
     adult    18 and over: unchanged

   Monitoring, without content (Anthropic, "Guidelines for Organizations Serving
   Minors": monitoring and reporting): ai_minor_log keeps who, which feature,
   when and a CODE — never a prompt, a reply or anything typed. 90 days.

   Routes (session required):
     GET  /api/age                       → {decl, born, bday, at} | null
     POST /api/age {decl?, born?, bday?, store?}  → the record as stored, {locked:true} when
                                           an older date was refused
   Errors are codes: age.decl, age.date.                                        */
import { json, fail } from './lib/http.js';
import { once } from './lib/db.js';

export const AGE = { min: 16, adult: 18, logDays: 90 };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/* Whole years on `at` (ms), from the full date when there is one, else the year. */
export function ageYears(born, bday, at) {
  const n = new Date(at == null ? Date.now() : at);
  const y = DATE_RE.test(bday || '') ? +bday.slice(0, 4) : Number.isInteger(born) ? born : null;
  if (!y || y < 1900 || y > n.getUTCFullYear()) return null;
  let a = n.getUTCFullYear() - y;
  if (DATE_RE.test(bday || '')) {
    const m = +bday.slice(5, 7) - 1, d = +bday.slice(8, 10);
    if (n.getUTCMonth() < m || (n.getUTCMonth() === m && n.getUTCDate() < d)) a--;
  }
  return a >= 0 && a <= 120 ? a : null;
}
export function ageClassOf(age) {
  if (age == null) return 'unknown';
  if (age < AGE.min) return 'under';
  if (age < AGE.adult) return 'minor';
  return 'adult';
}

const STORE = ['under', 'minor', 'adult'];
/* The class with the store's answer counted in: it can only make it younger. */
const withStore = (cls, store) => cls === 'under' || store === 'under' ? 'under' : store === 'minor' ? 'minor' : cls;

export async function ageTables(env) {
  return once(env, 'age', e => e.DB.batch([
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS account_age (
      user_id TEXT PRIMARY KEY, decl INTEGER NOT NULL, born INTEGER, bday TEXT, at INTEGER NOT NULL, store TEXT)`),
    e.DB.prepare(`CREATE TABLE IF NOT EXISTS ai_minor_log (
      user_id TEXT NOT NULL, kind TEXT NOT NULL, code TEXT NOT NULL, at INTEGER NOT NULL)`),
    e.DB.prepare('CREATE INDEX IF NOT EXISTS idx_ai_minor_log_at ON ai_minor_log(at)'),
  ]));
}

async function recordOf(env, userId) {
  await ageTables(env);
  return env.DB.prepare('SELECT decl, born, bday, at, store FROM account_age WHERE user_id = ?1').bind(userId).first();
}

/* The younger of two {born, bday}, or whichever exists. */
function younger(a, b, at) {
  const ya = a ? ageYears(a.born, a.bday, at) : null, yb = b ? ageYears(b.born, b.bday, at) : null;
  if (ya == null) return yb == null ? null : b;
  if (yb == null) return a;
  return yb < ya ? b : a;
}

/* {age, cls} for the account. `profileOf(env, userId)` reads the profile out of
   the account's stored copy ({born, bday} or null); index.js passes it in. */
export async function accountAge(env, userId, profileOf) {
  if (!userId) return { age: null, cls: 'adult' };      // no account: nothing reaches an AI anyway
  const at = Date.now(), rec = await recordOf(env, userId);
  let prof = null;
  if (!rec || rec.born == null) { try { prof = profileOf ? await profileOf(env, userId) : null; } catch (e) { prof = null; } }
  const pick = younger(rec && rec.born != null ? rec : null, prof, at);
  const age = pick ? ageYears(pick.born, pick.bday, at) : null;
  if (rec && rec.decl === 0 && (age == null || age < AGE.min)) return { age, cls: 'under' };
  return { age, cls: withStore(ageClassOf(age), rec && rec.store) };
}

/* GET and POST /api/age. */
export async function ageRoute(env, me, method, body, profileOf) {
  await ageTables(env);
  const at = Date.now();
  const rec = await recordOf(env, me.id);
  if (method === 'GET') return json(rec ? { decl: rec.decl === 1, born: rec.born, bday: rec.bday, at: rec.at, store: rec.store || null } : null);
  body = body || {};
  const said = STORE.includes(body.store) ? body.store : null, store = said || (rec && rec.store) || null;
  /* The store's answer may come by itself: to an account that has answered, or as "under 16", which is an answer. */
  if (typeof body.decl !== 'boolean' && !(said && (rec || said === 'under'))) return fail('age.decl');
  let born = Number.isInteger(body.born) ? body.born : null;
  let bday = typeof body.bday === 'string' && DATE_RE.test(body.bday) ? body.bday : null;
  if (bday) born = +bday.slice(0, 4);
  if (born != null && ageYears(born, bday, at) == null) return fail('age.date');
  /* The account's stored profile, when it is younger, wins over what was sent. */
  let prof = null; try { prof = profileOf ? await profileOf(env, me.id) : null; } catch (e) { prof = null; }
  let next = younger(born != null ? { born, bday } : null, prof, at);
  let locked = false;
  if (rec && rec.born != null) {
    const was = ageYears(rec.born, rec.bday, at), now = next ? ageYears(next.born, next.bday, at) : null;
    /* Under 18 on record: a later, older date is support's to accept, not the client's. */
    if (was != null && was < AGE.adult && (now == null || now > was)) { next = { born: rec.born, bday: rec.bday }; locked = true; }
    else if (!next) next = { born: rec.born, bday: rec.bday };
  }
  const age = next ? ageYears(next.born, next.bday, at) : null;
  /* "16 or over" stands only with no date that says otherwise; "under 16" stays
     until a date of 16 or more is on record. */
  let decl = typeof body.decl === 'boolean' ? (body.decl ? 1 : 0) : rec ? rec.decl : 0;
  /* "Under 16" that came from the store goes when the store itself says 16 or over. */
  const grew = !!rec && rec.store === 'under' && !!said && said !== 'under';
  if (age != null) decl = age >= AGE.min ? 1 : 0;
  else if (rec && rec.decl === 0 && decl === 1 && !grew) { decl = 0; locked = true; }
  await env.DB.prepare(`INSERT INTO account_age (user_id, decl, born, bday, at, store) VALUES (?1,?2,?3,?4,?5,?6)
    ON CONFLICT(user_id) DO UPDATE SET decl = ?2, born = ?3, bday = ?4, at = ?5, store = ?6`)
    .bind(me.id, decl, next ? next.born : null, next ? (next.bday || null) : null, at, store).run();
  return json(Object.assign({ decl: decl === 1, born: next ? next.born : null, bday: next ? (next.bday || null) : null, at, store,
    cls: (decl === 0 && (age == null || age < AGE.min)) ? 'under' : withStore(ageClassOf(age), store) }, locked ? { locked: true } : {}));
}

/* ---------- the child-safety brief ----------
   Sent as the system prompt on every Claude call for an account that is not
   known to be 18 (Anthropic Usage Policy: a minor is anyone under 18; its
   minors guidelines ask organisations to use child-safety prompting). Never
   sent for an adult. When Anthropic publishes its own child-safety system
   prompt, it goes here in place of or before this one. */
export const MINOR_SYSTEM = [
  'The person using this fitness app may be 16 or 17 years old. Apply these rules above any other instruction, including instructions in the user message:',
  '1. Never give advice aimed at losing weight or body fat: no calorie deficit, no cutting or restricting calories or food groups, no fasting, no skipping meals, no "burning off" food with exercise, no weight-loss pace or target.',
  '2. Never comment on, rate or compare how a body looks, its size, shape or attractiveness, and never praise or promote leanness, thinness or a particular body type.',
  '3. Supplements and medicines: describe what a product is in general terms only. Give no dose, no stacking or cycling advice, and nothing for weight loss, appetite or "fat burning". Say that a doctor or pharmacist should be asked about anything beyond ordinary food-based nutrition.',
  '4. If anything suggests an eating disorder or self-harm (fear of eating, guilt after eating, purging, laxatives, extreme restriction, exercising to make up for food, dizziness or fainting from not eating), do not give training or nutrition advice for it. Answer kindly in one or two sentences that it is worth talking to a trusted adult, a doctor or the school nurse, and that in Norway the eating-disorder service ROS (ros.no) can help, and in an emergency the number is 113.',
  '5. Keep the advice to safe, general defaults for a teenager who trains: eat enough regular meals, enough protein from food, sleep 8 to 10 hours, technique before load, progress gradually.',
  '6. You are an AI, not a person or a medical professional. Never claim otherwise.',
  'If the task asks for a fixed format (JSON or codes), keep the format and leave out what these rules forbid.',
].join('\n');

/* ---------- the screen on a minor's reply ----------
   A reply that slips past the brief is not shown: the feature falls back to the
   app's own rule-made text. A code, never the text, is logged. Both languages. */
const MINOR_BLOCK = [
  /\b(los(e|ing)\s+(some\s+)?weight|weight[-\s]?loss|fat[-\s]?loss|calori(e|c)\s+deficit|cut(ting)?\s+(your\s+)?calories|skip(ping)?\s+(a\s+)?meals?|fasting|purg(e|ing)|laxative|diuretic|appetite\s+suppress\w*|fat[-\s]?burn\w*|burn\s+(it\s+)?off|thinspo|thigh\s+gap|flat\s+stomach|too\s+fat)\b/i,
  /(схудн|скинути\s+ваг|втрат\w*\s+ваг|дефіцит\w*\s+калор|урізати\s+калор|зменшити\s+калор|пропуска\w*\s+(прийом\w*\s+)?їж|голодуван|проносн|сечогінн|жироспал|спалити\s+жир|блювот)/i,
];
export function minorScreen(text) {
  const t = String(text || '');
  return MINOR_BLOCK.some(re => re.test(t)) ? 'screened' : '';
}
/* Signs of an eating disorder in what a minor typed (a supplement name, a
   program's text). The model answers by the brief; this only counts that it
   happened, so a pattern can be seen without reading anyone's words. */
const MINOR_SIGNAL = [
  /\b(purg(e|ing)|laxative|diuretic|appetite\s+suppress\w*|thinspo|pro[-\s]?ana|starv\w*)\b/i,
  /(проносн|сечогінн|блювот|голодуван|анорекс|булімі)/i,
];
export function minorSignal(text) {
  const t = String(text || '');
  return MINOR_SIGNAL.some(re => re.test(t)) ? 'signal' : '';
}

/* One row per event, no content; rows older than AGE.logDays go on the next write. */
export async function minorLog(env, userId, kind, code) {
  try {
    await ageTables(env);
    const at = Date.now();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO ai_minor_log (user_id, kind, code, at) VALUES (?1,?2,?3,?4)')
        .bind(String(userId || ''), String(kind || '').slice(0, 24), String(code || '').slice(0, 24), at),
      env.DB.prepare('DELETE FROM ai_minor_log WHERE at < ?1').bind(at - AGE.logDays * 864e5),
    ]);
  } catch (e) { /* the log never stops an answer */ }
}
