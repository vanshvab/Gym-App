# 🧪A4 Algorithm audit — body, weight, measurements, progress analytics

**Audit complete (12 Dec 2026). Fixes in main since 13 Dec: `dce2ed6` D1, `007b072` D2/D3, `0f0bfbf` D5, `b6d8408` D11 (full suite 304/304 before the queue).** Repo checked at `367409e`; fixes rebased onto `b2986e8`. Scratch checks outside the repo: `/home/claude/scratch-a4/` (`boot.js` harness, `t2…t13`); the fixes' tests are in the repo.

Evidence column: **RUN** = reproduced by running the app's own functions on real data or against an independent formula. **READ** = found by reading the code, not executed.

## Summary

- Mapped 75 functions in the area and their call sites (section A).
- Verified correct against an independent calculation or a primary source: 9 (section B).
- Defects: **P0 1 · P1 10 · P2 17** (section C). Changes since the partial version: D3's rep-limit part and D8 moved (see C); D29, D30 added.
- Fixed by A4: D1 (P0), D2, D3 (RIR part), D5, D11. D4 fixed by 🎨D in `8b359e4` (checked against my independent rule). Waiting for Ivan: D6, D12, D16. For A5 (other areas): D7, D8, D9, D10, D31.

## A. Map (inputs → function → consumers)

| Area | Stored input | Domain function (file) | Consumed by |
|---|---|---|---|
| Weigh-in | `ST.profile.bw [{date,kg}]` | `addBW` (training.js) | screen-body, screen-profile, screen-onboard-new, data/import |
| Weight trend | bw | `trendSeries` / `trendAt` (nutrition.js) | nutrition (checkIn, expenditure, leanMass, dayFloor, retarget, refreshEstimate…), energy, recovery, supplements, water, coach, weekly; screens food, strategy, wizard |
| Weight pace | bw | `weightPace` / `weightPaceText` (training.js) | screens body, bfai, profile, train; coach, nutrition, supp-safety, weekly |
| Expenditure | trend + food log | `expenditure`, `measureNeeds`, `modelReadiness`, `weightNoise` (nutrition.js) | screen-food insights, screen-strategy, screen-checkin |
| Bodyweight in lifts | bw | `bwOn` → `loadOf` (load.js) | `topSet`, every e1RM user |
| Tape | `ST.profile.ms` | `addMeasure`, `msRows`, `measureOddities` (training.js); per-site change `msSeries` (screen-body.js, 🎨D) | screen-body, screen-strategy, data/import, data/hevy |
| Body fat (tape) | ms + sex + height | `navyBf`, `bfSeries`, `bfSummary` (bodyfat.js) | screen-body, screen-bfai |
| Body fat (photo) | `ST.profile.bfAi` ← worker/body-ai.js | `pfRecord`, `pfRead` (photofat.js) | screen-bfai |
| Body fat (combined) | ms + bfAi + bw | `bfCombine`, `bfLines`, `bfCarry` (bodyfat.js) | screen-body only |
| Body fat (diet) | `ST.profile.bf` | `setBodyFat`, `leanMass` (nutrition.js) | targets, calorie floor, energy.js; screens wizard, food |
| e1RM | sessions | `e1rm`, `topSet` (meso.js) | training, coach, weekly, learn-obs, records, recovery, validate, supplements; screen-train. Second copy: `worker/mcp.js:341` |
| Lift trend | sessions | **`liftTrend`** (training.js, new) ← `coachLiftTrend` (coach.js), `exProgressList` (ex-progress.js), `weeklyLifts` (weekly.js) | Analysis card, progress list, weekly report, AI summary |
| Records | sessions | `prs`, `isPR` (records.js); `monthPRs` (month.js) | screen-exercise, screen-train; `monthPRs` has no screen |
| Weekly volume | sessions + catalogue | `volumeOf`, `weeklyVol`, `weeklyInd`, `volStatus` (training.js) | stats, distribution, coach, weekly, session-volume, nutrition; screens stats, progress, meso; volchart |
| Body map colour | weekly sets | `bodyBand` (body-map.js) | ui/body.js, stats.js |
| Session muscles sheet | draft + week | `sessMuscleRows` (session-volume.js) | screen-train `showMuscles` |
| Statistics | sessions | `statsTotals`, `statsSummary`, `statsWeekView`, `statsSeries`, notes (stats.js) | screen-stats; month.js |
| Month | sessions | `month*` (month.js) | no screen yet (test/month.test.js only) |
| Week report | all of the above | `weeklyFacts`, `weeklyDecisions`, `weeklySummary`, `weeklyRequest` (weekly.js) | screen-weekly; AI via worker/ai-coach.js |
| Radar | weekly sets | `distSets`, `distShape`, `distBalance` (distribution.js) | ui/radar.js, weekly |
| Streaks | sessions (+ activities) | no domain function: `activityStats` (screen-train.js:24), inline in `viewMe` (screen-profile.js:25); `monthStreak` unused | Sport strip, Profile header |
| Habit grids | bw, food log | `habit`, `loggedFood`, `loggedWeight` (nutrition.js) | screen-food `habits()` |
| Cycle → weight window | `core/private.js` periods | `lastCycleLen` → `loopWindow` → `usableWindow` (nutrition.js) | expenditure, check-in |
| Sync of body records | bw, ms, bp, bf, bfAi | `syncKey`, `syncMerge`, `SYNC_HISTORY`, `SYNC_SORTED` (sync.js) | every device |

## B. Verified correct

| What | Check | Result |
|---|---|---|
| `navyBf` | 20 000 random inputs vs my Hodgdon & Beckett 1984 density equations + Siri 1961 | 0 mismatches; vs DoD inch form (Hodgdon & Friedl 1999) within 0.85 points for 8–40 % |
| `navyBf`, real newest tape day | neck 42, abdomen 87, height 180 (assumed): D = 1.06559 → 14.53 % | 14.5 |
| `bfCarry` | Forbes 1987 share, by hand | 19.066 |
| `bfCombine` arithmetic | inverse-variance by hand 14.72 ± 2.63 | 14.7 ± 2.6 (independence assumption: D12) |
| `weightPace` | own least-squares line on the 9 real weigh-ins | −1.3926 kg/week both |
| `topSet` / `e1rm` | 1 172 real entries vs Epley on reps + RIR with `loadOf` | 0 mismatches |
| `statsTotals` | recounted from the raw full-export CSV: 145 workouts | 145; sets 3 246 vs 3 249 and 1 730 219 vs 1 731 920 kg — the difference is exactly the 5 sets marked odd (kept out by design until confirmed) |
| Volume landmarks (`muscles.js:84–105`) | against RP's per-muscle guides and the rule written in the file (MEV upper end, MRV middle) | consistent; e.g. biceps MEV 8–10 → 10, MRV 20–26 → 23; chest 4–6 → 6, 16–24 → 20. A documented choice, not an error |
| Cycle length → window (`lastCycleLen`, `loopWindow`) | read: bounded by CYCLE_MIN/MAX, only a length leaves `private.js` | correct; see D30 for how the window then shrinks |

Sources: Hodgdon & Beckett NHRC 84-11 / 84-29; Siri 1961; Forbes 1987; Epley 1985 (adding RIR to reps is a **convention**); RP hypertrophy guides (rpstrength.com, read via the help centre); Grgic 2020 (≈ 4 % test repeatability); MacroFactor (trend with linear interpolation of gaps). Thresholds 2.5 %, 8 of 9 pairs, 42 / 56 days, 5-point gap, photo SE 5 / 4 / 3.5 are **conventions** chosen as written in the code comments.

## C. Defects

### P0

**D1. Weekly report called noise a decline.** RUN — **FIXED** (see D).
- Was: `weekly.js:44–45`, `:162–178` — best e1RM of the week vs the best of the 4 weeks before.
- Real data: 343 rows → down 63 %, up 32 %; "N lifts going down" in 44 of 45 weeks.
- Null model (strength constant, 4 % noise) through `weeklyLifts()` itself: down 59 %, up 14 %.
- Real per-session scatter measured on the owner's history: **8.2 %** (median of 138 six-session runs, about a straight line), twice the textbook 4 %. That is why a single best-vs-best comparison (even with equal windows) is still a coin: 38 % / 37 %.
- Now: `liftTrend()` — last 3 sessions vs the 3 before, ≥ 2.5 % (one rep at ten) and ≥ 8 of 9 session pairs agreeing. Null: 8 % / 8 %. Real rows: up 13 %, flat 75 %, down 12 %.

### P1

**D2. Three rules for "is this lift moving".** RUN — **FIXED**.
- Analysis card (`coach.js:96`), progress list (`ex-progress.js:17`) and weekly report each had their own. Card vs list: 456 of 788 real lift-days disagreed (58 %), 169 opposite.
- Now all three call `liftTrend()`; test compares card, list and a hand implementation every third week of the real export.

**D3. e1RM mixed sets with and without a logged RIR.** RUN — **FIXED in the lift trend** (like-for-like inside `liftTrend`).
- A logged RIR adds a median 4.8 % (max 10 %) for the same weight and reps; 44 of 67 real exercises mix both.
- `topSet`/`e1rm` themselves are unchanged (progression and the deload signal depend on them). The rep-limit part (878 real sets > 12 reps; Epley is not valid there) moves to **P2 D29**: it changes the absolute e1RM shown, not the direction any more, since both windows are read the same way.

**D4. Measurements card compared with the previous check-in, not the site's own previous value; zero hidden.** RUN — **FIXED by 🎨D (`8b359e4`, Measurements design A)**.
- Real newest check-in: waist −5, chest −5, shoulders −4, hips −1, bicep −1, thigh −1.5 cm all blank; abdomen 87 → 87 blank.
- 🎨D's redesign reads each site's own series (`msSeries`) and writes 0 as "0 cm". Checked against my independent rule on the real Hevy export: waist 84 vs 89 = −5 "since 26 Nov", abdomen 87 → 87 = 0. My own domain version (`msChanges`) was dropped so the rule has one copy, not two.
- P2 left: the rule lives in a screen (`screen-body.js msSeries`); moving it to domain/ is a refactor for 🎨D / 📸.

**D5. Trend weight smoothed per weigh-in, not per day.** RUN — **FIXED**.
- Expenditure bias on a steady −0.7 kg/week when the weighing rhythm changes: −160 to +480 kcal/day (simulation). Real weigh-ins: trend 84.78 while the last three were 85.4 / 84.4 / 82.6.
- Now per day with linear interpolation between weigh-ins (MacroFactor's described method). Eight rhythms all within ±10 kcal; daily weighers unchanged to the hundredth; real trend 83.26.
- Knock-on (expected, worked out independently in `test/day-floor.test.js`): the owner's starting cut target moves 2280 → 2270 kcal, the floor 2162 → 2123.

**D6. Body fat in three unconnected places.** READ — **Ivan decides**.
- `ms[].fat` ("Fat, %" in the check-in, `fat_percent` on import) is read nowhere; `leanMass()` (calorie floor, protein, energy availability) reads only `ST.profile.bf` from the diet wizard; the combined card estimate feeds nothing. The comment at `nutrition.js` "no formula turns a tape measure into body fat" is no longer true.
- Question for Ivan: which figure is the source of lean mass — the typed one, the check-in's, or the combined estimate?

**D7. A corrected weigh-in or tape value can be replaced by the older one; an undone import returns.** READ — **for A5 (🛡 sync)**.
- `data/sync.js:68` (key by date), `:109–145` (no `at` → field by field, this device wins), `:343–344` (no tombstone kind for weigh-ins and tape); `data/hevy.js:458–486` `undoImport` removes without tombstones while `syncKeepHistory` puts history back.

**D8. "Muscles this session" holds half sets of assisting muscles against MRV; every other screen holds direct sets only.** READ — **for A5 / 🏋 + Ivan**.
- `session-volume.js:63–66`. `test/session-muscles.test.js` makes this the sheet's explicit design (chest "2.5 past MRV" of which 1.5 are half sets). Changing it changes a designed sheet's numbers → Ivan's decision, 🏋's file.

**D9. Claude connector's own e1RM.** READ — **for A5 (🛡)**.
- `worker/mcp.js:341`, `:386–391`: reps only, none above 15, no bodyweight, odd sets included. App and connector give different numbers for the same set.

**D10. Imported tape has no unit conversion.** READ — **for A5 (⌚ import)**.
- `imports.js:285`; only weight is converted. Inches go in as centimetres.

**D11. Statistics judged an unfinished week against MEV.** READ → RUN — **FIXED**.
- `stats.js` `statsWeekNote`: the screen opens on this week and said "under MEV: k" on a Tuesday. Now this week reads "so far …; over MRV: n", and under-MEV is said only of a finished week (the coach's no-plan rule already did this).
- Still open (🎨A, screen): the per-row status "Below MEV" in the same table on this week (`screen-stats.js:123–125`).

**D12. Combined body fat treats tape and photo as independent though the photo estimate is shown the tape.** READ — **Ivan / 📸**.
- `bodyfat.js:162–166`; `screen-bfai.js:241–244` → `worker/body-ai.js:117`, `:184–186`. "±2.6" is tighter than the data supports. Rule 3: the AI's range and confidence word set the headline number and its weight.

### P2

| # | Where | What | Evidence | Owner |
|---|---|---|---|---|
| D13 | `bodyfat.js:62` | Men: waist stands in when abdomen is missing (real row 12.1 % vs 14.5 %); a series can mix both sites | RUN | 📸 |
| D14 | `body-map.js:135–137` vs `training.js:38–42` | `L.mev\|\|4`: MEV-0 muscles coloured "under MEV" at 1–3 sets; at exactly MAV the two disagree | READ | 🎨 / body map |
| D15 | `screen-body.js:43` | `msStarted` reads `x.d`; weigh-ins hold `date` | READ | 🎨D |
| D16 | `screen-train.js:34–44`, `screen-profile.js:25–26` | Two week streaks with different rules, both in screens; same label. **Ivan picks the definition** | READ | 🏋 / 🧩 |
| D17 | `records.js:17`, `:36`; `training.js` `exTrend`, `exSeries` | First entry of an exercise in a session only; 10 real sessions hold one twice. (`liftTrend` already reads all entries.) | RUN (count) | 🏋 |
| D18 | `month.js:148` vs `records.js:38` | First-ever rep count is a "record" in one, not the other; month has no screen | READ | 🏋 |
| D19 | `screen-body.js:135–137` | No reading in 42 days → body-fat history chart disappears | READ | 🎨D / 📸 |
| D20 | `screen-body.js:240`, `training.js` `addMeasure` | "Fat, %" accepts up to 300; out-of-range dropped silently; a typed site cannot be cleared | READ | 🎨D |
| D21 | `screen-bfai.js:91`, `:113`, `:241–244`; `bodyfat.js:151` | Photo screen draws the model's point, combined uses the middle; tape of any age compared; weight sent is a 21-day mean | READ | 📸 |
| D22 | `screen-food.js:1233–1238` | Habit cards say "this week" for the trailing 7 days | READ | 🍽 / 🎨D |
| D23 | `nutrition.js` `measureNeeds` | A weigh-in on the window's first day counts as before it and inside it | READ | 💊 |
| D24 | `coach.js:231` | Finds a nutrition note by its Ukrainian title; breaks when that note moves to keys | READ | 🌐 / 💊 |
| D25 | `screen-weekly.js:130` vs `nutrition.js:1034` | Report calls kcal on target within ±10 %; food engine's week band is 3 % | READ | 🎨D / 💊 |
| D26 | `weekly.js` `weeklyFacts`, `weeklyVolume` | Archived weeks judged by today's plan and landmarks | READ | 🤖 / 🏋 |
| D27 | `load.js:33–47` | Nearest raw weigh-in at any distance in a lift's load; 1 kg scale noise moves a pull-up's e1RM ~1 % | READ | 🏋 |
| D28 | `records.js:25`; `training.js` `bwOddities`, `measureOddities` | Cyrillic built in domain code (rule 0) | READ | 🌐 |
| D29 | `meso.js:243` | Epley used to any rep count (878 real sets > 12, 80 > 20); absolute e1RM inflated for high-rep lifts | RUN (count) | 🏋 |
| D30 | `nutrition.js` `usableWindow` | A cycle-length window (e.g. 31 days) shrinks in steps of 7 (31 → 24 → 17), so the "one whole cycle" guarantee is lost while data grows | READ | 💊 |
| D31 | `worker/ai-coach.js:172` | The AI is still told "lifts = this week vs the 4 weeks before"; the numbers it gets are now the last 3 sessions vs the 3 before | READ | 🤖 (A5) |

Also seen, not in this area: `test/nutrition.sim.js` and `test/cycle.sim.js` crash on main (`ST.profile.bf` undefined at boot) — they are not `*.test.js`, so nothing runs them. For A5 / 💊.

## D. Fixes (A4, 12 Dec)

| Defect | Commit | Test (red on the old code) | Mutation check |
|---|---|---|---|
| D1 (P0) weekly lifts | `dce2ed6` | `test/lift-trend.test.js` — 3 of 4 red on old code; null model 15 / 57 % → 8 / 8 % | no agreement, RIR mixed, windows shifted, 1 % step: all red |
| D2 + D3 card / list on one rule | `007b072` | `lift-trend.test.js` cross-screen check every third week; `domain.test.js` coach cases rewritten for six sessions, hand-worked; `ex-progress.test.js` now checks every listed movement's group and percent against the rule worked out in the page (red with the old list rule) | deload counted, week 1 counted: red |
| D4 tape changes | 🎨D `8b359e4` | 🎨D's `test/body-tape.test.js` | — |
| D5 per-day trend | `0f0bfbf` | `test/weight-trend.test.js` — real 83.26 vs 84.78, 8 rhythms; `day-floor.test.js` recomputed by hand | hold instead of line: red |
| D11 week note | `b6d8408` | `stats.test.js` week-note case | condition removed: red |

## E. Regression risks

- `liftTrend` is new and only read by the three verdicts. `e1rm`, `topSet`, progression (`suggestLoad`, `perfOfSet`) and the deload signal are untouched.
- The verdict is stricter: on the owner's history "holding" is now 75 % of rows. That is the truth of an 8 % scatter, not a bug; the note under the lifts says the rule. If Ivan wants more "up/down", the lever is LIFT_AGREE (8 of 9), with the false-alarm rate written beside it.
- The per-day trend moves every number built on it for anyone who does not weigh daily: starting estimate, targets, floor, check-in, energy availability, water, supplements. Daily weighers: no change. All suites that read the trend pass; `day-floor` re-derived by hand.
- `screen-body.js`: not touched by A4.
- The AI request still sends `{ex, prev, now}` only (the Worker refuses other keys).

## F. State (13 Dec)

- All four A4 fixes are in main. The side branches `a4-body-fixes` and `a4-body-fixes-v2` were only a backup and can be deleted.
- Open: D6, D12, D16 wait for Ivan; D7–D10 and D31 go to A5 / the owning chats; P2 list in section C.
