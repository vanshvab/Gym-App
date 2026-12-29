# Triathlon, duathlon, aquathlon: one preparation (29 Dec 2026)

Built: `domain/multi-prep.js` (rules), `ui/screen-multi.js` (screens `multi`, `multiSet`), strings `msp`. Test `test/multi-prep.test.js`.
Sources S1100–S1103 in `docs/science/sources.md`. Waits for Ivan's yes on the screens.

## What it is

A race of several sports is several plans to a start (`domain/start-plan.js`), one per sport, made together. No new store:
each plan carries `p.multi = {id, kind:'tri'|'du'|'aqua', dist:'sprint'|'oly'|'half'|'full'}`, and the group is read off the plans.
Each sport keeps its own page, limits, recount and questions; the preparation's page only gathers them.

## The rules

1. **Distances** are World Triathlon's (S1100); the half and full are the long-course distances most races use. A duathlon's two runs
   are one run plan of both distances; an aquathlon is run 2.5, swim 1, run 2.5.
2. **Size of each sport** (S1101): running is never above the others and never at its hardest; at the half and full distance every
   size is set for the three together and running stays at the easiest. Checked against 184 Ironman finishers (13.9 ± 5 h a week,
   194 km bike, 45 km run). A ride under 50 km is counted by the ride plan's own first row; the screen shows the leg's own distance.
3. **Days** (S1103): two or three sessions of each sport a week, three at the long distances. The longest ride on Sunday, the longest run
   on Saturday (the other weekend day), each sport's days spread, two sports on one day where needed. A sport whose week does not fit
   takes one more day. At least 4 days chosen; with 6 or 7 one stays free for rest (Monday, else Friday). At most three swims: a swim
   that would need a fourth is a size smaller instead (no 0.6 km trips to the pool).
4. **Made in order**: bike, run, swim. The run sees the ride (`wkoBusy`, legs), so the long ride and the long run fall on different
   days; the swim is kept off the long ride's day where it can be, but it may share a day with a run. Every plan tapers to the same date.
   Every leg is checked before anything is written; the plans in force give way only once all legs are made, a failure leaves them as
   they were. Making it again stops the previous preparation whole.
5. **Brick** (S1102): one run straight off the longest ride a week in the weeks that build and peak (aquathlon: after the swim), 10–45 minutes by
   distance. An easy run already on that day becomes the brick, else the shortest easy run moves there; the kilometres the brick does not
   take go to the other easy runs or stay on the run's own day, so the week keeps its size. A recount keeps it (`mspAgain`, called from
   `stpAgain`), never writes into a day gone by and never adds a second one to a week.
6. **What stops it**: any leg that cannot be planned stops the whole, and the screen says what that sport needs first: «From zero to 1 km»
   for the swim, «From zero to 5 km» for the run, a few rides for the bike, or a shorter race that fits.
7. **Two layers**: the gym program and the diet goal go on beside it; the food of the race is the race food thread's.
8. **Max**: several plans at once is Max (`proHas('start')`).

## Known limits, for the next steps

- Each leg has its own calendar start entry on the same day (Form, Zones, the gym's legs and the race food read the day off them),
  each carrying `multi: {id, kind, dist}`; `multiOf(x)` reads it. Stopping the preparation takes all of them off the calendar.
  The race food thread treats them as one event. The load thread prefers one entry; the three are kept so each sport's own readers
  work unchanged.
- Fast sessions are counted per sport, not across the three (load rules C5): open with the load thread.
- A swim the day after heavy upper-body gym waits for the load thread's `stpGym(sport)` rule.
- The transition (T1, T2) is not timed or planned.
- Swimrun is not covered: the sports alternate many times and the swim is in shoes; a different frame.
