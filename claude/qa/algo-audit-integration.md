# A5 — Cross-area links, data and state: integration audit and fixes

Status: **audit complete for the links between areas listed in (a). Fixes 1–5 + follow-up are ON MAIN (13 Dec 17:31, 392a2ba … ae6b2bd), after the full suite (296/296) and the merge queue's batch run.** The test loader was fixed at the root on 13 Dec (all scripts in index.html order, minus ui/ and app.js), after the Food base ticket added data/foods.js and blocked the queue overnight. Ivan, 11 Dec 23:34: "continue and FIX". The four area audits were read; their cross-area defects are merged into (b).

Method: the app's own `core/` + `domain/` in a Node vm in `index.html` order; two devices over the real Worker and an in-memory D1 from `schema.sql`, every domain file loaded so the app's own writers run; the owner's real de-identified exports (`test/fixtures/real/`: 145 Hevy workouts, 43 + 9 weigh-ins, 770 Garmin activities, 938 Garmin days). The reproduction of every fixed defect now lives in the repo as `test/sync-integrity.test.js`.

## Fixed by A5 (one defect per commit, each test red before the fix, mutation-checked)

| # | Defect | Severity | Commit | Test (test/sync-integrity.test.js) |
|---|---|---|---|---|
| 1 | A merge joined lists INSIDE a record (plan day movements, workout exercises and sets): a movement planned twice, a workout 5 ex / 17 sets → 7 / 23 | P0 | 392a2ba | "a plan changed on one device keeps its movements once…", "a logged workout corrected… keeps its sets once" |
| 2 | An older plan or weigh-in from a device that was behind overwrote the newer one (rule 8) | P0 (rule 8) | 91e1ce3 | "sets raised in the plan… not undone", "a weigh-in corrected… not put back" |
| 3 | The same Garmin activity fetched on two devices stored twice: endurance minutes, calories, sport sums doubled | P0 | 092324d | "a ride fetched from Garmin on two devices… counted once" |
| 4 | The first change after the app was opened again had no time stamp and lost to the account's older copy | P1 | 335b7c0 | "the first change after the app is opened again…" |
| 5 | A new phone with a Garmin archive imported before sign-in lost its days of sleep / HRV / resting pulse | P1 (data loss) | 5ab47c5 | "a Garmin archive imported on a new phone…" |

How each works (all in `public/js/data/sync.js`, the only app file changed; tests touched: new `test/sync-integrity.test.js`, one line in each of two plan tests):
1. `syncMerge(a,b,d,inRec)`: when two copies of the same record (matched by id) are merged, a list inside it is taken whole from the side that wins the record, never joined.
2. `SYNC_RECS` (plans `mesos`, weigh-ins `profile.bw`): `save()` notes when an existing record changed (`stamps['rec:<list>:<key>']`), `syncSettleRecs` takes the later one whole on a merge. Cost per `save()` 0.3 ms on the owner's 967 KB state. Workouts and activities were left out on purpose: fingerprinting them cost 24 ms per save (doubles it) — see remaining R1.
3. `syncFoldActs` in `syncTidy`: activities with the same `ext` are folded into the one with the smallest id (the same choice on every device); the others get an `act:` tombstone; import batches are repointed.
4. `syncBaseline()` on the page's `load` event: the baseline of answered fields exists before anybody can tap.
5. `syncEmpty` counts activities, `daily` days and imports as something on the device.
6. Follow-up ae6b2bd: `syncBaseReset()` — one reset of both baselines, used by `syncApply`, `syncBaseline` and the two-device harnesses of `test/plan-switch.test.js` / `test/plan-folders.test.js` (one line each). The full suite caught that those harnesses reset only the field baseline; without this the record stamps made a plan switch on one device lose.

Not repaired by these commits: plans or workouts that ALREADY hold a doubled movement from an earlier merge. A safe automatic repair cannot tell a doubled slot from a movement planned twice on purpose; the coordinator should ask Ivan to look at his active plan once (Plan → each day) — a movement listed twice with the same name is a leftover.

## (a) Map of cross-area flows

```
STATE AND SYNC
 every screen ──save()──> core/store.js ──hooks──> data/sync.js (stamp fields, stamp records, remember decisions, push)
 push REPLACES the account copy; 409 → syncCombine → syncMerge → syncByTime / syncSettlePicks / syncSettleRecs / syncSweepGone
   → syncApply → syncKeepHistory → syncTidy (fold activities by ext, one active plan, lists sorted) → normalize*()
 merge rules by kind: stamped `at` (whole, newer) · SYNC_FIELDS (per field) · SYNC_PICKS (whole list) · SYNC_RECS (whole record,
   newer change) · tombstones · SYNC_HISTORY (never shortened) · otherwise this device wins, top-level lists joined by id

IMPORT → HISTORY
 Hevy CSV/API ─> data/hevy.js ─> ST.sessions (src, imp, hevy, started; no `ended`) ─> normalizeSessions folds twins
 Garmin archive ─> domain/garmin.js ─> data/garmin.js ─> ST.activities (kcal = total), ST.daily
 Garmin API ─> worker/garmin.js ─> /integrations/garmin/data ─> ui/screen-garmin.js garminApply (kcal = active, no zones/power/RPE)

LOAD → RECOVERY → DELOAD → VOLUME
 sessions + activities ─> train-load.js loadDays ─> loadRun (Fitness/Fatigue/Form) ─> loadWarnings ─> deload-signal (R fallback)
 activities ─> cardio-rest.cardioTired ─┐  sessions(sessMs) ─> recentMuscles ─┤─> muscleTiredness ─> weekRecDay, logger hint
 soreLog ─> soreness ───────────────────┘
 sessions ─> strengthHeld (S) ; ST.daily ─> recoveryWeek (R) ─> deloadSignal ─> deload.js ; also ─> energy.eaSignals
 sessions ─> meso.applyFeedback ─> slot.ws ─> coachWeek / weeklyDecisions / session-volume / stats

DAY KIND → CARBS → ENERGY
 sessions + planMarks + profile.day ─> nutrition.weekTrainPlan (cache WTP_K) ─┐
 loadDays + fuelEndurMin(activities) ──────────────────────────────────────────┴─> fuel.fuelWeekKinds (stMemo) ─> dayTargets
 diary + exerciseKcal(activities, sessions) + leanMass ─> energy.energyAvail / energyWatch
 measuredExKcal (cache EAX_K) ─> dietFloor ─> dayFloor ─> dayTargets, trainingLimits ─> meso engine (addSets)
 (no domain/calendar.js yet: the calendar's day kind is fuelWeekKinds)

ONE NUMBER, SEVERAL COMPUTATIONS (found)
 weekly sets vs MEV/MRV: coach (plan pass) · stats (Mon–Sun) · weekly (7 days to report day) · session-volume (direct + indirect)
 is a lift rising: coach.coachLiftTrend · ex-progress.exProgressList · weekly.weeklyLifts · worker/mcp.js e1RM
 calorie floor: dayFloor/cutFloor (with measured exercise) · targetsFor (without) · checkIn (third variant)
 readiness of a morning: activities.recoveryRead · day-ready.dayReady · deload-signal.recoveryWeek
 sport of an activity: domain/garmin.js · worker/garmin.js · domain/sport-map.js
 body fat: ms[].fat (read nowhere) · profile.bf (diet) · bfCombine (card)
 week streak: screen-train · screen-profile · month.monthStreak

CACHES
 stMemo / stMemoOf: cleared on save(), a replaced section, a new day — no stale number found
 WTP_K (weekTrainPlan): misses ST.profile.day → stale (P1-5)    EAX_K (measuredExKcal): misses edits → stale (P2-2)
```

## (b) Defects on links between areas — remaining

Fixed ones are in the table above. Source in brackets: A1 program, A2 nutrition, A3 endurance, A4 body, A5 this audit.

### P0 — still open
- **X1. The calorie target ignores measured training; an active lifter's target sits under the app's own floor and the carb split turns off** [A2 N1]. `nutrition.js:434` (`targetsFor` without `exKcal`) vs `:502`, `:516`. Real week of 2 Mar 2026: target 2 340, floor 2 427. Owner 💊; changes a calculation → Ivan's yes.
- **X2. Weekly report reads noise as decline: "N lifts going down" 44 of 45 real weeks** [A4 D1], and three different "is the lift rising" rules disagree on 58 % of real lift-days [A4 D2]. One `liftTrend()` for coach, progress list, weekly report and the connector (`worker/mcp.js:341`). Owner 🏋 (+ 🛡 for mcp.js); Ivan's yes.
- **X3. Logger's "muscles this session" holds direct + indirect against MRV** [A1 P0-1, A4 D8, A5]; the body picture does the same and halves twice [A1 P1-1]. `session-volume.js:63-66`, `body-map.js:131-138`. Owner 🏋.
- **X4. No progression in a block week whose RIR repeats** [A1 P0-2] — inside one area, listed here only because it feeds volume and load. Owner 🏋; Ivan's yes.

### P1 — still open
- **R1. A workout or activity corrected after it synced merges field by field, this device winning.** `SYNC_RECS` covers plans and weigh-ins only (cost). Next step: stamp the edited workout itself at the writer (`at` on the session when history is edited), which `syncMerge` already honours. Owner 🛡 + 🏋.
- **R2. Coming training days come from the first-boot guess (Mon/Wed/Fri), and a change in My day does not reach the week** [A5 P1-4, P1-5]. `nutrition.js:955` (named ⇐ `dayState().set` only), `:935` (cache key misses `profile.day`; move to `stMemo`). Real repro in A5 scratch: habit Tue/Thu/Sat, plan says Wed/Fri. Owner 💊; no calculation change (the comment already states the rule).
- **R3. `kcal` of an activity means total (archive) or active (Health API)**; `energy.js:78` subtracts rest from both [A3 D9, A5 P1-6]. Needs one recorded push to confirm. Owner ⌚ + 💊.
- **R4. The same activity gets a different Load by the path it came** (API has no zones / power / RPE and overwrites the archive's richer record) [A3 D2], and **three sport tables** [A3 D7]. `ui/screen-garmin.js:151` must not overwrite a field the record already has with nothing; one sport table. Owner ⌚.
- **R5. Undo of an import does not travel** (activities without tombstone, `delete daily[d]`, weigh-ins and tape without a tombstone kind) [A4 D7, A5 P1-9]. Owner ⌚ + 🛡.
- **R6. Nutrition records that still merge "this device wins"**: `profile.bf` and `food.checkins` not sorted where they arrive (stale `bf[0]` → lean mass), `food.plan` unstamped, `food.days` judgement, `water.log` / `supps.log` values and `delete` [A2 N8]. Owner 🛡 (SYNC_SORTED / SYNC_RECS lines) with 💊.
- **R7. "This week" has three definitions for the landmarks** [A5 P1-7, A1]; the weekly report proposes "+2 sets" from a 7-day window while the owner's plan pass is ~13 days. 🧠 decides one; Ivan's yes.
- **R8. Body fat in three unconnected places** [A4 D6]; lean mass reads only the diet figure. Ivan decides the source.
- **R9. Trend weight per weigh-in, not per day** [A2 N7, A4 D5]: measured expenditure −160 … +480 kcal/day when weighing rhythm changes. 🧠 → 💊; Ivan's yes.
- **R10. Three readiness rules for the same morning** [A3 D10]; one card says "easy day" when the logger says nothing on 18 real days. 🧠 decides.

### P2 — still open
- Imported workouts carry no `ended` → timed at noon by `sessMs` (real: 20:15–21:37 workout read as 12:00) [A5]. ⌚.
- `measuredExKcal` cache key misses edits [A5, A2 N16]. 💊.
- Deload ×0.92 applied by the block's week NOW to any date asked [A5 P2-3]. 💊.
- Endurance-only person gets flat carbs (`dayTargets` "known" checks gym only) [A5] — calendar K5. 💊.
- Removals by `delete` that cannot travel: `clearWater`, an emptied exercise note, a removed photo day, `clearPlanDay` [A5, A2]. Each file's owner.
- A timestamp turned into a day through UTC (wrong day 00:00–01:00/02:00 Oslo): `ui/screen-food.js:409`, `ui/screen-crew.js:127`, `ui/screen-claude.js:21`, `ui/screen-garmin.js:28`, `domain/ex-progress.js:18` — `iso(ms)` from `core/dates.js` is the local form. Owners of the files; one line each.
- Units: `settings.unit` ('kg') is stored and read nowhere — no lb, mi or kJ display anywhere; only imports convert lb→kg (`imports.js:244`, `set-spec.js:141`, `hevy.js:555`). Tape imported in inches is not converted [A4 D10]. Water fl oz button adds 250 ml [A2 N14]. Not a disagreement between areas today (everything is metric), but English is the main language: a product decision for Ivan before US users.
- Garmin API page edge `updated_at > since` with `LIMIT 500` can skip rows sharing a timestamp [A3 D15]. ⌚ / 🛡.

### Checked and found consistent
- Dates: every domain day is local (`iso`, `addDays`, `weekStart` Monday) and `weekStart`/`wdOf`/`dayWd` agree; DST weeks 29 Mar and 25 Oct correct [A2]; the Worker's reminders work in the person's IANA zone (`worker/push.js` `localNow`). The exceptions are the UTC lines above.
- `stMemo` / `stMemoOf`: every cached reader is cleared by `save()`, by a section replaced on sync and by a new day; no stale number found through them.
- `loadDays` de-duplicates sessions (hevy / ext / start) and watch-strength-on-a-logger-day; Fitness per sport adds up to the total [A3].
- Trend weight gives the same value through every window length on the real weigh-ins (84.76 for 28 … 120 days).
- Tombstones are read for every kind written (`GONE_KINDS` ↔ `SYNC_GONE`), and `test/sync-picks.test.js` holds the five list kinds.

### Not checked (stated, not assumed clean)
AI output validation (`worker/ai-coach.js`) and the weekly AI request body; feature flag old design vs beta numbers on screen; server side of sync (`user_state_rev`, parts) beyond the existing tests; BLE sessions against the watch's copy of the same ride; self-learning feeding back into targets.

## (c) Fix plan for what remains

| Order | Step | Owner | Depends on | Red test first |
|---|---|---|---|---|
| 1 | R2 (training days rule + cache) | 💊 | — | habit Tue/Thu/Sat with first-boot My day → Thu, Sat; after naming Thu+Sun the week follows |
| 2 | R6 sort `profile.bf`, `food.checkins` where they arrive; `food.plan` into SYNC_RECS-style stamping | 🛡 (A5 can take it) | fixes 1–2 | A2 N8's six merges |
| 3 | R1 workout stamped `at` by the history editor | 🏋 writer + 🛡 | fix 2 | corrected set on the real workout of 6 May kept on both |
| 4 | R5 undo travels | ⌚ + 🛡 | — | undo on A, sync, B does not hold it; push not refused |
| 5 | R4, R3 one sport table; API never erases richer fields; kcal kind | ⌚, 💊 | a recorded push fixture | archive then API: type, zones, Load unchanged |
| 6 | X3, then X2 | 🏋 | Ivan's yes for X2 | A1/A4 tests |
| 7 | X1 one floor | 💊 | Ivan's yes | week of 2 Mar 2026: no day under 2 427 |
| 8 | R7, R8, R9, R10 | 🧠 → owners | Ivan's decisions | per item |
| 9 | P2 list | each owner | — | one regression each |

## (d) Regression risks and merge order
- Fixes 1–5 touch only `data/sync.js` and add one test file; no record shape changes except new `stamps['rec:…']` keys (the new `syncByTime` skips them; an older version reads them as a field path, finds nothing and leaves them — checked by reading `syncByTime`). A device still on the old version keeps joining lists until it updates; fix 3's fold and fix 1 on the updated device clean what it sends.
- `SYNC_RECS` makes a newer plan win whole: a plan changed on BOTH devices between syncs keeps only the later change (before: both, with duplicates). That is the intended "newer decision whole" rule.
- Step 2 and 3 above extend the same mechanism — keep them in `sync.js` with A5 / 🛡 so two chats do not edit `syncMerge` at once.
- Area fixers A1–A4 are not blocked: none of their fixes is in `sync.js`.


## Wave 2 — one function per number (13 Dec evening, task: claude/tasks/science-sources-register.md)

| Item | State | Commit | Test |
|---|---|---|---|
| Weekly sets vs MEV/MRV (sheet, body picture) | Done by A1 (d1f295a, 2615056) the same evening; my duplicate (6f5316c) was dropped by the queue as a conflict and is withdrawn. Checked: A1's sheet passes every real week against a direct count. | — | A1's `test/session-muscles-direct.test.js` |
| "Is a lift rising" (coach, progress, weekly) | Done by A4: `liftTrend()` (dce2ed6, 007b072). The connector (worker/mcp.js) shows no trend, only e1RM per session — nothing to join. | — | `test/lift-trend.test.js` |
| e1RM in the Claude connector | In queue #56 (cb4ca30). The Worker imports the app's isWork / setRIR / e1rm (stimulus.js), loadFrom / bwNearest (load.js), BWF / ASSIST (catalog.js). Was: 399 of 1036 real session rows differed (bench 2026-02-21: 106.7 vs 110). | cb4ca30 | `test/e1rm-one.test.js` |
| Week streak (profile, Training card, month) | In queue #56. `weekStreak()` / `weekTrained()` in training.js; profile counted lifting only and gave 0 where the card said 20 (2024-02-21). | c67d18b | `test/week-streak.test.js` |
| Sources register + @source guard (section 1) | In queue #56. `docs/science/sources.md`, 13 rows, 12 citations looked up; `test/science-sources.test.js`, baseline 242 constants to register. | d2251f6 | `test/science-sources.test.js` |
| Ecosystem guard (every link, one boot, all real data) | Next ticket. 15 checks: import counts, gym load, watch strength not doubled, Fitness/Fatigue, endurance minutes, trend weight, latest tape, weekly sets, best e1RM, readiness, food totals, exercise kcal, target ≥ floor, streak. Each mutation-checked. No live defect on today's main. | 4686cd7 | `test/ecosystem.test.js` |
| Diet → training: hard cut holds sets | Next ticket. `dietSetsRule()`; logger line + sheet, Training tab card, deload sheet paragraph. | ec4ff71 | `test/diet-hold.test.js` |
| Garmin nights → logger (found dead: dayReady / readyAdjust / readyLines called nowhere) | Next ticket, needs Ivan's yes (changes targets): a bad night → one rep fewer, +1 RIR, same weight; the logger says it with the numbers. ~1 morning in 6 on the owner's history. | e042d5a | `test/ready-logger.test.js` |
| Garmin training calories (step 2) | Recording switched on (GARMIN_CAPTURE=1, next ticket). Ivan: train with the watch, sync, then Garmin Connect → Personal API panel → "Download the recorded pushes" and attach the file; then A5 de-identifies it into test/fixtures/garmin-push and wires measured kcal. | 7c60a5e | — |
| Calorie floor | Waiting for A2's N1. | — | — |
| Morning readiness (recoveryRead · dayReady · recoveryWeek) | Needs a decision (R10): three different scientific rules, not a bug. Proposal below. | — | — |
| Which "week" (R7) | Needs a decision. Proposal below. | — | — |
| Body fat (R8) | Needs a decision: which source lean mass reads. | — | — |
| Sport of an activity | ⌚'s area (R4, three tables; indoor cycling is 'spin' in one and 'bike' by Ivan's rule in sport-map.js). | — | — |

### Proposals that need Ivan's yes
- **R10 readiness.** Make `dayReady` (HRV on ln, own 7-day mean − 1 SD, Kiviniemi 2007 / Plews 2012; sleep < 7 h AND under own mean − 1 SD, Watson 2015) the one rule for "is last night bad", and let `recoveryRead`'s card verdict ("easy / careful / go") read it instead of its fixed −10 % / −20 % HRV and +5 / +8 bpm thresholds on a 30-day base. `recoveryWeek` stays: it answers a different question (the whole week, for a deload) on the same 7-day base. Effect: the card and the logger can no longer disagree (18 real days today).
- **R7 week.** Decisions about the plan's volume (coach, weekly report "+2 sets") use the plan's current pass (`coachWeek`); everything shown by date (stats, picture, sheet, streak) uses Monday–Sunday. The weekly report keeps its 7-day window for food and weight but takes its sets verdict from the pass.
- **R8 body fat.** One reading: the newest of (measured check-in `ms[].fat`, the diet's `profile.bf`), and `bfCombine` only when two disagree; lean mass reads that.

### Notes for the coordinator
- The merge queue sat for about two hours tonight (holder beats stopped, then a new holder); three of my local full runs at once on two cores also made timing tests (week-build 5 ms, logger-keyboard frames, desktop shot) fail — rerun alone they pass. Ship one run at a time per session.
- The @source guard is strict from the moment it lands: a ticket queued before it that adds a numeric constant in `public/js/domain` will be red in the batch. Fix: tag it or add it to the baseline.

## Handoff — 13 Dec 18:30
- Done: six commits on main (392a2ba, 91e1ce3, 092324d, 335b7c0, 5ab47c5, ae6b2bd).
- Next, in order: R6 and R1 (the same mechanism in `sync.js`); then give R2 to 💊 and R5 to ⌚, with the red tests named in (c).
- Ask Ivan once: is any movement listed twice in a day of his active plan? Earlier merges can have left one there.
