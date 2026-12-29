# Nutrition engine (A2) — handoff

Written 14 Dec, 19:30. A2 has stopped and the work moves to Claude Code. A fresh session for this zone starts here.

## 28 Dec — Supplements without medicines (Ivan, 24 Dec: «ДОБАВКИ БЕЗ ЛІКІВ»; «Нагадування треба»)

- **Gone for everybody:** the look-up of a name by AI, class facts and statuses, the injection form and the turn of sites
  for new entries, the advice about losing weight on a medicine, ashwagandha and TUDCA in the ready list (`SUPPS_OLD`
  only keeps an existing entry going). The label scan (now off) answers `{medicine:true}` for a medicine and reads nothing.
- **Ending with a notice:** the combination check, the wellbeing diary and the turn of sites, only for entries that had
  them. `domain/supp-safety.js`: `ST.supps.oldSeen` (first «Got it»), 30 days, `oldSeen2` in the last 7; off only after
  both (S594). Screens `suppNotice`, `suppRecords`. When nobody has such entries any more, `stack.*` and `red.*` can go.
- **Never stopped:** reminders, ticks, stock, export. `test/supp-safety.test.js` compares the plan before and after.
- **The ready list, theirs to set (Ivan, 28 Dec: «воно має не відрізнятися від того, що є зараз. Просто що має максимально бути
  кастомізовано. І без AI, і порад»):** an entry shows the list's usual amount (`start`) until the person sets their own
  (`suppReadySave`: name, amount and unit, up to 4 hours each with an amount, weekdays, food, note); nothing is written on
  it by the app. Its card is the screen `suppItem`, one not chosen yet stays the sheet `suppAbout`. A limit is compared only
  where the unit allows it (`suppOver`), a spoon is never turned into milligrams. `test/supp-ready.test.js`,
  `test/supp-ready-screen.test.js`, `test/supp-age.test.js`.
- **AI:** none in supplements. Reading a label is switched off on the phone and the server (`SUPP_AI`), its code and tests
  stay; the look-up of a name is on the branch `parked/supplements-2026-12-28`. How to bring either back: `docs/parked/supp-ai.md`.
- **Under 18:** the 11–18 column of the Norwegian regulation (S590, `SUPP_NO`), melatonin offered from 18; whoever has an
  entry keeps it with its reminder. An unknown age reads as under 18 (`suppAdult` in `domain/age-policy.js`).
- **Their own entry (Ivan, 28 Dec):** `viewSuppOwn` opens with a name and a time, the rest under folds (`soFold`, `soFolds` writes
  what is chosen). A tap on today's card opens `suppEntry` (the note, the reminder, «Відкласти»), a ready one its
  `suppItem`. Nothing typed is analysed.
- **One entry's reminder:** `ST.supps.rem[id]`, a JSON text, so the later answer wins whole (`SYNC_FIELDS`); `ST.supps.snz[id]`
  is a dose put off. `suppSchedule` applies pause, off, repeat and "later"; `worker/push.js` `suppDueNow` sends, never
  more than twice again. A nameless dose goes to the server as a time and nothing that says which entry it is; a note never goes. iPhone shows no buttons on
  a web notification, so "later" lives in the app. `test/supp-reminder-own.test.js`, `test/supp-own-short.test.js`.
- **Open:** whether stock counting goes for medicines too; whether the comparison in Patterns should leave out the
  person's own entries and names.

## 25 Dec — The year plan (Ivan, of the picture: «Дуже кайфово»)

- **What:** up to six food periods in a chain (`domain/year-plan.js`, `ui/screen-year.js`, `data/strings/year.js`). Opened
  by `yearPlanOpen()`, one row on Strategy (`yearRow()`). Stored as one decision, `food.year` (`SYNC_DECISIONS`), cleaned in
  `normalizeFood()`; deleting writes `st:'off'`.
- **No formula of its own:** `dietTarget`, `targetsFor`, `estimateTdee`, `dietNewPhase`, stepped week by week. S390, S391.
- **Refused, not warned about:** cut over 16 weeks (the running one counts), fast pace over 6, too little time between
  cuts, under 18 or age unknown, a marked pregnancy, body fat under the low limit, body mass index under 18.5, no height,
  no room above the calorie floor, bulk from the high body-fat limit, over 52 weeks.
- **A period begins:** `yearDueCard()` on Food asks once; the tap goes through `goalConfirm()`, then `yearGo()` calls
  `startPhase` and `phaseNote`. Nothing changes without it.
- **Open:** the app keeps no future strength cycles, so only the one under way is drawn; there is no state for an eating
  disorder and none for pregnancy outside the imported cycle mark; the Pro lock is the coordinator's.

## 24 Dec — Supplement reminders reach 35 days ahead (Ivan: «Нагадування треба»)

- The phone sends 35 days (it was 7), and the next day of anything rarer; the server folds equal days into one record
  (`foldDays`, `onDay` in `worker/push.js`) and refuses, never cuts, a plan over 2000 doses. S283.
- The reminder switch is kept now (`suppRemindSet`; it wrote into a copy). A change the server has not heard of is owed
  (`CL().suppOwe`) and sent again at a start, when the network is back, and when the app returns to the screen.
- Open: a daily item still ends 35 days after the app was last opened; a last notification that says so needs Ivan's
  yes. A tick still stamps the whole record of an own item, so an older dose can win over an edit made elsewhere.

## 22 Dec — Fill the rest of the day: planned by meals, inside Add food; imported totals are not foods

- **Shipped:** an imported entry that names no food (`foodNameless`, a day's total) is skipped by `dfillScan`: never
  suggested, not counted as a logged day. The Barcode button beside Label in Add food (#344).
- **Fill the rest of the day by meals, inside Add food** (Ivan, 22 Dec, of the pictures: variant B, «Давай бі»):
  - each meal ahead has its share of what is left and goes at most 30 % over it; lunch and dinner carry a protein food
    (borrowed when they have none); fruit alone is never a main meal; fruit and ready dishes never exceed the usual
    portion; a partial day names the meal that falls short (S220–S222). In a partial day the person's own amounts and
    swaps count too: before, the wheel opened there and changed nothing;
  - the block stands between Favourites and My dishes, folded (`fill.open`), from five hours before the day's last meal
    (S223); hidden at its foot or in its (i), back in Food › Edit screen;
  - old against new on 257 diaries: a fruit-only main meal 76 → 0, a portion of fruit or a ready dish over the usual one
    141 → 0, whole plans 220 → 219, none 5 → 4; at 16:00 whole plans 61 → 114, none 93 → 33;
  - open: the numbers are our own convention (level D); protein per meal in the literature is not checked.

## 21 Dec — Fill the rest of the day v4: favourites, an adaptive span, the card can be hidden

- **Ivan, 21 Dec:** «більше треба, щоб туди йшло і favorites, і продукти, які я використовую, в принципі, дуже часто»;
  «ця штука повинна бути опційною… їй треба показати, де її потім знову включити»; «якщо дуже мало даних… використовувати
  всі дані, які є. Якщо часто і одне те саме, то можна робити вибірку останній там тиждень»; the numbers are the
  coordinator's call on his words (S179).
- **Pool** (`dfillCands`, `dfillWindow`): favourites, and the foods regular in the span: on 30 % of its logged days and on
  2 at least. Span: `ST.settings.fillWin` ('auto' | '7' | '14' | '28' | 'all', a value, synced with settings). Auto takes the
  shortest of 7 / 14 / 28 days with 7 logged days and 8 regular foods, else all time. Usual amount and meal come from the
  span; a favourite outside it from its whole history; a favourite never logged from its saved grams and the next meal.
  Rank: favourite, days in the span, most recent (`dfillRank`).
- **Source ids:** #299 and the body-recomposition rows (`RC_*`) both landed as S171–S172 on main; the day-fill rows
  are renumbered to S177 (search), S178 (finish the pack) and S179 (span), the ids the coordinator assigned to day-fill
  (S175/S176 belong to #277 and a training PR); S170 stays.
- **(i):** the source line with today's counts; the chip row «Foods from»; the reason in words with numbers; «Hide this card».
- **Off:** key `fill` of the screen cards (`ui/card-edit.js` CARD_NAMES, `ST.settings.cards.fill=false`), its eye in
  Food › Edit screen; hiding from the (i) shows one line "Turn it back on in Food › Edit screen" with Show.
- **Open:** after the Settings › Cards work (wt-cards) is on main, add `['fill', <icon>]` to its Food group (`cards.gFood`)
  and point the line there (coordinator, 21 Dec).
- **Tests:** day-fill 34, day-fill-card 16, state-persists rows for Hide and the span; each new rule checked by putting
  the defect back (share 0.2, floor 1, Auto from 28 first, choice ignored, no star, no off).

## 21 Dec — "Fill the rest of the day" built (variant v3, Ivan: «Погоджую, подобається»)

- **What:** a card on Food → Diary under the day's buttons. It fills what is left of today's calories and protein from
  foods the person logged on ≥ 3 of the last 28 days, in the meals still ahead. Picture: scratchpad `nut-ideas/v3/doberi-v3.jpg`.
  Built: `nut-ideas/v3/built.jpg`. Spec: `docs/redesign/nutrition-ideas-2026-12-21.md` § 2, with the v3 notes on top.
  - Grams button → the app's wheel in place (5 g, 10–1000 g; a pair has two), a live line, Done.
  - The row → one sheet: "Replace with" (same role, same meal, ≤ 3) and "Remove for today" (3 days).
  - "Finish the pack" only for an Open Food Facts product with a pack size (`food.pack`, already stored).
  - "Add all to diary" → `addFood` entries + one island with Undo (`undoAddFood`, tombstones).
- **Files:** `public/js/domain/day-fill.js` (all logic, `dfill*`, constants `DFILL_*` S170, S177–S179) and
  `public/js/ui/day-fill.js` (card, wheel, sheet, `DFILL_OPEN`/`DFILL_PEND` transient), both in this zone (owners.md).
  - Minimal edits in other zones:
    - `ui/screen-food.js`: one line, `h+=dfillCard(d)`.
    - `data/sync.js`: `['food','fillSkip']` in `SYNC_PICKS`.
    - `index.html`: two script lines and the `.df*` CSS.
    - `strings/food.js`: the `food.fill*` keys.
- **State:**
  - `ST.food.fillSkip=[{k,until}]` is a pick list. Reading filters it and never writes.
  - The day's own amounts and swaps are view keys, holding the day they belong to, so tomorrow starts clean:
    - `fill.g.<foodKey>` = `'YYYY-MM-DD|g'`
    - `fill.sw.<foodKey>` = `'YYYY-MM-DD|hash'`
    - `fill.last`
  - The search is memoised (`DFILL_MEMO`) against everything it reads.
- **Decisions made here** (open to Ivan):
  - Labels: «Прибрати на сьогодні»; generic «Доїсти упаковку» (not банку/пачку); «Замінити на» without the food's name; «твоя кількість».
  - A swapped-in row says «замість: …».
  - A fat pairs only with a vegetable (P6). The 2000 tries count sets of foods.
  - Recalc: when protein is short, a protein row moves to the protein closest to what is left. That gives 240 g, as in the notes.
  - Otherwise, a carb or fat row moves to the calories closest to what is left. One row, then two, then "outside the target", which may warn and never forbids.
- **Tests:**
  - `test/day-fill.test.js`: 25, including a property check on 200 random diaries and the notes' worked examples. Mutations checked.
  - `test/day-fill-card.test.js`: 10, end to end with a reload.
  - Rows in `state-persists`, `sync-picks`, `layout-lint`/`a11y-lint` (`food-fill*`, `sheet:fill*`), `ui-inventory` (only `food-fill*`/`sheet:fill*` keys) and `ia-map`.
- **After the built picture (Ivan, 21 Dec: «виглядає гарно, зрозуміло, мені подобається», then «Пофікси це. Відразу.»):**
  the line under the wheel is one sentence (`dfillLive` → `dfillOneLine`): "−71 kcal → Ground beef 220 g for protein".
  The food being changed is not named (it is the row right above; with both names, both were cut to "Greek yo… → Ground …").
  Only the moved food's name may give way with "…", never a number; a second moved row says "and one more". The "Total" line went
  (the card's footer has it). Carbs and fat up to 10 % over what is left read "≈" instead of "of" (`dfillNear`, the S177 tolerance).
  The (i) states the rule with today's numbers (band, protein floor, the set's fat against what is left).
- **Open:**
  - A Settings on/off toggle for the card, like caffeine and water (spec 2.8). It needs a `CARD_NAMES` entry in `ui/card-edit.js` (design zone).
  - The swipe interaction from v2 was not built; v3 has none.
  - P9's partial set has no worked example with real numbers in a picture.

## 21 Dec — audit and fixes (nutrition zone session)

- **Audit** (read-only report to the coordinator). Zone tests were all green.
  Bugs found:
  - **B1** — a check-in under hand-set targets re-logged the engine's figures.
  - **B2** — the week's carb split moves the targets of past days after the fact.
  - **B3** — `switchGoal` let a minor into a deficit.
  - **B4** — with sex not set, the floor sits on the whole bodyweight, so no cut is possible.
  - **B5** — `realVsPlan` counted days marked incomplete.
  - **B6** — one outlier weigh-in moves measured expenditure by ~900 kcal a day for two weeks.
  - **B7** — a cleared plan mark was deleted, so the other device brought it back.
- **Fixed in this PR** (Ivan: «Так, випускай»):
  - B1: `checkInWrites`; the journal gets only the targets written; the weekly kcal decision only when accepting changes something; an honest toast.
  - B3, B5 and B7: plan marks are now `{on, at}`, read through `planMark(d)`.
  - New source rows S141 (`DIET_PRESETS`) and S142 (meal-window constants).
  - Tests: `test/hand-set-targets-kept.test.js`, `test/goal-minor-plan-mark.test.js`.
- **Waiting on Ivan** (logic changes, not touched): B2, B4, B6.
  Also: water per kg, caffeine limits for minors and pregnancy, protein for high body fat, a "fasted" day mark, and melatonin/ashwagandha legal status.
- **Not fixed, outside the zone or not provable by reads-dont-write:**
  - `waterState` writes on read when `ST.water` is malformed; its render readers are other zones'.
  - The `delete` on the legacy water log (a B7-type bug; needs its own ticket).
  - `curPhase` writing `profile.goal`.
  - The UTC weekday in `screen-food` (reported to food-body-screens).
- **Next:** "Suggested changes", variant A (Ivan: «A — на екрані Їжі»).
  A weekly card on Food with at most 2 suggestions, each with Apply / Not now; a dismissed one returns after 7 days.
  Mockups: scratchpad `manual-nudge/`.

## Done (in main)

- **Audit fixes (ticket #69).**
  - N1 `9e71254`
  - N2 `619dd98`
  - N3 `4827af1`
  - N9 `3374d5b`
  - N4+N10 `89dfba7`
  - N12 `7ee67f4`
  - N14 `1fd93ba`
  - N5 `523e3ef`
  - tests re-derived on the per-day trend: `9b9c815`
- **P0: a calorie target typed by hand stays hers** — `27f1b20` (ticket #82).
  - `setManualTargets` stores `food.style='manual'`.
  - `normalizeFood` repairs older states that lost the style.
  - The floor no longer raises a target she chose (`dayGoalsFloored` skips manual).
  - Under the floor she gets one note with the floor and its reason (`manualUnderFloor`, `manualFloorCard`), plus "Back to automatic" (`autoTargets`).
  - The goals sheet is on keys.
  - Test: `test/manual-target-mine.test.js`.
- **Keep mine + the plan review** — `1fc5a30` (PR #9).
  - **Keep mine.** The under-floor note is said once per number: `floorNoteShown` / `dismissFloorNote`, stored as `food.floorSeen`.
  - **Plan review** (`planReview()` in `domain/nutrition.js`, `reviewCard()` in `ui/screen-food.js`).
    - Shown only for the manual and macros styles.
    - The code judges the weight pace (`dietPace`) against the phase aim, and the lifts going down against those going up.
    - When off track, it suggests kcal = expenditure + aim × 7 700 / 7, rounded to 10 and never below the day floor.
    - "Apply" keeps her macros split. "Keep mine" stores `food.reviewSeen=sugg`, so the same number is never asked again.
    - Her kcal never changes by itself.
  - Tests: `test/plan-review.test.js`, worked by hand on real weigh-ins; mutation-checked.
- **food.style syncs by the time it was answered** — `19a77f1` (PR #10).
  - In `data/sync.js`, the plain values of `food` are in `SYNC_FIELDS`, so the newer answer wins on both devices.
  - Tests: two in `test/sync.test.js` — "targets typed by hand stay hers…" and "the later answer on the style wins in both directions…".

## Open

1. **Adaptive expenditure (MacroFactor-like).**
   - This work is done but NOT in main. It is on branch `a2-adaptive` (remote head `8a0d1ce`, 5 commits on top of an older main):
     - engine (`ADAPT`, sources row S15);
     - DICT clean-up;
     - incomplete-day note;
     - weekly auto check-in with a why-card and Undo;
     - this handoff's older version.
   - Brief: project doc `claude/qa/bug-2026-12-13-adaptive-expenditure.md`.
   - To land it:
     - Rebase onto main. Expect conflicts in `docs/science/sources.md` (keep S15 or take the next free number) and `app.js` (keep both `phaseDue` and `autoCheckIn`).
     - Drop the old handoff commit (this file replaces it).
     - Re-run the nutrition tests and layout-lint, then `scripts/ship-pr.sh`.
   - Once it lands, `planReview` uses the adaptive figure automatically, because it calls `expenditure()`.
   - Still owed: swap the synthetic intake in `test/adaptive-expenditure.test.js` for a de-identified export of Ivan's live diary.
2. **Adapt the rest of the system around her plan.**
   - Ivan's rule (14 Dec): training, deload, protein and recovery adapt to her chosen kcal, with numbers and Undo. They are never changed silently.
   - Training already reads `trainingLimits` (`atFloor`). Nothing else is built yet.
3. **Next specs, in order:**
   - `claude/tasks/nutrition-intelligence-spec.md` B, B2, B3 and C.
   - `claude/tasks/day-status-spec.md` §3 (sick, alcohol), after 🏋2's contract.
   - Finding for B: `fuelAdvice` and `carbsVsScience` are not called by any screen.
4. **For A5 (sync).**
   - `food.ciAuto` and `food.plan` (adaptive branch) merge by the ordinary path and are not in `SYNC_DECISIONS`.
   - N8 (sync handed back older values) needs re-checking after #10.
5. **For others.** N11 (oats) goes to 🍽2. N13 and N15–N23 (P2) are listed in the project doc `claude/qa/algo-audit-nutrition.md`.
6. **Live check.** After deploy, on overhuman.app with her account, check:
   - typed 1500 → the target shows 1500 + the floor note;
   - "Keep mine" hides it;
   - the second device shows the same.

## Caffeine card, variant C (20 Dec, shipped from a detached worktree)

- Ivan, 20 Dec, of the pictures: «Мені подобається найбільший варіант… Оцей найбільше мені подобається візуально» (C),
  then «кава є різна… предтрени… кофеїн таблетками… повинен дружити з карточкою кофеїну» and «зроби так, щоб це було
  зручно, щоб не було перенаповнено, і щоб воно не ламало систему».
- Card (`caffeineCard`, `ui/screen-supps.js`): figure against 400 mg (S115), pill clear / late (S116), bar, the
  06:00→bedtime strip (doses within 30 min drawn as one bar, height = mg against one 200 mg dose, capped), "Last … ·
  fine until …", "N drinks ›" → `caffeineInfo` with Edit / Remove (confirm in the same sheet), three quick drinks with
  Undo on the island, `+` → screen `cafmore`, gear → `cafGear` (show / hide). Shows on a 0 mg day while switched on
  (coordinator's decision). Token `--caffeine` (plum; lavender in Sport) in `index.html`; CLAUDE.md records the tint.
- Domain (`domain/nutrients.js`): `CAF_DRINKS` (S118, 12 drinks, caffeine by name through `CAF_TYPICAL`),
  `cafDrinkAdd`, `cafOwnAdd` (pure caffeine entry, g = mg/1000), `CAF_ODD` 1 200 mg (S119), `cafCardOn`
  (`ST.settings.cafCard`, a value). Supplements: `cafSuppMg`, `cafSuppMine`, `cafSuppDoses` — `caffeineDay` reads the
  supplement's own ticks (one record, never copied); own records carry `caf` (mg a serving), asked in their form when
  the name is caffeine or a pre-workout.
- Settings: one switch row in `ui/screen-profile.js` (interface zone, minimal); one route line in `app.js`.
- Tests: `test/caffeine-day.test.js` (drinks, combined day coffee + pill + pre-workout, heavy day, odd mg, switch),
  `test/caffeine-card.test.js` (e2e). Pictures: scratchpad `caffeine-built/`.
- Open: an "as needed" supplement has no slot, so its dose is counted without a time (not on the strip, not in the
  8-hour rule); storing the time a dose was ticked would be a new field. Back from an entry's edit screen returns to
  the list (`caffeineInfo` in `SHEET_RETURN`, test/nav-back.test.js); the list link counts sources once a supplement is on it.
  Add caffeine (variant W, Ivan 20 Dec «Одобряю»): + stays on the list; a drink logged today shows «today N» and
  the Water card's back arrow, which takes the newest of that drink's entries (rmFood → dropRec('food')). More's
  order counts the 60 days before today, so a tap never moves a row. The sweep's seed has no drink today, so the
  arrow is not in ui-inventory; test/caffeine-card.test.js covers it. Sources S115–S119 NOT VERIFIED here.

## Own supplement + label scan (20 Dec, shipped from a detached worktree)

- Ivan, 20 Dec: «в supplements… кофеїн… прітрени, от щоб людина могла додати, то, що вона вживає, і заповнити дані або
  відсканувати їх, з етикетки… має працювати як, в фудтрекері»; of the pictures «Добре, домовились… все інше виглядає
  наче гарно» with two fixes: «Знайти дані» was padded with no icon, the unit picker's arrow sat on the edge. Then
  «Відправляй добавку».
- Flow: the supplement list has «Своя добавка» and «Сканувати етикетку» (`suppOwnScan`). The form's scan box (idle /
  busy / read / fail, one 92 px height) sends the photo to `POST ai/supp-label` (`worker/supp-lookup.js`
  `suppLabelRoute`, Claude only, `aiAskImage` kind `supplabel`, cached by picture). `suppLabelRead` maps the reply;
  `soScanApply` fills empty fields only, marks each «з етикетки», an unsure figure (conf < `LABEL_SURE`) «звір».
- Record: own supplements carry `ing` [{k,n,amt,unit}] per serving and `srv` {amount,unit,g}; `suppServings(def)`
  = dose / serving. Caffeine row = `caf`, counted × servings by `cafSuppMg`.
- Food: `suppIntakeDay(d)` (`domain/nutrients.js`) adds kcal/protein/carbs/fat of ticked own supplements to
  `dayTotals` (food zone, one line) only on a day with food logged, and never when a food entry that day carries the
  same name. Not in per-meal sums.
- No intake limit beyond caffeine's S115/S119: beta-alanine, citrulline etc. have no sources.md row.
- privacy.html / terms.html: the label photo goes to Anthropic only; the read is an estimate to check.
- The draft refills when the screen is drawn without its opener (reload, iOS restart) — `viewSuppOwn`.
- Tests: `supp-label` (domain), `worker-supp-label`, `supp-label-flow` (e2e, real reload, no jumps, row insets).
- Open: no recorded Claude reply (the mock is shaped by the prompt); the card's dose still reads «1 мірн.»;
  `cafSuppMine`'s own-record path has no test that catches its removal; «Знайти дані» busy state not checked by eye.

## Waiting for Ivan's pick

- **N6, protein thresholds.** g/kg on a cut vs maintenance; options in `claude/qa/algo-audit-nutrition.md`. No picture.
- **Plan review card copy and look.** No pictures are kept, because the A2 workspace was not persistent. To regenerate them:
  - Boot `test/probe.js` with `TAB='food'` and the state from `test/plan-review.test.js` (weigh-ins and 14 days of food, style 'manual').
  - Screenshot `#planreview` on SE / 13 / Pro Max, dark/light, uk/en.

## Decisions (do not reopen)

- Her number is her plan. The app warns once and recommends with Apply / Keep mine. It never clamps, overrides or auto-changes her kcal; the same holds for the macros style.
- The code computes every number; AI only explains.
- The two Cyrillic baselines stay as on main in feature commits (one-line JSON conflicts in every queue); shrinking them is its own ticket.

## 20 Dec — supplement rows answer on one segmented pair (variant B)

- Ivan, 20 Dec: «Коли є supplements, в тебе є хрестики і галочки, і вони дуже погано виглядають»; of four pictured
  variants he chose B («варіанті B, мені подобається він»), and of the built screens «Да-да-да, звісно, випускай».
- `suppCard` (ui/screen-supps.js): each row's ✕ and ✓ sit in one `.spseg` strip (role=group, `supp.card.answer`), two
  equal 44 px halves, the kit switch's radii (`--seg-r` outside, `--r-sm` inside). Only the answer given lights up:
  taken ✓ on `--ok`, skipped ✕ in `--bad` on `--seg-on`. `suppTick` unchanged (the lit half again clears it).
  Names from `supp.card.skip` / `supp.card.taken` — the same words as before, so ui-inventory needs no rename.
- Tests: `test/supp-tick-pair.test.js` («supplement ✕/✓ were two mismatched grey circles», en/uk × dark/light; 17 fail
  with the old CSS back); a row in `test/state-persists.test.js` (Taken and Skipped tapped, reloaded, still there).
- Not `uiSeg`: that is a tablist that picks one value; this pair is two pressed-toggles with "none" as a state.
- Open: the mockups of A, C and D are in the scratchpad only; nothing else of them was built.

## 29 Dec 2026: food for a start (race fuelling)
- Ivan, 29 Dec (voice): a food goal "preparation for" a run or ride up to ultras; the diet adapts before it, a plan of what to eat and
  drink each hour and at each stop, written into that day's diary, counted in its calories, nothing that upsets the stomach.
- Built: `domain/race-fuel.js` (RFUEL, S730), `ui/screen-racefuel.js` (route `racefuel`), `data/strings/rfuel.js`; a row
  «Харчування на старт» under the three goals on the Phase screen opens it (a 4th segment broke goal-names and was 39 px on SE). One decision `ST.food.race` in SYNC_DECISIONS. `dayTargets` now wraps `dayTargetsBase` and
  calls `rfTargets`: while the goal is on, a cut is held at maintenance from 14 days before to the day after, the 2 days before a start
  over 90 min get 10 g/kg (1 day at 7 for 60–90 min), the race day at least the plan's grams (breakfast + way) or 8 g/kg over 4 h.
  Nothing changes for anyone who does not switch it on. `rf` on the targets says why; `kind` stays one of the old values.
- Agreed with «Узгодити навантаження між усіма видами спорту» (rules.md F1): `load` / `race` are these days; FUEL keeps its kinds.
- Open: the diary pieces count as carbohydrate only (4 kcal/g); a kit food picked from the food base would bring its own macros.
  Sweat rate by weighing before/after is not measured yet (fluid is the person's own 400–800 ml).
- Test: `test/race-fuel.test.js`; seed `test/race-fuel-seed.js` in the lints and reads-dont-write.
