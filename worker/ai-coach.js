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
import { once } from './lib/db.js';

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

/* ---------- 3. the weekly report ----------
   The phone counts the week (domain/weekly.js) and decides next week's
   changes by rules; it sends those facts and decisions, and the model writes
   the short summary. The decisions stay in the app's words. One generation per person per
   week: the first answer that passes is stored in ai_weekly and every later
   ask for that week gets it back without a call. A failure is not a
   generation — the app shows its own text and may ask again. */
export const WEEKLY = { maxTokens: 600, maxWords: 200, line: 200, perList: 4 };
export const WEEKLY_NEW = 2;          // new weekly reports per account in any 7 days
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MUS_RE = /^[a-z_]{2,24}$/;
const num = (v, max, min) => typeof v === 'number' && isFinite(v) && v >= (min == null ? 0 : min) && v <= (max || 1e5);
const numOrNull = (v, max, min) => v === null || num(v, max, min);
const plainObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
const onlyKeys = (o, ks) => Object.keys(o).every(k => ks.includes(k));
const pairOk = (o, a, b, max, min) => o === null || (plainObj(o) && onlyKeys(o, [a, b]) && num(o[a], max, min) && num(o[b], max, min));

/* The facts exactly as the phone builds them (weeklyRequest), or null. Every
   field is a number, a date, a muscle key or a catalogue id: nothing a person
   typed, no photo — only how many. */
/* A lift's verdict, as the app's screen shows it (liftTrend, domain/strength.js).
   An older cached client sends no state: its lifts are still taken, and the
   prompt tells the AI not to call their direction (weeklyPrompt). */
const LIFT_STATES = new Set(['up', 'flat', 'down']);
export function weeklyBody(b) {
  if (!plainObj(b)) return null;
  const lang = b.lang === 'en' ? 'en' : (b.lang === 'uk' || b.lang == null ? 'uk' : null);
  const f = b.facts;
  if (!lang || !DATE_RE.test(String(b.week || '')) || !plainObj(f) || f.week !== b.week) return null;
  if (!onlyKeys(f, ['week', 'sessions', 'weight', 'food', 'volume', 'lifts', 'recovery', 'photos', 'decisions'])) return null;
  const s = f.sessions;
  if (!plainObj(s) || !onlyKeys(s, ['done', 'plan']) || !num(s.done, 50) || !numOrNull(s.plan, 14)) return null;
  const w = f.weight;
  if (w !== null && !(plainObj(w) && onlyKeys(w, ['trend', 'prev', 'pace', 'target']) && numOrNull(w.trend, 500) &&
      numOrNull(w.prev, 500) && numOrNull(w.pace, 5, -5) && numOrNull(w.target, 5, -5))) return null;
  const fd = f.food;
  if (fd !== null && !(plainObj(fd) && onlyKeys(fd, ['days', 'kcal', 'p', 'goalKcal', 'goalP']) && num(fd.days, 7) &&
      num(fd.kcal, 20000) && num(fd.p, 1000) && numOrNull(fd.goalKcal, 20000) && numOrNull(fd.goalP, 1000))) return null;
  if (!Array.isArray(f.volume) || f.volume.length > 30 || !f.volume.every(x => plainObj(x) && onlyKeys(x, ['m', 'v', 'mev', 'mrv', 'hold']) &&
      (x.hold === undefined || num(x.hold, 100)) && MUS_RE.test(String(x.m)) && num(x.v, 200) && num(x.mev, 100) && num(x.mrv, 100))) return null;
  if (!Array.isArray(f.lifts) || f.lifts.length > 8 || !f.lifts.every(x => plainObj(x) && onlyKeys(x, ['ex', 'prev', 'now', 'state']) &&
      EX_RE.test(String(x.ex)) && num(x.prev, 2000) && num(x.now, 2000) && (x.state === undefined || LIFT_STATES.has(x.state)))) return null;
  const r = f.recovery;
  if (r !== null && !(plainObj(r) && onlyKeys(r, ['sleep', 'hrv', 'rhr']) && pairOk(r.sleep, 'now', 'norm', 24) &&
      pairOk(r.hrv, 'now', 'norm', 400) && pairOk(r.rhr, 'now', 'norm', 250))) return null;
  if (f.photos !== null && !(plainObj(f.photos) && onlyKeys(f.photos, ['n']) && num(f.photos.n, 100))) return null;
  if (!Array.isArray(f.decisions) || f.decisions.length > 3) return null;
  const decIds = new Set();
  for (const d of f.decisions) {
    if (!plainObj(d) || typeof d.id !== 'string' || d.id.length > 40 || decIds.has(d.id)) return null;
    decIds.add(d.id);
    if (d.kind === 'kcal') { if (!onlyKeys(d, ['id', 'kind', 'was', 'to']) || d.id !== 'kcal' || !num(d.was, 20000) || !num(d.to, 20000)) return null; }
    else if (d.kind === 'setsUp' || d.kind === 'setsDown') {
      if (!onlyKeys(d, ['id', 'kind', 'from', 'items']) || d.id !== d.kind || !Number.isInteger(d.from) || d.from < 1 || d.from > 12 ||
          !Array.isArray(d.items) || !d.items.length || d.items.length > 30) return null;
      const ms = new Set();
      for (const x of d.items) {
        if (!plainObj(x) || !onlyKeys(x, ['m', 'n', 'was', 'to']) || !MUS_RE.test(String(x.m)) || ms.has(x.m) ||
            !Number.isInteger(x.n) || x.n < 1 || x.n > 20 || !num(x.was, 200) || !num(x.to, 200)) return null;
        ms.add(x.m);
      }
    } else return null;
  }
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
  return 'You write the weekly report of a strength-training app for a natural lifter (training in blocks: weekly sets per muscle between a minimum and a maximum, reps in reserve, a planned deload). '+
    'Never name a coach, a brand, another app or a method called after them. ' +
    'The app\'s rules counted everything below and made the decisions; you never add a number, never estimate, never change a decision.\n' +
    'Facts: sessions done vs planned; weight = trend kg at week end and a week before, pace kg/week over 21 days, target pace of the phase; ' +
    'food = mean kcal and protein g vs targets; volume = direct sets per muscle vs MEV (minimum) and MRV (maximum); ' +
    'lifts = per catalogue id, "now" is its estimated 1RM kg today and "prev" a month before, along the line through its sessions (for a newer lift or a sudden change: the best of the last three sessions and of the three sessions before), and "state" is the app\'s verdict on it (up, flat or down: up or down only when the change stands out from the usual scatter of the sessions) — the lifter sees that verdict in the app, so call a lift up, holding or down exactly as its state says and never judge it from the two numbers; a lift with no state: do not say whether it went up, held or went down at all; recovery = sleep hours, HRV ms, resting heart rate vs usual; ' +
    'photos = how many body photos; decisions = what the app offers to change next week, shown to the lifter in the app\'s own words (setsUp/setsDown: per muscle m, n sets, weekly sets from "was" to "to", from week "from"; kcal: daily target from "was" to "to") — keep your lists consistent with them, do not repeat them. ' +
    (d.facts.volume.some(x => x.hold !== undefined) ? 'A muscle with "hold" is held at maintenance on purpose while the lifter\'s chosen muscles grow, and "hold" is the weekly sets that takes: at or above it all is as planned, so never call it too little and never suggest more sets for it.\n' : '') +
    'A null field means no data: say nothing about it.\n' +
    JSON.stringify(d.facts) + '\n' +
    'Write in ' + lang + ': three short lists — "good" (what worked), "bad" (what did not), "focus" (one to three things for next week). ' +
    'Use only numbers that appear in the facts; muscles in plain words; lifts by their usual name. At most 150 words in total. No greetings, no markdown.\n' +
    'Answer with JSON only: {"good":["..."],"bad":["..."],"focus":["..."]}';
}

export function weeklyParse(text, d) {
  const o = jsonIn(text);
  if (!o || !Array.isArray(o.good) || !Array.isArray(o.bad) || !Array.isArray(o.focus)) return null;
  const clean = a => a.filter(x => typeof x === 'string').map(x => x.trim()).filter(Boolean);
  /* The decisions keep the app's own words — they are what a tap does — so
     only the three lists come back; anything else in the reply is dropped. */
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

export async function weeklyTables(env) {
  return once(env, 'coach:weeklyTables', async env => {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS ai_weekly (
      user_id TEXT NOT NULL, week TEXT NOT NULL, lang TEXT NOT NULL, body TEXT NOT NULL,
      created_at INTEGER NOT NULL, PRIMARY KEY (user_id, week))`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS weekly_push (
      user_id TEXT NOT NULL, week TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user_id, week))`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS weekly_prefs (
      user_id TEXT PRIMARY KEY, dow INTEGER NOT NULL, hour INTEGER NOT NULL, tz TEXT NOT NULL, at INTEGER NOT NULL)`),
  ]);
  });
}

/* POST /api/ai/weekly — below the session gate. */
export async function weeklyRoute(env, me, body, dep) {
  const d = weeklyBody(body);
  if (!d) return dep.bad('Запит не схожий на тижневий звіт');
  await weeklyTables(env);
  /* Already written for this week: the same answer, free — one generation a week. */
  const had = await env.DB.prepare('SELECT body FROM ai_weekly WHERE user_id = ?1 AND week = ?2').bind(me.id, d.week).first();
  if (had) { try { return dep.json(Object.assign(JSON.parse(had.body), { stored: true })); } catch (e) {} }
  if (!dep.aiProviders(env).length) return dep.json({ off: true, reason: 'unset' });
  /* The week is the phone's (its own time zone and report day), so the one
     generation a week is also held by the server's clock: no more than
     WEEKLY_NEW new reports in any 7 days — this week's, and one more for a
     report day moved in between. Another week's date earns no third. */
  const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM ai_weekly WHERE user_id = ?1 AND created_at > ?2')
    .bind(me.id, Date.now() - 7 * 864e5).first();
  if (recent && recent.n >= WEEKLY_NEW) return dep.json({ off: true, reason: 'week' });
  const r = await dep.aiAsk(env, me, 'weekly', weeklyPrompt(d), { maxTokens: WEEKLY.maxTokens });
  if (r.off) return dep.json(r);
  const out = weeklyParse(r.text, d);
  if (!out) return dep.json({ off: true, reason: 'shape' });
  await env.DB.prepare('INSERT OR IGNORE INTO ai_weekly (user_id, week, lang, body, created_at) VALUES (?1,?2,?3,?4,?5)')
    .bind(me.id, d.week, d.lang, JSON.stringify(out), Date.now()).run();
  return dep.json(out);
}

/* POST /api/ai/weekly-prefs — when the report is due: a weekday (0 Monday …
   6 Sunday), an hour and the time zone it is meant in. The newer choice
   wins (`at`, when the person made it), so a stale device cannot undo a
   newer one. */
export function weeklyPrefsBody(b) {
  if (!plainObj(b) || !onlyKeys(b, ['dow', 'hour', 'tz', 'at'])) return null;
  if (!Number.isInteger(b.dow) || b.dow < 0 || b.dow > 6 || !Number.isInteger(b.hour) || b.hour < 0 || b.hour > 23) return null;
  if (typeof b.tz !== 'string' || b.tz.length > 64 || !/^[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+){0,2}$/.test(b.tz)) return null;
  try { new Intl.DateTimeFormat('en', { timeZone: b.tz }); } catch (e) { return null; }
  if (!(Number.isInteger(b.at) && b.at >= 0 && b.at < 1e13)) return null;
  return { dow: b.dow, hour: b.hour, tz: b.tz, at: b.at };
}
export async function weeklyPrefsRoute(env, me, body, dep) {
  const d = weeklyPrefsBody(body);
  if (!d) return dep.bad('Запит не схожий на час звіту');
  await weeklyTables(env);
  await env.DB.prepare(`INSERT INTO weekly_prefs (user_id, dow, hour, tz, at) VALUES (?1,?2,?3,?4,?5)
    ON CONFLICT(user_id) DO UPDATE SET dow = excluded.dow, hour = excluded.hour, tz = excluded.tz, at = excluded.at
    WHERE excluded.at >= weekly_prefs.at`).bind(me.id, d.dow, d.hour, d.tz, d.at).run();
  return dep.json({ ok: true });
}

/* ---------- the weekly push ----------
   Every 15 minutes the cron asks: whose report day and hour is it (in the
   time zone they chose it in, Friday 18:00 when they never chose), who used
   the app this week, and who has not heard yet for this week. Each of them
   gets one push, recorded in weekly_push so a later run stays silent. The
   week is keyed by its first day — the report's seven days end the day
   before (domain/weekly.js weeklyWindow: the due day is not over yet). */
export const WEEKLY_PUSH = { dow: 4, hour: 18, window: 4 };
export function weeklyLocal(tz, now) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(new Date(now)).map(x => [x.type, x.value]));
  const date = p.year + '-' + p.month + '-' + p.day;
  const dow = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday);
  const from = new Date(Date.parse(date + 'T00:00:00Z') - 7 * 864e5).toISOString().slice(0, 10);
  return { dow, hour: +p.hour, date, from };
}
export async function runWeekly(env, origin, dep) {
  await weeklyTables(env);
  const t = Date.now();
  let rows = [];
  try {
    const r = await env.DB.prepare(`SELECT DISTINCT s.user_id, COALESCE(wp.tz, ps.tz, 'UTC') AS tz,
      COALESCE(wp.dow, ?2) AS dow, COALESCE(wp.hour, ?3) AS hour FROM push_subs s
      LEFT JOIN push_settings ps ON ps.user_id = s.user_id
      LEFT JOIN weekly_prefs wp ON wp.user_id = s.user_id
      JOIN users u ON u.id = s.user_id WHERE u.last_seen > ?1`).bind(t - 7 * 864e5, WEEKLY_PUSH.dow, WEEKLY_PUSH.hour).all();
    rows = r.results || [];
  } catch (e) { return; }                 /* no push tables yet: nobody to tell */
  for (const u of rows) {
    let L0; try { L0 = weeklyLocal(u.tz, t); } catch (e) { continue; }
    if (L0.dow !== +u.dow || L0.hour < +u.hour || L0.hour >= +u.hour + WEEKLY_PUSH.window) continue;
    const ins = await env.DB.prepare('INSERT OR IGNORE INTO weekly_push (user_id, week, at) VALUES (?1,?2,?3)')
      .bind(u.user_id, L0.from, t).run();
    if (!ins || !ins.meta || !ins.meta.changes) continue;
    await dep.notify(env, u.user_id, { kind: 'weekly', title: dep.L('Тижневий звіт готовий', 'Your weekly report is ready'),
      body: dep.L('Вага, їжа, обсяг, сон і рішення на наступний тиждень', 'Weight, food, volume, sleep and next week’s decisions'),
      tag: 'weekly-' + L0.from, url: '/?open=weekly' }, origin);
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
  return 'Design week 1 of a hypertrophy mesocycle for a natural lifter: weekly sets per muscle between a minimum and a maximum, reps in reserve, a planned deload. '+
    'Never name a coach, a brand, another app or a method called after them. ' +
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
