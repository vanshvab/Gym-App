# Sport screens — handoff

## State (30 Dec): gear made simpler

- Ivan, 30 Dec: «Простіше, стильовіше, легше для сприйняття але без втрати функцій», then «Так, роби так» to the pictures and
  «Публікую» to the finished screens. Only the look and the order: `domain/gear.js` is not touched, no figure is counted differently.
- The list is pictures (`grTile`): the odometer, the nearest reminder of the thing or its parts, what is due first. The chip is
  kept as `gear.group`. The taken off and the retired share `gearOut`.
- A thing: one large odometer, whose tap (`gearOdoSheet`) shows what it is made of (before the app, workouts with no distance);
  parts and care by how soon they are due; the parts it had before on `gearWas`. What a thing usually gives moved from
  every row into the part's sheet (`grUsualTip`) and the reminder's form.
- A part: two big buttons and the rest as tiles. With several waiting, «Next one» asks which (`gearNext`).
- A new thing and a new part in two steps: the kind (`grKindPick`), then the name; other fields open from their row (`grFold`).
  What was typed survives a change of kind, through the form's draft.

## State (28 Dec): the volume card over any period, without the Columns tab

- Branch `pr/volume-periods-1228`. His words: «треба більш детальніших налаштувань, кастомізації, як мінімум
  по виборці за тиждень, місяць, рік там і так далі».
- One period for zones and radar: week, month, 3 months, year, all, own dates, block. ‹ › step by it. Numbers:
  `domain/vol-period.js` (a long period is its average week; empty whole weeks count as zero and are said; the days a
  period has not had yet, and those before the first workout, are left out). Screen: `ui/volchart.js`.
- Kept with `viewOf`: `vol.per`, `vol.own`, `vol.vs`, `vol.met`, `vol.assist`, `vol.gym`, `vol.prog`. How far ‹ › went is not.
- The settings sheet: compare with, what to count, assisting muscles, gym, program. The last four are the radar's alone:
  the range of a muscle (MEV to MRV) is set in direct sets, so the zones never count anything else.
- The weekly report is not touched: its own week and its own Week / Block / Year.
- Columns are gone from Analytics: Ivan, 28 Dec, «Окей. Згоден.» to «Прибираємо вкладку «Стовпці»?». What only they had
  stands under the zone bars (`musRest`, `ui/charts.js`). A stored 'cols' opens the zones and is not written over.

Open: the weekly report keeps its own Columns tab: he was not shown that screen.

## State (22 Dec): every sport has its colour and its mannequin

- Colours (PR #360): `--mode-*` tokens, read only through `ui/sport-hue.js` (`sportFamily`, `sportAttr`, `sportIn`,
  `sportPic`). Classic keeps its look. `sportIn()` is one box: never wrap a whole tab in it, the wide-screen columns
  (`deskCols`) and the page transition need a tab's own blocks. That broke Statistics on 1440 px once.
- Pictures: 26 mannequins, `public/img/sport/<id>.webp` for dark and `light/<id>.webp`, transparent, for light. Ivan:
  «давай поки що запустимо то, що є», then «перше для світлого фона… а то, що зараз для чорного фону». Not taken: a
  lighter figure on dark, and tile grounds 2 (mid-grey) and 3 (tinted).
- The light tile is one rule for every picture set: `.pic-dk`, `.pic-lt`, `--pic-tile` in `index.html`. The figures'
  contrast against it is 3.4:1 or more (`test/sport-pictures.test.js`).
- A snowboard day keeps its emoji: there is no snowboarder.
- Sport's switch shows three sports whole and at most the edge of a fourth (Ivan: «щоб було 3 чи 4 видно, не більше»):
  `uiSeg({fit:true})`, `segFit()` in kit.js finds one padding for all, so the gaps stay even; long names stand on two
  lines. Statistics' switch is not changed: his words were about Sport, ask before moving it there.
- The triathlon card has the three sports' icons and the gym's twelve weeks (Time, Volume, Sets) are violet: Ivan's yes
  of 22 Dec to the picture, its own PR. The other gym charts of Statistics keep the area's blue; he has not been asked.
- One activity's figures are never cut (`test/activity-sheet-fits.test.js`).

Open:
- The rule "every sport has one colour" is not in `CLAUDE.md`; it waits for Ivan's own word.

## State (15 Dec): Trend is T1

Ivan picked T1 on 15 Dec («Т1. Але це всі тренди? Ми мали більше данних. Більше візуалу. Хіба ні?») after two rounds
of pictures (S1 range slider / S2 swipe cards, then T1 list / T2 menus / T3 one card). Branch `sport/trend-t1`.
- Trend card: the period on top, then one comparison rule for the whole app (Ivan, 15 Dec: «І так зі всім»;
  `docs/team/specs/compare-rule.md`, `domain/compare.js`): `trdCmp` calls `cmpPeriod` over one point per training day
  (`trdSeries`) and `cmpSay` writes the lines. The big number is the average of the period's finished weeks (months)
  that had workouts (a week with none is a break, not a 0); with fewer than two, the last full week or month with
  workouts, named. Under it the last of them against the average of those before it (three or more), and the week or
  month still going against the same first days of those (three or more), else only «N so far». No arrow, no colour
  (sets, volume and time are never judged). Chart unchanged (records, empty tick, no-RIR stub, scrub `role="slider"`);
  the dashed average is `cmpPeriod`'s; the open column a dashed "so far" outline.
  The five metrics as a list under the chart (`role="radio"`, kept as `prog.metric`): with no finger, the period's
  average and the last full week (month); reading a column, that column's numbers and the period average (the old
  four facts). The record count sits by the dates. Sets by muscle is its own block (#progtrmus) and follows the lit column.
- Workouts are an average with one decimal (2.6 a week): every row of the list then means the same thing.
- Stim reps count only days with RIR; none in the period: no number and no comparison.
- This card's lines are out of `test/compare-rule.baseline.json` (`--shrink`).
- Regression tests in `trend.test.js` work the rule out from the CSV on their own (`rule()`): «the trend says ▲ when the
  week before was empty», «an unfinished week is not judged against a whole one», «choosing a year does not compare a
  month with a month»; each fails on #72 and on the card's own comparison before `cmpPeriod`.
- Open: at 4 wk the log has one finished week with workouts, so the "Average a week" column of the list is empty.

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

## 25 Dec 2026: breathing is a wave

- Ivan refused the square and the chips («Що за кнопки? Форма не припустима. Покращи. Роби стильовіше») and approved the
  wave («Оо, супер дизайн»): a light stands at one place, the rhythm travels left under it. `brPainter` in `ui/breath.js`.
- Hue `--mode-mind`. All gradients are made once per size and theme; a frame only walks the line.
- Sound: 'playback' while a breath is heard, so an iPhone on silent plays it (`sndType`, `ui/sounds.js`); it asks for a tap
  when iOS holds it back. Not tried on a real iPhone yet.

## 22 Dec 2026: breathing with a rhythm

- Built from Ivan's choice of 21 Dec («Мені подобається, варіант 1. Світлослід»): `domain/breath.js`, `ui/breath.js`,
  strings `breath`, route `breath`; the session itself runs on `srun`. Ways in: Meditation and Yoga.
- The session is one value, `settings.sportRun` = `meditate@start@stop@box-5[@pausedAt]`; the record in `ST.mind` carries `pat`.
- Sound is synthesised (air + singing bowl), started by the tap on Start. A locked iPhone stops it, so the screen is kept on.
- Open: the timer with bells, body scan, before sleep, before / after (docs of 21 Dec); studies in S205 are not checked.

## 26 Dec — Full calendar

Approved changes 9d0bdc42 and 7ce341b1 keep the week selected in Sport and show a primary Back to today button away from today. Regression in cal-screen. Verify the return on the live site after CI.

## Progress performance on #623 (26 Dec)

CI 52010064935 on 1d68aa5c exceeded the Progress draw budget after #631. This week now uses actWeek’s Monday for every session. The regression counted six calls before and one after. Activity and Garmin tests passed, perf-budget 24/24.

## 28 Dec — Bike, Run, Swim, Other laid out as the best apps do (PR on branch claude/project-thread-nvee7m, waits for Ivan's yes)

Ivan, 28 Dec: «Також вело, біг, плавання, лижі, сноуборди і інші спорти. Вони незрозумілі. Зроби їх такими, якими роблять їх
найкращі застосунки… не прибирай нічого… Маркери, типу, то збережено, то додано… почати завтра, додати в календар, обрати день».
- The root (`viewEndur`): today's card, then `sportGo` (#sportgo: Start in the sport's hue, and under it the quiet «Log a finished
  workout»), then `sportPlan` as rows (Ready, Mine, Build a workout `#sport_build`, a plan to a start), then the week. One primary
  button on the page. Build was a black primary button above Start; it is now a row. Other has Start (every machine and outdoors,
  `CARDIO_MODE_GO.other`) and planning (Build, Plan a workout) too.
- A ready or saved workout opened from Sport (no day chosen) shows `calWSheet`: its shape and steps, «In the calendar: date» when
  it already stands there, Start now (puts it on today and carries `plan` through `cstart` → `cready`), Today, Tomorrow, Choose a
  day (`calDays({put})`), Change a copy (`calEdit` with `tpl`, `sbBase`). From the calendar's own day it still goes there at once.
- The list marks what is in the calendar (`calNextOf`, `.cal-on`). Desk layouts read the new order (`dkEndur`, `dksEndPlaces`).
- Tests: `test/sport-library-sheet.test.js`; build-visible, desk-pages, lint-defects follow the new order.
- Next, not built: the same «looked at first» card for a planned day, ski/snowboard pages of their own, a filter of the library.

## 28 Dec, second pass: from the real App Store screens

Compared with the store screens of Strava, Runna, Garmin Connect, TrainingPeaks, TrainerRoad, Zwift, Nike Run Club, MySwimPro and
Slopes (project files sports-real-apps-2026-12-28/). Ivan: «додай все, що має сенс».
- Today's planned workout: its Start stands in its own card (`sportInCard`, `sportStartBtn`; formToday in ui/screen-form.js draws it);
  the page then has no second Start under the card.
- "Next: day · name" (formToday's next) moved up, right under Start and logging.
- The week on a sport page marks a done day with a tick (`.calb-n.ok`, ui/cal-views.js).
- A sport's Start opens the start screen at once, with the kind last chosen (outdoors first); "Activity" (`#cd_kind`) on it opens the
  pick list, and a tap there picks and returns (`cardioRePick`). Other, with no kinds of its own, still opens the pick list.
- On a ready workout's card, Today / Tomorrow that it already stands on read "✓ In the calendar" and open that workout.
- Not built: a ski / snowboard day summary. Our imports keep no runs, descent or top speed yet (import zone first).
Tests: test/sport-library-sheet.test.js (42), cardio-start (one-tap start), desk-sport.

## 28 Dec: Form and Fitness right under Start

Ivan, of the form and fatigue chart: «Воно має бути». The tiles (`formTiles`) stood under the last workouts, 1254–2694 px down.
- `viewEndur`: they stand under Start and logging; with a plan's day card (`sportDay`) under that card, before the days ahead. One place
  on Bike, Run and Swim; the pair is as tall with a short history as with a full one, so nothing moves when the figures come.
- The card "What appears, and when" of a short history stayed under the last workouts (`formSoonCard`), in one block with them: on a
  computer that block is put away, as before (`dksEndPlaces`).
- Test: `test/form-up.test.js`.

## 28 Dec, PR #723: Analytics stands still when it is redrawn

- `dzTrack` (ui/charts.js) has no ids of its own: the hatch is one shared `#dzhatch` outside the screens. Numbered ids made every row
  new on a background redraw, changed the reading order's names on a computer and lost the hatch as the page slid away.
- The bars' entrance (`dz-anim`) is put on after the drawing (`dzGrow`), never in the markup.
- `progAhead` (ui/screen-progress.js) reads the body's picture 4 s after the start, so the body is there on the first opening.
- Tests: `test/volchart-steady.test.js` part 4, background-steady, desktop, nav-motion, tabs-registry.
