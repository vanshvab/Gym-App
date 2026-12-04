/* OVERHUMAN — Worker: the coach's AI features beyond the explanation.

   Every feature here has the same shape, and the shape is the point:
     1. the body is checked against a strict pattern — anything else is 400,
        before a cent is spent;
     2. the app's rules have already decided what is allowed (which
        exercises, which numbers); the model only orders and words it;
     3. the reply is somebody else's text: it is parsed into a fixed shape and
        refused if it names an exercise it was not offered or carries a figure
        — a refused reply is {off:true,reason:'shape'} and the app keeps its
        own rule-made answer;
     4. only a reply that passed is cached (aiAsk's `valid`), so a bad answer
        is never served again from the cache.
   The model is reached only through aiAsk() in index.js (limits, fallback,
   ledger); it arrives as a dependency so this file can be tested alone. */

const EX_RE = /^[a-z0-9_]{2,60}$/;
const words = s => String(s).trim().split(/\s+/).filter(Boolean).length;
function jsonIn(text) {
  const t = String(text || '');
  try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch (e) { return null; }
}

/* ---------- 2. a stand-in for a movement whose machine is taken ---------- */
export const SWAP = { min: 2, max: 8, keep: 5, why: 90, whyWords: 14, maxTokens: 350 };
export const SWAP_CODES = ['same', 'part', 'family', 'len', 'eq', 'known'];

/* The cleaned request, or null when it is not one. Refused, not trimmed. */
export function swapBody(b) {
  if (!b || typeof b !== 'object') return null;
  const lang = b.lang === 'en' ? 'en' : (b.lang === 'uk' || b.lang == null ? 'uk' : null);
  if (!lang || !EX_RE.test(String(b.from || ''))) return null;
  const c = b.cands;
  if (!Array.isArray(c) || c.length < SWAP.min || c.length > SWAP.max) return null;
  const seen = new Set([b.from]);
  for (const x of c) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
    if (Object.keys(x).some(k => k !== 'id' && k !== 'why')) return null;
    if (!EX_RE.test(String(x.id || '')) || seen.has(x.id)) return null;
    seen.add(x.id);
    if (!Array.isArray(x.why) || x.why.length > SWAP_CODES.length || x.why.some(w => !SWAP_CODES.includes(w))) return null;
  }
  return { from: b.from, lang, cands: c.map(x => ({ id: x.id, why: x.why.slice() })) };
}

export function swapPrompt(d) {
  const lang = d.lang === 'en' ? 'English' : 'Ukrainian, informal "ти", gender-neutral (no past-tense verbs that show gender)';
  return 'A lifter is mid-workout and the equipment for one exercise is taken. The app\'s rules have already chosen ' +
    'the only allowed replacements: each works the same muscles, so the week\'s volume still lands where planned.\n' +
    'Exercise being replaced (catalogue id): ' + d.from + '\n' +
    'Allowed replacements, with the rules\' reason codes (same = same primary muscles, part = shares the main muscle, ' +
    'family = similar movement, len = also loads the muscle at long length, eq = different equipment, known = the lifter has done it before):\n' +
    JSON.stringify(d.cands) + '\n' +
    'Pick the best ' + Math.min(SWAP.keep, d.cands.length) + ' or fewer (at least ' + Math.min(3, d.cands.length) + '), best first, ' +
    'for a natural lifter training for muscle growth. For each give one short reason in ' + lang + ', at most 12 words, ' +
    'no numbers, no other exercise names.\n' +
    'Answer with JSON only: {"pick":[{"id":"<one of the ids above>","why":"..."}]}';
}

/* The reply as [{id, why}], or null. Ids only from the offer, no repeats,
   no figures, short. */
export function swapParse(text, d) {
  const o = jsonIn(text);
  if (!o || !Array.isArray(o.pick)) return null;
  const offered = new Set(d.cands.map(c => c.id)), seen = new Set(), out = [];
  for (const p of o.pick) {
    if (!p || typeof p.id !== 'string' || typeof p.why !== 'string') return null;
    if (!offered.has(p.id) || seen.has(p.id)) return null;
    const why = p.why.trim();
    if (!why || why.length > SWAP.why || words(why) > SWAP.whyWords) return null;
    if (/\d|[<>]|https?:|www\./i.test(why)) return null;
    seen.add(p.id); out.push({ id: p.id, why });
  }
  const need = Math.min(3, d.cands.length);
  if (out.length < need || out.length > SWAP.keep) return null;
  return out;
}

/* POST /api/ai/swap — below the session gate. */
export async function swapRoute(env, me, body, dep) {
  const d = swapBody(body);
  if (!d) return dep.bad('Запит не схожий на перелік замін');
  if (!dep.aiProviders(env).length) return dep.json({ off: true, reason: 'unset' });
  const r = await dep.aiAsk(env, me, 'swap', swapPrompt(d), {
    hash: await dep.aiHash('swap:v1:' + JSON.stringify(d)),
    maxTokens: SWAP.maxTokens,
    valid: txt => !!swapParse(txt, d),
  });
  if (r.off) return dep.json(r);
  const pick = swapParse(r.text, d);
  if (!pick) return dep.json({ off: true, reason: 'shape' });
  return dep.json({ pick, cached: !!r.cached });
}

/* ---------- 3. the week in review ----------
   The phone counts the week (domain/weekly.js) and sends the facts; the
   model writes three short lists from them. One generation per person per
   week: the first answer that passes is stored in ai_weekly and every later
   ask for that week gets it back without a call. A failure is not a
   generation — the app shows its own template and may ask again. */
export const WEEKLY = { maxTokens: 600, maxWords: 160, line: 200, perList: 4 };
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MUS_RE = /^[a-z_]{2,24}$/;
const num = (v, max) => typeof v === 'number' && isFinite(v) && v >= 0 && v <= (max || 1e5);
const numOrNull = (v, max) => v === null || num(v, max);
const pairOk = (o, a, b, max) => o === null || (o && typeof o === 'object' && !Array.isArray(o) &&
  Object.keys(o).every(k => k === a || k === b) && num(o[a], max) && num(o[b], max));

/* The facts exactly as the phone builds them, or null. Every field is a
   number, a date, a muscle key or a catalogue id: nothing a person typed. */
export function weeklyBody(b) {
  if (!b || typeof b !== 'object') return null;
  const lang = b.lang === 'en' ? 'en' : (b.lang === 'uk' || b.lang == null ? 'uk' : null);
  const f = b.facts;
  if (!lang || !DATE_RE.test(String(b.week || '')) || !f || typeof f !== 'object' || f.week !== b.week) return null;
  const allowed = ['week', 'sessions', 'under', 'over', 'inRange', 'lifts', 'bw', 'waist', 'sleep', 'food'];
  if (Object.keys(f).some(k => !allowed.includes(k))) return null;
  const s = f.sessions;
  if (!s || typeof s !== 'object' || !num(s.done, 50) || !numOrNull(s.plan, 14) ||
      Object.keys(s).some(k => k !== 'done' && k !== 'plan')) return null;
  if (!num(f.inRange, 40)) return null;
  const musList = (a, lim) => Array.isArray(a) && a.length <= 30 && a.every(x => x && typeof x === 'object' &&
    Object.keys(x).length === 3 && MUS_RE.test(String(x.m)) && num(x.v, 200) && num(x[lim], 200));
  if (!musList(f.under, 'mev') || !musList(f.over, 'mrv')) return null;
  if (!Array.isArray(f.lifts) || f.lifts.length > 6 || !f.lifts.every(x => x && typeof x === 'object' &&
    Object.keys(x).length === 3 && EX_RE.test(String(x.ex)) && num(x.prev, 2000) && num(x.now, 2000))) return null;
  if (!pairOk(f.bw, 'now', 'prev', 500) || !pairOk(f.waist, 'now', 'prev', 300) || !pairOk(f.sleep, 'now', 'norm', 24)) return null;
  const fd = f.food;
  if (fd !== null && !(fd && typeof fd === 'object' && Object.keys(fd).every(k => ['days', 'kcal', 'p', 'pkg', 'goalKcal'].includes(k)) &&
      num(fd.days, 7) && num(fd.kcal, 20000) && num(fd.p, 1000) && numOrNull(fd.pkg, 10) && numOrNull(fd.goalKcal, 20000))) return null;
  return { week: b.week, lang, facts: f };
}
function allNumbers(o, out) {
  out = out || new Set();
  if (typeof o === 'number') numbersIn(String(o)).forEach(n => out.add(n));
  else if (o && typeof o === 'object') Object.values(o).forEach(v => allNumbers(v, out));
  return out;
}
export function numbersIn(s) {
  return (String(s == null ? '' : s).match(/\d+(?:[.,]\d+)?/g) || []).map(m => String(+m.replace(',', '.')));
}

export function weeklyPrompt(d) {
  const lang = d.lang === 'en' ? 'English' : 'Ukrainian, plain everyday words, informal "ти", gender-neutral (no past-tense verbs that show gender)';
  return 'You write the weekly review of a strength-training app for a natural lifter (Renaissance Periodization / Jeff Nippard approach). ' +
    'The app\'s rules counted everything below; you never add a number, never estimate, never change a verdict.\n' +
    'Facts (sessions done vs planned; muscles under MEV / over MRV with direct sets; inRange = muscles between MEV and MRV; ' +
    'lifts = best estimated 1RM in kg this week vs the 4 weeks before, by catalogue id; bw = mean weight kg; waist cm; sleep hours vs usual; ' +
    'food = mean kcal and protein g, pkg = protein g per kg). A null field means not enough data: say nothing about it.\n' +
    JSON.stringify(d.facts) + '\n' +
    'Write in ' + lang + ' three short lists: "good" (what worked), "bad" (what did not), "focus" (one to three things for next week). ' +
    'Each item one sentence. Use only numbers that appear in the facts; refer to muscles in plain words and to lifts as "the lift" or by their usual name. ' +
    'At most 120 words in total. No greetings, no markdown.\n' +
    'Answer with JSON only: {"good":["..."],"bad":["..."],"focus":["..."]}';
}

export function weeklyParse(text, d) {
  const o = jsonIn(text);
  if (!o || !Array.isArray(o.good) || !Array.isArray(o.bad) || !Array.isArray(o.focus)) return null;
  const clean = a => a.filter(x => typeof x === 'string').map(x => x.trim()).filter(Boolean);
  const out = { good: clean(o.good), bad: clean(o.bad), focus: clean(o.focus) };
  if (!out.focus.length || out.focus.length > 3 || out.good.length > WEEKLY.perList || out.bad.length > WEEKLY.perList) return null;
  const all = out.good.concat(out.bad, out.focus);
  if (all.some(x => x.length > WEEKLY.line) || words(all.join(' ')) > WEEKLY.maxWords) return null;
  if (/[<>]|https?:|www\./i.test(all.join(' '))) return null;
  const ok = allNumbers(d.facts);
  numbersIn(d.week).forEach(n => ok.add(n));
  if (all.some(x => numbersIn(x).some(n => !ok.has(n)))) return null;
  return out;
}

let weeklyReady = false;
export async function weeklyTables(env) {
  if (weeklyReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS ai_weekly (
      user_id TEXT NOT NULL, week TEXT NOT NULL, lang TEXT NOT NULL, body TEXT NOT NULL,
      created_at INTEGER NOT NULL, PRIMARY KEY (user_id, week))`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS weekly_push (
      user_id TEXT NOT NULL, week TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, week))`),
  ]);
  weeklyReady = true;
}

/* POST /api/ai/weekly — below the session gate. */
export async function weeklyRoute(env, me, body, dep) {
  const d = weeklyBody(body);
  if (!d) return dep.bad('Запит не схожий на підсумок тижня');
  await weeklyTables(env);
  /* Already written for this week: the same answer, free, whatever the
     facts are now — one generation a week. */
  const had = await env.DB.prepare('SELECT body FROM ai_weekly WHERE user_id = ?1 AND week = ?2').bind(me.id, d.week).first();
  if (had) { try { return dep.json(Object.assign(JSON.parse(had.body), { stored: true })); } catch (e) {} }
  if (!dep.aiProviders(env).length) return dep.json({ off: true, reason: 'unset' });
  const r = await dep.aiAsk(env, me, 'weekly', weeklyPrompt(d), { maxTokens: WEEKLY.maxTokens });
  if (r.off) return dep.json(r);
  const out = weeklyParse(r.text, d);
  if (!out) return dep.json({ off: true, reason: 'shape' });
  await env.DB.prepare('INSERT OR IGNORE INTO ai_weekly (user_id, week, lang, body, created_at) VALUES (?1,?2,?3,?4,?5)')
    .bind(me.id, d.week, d.lang, JSON.stringify(out), Date.now()).run();
  return dep.json(out);
}

/* ---------- the Sunday push ----------
   Every 15 minutes the cron asks: whose Sunday evening is it (18:00 or
   later, before 22:00, in the time zone their push settings carry), who used
   the app this week, and who has not heard yet for this week. Each of them
   gets one push, recorded in weekly_push so a second run stays silent. */
export function weeklyLocal(tz, now) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(new Date(now)).map(x => [x.type, x.value]));
  const date = p.year + '-' + p.month + '-' + p.day;
  const monday = new Date(Date.parse(date + 'T00:00:00Z') - 6 * 864e5).toISOString().slice(0, 10);
  return { sunday: p.weekday === 'Sun', hour: +p.hour, week: monday };
}
export async function runWeekly(env, origin, dep) {
  await weeklyTables(env);
  const t = Date.now();
  let rows = [];
  try {
    const r = await env.DB.prepare(`SELECT DISTINCT s.user_id, COALESCE(ps.tz, 'UTC') AS tz FROM push_subs s
      LEFT JOIN push_settings ps ON ps.user_id = s.user_id
      JOIN users u ON u.id = s.user_id WHERE u.last_seen > ?1`).bind(t - 7 * 864e5).all();
    rows = r.results || [];
  } catch (e) { return; }                 /* no push tables yet: nobody to tell */
  for (const u of rows) {
    let L0; try { L0 = weeklyLocal(u.tz, t); } catch (e) { continue; }
    if (!L0.sunday || L0.hour < 18 || L0.hour >= 22) continue;
    const ins = await env.DB.prepare('INSERT OR IGNORE INTO weekly_push (user_id, week, at) VALUES (?1,?2,?3)')
      .bind(u.user_id, L0.week, t).run();
    if (!ins || !ins.meta || !ins.meta.changes) continue;
    await dep.notify(env, u.user_id, { kind: 'weekly', title: dep.L('Підсумок тижня готовий', 'Your week in review is ready'),
      body: dep.L('Що вийшло, що ні і на чому зосередитись', 'What worked, what did not, and what to focus on'),
      tag: 'weekly-' + L0.week, url: '/?open=weekly' }, origin);
  }
}

/* ---------- 4. a block drafted for the lifter ----------
   The phone sends the choices (goal, days, minutes, level, up to two
   priority muscles) and a pool: per muscle, the catalogue movements this gym
   allows, with the muscle's MEV / MAV / MRV. The model lays out one week.
   It may use only pooled ids; anything else, a day too many, a set count or
   rep range out of bounds, and the reply is refused. The phone then runs the
   rules over what passed (domain/draft.js) and shows it in the builder. */
export const DRAFT = { maxTokens: 1400, slotsPerDay: 10, name: 30 };
const DRAFT_GOALS = ['bulk', 'cut', 'maintain'], DRAFT_LEVELS = ['new', 'mid', 'adv'];
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

export function draftBody(b) {
  if (!b || typeof b !== 'object') return null;
  const lang = b.lang === 'en' ? 'en' : (b.lang === 'uk' || b.lang == null ? 'uk' : null);
  if (!lang || !DRAFT_GOALS.includes(b.goal) || !DRAFT_LEVELS.includes(b.level)) return null;
  if (!int(b.days, 2, 6) || !int(b.min, 30, 150)) return null;
  if (!Array.isArray(b.prio) || b.prio.length > 2 || !b.prio.every(m => MUS_RE.test(String(m)))) return null;
  const pool = b.pool;
  if (!pool || typeof pool !== 'object' || Array.isArray(pool)) return null;
  const keys = Object.keys(pool);
  if (!keys.length || keys.length > 30) return null;
  for (const k of keys) {
    const p = pool[k];
    if (!MUS_RE.test(k) || !p || typeof p !== 'object') return null;
    if (Object.keys(p).some(x => !['ex', 'mev', 'mrv', 'mav', 'opt'].includes(x))) return null;
    if (!Array.isArray(p.ex) || !p.ex.length || p.ex.length > 6 || !p.ex.every(id => EX_RE.test(String(id)))) return null;
    if (!int(p.mev, 0, 40) || !int(p.mrv, 0, 60) || !int(p.mav, 0, 60) || typeof p.opt !== 'boolean') return null;
  }
  if (!b.prio.every(m => keys.includes(m))) return null;
  return { lang, goal: b.goal, days: b.days, min: b.min, level: b.level, prio: b.prio.slice(), pool };
}

export function draftPrompt(d) {
  const lang = d.lang === 'en' ? 'English' : 'Ukrainian';
  return 'Design week 1 of a hypertrophy mesocycle for a natural lifter, Renaissance Periodization / Jeff Nippard style. ' +
    'The app will run 4 accumulation weeks (sets rise each week, RIR 3 down to 0) and a deload itself; you write only week 1.\n' +
    'Goal: ' + d.goal + '. Days per week: ' + d.days + '. Minutes per session: ' + d.min + ' (about 3 minutes per working set). ' +
    'Level: ' + d.level + '. Priority muscles (more sets, first in the session, trained 3+ times a week if days allow): ' + JSON.stringify(d.prio) + '.\n' +
    'Allowed movements per muscle, with weekly direct-set landmarks (MEV minimum, MAV, MRV maximum; opt = optional muscle):\n' +
    JSON.stringify(d.pool) + '\n' +
    'Rules: use ONLY the ids listed; each muscle trained at least twice a week; week-1 direct sets per muscle near MEV ' +
    '(priority muscles higher), never above MRV (MAV on a cut); 1-6 sets per exercise; reps between 4 and 30; ' +
    'no exercise twice in one day; at most ' + DRAFT.slotsPerDay + ' exercises a day; sessions must fit the minutes.\n' +
    'Day names short (under 25 characters), in ' + lang + '.\n' +
    'Answer with JSON only: {"days":[{"name":"...","slots":[{"ex":"<id>","sets":3,"lo":8,"hi":12}]}]} with exactly ' + d.days + ' days.';
}

export function draftParse(text, d) {
  const o = jsonIn(text);
  if (!o || !Array.isArray(o.days) || o.days.length !== d.days) return null;
  const allowed = new Set();
  Object.values(d.pool).forEach(p => p.ex.forEach(id => allowed.add(id)));
  const out = [];
  for (const day of o.days) {
    if (!day || typeof day.name !== 'string' || !Array.isArray(day.slots)) return null;
    const name = day.name.trim();
    if (!name || name.length > DRAFT.name || /[<>]|https?:/i.test(name)) return null;
    if (!day.slots.length || day.slots.length > DRAFT.slotsPerDay) return null;
    const seen = new Set(), slots = [];
    for (const s of day.slots) {
      if (!s || !allowed.has(s.ex) || seen.has(s.ex)) return null;
      if (!int(s.sets, 1, 6) || !int(s.lo, 4, 30) || !int(s.hi, 4, 30) || s.lo > s.hi) return null;
      seen.add(s.ex); slots.push({ ex: s.ex, sets: s.sets, lo: s.lo, hi: s.hi });
    }
    out.push({ name, slots });
  }
  return out;
}

/* POST /api/ai/draft — below the session gate. */
export async function draftRoute(env, me, body, dep) {
  const d = draftBody(body);
  if (!d) return dep.bad('Запит не схожий на чернетку блоку');
  if (!dep.aiProviders(env).length) return dep.json({ off: true, reason: 'unset' });
  const r = await dep.aiAsk(env, me, 'draft', draftPrompt(d), {
    hash: await dep.aiHash('draft:v1:' + JSON.stringify(d)),
    maxTokens: DRAFT.maxTokens,
    valid: txt => !!draftParse(txt, d),
  });
  if (r.off) return dep.json(r);
  const days = draftParse(r.text, d);
  if (!days) return dep.json({ off: true, reason: 'shape' });
  return dep.json({ days, cached: !!r.cached });
}
