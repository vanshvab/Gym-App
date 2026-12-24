# Correct a recorded workout, and effort 1 to 10 (Ivan, 24 Dec): the mockup is approved

Ivan, 24 Dec, of the mockup: yes, with three additions, all of them in this page: Garmin's calories stay and say which time they were
counted over; a correction reaches records, gear, weekly totals and plan against done at once; it travels between devices with the
time it was decided. Why it is asked for: `claude/research/trainingpeaks-2026-12-24.md`, fix 1.

Screen: chat A. Data and calculation: chat B. Function names below are proposals; the behaviour is not. Checked against main `04195b87`.

## Коротко для Івана

- Олівець на екрані тренування відкриває «Виправити тренування». Запис Garmin не змінюється, його можна повернути.
- До збереження видно, що зміниться: навантаження, темп, план проти факту, Фітнес, Форма.
- Калорії Garmin лишаються. Якщо час змінено, а калорії ні, біля поля стоїть «Garmin порахував за 62 хв».
- Хибний рекорд, кілометри спорядження й підсумки тижня виправляються одразу.
- **Потрібне твоє рішення (розділ 7):** як виправити хибні вати. У макеті такого поля немає.

## 1. What the person sees

The pictures are not in the repository. All numbers here are invented. Phone and computer, dark and light, from the kit's own parts.

1. **The workout** (`viewAct`). A pencil in the header. In the list with the app's load, a row «Effort»: «Rate it» or «5 of 10».
   After a correction, one more row: «Corrected by you · Time, distance. Garmin's record is kept».
2. **Correct the workout.** A screen of its own, not a sheet. Rows: Type, Start. Fields: Time, Distance, Average pulse, Highest pulse,
   Climb, Calories, Note. Then effort, ten rounded rectangles: 5 in a row on a phone, 10 on a computer, with «1 is easy, like a walk.
   10 is the limit, you could not hold it longer.»
   - Under a changed field: «Garmin: 62 min» and «Put back» (44 px).
   - **Calories.** Time changed and calories not: «Garmin counted this over 62 min» right under the calories field, before saving. It goes
     when the calories are typed or the time is put back. The number is never recounted. The same for active calories.
   - **«What changes»**, live, only the lines that do change: load, pace, against the plan, Fitness, Form, and records and gear distance when
     they move. One sentence says what the load is counted from: «Counted from pulse. Effort is kept, but does not change this number.»
     or «No pulse, so the load is counted from time and effort.»
   - Save appears only after a change. Phone: the bottom bar with the load before and after. Computer: under the «What changes» card in the
     340 px side column, no bottom bar.
3. **Garmin's record and your corrections.** A sheet from the row in 1: a table «Garmin / Now», «Correct more», «Put Garmin's record back».
   When the service sent the workout again: «Garmin sent this record again today at 08:40. Your corrected fields stayed yours. The rest was
   updated.» Putting back asks first and lists what changes. **Effort stays**, it was never Garmin's.
4. **Effort alone.** «Rate it» opens a sheet with the ten choices, no keyboard, and the load that follows. With no power, pace, zones or pulse the
   load is «—» with the reason and the same «Rate it».

The source is named as it is: Garmin, Wahoo, the file's device. With no source name: «Counted over 62 min».
A strength record of a watch keeps its own sheet and is not part of this. A workout typed by hand opens the same screen, without
«Garmin: …» and «Put back».

New texts are keys in `data/strings/act.js`, English first. The Ukrainian Ivan approved:

| English | Ukrainian |
|---|---|
| Correct the workout | Виправити тренування |
| Effort / Rate it / {n} of 10 | Зусилля / Оцінити / {n} з 10 |
| 1 is easy, like a walk. 10 is the limit, you could not hold it longer. | 1 — легко, як прогулянка. 10 — на межі, довше не витримати. |
| Garmin counted this over {n} min | Garmin порахував за {n} хв |
| Counted over {n} min | Пораховано за {n} хв |
| What changes | Що зміниться |
| Put back / Put Garmin's record back | Повернути / Повернути запис Garmin |
| Corrected by you · {fields}. Garmin's record is kept | Виправлено тобою · {fields}. Запис Garmin збережено |

## 2. How it is kept

The pattern is `ST.sleepFix`: the record that arrived is never written to, the correction lies beside it.

```
ST.actFix[key] = {on, at, f: {type, date, t, dur, dist, hr, hrMax, elev, kcal, note}}   // only the corrected fields
ST.actRpe[key] = {v, at}                                                               // effort, 1–10 or null
```

- **key**: `e:` + the record's outside id, else `i:` + its id, so it survives a deleted and repeated import. A merged record is found by any
  of its `actExts`.
- A field cleared on purpose is stored as `null` or `''`, never left out. «Put back» one field takes it out of `f`; the whole answer is
  replaced with a new `at`. Put back everything: `on:false`.
- Effort is a separate answer, so restoring the record keeps it, and an effort given on the phone is not lost to a time corrected on the
  computer. The person's effort wins over the one the watch sent.
- `['actFix','*']` and `['actRpe','*']` go into `SYNC_DECISIONS`; both into the blank state and the export. The later answer wins whole.
- Deleting the workout writes `{on:false, f:{}, at}` and `{v:null, at}`. Not `delete`: another device would bring it back.
- When a connected service's data must be erased (#527), the corrections of its records go too: they describe its workouts.
- Start cannot be in the future. Highest pulse is not below the average. Any other limit is a constant with its row in `docs/science/sources.md`.

## 3. One corrected list for every reader

`acts()` stays the raw list, for those who write it. A new `actsNow()` in `domain/activities.js` gives the records with corrections laid
over them, built once per state, **the same object each time** (`stMemoOf` caches by object). Nobody else applies a correction.

- **Read `actsNow()`** (today they read `acts()` or `ST.activities`): `domain/` activities (`actsIn`, `actWeek`, `actsSorted`), calendar,
  cardio-rest, day-ready, energy, export-tables, fuel, recovery, sport-modes, thresholds, train-load, training, endur-records; `ui/`
  screen-act, screen-activities, screen-sport, screen-zones, screen-train, charts, sport-modes. Recaps, statistics and gear (#532) follow through
  `actsIn`.
- **Keep the raw list**: every import, undo and sync, `rmAct`, and the search for doubles (`act-merge.js`). A corrected start must not make
  the next import a second workout.
- **Doubles inside a sum** (`loadDays`, `calDone`, `pwrRides`) are told by date, start and type when there is no outside id. That key is taken from
  the raw record, or a workout moved to another one's start would vanish.
- `test/acts-raw.test.js`: a list of files allowed to read the raw list; any other is red.

## 4. What a correction does to the numbers

| Corrected | Effect |
|---|---|
| Time | Pace, speed, load, weekly totals. Zones, laps, the chart and best efforts belong to Garmin's time: laps and chart stay, marked «from Garmin's record»; zones and best efforts are not counted |
| Average or highest pulse | Zones are not counted, the load comes from the average. A false highest pulse no longer sets the person's maximum (`hrMaxFound`) |
| Pulse cleared | Load from time and effort, or «—» with neither |
| Distance | Pace, load by pace, weekly totals, longest distances, gear |
| Type | Moves to the other sport everywhere, power records included; gear by the new sport |
| Start | Moves to the other day, week or month: load, Fitness and Form from the earlier of the two days, the plan, the threshold in force that day, gear and the part mounted then |
| Calories | The typed number is used |

- **Load order does not change** (`loadOfAct`): power, pace, zones, pulse, then effort. Effort counts only when nothing better exists, and the
  screen says so.
- **Calories above rest** (`eaActKcal`): rest is taken off over the minutes the number was counted over. Otherwise shortening the time would
  make the training burn more.
- **Records are not stored, so a false one is gone at the next draw.** A new threshold offered from the best 20 minutes (#517) reads the
  corrected list. A threshold the person already accepted is not changed silently.
- **Plan against done** is counted again. A link made by hand stays, even when the workout moves to another day; one the app found is found again.
- **The preview writes nothing.** B gives `actFixPreview(a, f, rpe)` → `{load:{was,now,src}, pace, plan, fit, form, records, gear}`; A only draws it.
  The saved result must equal the preview.

## 5. Rights

- Effort is part of the workout's record and needs no consent of its own. Wellbeing is separate, later, with its own consent, never to an AI.
- A corrected workout from a connected service stays out of AI whole, typed fields and effort included (`worker/mcp.js`, ground rule 4.5).
- The privacy page names effort at its next text change (cloud chat).

## 6. Who does what

| Order | Chat | Files |
|---|---|---|
| 1 | B | new `domain/act-fix.js` (corrections, preview) · `domain/activities.js` (`actsNow`) · the readers of section 3 in `domain/` · `data/sync.js`, `core/store.js` (three lines, tech zone, the commit says why) · `worker/mcp.js` · tests of section 8 |
| 2 | A | new `ui/act-fix.js` (screen and two sheets) · `ui/screen-act.js` (pencil, rows, marks) · the readers of section 3 in `ui/` · `data/strings/act.js` |
| 3 | gear | nothing in code; checks the mileage case on `actsIn` |
| 4 | cloud | the privacy page, at the next text change |

B's first PR changes nothing on the screen: with no corrections, every number is the same as before. New files take a row in `owners.md`
and a `<script>` line. #527, #538 (import, links, `mcp.js`) and #532 (gear) go in before it, they touch the same places.

## 7. Open: Ivan's word needed

**False watts.** A power meter's spike makes a false record, and with power the load ignores pulse. The approved screen has no field for
watts, so today only correcting the time or the type takes such a record away. Proposal: a field «Average power», shown only when the
record has power; changing or clearing it also takes the best efforts out of the records. Not built before a yes.

## 8. Tests

Expected values by hand or from the formula, each checked by putting the defect back.

1. No corrections: load, week, calendar, energy, records and export equal today's, on the real fixtures.
2. **The edge of a day.** Monday 00:10 corrected to Sunday 23:50, and back: both weeks, both days' load, the plan, the calendar. The same over a month's
   end. A workout begun at 23:50 that lasts 62 min belongs whole to its first day. A part of the gear changed that day: distance goes to the one
   mounted at the corrected start. A workout with no start time. A start in the future is refused.
3. Moved to the exact start of another workout: both are still counted.
4. A false highest pulse and a false best effort: gone from the maximum, the curve and the records at once, back after «Put back».
5. The service sends the record again with other numbers: corrected fields stay, the others update, no second workout, effort kept.
6. The import is undone and done again: the correction is there. The workout is deleted: it does not return, with or without its correction.
7. Two devices: the later answer wins, a cleared field and «Put back» too; effort on one and time on the other both survive; an old device does
   not push its copy over a newer answer (`sync-picks`, `sync`).
8. Calories: the line appears when the time changes, goes when calories are typed or the time is put back; the number itself never moves;
   calories above rest do not grow when the time is shortened.
9. Pulse cleared: load from effort by `LOAD.RPE_RATE`; no effort: «—», not 0. An e-bike has no load from effort.
10. The preview equals the saved result and leaves the state unchanged (`reads-dont-write`).
11. The screen: a draft survives a reload (`form-draft`), `state-persists`, `nav-back`, `keyboard-steady`, `layout-lint`, `a11y-lint`, `no-ovals`, both
    languages, dark and light, phone and computer.
12. A corrected workout of a connected service is absent from what the AI connector returns.
