# Catalogue audit, range S–Z — report (state 12 Dec, ~01:00)

Chat 🔎4 (Opus 5.5). Range: 171 movements in `domain/catalog.js` whose English name starts with S–Z (none of 🏋2's new Garmin rows had landed in this range when checked).

## State
| Step (coordinator's order) | State |
|---|---|
| (1) Data: muscles, type, bodyweight share, stations, Garmin codes | commit **2ed74bf**, 286/286 tests green, **in the push queue** (ship.sh holds behind other chats' pushes) |
| (2) Photos + manifest | **ready locally**, waiting for D–K's photo-manifest commit (hash from the coordinator) |
| (3) Technique en+uk + 11 corrected uk names | **ready locally** as `public/js/data/strings/exd-sz.js` (1374 keys: exd.desc/s1..s6/m1..m4/safe.<id>, exn.<id>), waiting for the shared adapter `domain/exercise-text.js` |

Local files (cloud workspace of this chat, `/home/claude/audit/`): `exd-sz.js` (the strings file), `tech/b1..b4.js` (source), `photos-sz.json` (manifest), `data.js` (all decisions with reasons), `apply.js` (applier).

## Numbers
- Checked: **171 / 171** — names en/uk, muscles, type, equipment, station, track, Garmin code, search words, technique, photo (both frames looked at, 11 Dec).
- Data fixes in 2ed74bf: **17 rows** muscles/type, **7** bodyweight shares, **40** Garmin codes, **3** station rules.
- Photos: keep 85, replace 8, add 9, remove 39 (another movement in the photo), none in the set 30 → **102 with a photo, 69 without**.
- Technique: **167 own cards** (en + uk, 3–4 steps, 2–3 mistakes, safety where the lift needs one); 4 kept as they already are its own (Scapular Pull Up, Seated Good Morning, Shrimp Squat, Side Lying Hip Abduction). No line repeats another movement's card anywhere in the catalogue (checked by script); no masculine past tense about the reader (gender test passed on a scratch copy).
- Names: 11 Ukrainian names corrected (e.g. Сідничний міст на одній нозі з гантеллю → Хіп-траст на одній нозі з гантеллю; Т-подібна тяга → Тяга Т-грифа; Степпер → Степер), 3 search-word lists de-duplicated.

## What 2ed74bf fixes (each in test/catalogue-audit-sz.test.js, 5 mutations red)
- Bracing no longer counted as ab sets: Single Arm Cable Chest Press, Single Arm Dumbbell Bench / Incline / Overhead Press, Z Press.
- Windshield Wiper → obliques (rotation). Spiderman: no glutes. Sit Up: no quads. Toes to Bar: no forearm. Shoulder Taps: + obliques. Safety Bar Squat and one-arm swings: erectors, not lats.
- Type: Trap Bar Shrug and Wide Grip Barbell Shrug → isolation (10–20 reps instead of 5–10); Squeeze Press and Single Leg Dumbbell Hip Thrust → compound.
- Bodyweight share: Shrimp Squat, Single Leg Box Squat, Sliding Reverse Lunge 0.88; Staggered Hands Push Up 0.69; Single Leg Back Extension 0.45; Sternum Pull Up 1; Toe Touch 0.25.
- Garmin (40 via BYNAME): seated and one-arm dumbbell presses were sent to the watch as a bench press; Swimming as a Pilates floor drill → cardio; Warm Up as a running warm-up → warmUp; Sled Push/Pull as a squat → sled; Shoulder Taps as a crunch → plank/straightArmPlankWithShoulderTouch; Vertical Traction Machine as a row → pullUp; Suspension rows → suspension category; plus exact names (side plank, skull crusher, triceps pressdown, Zottman curl …). 42 more rows of Ivan's real Garmin history now resolve to the exact movement (garmin-link 221 → 263, counted per pair in the fixture).
- Stations: standing / rotating cable rows need any pulley (not the seated low row); Spoto Press needs a bench-press bench; Single Leg Seated Calf Raise a flat bench.

## Photo decisions (ready for step 2)
- **Remove (39):** Safety Bar Squat, Seated Dumbbell Calf Raise, Seated Hammer Curl, Seated Tibialis Raise, Shoulder Taps, Single Arm Cable Chest Press, Single Arm Cable Rear Delt Fly, Single Arm Dumbbell Shrug, Single Arm Machine Row, Single Leg Calf Raise, Single Leg Dumbbell Hip Thrust, Single Leg Hip Thrust, Single Leg Press, Smith Machine Front Squat, Smith Machine Hip Thrust, Smith Machine Lunge, Smith Machine Shrug, Spider Curl, Suitcase Carry, Suspension Biceps Curl, Suspension Chest Fly, Suspension Front Raise, Suspension Squat, Suspension Triceps Extension, Thruster, Tib Bar Raise, Tibialis Raise, Trap Bar Shrug, Underhand Cable Row, Underhand Dumbbell Row, V Squat, Vertical Leg Press, Vertical Traction Machine, Wall Ball, Weighted Tibialis Raise, Wide Grip Cable Row, Wide Stance Leg Press, Wide-Elbow Triceps Press, Z Press. (Reason per row in the manifest: e.g. Side Plank showed a push-up, Thruster a front squat with no press, the tibialis raises a Smith reverse calf raise.)
- **Replace (8):** Seated Machine Row → Leverage_Iso_Row; Side Plank, Weighted Side Plank → Side_Bridge; Single Arm Overhead Cable Extension → Standing_Low-Pulley_One-Arm_Triceps_Extension; Sled Pull → Backward_Drag; Slider Leg Curl → Platform_Hamstring_Slides; Sternum Pull Up → Gironda_Sternum_Chins; Wide Grip Pull Up → Pullups.
- **Add (9):** Single Leg Seated Calf Raise, Single Arm Kettlebell Swing, Single Arm Overhead Dumbbell Extension, Suspension Jack Knife, Wide Stance Barbell Squat, Snatch Grip Deadlift, Stair Climber, Stationary bike, Treadmill.

## Missing / questions for the owner (not changed)
- **No photo in free-exercise-db (69 after step 2):** another open-licence source (CC0 / CC BY, no share-alike) would be needed.
- Duplicates: Smith Machine Bent Over Row ≈ Smith Machine Row (texts now tell them apart by torso angle); Sled Pull ≈ Backward Sled Drag.
- `back` (= lats) on Sumo Deadlift / Trap Bar Deadlift / base Deadlift where the erectors work — one rule for all ranges.
- Adductors counted on Wide Stance Barbell / Goblet Squat but not on Sumo Squat / Sumo Deadlift / Wide Stance Leg Press.
- Trap Bar Romanian Deadlift has no long-length tag (LEN1 + its test).
- Seated Good Morning / Seated Overhead Press get no rack from the station rules.
- Garmin not named on purpose: Seated Barbell Wrist Curl, Yates Row (their exact names belong to Barbell Wrist Curl and Reverse Grip Barbell Row); Sled Pull category only; tibialis raises have no Garmin category.
- `Stationary bike` → `Stationary Bike` needs Ivan's rename line (ui-inventory key).
- Single Arm Dumbbell Row lists no rear delt; other rows do.
