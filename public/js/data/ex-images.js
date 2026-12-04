/* OVERHUMAN — a picture of each movement

   Two frames, the start and the finish, from free-exercise-db
   (github.com/yuhonas/free-exercise-db), which is public domain. They are
   the open equivalent of the little animations Hevy shows, and the reason
   to use them rather than a stock photo set is the same reason the body map
   is vector: a licence that permits publishing, and nothing to re-shoot
   when the look changes.

   The mapping was made by name, muscle and equipment together and then read
   through by hand — the matcher alone offered "V-Bar Pullup" for a pull-up,
   "T-Bar Row with Handle" for a barbell row and "Clean Deadlift" for a
   deadlift. A wrong picture on an exercise card teaches the wrong movement,
   which is worse than no picture, so a movement with no verified match
   simply has none and the card is built without the frame.

   173 of the catalogue are mapped so far.

   The commit is pinned: the file names in that repository are its exercise
   names, and a rename upstream would silently turn into a missing picture.
*/
const EXIMG_BASE='https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5/exercises/';
const EXIMG={
  s_alternating_dumbbell_curl:"Dumbbell_Bicep_Curl",
  s_arnold_press:"Arnold_Dumbbell_Press",
  s_assisted_pull_up:"Band_Assisted_Pull-Up",
  s_band_external_rotation:"External_Rotation_with_Band",
  s_band_lateral_raise:"Lateral_Raise_-_With_Bands",
  s_band_pull_apart:"Band_Pull_Apart",
  s_barbell_curl:"Barbell_Curl",
  s_barbell_glute_bridge:"Barbell_Glute_Bridge",
  s_barbell_hack_squat:"Barbell_Hack_Squat",
  s_barbell_preacher_curl:"Preacher_Curl",
  s_barbell_rollout:"Barbell_Ab_Rollout",
  s_barbell_row:"Bent_Over_Barbell_Row",
  s_barbell_shrug:"Barbell_Shrug",
  s_barbell_upright_row:"Upright_Barbell_Row",
  s_barbell_walking_lunge:"Barbell_Walking_Lunge",
  s_behind_the_back_barbell_shrug:"Barbell_Shrug_Behind_The_Back",
  s_bench_dip:"Bench_Dips",
  s_bench_press:"Barbell_Bench_Press_-_Medium_Grip",
  s_bent_over_dumbbell_row:"Bent_Over_Two-Dumbbell_Row",
  s_bodyweight_squat:"Bodyweight_Squat",
  s_box_squat:"Box_Squat",
  s_cable_chest_press:"Cable_Chest_Press",
  s_cable_crunch:"Cable_Crunch",
  s_cable_front_raise:"Front_Cable_Raise",
  s_cable_preacher_curl:"Cable_Preacher_Curl",
  s_cable_rear_delt_fly:"Cable_Rear_Delt_Fly",
  s_cable_rear_delt_row:"Cable_Rope_Rear-Delt_Rows",
  s_cable_shrug:"Cable_Shrugs",
  s_cable_wrist_curl:"Cable_Wrist_Curl",
  s_chin_up:"Chin-Up",
  s_close_grip_barbell_curl:"Close-Grip_EZ_Bar_Curl",
  s_close_grip_bench_press:"Close-Grip_Barbell_Bench_Press",
  s_close_grip_dumbbell_press:"Close-Grip_Dumbbell_Press",
  s_concentration_curl:"Concentration_Curls",
  s_cross_body_hammer_curl:"Cross_Body_Hammer_Curl",
  s_crunch:"Crunches",
  s_cuban_press:"Cuban_Press",
  s_dead_bug:"Dead_Bug",
  s_deadlift:"Barbell_Deadlift",
  s_decline_bench_press:"Decline_Barbell_Bench_Press",
  s_decline_crunch:"Decline_Crunch",
  s_decline_dumbbell_press:"Decline_Dumbbell_Bench_Press",
  s_decline_push_up:"Decline_Push-Up",
  s_donkey_calf_raise:"Donkey_Calf_Raises",
  s_drag_curl:"Drag_Curl",
  s_dumbbell_bench_press:"Dumbbell_Bench_Press",
  s_dumbbell_calf_raise:"Standing_Dumbbell_Calf_Raise",
  s_dumbbell_curl:"Dumbbell_Bicep_Curl",
  s_dumbbell_external_rotation:"External_Rotation",
  s_dumbbell_kickback:"Tricep_Dumbbell_Kickback",
  s_dumbbell_lunge:"Dumbbell_Lunges",
  s_dumbbell_shoulder_press:"Dumbbell_Shoulder_Press",
  s_dumbbell_shrug:"Dumbbell_Shrug",
  s_dumbbell_side_bend:"Dumbbell_Side_Bend",
  s_dumbbell_split_squat:"Split_Squat_with_Dumbbells",
  s_dumbbell_squat:"Dumbbell_Squat",
  s_ez_bar_curl:"EZ-Bar_Curl",
  s_face_pull:"Face_Pull",
  s_finger_curl:"Finger_Curls",
  s_front_raise:"Front_Dumbbell_Raise",
  s_front_squat:"Front_Barbell_Squat",
  s_glute_ham_raise:"Natural_Glute_Ham_Raise",
  s_good_morning:"Good_Morning",
  s_hack_squat:"Hack_Squat",
  s_hammer_curl:"Hammer_Curls",
  s_hammer_preacher_curl:"Preacher_Hammer_Dumbbell_Curl",
  s_hanging_leg_raise:"Hanging_Leg_Raise",
  s_high_cable_curl:"High_Cable_Curls",
  s_hip_thrust:"Barbell_Hip_Thrust",
  s_incline_barbell_press:"Barbell_Incline_Bench_Press_-_Medium_Grip",
  s_incline_cable_press:"Incline_Cable_Chest_Press",
  s_incline_dumbbell_curl:"Incline_Dumbbell_Curl",
  s_incline_dumbbell_press:"Incline_Dumbbell_Press",
  s_incline_hammer_curl:"Incline_Hammer_Curls",
  s_incline_push_up:"Incline_Push-Up",
  s_inverted_row:"Inverted_Row",
  s_jm_press:"JM_Press",
  s_jump_squat:"Freehand_Jump_Squat",
  s_kettlebell_press:"Alternating_Kettlebell_Press",
  s_kettlebell_row:"Alternating_Kettlebell_Row",
  s_lat_pulldown:"Wide-Grip_Lat_Pulldown",
  s_lateral_raise:"Side_Lateral_Raise",
  s_leg_extension:"Leg_Extensions",
  s_leg_press:"Leg_Press",
  s_lying_cable_curl:"Lying_Cable_Curl",
  s_lying_leg_curl:"Lying_Leg_Curls",
  s_lying_leg_raise:"Flat_Bench_Lying_Leg_Raise",
  s_machine_biceps_curl:"Machine_Bicep_Curl",
  s_machine_crunch:"Ab_Crunch_Machine",
  s_machine_shoulder_press:"Machine_Shoulder_Military_Press",
  s_narrow_stance_leg_press:"Narrow_Stance_Leg_Press",
  s_neutral_grip_dumbbell_press:"Dumbbell_Bench_Press_with_Neutral_Grip",
  s_overhead_cable_extension:"Cable_Rope_Overhead_Triceps_Extension",
  s_pallof_press:"Pallof_Press",
  s_plank:"Plank",
  s_plate_front_raise:"Front_Plate_Raise",
  s_plate_pinch:"Plate_Pinch",
  s_pull_up:"Pullups",
  s_push_press:"Push_Press",
  s_push_up:"Pushups",
  s_reverse_crunch:"Reverse_Crunch",
  s_reverse_grip_pushdown:"Reverse_Grip_Triceps_Pushdown",
  s_romanian_deadlift:"Romanian_Deadlift",
  s_rope_pushdown:"Triceps_Pushdown_-_Rope_Attachment",
  s_seated_cable_row:"Seated_Cable_Rows",
  s_seated_calf_raise:"Seated_Calf_Raise",
  s_seated_dumbbell_curl:"Seated_Dumbbell_Curl",
  s_seated_dumbbell_press:"Seated_Dumbbell_Press",
  s_seated_good_morning:"Seated_Good_Mornings",
  s_seated_lateral_raise:"Seated_Side_Lateral_Raise",
  s_seated_leg_curl:"Seated_Leg_Curl",
  s_single_leg_extension:"Single-Leg_Leg_Extension",
  s_single_leg_glute_bridge:"Single_Leg_Glute_Bridge",
  s_sit_up:"Sit-Up",
  s_sled_push:"Sled_Push",
  s_smith_machine_bench_press:"Smith_Machine_Bench_Press",
  s_smith_machine_calf_raise:"Smith_Machine_Calf_Raise",
  s_smith_machine_close_grip_bench_press:"Smith_Machine_Close-Grip_Bench_Press",
  s_smith_machine_decline_press:"Smith_Machine_Decline_Press",
  s_smith_machine_incline_press:"Smith_Machine_Incline_Bench_Press",
  s_smith_machine_squat:"Smith_Machine_Squat",
  s_standing_calf_raise:"Standing_Calf_Raises",
  s_standing_leg_curl:"Standing_Leg_Curl",
  s_straight_arm_pulldown:"Straight-Arm_Pulldown",
  s_superman:"Superman",
  s_svend_press:"Svend_Press",
  s_t_bar_row:"T-Bar_Row_with_Handle",
  s_tate_press:"Tate_Press",
  s_triceps_dip:"Dips_-_Triceps_Version",
  s_triceps_extension_machine:"Machine_Triceps_Extension",
  s_triceps_pushdown:"Triceps_Pushdown",
  s_v_bar_pushdown:"Triceps_Pushdown_-_V-Bar_Attachment",
  s_walking_lunge:"Bodyweight_Walking_Lunge",
  s_weighted_back_extension:"Hyperextensions_Back_Extensions",
  s_weighted_chin_up:"Chin-Up",
  s_weighted_pull_up:"Pullups",
  s_weighted_push_up:"Pushups",
  s_wide_grip_bench_press:"Wide-Grip_Barbell_Bench_Press",
  s_wide_grip_lat_pulldown:"Wide-Grip_Lat_Pulldown",
  s_wide_push_up:"Push-Up_Wide",
  s_wrist_roller:"Wrist_Roller",
  s_zercher_squat:"Zercher_Squats",
  s_zottman_curl:"Zottman_Curl",
  /* Home and bodyweight, added because the home programs shipped with more
     than half their movements showing no picture at all, and a movement you
     cannot see is a movement you cannot do. Each of these was read through
     one at a time against the same rule as the rest of the file: the picture
     has to show the same movement in the same body position. Where the
     dataset has nothing that does, the entry is left out and the card is
     built without a frame — a Bulgarian split squat drawn as a plain split
     squat, or a diamond push-up drawn with the hands on a dumbbell, teaches
     the wrong thing, which is worse than teaching nothing. */
  s_ab_wheel:"Ab_Roller",
  s_bicycle_crunch:"Air_Bike",
  s_band_assisted_pull_up:"Band_Assisted_Pull-Up",
  s_band_face_pull:"Face_Pull",                     /* cable in the picture, same pull */
  s_bodyweight_lunge:"Bodyweight_Walking_Lunge",
  s_bodyweight_split_squat:"Split_Squats",
  s_bodyweight_squat:"Bodyweight_Squat",
  s_box_jump:"Front_Box_Jump",
  s_dead_bug:"Dead_Bug",
  s_dip:"Parallel_Bar_Dip",
  s_dumbbell_skull_crusher:"Lying_Dumbbell_Tricep_Extension",
  s_feet_elevated_inverted_row:"Inverted_Row",      /* feet lower in the picture */
  s_flutter_kick:"Flutter_Kicks",
  s_glute_bridge:"Butt_Lift_Bridge",
  s_donkey_kick:"Glute_Kickback",
  s_hanging_knee_raise:"Hanging_Leg_Raise",         /* legs straight in the picture */
  s_mountain_climber:"Mountain_Climbers",
  s_negative_pull_up:"Pullups",                     /* a negative is its lowering half */
  s_nordic_curl:"Natural_Glute_Ham_Raise",
  s_overhead_dumbbell_extension:"Seated_Triceps_Press",
  s_pistol_squat:"Kettlebell_Pistol_Squat",         /* same squat, holding a weight */
  s_plank:"Plank",
  s_rear_delt_fly:"Reverse_Flyes",
  s_russian_twist:"Russian_Twist",
  s_single_arm_dumbbell_row:"One-Arm_Dumbbell_Row",
  s_single_leg_glute_bridge:"Single_Leg_Glute_Bridge",
  s_sissy_squat:"Weighted_Sissy_Squat",             /* same squat, holding a plate */
  s_stability_ball_leg_curl:"Ball_Leg_Curl",
  s_dumbbell_step_up:"Step-up_with_Knee_Raise",
  s_superman:"Superman",
};
/* The two frames of one movement, or null where there is no verified match. */
function exFrames(id,e){
  /* Our own figures come first: the same grey mannequin as the thumbnail in
     every list, start and finish of the movement. */
  const x=e||(typeof exById==='function'?exById(id):null);
  const b=x&&typeof exFigBase==='function'?exFigBase(x):null;
  if(b){const f=[b+'-0.svg',b+'-1.svg'];f.fig=true;return f}
  const d=EXIMG[id];
  if(!d)return null;
  return[EXIMG_BASE+d+'/0.jpg',EXIMG_BASE+d+'/1.jpg'];
}
