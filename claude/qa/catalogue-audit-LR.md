# Catalogue audit L–R — state 12 Dec 00:55

Chat 🔎3. Range: the 134 movements in `domain/catalog.js` whose English name starts with L–R. Ivan 00:17: "do it all yourself, professionally; consult expert chats; keep me informed" — so every decision below was checked by two independent reviewer agents that did not write the material: a biomechanics / RP–Nippard reviewer (all 134 rows + all technique) and a Ukrainian editor (all 1015 Ukrainian strings).

## Status by step (coordinator's order, 00:14)
| step | content | state |
|---|---|---|
| 1 data | muscles, type, rirMin, bodyweight shares, stations, Garmin codes | **ship.sh running** (first run: 285/286 green, one expected Garmin fixture updated; re-run with the reviewer's fixes added) |
| 2 photos | 34 removed, 4 replaced, 2 added, 1 duplicate line; manifest | ready locally, waits for D–K's photo-manifest commit hash |
| 3 technique | 134 movements, own text, en + uk, both reviews applied | ready locally in the shared `exd-<range>.js` format, waits for D–K's adapter |

## Step 1 — data fixes (was → now), all pinned in `test/catalogue-audit-lr.test.js`, mutation-checked
- **Plank Push Up** pri triceps → abs (it was adding direct triceps sets)
- **Rotary Torso Machine** pri abs → obliques; **Reverse Grip Concentration Curl** pri biceps → forearm
- **Rack Pull** pri back → glutes, sec hams, erectors, traps (from the knee up only the hip moves; the lats hold the bar)
- **Lateral Lunge** pri glutes → quads (same pattern as Lateral Squat), sec glutes, adduct
- RDL, Low Bar Squat: back → erectors. Machine Chest Press, Machine Triceps Dip, One Arm Push Up + fdelt; Reverse Pec Deck + traps; Muscle Up + biceps; Push Press + sdelt; Partial Glute Bridge + hams; L Sit / L-Sit Hold: quads only
- Stabilisers no longer credited half a set: Nordic Curl glutes, Overhead DB Lunge fdelt, Ring Push Up abs, Landmine 180 / Rotation fdelt, Marching Glute Bridge abs; Renegade Row abs → obliques
- Landmine Rotation compound → isolation
- **Never to failure (rirMin 1):** Overhead Press, Rack Pull, Machine Squat, Power Clean, Power Snatch, Overhead Squat, Lying Triceps Extension to Close Grip Press
- Bodyweight share added for 13 movements whose load read as zero
- Stations: Rear Delt Fly standing (no bench); Lying Triceps Extension to Close Grip Press + bench
- Garmin: 32 movements now go to the watch as Garmin's own exercise (FIT SDK 21.223, no name shared by two movements), incl. Pallof Press core/cableCorePress. On Ivan's real watch history 59 more rows now resolve without asking.

## Step 3 — technique (ready)
134 write-ups: setup, the rep, 2–3 mistakes, safety where the lift has one. Biomechanics review: 108/134 clean; fixed the rest (Meadows Row grip on the sleeve end; bailing an overhead squat / snatch backwards is a normal safe miss; Reverse Curl movers = brachialis + brachioradialis; Machine Triceps Dip range). Ukrainian review: 85 fixes applied (stack = «плити»/«блок», not «стійка»; landmine anchor = «основа лендмайна»; russisms «четвереньки», «крепатура» out; 4 gender-marked forms reworded). Own checks green: no line shared between two cards, none copied from a family template, `lang` / `gender` / `strings`, cards screenshotted on iPhone 13 en/uk dark/light.

## For Ivan (not changed — each needs your yes)
1. **Duplicates** (reviewer: same movement; merging removes a picker entry): L Sit = L-Sit Hold; Landmine 180 = Landmine Rotation; Pinwheel Curl = Cross Body Hammer Curl; Overhead Cable Curl = High Cable Curl; (outside L–R) Cable Pallof Press = Pallof Press. Recommendation: keep one of each, the other as a search name / variation.
2. **L Sit and Plate Pinch are holds logged as weight × reps.** Flipping them to timed would make every set already logged stop counting. Recommendation: L Sit → retire into the timed L-Sit Hold; Plate Pinch → stays until there is a "weight × seconds" kind (the same gap loses the load on Weighted Plank / Side Plank).
3. **Catalogue-wide** (a logic change): add adductors as half a set on deep squats, leg presses and lunges, and drop hamstrings from squat patterns (Kubo et al. 2019: full squats grew the adductors, not the hamstrings). Recommendation: yes, in one commit across all ranges.
4. Spelling: «лендмайн» (18 uses) vs «ландмайн» (3) — L–R uses «лендмайн»; S–Z should follow.

## Photo decisions (step 2, both frames by eye, 11 Dec)
Removed (34): Lateral Lunge, Lateral Squat, Leaning Lateral Raise, Leg Raise Parallel Bars, Low Bar Squat, Lying Head Lift, Machine Glute Kickback, Machine Hip Thrust, Machine Lateral Raise, Machine Low Row, Machine Squat, Meadows Row (reviewer confirmed: a one-arm landmine row, not Meadows), Muscle Up, Neck Extension / Flexion / Lateral Machine, Neck Lateral Flexion, Partner Neck ×3, Ninety Ninety ER, Overhead Dumbbell Lunge, Pendlay Row, Pendulum Squat, Reverse Hack Squat, Pike Push Up, Plank Push Up, Plate Curl, Prone External Rotation, Prone Y Raise, Rear Delt Row, Reverse Grip Concentration Curl, Ring Pull Up, Landmine Squat and Press. Replaced: Lying Knee Raise, Rear Delt Fly, Ring Push Up, Landmine Row. Added: Neutral Grip Incline DB Press, Mixed Grip Pull Up. Result: 83 with a verified photo (71 exact, 12 near with reason), 51 without.
