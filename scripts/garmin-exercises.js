#!/usr/bin/env node
/* Builds public/js/domain/garmin-ex.js from Garmin's official FIT SDK profile.

     node scripts/garmin-exercises.js <path to the FIT SDK's src/profile.js>

   The FIT SDK (npm @garmin/fitsdk, by Garmin International) may be used to
   build FIT-compatible software but not redistributed, so it is never copied
   into this repository: fetch it into a scratch folder
   (`npm pack @garmin/fitsdk && tar xzf garmin-fitsdk-*.tgz`) and point this
   script at package/src/profile.js. What is written out is the interoperability
   data only — the official exercise_category and exercise-name NUMBERS and
   keys every FIT device uses — plus which of them each of our catalogue
   movements is.

   Matching is deliberately strict. A movement gets a Garmin exercise NAME only
   when the words are the same (our name + its equipment = Garmin's words,
   nothing more, nothing less, plural ignored). Every movement gets a CATEGORY
   by the rules below; a FIT workout step with a category and no name is valid
   and the watch shows the category. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = process.argv[2];
if (!src) { console.error('usage: node scripts/garmin-exercises.js <fitsdk>/src/profile.js'); process.exit(2); }
const P = require(path.resolve(src)); const T = (P.Profile || P.default || P).types;
const ROOT = path.join(__dirname, '..');

/* the official tables */
const CAT = {}; for (const [n, k] of Object.entries(T.exerciseCategory)) CAT[k] = +n;
const NAMES = {}; for (const k of Object.keys(CAT)) { const t = T[k + 'ExerciseName']; if (t) NAMES[k] = Object.fromEntries(Object.entries(t).map(([n, v]) => [v, +n])); }
const VERSION = (P.Profile || P.default || P).version || {};

/* our catalogue */
const ctx = { console }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'public/js/domain/catalog.js'), 'utf8') + ';globalThis.__c=CAT;', ctx);
const OURS = ctx.__c;

const words = s => String(s).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean)
  .map(w => (w.length > 3 && /s$/.test(w) && !/(ss|ps|us)$/.test(w)) ? w.slice(0, -1) : w);
const EQW = { barbell: ['barbell'], dumbbell: ['dumbbell'], cable: ['cable'], kettlebell: ['kettlebell'], band: ['band'], smith: ['smith', 'machine'] };
const key = a => a.slice().sort().join(' ');

/* Garmin's names by their word set */
const BY = {};
for (const [c, m] of Object.entries(NAMES)) for (const n of Object.keys(m)) (BY[key(words(n))] = BY[key(words(n))] || []).push([c, n]);

/* category by what the movement is: first rule that matches */
const RULES = [
  [/\bneck\b/, 'shoulderStability'],
  [/\breverse nordic/, 'squat'],
  [/\bglute kickback|\bdonkey kick/, 'hipStability'],
  [/\bpallof/, 'chop'],
  [/\bexternal rotation|\binternal rotation|\bcuban|\bface away/, 'shoulderStability'],
  [/\bclean and press|\bclean and jerk|\bthruster/, 'olympicLift'],
  [/\bjefferson/, 'hyperextension'],
  [/\bleg curl|\bnordic|\bgood morning/, 'legCurl'],
  [/\bleg extension/, 'squat'],
  [/\bhip thrust|\bglute bridge|\bhip raise|\bbridge\b/, 'hipRaise'],
  [/\bcalf\b/, 'calfRaise'],
  [/\bshrug/, 'shrug'],
  [/\blateral raise|\bfront raise|\brear delt|\breverse fly|\breverse flye|\by raise|\bupright row/, 'lateralRaise'],
  [/\bface pull|\brows?\b|\bpullover/, 'row'],
  [/\bpull ?ups?\b|\bchin ?ups?\b|\bpulldown|\bpull down|\bmuscle up/, 'pullUp'],
  [/\bdeadlift|\brack pull|\bhinge|\bkettlebell swing/, 'deadlift'],
  [/\blunge|\bsplit squat|\bstep ?up|\bbulgarian/, 'lunge'],
  [/\bsquat|\bleg press|\bhack\b|\bpendulum|\bsissy/, 'squat'],
  [/\bfly\b|\bflyes?\b|\bcrossover|\bpec deck/, 'flye'],
  [/\btricep|\bskull|\bpushdown|\bkickback|\bjm press|\btate press/, 'tricepsExtension'],
  [/\bpush ?ups?\b|\bdips?\b/, 'pushUp'],
  [/\boverhead press|\bshoulder press|\bmilitary|\barnold|\blandmine press|\bz press|\bpush press|\bbottoms up/, 'shoulderPress'],
  [/\bbench|\bchest press|\bfloor press|\bincline press|\bdecline press|\bpress\b/, 'benchPress'],
  [/\bwrist|\bcurl/, 'curl'],
  [/\bcrunch|\bab wheel|\brollout|\bsit ?ups?\b|\bjack ?knife/, 'crunch'],
  [/\bplank/, 'plank'],
  [/\bleg raise|\bknee raise|\btoes to bar|\bhanging/, 'legRaise'],
  [/\bback extension|\bhyperextension|\breverse hyper/, 'hyperextension'],
  [/\badduct|\babduct|\bhip\b/, 'hipStability'],
  [/\bcarry|\bfarmer|\bsuitcase/, 'carry'],
  [/\bclean\b|\bsnatch|\bjerk\b/, 'olympicLift'],
  [/\bwoodchop|\bchop\b|\bpallof|\btwist|\brotation/, 'chop'],
  [/\bneck\b/, 'shoulderStability'],
  [/\bjump|\bbox\b|\bplyo/, 'plyo'],
];
/* by the target muscle, when the name says nothing */
const BYMUS = { chest: 'benchPress', back: 'row', lats: 'pullUp', traps: 'shrug', quads: 'squat', hams: 'legCurl', glutes: 'hipRaise', calves: 'calfRaise',
  biceps: 'curl', triceps: 'tricepsExtension', fdelt: 'shoulderPress', sdelt: 'lateralRaise', rdelt: 'lateralRaise', abs: 'crunch', obliques: 'chop',
  forearms: 'curl', lowback: 'hyperextension', adductors: 'hipStability', abductors: 'hipStability', neck: 'shoulderStability' };

/* by hand, where neither the words nor the rules decide; null = Garmin has no category for it */
const BYID = { s_superman: 'hyperextension', s_dead_hang: 'pullUp', s_plate_pinch: 'carry', s_hand_gripper: 'carry',
  s_banded_lateral_walk: 'hipStability', s_banded_clamshell: 'hipStability', s_bird_dog: 'core', s_full_can_raise: 'shoulderStability',
  s_cool_down: 'warmUp', s_stretching: 'warmUp', s_mobility: 'warmUp', s_foam_rolling: 'warmUp',
  s_elliptical: 'elliptical', s_stair_climber: 'stairStepper', s_ski_erg: 'cardio', s_running: 'run',
  s_tibialis_raise: null, s_weighted_tibialis_raise: null, s_band_dorsiflexion: null, s_seated_tibialis_raise: null, s_tib_bar_raise: null };
const map = {}, stats = { named: 0, cat: 0, none: [] };
for (const e of OURS) {
  const w = words(e.name), eq = EQW[e.eq] || [];
  const want = key(Array.from(new Set(w.concat(eq))));
  const hit = BY[want] || BY[key(w)];
  let cat = null, sub = null;
  if (hit && hit.length === 1) { cat = hit[0][0]; sub = NAMES[cat][hit[0][1]]; stats.named++; }
  else {
    const n = e.name.toLowerCase();
    if (e.id in BYID) { cat = BYID[e.id]; if (cat) stats.cat++; else stats.none.push(e.id); if (cat) map[e.id] = [CAT[cat]]; continue; }
    for (const [re, c] of RULES) if (re.test(n)) { cat = c; break; }
    if (!cat) cat = BYMUS[(e.pri || [])[0]] || null;
    if (cat) stats.cat++; else stats.none.push(e.id);
  }
  if (cat) map[e.id] = sub == null ? [CAT[cat]] : [CAT[cat], sub];
}

const lines = [];
lines.push('/* OVERHUMAN — Garmin\'s exercise codes, and which of them each movement is');
lines.push('   GENERATED by scripts/garmin-exercises.js from the FIT SDK profile' + (VERSION.major != null ? ' ' + VERSION.major + '.' + VERSION.minor : '') + ' — do not edit by hand.');
lines.push('   GX_CAT: exercise_category key → number. GX_NAME: category key → {exercise-name key → number}.');
lines.push('   GX_MAP: catalogue id → [category] or [category, exercise name]. Used for workouts sent to the');
lines.push('   watch (data/garmin-training.js) and for sets read back from it (domain/garmin.js).');
lines.push('   Layer rule: files under domain/ never touch the DOM. */');
lines.push('const GX_CAT=' + JSON.stringify(CAT) + ';');
lines.push('const GX_NAME=' + JSON.stringify(NAMES) + ';');
lines.push('const GX_MAP=' + JSON.stringify(map) + ';');
lines.push('/* Movements Garmin has no category for (the tibialis): sent as a plain step with the name only. */');
lines.push('const GX_NONE=' + JSON.stringify(stats.none) + ';');
fs.writeFileSync(path.join(ROOT, 'public/js/domain/garmin-ex.js'), lines.join('\n') + '\n');
console.log(JSON.stringify({ catalogue: OURS.length, named: stats.named, categoryOnly: stats.cat, none: stats.none }));
