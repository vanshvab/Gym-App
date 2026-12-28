# One week of one person

Ivan, 28 Dec: «Чи не виникає конфліктів за планами по залу, з планами вело, з планами по бігу, якщо людина всім займається
одночасно? Чи, ідуть адекватні поради, рекомендації? З даних про сон, з даних про харчування, з даних про, дієту. … Чи все
воно комунікує між собою?»

State: built on `pr/one-week-1228`, local only. Nothing is shipped before Ivan has seen it.

## The one reading

`public/js/domain/one-week.js` is the read-only reading of a week that every module asks. It writes nothing.

- `wkoWeek(ws)`: every workout of the week once — done, planned (calendar and the plan's own rows past the calendar), the gym
  day on its likely date — with minutes, Load, kind (`easy`, `hard`, `long`, `race`, `gym`), muscles; `missed` rows apart.
- `wkoReady(date)`, `wkoDay()`: the one verdict of the morning (`go`, `careful`, `easy`, `ill`), counted exactly as strength
  counts it (`budgetInputs`, S148), with the real number of today's sets.
- `wkoNow()`: what is true today — marked places, illness, pregnancy, age class, readiness, the diet phase.
- `wkoBusy`, `wkoCalm`, `wkoFor`: what a new or recounted plan gets to know about the other sports.

## Rules, in order

1. **Health and a marked place.** Unchanged, and now one stop for every module: an illness left open stops plans until the
   person says they are better (the plan page asks after a week); the day's verdict is rest while it lasts.
2. **A start.** Nothing long or hard of any sport on the day of a start or the day before. A new plan is laid that way; a plan
   already in force asks.
3. **The person's own choice.** A chosen weekday, a workout moved by hand, "as planned": kept. A clash is said once with the
   way out; it is never forbidden. A long run after a long ride stays possible as a choice, never as the default.
4. **The rest.**
   - Two plans see each other: the later plan keeps its long and hard days off the other's (cost, like leg days); lighter
     weeks fall on the same calendar weeks, never more than three full weeks in a row.
   - The week's Load in all sports: over 1.3 times the mean of four weeks, easy workouts are offered to be left out (S600).
   - A hard cut (`dietTraining`'s own line): a new plan suggests the size below; a plan in force offers it.
   - A gym program started or changed after the plan: a recount is offered when it takes long or hard ones off leg days.
   - After seven days or more without a workout: only a recount, never catching up (preparation-levels.md 5).
   - Readiness: resting pulse and yesterday's hard day in another sport are signs for a hard run or ride; the long one is
     offered shorter (0.6) only when the verdict is `easy`. No verdict for today from yesterday's reading.
   - Food: a coming day takes its kind from the plan, then from the usual of that weekday; a planned day that was missed
     keeps its kind; sleep moves no calories.

## Never silent

A plan in force and anything a person chose change only on a tap: what is, what would be, the tap, Undo in the toast
(`wkoApply`, `wkoOut`, `wkoLeave`, `wkoUndo`; `stpAsk` returns the question). New plans may be laid out well from the start.

## Second round (coordinator's calls for Ivan, 28 Dec)

- **Hard gives way.** A hard workout is never planned on the day of another sport's long or hard one, nor on the day
  before or after it: with no other day free it is planned as an easy one (price 120 on the day, 105 beside, against 100
  for a hard one left out, `stpPick`). A hard one already standing on the other plan's long day is asked about whoever
  came first.
- **One count of fast workouts.** `WEEK_HARD_CAP` (1 / 2 / 3 by level) is one count for all sports: what another plan
  holds in a week is taken off what a new plan may add (`fastLeft` in `stpBuild`).
- **Where the longest stands is said before the plan is made** (`wkoLongAt`, `wkaLong`): the day, the day it would have
  had and what holds it; one tap adds a free weekend day not chosen before; "both on one day" is a choice kept in the
  plan (`longOn`) and never the default.
- **A start added in one sport asks the other plans on the same page** (`wkaOthers`).
- **The smaller plan is offered only on a truly hard cut** (pace over 0.75 % a week or measured deficit over the diet
  rule's own line, asked of `dietTraining` without "the goal is at the floor") **or on measured low eating** (the mean
  of what was eaten under today's floor, both figures said, "on average"). Agreed by message with the nutrition agent of
  `pr/cut-limits-1228`; `floorNow` and `phaseNow` of that branch are used when they exist.
- **A cut and a plan that pull apart** (`wkoPull`): a cut during the demanding size, or in the last 8 weeks before a
  start over the distance closed to the young, is said once per phase and plan, with the way to the diet phase.
- **The gym looks ahead** (`wkoAhead`, `weekRecDay`): a start of today or the next 2 days, or a long or hard run or ride
  of today or tomorrow, sends a leg day behind one without legs and says why (`ready.ahead*`); with no other day open
  the line says the legs will be felt there.
- **No "add sets" against the diet rule**: the weekly report proposes none and the coach's under-MEV advice says the
  sets are held (`dietSetsRule().hold`).
- **Back from an illness**: the first workout of a sport after an illness that ended within 7 days is offered easier
  (sign `back`); the longest on or after a leg day carries the leg mark; while an illness lasts food feeds no coming day
  as a workout day (`src:'ill'`).
- **A swap by hand** says when it lands beside the other sport's key day too (`meets.near`).

Not built, described for Ivan: two lists in My day (days fed as training / gym days of the calendar), the first screen's
tile, F3 (quiet lines), F5 (the Strategy headline), F6, a light week offered before a start.

## Third round (coordinator's calls for Ivan, 28 Dec)

- **Recount keeps the plan's rules**: the next week grows from the week really held (not from a larger four-week
  mean), and the full weeks already done count towards the next lighter week.
- **No plan loses its fast work silently** (`wkoTurns`). A plan with no fast workout for 3 full weeks running, beside a
  plan that has one in those weeks, asks once (key `turns:<id>:<id>`), after health, a start, the week's size and the
  cut. The offer is counted before it is shown: both plans again with `turns: true`, the second against the first one's
  new days; it is made only when the plan without fast work gains at least one. `wkoApply` rebuilds both, `wkoUndo`
  restores both, "Keep as planned" is a decision for the pair. In turns a plan has fast work only in its own calendar
  weeks (`wkoTurn`); the day of the other plan's long or hard one and the days beside it stay closed as before.
  No source gives the turn: our own convention (S600).
- **A start today or tomorrow closes the legs in the gym** (`wkoRaceNear`, `wkoRaceLegs`): the card offers a day
  without legs, or rest when none is left; the calendar's forecast lays no leg day on those dates.

## Tests

`test/one-week.test.js`: sixty random combined people from one seed; expected values worked out in the test from the plans'
own rows; every rule proved by putting the defect back (`broken(...)`).
