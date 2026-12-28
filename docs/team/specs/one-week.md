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
   - The week's Load in all sports: over 1.3 times the mean of four weeks, easy workouts are offered to be left out (S540).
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

## Tests

`test/one-week.test.js`: sixty random combined people from one seed; expected values worked out in the test from the plans'
own rows; every rule proved by putting the defect back (`broken(...)`).
