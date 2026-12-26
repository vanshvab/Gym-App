# Health and More screens — handoff

## Моє тіло (Іван, 25 грудня, v2)

З «Інше» і з налаштування програми відкривається `myBody`. У першому запуску сюди веде рядок про травми.
`bodyAreas` дублює дотик до фігури для клавіатури й читача екрана. У `bodyPlace` лишилися рівень, слова лікаря, окремі вправи та видалення. У `bodyRoutine` можна додати або видалити подію для розрахунку калорій.
Сторона є лише в `limb`. На фігурі біль показано з обох боків. Див. `test/gym-body.test.js`.

## State (22 Dec): Friends and «Bring a friend» on More

Ivan chose variant 2 of the Friends pictures. `ui/more-friends.js` (`frTop()`, called by `viewMe()`):
- Ivan, 25 Dec: «Bring a friend» → `bringOpen()` in the signed-in header. Admin moved to Settings. Only «Partner programme» above the Friends
  card: up to four faces, the latest friend's workout (`postOpen`), the first request with Accept (`frAccept`), «Friend
  requests» with the count when there are more. No friends: three reasons and the invitation on the card itself.
- Data: GET friends and GET feed, the routes Friends already reads, kept in `CREWDATA`, at most once a minute; a failure
  is silent and «Needs you» then keeps the requests row (`frShowsAsks`). `CREWDATA` is dropped when the account changes.
- `--friends` is pink; three tiles stand in one row (`.metiles.three`).
- The partner row still opens the partner programme.
- Tests: `test/more-friends.test.js`; lint screens `more-friends`, `more-nofriends`.

## State (20 Dec): the Today strip is variant C, ordered by the person

Ivan chose variant C of the second round of Today mockups («мені подобається варіант C, він дуже прикольний») and asked
for the order to be his own («можливість налаштовувати порядок блоків, індивідуально під себе… затримати іконку і
перетягнути її на то поле, яке тобі потрібно»); shipped on «Та все випускаємо.»
- `healthCells()` (ui/screen-health.js) builds up to ten tiles: workout, food, weight, check-in, measurements (only when
  `msIsDue()`), cycle (only with `hasCycle()`), sore, pain, sleep (only with `asksWellbeing()`), photos. Each tile is one
  button running a function that already existed (startDay / openLog / setTab, addAt(null), healthToWeight,
  checkInSheet, msSheet, go('cycle'), soreSheet(1), painSheet, feelSheet, go('bpCam')).
- Order: `ST.settings.todayOrder`, an array of every tile id, hidden ones included (they keep their place). Synced as one
  answer through `SYNC_PICKS` (data/sync.js), not SYNC_FIELDS: syncFlat stamps plain values only. Before any drag, due
  tiles first, then `HT_ORDER`; once set, nothing moves by itself and a due tile shows a small red rounded square
  (`.ht-dot`, radius 2 px like the app's badges, Ivan 20 Dec: not circles).
- Tile ids are the tiles' own (`workout`, `meals`, `weight`, …), never a tab's: test/tabs-registry forbids a list
  of tab ids outside ui/tabs.js, and `train`/`food` tripped it (#214).
- Drag: hold 450 ms (`HT_HOLD`, heavy haptic), drag sideways, auto-scroll at the edges, `htDrop(ids)` saves. Reduce-motion:
  the tile fades, nothing slides. Built in screen-health.js because ui/drag-sort.js is vertical and in the design zone.
- Weight tile: logged today, the change since the weigh-in before («−0,6 кг з 13 груд.», English «… vs 13 Dec» because
  «since» did not fit one line), with a tick; the first weigh-in, «N кг сьогодні»; not logged, the last one and its day.
- Strip gap --sp-3 (12 px; Ivan, 20 Dec: «трошки меншими») and no spacer at the end: scrolled to the end, only the page
  margin follows the last tile («місце на дві плитки. Навіщо?»). A tile snaps with the gap before it
  (scroll-margin-left), the first at the page margin, so no sliver shows at a stop; the end itself may cut a tile.
- Tests: `test/health-today-order.test.js` (real touch through CDP: actions, tap vs swipe vs hold, reload, dot, hidden
  tile, edge scroll, reduce-motion), a row in state-persists, `settings.todayOrder` in sync-picks.

## Decided against (Ivan, 20 Dec)
- Other ways to reorder (VoiceOver actions, a «Змінити порядок» list): no; holding and dragging stays the only way.
- Hiding tiles: no («Просто людина перетягне наперед»).

## Open
- Not tried on a real iPhone (Chrome touch emulation only): long-press callout suppression unverified on iOS Safari.

The Pain tile on Health opens My body, the same screen as the profile tile. Back returns to Health.

## 26 Dec — #623, second CI repair
Run 52012854987 on 72818c57 lost the repeat field before focus while opening the workout editor. The typing sweep now waits for the initial draft read before collecting field ids. All four parts passed locally (117, 113, 112, 112). Verify the Health shortcut and #629 on production after green main.
