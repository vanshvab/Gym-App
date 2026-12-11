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
/* The movements added on 11 Dec for names Garmin lists: its exact exercise name where one of its names is this
   movement under other words (the word match above cannot see "Board Press" = barbellBoardBenchPress), else only the
   category. A name that is not in that category's table stops the script. */
const BYNAME = {
  s_spoto_press: ['benchPress'],
  s_board_press: ['benchPress','barbellBoardBenchPress'],
  s_reverse_grip_incline_bench_press: ['benchPress','reverseGripInclineBenchPress'],
  s_neutral_grip_incline_dumbbell_press: ['benchPress','neutralGripDumbbellInclineBenchPress'],
  s_alternating_dumbbell_bench_press: ['benchPress','alternatingDumbbellChestPress'],
  s_single_arm_incline_dumbbell_press: ['benchPress'],
  s_incline_dumbbell_squeeze_press: ['benchPress'],
  s_single_arm_pec_deck: ['flye'],
  s_hand_release_push_up: ['pushUp','handReleasePushUp'],
  s_staggered_hands_push_up: ['pushUp','staggeredHandsPushUp'],
  s_landmine_chest_press: ['benchPress'],
  s_kettlebell_chest_press: ['benchPress','kettlebellChestPress'],
  s_alternating_dumbbell_row: ['row','alternatingDumbbellRow'],
  s_standing_cable_row: ['row','cableRowStanding'],
  s_kroc_row: ['row'],
  s_ez_bar_pullover: ['pullUp','ezBarPullover'],
  s_close_grip_chin_up: ['pullUp','closeGripChinUp'],
  s_mixed_grip_pull_up: ['pullUp','mixedGripPullUp'],
  s_wide_grip_barbell_shrug: ['shrug','wideGripBarbellShrug'],
  s_single_leg_back_extension: ['hyperextension','singleLegBackExtension'],
  s_single_arm_cable_row_with_rotation: ['row','singleArmCableRowAndRotation'],
  s_alternating_dumbbell_shoulder_press: ['shoulderPress','alternatingDumbbellShoulderPress'],
  s_cheat_curl: ['curl','cheatingBarbellBicepsCurl'],
  s_alternating_incline_dumbbell_curl: ['curl','alternatingInclineDumbbellBicepsCurl'],
  s_behind_the_back_reverse_wrist_curl: ['curl','behindTheBackBarbellReverseWristCurl'],
  s_dumbbell_radial_deviation: ['curl'],
  s_dumbbell_pronation_and_supination: ['curl'],
  s_lying_triceps_extension_to_close_grip_press: ['tricepsExtension','lyingTricepsExtensionToCloseGripBenchPress'],
  s_single_arm_overhead_dumbbell_extension: ['tricepsExtension','singleArmDumbbellOverheadTricepsExtension'],
  s_wide_stance_barbell_squat: ['squat','wideStanceBarbellSquat'],
  s_wide_stance_goblet_squat: ['squat','wideStanceGobletSquat'],
  s_dumbbell_front_squat: ['squat','dumbbellFrontSquat'],
  s_anderson_squat: ['squat'],
  s_spanish_squat: ['squat'],
  s_banded_terminal_knee_extension: ['squat'],
  s_dumbbell_lateral_step_up: ['squat','lateralDumbbellStepUp'],
  s_single_leg_box_squat: ['squat','singleLegBenchSquat'],
  s_shrimp_squat: ['squat'],
  s_barbell_split_squat: ['lunge','barbellSplitSquat'],
  s_heel_elevated_goblet_squat: ['squat'],
  s_barbell_single_leg_deadlift: ['deadlift','singleLegBarbellDeadlift'],
  s_zercher_good_morning: ['legCurl','zercherGoodMorning'],
  s_band_good_morning: ['legCurl','bandGoodMorning'],
  s_b_stance_romanian_deadlift: ['deadlift'],
  s_landmine_romanian_deadlift: ['deadlift'],
  s_trap_bar_romanian_deadlift: ['deadlift'],
  s_kettlebell_sumo_deadlift: ['deadlift','kettlebellSumoDeadlift'],
  s_snatch_grip_deadlift: ['deadlift','wideGripBarbellDeadlift'],
  s_single_leg_seated_leg_curl: ['legCurl'],
  s_single_leg_lying_leg_curl: ['legCurl'],
  s_sliding_reverse_lunge: ['lunge','reverseSlidingLunge'],
  s_deficit_reverse_lunge: ['lunge'],
  s_barbell_side_lunge: ['lunge','barbellSideLunge'],
  s_banded_hip_thrust: ['hipRaise'],
  s_b_stance_hip_thrust: ['hipRaise'],
  s_marching_glute_bridge: ['hipRaise','marchingHipRaise'],
  s_seated_banded_hip_abduction: ['hipStability'],
  s_single_leg_seated_calf_raise: ['calfRaise'],
  s_hack_squat_calf_raise: ['calfRaise'],
  s_hanging_oblique_knee_raise: ['crunch','hangingKneeRaiseObliqueCrunch'],
  s_incline_reverse_crunch: ['crunch','inclineReverseCrunch'],
  s_elevated_feet_plank: ['plank','elevatedFeetPlank'],
  s_extended_plank: ['plank','extendedPlank'],
  s_side_plank_with_leg_lift: ['plank','sidePlankWithLegLift'],
  s_half_kneeling_cable_chop: ['chop','halfKneelingRotationalChop'],
  s_dumbbell_chop: ['chop','dumbbellChop'],
  s_kettlebell_windmill: ['core','kettlebellWindmill'],
  s_single_arm_kettlebell_swing: ['hipSwing','singleArmKettlebellSwing'],
  s_single_arm_dumbbell_swing: ['hipSwing','singleArmDumbbellSwing'],
  s_quarter_squat: ['squat', 'barbellQuarterSquat'],
  s_heel_elevated_barbell_squat: ['squat', 'barbellSquatWithHeelsRaised'],
  s_overhead_dumbbell_squat: ['squat', 'overheadDumbbellSquat'],
  s_prisoner_squat: ['squat', 'prisonerSquat'],
  s_crossover_step_up: ['squat', 'crossoverDumbbellStepUp'],
  s_front_foot_elevated_barbell_split_squat: ['lunge', 'elevatedFrontFootBarbellSplitSquat'],
  s_overhead_dumbbell_split_squat: ['lunge', 'overheadDumbbellSplitSquat'],
  s_sliding_lateral_lunge: ['lunge', 'slidingLateralLunge'],
  s_overhead_dumbbell_reverse_lunge: ['lunge', 'overheadDumbbellReverseLunge'],
  s_offset_dumbbell_lunge: ['lunge', 'offsetDumbbellLunge'],
  s_single_leg_deadlift_to_row: ['deadlift', 'dumbbellSingleLegDeadliftToRow'],
  s_single_arm_dumbbell_deadlift: ['deadlift', 'singleArmDeadlift'],
  s_swiss_ball_hip_raise_and_leg_curl: ['legCurl', 'swissBallHipRaiseAndLegCurl'],
  s_single_leg_hip_raise_with_foot_on_bench: ['hipRaise', 'singleLegHipRaiseWithFootOnBench'],
  s_quadruped_hip_extension: ['hipStability', 'quadrupedHipExtension'],
  s_swiss_ball_glute_bridge: ['hipRaise', 'hipRaiseWithFeetOnSwissBall'],
  s_single_leg_donkey_calf_raise: ['calfRaise', 'singleLegDonkeyCalfRaise'],
  s_single_leg_dumbbell_calf_raise: ['calfRaise', 'singleLegStandingDumbbellCalfRaise'],
  s_single_leg_bent_knee_calf_raise: ['calfRaise', 'singleLegBentKneeCalfRaise'],
  s_one_leg_dumbbell_row: ['row', 'oneLeggedDumbbellRow'],
  s_rope_cable_row: ['row', 'ropeHandleCableRow'],
  s_face_pull_with_external_rotation: ['row', 'facePullWithExternalRotation'],
  s_stiff_leg_deadlift_to_row: ['row', 'barbellStraightLegDeadliftToRow'],
  s_single_arm_inverted_row: ['row', 'singleArmInvertedRow'],
  s_towel_inverted_row: ['row', 'towelGripInvertedRow'],
  s_weighted_inverted_row: ['row', 'weightedInvertedRow'],
  s_30_degree_lat_pulldown: ['pullUp', '30DegreeLatPulldown'],
  s_towel_pull_up: ['pullUp', 'towelPullUp'],
  s_decline_hammer_curl: ['curl', 'declineHammerCurl'],
  s_hammer_curl_to_press: ['curl', 'hammerCurlToPress'],
  s_close_grip_ez_bar_curl: ['curl', 'closeGripEzBarBicepsCurl'],
  s_wide_grip_ez_bar_curl: ['curl', 'wideGripEzBarBicepsCurl'],
  s_reverse_ez_bar_curl: ['curl', 'reverseEzBarCurl'],
  s_seated_dumbbell_external_rotation: ['shoulderStability', 'seatedDumbbellExternalRotation'],
  s_side_lying_internal_rotation: ['shoulderStability', 'lyingInternalRotation'],
  s_band_internal_rotation: ['shoulderStability', 'bandInternalRotation'],
  s_one_arm_dumbbell_floor_press: ['benchPress', 'oneArmFloorPress'],
  s_swiss_ball_dumbbell_chest_press: ['benchPress', 'swissBallDumbbellChestPress'],
  s_swiss_ball_dumbbell_fly: ['flye', 'swissBallDumbbellFlye'],
  s_spiderman_push_up: ['pushUp', 'spidermanPushUp'],
  s_hindu_push_up: ['pushUp', 'hinduPushUp'],
  s_wall_push_up: ['pushUp', 'wallPushUp'],
  s_push_up_plus: ['pushUp', 'pushUpPlus'],
  s_behind_the_back_smith_machine_shrug: ['shrug', 'behindTheBackSmithMachineShrug'],
  s_double_crunch: ['crunch', 'doubleCrunch'],
  s_mcgill_curl_up: ['crunch', 'mcgillCurlUp'],
  s_weighted_hanging_leg_raise: ['legRaise', 'weightedHangingLegRaise'],
  s_hanging_single_leg_raise: ['legRaise', 'hangingSingleLegRaise'],
  s_leg_lowering_drill: ['legRaise', 'legLoweringDrill'],
  s_plank_with_arm_raise: ['plank', 'plankWithArmRaise'],
  s_plank_with_knee_to_elbow: ['plank', 'plankWithKneeToElbow'],
  s_high_plank: ['plank', 'straightArmPlank'],
  s_negative_sit_up: ['sitUp', 'negativeSitUp'],
  s_butterfly_sit_up: ['sitUp', 'butterflySitUp'],
  s_ghd_sit_up: ['sitUp', 'ghdSitUps'],
  s_bent_knee_v_up: ['sitUp', 'bentKneeVUp'],
  s_overhead_carry: ['carry', 'overheadCarry'],
  s_waiter_carry: ['carry', 'dumbbellWaiterCarry'],
  s_overhead_kettlebell_swing: ['squat', 'kettlebellSwingOverhead'],
  s_barbell_lateral_step_up: ['squat', 'barbellLateralStepUp'],
  s_dumbbell_clean: ['olympicLift', 'dumbbellClean'],
  s_swiss_ball_back_extension: ['hyperextension', 'swissBallBackExtension'],
  s_band_hamstring_curl: ['bandedExercises', 'hamstringCurls'],
  s_band_upright_row: ['bandedExercises', 'uprightRow'],
  s_band_triceps_kickback: ['bandedExercises', 'tricepKickback'],
  s_band_glute_bridge: ['bandedExercises', 'gluteBridge'],
  s_band_leg_extension: ['bandedExercises', 'legExtension'],
  s_band_calf_raise: ['bandedExercises', 'calfRaises'],
  s_suspension_hamstring_curl: ['suspension', 'hamstringCurl'],
  s_suspension_face_pull: ['suspension', 'facePull'],
  s_suspension_chest_press: ['suspension', 'chestPress'],
};
const map = {}, stats = { named: 0, cat: 0, none: [] };
for (const e of OURS) {
  if (e.id in BYNAME) {
    const [c, n] = BYNAME[e.id];
    if (!(c in CAT) || (n && !(n in NAMES[c]))) throw new Error('BYNAME: ' + e.id + ' -> ' + c + '/' + n + ' is not in the FIT profile');
    map[e.id] = n ? [CAT[c], NAMES[c][n]] : [CAT[c]]; n ? stats.named++ : stats.cat++; continue;
  }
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
