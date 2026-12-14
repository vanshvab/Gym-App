# Brains B1–B4 Implementation Plan

> **For agentic workers:** work task-by-task (superpowers:executing-plans); steps use checkbox syntax. One area chat per task; ship each task with `scripts/ship.sh`.

**Goal:** Build the four approved algorithms — load and form, automatic deload suggestion, carbs per training, low-energy warning — as pure domain functions, then their screens and texts.

**Architecture:** New pure files under `public/js/domain/` (no DOM, no clock passed implicitly, no AI); existing functions are extended, never replaced. Estimates are recomputed from history on every read; only a person's decisions are stored, stamped with `at`. Screens come last and only read what the domain returns.

**Tech stack:** plain JS globals, no build step; tests are Node files in `test/` run by `scripts/run-tests.js`.

**Spec:** `docs/redesign/load-model.md` (B1), `docs/brain-spec.md` (B4, B2, B3). Real-data expectations: project doc `claude/brain-spec-2026-12-11.md` (private — its numbers never go into the repo except as de-identified fixtures).

## Global constraints

- Names: Load · Fitness · Fatigue · Form. `test/no-terms.test.js` must stay green; no forbidden word in any string or key.
- A reading does not write; new lists in state follow `test/sync-picks.test.js` (stamped lists, decisions in `SYNC_DECISIONS`).
- Every new script: a line in `public/index.html` in load order and in the `FILES` list of the tests that boot the domain.
- Texts only through keys, English first, Ukrainian second (rule 14). Domain returns codes and numbers, never sentences.
- Tests: expected values worked out independently (formulas below are the independent side); each test must fail when the defect is put back.
- Existing outputs must not move: `deloadAdvice` for an MRV case, `dayTargets` with `cycleCarbs===false`, `dietFloor` without `exKcal`, `muscleTiredness` without cardio.
- Too little data → the function returns a state with `ready:{days,need}` or `null`, never a guess.

## Review focus

1. Activity with zones that sum to more than its duration (watch bug) → load uses zones as given, never negative "below zone" time.
2. Threshold changed today → yesterday's activities keep yesterday's load.
3. Session logged twice (duplicate import) → the day's load counts it once (same `hevy` id or same start time).
4. A week with every day "hard" → carbs fall back to flat (no day can be above its own mean), sum still exact.
5. Food logged for 4 of 7 days → energy warning silent with `{days:4,need:5}`, not a low reading.

Each line has its test in the task that owns the code (marked RF1–RF5).

---

### Task P1: Load of one session, daily series, Fitness / Fatigue / Form — 🚴 Endurance (or ⌚ until that chat exists) · **Opus**

**Files:** Create `public/js/domain/train-load.js`, `public/js/domain/thresholds.js`, `test/train-load.test.js`, `test/thresholds.test.js`. Modify `public/index.html` (two script lines), domain `FILES` lists.

**Produces:**
- `const LOAD={GYM_SET:3.0 /* convention, not a measured value */, TAU_FIT:42, TAU_FAT:7, FORM_FLOOR:20, RPE_RATE:[0,15,25,35,45,60,80,100,115,130,140], GYM_HOUR:32, EFFORT:[1.30,1.15,1.00,0.85,0.70,0.50], KIND:{lower:1.5,compound:1.0,isolation:0.6,other:0.8}}`
- `loadHr(min, hr, P)`, `loadZones(zonesSec, durMin, P)` with `P={rest,max,thr,sex}`
- `loadOfAct(a, P, T)` → `{load, src:'power'|'pace'|'zones'|'hr'|'rpe'|'time'|null, est:boolean}`
- `loadOfSession(sess)` → `{load, sets, rated}`
- `loadDays(from,to)` → `{[date]:{total, bySport:{}}}`
- `loadSeries(from,to,sport)` → `[{date,load,fitness,fatigue,form,formPct,word}]`, `word ∈ 'fresh'|'steady'|'building'|'tired'|null`
- `loadState(date,sport)` → `{load7,fitness,fatigue,form,formPct,word,ready:{days,need}}`
- `loadWarnings(date)` → `[{code:'ramp'|'tired'|'break', nums:{}}]`
- `thrAt(kind,sport,date)`, `thrSet(kind,sport,v,from)`, `thrPropose()`, `ZONES`

- [ ] **Step 1: failing tests, heart rate** (`P={rest:50,max:190,thr:169,sex:'m'}`)
  - `loadHr(60,169,P)` = 100.0; `loadHr(30,169,P)` = 50.0
  - `loadHr(45,140,P)` = 38.1; same with `sex:'f'` = 40.1
  - `loadZones([600,1200,1200,600,0],60,P)` = 46.3 (zone mid-points 55/65/75/85/95 % of max; per hour 18.9 / 33.1 / 54.0 / 84.5 / 128.4)
  - RF1: `loadZones([3000,3000,0,0,0],60,P)` equals the sum of its two zones, with no negative term
- [ ] **Step 2: failing tests, sets** — 3 upper compound sets at RIR 2 → 9.0; 3 lower compound sets at RIR 3 → 11.5 (3 × 1.5 × 0.85 × 3.0); warm-up and `odd` sets add 0; unrated set in a plan week uses the week's target RIR, outside a plan 1.00; RF3: the same session twice in `ST.sessions` (same `hevy`) → `loadDays` counts one
- [ ] **Step 3: failing tests, series** — 100 a day from zero: day 42 fitness 63.2, fatigue 99.8; `formPct` uses `max(fitness,20)`; words at +0.06 / −0.05 / −0.20 / −0.31 → fresh / steady / building / tired; fewer than 42 days of history → `word:null`, `ready:{days:n,need:42}`
- [ ] **Step 4: failing tests, sources order** — power beats heart rate; pace is skipped above 15 m/km of climb; e-bike ignores power; nothing known → `{load:null,src:null}`; RF2: `thrSet` dated today leaves `loadOfAct` of yesterday unchanged
- [ ] **Step 5: property tests** (2 000 random inputs each, independent formula in the test): load ≥ 0 and linear in time; more time in a higher zone never lowers load; series fitness always between min and max of loads so far
- [ ] **Step 6: implement** to the signatures; power `t×(P/thr)²×100`, run pace `t×(v/vthr)²×100`, swim `t×(v/vcss)³×100`
- [ ] **Step 7: warnings** — `ramp`: week > 1.5 × mean of the previous four when that mean ≥ 100; `tired`: `formPct < −0.30` on ≥ 5 of 7 days; `break`: ≥ 10 days with no load. One test each, plus the negative just under the bound
- [ ] **Step 8: thresholds** — `ST.thr` stamped list (`{id,kind,sport,v,from,at,src,off}`), added to `SYNC_DECISIONS`; proposal rules of spec 2.6; never proposes a lower value
- [ ] **Step 9: mutation check** — swap 42 and 7, drop the floor 20, drop `²` → a test turns red each time; then ship

### Task P2: Cardio → muscle recovery — 🏋 Training · **Opus** — **в роботі: 🏋🧠 (11.12)**

**Files:** Modify `public/js/domain/train-load.js` (add `cardioTired`), `public/js/domain/week-flow.js` (`muscleTiredness`, one call), `public/js/domain/learn-obs.js` (weight 0.5). Test: `test/cardio-rest.test.js`.

**Consumes:** `loadOfAct`. **Produces:** `cardioTired(now)` → `{[muscle]:{until:<ms>, act:<id>, load}}`; `muscleTiredness()` gains the value `'cardio'`.

- [ ] Tests: run with load 30 ended 6 h ago → quads, hams, glutes, calves tired; 9 h ago → none; load 60 → tired at 20 h, clear at 25 h; run with load 120 → tired at 40 h; bike with load 120 → clear at 25 h (48 h is run and hike only); swim load 40 → back, delts, triceps, chest at 6 h; load 15 → nothing
- [ ] Test: with no activities `muscleTiredness()` returns exactly what it returned before (snapshot of the existing test fixture)
- [ ] Test: a "drop" on a leg muscle inside a cardio window is weighted 0.5 in `lrnObs` (same assertion style as the bad-night test)
- [ ] Implement, mutation check (remove the sport filter → red), ship

### Task P3: Deload signal — 🏋 Training · **Opus** — **в роботі: 🏋🧠 (11.12)**

**Files:** Create `public/js/domain/deload-signal.js`, `test/deload-signal.test.js`. Modify `public/js/domain/deload.js` (`deloadAdvice` adds `why` and `evidence`; `deloadStart` accepts the systemic case).

**Consumes:** `perfOfSet`, `workSets`, `rcvVal`, `soreLogRead`, `loadSeries`. **Produces:**
- `strengthHeld(now)` → `{K, down:[{exId,day,ref:{date},last:[{date,drops,n}]}]}`
- `recoveryWeek(date)` → `{avail, worse:[{k:'hrv'|'sleep'|'rhr', week, base, sd}]}`
- `deloadSignal(m, now)` → `null | {strength, recovery, strict:boolean}`
- `deloadAdvice(m)` → as today plus `why:'mrv'|'systemic'`, `evidence`

- [ ] Tests, strength: previous 120 × 6 RIR 0, now 100 × 8 RIR 3 → drop (expected 13.2 reps, margin −2.2); one exposure down → not held; two in a row → held; a normal exposure in between resets; different plan day is never compared; K < 4 → `null`
- [ ] Tests, recovery: 7-day mean of ln HRV 0.6 SD under the 28-day mean → worse; 0.4 SD → not; sleep 0.6 SD under but ≥ 7 h → not; resting HR +0.6 SD but only +1 beat → not; fewer than 4 nights or fewer than 14 base days → that metric is unavailable
- [ ] Tests, rule: 3 held of 9 key lifts + 2 metrics worse → signal; 3 held + 1 worse → `null`; no recovery data: 4 of 8 held → `strict:true`, 3 of 8 → `null`; weeks 1–2 of a block, deload next week, 14 days after a deload or a 10-day break → `null`
- [ ] Tests, decision: declined (`ST.learn.dec['deload:<id>:<week>']`) → silent until `down.length` grows; survives reload and sync (rows in `state-persists` and `sync` tests)
- [ ] Test: an MRV case returns the same object as before plus `why:'mrv'` (existing `deload` tests untouched and green)
- [ ] Regression on the de-identified real fixture: exactly one signal in the year, in the week named in the private doc
- [ ] Mutation check: remove "twice in a row", remove the same-day key, change AND to OR → red; ship

### Task P4: Carbs by day kind and around a long session — 💊 Nutrition · **Opus**

**Files:** Modify `public/js/domain/nutrition.js` (`dayTargets`). Create `public/js/domain/fuel.js`, `test/day-carbs.test.js`, `test/fuel.test.js`.

**Consumes:** `loadDays`, planned load of a plan day (`loadOfSession` on planned sets). **Produces:** `dayKindOf(d)` → `'rest'|'train'|'hard'|'long'`; `dayTargets(d)` unchanged shape, `kind` gains `'hard'`; `fuelAdvice({durMin, loadPerHour, kg, nextInH})` → `{before:{gPerKg:[1,4]}, during:{gPerH:[lo,hi]}, after:{gPerKgH:[1.0,1.2]}|null}`.

- [ ] Tests, split (carbs 250 g, 2 400 kcal): parts 5,5,5,5,3,3,3 → 297 / 188; with floor 2 300 kcal → 269 / 225; parts 5,5,5,5,5,7,3 → 244 / 342 / 188; week sum = 1 750 ± rounding put on the largest day; protein and fat equal on every day
- [ ] RF4: seven "hard" days → all 250, `kind:'flat'`
- [ ] Tests, unchanged behaviour: `cycleCarbs===false` → flat; no schedule known → flat; deload week keeps ×0.92; old two-kind week (4 train + 3 rest) within 5 % of the previous output
- [ ] Tests, kinds: day load 19 → rest, 20 → train, 91 → hard, endurance 90 min → hard, 241 min → long
- [ ] Tests, fuel: 50 min → `during:[0,0]`; 75 min at 80 per hour → `[30,30]`; 120 min easy → `[30,30]`, hard → `[60,60]`; 180 min → `[60,90]`; next session in 6 h → `after` present, in 20 h → `null`; a 80-min gym session → `during:[0,0]`
- [ ] Property: for 2 000 random weeks the sum is exact, no day under the floor, no day under 0.75 × mean or over 1.75 × mean
- [ ] Mutation check (drop the floor, drop the renormalisation) → red; ship

### Task P5: Energy availability — 💊 Nutrition · **Opus**

**Files:** Create `public/js/domain/energy.js`, `test/energy.test.js`. Modify `public/js/domain/nutrition.js` (pass `exKcal` to `dietFloor` in `trainingLimits` and `dayTargets`).

**Produces:** `exerciseKcal(date)` → `{kcal, src:'watch'|'power'|'met'|null}`; `energyAvail(date)` → number or `null`; `energyWatch(to)` → `{state:'quiet'|'nodata'|'low'|'long', ea7, ea14, thr, days, need, add:{kcal,carbs}, signals:[]}`; `MET={…}` with the Compendium 2011 code beside every value.

- [ ] Tests: intake 2 500, exercise 500, fat-free mass 60 → 33.3; seven days at 1 900 / 500 / 60, male → `ea7` 23.3, `state:'low'`, `add.kcal` 100; female threshold 30, sex unknown 30
- [ ] RF5: 4 complete days of 7 → `state:'nodata'`, `days:4`, `need:5`
- [ ] Tests: 14 days under → `'long'`; 7 days under + 2 signals → `'long'`; 7 days under + 1 signal → `'low'`
- [ ] Tests: watch calories minus resting share (`estimateTdee`'s formula ÷ 1 440 × minutes); no watch → MET table; no duration → `null`, the day is not complete
- [ ] Test: `dietFloor` without measured exercise returns today's number exactly; with 14 days of measured exercise uses the 7-day mean
- [ ] Property: more food never worsens the state; more exercise never improves it
- [ ] Test (source check): every MET in `MET` carries a 5-digit code; ship

### Task P6: Screens and (i) texts — 🎨 Design · **Opus** (after P1, P3, P4, P5)

Cards Load · Fitness · Fatigue · Form (T30), deload card (reuses the existing before/after table), day-kind line and fuel line on the food screen, energy note. Built from kit primitives only; rule 16 checklist with screenshots; `layout-lint`, `a11y-lint`, `ui-inventory --grow`. "Not enough data" is a progress line (`N of 42`), never zeros.

### Task P7: Keys and translations — 🌐 Languages · **Sonnet** (with P6)

Keys `load.*`, `deload.systemic.*`, `fuel.*`, `energy.*`, English source, Ukrainian translation; plural tests on 0, 1, 2, 5, 11, 21, 22, 25 for "days", "exercises", "sets"; no warning text names a diagnosis; wording of the energy note reviewed against `docs/legal-questions.md`.

### Task P8: Step 2 — personal calibration — 🧠 spec, **Opus** build (only after P1 has run on real accounts)

`loadRpeRate(pairs)` and `loadGymRate(pairs)` per `load-model.md` 2.3: shrinkage `(n×own + 10×table)/(n+10)`, bounds 0.5–1.5 × table and 2.0–5.0, minimum 20 / 10 paired sessions; shown as proposals in "What the app learned"; decisions `ST.learn.dec['load:rpe']`, `['load:gym']`. Tests: below the minimum → table values and `learned:false`; monotone in RPE; never outside the bounds.

## Order

P1 → (P2, P3, P4 in parallel: different files) → P5 → P6 + P7 → P8. Real-data fixture (de-identified export of the owner's history into `test/fixtures/real/`) is needed by P1 and P3; ⌚ prepares it after the duplicate-import bug is fixed.
