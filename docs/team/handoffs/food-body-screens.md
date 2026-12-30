# 🎨D Food and Body screens (zone `foodui`) — handoff

The history of this area before Claude Code is in `food-design-d.md`.

## State (22 Dec 2026) — each drink drawn as what it is
- Ivan, 22 Dec: «Battery Original вони показують як кава. А це енергетик… Якщо це щось інше, це повинно бути значок інше».
  The card took the icon from where the caffeine figure came from; a drink with its own figure had no kind and got the cup.
- One answer: `foodPicKind(x)` / `drinkKind(x)` (domain/food-kind.js) — the record's `dk` (from the packet's categories,
  `drinkOfTags`), then the name, then the caffeine for a brand that is also a word ("Hell"). `foodPic` (diary, search,
  favourites) and `drinkIcon` (the caffeine card, its lists, the toast) read it. Unknown = a bottle, never a coffee.
- Nothing new drawn. Old entries have no `dk`: they go by name, nothing is written.
- Test: `test/drink-icons.test.js` (over 100 names), and the strip and the list in `caffeine-card`.
- Open: tea and a latte or black coffee share the mug, as the card's list has had it since 20 Dec.

## State (22 Dec 2026) — the diary: one lit meal, the line of now, a whole meal moves (PR 366)
- Released on Ivan's yes of 22 Dec, passed on by the coordinator (pictures diary7, dark and light). Three redesigns
  before it were refused: «Ти не повинен був змінювати дизайн щоденника і логіку додавання». The hours, cards, ticks and
  buttons stay as they were.
- More space and a larger head; the switch larger, its choice a fill of the food hue. The strip of meals above the hours
  (21 Dec, below) is gone («навіщо тоді дублювати?»): each meal's + and New meal are under By meal. The colour key says
  «Кольори».
- A folded run reads «Додати між 09:00 і 14:00»; a tap opens the hours as before.
- `.lit` marks one card (`litBlock`): last touched while the present stays in the same meal, else today's meal of now, else
  the last with food; another day none. Never stored. Food from "Fill the rest of the day" does not move it.
- `nowPos` / `nowPaint`: the line of now at its minute, stepped each minute in the drawing that is there.
- Hold a meal's name, time or buttons (`mealDrag`) and it moves whole to the start of an hour, or joins the meal it is
  dropped on; Undo in the toast. `hourBlocks` (domain/food.js) is the one answer to which foods stand at an hour.
- Open: CLAUDE.md's Design line on area hues needs its exception for `.lit` (left to the coordinator). Not tried on a real
  iPhone. Tests: food-block-move, food-diary-strip.

## State (22 Dec 2026) — a drink of one's own, the caffeine card's strip, cola and energy rows
- Ivan, 22 Dec: «еспресо з 200 грам апельсинового соку, це виходить Bumblebee… щоб тобі додавався і як останнє, що ти
  пив в кофеїн»; «Тут в тебе три варіанти, і вони всі дуже обрізають текст. Я би краще зробив би один, може півтора
  варіанти. І зробив би це слайдером всередині»; «Кола… zero чи regular… може Pepsi… через слеш… Energy drink… small, large».
- One rule for what a dish carries: `partsNut` (domain/nutrients.js) — a part's own figure, else for caffeine the typical
  one, else unknown. What is missing is listed in `nutGap` (dish and entry), so a sum is "at least", never a silent whole.
  Dishes and entries from before are worked out on read (`dishNutOf`, `cafOfEntry`), nothing is written.
- `openDrink()` = the dish builder with `RC.drink`: millilitres, drinks first in the picker, no cooked weight, glasses.
  Entered from Own → Own drink and Add caffeine → My drinks. A drink is a `food.custom` record with `drink:1`.
- `cafQuickList()`: up to 8, a new own drink first on its day, then by how often in 60 days, the last one always in.
- Pepsi Max / Zero is 12 mg per 100 ml (was counted as cola, 10): it differs by country, S240. Regular Pepsi shares cola's row.
- A drink adds nothing to the Water tracker: no food does, by the app's existing rule.
- Tests: `caffeine-day` (each checked with its defect put back), `caffeine-card` (the strip on three widths, the whole
  Bumblebee way by taps), `sync`, `state-persists`; lint screens `drink` (layout) and `own drink` (sweep).
- Open: the makers' pages and USDA could not be opened from the session (search extracts only, S240–S241).

## State (22 Dec 2026) — Check-in is where the person enters figures
- Ivan, 22 Dec: «є чек-ін… що вона робить?… Чек-ін — це щось, куди ти вводиш
  дані», and «час помірятись, час зважитись, час додати фото. Їжу туди додавати не дуже логічно». He said yes to the
  pictures, and to the separate Measurements tile leaving the Today strip (the tape is inside Check-in).
- Built: `viewCheckin` / `ckDoneView` (screen-checkin.js, route `checkin`), `domain/checkin.js` (weight due 4 days
  after the last one, S212; a skip is a plain setting `ckSkipW/M/P`, so it is stamped and synced), `msDueAfter`,
  `tapeDue`, `photoDue` in screen-body.js: tape and photos on their own dates. `msDue()` — the badge, the card «Час
  замірів», the reminder — is still one round: either of the two answers it, or both put off. Flows are the old ones
  (`addBW`, `msSheet`, `bpCam`). The card, the banner and the `measure` notification open the check-in.
- `msStarted()` read weigh-ins by `d`, the state writes `date`: a person who only weighed in never got a round. Fixed.
- Tests: `test/checkin-screen.test.js`; Health order test is nine tiles; the badge test's tap opens the check-in.
- Second PR, «Аналіз тижня»: the old sheet is the screen `weekAn` (ui/screen-week-an.js, strings `week-an.js`), its
  card `weekAnCard()` stands on top of Strategy in place of the check-in shortcut tile; Food's card says «Нові цілі
  готові» only when accepting would change the targets (`weekAnReady`), else what it was measured from. With too little
  data: `modelReadiness()` as two bars, the earliest day, «Записати вагу» (the check-in) and «Додати їжу».
  `checkInAccept` / `skipCheckIn` / `rcCkWait` keep their domain calls; they go Back instead of closing a sheet. Every
  text that meant the analysis says so (food, coach, weekly, body strings). Tests: `test/week-analysis.test.js`.
- Open: the row «Аналіз тижня» at the foot of Food › Diary › Analytics, once the slider of that block is on main
  (`uiRow` → `weekAnOpen()`). `foodState().lastCheckIn` / `checkins` keep their names: they are the stored analysis dates.

## State (22 Dec 2026) — Add food: basic foods as sliders, drawn groups, the person's own order
- Ivan, 22 Dec: «ці базові продукти… мають бути слайдером. От, і вони повинні бути розбитись за категоріями»; of the
  pictures: «Великі картки ні, точно», «твоє часте… треба змінити неймінг», «затиснувши іконку, пересунути її вправо чи
  вліво, щоб вона могла налаштувати сама собі послідовність», eggs: «може його закинути в якусь наявну категорію».
- Built: `domain/food-basic.js` (groups, portions, order; `BASIC_GROUPS`, `basicOften`, `basicKeys`, `basicOrder`,
  `BASIC_RUNS`) and `ui/basic-foods.js` (`bzBlock`): one slim row Frequent, a strip of drawn groups
  (`data/basic-art.js`), in Drinks a line of runs (coffee, tea, juice, milk…), then two rows of foods. A tap takes a food with its
  usual portion (last eaten amount, else the household unit); the bar at the bottom (`searchDef` hook `foot()`,
  screen-search.js) sets amounts and adds all at once, one Undo. Frequent is what was eaten most in 60 days; it stands above
  the groups whatever group is open, and is not drawn with no history. On a small phone the block moves up when the bar comes. Drinks read `CAF_DRINKS`, so caffeine is counted.
- Order: `ST.settings.basicOrder` (SYNC_PICKS, [] = usual). The Health strip's hold and drag took a second strip:
  `data-hthold`, `data-htile` on what moves, `data-htdrop` the function given the order (screen-health.js). The same
  order by arrows, and the way back to the usual one, in `bzOrderSheet()` (the dots beside the title).
- Gone with it: the text pills. Their `foodCat` replaced the whole result area, so typing after a pill found no local
  food. Renames are in `test/ui-inventory.renames.json`.
- Tests: `test/basic-foods.test.js`, rows in state-persists, sync-picks, layout-lint (`foodBasics`), sweep.
- Ivan, 22 Dec, of the pictures: no outlines (white ones «виглядають кончено»), a group is several foods and not one,
  drinks grouped, variant 1's layout with drawn groups. Potatoes stand in Vegetables, eggs in Dairy & eggs.
- My dishes is one folded line (`dishBox()`, screen-food.js; Ivan, 22 Dec: «my dishes, це повинно бути прям по кліку лише»);
  with none saved its tap opens a new dish. The hint line about making one is gone by his word.
- The chosen group is outlined, 2 px in the text colour (Ivan, 22 Dec, of the shipped picture: «Давай білим обведенням
  фрукти, бо не дуже зрозуміло, що обрано»), though the coloured outlines before it were refused.
- New foods from USDA SR28: mandarin (medium 88 g), kefir (cup 243 g), herbal tea, sparkling water. The rows and the
  portions were read from an SR28 copy and SR mirrors, not from the April 2018 file the fixture is cut from.
- Open: the soft fill of the chosen group and of a picked food is in the food hue, which CLAUDE.md allows no surface;
  Ivan approved the picture on 22 Dec («можна випускати»), and the line in CLAUDE.md is still to be written. Matcha has no USDA row, so none was added. Foods with no household
  unit in USDA start at 100 g.

## State (21 Dec 2026) — Diary › By hour: the meals as one strip, the colour key first (Ivan's variant B)
- Ivan, 21 Dec, his screenshot of the block under By hour / By meal circled: «він займає дуже багато місця… можна
  зробити слайдером… І оці штуки around training on the meal plan, before sleep теж треба якось взяти». It was
  245 px (legend over two lines, an underlined Set up, five pills over three rows). Three variants as pictures
  (scratchpad `diary-hour/`); he picked B: «Ну, B, напевно.»
- Built: `mealStrip(groups,win)` (screen-food.js) — one `.hstrip.fmstrip` of 104×52 tiles (name over time, then New
  meal); with the windows on it opens with `.fmkey`, three bars in the rail's colours, which opens `mealKeySheet()`:
  the three meanings beside their rail colour (uiList) and Set up → `mealSheet()`. `mealLegend()` and the `.wlegend`
  / `.wkey` CSS are gone; By meal keeps `mealPills()` as it was. New key `food.winKey`. 74 px on SE / 13 / Pro Max.
- Tests: `test/food-diary-strip.test.js` ("Diary by-hour legend and meal chips took 245px…": under 90 px, every meal
  tile adds to its meal, New meal reachable by a swipe, the key's colours are the rail's, Set up opens the hours;
  the old block put back turns 6 of 7 red). Lint: `food-windows` (layout-lint, root `.fmstrip`), sheet
  `food colours` (sweep.js, so layout-lint sheets / a11y / inventory), reads-dont-write draws both.
- Open: the meanings sheet has no back link to `mealSheet` (Set up replaces it; pulling down closes); scrim-sweep
  sheets flaked here under load 80+ (blur still on, sheets of every area) — not reproduced alone.

## State (20 Dec 2026) — «Доповнити продукт» completes the food; the day card's gap
- Bug: on a past day out of the totals because a food has no carbs/protein/fat, «Доповнити продукт» (`dayCleanCard`)
  opened `editEntry` — amount, day, time only. It now opens `foodFixOpen(id)`: the `foodedit` route with `fix:1`
  (no new route in app.js, Back returns to the day), `viewFoodFix` draws the food per 100 g with the known values
  and the missing ones marked (`nfmark`, aria-invalid). `fcSave` writes the person's own copy to `ST.food.custom`
  (found first by its code next time) and the entry's `per` with `at`. Nothing shared. Draft `fc:<id>`.
  Test: `test/food-complete-product.test.js` (editEntry put back turned it red). Ivan's later idea — a fix shared
  once 2–3 people agree, AI estimates from similar products — is NOT built (he said stop new features).
- Ivan, 20 Dec, of «Схоже, день записано не повністю»: «не повинна кнопка… приліплюватися до тексту». The card's
  text block and buttons are one `uiStack` (12 px). layout-lint's `tight` rule would catch it, but none of its
  screens draws a past day out of the totals; `test/food-card-gap.test.js` covers both states of the card (the old
  markup put back: 0 px, red). Swept Food today/past, Body, Water, Day, Phase, bpCmp, bpSort, the portion: no other
  button on its text in this zone.
- Open: the completion screen is not in layout-lint/a11y-lint's screen lists (checked by hand: no sideways scroll,
  nothing past the edge, no tap under 44 px, iPhone 13 only).

## State (20 Dec 2026) — the food search: the field first (Ivan's variant C)
- Ivan, 20 Dec: «На цьому екрані я постійно тикаю на "Створити страву" замість того щоб знайти продукт. Пошук
  продуктів взагалі трохи як схований, заблюрений вгорі…». Three variants as pictures (A tiles + Own choice, B one
  merged creator, C barcode in the field + one row); he picked C: «Сі давай».
- Built: the shared search field (`.srch .searchbox`, index.html) is 52 px on its own surface with a hairline, the
  placeholder at `--fg-2` (was `--ph` on `--ctl`, 4.6:1), the magnifier in `--acc`, a ring in `--fg` with the focus;
  every search has it (exercises, friends, location). screen-search.js (interface zone, coordinator's ticket) gained
  `focus` (caret in the field on open, inside the tap), `tool` (a button in the ✕'s slot while the field is empty —
  the food search's barcode), placeholder/title as functions, and a drag on the list lowers the keyboard.
- Food search head: `.fways` Label · Enter code · Own; Own is `foodOwnSheet()` (Own food → newFoodSheet, Own dish →
  openRecipe). The wide "Create a dish" row is gone from the list (renames.json: → `sheet:food own|button|Own dish`,
  Ivan's yes); My dishes shows an empty line pointing to Own. The literals of the head and foodHome moved to keys.
- Tests: `test/food-search-field-first.test.js` (the name is what he hit; focus off and the row put back each turn
  it red), `test/food-own-dish.test.js` (Own → Own dish → a dish saved, 130 kcal/100 g by hand; the Own dish row
  taken out turns it red). food-dish / food-recipe now reach the dish through Own.
- Open: on a 320 px phone (not in the lint) the uk row is 22 px wider than the screen; the focus-on-open keyboard
  is checked in Chromium, not on a real iPhone.

## State (15 Dec 2026) — the mannequin on the body photo tiles
- Ivan, 15 Dec, of the measurements sheet: «Немає маникена тут. Я писав про це давно». The empty Front / Side / Back
  photo tiles (`bpSlots`, ui/screen-body.js) and the camera's pose tip (ui/screen-bphoto.js) showed stick icons; they
  now show the app's mannequin through `bpMan(pose)`: front and back are the exercise thumbnails' one shared sprite
  (`mtSprite()`, a `<use>` per picture, nothing lit), framed in the body map's own box (`bodySpan`/`bodyScale`).
- Side: the body map has no profile. The figure is Ivan's own upload (15 Dec, «я ж скидав збоку»): background rect
  dropped, the gradient folded into the silhouette tone, coordinates to a tenth, in `BP_SIDE` / `BP_SIDE_BOX`
  (screen-bphoto.js), mirrored to face right («кул, але відзеркаль його, він має дивитись вправо») by a wrapper
  matrix about its own middle. `bpManSide(true)` (silhouette alone) is also the camera viewfinder's side guide;
  `bpSilSvg` is now only the fallback when the body map is missing.
- Greys: `.bpman` in index.html, the thumbnails' two tones mixed from the surface it stands on; 66% of a tile, 44px in
  the tip. Ivan saw the renders and said yes («Викладати?» — «Так»).
- Test: `test/body-photos.test.js` "no mannequin on the empty photo tiles — each tile shows the mannequin of its pose"
  (the stick icon put back turned it red, 2 cases).
- Open: the side figure is male for a female profile too (not rendered); the 44px side tip is thin but reads.

## State (14 Dec 2026)
- Opening the app after it was closed on Add food (Ivan, 14 Dec: «Коли входжу в апку, у мене висить така хрінь» — an
  "Add food" title over nothing). Cause: `viewPortion` kept its food and choices only in `PF`/`PFST`, lost when iOS
  stops the app; core/resume.js puts the stack back and the page drew `uiScreen({title:'Додати їжу',body:''})`.
  Fix: `openPortion` goes `go('portion',{f,st:PFST})` (PFST is the same object the page edits, so `saveUI` keeps it
  as it is when hidden); `pfRestore()` draws it again from the entry. A record with no food (kept before the fix)
  drops the `portion|search` levels and draws what is under (`navDropDead`). Same for New meal (`mealedit`, `{me:ME}`,
  `meRestore`, the form draft refills). Test `test/food-resume.test.js` (7 cases, each of three defects put back
  turned it red).
- Open, other zones: `newEx` (training, NX) draws a blank page after a restart; `garmin` (import) stays on its
  spinner (GSTAT null, `garminLoad` only runs from `garminOpen`).
- Changing a dish after a restart (coordinator's ticket after #62): `recipe` came back as an empty "New dish" (RC was
  the default) and its Save would have made a second dish. Every open now goes through `rcGo()` →
  `go('recipe',{rc:RC})`; RC is the object every edit changes, so saveUI keeps it. `rcRestore()` takes it back on
  the draw and in `rcPut` (an ingredient picked across a restart, stack recipe>search>portion); an old record falls
  back to the `rc` draft. Test `test/food-dish-resume.test.js` (5 cases; three defects put back each turned it red).
  Still open: a dish photo picked and not yet saved lives in memory only (RC.pic) and is gone after a restart.

- Food page: when a food is eaten (Ivan, 14 Dec: «Намає вибору додати у сніданок чи вечерю чи щось інше. Лише на
  зараз. Було б гарно по кліку обирати.» — «по кліку на той час повинна бути вибірка. Чи на зараз, чи на якийсь інший
  час, чи у сніданок, вечерю, обід, чи та інший прийом.»; on the P2 pictures: «гарно»).
  Built as layout P2; shipped as PR #48 (main 8a3c5a59).
  - `viewPortion` (ui/screen-food.js): under the name one grouped list (`uiList`/`uiRow`): Time (clock, the choice in
    bold, chevron; `#pf_t`, named "Time") and Full composition (`#pf_fc`: the pad goes, the folded section opens).
  - `pfWhenSheet()` — the one sheet "When": Now (ticked by default), the day's meals (`dayMeals(foodDay())`, each at its
    first entry's time, else its own — moveFood's rule), New meal (`mealEdit(null)`; `pfWhenSheet` is in
    `SHEET_RETURN`, so its Back comes back to the sheet), Another time › (the same sheet: "‹ When", the house wheels,
    Done).
  - The choice is `PFST.w` / `PFST.mid` / `PFST.t`; `savePortion` stores `mid: PFST.mid`. Another time stores no meal
    (mid null); the row then names the meal the diary will show it in (`mealOfEntry`, read only): "Dinner · 20:15".
    Add said "Add at {time}" until option A (below); now it says "Add" and the Time row carries the time.
  - From a meal's own "+ Add" that meal is chosen; its time is still the one "+ Add" always gave (the meal's LAST
    entry, `addToMeal`/`pickTime`).
  - Strings `food.whenTitle/whenNow/whenMeals/whenOther/whenDone/whenShown`; CSS `.pfgrp`, `.pfwhen`, `.pfwrow`,
    `.pftick`, `.pfwsh` in index.html.
  - Tests: `test/food-when.test.js` (new, 9 cases; each defect put back turned it red), `food-page.test.js` and the
    `state-persists` row set the time through the sheet. Inventory: renames `portion|time|Time` → `portion|button|Time`
    (and portion-full) with Ivan's yes of 14 Dec; two lint sheets `sheet:food when`, `sheet:food when time`;
    `pfWhenSheet` placed in docs/redesign/ia.md § 9.

- Food page bar, option A (Ivan, 14 Dec: «Надто багато всього.» → picked A; «При свайпі має згортатись клавіатура, щоб
  бачити весь екран. Так як в макрофактор»; on the final pictures «Гарно. Мені подобається все крім локації =?? Гр»,
  then V1 of the grams: «Це крута реалізація, публікуй»). Shipped from branch `foodui-bar`.
  - One line in the bar: the amount field, the unit at its end (`#pf_ub`, "serving ⌄", aria "Unit: serving (140 g)")
    opening `pfUnitSheet()` (every unit, ticked; `pfUnitPick(i)`); the grams dim inside that button after the unit,
    "serving · 140 g" (`#pf_geq`, `pfGeq`, key `food.geqIn`; empty and hidden for g/ml; V1, Ivan 14 Dec), and "Add".
    The unit chips are gone from the page; every unit is in the sheet. Picking a unit keeps `pfUnit`'s rule (1 of a
    unit, 100 g/ml).
  - A shop's serving says its grams the language's way: `unitShown()` ("140g" → "140 g" / "140 г").
  - Swipe: kit.js `padDragBind()` (bound by `padOpen`, for every pad screen): a vertical drag of the page, not of the
    pad, the bar or a sheet, takes the pad down with the finger and closes it on release; the field keeps its text; a
    pull at the top does not reopen it, a tap on the field does. kit `padFor` lets a button inside `.fdamt` keep its tap.
  - With the pad away the tab bar stays hidden on this screen (`html:has(.k-bar .pfslim)`) and the bar sits on the
    home-indicator inset.
  - Full composition (Ivan, 14 Dec: «Має бути відкритим по дефолту завжди»): open every time the page opens; folding
    lasts for the visit (`PFST.nutShut`, never stored). The row goes to the section and puts the pad away, never folds
    it. The DRI note moved behind the (i) on the section title (`pfDriInfo`, keys `food.driInfo/driTitle/driBody`).
  - Tests: `test/food-bar.test.js` (new), food-page (regression "full composition is closed when the food opens"),
    number-pad, pages, food-card-steady, food-unit-shown, food-when updated. Inventory: renames "Add at #" → "Add"
    (portion, portion-full) and `portion-full|button|serving (#g)` → `sheet:food unit pack|button|serving (# g)`, with
    Ivan's yes of 14 Dec («Гарно. Мені подобається все…»); lint sheets `sheet:food unit`, `sheet:food unit pack`,
    `sheet:food dri`; ia.md § 9.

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

- Water gear screen: settings only, plus the drop and the blue capsule (Ivan, 14 Dec, of the entries list and the
  week's rings on the gear screen: «Хєрня яка. Прибери все що не є налаштуваннями»; then «І додай краплю біля тексту,
  і зроби прогрес бар синім. Це про воду»). Committed in a worktree, NOT shipped: Ivan sees the pictures first.
  - The `water` screen holds Settings only: units, goal and its hints, Glass/Bottle amounts, switch off, Save.
    Gone from it: the Entries list (with the legacy "Logged before entries were kept" row and each entry's trash),
    "Add another amount" (`waterCustom` and its chips sheet), "This week" rings and the Avg line (`waterWeekHtml`).
    ST.water (`log`, `ent`) is untouched; `waterSummary`/`waterWeek` stay in domain/water.js, drawn nowhere now.
    `docs/redesign/ia.md` § 9 row 7 updated.
  - The card: a decorative drop (`icon('drop')`, `.wdrop`) before the title; the capsule fill is `--water`
    (dark #3590f0, light #1a6fd8; ≥3:1 against the track in both, the gradient's faded bottom included). `--wdf`,
    used only by the removed rings, became `--water`.
  - Ivan approved it with one change (14 Dec: «По воді все ок, крім кнопки вимкнути трекер. Має бути як в
    налаштуваннях»): the centred "Switch the tracker off" button is the app's settings switch row (`switchRow`,
    ui/shell.js) "Water tracker" in a `card setcard`. Off asks first (the same confirmSheet), on switches back at
    once (`waterOnS`). Rename recorded in ui-inventory; a state-persists row and a water-entries case (with a reload).
  - `test/ui-inventory.test.js` now accepts a removal: `{from, removed:true, allowed:"дозвіл Івана, <date>", why}` in
    `ui-inventory.renames.json`; the 9 water keys are recorded that way. Baseline and map rows kept.

- Food search, + on a recent food keeps the list where it was (Ivan, 14 Dec: «щоб екран не перекидав користувача
  доверху, а залишав там само, даючи можливість додати плюсиком кілька позицій»). Two causes: `quickFood` calls
  `render()`, which rebuilt the search's own scroller `#sres` at scrollTop 0 (render kept only the page's offset), and
  `addFood` puts the food first in `ST.food.recent`, so the rows moved under the finger.
  - `searchKeep()` (ui/screen-search.js, zone interface) + two lines in `render()` (app.js, zone interface): a redraw
    of the same open search at the same stack depth puts `#sres` back where it was — every search kind gets it.
  - `recentShown()` / `FRECO` (ui/screen-food.js): the recents keep the order they had when the search opened; a row
    shows its current record; foods new to the list come after. Reset by `addFoodSheet()` and `rcAdd()`.
  - Test: `test/food-search-plus-stays.test.js` (real wheel scroll, three real taps; each defect put back turns it red).

- Food page, Ivan's recording of 14 Dec (English, light): «1. Трошки лагає. 2. Грами не влазять в поле. 3. Не плавно
  працює анімація».
  - (2) fixed: the grams after the unit ("serving · 100 g") lost the tail of the "g" — `.pfusfx .pfg` had line-height 1
    and inherited `overflow:hidden` from `.pfusfx span`; Chromium cut 1 px, iOS the whole descender. `.pfg` is
    `flex:none` and never ellipsizes, so it is `overflow:visible` now. Test `test/food-bar-grams-whole.test.js` (glyph
    ink vs every clipping box, SE/13/Pro Max, en/uk; the defect put back: 6 red).
  - (3) and the strip under the field shipped 15 Dec after Ivan's «Ок» on the pictures (PR "Food card: the Add bar moves
    with the number pad…"): `padBarMove` in kit.js moves the bar by transform in step with the pad (open, tap, drag
    away); `html.pad{--safe-b:0px}` in index.html. Test `test/food-pad-bar-step.test.js` (@serial; each defect put back:
    6 red). What follows is the finding as it was:
  - (3) found, not shipped (kit.js is zone design): the pad rises 180 ms from below while the bar jumps at once to
    `--padh` — up to 248 px of the page shows between them; on a drag release `--padh` drops to 0 at once and the pad
    slides down OVER the bar (overlap up to 158 px). A prototype (`padBarMove` in kit.js: the bar animated by transform
    in step with the pad) gives 0 px every frame. Awaits the coordinator / zone design and Ivan's yes.
  - Strip under the field with the pad up: `html.pad` keeps `--safe-b` (34 pt on iPhone), so the bar keeps room for the
    home indicator while standing on the pad — field to pad 46 pt instead of 12 (the recording: 45). Fix
    `html.pad{--safe-b:0px}` (index.html) proposed with pictures; not shipped (a look change).
  - (1) measured at 4× CPU in Chromium: open 71 ms sync (kitFit's forced layout 34 ms of it, twice: render and
    padOpen), a key 35–45 ms task, no render per key, no long task while scrolling or dragging, the only effects two
    1–2 px box-shadows, no filter or backdrop-filter. The visible lag is the 3.5 s empty search on Back (another
    session) and the bar/pad out of step above.

- Food page, Ivan's second recording of 14 Dec (no keyboard): «Досі дрижить, і великий простір знизу, коли доскролив
  вниз». Fixed: the body kept a fixed `padding-bottom: tab-h + inset` (80 pt on his iPhone: 56 + max(8, 34 − 12)) for
  a tab bar this screen hides; the bar is sticky, so in the page's last 80 pt it left the bottom edge and rode up (a
  flick: 759 → 682 pt in two frames), and at the end it stood 80 pt up over an empty band. The body now keeps
  `var(--nav-h)` — the same value wherever the tab bar shows, 0 where a screen hides it. The food page's
  `html:has(… .pfslim)` rules now look only at the live page (`#view`): the page sliding away on Back is still in the
  DOM (`main.nt-ghost`), and with the new body rule it took the parent's room away (nav-back: back to 11 px, left at 75). Test
  `test/food-bar-still.test.js` (every frame of a scroll to the end and back, every 7 px, the end; SE/13/Pro Max,
  en/uk, composition open and folded; the defect put back: 24 red).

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
- `waterSummary()` and `waterWeek()` (domain/water.js, zone nutrition) are now drawn nowhere; their owner decides
  whether they stay (rule E: the week's average is no longer shown anywhere).
- Two times for one meal: the When sheet lists a meal at its FIRST entry's time (moveFood), while opening from the
  meal's "+ Add" uses its LAST entry's time (existing `addToMeal`). Changing "+ Add" is a logic change: ask Ivan.
- layout-lint's `tight` rule does not know the bottom bar covers the page: with the pad up a paragraph lying behind the
  bar within 8 px of its field is flagged (it happened with the two-line bar: the ratio line 7 px under the amount
  field on Pro Max). V1's one-line bar covers it and the lint is green; a change to the rule was refused as weakening
  a check. If it fires again on this screen, it is that geometry, not spacing.
- Sodium's bar is the minerals group colour (`var(--pink,#f472b6)`; `--pink` and `--violet` are not defined tokens, so
  the fallbacks draw). There is no over-100 % rule in `pfMore` — nothing turns a nutrient warn/bad. Not changed: a new
  rule for upper limits (sodium's 2300 mg is a reduction target) is a logic change for Ivan.
- The DICT line of the DRI note is still in data/i18n.js (shared file); the screen no longer uses it.
- The old `pfTime()` handler is gone (its `<input type=time>` became the Time row).
- `ui/pulse-ui.js` (zone interface): the push quick-add still toasts a Ukrainian literal and scrolls to `.wrow`,
  which no longer exists; it should use `waterTap`-style text keys and `#wcard`.
- The entry rows show both their own trash and, while swiped, the swipe's red action (the shared swipe-row look).

## Hashes
- Food bar still on the bottom edge («Досі дрижить, і великий простір знизу»): the PR titled "Food page: the Add bar stays on the bottom edge…" (14 Dec).
- Food bar grams whole («Грами не влазять в поле»): see the PR titled "Food bar: the grams after the unit are drawn whole…" (14 Dec).
- Water option A: the PR titled "Water: option A — one figure, one capsule…" (14 Dec).
- Food bar option A + V1 grams + full composition open: PR #51 (14 Dec).

## Food › Analytics opened (22 Dec)
- Ivan: «оці плитки треба зробити слайдером, раз, а по-друге, щоб вони відкривалися по кліку на них.» The four tiles are
  one strip (`#anstrip`, an `.hstrip`) and each opens `foodAn` {k: exp | trend | bal | goal} — `ui/screen-food-an.js`,
  words in `strings/food-an.js`, test `food-analytics-open.test.js`.
- `anRead(ck)` is the one reading for a tile and its screen; the period switch (`foodan.<k>` in `viewOf`) moves only the
  chart. One weigh-in alone no longer draws a trend figure.
- `render()` now keeps the sideways place of a level's strips while a screen lies over it (`STRIPX`, app.js).
- Open, for Ivan: the two Habits tiles are not buttons. Weigh-in could open the Weight trend screen, Food logging a list
  of the missed days with a way to fill each.

## 26 Dec — CI issue #627 on 57f102ed

The touch test read a missing drop target before releasing the gesture. Run timing-sensitive touches alone and wait for the 10:00 target before checking its label. All 16 checks pass locally. No diary code changed. Check the full main run after merge.

## 27 Dec — the phase screen (Food → Strategy → Goal)
- Ivan: «взагалі не зрозуміло, що в мене зараз активовано… воно показує, скільки тобі лишилося, на якому ти етапі, як ти гарно
  чи погано слідуєш цьому плану… програма запитує, чи ти хочеш дійсно змінити ціль». He said yes to the picture on 27 Dec.
- The switch stands on top; under it one card: the goal in force (`phaseNowCard`) or another one only looked at
  (`phaseLookCard`). `phasePath` draws the chosen pace as a corridor and the weight trend in it. Every figure is the engine's.
- The pace is the kit's step slider with the names under it; long notes are behind the (i); the one button at the bottom is there
  only when something differs. Back is pinned (`.k-screen:has(.phs)>.k-head`): scrolled by 23 px, half the arrow was cut off.
- A goal changed here now takes the calories step by step (`rampStart`), as its question always promised. Before, the whole jump
  came at once. Test: `phase-screen.test.js`. Not tried on a real iPhone.

## 28 Dec — Food says one thing (faults from the clutter review)
- Water card on another day: the date stands in the card's head, not on the figure's row, where it ran over the amount.
- Strategy › Today: with the week analysis ready it says so (`food.originCk`) instead of "the model starts once…".
- `lastWeighIn()` (domain/training.js) is the newest weigh-in by date; the meal cards and `mealAdvice` took the oldest.
- Energy balance: the diary's slide reads `anRead(ck)`, the Analytics tile's own reading, and names its days. Merging the
  two is still Ivan's to decide.
- 768 beside 769 kcal is not a fault: 768 was one hour, 769 the meal with a 1 kcal espresso an hour later.
- Tests: `water-day-date.test.js`, `food-one-answer.test.js`.

## 30 Dec — AI finds any food (photo, voice, text, search)
- Ivan: «коли я фоткаю якісь роли чи булочку чи biff wok та інше. Воно не знаходить нічого», «Має розуміти все і меню і
  продукти», «Можна уточнювати питаннями», «Щоб … мінімізувати помилки та зробити зручний ui шлях», «І швидкий».
- `worker/meal.js` asks for the name, grams, figures per 100 g, ingredients and at most two questions; one bad entry no longer
  drops the whole answer. A menu or a receipt comes back as `menu`, and the dish picked goes on as words. A pack's own table is copied.
- `domain/food-guess.js`: the app's list first, then the dish by its ingredients, then AI's figures. `guessHard` says when
  the cheaper model is not enough, `guessAhead` when that is known before asking; `sayBest` in `ui/screen-say.js` runs it.
- Tests: `food-guess`, `food-any-screen`, `worker-meal`, `food-say-screen`. Claude's replies in them are made up in the shape
  the API gives: it has not been measured on real weighed plates yet.
- A brand AI read or heard is looked up in the shops' list (`guessShop`, 2.5 s at most); a dish eaten before is offered with
  its last grams (`guessUsual`), never taken without a tap.
- The start (`viewSay`) and the search keep their look: Ivan refused a gallery tile there, the gallery is in the camera.
- Open: 20–30 weighed plates from Ivan, to measure the real error.
