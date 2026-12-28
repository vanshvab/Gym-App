# The app on a computer — one system of layouts

Ivan, 24 Dec: «всі звичайні сторінки в апці треба переробити для пк. бо це зараз жах в 2 колонки, максимально не зручно.»
Status: the layouts approved by Ivan on 24 Dec, built page by page; Sport is below. The phone (under 768 px) does not change by a pixel.

## 1. What is wrong today (1280, 1440 and 1920 px, both themes, an empty and a full account)

Heights are at 1440 px, full account.

| Page | What is inconvenient |
|---|---|
| Food diary | Two columns of 941 and 2823 px: a hole on the left, the diary itself pushed to the right and down |
| Sport | Two columns with no order: the eye jumps between days, history and weight |
| Workout under way | A 720 px strip, 3128–4200 px tall; rest, last times and the list of exercises are each a tap away |
| Health, Analytics | A phone's strip in the middle, 2843 and 2568 px tall; charts no wider than on a phone |
| Finish of a workout | Up to 5190 px in one strip |
| Exercises, recipes, history, activities, programs, settings, More | A narrow list with empty sides; every detail opens a page and loses the list |
| Program editor, builder | The days stand under one another, so a week is never seen whole |
| Weekly report, statistics, exercise card | One long strip, charts of a phone's width |
| Search, chat | They cover the window, the sidebar included |
| 1920 px | The same as 1440 with wider empty sides |

## 2. Five layouts, and every screen is one of them

| Layout | Where | How |
|---|---|---|
| **List and detail** | Programs, exercises, history, activities, recipes, chat, settings, More | List `--pane-list` (320 px) on the left, the chosen item on the right. The list keeps its scroll, search and filter. The address and Back work as on the phone |
| **Work screen** | Workout under way, food diary, program editor, builder | One main column and a side pane `--pane-side` (340 px) that stays in place while the main column scrolls |
| **Overview** | Health, Sport, Analytics, statistics, weekly report | Twelve columns: the most important on top at full width, then rows of equal height. Reading order is the phone's order, left to right, top to bottom. Never two independent columns |
| **Form or text** | Settings sections, forms, check-in, first run, learning, legal | One column up to 680 px in the middle |
| **Week** | Calendar, days of a program | Seven days, or all days of the program, side by side at full width |

The content is at most 1200 px wide; at 1920 px rows do not stretch, the margins grow. The sidebar stays.

| Width | What happens |
|---|---|
| under 768 | The phone, unchanged |
| 768–1023 | Tab bar below. One column of 720 px; list and detail are two pages; overview in pairs of equal height |
| 1024–1279 | Sidebar. Two panes for list and detail; the work screen's side pane is 300 px |
| from 1280 | Everything above in full |

### Sport, from 1280 px (Ivan, 24 Dec: «Виглядає ок, публікуй»; live since 25 Dec)

All sports, Gym, Bike, Run and Swim are one page, `ui/desk-sport.js`:

1. One top row: the sport, the week (or month, 3 months, year), Build. It stays one row on every width.
2. The week as a board, a card per workout: name, one picture, one line. Drag to another day, or with the keys: a card's menu, then ← →.
3. Under it the chosen workout with the page's only bright button; beside it the muscles and the form; the history as a table that sorts and searches.
4. At the end the program and what is managed: the phone's own cards, moved.

Today's load is written out («load 85»), other days show the number and explain it on hover. A picture shows exactly this
workout: its muscles, its steps, its own line of power or pulse; a guess carries «≈», and what is not known stays empty. The
pages of Sport stand under its name in the sidebar. Other and the sports a person added keep the common layout, and so does
everything under 1280 px. `DKS_ON=false` puts the page of before back.

### The program editor, from 1024 px (Ivan, 25 Dec, of prog-pc-1: «На екрані комп'ютера наче виглядає ок», «Публікуй»)

The route `mesoEdit` is drawn by `ui/desk-prog.js`; under 1024 px it is the phone's page, unchanged.

1. The top: back, «Saved», Undo; the name, «Week 4 of 5, 1 rep to spare», the priority; the weeks.
2. The days as cards with their muscles. A card is dragged into another order; an exercise is dragged onto a card.
3. The chosen day as a table: sets, reps, rest, note are changed in place. Beside it what the week still lacks per muscle
   and the pace; the picker of an exercise opens in the same place.

Every change is saved at once and is one step of Undo (`domain/plan-undo.js`): the plan, the days the logged workouts
belong to and the person's note come back together. A step is taken back only while the plan is as that step left it, so a
change from another tab or device is never undone by accident. What is dragged is also in the «⋯» menu and on the keys
(`?` lists them). The sets per muscle, «still needed» and the pace are the app's own rules (`volZone`, `mevFor`,
`vcAdvice`, `mesoForecast`). A week behind is read only.

## 3. Sheets

- A question, a choice, a short form: a dialog in the middle (as today from 768 px).
- Something about the thing on screen (a food's portion, an exercise's settings, a day's details): a panel at the right
  edge from 1024 px, the page behind it stays in sight. One at a time, never over another, as on the phone.

## 4. Mouse and keyboard

- Hover and a visible focus on everything that can be clicked; Tab follows the reading order, the side pane after the main column.
- Enter saves a set and moves to the next field to fill; Esc closes; `/` opens the page's search; arrows move along a
  list; a number field selects its content on focus, so typing replaces it.
- Everything a swipe does has a button that shows on hover and on focus. Dragging has "move up / down".
- `?` shows the shortcuts. The letters are those of the coach's workspace.

## 5. One system with the coach's and the nutritionist's workspace

`coach-accounts.md` 5.1 uses the same panes, tokens (`--pane-list`, `--pane-side`), widths and shortcuts. The people list
is "list and detail" with a third pane; nothing is built twice. The panes live in the kit (`ui/kit.js`, the desktop block
of `index.html`), screens only say which part goes where.

No screen of this work shows a Pro label, a price or a date (Ivan, 24 Dec: Pro is put away).

## 6. Order of work, one small PR per group

1. The kit: panes, overview grid, side panel; `.dkcols` stays until its last screen has moved.
2. Workout under way, its finish. 3. Food diary, search, portion. 4. Sport and the calendar. 5. Programs, editor, exercises.
6. Health. 7. Analytics, statistics, weekly. 8. History, activities, recipes, chat. 9. Settings, More, forms. 10. `.dkcols` goes.

## 7. Tests

- 1024, 1280, 1440 and 1920 px, both themes, both languages: no sideways scroll, no hole, equal heights in a row.
- A whole task with the keyboard alone: a workout from start to finish; a food found, added and corrected.
- The phone is pixel for pixel the same with the desktop block on and off (`test/desktop.test.js`); every control of the
  phone is on the computer (`test/ui-inventory.test.js` at 1440).
- The start is no slower: nothing extra is loaded or drawn under 768 px, first draw at 1440 within today's budget.

## 8. 28 Dec: proportions, and the check that nothing is lost

Ivan, 28 Dec: «якість таблиці надто маштабовані, якісь нормальні… При цьому без втрати функціоналу. Постав перевірку на це».

- A chart keeps a phone's type and line: its words are drawn at most 1.15× their size, its lines don't thicken
  (`deskFitCharts` in `ui/desktop.js`, `svg.dkfit` in the desktop block). Before: 20–25 px axis labels at 1440 on
  about 30 screens. `test/desk-fit.test.js`.
- The workout's set table: the weight and the reps keep a number's width side by side, last time's numbers take the rest;
  the side column shows a scroll bar under the pointer, «Add exercise» no longer sits unreachable under the window's edge.
- `test/desk-nothing-lost.js` (run as `desk-nothing-lost-1024|1440|1920.test.js`): every screen of the sweep (≈230) at 390 against 1024, 1440 and 1920: every control
  the phone shows must be visible on the computer as many times. On 28 Dec nothing was lost anywhere.
- Still open from section 6: groups 7–9 (Analytics/stats/weekly as an overview; history, activities, recipes, chat and
  settings/More as list and detail) are a 720 px strip today.
- List and detail, first place: Settings (Ivan, 28 Dec, of the picture: «гарно робимо так»). `deskLd` in `ui/desktop.js`,
  places in `DESK_LD` (root screen, list, its sections, the row of each). From 1024 px; a row swaps the open section, so
  Back is one step; `test/desk-list-detail.test.js`. Activities joined it the same day (acts → act).
- Recipes (Ivan, 28 Dec, of the picture: «Попереднє питання так»): the Food tab's catalogue (or the `recipes` route) on the
  left, its strips laid as cards up to three abreast, the recipe on the right at a phone's width with «Add to diary» under it.
  A place can name its own `at()` when its root is a tab's mode and not a screen of the stack. Anything opened from a recipe
  (swap search, own recipe) is the full page it always was. More and History stay as they are (each already has its own
  computer layout).
- Chats (Ivan, 28 Dec, of the picture: «Мені окей»): the list of chats on the left, the conversation as a column on the
  right, the side bar kept. The list drawn beside a page goes through the render pass (`tr`), as every drawing does.
- The bar between list and page (Ivan, 28 Dec: «розтягувати екрани… або згортати його повністю», «як у Claude App»): on
  every list-and-detail place. Dragged it sets the list's width; its buttons hide the list or close the page (the list
  then takes the window) and bring each back; a double click gives back the place's own widths. Kept per place as view
  choices `desk.ld.<place>.w` / `.s`; `test/desk-list-detail.test.js` drags, hides and reloads.
  Folded, the list never goes to nothing (Ivan: «стискай їх до якогось моменту, коли там щось видно… щоб іконки лишилися»):
  it becomes a 64 px rail of each row's own picture (a section's icon, a friend's face with the unread count, a dish),
  each opening its row; the narrowest list while dragging is 240 px and the narrowest page 340 px.
  Reworked the same day (Ivan, of the video: «воно так не має працювати», then «треба плавніше», then «саме так воно має
  працювати»): one fold button with the side-bar icon in the list's top-left corner, standing in the same place as the
  rail's first button; nothing on the bar but the grip. The page beside the list has no Back at its first level (the
  list's Back leaves the place, as on a phone); deeper, and where the list has none (Recipes, Chats), it keeps it.
  Folding keeps the list's left edge and the page grows into the room (a recipe stays at 680 px). Rail names show on
  hover after a moment, the fold button's under it. Inside one place nothing slides (`deskLdSame` in transition.js);
  folding moves the columns over 240 ms with the rows or rail fading in, and a drag follows the pointer down to the
  rail, then settles to the rail below half way or to 240 px above it.
