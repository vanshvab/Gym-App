# Brains — self-learning, MEV/MRV, recovery

Zone files (docs/team/owners.md): `domain/learn*.js`, `domain/muscle-rest.js` (added 21 Dec 2026),
`domain/recovery.js`, `domain/soreness.js`, `domain/load.js`, `domain/day-ready.js`, `domain/explain.js`,
`ui/screen-learn.js`, `ui/sore-checkin.js`, `ui/ready-hint.js`.


## 29 Dec: shared load rules for every sport (branch `claude/project-thread-0unzxp`, not merged)

- Ivan, 29 Dec: how sports affect each other must be one ecosystem, nothing in conflict, injuries kept as unlikely as
  possible, no promise. Draft of the shared rules, the map of what exists, 12 live conflicts, 16 people to test against:
  `docs/team/specs/load-rules.md`. A proposal: nothing in it is decided until Ivan's yes; the `WKO_ON` switches stay off.
- Fixed here (a plain fault, with a test): a swim plan kept away from gym leg days; now from heavy upper-body days
  (`stpHeavy`, `stpGym(sport)`, `staGym(d, sport)`), `test/swim-gym-days.test.js`. `test/start-adapt.test.js` quotes the
  changed lines, so its three defect strings were updated.
- Open: `wko.gym` wording for a swim (off); every rule marked NEW in the spec; the sources listed there as not verified.

## 28 Dec: one week of one person (branch `pr/one-week-1228`, LOCAL ONLY — not pushed, Ivan sees it first)
- Ivan: «Чи не виникає конфліктів за планами по залу, з планами вело, з планами по бігу, якщо людина всім займається одночасно? … Чи все воно комунікує між собою?»
- Spec: `docs/team/specs/one-week.md`. The one reading: `domain/one-week.js` (`wkoWeek`, `wkoReady`, `wkoDay`, `wkoNow`, `wkoBusy`, `wkoCalm`,
  `wkoClash`, `wkoTotal`, `wkoCut`, `wkoGym`, `wkoAsk`, `wkoApply`, `wkoOut`, `wkoLeave`, `wkoUndo`). Card: `ui/week-ask.js`. Words: `data/strings/wko.js`. Source: S600.
- Other zones' files changed for it: `start-plan.js` (`stpLongDay`, `stpPick` `at`, `stpBuild` `busy`/`calm`/`fullRun`/`sunFast`, `stpIll`, `stpAway`, `stpSwaps` `meets`),
  `start-adapt.js` (signs `pulse`, `legs`; the long one shorter), `prep.js` (`prepStop` takes hand-moved workouts, `prepBack`), `fuel.js` (`fuelWeekWhy`, `fuelDayWhy`),
  `nutrition.js` (week gate, cache key, `trainDaysPerWeek`, deload on a long day), `activities.js` (`recoveryRead`), `screen-start.js`, `sport-day-card.js`, `day-card.js`,
  `screen-activities.js`, `rcv.js`.
- Decisions that wait for Ivan: the card wording (three sentences of the recovery card reworded, two added); an open illness stops plans past day 7 (the old
  rule made the hard day easy from day 8; `test/start-adapt.test.js` now states the new rule); a hard cut suggests the size below (with the present floor every
  person who trains for a plan and cuts is "at the floor"); the 1.3 line of the week; the long ride on a weekday when Sunday is taken.
- Open: quiet lines for low energy and for carbohydrate around long sessions (check 2, F3) are not built; training in the expenditure estimate (check 8, B) and the
  cut that runs faster than chosen (check 7, 6) are proposals only; strength before a start (check 7, 2) is not built; the Strategy badge and headline (check 2, F4, F5)
  and the week's count of workouts (check 8, E) are untouched; a swim's minutes differ between its plan row and its calendar entry; layout-lint, a11y-lint,
  nav-back and the full suite were not run.

### Second round, same day (still LOCAL ONLY; branch `pr/one-week-1228`)

- Done, each with a test and its defect put back in `test/one-week.test.js` (78 checks) or `test/start-adapt.test.js`:
  hard gives way to the other sport's long or hard day; one weekly count of fast workouts for all sports; the line about
  where the longest stands before a plan is made; a new start asks the other plans on the same page; the smaller plan
  only on a truly hard cut or measured low eating; a cut that meets a demanding plan or the last 8 weeks before a long
  start; the gym's day choice looks ahead; no "add sets" against the diet rule; the first workout after an illness
  easier; food reads the open illness; a hand swap warns beside a key day. Full list: `docs/team/specs/one-week.md`.
- Check 1 on the same 5,000 seeds, first report -> now: both long ones on one day 1,408 -> 0 people; hard on the other's
  long day 55 -> 23; hard on hard the same day 866 -> 0; hard back to back 1,999 -> 0; fast over the level's count 417 -> 0.
- A start of another sport is asked about to the end of the plan. First 2,000 seeds (1,730 people, 1,783 starts): a key
  workout of the other plan on the start's day 263 by default -> 0 when the person taps yes; on the eve 153 -> 0.
  OPEN, to look at before shipping: after those recounts the check's single-plan rules break in 46 plans of 3,460 (a
  week over the growth limit against the last full one) and 32 (four full weeks running). The recount is `stpAgain`,
  the same one the Recount button uses; whether the measure or the recount is at fault is not worked out.
- Decisions taken by the coordinator, not yet seen by Ivan: all of the above. Nothing is pushed.
- Open: `ui-inventory` not run to its end (the heavy slot was held by other sessions) and its baseline not grown for the
  new buttons; layout-lint, a11y-lint, nav-back, typing-survives, state-persists and the full suite not run.
  `wkaOthers`, `wkaLong` and the `ready.ahead*` lines have no browser test. Two lists in My day are not built.
- When `pr/cut-limits-1228` lands: `wkoEatsLow` and `wkoHardCut` already call `floorNow` / `phaseNow` when they exist;
  re-run `test/one-week.test.js` on the merged tree.

### Third round, same day (still LOCAL ONLY; branch `pr/one-week-1228`, head: see `git log`)

- Recount (`stpAgain`, the Recount button): the next week grows from the week really held, and the count of full weeks
  in a row is carried over, so the lighter week keeps its place (`d85d049d7`). Both were faults of the recount, and the
  button on main has them. What is left of "over the growth limit" after a recount is the measure: the recount grows
  from the real mean of the last four weeks, the check compares with the plan's own week before.
- Two plans and the fast workout. Nothing changes by itself. A plan with no fast workout for 3 full weeks running
  (`WKO.DRY`) beside a plan that has one asks once, on either plan's page and last of the week's questions: what both
  hold now and would hold, "Take turns" / "Keep as planned" (`wkoTurns`). Yes counts both plans again with
  `turns: true`: fast work only in the plan's own calendar weeks (`wkoTurn`: the nearer start on the even weeks counted
  from 5 Jan 2026; after the first start every week is the other's own), the days chosen as strictly as before, the size
  of no week changed; Undo puts both back. A first build that let the later plan take its turn without asking was
  thrown out after check 1 showed 12,720 weeks with a clash instead of 5,116. Our own convention, said so in S600.
- A start today or tomorrow: the gym offers no leg day (`wkoRaceNear`, `weekRecDay`, `weekRaceRest`); with only leg
  days left the card is a day of rest and says why (`ready.restRace`, a line in `ui/day-card.js`); the calendar lays no
  leg day on those two dates (`wkoRaceLegs`, `calGymForecast`). Two days before a start legs are still offered, with
  the line.
- Food while an illness lasts is a commit of its own (`472164af4`), so it can be left out.
- A plan counted from a Monday is told about the Sunday before it (`wkoFor`, `stpAgain`).
- Tests: `test/one-week.test.js` 101 checks; `test/week-ask-screen.test.js` (browser) 6 checks, proved by four defects
  put back in a copy of the tree. Per-screen a11y (`a11y1b.js`) green for the changed screens.
- OPEN: `ui-inventory` is red on 2 keys: the calendar's forecast day "Wednesday …: Upper Heavy, Likely" in the month
  view of the lint's fixture (it has a start five days ahead; the gym days moved off it). The button is there under
  another day's name; the rename needs Ivan's yes in `test/ui-inventory.renames.json`, and the baseline has to be grown
  for the new buttons. Full layout-lint, a11y-lint, nav-back, typing-survives, state-persists and the whole suite are
  left to `ci` (coordinator's rule of 28 Dec for heavy tests).
- OPEN, other zones' files touched (the rule lives where the plan, the day and the calendar are counted):
  `domain/start-plan.js`, `domain/week-flow.js`, `domain/calendar.js`, `ui/day-card.js`, `ui/screen-start.js`,
  `ui/screen-strategy.js`. Each commit says why.
- OPEN: the coach card `slowmev` still advises more sets on a hard cut; the line of the rest card runs over the picture
  of the armchair on iPhone 13 (seen on the owner's sheet); `stpMake` keeps `fast` of the form.

## 24 Dec 2026: today's budget inside a running workout (Ivan: «показувати за будь-якого старту»)

- `readyRowHTML` (ui/ready-hint.js) draws the day card's row in the logger, above the warm-up: once a day, silent once
  answered anywhere, after a plan workout already saved today, on a peak day and while the short-night offer stands.
- `budgetLeft` / `budgetApply` / `budgetUndo` (domain/day-ready.js): taken mid-workout only working sets not done yet
  come off; `d.budget.off` / `.eased` keep what was taken, so Undo gives it back exactly. Test: `test/ready-line.test.js`.
- The rule itself (S148) is unchanged. OPEN, Ivan's word needed: at 2+ signals also 1 more rep in reserve on the main
  lifts (today only the sets drop, so in an RIR 0 week the worse night still goes to failure). No source supports the difference.

## State (21 Dec 2026)

Audit of the zone on main 0b780fe08 (Ivan: «Нічого не поламалося? … чи оцей мозок, алгоритми нашої
апки… адекватно працюють відповідно до науки і досліджень?»). Zone tests all green; one red file
outside the zone, `test/recovery-rows.test.js` (Health list slider "N px off the stress card", a
different iPhone each run — scroll timing, not Brains). Mutation checks on learn.js / learn-obs.js /
soreness.js: 8 of 9 killed; the survivor (`RCV_MIN.heavy` 1.2 → 1.0) is now killed by
`test/recovery-usual-load.test.js`.

Learning cannot run away: bounds are held where the numbers are READ (`lmLearned`, `learnedStart`,
`learnedWeeks`), one step per accepted proposal, a new answer needs new evidence, no RIR → no evidence.
A new user and the owner's real Hevy history give 0 proposals and 48 h rest for every muscle.

## Landed in this ticket

- a1 Patterns: "usual" Load only with all 28 days of history behind the week and a usual above zero
  (`RCV_USUAL_DAYS`, S161). Before: a lifter who began 12 days earlier read "Load 303 a week against
  your usual 60"; one back after four weeks off read "the load is your usual" against 0.
- a2 Learn: the block length "in force" is the planned length of the latest block of the goal group
  (`lrnWeeksNow`; an ended block keeps its plan in `m.ended.planned`), not a fixed 5.
- c6 `muscleRestInfo` kept per state (`stMemo`). A year of sessions, Node: a second home draw's
  22 muscles 110 ms → 0.2 ms; `muscleTiredness` ×5 37–91 ms → 1 ms.
- c7 sources.md S140, S161–S166: `LRN`, `RCV_PAIRS`/`RCV_LOOK`/`RCV_USUAL_DAYS`, `REC_HOURS`/`REC_LOOK_H`
  (tag only in week-flow.js, another zone, at the coordinator's request), `SORE_MIN_H`/`SORE_LOOK_H`,
  `SORE_LEVELS`, `ASST_FLOOR` (new `test/assist-floor.test.js`), `EXPLAIN_FREE`. Baseline 207 → 197.
- a4 day-ready.js comment: learning has no off switch.

## Open — each needs Ivan's OK (logic changes), proposals from the audit

- b1 One "all good" soreness tap cuts a muscle's wait to 24 h (soreness.js `soreTired`), even when the
  lifter's own performance set 72 h; contradicts muscle-rest.js ("never shorter than 48 h") and DOMS is
  a weak signal (Nosaka 2002). Proposal: "fresh" never below the learned window / 48 h.
- b3 Patterns compares groups of 5+ days with fixed gaps, no sample-size test: many short-night
  findings on a long history have Welch |t| < 2. Proposal: a t ≥ 2 (or n-scaled) gate.
- b4 `lrnBadNight` (learn-obs.js) is a second bad-night rule (raw HRV, 10 readings, no 180-min floor)
  next to `hrvState`/`sleepState`; differs on a few nights.
- c4 `dayReady`/`readyAdjust`/`readyLines` have no caller (dead). As written they would fire on about
  a quarter of days. The live hint is `nightOf` (domain/night.js, personal proof gate). Remove or
  point at `nightOf`.
- c8 Default rest by effort: to failure 72 h, short of failure 48 h (Morán-Navarro 2017).
- c10 (languages zone) explain.js `EXPLAIN_RULES` still Ukrainian literals through DICT.
- `domain/night.js` has no owner in owners.md (left unowned on the coordinator's word).

## Hashes

- this ticket: see the PR "Brains: …" merged after 3727e48dc.

## Later on 21 Dec: the brain ideas A, Б, В

Ivan, 21 Dec, on the three brain ideas (spec `docs/redesign/brain-ideas-2026-12-21.md`): «Окей, тоді так і
робимо» — A variant 2, Б variant 1, В variant 2 with the short-night offer.

- **Б, legs after cardio** — shipped in PR #293. `legsCardio` / `legsWhy` / `legsLighter` / `legsDecide` in
  `domain/day-ready.js`; the day card line `#legswhy` with its (i) and the Start question `legsAsk`
  (as planned / lighter legs / another day) in `ui/ready-hint.js`. Lighter = same weight, 1 rep fewer, +1 RIR
  on the leg compounds only, sets as planned; null on a deload week.
- **В, today's budget** — shipped in PR #293. `dayBudget` (S148): one point each for HRV low, sleep low, resting
  HR high (S02 reading) and Form tired (S07); fewer than 2 inputs with a base is silence. 1 point = the lighter
  reps, 2 = −1 set on each compound, 3+ = −1 set on every movement; never under 1 set a movement or the week's
  MEV of a muscle; silent on a deload week and while `deloadSignal` speaks. `#budrow` in the day card opens
  `budgetSheet`. A taken set is for today only (`d.plan[src].rec=true`, never written back). The short-night
  offer is folded in: at 2+ points with short sleep, `nightOffer` decides `d.night`.
  Decisions: `ST.learn.dec['legs:<date>']`, `['budget:<date>']`, each with `at` (synced through
  `SYNC_DECISIONS` `learn.dec.*`).
- **A, strength on a cut** — domain only, this PR: `cutStrength()` in `domain/learn-cut.js` (S146). Not shown
  anywhere yet.

### Decisions

- The Form input is read only when the night's three can reach 2 inputs with it: it walks the whole Load history
  (about 60 ms on a laptop, ×4 on a phone, after every save) and put the Sport tab at 4.1 copies of the state
  against perf-budget's 3. A morning with readings still pays it; a real fix is a Load memo that survives saves
  which do not touch sessions or activities (train-load.js, endurance zone).
- The legs sheet shows "6 × 11 · 115 kg → 6 × 10 · 115 kg" as drawn in the approved mockup; a long name lets the
  second half go under the first.
- c4 above: the budget's 1-point step (the lighter reps) is the step `readyAdjust` described, now reached through
  `dayBudget`; `dayReady` / `readyAdjust` / `readyLines` themselves still have no caller.
- The cycle input of В is not built (spec: only with a personal pattern and consent; `cycPattern` is not read by
  training today).
- `LEGS_STEP` (1 rep, 1 RIR) is night.js's S17 step; ones get no register row.

### Open

- **A on Food** — wired into Suggested changes (kind 'strength'): `cutSlowOffer` / `cutSlowApply` /
  `cutSlowNotNow` in `domain/learn-cut.js`, the card `cutSlowCard` + (i) `cutSlowInfo` in `ui/screen-learn.js`
  (suggOne hands the kind over; 3 hook lines in nutrition.js's suggList/suggApply/suggNotNow). Apply = `rampStart`
  + `startPhase` (same cut, slower preset) + `phaseNote('cutSlowApply…')`; `food.suggNoStr` = 'day' (Not now, a
  week) or 'day|preset' (applied, quiet PACE_DAYS = 21). The diet-break rung stays nutrition's break card.
  Visual not yet approved by Ivan: screenshots in the PR report. Still open: planReview's strain reading
  cutStrength, and the one pointer line on Sport.
- The night fold of В is tested with `nightOffer` stubbed, not with a real 8-session proof.
- Б's variants 3–4 (the 8-week conclusion card) are not built.

### Commits

- PR #293 — Б and В (Sport day card, Start question, budget sheet), merged as c26bcf811.
- A's domain (`learn-cut.js`, S146), merged as 6c27a1894 (#294).
- A on Food's Suggested changes — this PR (`test/cut-strength-sugg.test.js`).

### 23 Dec — learning reads the log once
- `learnAll` works inside `lrnPass`: a block's sessions, a session's sets per muscle and its scores are read once and
  shared, and dropped when it returns. 529 workouts: 40 ms → 11 ms after each save on a computer; answers identical.
  Test `test/learn-one-reading.test.js` (counts readings, not time).

## 28 Dec, evening: what ships and what waits (branch `pr/one-week-1228`, merged with `pr/all-approved-1228`)

- Ivan saw `week-1.jpg` (plans keeping apart when they are made) and typed «Підходить, окей, далі.» Only that is on.
- `WKO_ON` in `domain/one-week.js` holds everything he has not seen, every switch `false`: `ask` (the week's questions,
  turns, the line about the longest day), `why`, `ahead`, `verdict`, `food`, `need`, `ill`, `diet`, `stop`, `cal`.
  Tests switch all on; the block "as shipped" in `test/one-week.test.js` holds the off state. A switch goes on only
  with his yes to its picture (`combo/build/out/owner-*.jpg` in the session scratchpad; not kept in the repo).
- `cal` on renames likely gym days in the month view: `test/ui-inventory` then needs a rename with his permission.
- `stop` on contradicts `test/prep-sync.test.js` (a workout changed by hand stays when a plan is stopped): his call.
- Source row is S600 now (S540 went to `SWIM_POOLS`).
- With #731 (`start-adapt.js`): `staGym`/`staAt`/`staFits` decide one day (a missed or tired workout moved inside the
  week, read off the real calendar date); `wko*` decides a plan's coming 14 days by a recount. `stpAsk` asks the day
  first, the week after, one card at a time. `staFits` is the stricter of the two (no heavy one beside any hard day),
  so a day's move makes no week clash. Not measured on people together: read from the code only.
- Not done: the long-day card as a week strip (`out/long-day.jpg`), the armchair overlap in `owner-rest.jpg`.

- 29 Dec, later: `WKO_ON.ahead` and `WKO_ON.why` are ON (Ivan's yes to the picture, on condition of a source check; the check is the "third pass" in `docs/team/specs/load-rules.md`). The other eight stay off. Lamp button + advice page: Ivan's yes 29 Dec, not built yet.
