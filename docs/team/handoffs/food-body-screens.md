# 🎨D Food and Body screens (zone `foodui`) — handoff

The history of this area before Claude Code is in `food-design-d.md`.

## State (14 Dec 2026)
- Food page: when a food is eaten (Ivan, 14 Dec: «Намає вибору додати у сніданок чи вечерю чи щось інше. Лише на
  зараз. Було б гарно по кліку обирати.» — «по кліку на той час повинна бути вибірка. Чи на зараз, чи на якийсь інший
  час, чи у сніданок, вечерю, обід, чи та інший прийом.»; on the P2 pictures: «гарно»).
  Built as layout P2, committed on branch `worktree-agent-a48c9913c8e47f848` from main ca530c9a, not shipped yet
  (the coordinator ships it).
  - `viewPortion` (ui/screen-food.js): under the name one grouped list (`uiList`/`uiRow`): Time (clock, the choice in
    bold, chevron; `#pf_t`, named "Time") and Full composition (`#pf_fc`: the pad goes, the folded section opens).
  - `pfWhenSheet()` — the one sheet "When": Now (ticked by default), the day's meals (`dayMeals(foodDay())`, each at its
    first entry's time, else its own — moveFood's rule), New meal (`mealEdit(null)`; `pfWhenSheet` is in
    `SHEET_RETURN`, so its Back comes back to the sheet), Another time › (the same sheet: "‹ When", the house wheels,
    Done).
  - The choice is `PFST.w` / `PFST.mid` / `PFST.t`; `savePortion` stores `mid: PFST.mid`. Another time stores no meal
    (mid null); the row then names the meal the diary will show it in (`mealOfEntry`, read only): "Dinner · 20:15".
    Add keeps "Add at {time}".
  - From a meal's own "+ Add" that meal is chosen; its time is still the one "+ Add" always gave (the meal's LAST
    entry, `addToMeal`/`pickTime`).
  - Strings `food.whenTitle/whenNow/whenMeals/whenOther/whenDone/whenShown`; CSS `.pfgrp`, `.pfwhen`, `.pfwrow`,
    `.pftick`, `.pfwsh` in index.html.
  - Tests: `test/food-when.test.js` (new, 9 cases; each defect put back turned it red), `food-page.test.js` and the
    `state-persists` row set the time through the sheet. Inventory: renames `portion|time|Time` → `portion|button|Time`
    (and portion-full) with Ivan's yes of 14 Dec; two lint sheets `sheet:food when`, `sheet:food when time`;
    `pfWhenSheet` placed in docs/redesign/ia.md § 9.

- Water card, option A (Ivan, 14 Dec: «У нас блок з водою надто переповнений»; then «Цей, але з відкатом назад, щоб
    можна мінусувати було воду і налаштовувати»; «Там має бути стрілка назад і 2 варіантіи 250 та 500, які можна
    налаштувати»; «Детальні налаштування по кліку на шестерню»; «А вода» — approved for shipping).
    - Card: title and gear · "1.25 of 2.95 L" (one key, `water.figure`, the number drawn large) and what is left ·
      one capsule (text colour, ok at the goal) · [glass amount] [bottle amount] [back arrow].
    - The capsule grows or shrinks from where it was on a tap (`WATER_FX`, in memory, 700 ms window; static under
      reduce-motion). A tap shows the island with Undo; the arrow shows "−250 ml".
    - Gear → the `water` screen: the open day's entries (trash + swipe, confirm), "Add another amount" (the old
      Custom chips), the week's rings and their line, units (uiSeg), goal with its basis, the two amounts
      (Glass / Bottle), switch the tracker off. Save shows only after a change and writes only changed fields.
  - Data (`domain/water.js`): each tap is an entry `ST.water.ent = [{id, date, ml, t}]`, a record with a tombstone
    (`dropRec('water')`, SYNC_GONE + SYNC_HISTORY). A day's total is `log[d]` (days before entries) + its entries,
    capped at 10 000. `undoWater` takes the newest entry (legacy days: one serving, never below zero) and works after
    a reload. The second amount is `serve2` (default 500, S19), synced per field with the rest of `water`.

## Decisions
- Another time → no meal stored; the page names the diary's meal for it (Ivan approved the recommendation, relayed by
  the coordinator, 14 Dec).
- The food page has no form draft (`uiFormDraft`), so the choice is not kept across a reload of the page itself; it is
  a form value until Add, never a decision.
- Water: moved, nothing removed: Custom → "Add another amount" on the water screen; the week rings and line → the water
  screen; "a rough figure until you weigh in" → under the goal on the water screen; the settings sheet → the screen.
- The water sheet became a screen because it takes typing (it leaves the no-popup-input list).
- The title row is not a tap target; the gear opens the one water screen (history and settings together).

## Open
- Two times for one meal: the When sheet lists a meal at its FIRST entry's time (moveFood), while opening from the
  meal's "+ Add" uses its LAST entry's time (existing `addToMeal`). Changing "+ Add" is a logic change: ask Ivan.
- The Add button says only "Add at {time}", not the meal (no key was asked for; the Time row names it).
- The old `pfTime()` handler is gone (its `<input type=time>` became the Time row).
- `ui/pulse-ui.js` (zone interface): the push quick-add still toasts a Ukrainian literal and scrolls to `.wrow`,
  which no longer exists; it should use `waterTap`-style text keys and `#wcard`.
- The entry rows show both their own trash and, while swiped, the swipe's red action (the shared swipe-row look).

## Hashes
- Water option A: the PR titled "Water: option A — one figure, one capsule…" (14 Dec).
