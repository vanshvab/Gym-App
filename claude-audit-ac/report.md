# Catalogue audit — range digit + A, B, C (🔎1)

168 movements in `domain/catalog.js` whose English name starts with a digit, A, B or C. 🏋2's Garmin movements had not landed in main when the range was taken; any new digit/A/B/C rows that land later are not in this list. Seen and written 11–12 Dec 2026.

## Numbers

- Checked: **168 of 168**, every field: names en/uk, primary/secondary muscles, type, equipment, station, track, technique, both photo frames looked at by eye, Garmin code, search words.
- Data fixed: **21 rows** (muscles, track, stations), **44 Garmin codes** (9 wrong categories, 35 exact names), **13 Ukrainian names**.
- Photos: 84 right, **10 replaced**, **5 added**, **45 wrong** (another lift in the photo), 25 had none and nothing honest exists in the open set. After the removals: **99 with a checked photo, 69 without** (better none than wrong).
- Technique: **150 cards rewritten** as the movement's own text (144 were a family template plus one line, 6 own texts improved); **18 own texts checked and kept**. Shared lines with any other card in the whole catalogue: 0. Template wording: 0.

## State (12 Dec, 01:00)

1. **Data fixes + photo replacements/additions + manifest + test**: green (286/286), in the ship queue. Hash to the coordinator once it lands. Commit "Catalogue audit A-C, part 1".
2. **45 wrong photos**: marked `wrong` in `test/catalogue-audit-ac.photos.json` with what each shows, pinned until the D–K auditor's shared per-range photo check lands (coordinator, 12 Dec); then they come out in one commit.
3. **Technique + Ukrainian names**: ready locally as `public/js/data/strings/exd-ac.js` (keys `exd.desc/s1../m1../safe.<id>`, `exn.<id>`, English first; gender and lang tests green on it). Waits for the shared adapter `domain/exercise-text.js`.

## Missing / unsure (not guessed)

- **No photo (69 after removals):** no correct match in free-exercise-db. Another open-licence source was not searched.
- **For the coordinator, cross-range:**
  - Conditioning rows count as direct hypertrophy sets (Burpee and Box Jump → quads, Ball Slam → abs, Battle Ropes → delts). Same in other ranges. Needs one rule.
  - Back Squat and Anderson Squat list hams as secondary (Kubo 2019: squats did not grow the hamstrings); a swap test is built on it, so left as is.
  - Barbell Shrug is a compound by default (so 5–10 reps); Dumbbell and Trap Bar Shrug are the same in other ranges. Decide together.
  - Back Extension: erectors primary; RP files the 45° raise under hamstrings.
  - Cable Twist Up to Down and Cable Woodchop are the same movement under two names.
  - Lunges with/without hams, Curtsy Lunge glutes-primary with no quads: harmonise across ranges.
- **Garmin:** core/russianTwist was not given to Bodyweight Russian Twist: Ivan's real watch history has 14 such rows and they may be weighted. Band Dorsiflexion stays without a code (explicit earlier decision).

## Table

| Movement | Photo (seen 11 Dec) | Data changed (was → now) | Technique |
|---|---|---|---|
| 21s Bicep Curl | ✓ Barbell_Curl | sec: — → forearm | was family “curl” → own: 4 steps, 3 mistakes |
| Ab Scissors | ✓ Scissor_Kick | — | rewritten: 4 steps, 3 mistakes |
| Ab Wheel | ✓ Ab_Roller | Garmin crunch → core/kneelingAbWheel; uk name: Ролик для преса → Викочування з роликом для преса | was family “rollout” → own: 4 steps, 3 mistakes, safety |
| Adductor Slide | ✕ wrong (removal pending): shows seated adductor machine | sec: abs → quads,glutes; Garmin hipStability → hipStability/slidingHipAdduction | own text, checked, kept |
| Alternating Dumbbell Bench Press | — none | — | was family “dpress” → own: 4 steps, 3 mistakes, safety |
| Alternating Dumbbell Curl | ↻ Dumbbell_Alternate_Bicep_Curl — old photo curled both arms at once | Garmin curl → curl/alternatingDumbbellBicepsCurl | was family “curl” → own: 4 steps, 3 mistakes |
| Alternating Dumbbell Row | — none | — | was family “barrow” → own: 4 steps, 3 mistakes, safety |
| Alternating Dumbbell Shoulder Press | — none | uk name: Жим гантелей сидячи по черзі → Жим гантелей над головою по черзі | was family “ohp” → own: 4 steps, 3 mistakes |
| Alternating Incline Dumbbell Curl | + Alternate_Incline_Dumbbell_Curl | — | was family “icurl” → own: 4 steps, 3 mistakes |
| Anderson Squat | — none | — | was family “squat” → own: 4 steps, 3 mistakes, safety |
| Archer Push Up | ✕ wrong (removal pending): shows wide push-up | — | was family “pushup” → own: 4 steps, 3 mistakes |
| Arnold Press | ✓ Arnold_Dumbbell_Press | — | was family “ohp” → own: 4 steps, 3 mistakes |
| Around The World | ✓ Around_The_Worlds | Garmin sandbag/aroundTheWorld → flye | was family “dfly” → own: 4 steps, 3 mistakes, safety |
| Assault Bike | — none | uk name: Ейр-байк → Аеробайк | was family “cardio” → own: 4 steps, 3 mistakes |
| Assisted Chin Up | ✕ wrong (removal pending): shows band, overhand grip, not the machine | — | was family “pullup” → own: 4 steps, 3 mistakes |
| Assisted Dip | ✕ wrong (removal pending): shows seated dip machine | Garmin pushUp → tricepsExtension; uk name: Віджимання на брусах з допомогою → Віджимання на брусах у гравітроні | was family “dip” → own: 4 steps, 3 mistakes |
| Assisted Pistol Squat | ✕ wrong (removal pending): shows unassisted, holding a kettlebell | — | was family “bwsquat” → own: 4 steps, 3 mistakes |
| Assisted Pull Up | ✕ wrong (removal pending): shows band, not the machine | — | was family “pullup” → own: 4 steps, 3 mistakes |
| B Stance Hip Thrust | — none | — | was family “hthrust” → own: 4 steps, 3 mistakes |
| B Stance Romanian Deadlift | — none | — | was family “rdl” → own: 4 steps, 3 mistakes |
| Back Extension | ✓ Hyperextensions_Back_Extensions | Garmin bandedExercises/backExtension → hyperextension | was family “hyper” → own: 4 steps, 3 mistakes |
| Back Extension Machine | ✕ wrong (removal pending): shows 45-degree bench, not the seated machine | sec: glutes,hams → glutes; uk name: Гіперекстензія в тренажері → Розгинання спини в тренажері | was family “hyper” → own: 4 steps, 3 mistakes |
| Back Squat | ✓ Barbell_Squat | — | was family “squat” → own: 4 steps, 3 mistakes, safety |
| Backward Sled Drag | ✓ Backward_Drag | Garmin squat → sled/backwardDrag | was family “sled” → own: 4 steps, 3 mistakes |
| Ball Slam | ✓ Overhead_Slam | sec: back,sdelt → back; Garmin crunch → plyo/medicineBallSlam | rewritten: 3 steps, 2 mistakes |
| Band Assisted Pull Up | ✓ Band_Assisted_Pull-Up | — | was family “pullup” → own: 4 steps, 3 mistakes |
| Band Back Extension | ✕ wrong (removal pending): shows no band, 45-degree bench | Garmin hyperextension → bandedExercises/backExtension | own text, checked, kept |
| Band Chest Fly | ↻ Cross_Over_-_With_Bands — old photo used cables | Garmin flye → bandedExercises/fly | was family “cfly” → own: 4 steps, 3 mistakes |
| Band Chest Press | ✕ wrong (removal pending): shows lever machine | sec: triceps → triceps,fdelt; Garmin benchPress → bandedExercises/chestPress | was family “cpress” → own: 4 steps, 3 mistakes |
| Band Curl | ✕ wrong (removal pending): shows dumbbells | Garmin curl → bandedExercises/curl | was family “curl” → own: 4 steps, 3 mistakes |
| Band Deadlift | ✕ wrong (removal pending): shows barbell with bands hung from the rack | Garmin deadlift → bandedExercises/deadlift | was family “dl” → own: 4 steps, 3 mistakes |
| Band Dorsiflexion | ✕ wrong (removal pending): shows Smith machine reverse calf raise | — | was family “tib” → own: 4 steps, 3 mistakes |
| Band External Rotation | ✓ External_Rotation_with_Band | — | was family “cuffrot” → own: 4 steps, 3 mistakes, safety |
| Band Face Pull | ✕ wrong (removal pending): shows cable | Garmin row → bandedExercises/facePull | was family “facepull” → own: 4 steps, 3 mistakes |
| Band Front Raise | ✕ wrong (removal pending): shows dumbbells | Garmin lateralRaise → bandedExercises/frontRaise | was family “fraise” → own: 4 steps, 3 mistakes |
| Band Good Morning | + Band_Good_Morning | — | was family “gm” → own: 4 steps, 3 mistakes |
| Band Hammer Curl | ✕ wrong (removal pending): shows dumbbells | — | was family “hcurl” → own: 4 steps, 3 mistakes |
| Band Lateral Raise | ✓ Lateral_Raise_-_With_Bands | Garmin lateralRaise → bandedExercises/lateralRaise | was family “lraise” → own: 4 steps, 3 mistakes |
| Band Neck Extension | ✕ wrong (removal pending): shows hand-resisted isometric | — | was family “neckband” → own: 4 steps, 3 mistakes, safety |
| Band Neck Flexion | ✕ wrong (removal pending): shows hand-resisted isometric | — | was family “neckband” → own: 4 steps, 3 mistakes, safety |
| Band Neck Lateral Flexion | ✕ wrong (removal pending): shows hand-resisted isometric | — | was family “neckband” → own: 4 steps, 3 mistakes, safety |
| Band Overhead Press | ✓ Shoulder_Press_-_With_Bands | — | was family “ohp” → own: 4 steps, 3 mistakes |
| Band Overhead Triceps Extension | ✓ Speed_Band_Overhead_Triceps | — | was family “ohext” → own: 4 steps, 3 mistakes |
| Band Pull Apart | ✓ Band_Pull_Apart | Garmin lateralRaise → bandedExercises/pullApart | was family “rfly” → own: 4 steps, 3 mistakes |
| Band Pulldown | ✕ wrong (removal pending): shows cable machine | Garmin pullUp → bandedExercises/latpull; uk name: Тяга верхнього блока з гумою → Тяга гуми зверху до грудей | was family “pulldown” → own: 4 steps, 3 mistakes |
| Band Pushdown | ✕ wrong (removal pending): shows cable | — | was family “pushdown” → own: 4 steps, 3 mistakes |
| Band Row | ✕ wrong (removal pending): shows seated cable row | Garmin row → bandedExercises/row | was family “crow” → own: 4 steps, 3 mistakes |
| Band Squat | ✓ Squats_-_With_Bands | Garmin squat → squat/squatsWithBand | was family “bwsquat” → own: 4 steps, 3 mistakes |
| Banded Clamshell | — none | Garmin hipStability → bandedExercises/clamShells | own text, checked, kept |
| Banded Hip Adduction | ✓ Band_Hip_Adductions | Garmin hipStability → bandedExercises/legAdduction | was family “hipadd” → own: 4 steps, 3 mistakes, safety |
| Banded Hip Thrust | — none | — | was family “gbridge” → own: 4 steps, 3 mistakes |
| Banded Lateral Walk | ✓ Monster_Walk | Garmin hipStability → bandedExercises/lateralBandWalks | was family “abd” → own: 4 steps, 3 mistakes |
| Banded Terminal Knee Extension | — none | — | own text, checked, kept |
| Barbell Bulgarian Split Squat | ↻ One_Leg_Barbell_Squat — old photo was a barbell side lunge | — | was family “splitsq” → own: 4 steps, 3 mistakes, safety |
| Barbell Calf Raise | ✓ Standing_Barbell_Calf_Raise | Garmin calfRaise → calfRaise/standingBarbellCalfRaise | was family “calf” → own: 4 steps, 3 mistakes, safety |
| Barbell Curl | ✓ Barbell_Curl | Garmin curl → curl/barbellBicepsCurl | was family “curl” → own: 4 steps, 3 mistakes |
| Barbell Front Raise | ✕ wrong (removal pending): shows bar is taken fully overhead | — | was family “fraise” → own: 4 steps, 3 mistakes |
| Barbell Glute Bridge | ✓ Barbell_Glute_Bridge | — | was family “gbridge” → own: 4 steps, 3 mistakes |
| Barbell Hack Squat | ✓ Barbell_Hack_Squat | — | was family “squat” → own: 4 steps, 3 mistakes |
| Barbell Lunge | ✓ Barbell_Lunge | — | was family “lunge” → own: 4 steps, 3 mistakes, safety |
| Barbell Preacher Curl | ✓ Preacher_Curl | — | was family “pcurl” → own: 4 steps, 3 mistakes |
| Barbell Reverse Lunge | ✓ Barbell_Lunge (bottom position is the same; direction cannot be seen in two stills) | — | was family “lunge” → own: 4 steps, 3 mistakes, safety |
| Barbell Reverse Wrist Curl | ✓ Seated_Palms-Down_Barbell_Wrist_Curl | — | was family “wrist” → own: 4 steps, 3 mistakes |
| Barbell Rollout | ↻ Barbell_Ab_Rollout_-_On_Knees — old photo started from the feet; the card kneels | sec: back → — | was family “rollout” → own: 4 steps, 3 mistakes, safety |
| Barbell Row | ✓ Bent_Over_Barbell_Row | — | was family “barrow” → own: 4 steps, 3 mistakes, safety |
| Barbell Shrug | ✓ Barbell_Shrug | — | was family “shrug” → own: 4 steps, 3 mistakes |
| Barbell Side Lunge | + Barbell_Side_Split_Squat | — | was family “lunge” → own: 4 steps, 3 mistakes, safety |
| Barbell Single Leg Deadlift | — none | — | was family “rdl” → own: 4 steps, 3 mistakes |
| Barbell Spider Curl | ✓ Spider_Curl | uk name: «Павук» зі штангою → Згинання штанги лежачи животом на лаві | was family “pcurl” → own: 4 steps, 3 mistakes |
| Barbell Split Squat | — none | — | was family “splitsq” → own: 4 steps, 3 mistakes, safety |
| Barbell Step Up | ✓ Barbell_Step_Ups | — | was family “stepup” → own: 4 steps, 3 mistakes, safety |
| Barbell Sumo Squat | ✕ wrong (removal pending): shows narrow stance | — | was family “squat” → own: 4 steps, 3 mistakes, safety |
| Barbell Upright Row | ✓ Upright_Barbell_Row | — | was family “uprow” → own: 4 steps, 3 mistakes, safety |
| Barbell Walking Lunge | ✓ Barbell_Walking_Lunge | — | was family “lunge” → own: 4 steps, 3 mistakes, safety |
| Barbell Wrist Curl | ✓ Seated_Palm-Up_Barbell_Wrist_Curl | — | was family “wrist” → own: 4 steps, 3 mistakes |
| Battle Ropes | ✓ Battling_Ropes | pri: sdelt → fdelt; sec: fdelt,abs → abs,forearm; track: wr → time; Garmin lateralRaise → battleRope | own text, checked, kept |
| Bayesian Curl | ✓ Standing_One-Arm_Cable_Curl (faces away from the low pulley, one arm) | Garmin curl → curl/behindTheBackOneArmCableCurl | was family “ccurl” → own: 4 steps, 3 mistakes |
| Bear Crawl | ✕ wrong (removal pending): shows dragging a sled | track: wr → time; Garmin crunch → plank/bearCrawl | own text, checked, kept |
| Behind the Back Barbell Shrug | ✓ Barbell_Shrug_Behind_The_Back | — | was family “shrug” → own: 4 steps, 3 mistakes |
| Behind the Back Cable Lateral Raise | ✕ wrong (removal pending): shows seated, cables in front | — | was family “clraise” → own: 4 steps, 3 mistakes |
| Behind the Back Reverse Wrist Curl | — none | — | was family “wrist” → own: 4 steps, 3 mistakes |
| Behind the Back Wrist Curl | ✓ Standing_Palms-Up_Barbell_Behind_The_Back_Wrist_Curl | — | was family “wrist” → own: 4 steps, 3 mistakes |
| Belt Squat | ✕ wrong (removal pending): shows hack squat machine | — | was family “msquat” → own: 4 steps, 3 mistakes |
| Bench Dip | ✓ Bench_Dips | — | was family “tdip” → own: 4 steps, 3 mistakes, safety |
| Bench Press | ✓ Barbell_Bench_Press_-_Medium_Grip | — | was family “hpress” → own: 4 steps, 3 mistakes, safety |
| Bent Over Dumbbell Row | ✓ Bent_Over_Two-Dumbbell_Row | — | was family “barrow” → own: 4 steps, 3 mistakes, safety |
| Bicycle Crunch | ✓ Air_Bike | pri: obliques → abs; sec: abs → obliques; Garmin crunch → crunch/bicycleCrunch | was family “crunch” → own: 4 steps, 3 mistakes |
| Bicycle Crunch Raised Legs | ✕ wrong (removal pending): shows plain bicycle crunch | — | was family “crunch” → own: 4 steps, 3 mistakes |
| Bird Dog | ✕ wrong (removal pending): shows Superman, lying prone | — | rewritten: 3 steps, 2 mistakes |
| Board Press | + Board_Press | pri: chest → triceps; sec: triceps,fdelt → chest,fdelt | was family “hpress” → own: 4 steps, 3 mistakes, safety |
| Bodyweight Calf Raise | ✕ wrong (removal pending): shows calf machine | — | was family “calf” → own: 4 steps, 3 mistakes |
| Bodyweight Lunge | ✓ Bodyweight_Walking_Lunge | Garmin lunge → lunge/lunge | was family “lunge” → own: 4 steps, 3 mistakes |
| Bodyweight Russian Twist | ✕ wrong (removal pending): shows holds a plate | — | was family “rotation” → own: 4 steps, 3 mistakes |
| Bodyweight Split Squat | ✓ Split_Squats | — | was family “splitsq” → own: 4 steps, 3 mistakes |
| Bodyweight Squat | ✓ Bodyweight_Squat | Garmin squat → squat/airSquat | was family “bwsquat” → own: 4 steps, 3 mistakes |
| Bodyweight Triceps Extension | ✓ Body_Tricep_Press | — | rewritten: 3 steps, 2 mistakes |
| Bottoms Up Kettlebell Press | ✕ wrong (removal pending): shows a lying leg raise named Bottoms Up | sec: sdelt,forearm → sdelt,triceps,forearm | was family “ohp” → own: 4 steps, 3 mistakes, safety |
| Box Jump | ✓ Front_Box_Jump | — | was family “bwsquat” → own: 4 steps, 3 mistakes |
| Box Squat | ✓ Box_Squat | uk name: Присідання на лаву → Присідання на тумбу зі штангою | was family “squat” → own: 4 steps, 3 mistakes, safety |
| Bulgarian Split Squat | ✓ Split_Squat_with_Dumbbells | — | was family “splitsq” → own: 4 steps, 3 mistakes |
| Burpee | — none | — | own text, checked, kept |
| Burpee Broad Jump | — none | Garmin plyo → totalBody | rewritten: 3 steps, 2 mistakes |
| Burpee Over the Bar | ✕ wrong (removal pending): shows box jump | Garmin squat → totalBody/totalBodyBurpeeOverBar | own text, checked, kept |
| Cable Bench Press | ✕ wrong (removal pending): shows seated | — | was family “cpress” → own: 4 steps, 3 mistakes |
| Cable Chest Press | ↻ Standing_Cable_Chest_Press — old photo was seated | — | was family “cpress” → own: 4 steps, 3 mistakes |
| Cable Crunch | ✓ Cable_Crunch | — | was family “crunch” → own: 4 steps, 3 mistakes |
| Cable Curl | ✓ Standing_Biceps_Cable_Curl | Garmin curl → curl/cableBicepsCurl | was family “ccurl” → own: 4 steps, 3 mistakes |
| Cable Fly | ↻ Cable_Crossover — old photo was lying on a bench | — | was family “cfly” → own: 4 steps, 3 mistakes |
| Cable Front Raise | ✓ Front_Cable_Raise | — | was family “fraise” → own: 4 steps, 3 mistakes |
| Cable Glute Kickback | ✓ One-Legged_Cable_Kickback | — | was family “kick” → own: 4 steps, 3 mistakes |
| Cable Hip Abduction | — none | Garmin hipStability → hipStability/standingCableHipAbduction | was family “abd” → own: 4 steps, 3 mistakes |
| Cable Hip Adduction | ✓ Cable_Hip_Adduction | — | was family “hipadd” → own: 4 steps, 3 mistakes, safety |
| Cable Kickback | ✕ wrong (removal pending): shows dumbbell | — | was family “kickback” → own: 4 steps, 3 mistakes |
| Cable Lateral Raise | ↻ Standing_Low-Pulley_Deltoid_Raise — old photo was seated with both arms | Garmin lateralRaise → lateralRaise/oneArmCableLateralRaise | was family “clraise” → own: 4 steps, 3 mistakes |
| Cable Leg Curl | ✕ wrong (removal pending): shows leg curl machine | — | was family “legcurl” → own: 4 steps, 3 mistakes |
| Cable Neck Extension | ✕ wrong (removal pending): shows hand-resisted isometric | — | was family “neckcable” → own: 4 steps, 3 mistakes, safety |
| Cable Neck Flexion | ✕ wrong (removal pending): shows hand-resisted isometric | — | was family “neckcable” → own: 4 steps, 3 mistakes, safety |
| Cable Neck Lateral Flexion | ✕ wrong (removal pending): shows hand-resisted isometric | — | was family “neckcable” → own: 4 steps, 3 mistakes, safety |
| Cable Pallof Press | ✓ Pallof_Press | — | was family “rotation” → own: 4 steps, 3 mistakes |
| Cable Preacher Curl | ✓ Cable_Preacher_Curl | Garmin curl → curl/preacherCurlWithCable | was family “pcurl” → own: 4 steps, 3 mistakes |
| Cable Pull Through | ✓ Pull_Through | sec: hams,back → hams,erectors | was family “pullthru” → own: 4 steps, 3 mistakes |
| Cable Rear Delt Fly | ✓ Cable_Rear_Delt_Fly | — | was family “rfly” → own: 4 steps, 3 mistakes |
| Cable Rear Delt Row | ✓ Cable_Rope_Rear-Delt_Rows | Garmin lateralRaise → row | was family “rfly” → own: 4 steps, 3 mistakes |
| Cable Reverse Curl | ✓ Reverse_Cable_Curl | — | was family “rcurl” → own: 4 steps, 3 mistakes |
| Cable Row Bar Grip | ✕ wrong (removal pending): shows V-handle | — | was family “crow” → own: 4 steps, 3 mistakes |
| Cable Shrug | ✓ Cable_Shrugs | — | was family “shrug” → own: 4 steps, 3 mistakes |
| Cable Side Bend | ✕ wrong (removal pending): shows high pulley; the card uses a low one | — | was family “sidebend” → own: 4 steps, 3 mistakes |
| Cable Skull Crusher | ✓ Cable_Lying_Triceps_Extension | — | was family “skull” → own: 4 steps, 3 mistakes |
| Cable Torso Rotation | ✕ wrong (removal pending): shows exercise ball, no cable | — | was family “rotation” → own: 4 steps, 3 mistakes |
| Cable Twist Down to Up | ✓ Standing_Cable_Lift | Garmin chop → chop/cableRotationalLift | was family “rotation” → own: 4 steps, 3 mistakes |
| Cable Twist Up to Down | ✓ Standing_Cable_Wood_Chop | — | was family “rotation” → own: 4 steps, 3 mistakes |
| Cable Upright Row | ✓ Upright_Cable_Row | Garmin lateralRaise → shrug | was family “uprow” → own: 4 steps, 3 mistakes, safety |
| Cable Woodchop | ✓ Standing_Cable_Wood_Chop | — | was family “rotation” → own: 4 steps, 3 mistakes |
| Cable Wrist Curl | ✓ Cable_Wrist_Curl | — | was family “wrist” → own: 4 steps, 3 mistakes |
| Cable Y Raise | — none | pri: traps → sdelt; sec: rdelt → traps,rdelt | was family “yraise” → own: 4 steps, 3 mistakes |
| Calf Extension Machine | ✓ Calf_Press (seated calf press, as the card describes) | — | was family “calf” → own: 4 steps, 3 mistakes |
| Captains Chair Leg Raise | ✓ Knee_Hip_Raise_On_Parallel_Bars (knees bent) | uk name: Підйом ніг у римському стільці → Підйом ніг в упорі на передпліччях | was family “legraise” → own: 4 steps, 3 mistakes |
| Cheat Curl | — none | — | was family “curl” → own: 4 steps, 3 mistakes, safety |
| Chest Supported Dumbbell Row | ✓ Dumbbell_Incline_Row | — | was family “csrow” → own: 4 steps, 3 mistakes |
| Chest Supported Lateral Raise | ✕ wrong (removal pending): shows side-lying, one arm | — | was family “lraise” → own: 4 steps, 3 mistakes |
| Chest Supported Rear Delt Fly | ↻ Reverse_Flyes — old photo was on a flat bench; this one is chest down on an incline | — | was family “rfly” → own: 4 steps, 3 mistakes |
| Chest Supported Row | ✓ Leverage_Iso_Row | — | was family “csrow” → own: 4 steps, 3 mistakes |
| Chest Supported T-Bar Row | ✓ Lying_T-Bar_Row | — | was family “csrow” → own: 4 steps, 3 mistakes |
| Chin Tuck | ✕ wrong (removal pending): shows hand-resisted isometric | — | was family “chintuck” → own: 4 steps, 3 mistakes, safety |
| Chin Up | ✓ Chin-Up (underhand grip confirmed on a crop) | — | was family “pullup” → own: 4 steps, 3 mistakes |
| Clap Push Up | ✓ Plyo_Push-up (plyo push-up; the clap is between the two frames) | sec: triceps → triceps,fdelt; Garmin pushUp → pushUp/clappingPushUp | was family “pushup” → own: 4 steps, 3 mistakes |
| Clean | ✓ Clean | Garmin olympicLift → olympicLift/clean | own text, checked, kept |
| Clean and Jerk | ✓ Clean_and_Jerk (frames show the clean) | — | own text, checked, kept |
| Clean and Press | ✓ Clean_and_Press | pri: quads → fdelt; sec: glutes,traps,fdelt,triceps → triceps,traps,quads,glutes; Garmin olympicLift → olympicLift/cleanAndPress | own text, checked, kept |
| Clean Pull | ✓ Clean_Pull | uk name: Тяга для взяття → Поштовхова тяга | was family “dl” → own: 4 steps, 3 mistakes |
| Close Grip Barbell Curl | ↻ Close-Grip_Standing_Barbell_Curl — old photo used an EZ bar | — | was family “curl” → own: 4 steps, 3 mistakes |
| Close Grip Bench Press | ✓ Close-Grip_Barbell_Bench_Press | — | was family “cgpress” → own: 4 steps, 3 mistakes, safety |
| Close Grip Chin Up | — none | — | was family “pullup” → own: 4 steps, 3 mistakes |
| Close Grip Dumbbell Press | ✓ Close-Grip_Dumbbell_Press | — | was family “cgpress” → own: 4 steps, 3 mistakes |
| Close Grip Incline Barbell Press | — none | — | own text, checked, kept |
| Close Grip Incline Dumbbell Press | — none | — | rewritten: 3 steps, 3 mistakes |
| Close Grip Lat Pulldown | ↻ V-Bar_Pulldown — old photo used a straight bar; the card names the V-handle | — | was family “pulldown” → own: 4 steps, 3 mistakes |
| Concentration Curl | ✓ Concentration_Curls | — | was family “icurl” → own: 4 steps, 3 mistakes |
| Cool Down | — none | — | was family “warmup” → own: 4 steps, 2 mistakes |
| Copenhagen Hip Adduction | — none | sec: abs → obliques | own text, checked, kept |
| Copenhagen Plank | ✕ wrong (removal pending): shows push-up to side plank | sec: abs → obliques | own text, checked, kept |
| Cossack Squat | ✕ wrong (removal pending): shows plain bodyweight squat | pri: adduct → quads; sec: quads,glutes → glutes,adduct | own text, checked, kept |
| Cross Body Hammer Curl | ✓ Cross_Body_Hammer_Curl | — | was family “hcurl” → own: 4 steps, 3 mistakes |
| Cross-Body Cable Y-Raise | — none | — | own text, checked, kept |
| Cross-Body Lat Pull-Around | — none | uk name: Тяга на широчайші через тіло дугою → Тяга на найширший мʼяз по дузі через тіло | own text, checked, kept |
| Crunch | ✓ Crunches | Garmin crunch → crunch/crunch | was family “crunch” → own: 4 steps, 3 mistakes |
| Cuban Press | ✓ Cuban_Press | — | own text, checked, kept |
| Curtsy Lunge | ✓ Crossover_Reverse_Lunge (unloaded; the row holds dumbbells) | — | was family “lunge” → own: 4 steps, 3 mistakes |
