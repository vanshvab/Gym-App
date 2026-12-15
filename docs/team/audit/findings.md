# Findings ledger

Every finding of every audit, one row each. The weekly run reads this first and updates it last, so nothing is reported
twice or dropped. State of origin/main 0164c12d (15 Dec 2026).

- **Status:** open · in-progress (branch, commit) · fixed (PR) · rejected (reason, decision id) · duplicate (of id).
  "in-progress" branches are local worktrees, not pushed.
- **Severity:** P0 wrong number or broken flow a user hits · P1 inaccurate or misleading · P2 unclear · P3 polish.
  ST-* and CMP-* came without a P-scale and were placed on it here (marked ~).
- **Id prefix = audit:** ST statistics audit (verified.md, 15 Dec) · CMP comparisons audit (15 Dec) · TL training logic ·
  X exercises · IMP import · LNK links between modules · TRK tracking · CY cycle (all audit 2, 15 Dec).
  Reports: scratchpad `stats-audit/verified.md`, `compare-audit/audit.md`, `audit2/*.md`.
- **Branches:** `rt/training` (cdb74f16, 4edbb22c) · `claude/fix-cycle` = wave2/health (a7dbc113) ·
  `claude/fix-records-catalog` (89d1af28, 266d81f2, df95ce46) · `claude/fix-progression` (08a7e0cd) ·
  `claude/fix-tracking` (6670d9cd) · `fix/coach-pace-percent-sign` (0b20758e) · `claude/fix-import`, `claude/fix-links`
  (work uncommitted).

## Statistics audit (ST)

| Id | Area | Sev | Finding | Status |
|---|---|---|---|---|
| ST-T1 | training | P0~ | Assisted Pull Up record was the most help (20 kg × 8) | fixed #101 |
| ST-T2 | training | P1~ | Two "1RM"s on one page (full load vs belt) | in-progress rt/training cdb74f16 |
| ST-T3 | statistics | P1~ | Glutes "No sets" 48/49 weeks; MEV-0 muscles mislabelled | fixed #87, #96 |
| ST-T4 | ai | P1~ | Coach "no progress" lists lifts that grew | in-progress rt/training 4edbb22c |
| ST-T5 | ai | P1~ | Weekly AI prompt describes the removed lift rule | fixed #99 |
| ST-T6 | training | P2~ | "Sets" counts the timed warm-up block | in-progress cdb74f16 |
| ST-T7 | training | P1~ | Logger record toast uses exact-reps rule (54 false toasts) | in-progress cdb74f16 |
| ST-T8 | training | P1~ | e1RM chart mixes rated/unrated sets and >10 reps | in-progress cdb74f16 |
| ST-T9 | training | P1~ | Equipment change read as −41.8 % strength | in-progress cdb74f16 |
| ST-T10 | training | P1~ | Two Hevy titles of one movement: only first entry read | fixed #101 |
| ST-T11 | exercises | P2~ | Hinge family books lats vs erectors inconsistently | in-progress cdb74f16 (sumo deadlifts; rest fixed #94) |
| ST-T12 | exercises | P2~ | Rotary torso abs, dead hang back/traps, shrugs forearm | open (dead hang, rotary torso fixed #94; shrug forearm left) |
| ST-N1 | nutrition | P1~ | Past food day judged by today's target | fixed #107 |
| ST-N2 | ai | P1~ | Weekly report window drops Friday's food, recomputes next day | in-progress 4edbb22c |
| ST-N3 | nutrition | P2~ | "14 days" label on a 28-day measurement | fixed #100 |
| ST-N4 | nutrition | P2~ | Pace-miss split over mismatched windows | fixed #100, #107 |
| ST-N5 | nutrition | P2~ | "2,0 g/kg" text beside a 2.6 calc | fixed #100 |
| ST-N6 | nutrition | P2~ | Strategy protein button shows level, not ratio in force | fixed #100 |
| ST-N7 | nutrition | P2~ | "Set by hand" on the app's estimate | fixed #100 |
| ST-N8 | nutrition | P2~ | Four different model-start rules | fixed #100 |
| ST-N9 | nutrition | P2~ | No verdict for a fast cut | rejected in part: coach judges it (D076); tile fixed #107 |
| ST-N10 | nutrition | P1~ | Three protein thresholds for one claim | fixed #107 |
| ST-N11 | nutrition | P2~ | Three fibre references | fixed #107 |
| ST-N12 | body fat | P1~ | Photo pt vs range midpoint | fixed #107 |
| ST-N13 | nutrition | P0~ | Mg/iron doses above UL, caffeine text contradicts dose | fixed #107 |
| ST-N14 | nutrition | P2~ | Energy balance coloured by sign | fixed #100 |
| ST-N23 | ai | P2~ | Pace percent drops its sign | duplicate ST-U5 |
| ST-F1 | endurance | P1~ | Watch strength counted as cardio | fixed #98 |
| ST-F2 | import | P1~ | Clock-change nights stored wrong | open (cause unproven, import handoff item 6) |
| ST-F3 | import | P1~ | Push users lose Body Battery | fixed #98 |
| ST-F4 | import | P2~ | Push kcal is active, archive total | in-progress claude/fix-cycle a7dbc113 |
| ST-F5 | recovery | P1~ | Stale watch data gives today's verdict | in-progress a7dbc113 (look needs Ivan's yes) |
| ST-F6 | recovery | P1~ | Five rules for "HRV low / short night" | in-progress a7dbc113 |
| ST-F7 | recovery | P1~ | Patterns load ignores cardio | in-progress a7dbc113 |
| ST-F9 | cycle | P1~ | Forecast range ±2 where ±8 is honest | in-progress a7dbc113 |
| ST-F10 | endurance | P0~ | Triathlon card in Cyrillic in English UI | in-progress a7dbc113 |
| ST-F11 | import | P2~ | Time-zone guard reads a field nobody writes | fixed #98 (push); archive has no offset field |
| ST-F12 | import | P3~ | Archive stress −1/−2 stored | fixed #98 |
| ST-F13 | recovery | P2~ | Push user's partial today lowers the week | in-progress a7dbc113 |
| ST-F20 | recovery | P2~ | 30-day norm from 3 nights | in-progress a7dbc113 |
| ST-U1 | nutrition | P2~ | "This week" counts last 7 days | fixed #100 |
| ST-U2 | nutrition | P2~ | Part bigger than whole in advice | fixed #100 |
| ST-U3 | strings | P2~ | en/uk differ in meaning (±347) | fixed #100 |
| ST-U4 | ai | P1~ | "Weight not rising" while falling | fixed #99 |
| ST-U5 | ai | P2~ | Pace percent unsigned | in-progress fix/coach-pace-percent-sign 0b20758e (needs Ivan's yes: block references) |
| ST-U6 | training | P3~ | Record dates without year | fixed #101 |
| ST-U7 | statistics | P2~ | Coach "7 groups" vs chip "8" | duplicate ST-T3 (+CMP-C5) |
| ST-U8 | nutrition | P2~ | Model-start rules | duplicate ST-N8 |
| ST-U9 | nutrition | P3~ | Grams in a % column | fixed #100 |
| ST-U10 | ai | P2~ | "+2 sets" advice after a missed week | in-progress 4edbb22c |
| ST-U11 | ai | P2~ | Weekly week Sat–Fri vs Food Mon–Sun | duplicate ST-N2 |
| ST-OTHER | various | — | T13–T18, F8, F14–F22, U12–U27, N15–N29 appear only in branch commits (rt/training, wave2/health) and #107; their source reports are not in the scratchpad | to re-list from those commits next run |

## Comparisons audit (CMP)

| Id | Area | Sev | Finding | Status |
|---|---|---|---|---|
| CMP-C1 | statistics | P1~ | Trend headline vs one adjacent week, green | fixed #86, #95 |
| CMP-C2 | statistics | P1~ | Year view compares part month with whole | fixed #95 |
| CMP-C3 | training | P1~ | Exercise hero first-vs-last, green/red on reps/volume | open (`screen-exercise.js` in compare baseline) |
| CMP-C4 | statistics | P1~ | Summary "+139 workouts" vs period before history | open (`stats.js` in baseline) |
| CMP-C5 | statistics | P1~ | Current week zones warn on Tuesday | open in part (statuses #87; "so far" on zones/radar not done) |
| CMP-C6 | sport | P1~ | Endurance week: Tuesday vs whole last week | open (`screen-sport.js:71`, not caught by the guard) |
| CMP-C7 | recovery | P1~ | Steps/stress coloured, unsourced thresholds | in-progress a7dbc113 |
| CMP-C8 | ai | P2~ | "down 5 %" text, rule is 2.5 % | open (`strings/coach.js:72`) |
| CMP-C9 | nutrition | P2~ | Planned carb shift green | open (`screen-strategy.js` in baseline) |
| CMP-C10 | health | P2~ | Weight caption vs single previous weigh-in | in-progress claude/fix-tracking 55099136 |
| CMP-C11 | body | P2~ | Tape tone on 0.1 cm | open (`screen-body.js` in baseline) |
| CMP-C12 | statistics | P3~ | monthSummary part vs whole (latent) | open |
| CMP-S1 | ai | P1~ | Coach today-target item Ukrainian in English (`nutrition.js:1376` DAYKIND) | open |
| CMP-S2 | training | P3~ | Exercise metric/period in top-level `let` | open (`screen-exercise.js:13`) |

## Audit 2: training logic (TL)

| Id | Area | Sev | Finding | Status |
|---|---|---|---|---|
| TL1 | progression | P0 | Load target and score read different sessions | in-progress claude/fix-progression 08a7e0cd |
| TL2 | progression | P1 | Score pairs sets by position | in-progress 08a7e0cd |
| TL3 | progression | P1 | Sets added per session, not per week | in-progress 08a7e0cd (logic change: Ivan's yes) |
| TL4 | progression | P1 | Load step = GCD of all loads | in-progress 08a7e0cd |
| TL5 | progression | P2 | Float noise 14.600000000000001 | in-progress 08a7e0cd |
| TL6 | progression | P1 | Rep clamp + 5 % cap leaves reps short | in-progress 08a7e0cd |
| TL7 | landmarks | P1 | Hamstring landmarks past RP guide's MRV | approved by Ivan, 15 Dec («Новий, новий посібник RP. Да, новий посібник RP.»): hamstrings follow rpstrength.com's hamstring guide (D033); in-progress 08a7e0cd |
| TL8 | progression | P2 | Time trim holds MEV against fractional sets | in-progress 08a7e0cd (contradicts D036: question to Ivan) |
| TL9 | progression | P2 | "Set ceiling" when muscle has no slot | in-progress 08a7e0cd |
| TL10 | import | P2 | Drop sets count as full sets | in-progress 08a7e0cd |
| TL11 | progression | P3 | No soreness answer, sets never climb | rejected: honest by design (D051) |
| TL12 | progression | P3 | Early deload counts minor muscles | in-progress 08a7e0cd |
| TL13 | brains | P3 | Stale comment chest MRV | in-progress 343fa095 |

## Audit 2: exercises (X)

| Id | Area | Sev | Finding | Status |
|---|---|---|---|---|
| X1 | swap | P1 | Garage plan has no horizontal row | in-progress claude/fix-records-catalog 89d1af28 |
| X2 | swap | P1 | Leg extension → wall sit, reps on a hold | in-progress 89d1af28 |
| X3 | catalogue | P1 | Shrugs split across two types | in-progress 89d1af28 |
| X4 | catalogue | P1 | 53 bodyweight lifts read 0 kg | in-progress 89d1af28 |
| X5 | catalogue | P1 | RIR floor missing on overhead/back barbell lifts | in-progress 89d1af28 |
| X6 | swap | P1 | Overhead extension swaps to non-overhead | in-progress 89d1af28 |
| X7 | swap | P1 | Neck/wrist swaps to opposite action | in-progress 89d1af28 |
| X8 | body map | P1 | Lateral raise lights the front delt | open (needs designer vectors) |
| X9 | swap | P2 | Rows and pulldowns "same" | in-progress 89d1af28 |
| X10 | picker | P2 | "No equipment" lists bar movements; picker ignores place | open |
| X11 | catalogue | P2 | Squats and sumo book the lats | in-progress 89d1af28 |
| X12 | catalogue | P2 | Hip thrust books hamstrings (source unverified) | open |
| X13 | catalogue | P2 | Diamond push-up triceps only | in-progress 89d1af28 |
| X14 | catalogue | P2 | Holds and carries logged as weight × reps | in-progress 89d1af28 (part) |
| X15 | catalogue | P2 | Battle ropes side delt; sit-up quads | in-progress 89d1af28 |
| X16 | stations | P2 | Seated and lying leg curl one station | in-progress 89d1af28 |
| X17 | swap | P2 | Weak drills rank as real stand-ins | in-progress 89d1af28 |
| X18 | catalogue | P3 | Inconsistent assisting muscles in families | in-progress 89d1af28 |
| X19 | catalogue | P3 | Full Squat = Back Squat | in-progress 89d1af28 (len only; fold open) |
| X20 | search | P3 | No search words for erectors, cuff… | in-progress 89d1af28 |
| X21 | catalogue | P3 | Cossack squat, Nordic glutes | open (low evidence; leave) |
| X22 | catalogue | P3 | DB pullover targets back | open |

## Audit 2: import (IMP)

| Id | Area | Sev | Finding | Status |
|---|---|---|---|---|
| IMP-G1 | import/sync | P0 | Undo of an import comes back on next sync | in-progress claude/fix-import (uncommitted) |
| IMP-H1 | import | P0 | Hevy export in pounds imports weights as 0 | in-progress claude/fix-import |
| IMP-H2 | import | P1 | Edited Hevy workout never updated; moved start duplicates | in-progress claude/fix-import |
| IMP-G2 | import | P1 | Pushed activity never takes archive's richer record | in-progress claude/fix-import |
| IMP-G3 | import | P1 | 2,604 watch strength sets never reach volume (rule E) | open (needs Ivan's yes: changes counts) |
| IMP-B1 | body fat | P1 | Imported/typed fat % stored, never used | in-progress claude/fix-import |
| IMP-N1 | import | P1 | Food times stored as text | in-progress claude/fix-import |
| IMP-N2 | import | P2 | MacroFactor fibre/alcohol dropped | in-progress claude/fix-import |
| IMP-H3 | import | P2 | Hevy dropset type lost | duplicate TL10 |
| IMP-H4 | import | P2 | Hevy import ignores own aliases | in-progress claude/fix-import |
| IMP-H5 | import | P2 | Hevy cardio titles ask for a muscle | in-progress claude/fix-import |
| IMP-G4 | import | P2 | Garmin values stored, never used | open (Ivan decides: show or stop storing) |
| IMP-H6 | import | P3 | Half RPE rounds easy; RPE 10 = failure | in-progress cdb74f16 (T15 half RIR) |
| IMP-G5 | import | P3 | Push type map narrower than archive | open |
| IMP-H7 | import | P3 | Routine import drops superset/notes | open |
| IMP-H8 | import | P3 | Split blocks fold, keep first `ss` | open |
| IMP-W1 | import | P3 | AI-read hold has no seconds | open |
| IMP-L1 | import | P3 | Ledger keeps 30 files silently | open |

## Audit 2: links between modules (LNK)

| Id | Area | Sev | Finding | Status |
|---|---|---|---|---|
| LNK-L1 | recovery | P1 | Weekday HRV finding fires on noise (82 % shuffled) | in-progress claude/fix-links (uncommitted) |
| LNK-L2 | recovery | P1 | 30 vs 30 trend has no noise test | in-progress a7dbc113 / fix-links |
| LNK-L3 | recovery | P1 | Stress→HRV circular, causal wording | in-progress claude/fix-links |
| LNK-L4 | recovery | P1 | sleepstrength/steps/food causal, no noise gate | in-progress claude/fix-links |
| LNK-L5 | nutrition | P1 | Coach protein range contradicts target (`coach.js:248` 1.8/2.2) | in-progress claude/fix-links |
| LNK-L6 | nutrition | P1 | EA floor rises when training falls to 0 | in-progress claude/fix-links |
| LNK-L7 | nutrition | P1 | Long ski/hike days lose long-day carbs | in-progress claude/fix-links |
| LNK-L8 | nutrition | P1 | Finished day's target moves with later plan | in-progress claude/fix-links |
| LNK-L9 | nutrition | P2 | energyWatch computed, drawn nowhere | open |
| LNK-L10 | nutrition | P2 | Meals protein uses oldest weigh-in (`meal-windows.js:538`) | in-progress claude/fix-links |
| LNK-L11 | links | P2 | Three session-gain measures, opposite signs | in-progress claude/fix-links |
| LNK-L12 | supplements | P2 | Supplement patterns coloured with no noise check | in-progress claude/fix-links |
| LNK-L13 | links | P2 | Cut barely reaches training (RP minicut) | open (logic change: Ivan's yes) |
| LNK-L14 | cycle | P2 | Pace and recovery ignore cycle phase | open (plausible) |
| LNK-L15 | recovery | P3 | Two more bad-night rules; dayReady dead | duplicate ST-F6 (dayReady: `ready-hint.js` `readyLines` has no caller) |
| LNK-L16 | links | P3 | Phase read from two places | open |
| LNK-L17 | strings | P3 | "Less is already losses" misreads Morton | in-progress claude/fix-links |

## Audit 2: tracking (TRK)

| Id | Area | Sev | Finding | Status |
|---|---|---|---|---|
| TRK-1 | training | P1 | Record toast repeats within a workout | in-progress claude/fix-records-catalog 266d81f2 |
| TRK-2 | training | P1 | New heaviest at a new rep count: no toast | in-progress cdb74f16 (with ST-T7) |
| TRK-3 | training | P1 | Assisted table/chart read most help as progress | in-progress e017f30d (fix-records-catalog, wave2/assisted-words) |
| TRK-4 | training | P2 | Assistance counted as tonnage | in-progress claude/fix-tracking 6670d9cd |
| TRK-5 | training | P1 | Deleting a workout leaves its plan changes | in-progress 08a7e0cd |
| TRK-6 | training | P1 | A finished workout cannot be edited | open (feature) |
| TRK-7 | interface | P2 | Resume on a new day keeps yesterday's Food | in-progress claude/fix-tracking 194971cd |
| TRK-8 | endurance | P2 | Treadmill inside a gym workout not in cardio | in-progress claude/fix-tracking f26fa1ab |
| TRK-9 | health | P2 | Weight tile change unlabelled | in-progress claude/fix-tracking 55099136 |
| TRK-10 | training | P3 | Summary misses record at a new rep count | in-progress 266d81f2 |
| TRK-11 | sync | P3 | Offline plan edits on two devices: one lost | open (plausible) |

## Audit 2: cycle (CY)

All on wave2/health a7dbc113 code. Fix worktree `claude/fix-cycle` has uncommitted changes.

| Id | Area | Sev | Finding | Status |
|---|---|---|---|---|
| CY-C1 | cycle | P0 | Irregular person shown a fertile window after a pause | in-progress claude/fix-cycle |
| CY-C2 | cycle | P1 | Fertile window ignores ovulation uncertainty | in-progress claude/fix-cycle (contradicts D086: question to Ivan) |
| CY-C3 | cycle | P1 | "Not contraception" behind a tap | in-progress claude/fix-cycle |
| CY-C4 | cycle | P1 | (i) promises tests/temperature the app cannot take | in-progress claude/fix-cycle |
| CY-C5 | cycle | P1 | Missed first day gives a range before the last period | in-progress claude/fix-cycle |
| CY-C6 | cycle | P1 | Bleeding logged without "Started" ignored by forecast | in-progress claude/fix-cycle |
| CY-C7 | cycle | P1 | Deleted period still drawn | in-progress claude/fix-cycle |
| CY-C8 | cycle | P1 | Circles left in log sheet and Strategy tile (D012) | in-progress claude/fix-cycle |
| CY-C9 | cycle | P1 | No import screen (rule E) | open (handoff item 4) |
| CY-C10 | cycle | P1 | No sync/export/backup | open (Ivan decides; D026) |
| CY-C11 | cycle | P1 | Water days not used by the check-in | in-progress claude/fix-cycle (touches nutrition.js) |
| CY-C12 | cycle | P2 | Luteal 14 d vs 12.4 in large data | open (sources unverified; contradicts D086) |
| CY-C13 | cycle | P2 | Hero "0 days to your period · day 31 of 28" | in-progress claude/fix-cycle |
| CY-C14 | cycle | P2 | Three cycle lengths 41/43/39 | open (Ivan decides; cycle handoff bug 2) |
| CY-C15 | cycle | P2 | Only the latest period can be ended | in-progress claude/fix-cycle |
| CY-C16 | cycle | P2 | Second "Started" in one bleed shifts the count | in-progress claude/fix-cycle |
| CY-C17 | cycle | P2 | Tile range across two months reads as one | in-progress claude/fix-cycle |
| CY-C18 | cycle | P3 | FIGO limit by age | open |
| CY-C19 | cycle | P3 | First day marked in `--bad` | open |
| CY-C20 | cycle | P3 | Day log on legacy DICT | open |
| CY-C21 | cycle | P3 | Four sheets unlinted; future days not read by VoiceOver | open |
| CY-C22 | cycle | P3 | Pregnancy flag lost after import | open (moot until CY-C9) |

## Counts (15 Dec)

| Status | n |
|---|---|
| fixed | 28 |
| in-progress | 93 |
| open | 39 |
| rejected | 2 |
| duplicate | 6 |
| **total** | **168** (+ the ST-OTHER placeholder row) |
