# 🚴 Endurance — handoff (11 Dec, 🚴 (2))

## State — in main
1. 12ad80a — P1: `domain/train-load.js`, `domain/thresholds.js` (+ `['thr','*']` in SYNC_DECISIONS). Tests `train-load` 32, `thresholds` 17.
2. 06b30e7 — builder step 1: `domain/workout-build.js` (model, totals, zones, checks, 5 templates, `ST.stw` stamped). Test `workout-build` 17.
3. c600b78 / 3b3b2d4 — BLE: `domain/ble.js` parsers + FTMS control point; `domain/ble-session.js`. Tests `ble` 20, `ble-session` 11.
4. 🚴 (2), shipped v443 (full suite 260/260, after rebase 170/170 green; live thresholds.js on overhuman.app carries the memo):
   - **3c960cb P1 real fixture** — `test/train-load-real.test.js` (9): 4 sessions by hand (run 16.74, ride 6.19, hard run 97.18, hike 183.05; rest = 30-morning mean, max 190, thr 169), anchors with nothing typed (max 192 past spikes 202/199, rest 59.9, thr 172.185 est), every activity vs an independent walk (6 unknown), Fitness/Fatigue on all 938 days vs a separate walk.
   - **fa38d93 Builder → Garmin** — `gwCardio(w,date)` + recursive `gwFitSteps` in `domain/garmin-workout.js`; `test/garmin-workout-cardio.test.js` (10, incl. property 300 random nested workouts). FIT SDK round trip done outside repo (`/home/claude/qa/fit/rt.mjs`, @garmin/fitsdk): all fields back as written.
   - **d83abdf HR anchor memo** — `hrOn` → memo over `hrCalc`, cleared by a save before-hook and by ref/size change of ST/thr/activities/daily/profile; `test/hr-memo.test.js` (9): 518 reads instead of 765 on the real history, 0 on a second read; no stale value after any edit path.

## Open points (for others)
- **🧠 / coordinator:** brain-spec 2.1 table on Ivan's data is not reproducible from its own rates: ride 21.11.25 with 92/377/159 s at 17.8/31.8/52.7 is 6.1, not 6.7; hike 22.03.25 gives 181.0, not 189.0. The model on the real fixture (rest = 30-day mean of rhr) gives 16.7 / 6.2 / 97.2 / 183.1 — the test uses those, worked by hand. Spec numbers should be corrected.
- **⌚ / 🛡 (worker/garmin.js `gwCheck`):** cardio steps carry new fields — `targetType`, `customTargetValueLow/High`, `secondaryTargetType`, `secondaryTargetValue`, `secondaryCustomTargetValueLow/High`. gwCheck validates only its listed keys, so these pass unchecked. Add them to the numeric check (all < 1e7, ≥ 0). Also the Training API body needs workout sport (`GW_FIT_SPORT` run 1 / bike 2 / swim 5 / strength 10) and, for pool swims, pool length.
- **⌚:** `garmin-workout.js` is shared: strength path untouched (its test unchanged and green); new names gwCardio, gwFitStep, GW_DIST, GW_T_*, GW_INTENSITY, GW_OFFSET, GW_FIT_SPORT.
- Not yet checked on a real watch: speed targets on pool swims, 3-deep nested repeats.

## Rulings (cost if wrong)
- `ST.thr` is an object keyed by id (each record stamped), not an array.
- Pace and CSS thresholds stored as speed (m/s).
- Form / Form % use the morning values; series `fitness`/`fatigue` are end of day. Before 42 days: nulls.
- Garmin export: absolute targets for the day (watts+1000, bpm+100, mm/s), never % — the watch would read % against its own FTP. No threshold → refused (`err:'thr', need`), never guessed. Builder 'rest' → FIT recovery (4); strength rest stays rest (1).
- HR memo lives in memory only; in-place edits without `save()` and without a size change are not seen — every edit goes through save() by the repo rule.

## Next (not started)
- `loadForecast` (L8) and `src` counts in `loadState` (2.7) — for P6.
- Calendar placement waits for 🧭; builder screens and the "send to Garmin" button for cardio are 🎨 (gwCardio returns `{model}` or `{err, need}` for the screen's message).
- BLE: transport interface + fake transport test; real-device recordings.
