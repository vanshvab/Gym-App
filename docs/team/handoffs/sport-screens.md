# Sport screens — handoff

## State (15 Dec): Trend is T1

Ivan picked T1 on 15 Dec («Т1. Але це всі тренди? Ми мали більше данних. Більше візуалу. Хіба ні?») after two rounds
of pictures (S1 range slider / S2 swipe cards, then T1 list / T2 menus / T3 one card). Branch `sport/trend-t1`.
- Trend card: the period on top; the average of the period's finished weeks (months) a week (month), «vs N a week in
  the K weeks before» only when the log reaches that far (else the last full week or month as it was), the week or
  month still going only against the same days of the one before it; no arrow, no ok/warn colour. Chart unchanged
  (records, empty tick, no-RIR stub, average, scrub `role="slider"`), the open column a dashed "so far" outline.
  The five metrics as a list under the chart (`role="radio"`, kept as `prog.metric`): with no finger, the period's
  average and the one before; reading a column, that column's numbers and the period average (the old four facts).
  The record count sits by the dates. Sets by muscle is its own block (#progtrmus) and follows the lit column.
- Workouts are an average with one decimal (0.7 a week): every row of the list then means the same thing.
- Stim reps average only the weeks with RIR; none in the period: "—" and no comparison.
- The comparison is this card's helper (`trdData`/`trdMean`), to be swapped for `domain/compare.js` (`cmpPeriod`)
  once that is on main.
- Regression tests in `trend.test.js`: «the trend says ▲ when the week before was empty», «an unfinished week is
  not judged against a whole one», «choosing a year does not compare a month with a month»; each fails on #72.

## State (14 Dec)

Analytics › Gym › Trend (option A) and Progress by exercise (option P2) are built as Ivan approved them on 14 Dec:
«Тренди A, Прогрес P2? Ок, але не кругами. Заради бога.» Branch `sport/trend-a-progress-p2` (ae159a02), merged with
main on 14 Dec (palettes #53, radar #59, food #56/#62, water #57, plans #61) and shipped as one PR after Ivan asked
«Ми робили новий дизайн, я просив слайдером. Памʼятаєш? Де зміни?».

- «не кругами», checked shape by shape before shipping: the record dots and the sparkline's end points are small
  squares; the columns and the no-RIR stub have a corner under a quarter of their width; the empty-week tick and the
  sparkline's steps have square ends; the muscle bars and the share bar are 2 px corners, not capsules; the change
  badge is a 6 px corner, not a pill; Current / All is the kit's segmented control, not pill chips. `trend.test.js`
  counts round shapes in both cards (SVG circles/ellipses, rects and boxes with a radius of half their short side or
  more, pseudo-elements, and the round bullet that was in the headline's «● N records», now «▪») and fails on one.
  The (i) glyph is the app's info icon and stays.
- Speed: CI's perf-budget found Analytics (old design, en) at 3.0 copies of the state against a budget of 3. The
  record pass (`trdRecords`) now walks the rep counts once per session instead of every key per key, copies
  nothing on a day with one session, and reads only the movements trained in the period shown; `trend.test.js`
  holds it equal to liftNewBests over the year and for three periods.

- Trend (`progTrendHTML` in `ui/screen-progress.js`, interface zone, edited with the coordinator's leave):
  a metric switch (Sets, Stim reps, Volume, Workouts, Time) and a period switch (4 wk, 12 wk, 6 mo, 1 yr), both the
  kit's segmented control, not pills; a headline with a fixed height (when, the big number, the change against the
  column before, ▲ ok / ▼ warn, records, four facts); a monochrome column chart with round gridlines, a dashed
  average of the finished columns, record dots, a tick for an empty week and an outlined stub for a week with sets and
  no RIR; sets by muscle for the column read. The chart is one control (`role="slider"`): the finger reads the column
  under it and snaps to it, a tap or a click reads it, the arrows step, Enter / Escape put the headline back. Bars rise
  on appear, nothing moves under reduce-motion.
- Progress by exercise (`progExHTML`): the question «Am I getting stronger?» with its answer, the rule in one sentence,
  the share bar and the four counts; rows grouped Rising / Holding / Falling / Nearly there, each with its best, the
  date the verdict is as of, the change, a sparkline with the two three-session steps and its first and last values.
- Renames in `test/ui-inventory.renames.json` (дозвіл Івана, 14 Dec): By week → 12 wk, By month → 1 yr,
  Current / All buttons → the same two as segments.
- View choices: `prog.period`, `prog.metric`, `prog.trMus` (`viewOf`/`viewSet`, rows in `test/state-persists.test.js`).
  `prog.range` is still read once, so an old By month pick opens on 1 yr.
- Tests: `test/trend.test.js` (numbers against the CSV, the finger, records = liftNewBests, the three display bugs),
  `no-jump` and `state-persists` updated.

## Decisions

- The period has four segments: five ("All" too) do not fit an iPhone SE in Ukrainian. "All" was only in the picture.
- The metric switch keeps five segments and scrolls sideways on narrow phones (the kit's segmented control does that);
  "Workouts" is half visible at first. Open with Ivan.
- Record dots come from a one-pass `trdRecords()`: `liftNewBests` per session took a third of a second on a slowed
  phone. The test holds the two equal over Ivan's whole year.

## Open items (need Ivan)

- The Current filter (28 days) hides the one lift the rule reads today. Not changed: the rule is Ivan's call.
- LIFT_* and EXP_RECENT untouched.
- The «0 min this week» card is kept as it is until Ivan answers.
- The rule for a lift done twice on the same day is in `trdRecords` and matches `liftNewBests`, but Ivan's export has
  no such day, so no real-data test reaches it.
