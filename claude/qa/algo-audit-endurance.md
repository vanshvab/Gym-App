# 🧪A3 Endurance, load and other sports — independent algorithm audit and fixes

**Status (13 Dec ~21:00): audit complete. 4 P1 fixed and IN MAIN** — fc09976 (D6) · 60cedc1 (D1) · d430963 (D4) · afd0b83 (D3), pushed by the merge queue in batch 37fdb1a (v478). Suite: 306/306 on the rebased branch, 324/324 on the batch of 11 (perf-budget green both times). Not yet checked on the live app: overhuman.app is blocked from this session's network. The side branch `a3-endurance-fixes` could not be deleted from here (the session's git proxy refuses branch deletion) — someone with GitHub access can delete it; it is fully merged. **3 P1 open** (2 cross-area for A5, 1 needs a decision).

Method: the domain booted in Node from the repo's own script list, run on `test/fixtures/real/garmin-ivan-anon.json` (770 activities, 938 days) and `hevy-ivan-full-anon.csv` (145 sessions) in a scratch folder outside the repo. Fixture dates are shifted back 210 days; dates below are fixture dates. Graphify's index (8eebfa3) predates the new modules and a repo-wide reference search was refused by the session's permission check, so consumers come from reading the files named.

Counts: 26 algorithms checked, 16 executed on real data, 10 by reading. Defects: **P0 0 · P1 7 (4 fixed, in main) · P2 8**.

## (a) Map

| Algorithm | Function, file | Inputs | Consumers found |
|---|---|---|---|
| Session Load by source | `loadOfAct`, `train-load.js` | activity, `hrOn`, `thrAt`, `loadZoneBase` | `loadDays`, `cardioTired` |
| Watch zone basis (new, D1) | `loadZoneBase`, `train-load.js` | activities with full zone coverage | `loadOfAct` |
| Gym session Load | `loadOfSession`, `train-load.js` | sets, RIR, catalogue type | `loadDays` |
| Day sums, dedupe | `loadDays` | sessions, activities | `loadRun`, `fuelWeekKindsCalc` (`fuel.js`) |
| Fitness / Fatigue / Form | `loadRun`, `loadSeries`, `loadState` | day sums | no screen yet |
| Warnings | `loadWarnings` | day rows | `dlsRecovery` (`deload-signal.js`) |
| Heart-rate anchors | `hrOn`, `hrCalc`, `hrMaxSeen`, `thresholds.js` | `ST.thr`, activities, `ST.daily.rhr`, birthday | `loadOfAct`, `stwAbs`, `stwTotals`, `bleSessAct` |
| Thresholds with dates | `thrRec`, `thrAt`, `thrSet` | `ST.thr` | `loadOfAct`, `stwAbs`, `stwSec`, BLE ERG |
| Proposals | `thrPropose` | last 42 days | none found in the files read |
| Zones | `ZONES`, `zoneOf`; `stwZoneTgt` | % of threshold | `stwTotals`, `thrPropose` |
| Cardio → muscles | `cardioRestH`, `cardioTired`, `cardio-rest.js` | activity Load, end time | `muscleTiredness` (`week-flow.js`) |
| Readiness | `dayReady` (`day-ready.js`); `recoveryRead` (`activities.js`) | `ST.daily` | logger hint; recovery card |
| Deload, recovery half | `recoveryWeek`, `dlsRecovery` | `ST.daily`, check-ins, `loadWarnings` | `deloadSignal`, `eaSignals` |
| Garmin archive | `garminActivity`, `garminDays`, `garminPlan` | export JSON | `garminWrite` |
| Garmin push / Personal API | `garminNormalize`, `fromConnect` (`worker/garmin.js`) | Health API / Connect records | `garminApply` (`ui/screen-garmin.js`) |
| Bluetooth sensors | `bleHr`, `bleCsc`, `blePower`, `bleBike`, `bleCmd` (`ble.js`); `bleNp`, `bleSessSum`, `bleSessAct` (`ble-session.js`) | GATT bytes | live session, activity record |
| Structured workout | `stwTotals`, `stwAbs`, `stwCheck` | steps, thresholds | `gwCardio` |
| FIT steps | `gwFitSteps`, `gwFitStep` | model | server body (not written yet) |
| Sport sums | `endurSum`, `endurWeeks`; `actWeek`, `triCard` | activities | Sport tab, Analytics per sport and Overall |
| Kind of day | `fuelKindOf`, `fuelWeekKindsCalc` | `loadDays`, endurance minutes | Food day strip, carbohydrate split |
| Training energy | `eaActKcal`, `exerciseKcal` (`energy.js`) | kcal, power, MET | energy availability, calorie floor |
| Plan vs actual 80–120 % | not in code (`calendar.md` 2.1) | — | — |

## (b) Defects

### P1 — fixed (one commit each; red test first on Ivan's real data, mutation-checked) — in main

| # | What | Main commit | Test |
|---|---|---|---|
| D6 | The activity sheet showed Garmin's training load under the app's word "Load" (the 2025-01-05 run: 192 vs the app's 97.2). Now "Garmin load" / "Навантаження Garmin", one key, English first. | fc09976 | `activity-garmin-load` (running app, en + uk): 4 of 6 red before |
| D1 | Watch zones were counted at % of the app's maximum (174–192); the watch's zones sit on ≈196–199. Zone Load was ~10 % under the same activity's average-HR Load. New `loadZoneBase(date)`: avgHR ÷ time-weighted zone mid-point on fully covered activities (±2 %, ≥ 10 min), median of 24 months, ≥ 5, else the person's maximum. Bluetooth recordings excluded both ways. | 60cedc1 | `train-load-zone-base` (8, independent walk): 8 of 8 red before; zone vs HR now within 3 %; 4 mutations red. `train-load-real` hand values reworked: 18.81, 6.95, 108.87, 203.62 |
| D4 | Proposals offered HR threshold 122 (in force: 172.2) and 88 W from an easy 22-min spin. Now HR only above the value in force (estimate included); a first power/pace threshold only from a session hard by HR (≥ zone 4, 94 %); none without HR. | d430963 | `thr-propose-real`: 3 of 4 red before; the hard run of 2025-01-25 still proposes 2.803 m/s and 170 bpm; 3 mutations red |
| D3 | Fitness/Fatigue started at 0: steady load read −60 % "tired" on day 42, "building" until day 101; Ivan's days 42–120: 36 tired mornings, 30 warnings. Each average now divided by the weight seen, 1 − (1 − k)^n (bias correction, Kingma & Ba 2015 §3). Ivan's days 42–120 now: 3 tired mornings, 0 warnings. | afd0b83 | `train-load-start`: 3 of 3 red before; 2 mutations red. `train-load` (day 42 of 100/day → 100/100) and `train-load-real` walks reworked |

`load-model.md` 2.1, 2.4 and 2.6 carry one line each for D1, D3, D4.

### P1 — open

**D2 (cross-area → A5).** The same activity gets a different Load depending on how it arrived: a pushed/pulled activity has no zones, effort or power (`worker/garmin.js:371-374`) and `garminApply` (`ui/screen-garmin.js:151`, `Object.assign`) overwrites an archive record with it. Before D1: 7-day Load +13 % and 7 of 55 Form words changed. D1 shrinks the zone/HR gap to <3 %, so the remaining effect is mostly lost effort and power. Fix: a fetch never overwrites richer fields of a record already held; red test: archive record, then the same by API — type, zones, Load unchanged. Owner ⌚/🛡.

**D7 (cross-area → A5).** Three Garmin-type tables (`domain/garmin.js:36-51`, `worker/garmin.js:350-354`, `domain/sport-map.js`); the server's lacks `RESORT_SNOWBOARDING`, `BACKCOUNTRY_SNOWBOARDING`, e-bike, mountaineering, casual walking, cyclocross, `_WS` skis. Pushed, they become "other" and, via D2, overwrite the archive's type. Ivan's fixture has 36 such snowboard days (no leg window, outside their sport sums). Fix: one table (`sportOf`) for archive, push and FIT. Owner ⌚/🛡.

**D5 (needs a decision — 🧠 / Ivan).** The effort table (`train-load.js` `RPE_RATE`, spec convention) turns 120 min of "other" at effort 9 with no HR into Load 260, above the 6 h 53 min hike (203.6 after D1). Ivan's 367 sessions with both effort and HR: median HR-Load per hour at effort 5 / 7 / 9 / 10 = 38.6 / 41.0 / 47.4 / 66.1 against the table's 60 / 100 / 130 / 140. Options: (a) build the spec's personal calibration (2.3 step 1) now, (b) cap long sessions by duration (needs a sourced intensity-by-duration curve), (c) leave until calibration. Not fixed: any of these is a model decision, not a bug fix.

### P2 (not fixed this round)

- **D8** `thresholds.js` `hrCalc`: the third-highest maximum is used even below the age formula. Small for Ivan (3–4 % per year), large for someone with only easy sessions. 🚴2.
- **D9** (cross-area → A5) `kcal` is total (archive), active (push), total (Personal API); `energy.js` subtracts rest from all three, so pushed activities lose it twice.
- **D10** Three readiness rules on the same morning (card 10/20 % vs 30 days; logger ln-HRV −1 SD vs 7 days; deload 0.5 SD 7 vs 28). On 430 mornings they disagree on 67. 🧠 decides.
- **D11** A sport with no load reads "steady" (Fitness 0, Fatigue 0). Should be silence. 🚴2.
- **D12** `workout-build.js`: zone 5 runs to 150 %; a heart-rate step then targets up to 258 bpm, mid-point 215 above max 192; an estimated HR threshold is sent as an absolute target while a missing power threshold is refused. 🚴2.
- **D13** (cross-area → A5) Only `loadDays` drops a duplicated activity; `endurSum`, `fuelEndurMin`, `exerciseKcal`, `hrMaxSeen` do not. Two devices fetching before syncing can make two records with one `ext`.
- **D14** CSS proposal accepts any 400 slower than any 200; an easy 400 with a fast 200 gives a low critical speed (Load ∝ cube).
- **D15** (cross-area → A5) `worker/garmin.js` `garminData`: `updated_at > since` with `LIMIT 500` skips rows sharing a timestamp across a page edge.

### Checked and found correct

- Power Load `t × (P/FTP)² × 100`; 42 / 7-day constants; Form as the morning's Fitness − Fatigue (Coggan). Banister weights 0.64 / 1.92 and 0.86 / 1.67 (Morton 1990); Tanaka 208 − 0.7 × age; CSS (400 − 200)/(t400 − t200) (Wakayoshi 1992).
- Zone tables: power = Coggan; run pace = Friel as speed. Convention (no source): Friel's cycling HR table for every sport; run pace table for swim.
- Bluetooth parsers against the GATT specs: HR 0x2A37, CSC 0x2A5B, Cycling Power 0x2A63, Indoor Bike Data 0x2AD2, FTMS control point. Weighted power: 30-s rolling mean, 4th-power mean, 4th root (Coggan).
- FIT workout fields: intensity, duration and target types and scales. 🚴2's SDK round trip stands.
- Cardio windows on real data: 641 activities against an independent mapping, 0 mismatches; DST end time correct.
- Garmin units: duration, distance, elevation, kcal, effort scale; speeds sane.
- MET values (`energy.js`): 02054 (3.5) and 18240 (5.8) confirmed against the Compendium; the rest match the 2011 table as I know it, not re-fetched.
- `recoveryWeek` vs independent recompute: 49 weeks, 0 mismatches. Per-sport Fitness adds up to overall.
- Gym rate: heart-rate lower bound 2.5 per set (spec ≈ 2.4).
- Analytics endurance: `weeksChart` hours, `endurWeeks` Monday weeks (local), `triCard` mapping.

### Not checked (and why)

- `garminNormalize` / `fromConnect` on recorded payloads: no recorded push exists yet.
- `ST.daily` / `ST.stw` sync of an older over a newer value: cross-area (A5).
- Plan vs actual: not in code; needs one rule for the 80 % boundary and for plan-by-power vs result-by-HR.
- The four fixes on the live app: overhuman.app is blocked from this session; check by eye that an activity sheet with a Garmin number says "Garmin load".

## (c) Fix plan for what is left

| # | Fix | Owner | Red test first |
|---|---|---|---|
| 1 | D7 one sport table | ⌚ / 🛡 (A5) | every Garmin type in the fixture maps the same through archive, push and FIT |
| 2 | D2 fetch never overwrites richer fields | ⌚ / 🛡 (A5), after 1 | archive record then the same by API: type, zones, Load unchanged |
| 3 | D5 effort table | 🧠 decides, then 🚴2 | the 2025-08-03 entry not above the 6 h 53 min hike |
| 4 | D9, D13, D15 | A5 | per defect |
| 5 | D8, D11, D14 | 🚴2 | per defect |
| 6 | D12 | 🚴2 | HR zone-5 step never above the maximum |
| 7 | D10 | 🧠 decides | the 67 mornings agree or cite each other |
| — | Delete merged branch `a3-endurance-fixes` | anyone with GitHub access | — |

## (d) Regression risks of the fixes

- Every activity with zones carries ~10 % more Load: day kinds (Food carbohydrate) and cardio windows move. fuel, day-carbs, cardio-rest, deload-signal, energy tests are green.
- D3 changes Fitness/Fatigue for the first months of any history only; after ~300 days < 0.1 %.
- D4 can only remove proposals; no screen calls `thrPropose` yet.
- Names and signatures used by the builder (`loadHr`, `loadHrOk`, `loadZones`, `hrOn`, `thrAt`, `zoneOf`, `ZONES`) unchanged; `loadZones` gained an optional 4th argument.
