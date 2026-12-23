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
   nothing more, nothing less, plural ignored) and Garmin's category does not
   name other equipment, or where BYNAME gives it by hand (checked name by name
   on 15 Dec: the same equipment, body position and grip family, nothing near).
   Every movement gets a CATEGORY by the rules below; a FIT workout step with a
   category and no name is valid and the watch shows the category. A movement
   with no category stops the script unless NONE_WHY says why. */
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
  forearms: 'curl', lowback: 'hyperextension', adductors: 'hipStability', abductors: 'hipStability', neck: 'shoulderStability',
  neckflex: 'shoulderStability' };

/* by hand, where neither the words nor the rules decide; null = Garmin has no category for it */
const BYID = { s_superman: 'hyperextension', s_dead_hang: 'pullUp', s_plate_pinch: 'carry', s_hand_gripper: 'carry',
  s_banded_lateral_walk: 'hipStability', s_banded_clamshell: 'hipStability', s_bird_dog: 'core', s_full_can_raise: 'shoulderStability',
  s_cool_down: 'warmUp', s_stretching: 'warmUp', s_mobility: 'warmUp', s_foam_rolling: 'warmUp',
  s_elliptical: 'elliptical', s_stair_climber: 'stairStepper', s_ski_erg: 'cardio', s_running: 'run',
  s_tibialis_raise: null, s_weighted_tibialis_raise: null, s_band_dorsiflexion: null, s_seated_tibialis_raise: null, s_tib_bar_raise: null };
/* Why a movement has no Garmin code at all: written into GX_NONE beside its id. A movement that no entry, rule or
   muscle gives a category, and that has no reason here, stops the script, so a new catalogue movement is never left
   out silently. */
const NONE_WHY = {
  s_tibialis_raise: 'Garmin has no category for the tibialis',
  s_weighted_tibialis_raise: 'Garmin has no category for the tibialis',
  s_seated_tibialis_raise: 'Garmin has no category for the tibialis',
  s_tib_bar_raise: 'Garmin has no category for the tibialis',
  /* warmUp/ankleDorsiflexionWithBand is the same movement, but the reader leaves warm-ups out of a strength session */
  s_band_dorsiflexion: 'Garmin has the banded dorsiflexion only as a warm-up, which is not read back as a set',
};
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
  s_half_kneeling_cable_chop: ['chop'],
  s_dumbbell_chop: ['chop','dumbbellChop'],
  s_kettlebell_windmill: ['core','kettlebellWindmill'],
  s_single_arm_kettlebell_swing: ['hipSwing','singleArmKettlebellSwing'],
  s_single_arm_dumbbell_swing: ['hipSwing','singleArmDumbbellSwing'],
  /* 14 Dec, the Garmin audit on Ivan's real watch export (Ivan: «Має бути все чітко і правильно»).
     The word match linked three movements to the wrong Garmin exercise: the bar dip to a suspension (TRX) dip,
     the back extension to a banded one, the gym warm-up to a running warm-up. The bar dip is Garmin's
     body-weight dip; the back extension and the warm-up have no exercise name of their own in Garmin's list,
     so they keep only the category; the banded name goes to the banded movement. */
  s_dip: ['tricepsExtension','bodyWeightDip'],
  s_back_extension: ['hyperextension'],
  s_band_back_extension: ['bandedExercises','backExtension'],
  s_warm_up: ['warmUp'],
  /* Common movements whose words differ from Garmin's name for the same lift, so the word match left them with
     the category alone. Ordered by how many of Ivan's watch sets carry the name. */
  s_incline_barbell_press: ['benchPress','inclineBarbellBenchPress'],
  s_cable_fly: ['flye','cableCrossover'],
  s_overhead_cable_extension: ['tricepsExtension','cableOverheadTricepsExtension'],
  s_pull_up: ['pullUp','pullUp'],
  s_face_pull: ['row','facePull'],
  s_russian_twist: ['core','russianTwist'],
  s_seated_dumbbell_curl: ['curl','seatedDumbbellBicepsCurl'],
  s_triceps_pushdown: ['tricepsExtension','tricepsPressdown'],
  s_bayesian_curl: ['curl','behindTheBackOneArmCableCurl'],
  s_single_arm_cable_rear_delt_fly: ['flye','singleArmStandingCableReverseFlye'],
  s_reverse_curl: ['curl','reverseGripBarbellBicepsCurl'],
  s_incline_dumbbell_press: ['benchPress','inclineDumbbellBenchPress'],
  s_barbell_curl: ['curl','barbellBicepsCurl'],
  s_zottman_curl: ['curl','standingZottmanBicepsCurl'],
  s_seated_dumbbell_press: ['shoulderPress','seatedDumbbellShoulderPress'],
  s_cable_curl: ['curl','cableBicepsCurl'],
  s_push_up: ['pushUp','pushUp'],
  s_rope_pushdown: ['tricepsExtension','ropePressdown'],
  s_crunch: ['crunch','crunch'],
  s_dumbbell_curl: ['curl','dumbbellBicepsCurl'],
  s_overhead_dumbbell_extension: ['tricepsExtension','overheadDumbbellTricepsExtension'],
  s_stiff_leg_deadlift: ['deadlift','barbellStraightLegDeadlift'],
  /* 15 Dec, the whole table checked by hand against the profile (Ivan: «Давай так і зробимо»). A movement takes
     Garmin's exercise name only where it is that very movement: the same equipment, the same body position, the
     same grip family. A near one keeps the category alone. Where Garmin names a seated twin (seatedDumbbellShoulderPress,
     seatedCalfRaise, seatedBarbellShoulderPress), its name without "seated" is the standing lift.
     First, the pairs that were wrong or filed under the wrong category: */
  s_alternating_dumbbell_shoulder_press: ['shoulderPress'],  // the seated press, was Garmin's standing one (Ivan, 14 Dec: seated and standing are two movements)
  s_donkey_kick: ['hipStability'],  // bodyweight, was the banded donkey kick
  s_fire_hydrant: ['hipStability'],  // bodyweight, was the banded fire hydrant
  s_around_the_world: ['flye'],  // a dumbbell, was the sandbag around-the-world
  s_reverse_plank: ['plank'],  // bodyweight, was the suspension (TRX) reverse plank
  s_elbow_to_knee: ['crunch','elbowToKneeCrunch'],  // the crunch, was the hanging knees-to-elbows
  s_swimming: ['cardio'],  // was the Pilates "swimming" back exercise; a swim is cardio, not a set read back
  /* Garmin names the jumping jack only under cardio, and the reader leaves cardio and warm-up out of a strength
     session (domain/garmin.js), so the set would not come back: it keeps the jumping category it had. */
  s_jumping_jack: ['plyo'],
  s_kettlebell_press: ['shoulderPress'],  // pressed overhead, was filed as a bench press
  s_assisted_dip: ['tricepsExtension'],  // Garmin files dips under triceps extension, as the dip itself
  s_prone_y_raise: ['shoulderStability'],  // Garmin files the Y, T, I and W raises under shoulder stability
  s_prone_t_raise: ['shoulderStability'],  // Garmin files the Y, T, I and W raises under shoulder stability
  s_cable_upright_row: ['shrug'],  // Garmin's upright rows are under shrug, as our other two
  s_decline_sit_up: ['sitUp'],  // a sit-up, as the sit-up
  s_battle_ropes: ['battleRope'],  // Garmin has a category for the ropes
  s_kettlebell_thruster: ['squat'],  // Garmin's thrusters are under squat
  s_press_under: ['olympicLift'],  // a snatch drill, not a bench press
  s_l_sit_hold: ['core'],  // Garmin's L-sit is under core, as our L Sit
  s_sled_pull: ['sled'],  // Garmin has a category for the sled; a pull is not its forward drag for certain
  s_high_knees: ['plyo'],  // running in place, was a squat; not cardio, which the reader leaves out of a strength session
  s_high_knee_skips: ['plyo'],  // skipping, was a squat; not cardio, which the reader leaves out of a strength session
  /* Garmin's crunch "leg extensions" is an ab exercise lying on the floor; it has no machine leg extension */
  s_leg_extension: ['squat'],
  /* Then the movements that had the category alone and have their own name in Garmin's list: */
  s_hip_thrust: ['hipRaise','barbellHipThrustWithBench'],
  s_incline_dumbbell_curl: ['curl','inclineDumbbellBicepsCurl'],
  s_ab_wheel: ['core','kneelingAbWheel'],
  s_plank: ['plank','plank'],
  s_decline_dumbbell_press: ['benchPress','declineDumbbellBenchPress'],
  s_neutral_grip_dumbbell_press: ['benchPress','neutralGripDumbbellBenchPress'],
  s_smith_machine_incline_press: ['benchPress','inclineSmithMachineBenchPress'],
  s_dumbbell_fly: ['flye','dumbbellFlye'],
  s_incline_dumbbell_fly: ['flye','inclineDumbbellFlye'],
  s_decline_dumbbell_fly: ['flye','declineDumbbellFlye'],
  s_wide_push_up: ['pushUp','wideHandsPushUp'],
  s_knee_push_up: ['pushUp','kneelingPushUp'],
  s_clap_push_up: ['pushUp','clappingPushUp'],
  s_reverse_grip_lat_pulldown: ['pullUp','reverseGripPulldown'],
  s_band_pulldown: ['bandedExercises','latpull'],
  s_single_arm_dumbbell_row: ['row','singleArmNeutralGripDumbbellRow'],
  s_bent_over_dumbbell_row: ['row','bentOverRowWithDumbell'],
  s_wide_grip_cable_row: ['row','wideGripSeatedCableRow'],
  s_underhand_cable_row: ['row','underhandGripCableRow'],
  s_inverted_row: ['row','invertedRow'],
  s_band_row: ['bandedExercises','row'],
  s_superman: ['hyperextension','supermanFromFloor'],
  s_behind_the_back_barbell_shrug: ['shrug','behindTheBackShrug'],
  s_band_lateral_raise: ['bandedExercises','lateralRaise'],
  s_dumbbell_scaption_raise: ['lateralRaise','scaption'],
  s_dumbbell_shoulder_press: ['shoulderPress','dumbbellShoulderPress'],
  s_smith_machine_shoulder_press: ['shoulderPress','smithMachineOverheadPress'],
  s_seated_overhead_press: ['shoulderPress','seatedBarbellShoulderPress'],
  s_plate_front_raise: ['shoulderPress','weightPlateFrontRaise'],
  s_rear_delt_fly: ['lateralRaise','bentOverLateralRaise'],
  s_chest_supported_rear_delt_fly: ['flye','faceDownInclineReverseFlye'],
  s_seated_rear_delt_fly: ['lateralRaise','seatedRearLateralRaise'],
  s_band_pull_apart: ['bandedExercises','pullApart'],
  s_band_face_pull: ['bandedExercises','facePull'],
  s_ez_bar_curl: ['curl','standingEzBarBicepsCurl'],
  s_alternating_dumbbell_curl: ['curl','alternatingDumbbellBicepsCurl'],
  s_rope_hammer_curl: ['curl','cableHammerCurl'],
  s_concentration_curl: ['curl','oneArmConcentrationCurl'],
  s_cable_preacher_curl: ['curl','preacherCurlWithCable'],
  s_band_curl: ['bandedExercises','curl'],
  s_kettlebell_curl: ['curl','kettlebellBicepsCurl'],
  s_reverse_grip_pushdown: ['tricepsExtension','reverseGripTricepsPressdown'],
  s_overhead_ez_bar_extension: ['tricepsExtension','ezBarOverheadTricepsExtension'],
  s_dumbbell_skull_crusher: ['tricepsExtension','dumbbellLyingTricepsExtension'],
  s_cable_skull_crusher: ['tricepsExtension','cableLyingTricepsExtension'],
  s_ez_bar_skull_crusher: ['tricepsExtension','lyingEzBarTricepsExtension'],
  s_zercher_squat: ['squat','zercherSquat'],
  s_kettlebell_goblet_squat: ['squat','kettlebellSquat'],
  s_bodyweight_squat: ['squat','airSquat'],
  s_jump_squat: ['plyo','bodyWeightJumpSquat'],
  s_wall_sit: ['squat','bodyWeightWallSquat'],
  s_bodyweight_lunge: ['lunge','lunge'],
  s_sled_push: ['sled','push'],
  s_backward_sled_drag: ['sled','backwardDrag'],
  s_single_leg_romanian_deadlift: ['deadlift','singleLegRomanianDeadliftWithDumbbell'],
  s_slider_leg_curl: ['legCurl','slidingLegCurl'],
  s_stability_ball_leg_curl: ['legCurl','swissBallHipRaiseAndLegCurl'],
  s_glute_bridge: ['hipRaise','hipRaise'],
  s_barbell_glute_bridge: ['hipRaise','barbellHipThrustOnFloor'],
  s_single_leg_glute_bridge: ['hipRaise','singleLegHipRaise'],
  s_cable_hip_abduction: ['hipStability','standingCableHipAbduction'],
  s_banded_lateral_walk: ['bandedExercises','lateralBandWalks'],
  s_lateral_lunge: ['lunge','dumbbellSideLunge'],
  s_banded_clamshell: ['bandedExercises','clamShells'],
  s_single_leg_calf_raise: ['calfRaise','singleLegStandingCalfRaise'],
  s_dumbbell_calf_raise: ['calfRaise','standingDumbbellCalfRaise'],
  s_barbell_calf_raise: ['calfRaise','standingBarbellCalfRaise'],
  s_reverse_crunch: ['crunch','reverseCrunch'],
  s_sit_up: ['sitUp','sitUp'],
  s_bicycle_crunch: ['crunch','bicycleCrunch'],
  s_side_plank: ['plank','sidePlank'],
  s_lying_leg_raise: ['legRaise','lyingStraightLegRaise'],
  s_dumbbell_side_bend: ['core','weightedSideBend'],
  s_mountain_climber: ['plank','mountainClimber'],
  s_side_lying_hip_abduction: ['hipStability','sideLyingLegRaise'],
  s_banded_hip_adduction: ['bandedExercises','legAdduction'],
  s_adductor_slide: ['hipStability','slidingHipAdduction'],
  s_ninety_ninety_external_rotation: ['shoulderStability','90DegreeCableExternalRotation'],
  s_ball_slam: ['plyo','medicineBallSlam'],
  s_bear_crawl: ['plank','bearCrawl'],
  s_suspension_biceps_curl: ['suspension','curl'],
  s_burpee_over_the_bar: ['totalBody','totalBodyBurpeeOverBar'],
  s_band_chest_fly: ['bandedExercises','fly'],
  s_suspension_chest_fly: ['suspension','chestFly'],
  s_band_chest_press: ['bandedExercises','chestPress'],
  s_clean: ['olympicLift','barbellSquatClean'],
  s_clean_and_press: ['olympicLift','cleanAndPress'],
  s_band_deadlift: ['bandedExercises','deadlift'],
  s_band_front_raise: ['bandedExercises','frontRaise'],
  s_suspension_jack_knife: ['core','trxSuspendedJackknife'],
  s_jumping_lunge: ['plyo','alternatingJumpLunge'],
  s_kettlebell_snatch: ['olympicLift','singleArmKettlebellSnatch'],
  s_shoulder_taps: ['plank','straightArmPlankWithShoulderTouch'],
  s_band_squat: ['bandedExercises','squat'],
  s_suspension_squat: ['suspension','squat'],
  s_suspension_triceps_extension: ['suspension','tricepPress'],
  s_downward_dog: ['pose','downwardFacingDog'],
  s_spiderman: ['plank','spidermanPlank'],  // our card: a plank bringing each knee to the elbow on the same side
  s_elliptical: ['elliptical','elliptical'],
  s_stair_climber: ['stairStepper','stairStepper'],
  s_running: ['run','run'],
  /* 21 Dec the catalogue renamed Cable Kickback to Cable Triceps Kickback (same id), and the word match lost
     Garmin's name for it: kept by hand, the pair it had. */
  s_cable_kickback: ['tricepsExtension','cableKickback'],
  /* T-GX 2 (11 Dec, ported 22 Dec): Garmin's name for movements already here that carried only a category */
  s_dumbbell_external_rotation: ['shoulderStability','seatedDumbbellExternalRotation'],  // our card: seated, elbow on the knee
  s_glute_kickback_on_floor: ['hipStability','quadrupedHipExtension'],  // our card: on all fours, the heel driven up and back
  /* T-GX 2: the movements added for Garmin names, each its exact name in the FIT profile */
  s_quarter_squat: ['squat','barbellQuarterSquat'],
  s_heels_elevated_barbell_squat: ['squat','barbellSquatWithHeelsRaised'],
  s_overhead_dumbbell_squat: ['squat','overheadDumbbellSquat'],
  s_dumbbell_crossover_step_up: ['squat','crossoverDumbbellStepUp'],
  s_front_foot_elevated_barbell_split_squat: ['lunge','elevatedFrontFootBarbellSplitSquat'],
  s_overhead_dumbbell_split_squat: ['lunge','overheadDumbbellSplitSquat'],
  s_sliding_lateral_lunge: ['lunge','slidingLateralLunge'],
  s_overhead_dumbbell_reverse_lunge: ['lunge','overheadDumbbellReverseLunge'],
  s_offset_dumbbell_lunge: ['lunge','offsetDumbbellLunge'],
  s_single_leg_deadlift_to_row: ['deadlift','dumbbellSingleLegDeadliftToRow'],
  s_single_arm_dumbbell_deadlift: ['deadlift','singleArmDeadlift'],
  s_stiff_leg_deadlift_to_row: ['row','barbellStraightLegDeadliftToRow'],
  s_single_leg_foot_elevated_glute_bridge: ['hipRaise','singleLegHipRaiseWithFootOnBench'],
  s_stability_ball_glute_bridge: ['hipRaise','hipRaiseWithFeetOnSwissBall'],
  s_band_glute_bridge: ['bandedExercises','gluteBridge'],
  s_single_leg_donkey_calf_raise: ['calfRaise','singleLegDonkeyCalfRaise'],
  s_single_leg_dumbbell_calf_raise: ['calfRaise','singleLegStandingDumbbellCalfRaise'],
  s_single_leg_bent_knee_calf_raise: ['calfRaise','singleLegBentKneeCalfRaise'],
  s_band_calf_raise: ['bandedExercises','calfRaises'],
  s_single_leg_dumbbell_row: ['row','oneLeggedDumbbellRow'],
  s_single_arm_inverted_row: ['row','singleArmInvertedRow'],
  s_weighted_inverted_row: ['row','weightedInvertedRow'],
  s_suspension_face_pull: ['suspension','facePull'],
  s_hammer_curl_to_press: ['curl','hammerCurlToPress'],
  s_close_grip_ez_bar_curl: ['curl','closeGripEzBarBicepsCurl'],
  s_wide_grip_ez_bar_curl: ['curl','wideGripEzBarBicepsCurl'],
  s_reverse_ez_bar_curl: ['curl','reverseEzBarCurl'],
  s_side_lying_internal_rotation: ['shoulderStability','lyingInternalRotation'],
  s_band_internal_rotation: ['shoulderStability','bandInternalRotation'],
  s_single_arm_dumbbell_floor_press: ['benchPress','oneArmFloorPress'],
  s_stability_ball_dumbbell_press: ['benchPress','swissBallDumbbellChestPress'],
  s_stability_ball_dumbbell_fly: ['flye','swissBallDumbbellFlye'],
  s_suspension_chest_press: ['suspension','chestPress'],
  s_spiderman_push_up: ['pushUp','spidermanPushUp'],
  s_hindu_push_up: ['pushUp','hinduPushUp'],
  s_push_up_plus: ['pushUp','pushUpPlus'],
  s_behind_the_back_smith_machine_shrug: ['shrug','behindTheBackSmithMachineShrug'],
  s_band_upright_row: ['bandedExercises','uprightRow'],
  s_band_triceps_kickback: ['bandedExercises','tricepKickback'],
  s_double_crunch: ['crunch','doubleCrunch'],
  s_mcgill_curl_up: ['crunch','mcgillCurlUp'],
  s_weighted_hanging_leg_raise: ['legRaise','weightedHangingLegRaise'],
  s_hanging_single_leg_raise: ['legRaise','hangingSingleLegRaise'],
  s_plank_with_arm_raise: ['plank','plankWithArmRaise'],
  s_ghd_sit_up: ['sitUp','ghdSitUps'],
  s_bent_knee_v_up: ['sitUp','bentKneeVUp'],
  s_overhead_carry: ['carry','overheadCarry'],
  s_waiter_carry: ['carry','dumbbellWaiterCarry'],
  s_barbell_lateral_step_up: ['squat','barbellLateralStepUp'],
  s_dumbbell_clean: ['olympicLift','dumbbellClean'],
  s_stability_ball_back_extension: ['hyperextension','swissBallBackExtension'],
  s_band_leg_curl: ['bandedExercises','hamstringCurls'],
  s_band_leg_extension: ['bandedExercises','legExtension'],
  s_suspension_leg_curl: ['suspension','hamstringCurl'],
};
/* Read back only: more of Garmin's names for a movement that already has its one name above (a workout sent to
   the watch carries that one). "Weighted" is how the watch says a load was used on the same lift; Garmin's plain
   "back squats" is not here, because Ivan's sets under it carry no load, so it may not be the barbell lift. A name
   here is the same movement, not a near one; a near one goes in NEAR. */
const ALSO = {
  'squat/weightedBackSquats': 's_back_squat',
  'pullUp/standingCablePullover': 's_straight_arm_pulldown',
  'row/bentOverRowWithBarbell': 's_barbell_row',
  'calfRaise/weightedSeatedCalfRaise': 's_seated_calf_raise',
  'calfRaise/weightedStandingCalfRaise': 's_standing_calf_raise',
  'lateralRaise/weightedRingDip': 's_ring_dip',
  /* 15 Dec: another of Garmin's words for a movement named above */
  'pushUp/wideGripPushUp': 's_wide_push_up',
  'row/seatedUnderhandGripCableRow': 's_underhand_cable_row',
  'curl/standingAlternatingDumbbellCurls': 's_alternating_dumbbell_curl',
  'tricepsExtension/reverseGripPressdown': 's_reverse_grip_pushdown',
  'row/bandedFacePulls': 's_band_face_pull',
  'pushUp/chestPressWithBand': 's_band_chest_press',
  'squat/squatsWithBand': 's_band_squat',
  'plyo/jumpSquat': 's_jump_squat',
  'lunge/weightedCurtsyLunge': 's_curtsy_lunge',
  'olympicLift/splitJerk': 's_split_jerk',
  'lateralRaise/barMuscleUp': 's_muscle_up',
  /* T-GX 2 (11 Dec, ported 22 Dec): Garmin names that are one of ours under other words — only the grip, the
     handle, the tempo, the arms or the lean differs (one movement = one entry, Ivan, 13 Dec) */
  'squat/prisonerSquat': 's_bodyweight_squat',             // the hands behind the head
  'row/ropeHandleCableRow': 's_seated_cable_row',          // a rope on the handle
  'row/facePullWithExternalRotation': 's_face_pull',       // our face pull ends turned out
  'row/towelGripInvertedRow': 's_inverted_row',            // towels for a grip
  'pullUp/towelPullUp': 's_pull_up',                       // towels for a grip
  'pullUp/30DegreeLatPulldown': 's_lat_pulldown',          // the lean back the card already allows
  'pushUp/wallPushUp': 's_incline_push_up',                // the hands raised as high as they go
  'legRaise/legLoweringDrill': 's_lying_leg_raise',        // the lowering half of the same raise
  'plank/plankWithKneeToElbow': 's_spiderman',             // the knee to the elbow from a plank
  'plank/straightArmPlank': 's_plank',                     // the plank on the hands, which the card allows
  'sitUp/negativeSitUp': 's_sit_up',                       // a slow lowering
  'sitUp/butterflySitUp': 's_sit_up',                      // the soles together
  'squat/kettlebellSwingOverhead': 's_kettlebell_swing',   // the bell swung higher
};
/* Offered first, never chosen: the closest movement of ours for a Garmin name that is not quite any of them.
   The word match ranked these out of the three it offers. */
const NEAR = {
  'tricepsExtension/suspendedDip': ['s_ring_dip'],
  'tricepsExtension/weightedSuspendedDip': ['s_ring_dip'],
  'suspension/dip': ['s_ring_dip'],
  'pullUp/kneelingUnderhandGripLatPulldown': ['s_reverse_grip_lat_pulldown'],
  /* a plié squat is a sumo squat; ours carries a dumbbell and the watch's name says no equipment */
  'squat/plieSquat': ['s_sumo_squat'],
  'squat/weightedPlieSquat': ['s_sumo_squat'],
};
/* A word match is taken only where Garmin's category does not name other equipment: the bodyweight donkey kick and
   fire hydrant once took the banded ones' names, the reverse plank the suspension one's. */
const EQCAT = { bandedExercises: e => e.eq === 'band', suspension: e => /^suspension\b/i.test(e.name), sandbag: () => false,
  sled: e => /\bsled\b/i.test(e.name), battleRope: e => /\bbattle rope/i.test(e.name) };
const eqFits = (e, c) => !EQCAT[c] || EQCAT[c](e);
const map = {}, stats = { named: 0, cat: 0, none: [] };
for (const e of OURS) {
  if (e.id in BYNAME) {
    const [c, n] = BYNAME[e.id];
    if (!(c in CAT) || (n && !(n in NAMES[c]))) throw new Error('BYNAME: ' + e.id + ' -> ' + c + '/' + n + ' is not in the FIT profile');
    map[e.id] = n ? [CAT[c], NAMES[c][n]] : [CAT[c]]; n ? stats.named++ : stats.cat++; continue;
  }
  const w = words(e.name), eq = EQW[e.eq] || [];
  const want = key(Array.from(new Set(w.concat(eq))));
  const hit = (BY[want] || BY[key(w)] || []).filter(([c]) => eqFits(e, c));
  let cat = null, sub = null;
  if (hit.length === 1) { cat = hit[0][0]; sub = NAMES[cat][hit[0][1]]; stats.named++; }
  else {
    const n = e.name.toLowerCase();
    if (e.id in BYID) { cat = BYID[e.id]; if (cat) stats.cat++; else if (NONE_WHY[e.id]) stats.none.push(e.id); else throw new Error('BYID: ' + e.id + ' has no reason in NONE_WHY'); if (cat) map[e.id] = [CAT[cat]]; continue; }
    for (const [re, c] of RULES) if (re.test(n)) { cat = c; break; }
    if (!cat) cat = BYMUS[(e.pri || [])[0]] || null;
    if (cat) stats.cat++; else stats.none.push(e.id);
  }
  if (!cat && !NONE_WHY[e.id]) throw new Error('no Garmin category for ' + e.id + ' (' + e.name + '): give it one in BYNAME or a reason in NONE_WHY');
  if (cat) map[e.id] = sub == null ? [CAT[cat]] : [CAT[cat], sub];
}

/* A pair two movements claim names neither (domain/garmin-link.js), so a hand entry that collides is a mistake. */
const claimed = {};
for (const [id, v] of Object.entries(map)) if (v.length > 1) (claimed[v[0] + '/' + v[1]] = claimed[v[0] + '/' + v[1]] || []).push(id);
for (const id of Object.keys(BYNAME)) { const v = map[id]; if (v && v.length > 1 && claimed[v[0] + '/' + v[1]].length > 1) throw new Error('BYNAME: ' + id + ' shares its pair with ' + claimed[v[0] + '/' + v[1]].join(',')); }
const ids = new Set(OURS.map(e => e.id));
const pairOf = (where, k) => {
  const [c, n] = k.split('/');
  if (!(c in CAT) || !(n in (NAMES[c] || {}))) throw new Error(where + ': ' + k + ' is not in the FIT profile');
  return [c, n];
};
const also = {}, near = {};
for (const [k, id] of Object.entries(ALSO)) {
  const [c, n] = pairOf('ALSO', k);
  if (!ids.has(id)) throw new Error('ALSO: ' + id + ' is not in the catalogue');
  if (claimed[CAT[c] + '/' + NAMES[c][n]]) throw new Error('ALSO: ' + k + ' is already the name of ' + claimed[CAT[c] + '/' + NAMES[c][n]].join(','));
  also[c + '|' + n] = id;
}
for (const [k, list] of Object.entries(NEAR)) {
  const [c, n] = pairOf('NEAR', k);
  list.forEach(id => { if (!ids.has(id)) throw new Error('NEAR: ' + id + ' is not in the catalogue'); });
  near[c + '|' + n] = list.slice();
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
lines.push('/* Movements Garmin has no code for, each with the reason: sent as a plain step with the name only. */');
lines.push('const GX_NONE=' + JSON.stringify(Object.fromEntries(stats.none.map(id => [id, NONE_WHY[id]]))) + ';');
lines.push('/* Read back only: more Garmin names ("category|name") for a movement GX_MAP already names — the loaded variant, another word for the same lift. */');
lines.push('const GX_ALSO=' + JSON.stringify(also) + ';');
lines.push('/* Offered first when the watch names this, never chosen for the person: the closest movement of ours. */');
lines.push('const GX_NEAR=' + JSON.stringify(near) + ';');
fs.writeFileSync(path.join(ROOT, 'public/js/domain/garmin-ex.js'), lines.join('\n') + '\n');
console.log(JSON.stringify({ catalogue: OURS.length, named: stats.named, categoryOnly: stats.cat, none: stats.none }));
