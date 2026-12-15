# Logic map: where each number comes from

The weekly audit's checklist. One row per number a person sees and decides with. Lines are origin/main 0164c12d,
15 Dec 2026 (they move; re-find with `grep -n "function <name>"` or Graphify). Paths are under `public/js/`.
**GAP** = no source row, or no test. Decisions: `docs/team/decisions.md`. Sources: `docs/science/sources.md`.

| # | Number (screen) | Stored fields read | Function (file:line) | Formula | Source | Test | Gap |
|---|---|---|---|---|---|---|---|
| 1 | Sets per muscle per week (Analytics › Gym zones, radar, Statistics) | `ST.sessions[].entries[].sets`, catalogue `pri`/`sec` | `volumeOf` domain/training.js:17; `statsWeekView` domain/stats.js:86 | direct = work sets where muscle is target; warm-ups and timed blocks excluded | S20, S21 | `volume-zone`, `stats` | — |
| 2 | Fractional sets | same | `volFrac` domain/training.js:66; `IND_SET` :16 | direct + 0.5 × assisting sets | S20 | `volume-zone`, `trim-fractional` | — |
| 3 | MEV / MAV / MRV and zone | `MUS`, `profile` own landmarks | `MUS` domain/muscles.js:96; `lm` :197; `mevFor` training.js:85; `volZone` :90 | none / low (<4 frac) / slow (<MEV, ≥1 direct) / prod (≤MAV) / over / above (>MRV); glutes MEV 0 with squat/press/deadlift | S20, S21 | `volume-zone`, `volume-zone-screens` | hamstrings contested (TL7) |
| 4 | Set progression (finish screen "+1 set") | soreness, pump, measured perf | `setChange` domain/meso.js:633 (`ADD` :632); `applyFeedback` :718; `perfByMuscle` :596 | RP table by soreness × perf × pump, ≤ +2 a session | RP (C) | `domain` (partial), `diet-hold` | **GAP: `ADD` unsourced (baseline); no named test; per-session not per-week (TL3)** |
| 5 | Load target (logger placeholder) | last session's top set, bodyweight | `suggestLoad` domain/meso.js:428; `lastPerf` :275; `topSet` :257 | L × (30+reps+RIR)/(30+reps+target), 5 % cap, load step | RP (C) | `load-repeat-rir`, `domain` | **GAP: `LIFT`, `PLAIN_RIR` unsourced; lastPerf ignores day (TL1); step = GCD (TL4)** |
| 6 | Performance score (0–3) | previous week's same movement | `perfOfSet` meso.js:570; `perfBaseline` :578; `perfOfEntry` :585 | margin = reps + RIR − repsAt(last, load now); ≤−1 → 3 … | RP (C) | **none** (`grep perfOfEntry test/` empty) | **GAP: no test; positional pairing (TL2)** |
| 7 | e1RM (exercise chart, tiles) | sets w, reps, rir; bodyweight | `e1rm` domain/stimulus.js:67; `loadOf` domain/load.js:75 | w × (1 + (reps+RIR)/30); single = load | S15 | `e1rm-single`, `e1rm-one` | chart vs tile differ on main (ST-T2/T8, branch) |
| 8 | Records, estimated max, record toast | all sessions of the lift | `liftBests` domain/records.js:54; `liftNewBests` :99; `isPR` :109 | heaviest for ≥N reps; est. from sets ≤10 reps+RIR in 6 wk; assisted: least help | S16, S13 | `lift-bests`, `assisted-twin-records` | `isPR` exact-reps rule differs from `liftNewBests` (ST-T7) |
| 9 | Lift direction (coach, weekly) | sessions | `liftTrend` domain/training.js:228 | 3 vs 3 sessions, ±2.5 %, 8 of 9 agree | S13 | `lift-trend` | coach text says 5 % (CMP-C8) |
| 10 | TDEE (check-in, Strategy) | `food` days, `profile.bw` | `expenditure` domain/nutrition.js:185; `usableWindow` :163; `estimateTdee` :592 (MSJ :604) | intake − Δtrend × 7700 / days; start: Mifflin–St Jeor × 1.55 | S10, S64 | `audit-nutrition`, `day-floor` | `estimateTdee` has no direct test |
| 11 | Calorie target per day | `food.goals`, phase journal, plan marks | `dayTargets` nutrition.js:1335; `dayGoalsFloored` :1370; `dayFloor` :647; `dietTarget` domain/diet.js:280 | goal in force that day, floored on a cut, carbs split by day kind | S01, S04, S67 | `day-carbs`, `day-floor`, `food-stat-wave2`, `manual-target-mine` | finished day moves with later plan (LNK-L8) |
| 12 | Energy floor | trend weight, FFM, measured exercise | `dietFloor` diet.js:270 | (EA or EA + allowance) × FFM + exKcal | S01, S06, S11 | `energy`, `day-floor` | 0 measured treated as unknown (LNK-L6) |
| 13 | Protein target, macros | `food.prot`, body fat, trend weight | `dietMacros` diet.js:304; `PROT_LEVELS` nutrition.js:958; `protInForce` :876 | picked level × kg, else Helms 2.3–3.1 g/kg FFM on a cut | S65, S01 | `protein-manual`, `food-stat-wave2` | coach range 1.8–2.2 at coach.js:248 unsourced (LNK-L5) |
| 14 | Protein "reached" | day intake | `PROT_NEAR` nutrition.js | ≥ 90 % and ≤ 110 % | S60 | `food-stat-wave2` | — |
| 15 | Water goal (Water card) | `water.goal`, `profile.bw[0]` | `waterSuggest` domain/water.js:54; `waterGoal` :79 | 35 ml × latest kg, round 50; else 2000 | S12, S19 | `water-latest-weight`, `water-scale` | **GAP: `WATER_DEFAULT` unsourced** |
| 16 | Caffeine | food nutrient 262; supplement stack | `NUTRIENTS` domain/nutrients.js:79; supplement card supplements.js:30; late warning :436 | intake summed, no reference; card 200 mg; warn < 8 h before bed | S71 (card) | `food-stat-wave2` (N13 text) | **GAP: no daily limit, 8 h rule unsourced, no test for the warning; caffeine-day branch not on main** |
| 17 | Body fat, tape | `profile.ms` neck/waist/hip, height | `navyBf` domain/bodyfat.js:41 | US Navy (DoD) equations | S69 | `bodyfat` | — |
| 18 | Body fat, photo | photo record lo/hi/pt | `pfPoint` domain/photofat.js:73; `pfRead` :77 | pt if inside range else midpoint; floor 6/14 %; gap >5 shown apart | S62 | `food-stat-wave2` | — |
| 19 | Body fat, combined (Body card, floor, protein) | tape, photos, `profile.bf` | `bfCombine` bodyfat.js:145; `bodyFatNow` nutrition.js:339 | readings carried along weight trend, Forbes share, correlated ± | S69 | `bodyfat`, `bodyfat-trend` | **GAP: `BF_CARRY_DAYS`, `BF_GAP`, `BF_FRAC_ERR` unsourced; `ms.fat` ignored (IMP-B1)** |
| 20 | Weight trend | `profile.bw` | `trendSeries` nutrition.js:40; `trendAt` | daily interpolation, t += 0.25 (v − t) | S10 | `weight-trend` | **GAP: `TREND_WARM` unsourced** |
| 21 | Weight pace kg/week | `profile.bw` | `weightPace` training.js:441; `weightPaceText` :462 | least-squares slope over 21 d, ≥5 points, ≥10 d span | — | `weight-pace`, `coach-pace-direction` | **GAP: `PACE_DAYS`, `PACE_MIN_N`, `PACE_MIN_SPAN` unsourced; percent unsigned (ST-U5)** |
| 22 | Recovery day card (sleep, HRV, RHR, BB) | `ST.daily` | `recoveryRead` domain/activities.js:112; `dailyAvg` :88 | vs 30-day mean of ≥3 days; HRV −10/−20 %, RHR +5/+8, sleep 6/7 h, BB 25/50 | — | `domain`, `garmin-week-real` | **GAP: inline thresholds unsourced; 3-night norm (ST-F20); verdict on stale data (ST-F5). Branch a7dbc113 moves to S02/S40** |
| 23 | Night flag, night offer | `ST.daily` sleep/HRV/RHR | night.js; `nightOffer` :121 | short <360 or −90 min; ln HRV < μ−1 SD; 8 proof sessions + z | S17 | `night`, `night-offer` | — |
| 24 | Patterns (recovery insights) | `ST.daily`, sessions, food | domain/recovery.js (`rcv*` :32–165, weekday :304, trend :374) | fixed cut-offs, no noise test | — | `domain` (partial) | **GAP: `RCV_*` unsourced; noise (LNK-L1–L4)** |
| 25 | Readiness hint (logger) | `ST.daily` | `dayReady` domain/day-ready.js:39 | 7 nights, ≥4, 420 min | S02 | `learn` | **dead: `readyLines` (ui/ready-hint.js:7) has no caller** |
| 26 | Deload signal | sessions, daily | `deloadSignal` domain/deload-signal.js:198; `recoveryWeek` :147 | two exposures down; z 0.5 | S03 | `deload-signal` | — |
| 27 | Cycle phase, next period | `PRIV.periods` (device only) | `cycModel` domain/cycle.js:94; `cycPredict` :144; `cycPhase` | weighted mean length; range ±max(2, 1.28 SD) on main | S18 | `cycle` | range on main is the old ±2 rule (ST-F9, branch) |
| 28 | Fertile window, ovulation | same | `cycPredict` cycle.js:144 | ovulation = next − 14; window = ov − 5 … ov | S18 | `cycle`, `cycle-links` | shown when irregular (CY-C1); ignores ovulation range (CY-C2) |
| 29 | Training load, Fitness/Fatigue/Form | `ST.activities`, sessions, thresholds | domain/train-load.js (`loadOfAct` :114, `loadSeries` :243, `loadState` :253) | power/pace/HR/RPE load; 42 d / 7 d | S07 | `train-load`, `train-load-real` | **GAP: `LOAD_ZB`, `LOAD_ZMID`, `ZONES` unsourced; no screen on main calls `loadState`/`loadSeries` (only fuel.js, cardio-rest.js read loads)** |
| 30 | Day kind for carbs (rest/train/hard/long) | loads, endurance minutes | `fuelKindOf` domain/fuel.js:68 | load and endurance-minute bands | S04 | `fuel`, `day-carbs` | ski/hike not endurance (LNK-L7) |

## Counts

30 numbers mapped. Gaps: 11 rows with an unsourced constant or no test (#4, 5, 6, 15, 16, 19, 20, 21, 22, 24, 29),
plus 1 dead path (#25). Unsourced constants on these paths are listed in `test/science-sources.baseline.json`.
