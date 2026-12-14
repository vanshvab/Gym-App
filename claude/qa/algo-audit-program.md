# Algorithm audit A1 — program building and gym (COMPLETE) + fixes — LANDED 13 Dec

**Status: the audit covers the whole area. All 2 P0 and 8 P1 defects are fixed and in main, one defect per commit, plus one follow-up found during the rebase.** They landed through the merge queue on 13 Dec (ticket #38, tip `249a103`). Before the ticket, the full suite ran: **306 test files, 306 passed, 0 failed**.

### What happened on 13 Dec
- I rebased the ten commits onto main `e783ecb`, after T50, Sync, Food base, Today strip, P0 shake and videos had landed. There were no conflicts. Before the rebase I checked `git log` on `meso.js`, `screen-train.js` and `index.html`.
- **Follow-up `249a103`.** T50 starts an imported program through `startPlan`, with each slot's sets per working week (`wk`). My P1-5 applies an accepted learned start in `startPlan`, and `changeMuscleSets` writes the new count into every week of a slot. So an imported 3,3,4,4 ramp became 2,2,2,2. Now a plan whose slots carry `wk` starts exactly as written. The test came first and failed (`test/learn-start-applied.test.js`), and the mutation turns it red again. The test harness also loads `data/foods.js`, which `domain/food-base.js` now requires.
- **Live check on overhuman.app.** The live cache is `overhuman-v478`, the same as main. The served `meso.js`, `session-volume.js`, `body-map.js`, `plan-list.js`, `learn-obs.js`, `draft.js` and `onboard-flow.js` carry every fix. Read-only checks on the signed-in real account:
  - `rirSchedule(5)` gives 3,2,2,1,0.
  - Block length by level: new 6, mid 5, adv 4.
  - `weeklyVol` for the week of 22 Dec 2025 equals a separate count by the catalogue. Triceps is 6 on the account; the 17 in the tests comes from the Hevy export, which holds more of that week.
  - The state was unchanged afterwards.
  
  I did not tap through the logger sheet in Ivan's live account, because that writes to it. The screen-level checks are the browser tests in the suite (`session-muscles`, green).
- **Duplicate work.** A5 queued `6f5316c` ("Weekly sets vs MEV/MRV: one rule on every screen", ticket #43), the same P0-1/P1-1 fix built from this doc. Mine landed first, and the queue dropped #43 because it no longer applies on main. A5's extra test is worth landing on its own: `test/landmark-week.test.js` checks all 145 real workouts against a catalogue count, and `bodyBand` against the bands for every muscle at 0–40 sets. That is for 🧩 or A5; I did not do it here.
- **Not done: deleting branch `a1-audit-fixes`.** This environment refuses branch deletes: `git push --delete` is cut, and the GitHub API answers 403 "Write access … not permitted through this proxy". All its commits are in main under new hashes, so Ivan or a Claude Code session can safely delete it.

Legend: **P0** a wrong number the person acts on · **P1** wrong behaviour or a misleading number, with a way round · **P2** small, latent, or a second copy of a rule. "Run" = reproduced by executing the app's code; "Read" = found by reading.

## Summary

- 21 defects in the area: **2 × P0, 8 × P1, 11 × P2**, plus 2 links not yet connected behind the `obNew` flag (T38).
- **Fixed and in main: 2 P0 + 8 P1 = 10 commits, plus the P1-5 follow-up** (section F). Each fix has a test that failed first on the owner's real data, or on the real library and catalogue where no real data of that kind exists. The expected value was worked out independently, with its source, and each fix has a mutation check.
- Open: 11 × P2 (section B), 2 T38 links, 7 cross-area items for A5 (section G).
- Checked and found correct:
  - weekly direct-set counting on 40 real weeks;
  - library week-1 volumes, ceilings and time labels;
  - the T38 time model on 145 real sessions (median real/model 1.057);
  - time-fit invariants on 1 800 runs;
  - swap over all 623 volume movements (never empty, exact stand-ins keep the main muscle, none blocked, never itself);
  - `fixPlan` × 5 gym presets, for the program each place gets (no blocked movement left);
  - the week builder on 4 428 configurations (deterministic, per-day cap, no sport twice a day, busy days unused);
  - the deload signal on the real Garmin + Hevy history (its own 30 tests, re-run green);
  - RP landmark rows for chest, triceps, quads and biceps.

## A. Map (inputs → function → outputs → consumers)

| Algorithm | Function (file) | Reads | Consumers |
|---|---|---|---|
| Landmarks | `lm`, `lmDefault`, `lmLearned` (`domain/muscles.js`) | `MUS`, `profile.lmSet`, `learn.dec['mrv:*']` | `training`, `meso`, `draft`, `session-time`, `session-volume`, `coach`, `weekly`, `stats`, `distribution`, `body-map`; UI `volchart`, `screen-meso`, `screen-stats`, `screen-learn` |
| Weekly volume | `volumeOf` → `weeklyVol` / `weeklyInd` (`training.js`) | sessions, catalogue `pri` / `sec` | `coach`, `weekly`, `stats`, `distribution`, `nutrition`, `session-volume`; UI `screen-progress`, `screen-stats` |
| Planned volume | `plannedSets`, `plannedDirect`, `plannedIndirect` | plan slots `ws` / `dl` | `deload`, `learn-obs`, `weekly`, `coach`, `week-flow`; UI `screen-train`, `screen-meso`, `garmin-send` |
| Session sheet | `sessMuscleRows` (`session-volume.js`) | draft, week's sessions | UI `screen-train.js` `showMuscles` |
| RIR | `rirSchedule`, `rirFor`, `targetRIR` (`meso.js`) | plan, catalogue `rirMin` | `swap`, `training.failAudit`, `deload`, `deload-signal`, `train-load`, `plan-list`; UI `screen-train`, `screen-meso`, `screen-onboard` |
| Load target | `suggestLoad`, `liftCap`, `lastPerf` (`meso.js`) | last top set, `load.js`, `validate.exProfile` | logger targets, `garmin-send`, `swap.draftSwap` |
| Set progression | `perfOfSet` → `perfByMuscle` → `setChange` → `applyFeedback` | session, soreness/pump, `trainingLimits()` (diet) | `commitSession`, `learn-obs`; UI `screen-finish` |
| Local MRV, block end | `applyFeedback`, `capFor`, `mesoSignals`, `endAccumulation` | `m.mus` | `deload`, `coach`, `learn-obs`; UI `screen-train` |
| Deload (P3) | `deloadAdvice` / `deloadStart` / `deloadUndo`, `deloadSignal` | `mesoSignals`, `strengthHeld`, `recoveryWeek`, `soreLog`, `loadWarnings` | UI `screen-train` |
| Block length | `rampForecast`, `learnedWeeks` (`meso.js`), `blockWeeksRec` (`plan-list.js`) | plan days, `learn.dec['weeks:*']`, level | run screen, `screen-meso`, `screen-train`, `draft.draftPlan` |
| Library, focus | `programDays`, `programPlan`, `specDays`, `pickEx` (`programs.js`) | `ROLE`, `FOCUS`, catalogue `len` | `draft`, `onboard-flow`; UI `screen-onboard`, `screen-meso` |
| Days rebuild | `rebuildDays` (`rebuild.js`) | plan days | `programs`, `draft`; UI `screen-meso` |
| Time model (T38) | `dayMinutes`, `timeScale`, `fitDaysToTime`, `programFit`, `timeRange` | days, sessions' `durationMin` | `draft`, `onboard-flow`; UI `screen-onboard` |
| Draft | `draftRule`, `draftCheck`, `draftPlan` (`draft.js`) | answers, library, `avoid`, time model | UI `screen-draft` → builder |
| Swap (O13) | `swapCandidates`, `swapNear`, `draftSwap`, `swapGone` | catalogue, `stations`, `exBlocked`, usage | UI `screen-swap`, `screen-train` |
| Stations (T44) | `stationNeed`, `exBlocked`, `fixPlan`, `subFor` | `gym.have/no/eq`, injuries | swap, draft, library, logger |
| Week of sports (T43) | `weekBuild`, `weekSuggest` | answers | `onboard-flow.obPlan` → UI `screen-onboard-new` (flag off) |
| Onboarding (T36) | `obPlan`, `obProgram` | answers, `STATION_PRESET` | UI `screen-onboard-new` (flag off) |
| Recommended day | `muscleTiredness`, `weekRecDay`, `muscleRestH`, `cardioTired` | sessions, `soreLog`, activities | UI `screen-train`, `screen-health`, `sore-checkin` |
| Self-learning | `learnMRV`, `learnWeeks`, `learnStart` (`learn-obs.js`), model `learn.js` | blocks, sessions, daily | `muscles.lmLearned`, `meso.learnedWeeks` / `learnedStart` / `applyLearnedStarts`; UI `screen-learn`, `screen-profile` |

The fact the whole area rests on (Run): the catalogue has 639 entries. All 623 volume movements have exactly one primary muscle; none has a muscle in both `pri` and `sec`, and there are no unknown muscle keys. A set counts 1 for its primary muscle and ½ for each secondary, and only the direct count is held against MEV/MAV/MRV. RP's rule is the same: only prime-mover or isolation sets count, and indirect work is already inside the landmarks (rpstrength.com, "Training Volume Landmarks for Muscle Growth").

## B. Defects

The reproduction and the fix of every P0 and P1 are in its commit message and in section F. Short form:

| # | What the person saw | Where | Commit (main) |
|---|---|---|---|
| P0-1 | "Muscles this session" added indirect half-sets into the MRV comparison. Real week of 22 Dec 2025 in the Hevy export: triceps 17 direct sets (MRV 18) read 24, "past MRV". 13 real muscle-weeks read over MRV only through indirect sets; 90 reached MEV only through them | `session-volume.js`, sheet in `screen-train.js` | `d1f295a` |
| P0-2 | Blocks of 5+ weeks repeat an RIR level. Landing on target gave the same weight and reps the next week, with the reason "harder than the target" (owner's Smith squat 100 × 10: week 2 = 100 × 10 'hold') | `meso.js` `suggestLoad` | `e369ec7` |
| P1-1 | Progress body picture vs the bars beside it: 89 of 530 real muscle-weeks differed. Indirect sets were halved twice, `L.mev||4` treated MEV 0 as missing, and the edge at MAV differed | `body-map.js`, `ui/body.js` | `2615056` |
| P1-2 | A draft with a priority raised the maintained muscles to MEV, then the clock cut the zone (chest 4 × 90: biceps down to 4, under MV 6) | `draft.js` | `98c63bf` |
| P1-3 | The second priority was dropped in silence | `draft.js` | `e3f0e47` |
| P1-4 | Block length by level never applied (`ST.planDraft.level` is never written); the draft was always 4 weeks | `plan-list.js`, `draft.js` | `ff8906a` |
| P1-5 | An accepted starting volume was applied only by "repeat the block" | `meso.js` `startPlan` | `70c5e1e`, follow-up `249a103` |
| P1-6 | The starting-volume learner compared with the table MEV, not the plan's start: back started at 12 and broke, and nothing was proposed | `learn-obs.js` | `7f79883` |
| P1-7 | The time fit left minutes unused while muscles sat under MEV; Upper B lost its only chest press | `session-time.js` | `497e137` |
| P1-8 | The first run's "sets per session" used 2 min 45 s a set (6/11/16/24/33) instead of the time model (3/6/9/14/20, T59) | `onboard-flow.js` | `1589cff` |

### P2 — open (owner 🏋 unless marked)
1. `meso.js:638` vs `:695`: the block is capped at `mrv − 1` with no floor, while the number shown is `max(vol − 1, MEV)`. They differ when a muscle breaks at its MEV. (Read.)
2. `meso.js:468`: the deload's lighter second half is chosen by day index, while days are trained in any order. (Read.)
3. `deload.js:65`: the card's "before" reserve uses `rirFor`, while the logger uses `targetRIR` (movement floor). Bench in the last week: card 0, logger 1. (Read.)
4. `learn-obs.js:211`: a block ended by the systemic deload signal (`m.ended.why === 'systemic'`) is left out as "reason unknown". (Read.) 🧠
5. `stimulus.js:63`: a timed set with no `reps` and a failure flag gives `NaN` (Run). Not reachable today: 146 real timed sets, none rated.
6. `ui/screen-onboard.js:486` shows a library week before gym substitutions; `:580` starts it after them. (Read.)
7. `session-time.js:52`: a done session's model ignores supersets and counts a cardio row as a 4.5-min set, and the personal scale inherits both. (Read; 3 of 145 real sessions have a superset.)
8. `draft.js:83`, `meso.js:868` and `rebuild.js:90` count sets without the `exCountsVolume` filter that `plannedDirect` uses. (Read.)
9. `learn-obs.js`: a break is recorded at planned sets and a hold at sets done, so one posterior mixes two units. (Read.) 🧠
10. `learn.js` claims "after a break at V the estimate stays at or under V − 1". Run: this is false when V is far under the table (abs, break at 8 → median 9; 127 of 482 muscle × V cases). Proposals stay inside [MAV, MRV × 1.25], so only the "80 % sure between" text is affected. 🧠
11. Landmarks against RP's pages: chest, triceps, quads and biceps match. Biceps has `mv:6` (`muscles.js:92`), where the file's own rule gives 8 (RP 6–8). For hamstrings, RP's article table (MV 0–2, MEV 2–4, MAV 2–8, MRV 8–14) disagrees with the per-frequency numbers the code cites (MRV 12–16). For glutes, the article row (MEV 6–8, MRV 24–30) disagrees with "MEV 0, MRV 12/18" in the code. RP's own pages differ, so this is Ivan's decision. Stale comment at `learn.js:15` ("chest 24 ± 4"; now 20 ± 2). 🧠 + Ivan
12. Gym programs picked by hand in the library at home or in the yard leave 7–12 blocked movements after `fixPlan`. They are not what onboarding offers there. 🏋 / T47

### Links not connected yet (behind `obNew`, not live) — inside T38
- `ui/screen-onboard-new.js:98`: "Start" creates no plan; T38 (`obProgram` → `programMeso` + `fixPlan`, days onto weekdays) has not landed.
- `week-build.js:42` arranges five strength days as upper/lower/upper/lower/upper, while the plan for five days is upper/lower/push/pull/lower (`rebuild.js:61`). R2 and R4 are then costed on the wrong days.

## C. Fix plan for what is open

| Item | Owner | Red test first | Depends on |
|---|---|---|---|
| Delete branch `a1-audit-fixes` | Ivan or a Claude Code session | — | not possible from this environment |
| A5's `test/landmark-week.test.js` on its own | A5 / 🧩 | already exists in `6f5316c` | — |
| P2-1, 2, 3, 6, 7, 8 | 🏋 | one regression each, on the real library or export | — |
| P2-4, 9, 10 | 🧠 | learn properties over every muscle × V (the claim in the file) | — |
| P2-5 | 🏋 | `stimOfSet({sec:60,done:true,fail:true})` is not NaN | — |
| P2-11 | 🧠 + Ivan | — | which RP page is the source |
| P2-12, T38 links | 🏋 + 🎨C | `obnStart` creates the plan the card shows | T38, T47 |

## D. Regression risks of the fixes

- P0-1 changes one sheet's numbers and adds one line (`.smind`) under each row. The hand-worked numbers in `session-muscles.test.js` are redone by the direct rule. No stored data changes.
- P0-2 changes the logger's suggested target only in block weeks whose RIR repeats. Nothing is stored.
- P1-1 changes the shade of some muscles in the Progress body picture. If 🎨 has screenshot baselines of that card, they move; the bars beside it do not.
- P1-2, P1-3 and P1-4 change draft output, and 🤖's AI drafts go through the same judge: non-priority muscles are held at MV, there are two new flags (keys `draft.flagMaint` and `draft.flagPrio2`, English first), and block length follows the level.
- P1-5 and P1-6 change week 1 of a new block only where the lifter accepted a learned start. Running blocks and programs imported with written weeks are untouched.
- P1-7 changes what a time-limited library week keeps. Ivan's T38 order (isolation first, floor 2, nothing added past what was written) is held by the existing property tests, all green.
- Nothing touches `sync.js`, `store.js`, `i18n.js`, the kit or the worker.

## E. Checked in the second pass

- Swap (O13) over the whole catalogue; `fixPlan` × 5 presets for the program each place gets.
- Week builder: 4 428 configurations, deterministic, caps held.
- Learning model properties (this found P2-10).
- Deload signal on the real Garmin + Hevy history: `test/deload-signal.test.js` (30 tests) is green, and its real-data checks stand.
- Rebuild to 2–6 days for every library program: volume is kept at 4–6 days, and trimmed at 2–3 days with the cut named.
- Program import (T50–T52) belongs to ⌚. Here I checked only that RPE → RIR on the real export is 10 − RPE with halves rounded up, and that imported written weeks survive `startPlan` (`249a103`).
- `coach.js` counts direct and indirect sets apart, the same way as `volumeOf`, so it is not a second rule.

## F. Fixes (one defect per commit, all in main)

| Defect | Commit (main) | Red test first (real data) |
|---|---|---|
| P0-1 | `d1f295a` | `test/session-muscles-direct.test.js`: owner's export, 22 Dec 2025, triceps 17 under 18; every real week against a separate direct count |
| P0-2 | `e369ec7` | `test/load-repeat-rir.test.js`: owner's Smith squat 100 × 10 → week 2 at 100 × 11; 6 of his movements × 5/6/8-week blocks never repeat a set |
| P1-1 | `2615056` | `test/body-band-direct.test.js`: on every real week, the picture's zone equals the bars' zone on direct sets |
| P1-4 | `ff8906a` | `draft.test.js` (weeks by level 6/5/4); `block-length.test.js` (level as the draft screen stores it) |
| P1-6 | `7f79883` | `test/learn-start-applied.test.js`: back started at 12 and broke → proposal 10 |
| P1-5 | `70c5e1e` | same file: the accepted 10 is applied through `startPlan` |
| P1-5 follow-up (T50) | `249a103` | same file: a written 3,3,4,4 ramp stays as written with an accepted back start |
| P1-2 | `98c63bf` | `draft.test.js`: chest focus 4 × 90 as written, the rest ≥ MV |
| P1-3 | `e3f0e47` | `draft.test.js`: biceps + quads names quads |
| P1-7 | `497e137` | `session-time.test.js`: chest on both upper days at Ivan's 145-session scale; minutes-back property |
| P1-8 | `1589cff` | `onboard-flow.test.js`: 3/6/9/14/20 (T59); the 20 people as in onboarding.md |

Ivan's permission for the logic changes came via the coordinator, 11 Dec 23:34 ("continue and FIX").

## G. Cross-area — for A5 (integration), not fixed here

1. "This week" has two meanings. The session sheet uses the plan week (`s.week`), while Progress and the body picture use the calendar week from Monday, so the same muscle can show two numbers on one evening.
2. `worker/mcp.js:341` computes e1RM by Epley on reps only, while the app's `e1rm` adds the logged reserve (`meso.js:243`). The same set gives one e1RM in the app and another through the Claude connector.
3. Hevy import rounds RPE 9.5/8.5/7.5 to RIR 1/2/3, the side further from failure. The learning engine's RIR gate and the deload signal read those numbers (⌚ ↔ 🧠/🏋).
4. Learned decisions (`learn.dec.start:*`, `weeks:*`, `deload:*`) now change what a new block starts with on every path. They ride `SYNC_DECISIONS`; one sync test is worth adding: an older device's start decision does not overwrite a newer one.
5. Diet → training: `trainingLimits()` (💊) stops set additions on a hard cut, but the deload card and the logger do not say that the diet is why sets did not go up.
6. Infrastructure: three environment restarts in one night killed `ship.sh` runs mid-push, once while holding the old lock. On 13 Dec a background command was stopped at its 2-hour limit while the queue took longer. A ticket stays queued without its process, so it still landed.
7. Two areas fixed the same defect in parallel (A1 and A5, P0-1/P1-1). An item in an audit doc needs one owner before anyone starts on it.
