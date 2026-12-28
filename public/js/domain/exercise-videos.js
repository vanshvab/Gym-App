/* OVERHUMAN — a technique video for each movement

   Ivan, 11 Dec: every exercise gets a short video of a person doing exactly
   that movement, silent or in English. The video is never downloaded or kept:
   the card shows our own placeholder, and only a tap puts YouTube's
   privacy-enhanced player (youtube-nocookie.com) on the page, muted, inline.
   Until that tap nothing is requested from YouTube or Google.

   Sources, in order: Renaissance Periodization (Dr Mike Israetel's team — the
   clips filmed for their hypertrophy app: 10-20 seconds of the movement and
   nothing else), Jeff Nippard (long Technique Tuesday episodes, cut to the
   chapter that demonstrates the lift with start/end), then PureGym's
   "Exercise demonstrations" (short how-to clips from a large gym chain).
   No sponsored, promotional or doubtful channels.

   How every entry was checked, 11 Dec:
     · oEmbed (youtube.com/oembed) answered 200 — the video exists and its
       owner allows embedding — and named the channel below as its author;
     · the title said this movement, and frames from the clip were looked at
       against the catalogue's own description (grip, kit, stance). A clip of
       a variant is NOT used for the movement next to it: a leaning one-arm
       cable raise is not the cable lateral raise, a dumbbell reverse curl is
       not the barbell one. When in doubt the movement gets no video
       (EXVID_NONE says why) — no video is better than a wrong one.
     · start/end: 0 means the whole clip; a longer video plays only the
       chapter that shows the technique.

   Shape: catalogue id → {videoId, start, end (seconds, 0 = none), channel
   (key of EXVID_CHANNELS), lang (spoken language, if any; the player is
   muted anyway), checked (date the match was confirmed by eye), how (what
   was checked: 'title+frames' = oEmbed author and title, then frames 1-3 of
   the clip looked at against the catalogue's description; 'chapters+frames'
   = the same for the chapter given by start/end), title (the video's title
   on YouTube at the check, so a reviewer can see what was matched)}.
   Rule 12 (hierarchy): every entry here was matched by looking at it.

   Audit, 14 Dec (Ivan: check every exercise, nothing invented): all 206
   entries checked again the same way; 11 showed another variant and were
   taken out to EXVID_NONE with what the clip showed; two of
   them matched a movement of their own exactly and moved there (the
   kettlebell goblet clip, the one-arm cable rear delt clip). The verdict for each
   id is in test/fixtures/video-check.json, and the test holds EXVID to
   exactly that file's 'ok' set.

   Audit, 15 Dec (second pass, same method; for the one chapter, Jeff
   Nippard's RDL, the chapter itself was watched at 1:35, 2:20, 3:05 and
   3:55): all 197 entries exist, embed and name the recorded channel and
   title. One showed another variant: the single-leg hip thrust clip holds a
   dumbbell across the hips, so it left the bodyweight card and went to
   Single Leg Dumbbell Hip Thrust, which it matches exactly (shoulders on a
   box, one foot planted, dumbbell on the hips). The count stays 197.

   Layer rule: files under domain/ and core/ never touch the DOM.
*/
const EXVID_CHANNELS={
  rp:'Renaissance Periodization',
  jn:'Jeff Nippard',
  pg:'PureGym'
};
const EXVID={
  s_ab_wheel:{videoId:'SBO5aFR09D4',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do Ab Wheel Roll Outs"},
  s_alternating_dumbbell_curl:{videoId:'iixND1P2lik',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Alternating Dumbbell Curl"},
  s_archer_push_up:{videoId:'wJKLatFY-aU',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do An Archer Push up"},
  s_arnold_press:{videoId:'jeJttN2EWCo',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do The Arnold Press"},
  s_assisted_chin_up:{videoId:'L4ChTwrXTjc',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Assisted Underhand Pullup"},
  s_assisted_dip:{videoId:'yZ83t4mrPrI',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Assisted Dip"},
  s_assisted_pull_up:{videoId:'8ygapPMYK1I',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Assisted Normal Grip Pullup"},
  s_back_extension:{videoId:'5_ejbGfdAQE',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"45 Degree Back Raise"},
  s_back_squat:{videoId:'i7J5h7BJ07g',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"High Bar Squat"},
  s_barbell_curl:{videoId:'JnLFSFurrqQ',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Barbell Curl Normal Grip"},
  s_barbell_front_raise:{videoId:'_ikCPws1mbE',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Barbell Front Raise"},
  s_barbell_glute_bridge:{videoId:'DQv1IMQDbE4',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do A Barbell Glute Bridge"},
  s_barbell_row:{videoId:'6FZHJGzMFEc',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Barbell Bent Over Row"},
  s_barbell_shrug:{videoId:'M_MjF5Nm_h4',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Barbell Shrug"},
  s_barbell_split_squat:{videoId:'VfsPxffCAd0',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Barbell Split Squat"},
  s_barbell_step_up:{videoId:'hbIMKzHuglA',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do Barbell Step Ups"},
  s_barbell_sumo_squat:{videoId:'4eDJa5MnAmY',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Sumo Squat"},
  s_barbell_upright_row:{videoId:'um3VVzqunPU',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Barbell Upright Row"},
  s_barbell_walking_lunge:{videoId:'_meXEWq5MOQ',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Barbell Walking Lunge"},
  s_belt_squat:{videoId:'L__-j2v_LPM',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Belt Squat"},
  s_bench_dip:{videoId:'qrS6aa0aQ9I',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do A Bodyweight Tricep Dip"},
  s_bench_press:{videoId:'gMgvBspQ9lk',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Medium Grip Bench Press"},
  s_bent_over_dumbbell_row:{videoId:'5PoEksoJNaw',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Two Arm Dumbbell Row"},
  s_bicycle_crunch:{videoId:'wnuLak2onoA',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"AB EXERCISE - How to do a bicycle crunch"},
  s_bodyweight_lunge:{videoId:'g8-Ge9S0aUw',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do A Forward Lunge"},
  s_bodyweight_squat:{videoId:'l83R5PblSMA',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Leg exercise - How to bodyweight squat"},
  s_box_jump:{videoId:'k7dmYdknbac',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do Box Jumps"},
  s_burpee:{videoId:'1yPltRIm59E',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do Burpees"},
  s_cable_chest_press:{videoId:'sh92B-_2O48',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A Cable Chest Press"},
  s_cable_crunch:{videoId:'6GMKPQVERzw',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Rope Crunch"},
  s_cable_curl:{videoId:'opFVuRi_3b8',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Cable EZ Bar Curl"},
  s_cable_fly:{videoId:'4mfLHnFL0Uw',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Cable Flye"},
  s_cable_front_raise:{videoId:'vtH93qBItdk',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do A Cable Front Raise"},
  s_cable_pull_through:{videoId:'pv8e6OSyETE',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Cable Pull Through"},
  s_cable_shrug:{videoId:'YykmcX2b-LY',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Cable Shrug"},
  s_cable_upright_row:{videoId:'qr3ziolhjvQ',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Cable Upright Row"},
  s_cable_wrist_curl:{videoId:'WVAaKJvToe0',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Cable Wrist Curl"},
  s_chest_supported_dumbbell_row:{videoId:'tZUYS7X50so',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Incline Dumbbell Row"},
  s_chest_supported_row:{videoId:'_FrrYQxA6kc',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Machine Chest Supported Row"},
  s_chin_up:{videoId:'9JC1EwqezGY',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Underhand Pullup"},
  s_close_grip_barbell_curl:{videoId:'pUS6HBQjRmc',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Barbell Curl Narrow Grip"},
  s_close_grip_bench_press:{videoId:'FiQUzPtS90E',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Narrow Grip Bench Press"},
  s_close_grip_lat_pulldown:{videoId:'IjoFCmLX7z0',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do A Close Grip Lat Pulldown"},
  s_concentration_curl:{videoId:'llD6MImgqe8',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do Concentration Curls"},
  s_dead_bug:{videoId:'ZSYRZKYOf28',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Deadbug Demo: How To Do Deadbugs & Form Tips"},
  s_deadlift:{videoId:'AweC3UaM14o',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Deadlift"},
  s_decline_dumbbell_fly:{videoId:'7NlIkLqcgnw',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A Decline Dumbell Fly"},
  s_decline_dumbbell_press:{videoId:'4R_GwRhG0rY',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Decline Dumbbell Press"},
  s_decline_push_up:{videoId:'QBlYp-EwHlo',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A Decline Push Up"},
  s_deficit_deadlift:{videoId:'X-uKkAukJVA',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Deficit Deadlift"},
  s_deficit_push_up:{videoId:'gmNlqsE3Onc',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Deficit Pushup"},
  s_diamond_push_up:{videoId:'K8bKxVcwjrk',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do A Diamond Push up"},
  s_dip:{videoId:'4LA1kF7yCGo',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Dip"},
  s_dumbbell_bench_press:{videoId:'YQ2s_Y7g5Qk',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Flat Dumbbell Bench Press"},
  s_dumbbell_curl:{videoId:'MtXdEcW3Eog',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Double Arm Curl (Dumbbell Bicep Curl)"},
  s_dumbbell_floor_press:{videoId:'T0Y3OBF1bNI',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do A Dumbbell Floor Press"},
  s_dumbbell_fly:{videoId:'JFm8KbhjibM',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Flat Dumbbell Flye"},
  s_dumbbell_hip_thrust:{videoId:'ETnhBWeWK74',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do A Dumbbell Hip Thrust"},
  s_dumbbell_kickback:{videoId:'JPmbMOu4IYw',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do A Tricep Kickback"},
  s_dumbbell_preacher_curl:{videoId:'fuK3nFvwgXk',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Dumbbell Single Arm Preacher Curl"},
  s_dumbbell_pullover:{videoId:'jQjWlIwG4sI',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Dumbbell Pullover"},
  s_dumbbell_reverse_curl:{videoId:'X5df_LHBVKQ',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do Reverse Curls (Pronated Bicep Curl)"},
  s_dumbbell_shoulder_press:{videoId:'Raemd3qWgJc',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Standing Dumbbell Shoulder Press"},
  s_dumbbell_shrug:{videoId:'_t3lrPI6Ns4',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Dumbbell Shrug"},
  s_dumbbell_skull_crusher:{videoId:'jPjhQ2hsAds',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Dumbbell Skullcrusher"},
  s_dumbbell_split_squat:{videoId:'pjAewD4LxXs',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"DB Split Squat"},
  s_dumbbell_step_up:{videoId:'DxUNi119Qzs',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A Dumbbell Step Up"},
  s_dumbbell_upright_row:{videoId:'Ub6QruNKfbY',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Dumbbell Upright Row"},
  s_ez_bar_preacher_curl:{videoId:'sxA__DoLsgo',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"EZ Bar Preacher Curl"},
  s_face_pull:{videoId:'-MODnZdnmAQ',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Cable Rope Facepull"},
  s_front_raise:{videoId:'hRJ6tR5-if0',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Dumbbell Front Raise"},
  s_front_squat:{videoId:'HHxNbhP16UE',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Front Squat"},
  s_glute_bridge:{videoId:'tqp5XQPpTxY',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do A Glute Bridge"},
  s_glute_ham_raise:{videoId:'SBGYSfoqyfU',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Glute Ham Raise"},
  s_good_morning:{videoId:'dEJ0FTm-CEk',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"High Bar Good Morning"},
  s_gorilla_row:{videoId:'01z4jm3ClZc',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do Gorilla Rows"},
  s_hack_squat:{videoId:'rYgNArpwE7E',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Hack Squat"},
  s_hammer_curl:{videoId:'XOEL4MgekYE',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Hammer Curl"},
  s_hanging_knee_raise:{videoId:'RD_A-Z15ER4',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Hanging Knee Raise"},
  s_hanging_leg_raise:{videoId:'7FwGZ8qY5OU',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Hanging Straight Leg Raise"},
  s_hip_abduction_machine:{videoId:'G_8LItOiZ0Q',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Use The Seated Hip Abductor (Outer Thigh)"},
  s_hip_adduction_machine:{videoId:'CjAVezAggkI',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Use The Seated Thigh Adduction (Hip Adduction) Machine"},
  s_hip_thrust:{videoId:'EF7jXP17DPE',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Barbell Hip Thrust"},
  s_hollow_hold:{videoId:'eJh4JmC80Q8',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Hollow Body Hold"},
  s_incline_barbell_press:{videoId:'lJ2o89kcnxY',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Incline Medium Grip Bench Press"},
  s_incline_dumbbell_curl:{videoId:'aTYlqC_JacQ',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Incline Dumbbell Curl"},
  s_incline_dumbbell_fly:{videoId:'8oR5hBwbIBc',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Incline Dumbbell Flye"},
  s_incline_dumbbell_press:{videoId:'5CECBjd7HLQ',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Incline Dumbbell Press"},
  s_incline_machine_press:{videoId:'TrTSvn5-MTk',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Incline Machine Chest Press"},
  s_incline_push_up:{videoId:'yAbg3_pJKvw',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do An Incline Push Up"},
  s_inverted_row:{videoId:'KOaCM1HMwU0',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Inverted Row"},
  s_iso_lateral_chest_press:{videoId:'0Wa9CfRXUkA',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Hammer Machine Chest Press"},
  s_jm_press:{videoId:'Tih5iHyELsE',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"JM Press"},
  s_jump_squat:{videoId:'BRfxI2Es2lE',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Jump Squat"},
  s_jumping_jack:{videoId:'ttVmvj88Zwc',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do Jumping Jacks"},
  s_jumping_lunge:{videoId:'O-rntsAALBo',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do Jumping Lunges"},
  s_kettlebell_goblet_squat:{videoId:'zBV3ceGyAxw',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-14',how:'title+frames',title:"How To Do A Goblet squat"},
  s_kettlebell_swing:{videoId:'6A0yJetx7hg',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A Kettlebell Swing Correctly"},
  s_knee_push_up:{videoId:'X9sGmsGYYE0',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Press Up From Knees (Modified Press Up)"},
  s_landmine_chest_press:{videoId:'6sH6vyWduNU',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A Landmine Chest Press"},
  s_landmine_squat:{videoId:'YxaXaZxVcDU',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A Landmine Squat"},
  s_lat_pulldown:{videoId:'EUIri47Epcg',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Normal Grip Pulldown"},
  s_lateral_raise:{videoId:'OuG1smZTsQQ',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Lateral Raise"},
  s_leg_extension:{videoId:'m0FOpMEgero',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Leg Extension"},
  s_leg_press:{videoId:'yZmx_Ac3880',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Leg Press"},
  s_leg_press_calf_raise:{videoId:'KxEYX_cuesM',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Leg Press Calves"},
  s_low_incline_dumbbell_press:{videoId:'B09ZkYsnKko',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Low Incline Dumbbell Press"},
  s_lying_leg_curl:{videoId:'n5WDXD_mpVY',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Lying Leg Curl"},
  s_machine_chest_press:{videoId:'NwzUje3z0qY',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Machine Chest Press"},
  s_machine_crunch:{videoId:'-OUSBPnHvsQ',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Machine Crunch"},
  s_machine_glute_kickback:{videoId:'NLDBFtSNhqg',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Machine Glute Kickback"},
  s_machine_high_row:{videoId:'gg5hwJuv6KI',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Hammer High Row"},
  s_machine_hip_thrust:{videoId:'ZSPmIyX9RZs',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Machine Hip Thrust"},
  s_machine_low_row:{videoId:'opjbouBmUWg',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Hammer Low Row"},
  s_machine_pullover:{videoId:'oxpAl14EYyc',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Machine Pullover"},
  s_machine_shoulder_press:{videoId:'WvLMauqrnK8',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Machine Shoulder Press"},
  s_mountain_climber:{videoId:'kLh-uczlPLg',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do Mountain Climbers"},
  s_negative_pull_up:{videoId:'jBSMDqs7OzM',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do Negative Pull Ups"},
  s_neutral_grip_lat_pulldown:{videoId:'--utaPT7XYQ',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Parallel Pulldown"},
  s_neutral_grip_pull_up:{videoId:'XWt6FQAK5wM',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Parallel Grip Pullup"},
  s_nordic_curl:{videoId:'Wo746janD2E',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do Nordic Curls"},
  s_one_arm_push_up:{videoId:'Al8P5s_D4Kc',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A One Arm Push up"},
  s_overhead_cable_extension:{videoId:'1u18yJELsh0',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Cable Overhead Triceps Extension"},
  s_overhead_ez_bar_extension:{videoId:'IdZ7HXnatko',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"EZ Bar Overhead Triceps Exension"},
  s_overhead_press:{videoId:'G2qpTG1Eh40',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Standing Barbell Shoulder Press"},
  s_overhead_squat:{videoId:'hwTmhZs0jSY',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do An Overhead Squat"},
  s_pec_deck:{videoId:'O-OBCfyh9Fw',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Pec Deck Flye"},
  s_pike_push_up:{videoId:'9NLyrC2joJs',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do A Pike Push up"},
  s_pistol_squat:{videoId:'TvYYJMAGtcA',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do Pistol Squats"},
  s_plank:{videoId:'Ff4_A3y7JR0',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Front Plank"},
  s_plank_push_up:{videoId:'56vUOad6Irs',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A Plank To Push Up"},
  s_preacher_curl:{videoId:'Ja6ZlIDONac',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Machine Preacher Curl"},
  s_pull_up:{videoId:'iWpoegdfgtc',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Normal Grip Pullup"},
  s_push_up:{videoId:'mm6_WcoCVTA',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Pushup"},
  s_rack_pull:{videoId:'9vYBWV5OeKg',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A Rack Pull"},
  s_rear_delt_fly:{videoId:'34gVHrkaiz0',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Bent Lateral Raise"},
  s_renegade_row:{videoId:'Q28cLuweLv4',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A Renegade Row"},
  s_reverse_crunch:{videoId:'XY8KzdDcMFg',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A Reverse Crunch"},
  s_reverse_grip_lat_pulldown:{videoId:'VprlTxpB1rk',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Underhand Pulldown"},
  s_reverse_lunge:{videoId:'D-c2CWwEweo',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"DB Reverse Lunge"},
  s_reverse_pec_deck:{videoId:'5YK4bgzXDp0',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Machine Reverse Flye"},
  s_reverse_wrist_curl:{videoId:'UcwgCTkVvIQ',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do Wrist Extensions"},
  s_romanian_deadlift:{videoId:'_oyxCn2iSjU',start:82,end:260,channel:'jn',lang:'en',checked:'2026-12-13',how:'chapters+frames',title:"HOW TO DO ROMANIAN DEADLIFTS (RDLs): Build Beefy Hamstrings With Perfect Technique"},
  s_rope_pushdown:{videoId:'-xa-6cQaZKY',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Rope Pushdown"},
  s_russian_twist:{videoId:'99T1EfpMwPA',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A Russian Twist"},
  s_seal_row:{videoId:'4H2ItXwUTp8',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Seal Row"},
  s_seated_cable_row:{videoId:'UCXxvVItLoM',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Seated Cable Row"},
  s_seated_dumbbell_calf_raise:{videoId:'3ZRe_QpvRPg',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do A Seated Calf Raise"},
  s_seated_dumbbell_press:{videoId:'HzIiNhHhhtA',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Seated Dumbbell Shoulder Press"},
  s_seated_good_morning:{videoId:'odZqvU3KCS8',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A Seated Good Morning"},
  s_seated_lateral_raise:{videoId:'xDrYB81QXmY',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do A Seated Lateral Raise"},
  s_seated_leg_curl:{videoId:'Orxowest56U',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Seated Leg Curl"},
  s_seated_overhead_press:{videoId:'IuzRCN6eG6Y',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Seated Barbell Shoulder Press"},
  s_side_plank:{videoId:'KzEakx0Oja8',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Side Plank"},
  s_single_arm_cable_pushdown:{videoId:'Cp_bShvMY4c',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Cable Single Arm Pushdown"},
  s_single_arm_cable_rear_delt_fly:{videoId:'er15V96hG5U',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-14',how:'title+frames',title:"How To Do Cable Rear Delt Flyes"},
  s_single_arm_dumbbell_row:{videoId:'DMo3HJoawrU',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Single Arm Supported Dumbbell Row"},
  s_single_arm_kettlebell_swing:{videoId:'sxtfgmzhXvE',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A One Arm Kettlebell Swing"},
  s_single_arm_lat_pulldown:{videoId:'LPahgWM7eUU',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do Single Lat Pulldowns"},
  s_single_leg_calf_raise:{videoId:'_gEx2ijsmNM',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Single Leg Stair Claves"},
  s_single_leg_dumbbell_hip_thrust:{videoId:'1u-b25VJVFU',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-15',how:'title+frames',title:"How To Do Single Leg Hip Thrusts"},
  s_single_leg_extension:{videoId:'82IuSLk5zNc',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A Single Leg Extension"},
  s_single_leg_glute_bridge:{videoId:'sVfp4LN9niA',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do A Single Leg Glute Bridge"},
  s_single_leg_press:{videoId:'sxF9BcDt-yY',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A Single Leg Press"},
  s_single_leg_romanian_deadlift:{videoId:'hk80eAoQshc',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do A Single Leg Deadlift"},
  s_sit_up:{videoId:'T3XsCC2Td1g',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do Sit Ups"},
  s_skull_crusher:{videoId:'l3rHYPtMUo8',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Barbell Skullcrusher"},
  s_sled_push:{videoId:'QwscR2BhdEg',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do The Sled Push"},
  s_smith_machine_bench_press:{videoId:'O5viuEPDXKY',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Smith Machine Bench Press"},
  s_smith_machine_calf_raise:{videoId:'hh5516HCu4k',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Smith Machine Calves"},
  s_smith_machine_close_grip_bench_press:{videoId:'qf_FTh3QyYs',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Smith Machine Narrow Grip Bench Press"},
  s_smith_machine_incline_press:{videoId:'8urE8Z8AMQ4',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Smith Machine Incline Press"},
  s_smith_machine_row:{videoId:'3QcJggd_L24',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Smith Machine Row"},
  s_smith_machine_shoulder_press:{videoId:'OLqZDUUD2b0',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Smith Machine Seated Shoulder Press"},
  s_smith_machine_squat:{videoId:'-eO_VydErV0',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Feet Forward Smith Squat"},
  s_spider_curl:{videoId:'ke2shAeQ0O8',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Dumbbell Spider Curl"},
  s_standing_cable_glute_kickback:{videoId:'SqO-VUEak2M',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do Cable Kickbacks"},
  s_stiff_leg_deadlift:{videoId:'CN_7cz3P-1U',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Stiff Legged Deadlift"},
  s_straight_arm_pulldown:{videoId:'G9uNaXGTJ4w',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Straight Arm Pulldown"},
  s_straight_bar_pushdown:{videoId:'6Fzep104f0s',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Cable Triceps Pushdown"},
  s_sumo_deadlift:{videoId:'pfSMst14EFk',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Sumo Deadlift"},
  s_t_bar_row:{videoId:'yPis7nlbqdY',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"T Bar Row"},
  s_toe_touch:{videoId:'9iEI95-eZWk',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do Toe Touches"},
  s_toes_to_bar:{videoId:'UmWDstJQz9Y',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do Toes To Bar Exercise"},
  s_trap_bar_deadlift:{videoId:'v709aJKv-gM',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Trap Bar Deadlift"},
  s_triceps_extension_machine:{videoId:'Bx8ga1BLHLE',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Machine Triceps Extension"},
  s_triceps_pushdown:{videoId:'6Fzep104f0s',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Cable Triceps Pushdown"},
  s_v_up:{videoId:'BIOM5eSsJ_8',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"V-Up"},
  s_walking_lunge:{videoId:'eFWCn5iEbTU',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Dumbbell Walking Lunge"},
  s_wall_sit:{videoId:'6Li55TURhVg',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A Wall Sit"},
  s_wide_grip_bench_press:{videoId:'EeE3f4VWFDo',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Wide Grip Bench Press"},
  s_wide_grip_lat_pulldown:{videoId:'YCKPD4BSD2E',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Wide Grip Pulldown"},
  s_wide_grip_pull_up:{videoId:'GRgWPT9XSQQ',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-13',how:'title+frames',title:"Wide Grip Pullup"},
  s_wide_push_up:{videoId:'UFa702F5WnY',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do Wide Grip Push up"},
  s_wrist_curl:{videoId:'2wPpcJBe03o',start:0,end:0,channel:'rp',lang:'en',checked:'2026-12-11',how:'title+frames',title:"Dumbbell Bench Wrist Curl"},
  s_zercher_squat:{videoId:'_fXBhqQWj64',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-13',how:'title+frames',title:"How To Do A Zercher Squat"},
  s_zottman_curl:{videoId:'27l5XYDMNYQ',start:0,end:0,channel:'pg',lang:'en',checked:'2026-12-11',how:'title+frames',title:"How To Do A Zottman Curl"}
};
/* Looked at and deliberately left without a video, with the reason. Every
   other movement without one has simply not been reviewed yet (batches of
   100, most used first). */
const EXVID_NONE={
  s_cable_lateral_raise:'the clips found are a leaning or a two-cable variant, not the one-arm raise the card describes',
  s_standing_calf_raise:'no clip of the standing calf machine; the stair and Smith clips are their own movements',
  s_seated_calf_raise:'no clip of the seated calf machine; the dumbbell-on-knees clip belongs to Seated Dumbbell Calf Raise',
  s_single_arm_cable_curl:'the one-arm curl clip found uses a dumbbell, not a cable',
  s_overhead_dumbbell_extension:'the clip found does not show clearly one dumbbell held in both hands',
  s_bodyweight_split_squat:'both split squat clips found are loaded with a barbell',
  s_reverse_curl:'the reverse curl clip found uses dumbbells; it is on Dumbbell Reverse Curl',
  s_cable_kickback:'the cable kickback clip found is the glute kickback; it is on Standing Cable Glute Kickback',
  s_z_press:'the Z press clip found uses dumbbells; the card describes a barbell',
  s_plate_pinch:'the clip found pinches one plate; the card describes two smooth plates',
  s_pallof_press:'the Pallof press clip found uses a band; the card describes a cable',
  s_sumo_squat:'the sumo squat clips found use a barbell; the card describes one dumbbell (the barbell clip is on Barbell Sumo Squat)',
  s_neck_curl:'no clip from a source on the list',
  s_neck_extension:'no clip from a source on the list',
  s_bodyweight_calf_raise:'audit 14 Dec, the clip that was here was wrong: the lifter holds a weight plate in one hand: a loaded stair calf raise, not the bodyweight one the card describes',
  s_bulgarian_split_squat:'audit 14 Dec, the clip that was here was wrong: no load: hands clasped at the chest, body weight only; the card is the dumbbell Bulgarian split squat',
  s_cable_rear_delt_fly:'audit 14 Dec, the clip that was here was wrong: one arm pulling one cable across the body; the card describes two crossed cables pulled out with both arms',
  s_curtsy_lunge:'audit 14 Dec, the clip that was here was wrong: no load: hands on the hips, body weight only; the card is the dumbbell curtsy lunge',
  s_decline_sit_up:'audit 14 Dec, the clip that was here was wrong: the lifter holds a weight plate on the chest: a loaded decline sit-up, not the bodyweight one the card describes',
  s_donkey_kick:'audit 14 Dec, the clip that was here was wrong: the working leg opens almost straight up and back (a straight-leg kickback); the card keeps the knee bent and lifts it',
  s_farmers_walk:'audit 14 Dec, the clip that was here was wrong: carries two kettlebells; the card describes a dumbbell in each hand',
  s_goblet_squat:'audit 14 Dec, the clip that was here was wrong: holds a kettlebell at the chest; the card describes one dumbbell',
  s_machine_lateral_raise:'audit 14 Dec, the clip that was here was wrong: a standing plate-loaded raise machine gripped by handles; the card describes a seated machine with pads on the outsides of the arms',
  s_pendlay_row:'audit 14 Dec, the clip that was here was wrong: the bar stays in the air around knee height with the torso at about 45 degrees: a bent-over row, not a row that starts every rep from the floor with the torso horizontal',
  s_single_leg_hip_thrust:'audit 15 Dec, the clip that was here was wrong: the lifter holds a dumbbell across the hips; the card is the bodyweight single-leg hip thrust (the clip moved to Single Leg Dumbbell Hip Thrust)'
};

/* Our own clips, played from our own server instead of YouTube (Ivan, 28 Dec: «можеш його додати замість відео з
   Ютубу»). The mannequin of the body map doing the movement, made with Recraft from our own figure and looked at frame by
   frame; the file and its first frame live in public/media/ex/<file>.mp4 and .webp. Where a movement has one, the card
   plays it and not the YouTube entry above, which stays in EXVID as it was audited. Shape: catalogue id → {file, made
   (date), how (what made it and what was checked), note (what the check found, so a reviewer sees it)}. */
const EXVID_OWN={
  s_bench_press:{file:'s_bench_press',made:'2026-12-28',how:'Recraft image_to_video (Seedance 2.5) from our mannequin; frames looked at',
    note:'one full rep from locked arms; at the bottom the bar comes closer to the upper chest than mid-chest (shown to Ivan)'}
};
/* Our own still of the movement for its card (Ivan, 28 Dec: the mannequin on the machine or with the weight, «щоб було
   дуже гарно видно, що і як»; he looked at each one: «плюс-мінус окей, нехай буде»). Made with Recraft from our figure,
   technique looked at by eye; public/media/ex/<id>.webp. Shown on the card's Technique tab above the video; the list
   thumbnails stay the mannequin (CLAUDE.md, Ivan 15 Dec). */
const EXVID_PIC=['s_lat_pulldown','s_seated_cable_row','s_barbell_row','s_pull_up','s_back_squat','s_deadlift','s_overhead_press'];
const exVideoPic=id=>EXVID_PIC.indexOf(id)>=0?'/media/ex/'+id+'.webp':'';
const EXVID_MEDIA='/media/ex/';
/* our own clip for a movement, or null */
function exVideoOwn(id){
  return Object.prototype.hasOwnProperty.call(EXVID_OWN,id)?EXVID_OWN[id]:null;
}
const exVideoOwnSrc=o=>o&&/^[a-z0-9_]+$/.test(o.file)?EXVID_MEDIA+o.file+'.mp4':'';
const exVideoOwnPoster=o=>o&&/^[a-z0-9_]+$/.test(o.file)?EXVID_MEDIA+o.file+'.webp':'';

const EXVID_HOST='https://www.youtube-nocookie.com/embed/';
/* the entry for a movement, or null (custom movements never have one) */
function exVideo(id){
  return Object.prototype.hasOwnProperty.call(EXVID,id)?EXVID[id]:null;
}
function exVideoChannel(v){return v&&EXVID_CHANNELS[v.channel]||''}
/* The player's address. Muted and inline always (iOS would otherwise go full
   screen); autoplay, because it is built only after the tap that asked for it;
   no related videos from other channels at the end. A whole short clip loops,
   which is what a technique demonstration wants; a chapter of a long video
   plays once from start to end. */
function exVideoUrl(v){
  if(!v||!/^[A-Za-z0-9_-]{11}$/.test(v.videoId))return '';
  const q=['autoplay=1','mute=1','playsinline=1','rel=0','modestbranding=1','iv_load_policy=3','hl=en'];
  if(v.start>0)q.push('start='+(v.start|0));
  if(v.end>0)q.push('end='+(v.end|0));
  if(!(v.start>0)&&!(v.end>0))q.push('loop=1','playlist='+v.videoId);
  return EXVID_HOST+v.videoId+'?'+q.join('&');
}
