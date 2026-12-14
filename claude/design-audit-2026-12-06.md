# OVERHUMAN — design audit, 2026-12-06

Independent audit, code not changed. Repo `vanshvab/Gym-App` @ `89baba1` (main, 6 Dec 17:28).
Owner for each finding is the chat from rule 13a. Order: critical → important → minor; within a group, the more people it hits comes first.

## How it was checked

- **Coverage:** 37 screens + 47 sheets + 4 onboarding steps + 26 extra states (loading, server error, offline, nothing found, long text, active workout, signed in). Every screen was booted through `test/probe.js`.
- **Matrix:** iPhone SE 375×667 / 13 390×844 / Pro Max 430×932 / desktop 1440×900 × dark / light × uk / en × three data sets:
  - `demo` — `seedDemo`, 3 weeks of a block;
  - `empty` — a fresh install;
  - `real` — the real `hevy-ivan-anon.csv` (9 workouts) plus `hevy-bodyweight-anon.json`.
  - Total: **2,936 renders, ~1,900 screenshots**.
- **Automatic checks on every render:**
  - WCAG AA text contrast, placeholder contrast and field-edge contrast (1.4.11);
  - text < 11 px;
  - accessible names (VoiceOver);
  - `onclick` on a div;
  - overlaps;
  - Cyrillic in en and Latin in uk;
  - spacing outside the tokens;
  - control families (height and radius);
  - plus the repo's own `layout-lint` LINT function, run on all 78 screens (the lint itself covers 27).
- **Keyboard:** a separate pass that behaves like iOS Safari. `visualViewport.height` shrinks while the window stays the same height, then 30 characters are typed and the positions of the field, the sheet and the bar are recorded.
- **Limits:**
  - Exercise photos (cdn.jsdelivr) are blocked in the sandbox. Grey squares in place of photos are **not** a finding.
  - The keyboard is emulated. The K2, V3 and V21 findings should be confirmed on a real iPhone.
  - VoiceOver was not run live. Its findings come from static analysis of names and roles.
  - The desktop layout and the weekly report are already in progress, so they are only marked.
- **Screenshots** are in `design-audit-2026-12-06-shots.zip`. Below, `shots/<file>` points into that archive. Contact sheets are named `<data>_<screen>.png`, in four columns (13 uk dark full page · 13 en light full page · SE uk light · Max en dark). The fixed tab bar sitting in the middle of a full-page shot is a full-page screenshot artifact, not a bug.

## Findings

| # | Screen / state | What is wrong | Screenshot | Cause in code | Severity | Owner |
|---|---|---|---|---|---|---|
| K1 | Progress → Analysis, **en** (empty and real data) | Half-translated subtitles: "Без неї нижню межу калорій рахую from усієї ваги, ніби жиру **none** зовсім.", "Without a program ніхто не веде рахунок sets, запасу and легких weeks…", "Запиши 2–3 workouts." | `shots/real_tab-prog.png` (en column), `shots/real_13_en_light_tab-prog_full.png` | `ui/shell.js:564` builds the subtitle as the *first sentence* of `x.p`. That string is not in `DICT` (only the whole paragraph is, `i18n.js:1000/2360/2436`), so `tr()` falls back to replacing word by word. This is exactly the root cause from rule 14 | **critical** | 🌐 Мови |
| K2 | Every sheet with a field, keyboard up (newFood, quickAdd, profile/id, and so on) | The sheet is taller than what is visible. Its top, with the title and ✕, goes off the screen: SE −135…−180 px, 13 −34…−168 px. You cannot close the sheet or see what you are filling in until the keyboard goes down | `shots/kb_se_uk_sheet-newFood.png`, `shots/kb_se_uk_sheet-id.png` | `index.html:1616` `.sheet{max-height:88vh}` is measured against the layout viewport, while `fitScrim()` (`shell.js:167`) has already cut the scrim down to `vv.height`. The limit should come from `--vvh`, which is already set on `#scrim` | **critical** (confirm on iPhone) | 🎨 Дизайн |
| K3 | Add food → portion, amount field | The "100" already in the field is not selected on focus, so typing **appends**: typing 250 gives "100250 г" and logs 100 kg. There is no upper limit (1234567 → "370 456 790 ккал"), and the numbers run off the screen ("36044444.4"). That is wrong data in the diary | `shots/kb_se_uk_portion-amount.png` | `ui/screen-food.js:967` (`#pf_q` without select-on-focus or max), `:993` (`fdnums` has no ellipsis or limit) | **critical** | 🍽 Фудтрекер |
| V1 | All screens, **uk** | The decimal separator is mixed, even within one screen. Body: "84,4 кг" in the heading and "84.4" in the field. Training: "84.4 кг · 2.3 на тиждень". Me: "84.4 кг" next to "2,1 год". Logger "87.5", portion "3.6", phase "+0.10–0.19", strategy "0.18%". Rule 14: numbers go through Intl | `shots/demo_tab-me.png`, `shots/demo_tab-train.png`, `shots/g1.png` (body) | `core/lang.js:98` `fmtNum()` (Intl) is used **3 times** in the whole app. Everywhere else it is `toFixed()`, for example `screen-food.js:87`, `domain/training.js:262`, `charts.js` (12×), `screen-activities.js` (12×) | important | 🌐 Мови |
| V2 | Progress → Dynamics (pills) | A hyphen instead of a real minus: "-1.2%", "-0.3%". Next to it, the weight pace correctly uses "−" (rule 16) | `shots/demo_tab-prog.png` | `ui/screen-progress.js:69` `(d>0?'+':'')+d.toFixed(1)` | important | 🌐 Мови |
| V3 | Portion (and any `uiScreen` with `bar` plus a field), keyboard up | The bottom bar (amount + "Add") stays at the bottom of the layout viewport, 717–792 px on the 13, while the keyboard edge is at 508 px. The field ends up under the keyboard. Chat does this correctly (the composer sits right on the keyboard edge) | `shots/kb_se_uk_portion-amount.png` | `index.html:2458` `.k-bar{position:sticky;bottom:var(--nav-h)}` is tied to the layout viewport and does not read `--vvh`. `kitFit()` (`kit.js:39`) only sets `min-height` | important (confirm on iPhone) | 🎨 Дизайн |
| V4 | Profile sheet (`idSheet`), quick add by hand (`quickAddSheet`) | The sheet changes height while you type: the profile grows by 66 px and the field jumps 71 px up; in quickAdd (en) the field jumps 17 px. Rule 9 | `shots/kb_se_uk_sheet-id.png`, `shots/kb_13_uk_sheet-quickAdd.png` | The Save button appears after the first character and the sheet, pinned to the bottom, grows upwards (`screen-profile.js:391`, `screen-food.js:657`). Space for the button should be reserved, or the button should appear in place of something | important | 🎨 Дизайн + 🧩 Інтерфейс |
| V5 | Food search with no network or with an Open Food Facts error | It shows "У базі магазинів нічого. Спробуй інакше написати…" (nothing in the shop database), as if the product did not exist. The person rewrites the query instead of learning there is no connection | `shots/supp_13_uk_dark_search-food-typed-offline.png`, `shots/p2.png` | `ui/screen-food.js:915` `.catch(()=>old().catch(()=>hand([])))` turns an error into an empty list, and `:827` treats it as "nothing found" | important | 🍽 Фудтрекер |
| V6 | Food → "День" card, food logged but no target | The headline number is "—" and the ring is "—". What actually happened (1,194 ккал eaten) is a small grey line underneath. Rule 16: the main number is the most noticeable thing | `shots/supp_13_uk_dark_tab-food-filled.png`, `shots/supp_13_en_light_tab-food-filled.png` | `ui/screen-food.js:480` puts `—` in the headline when `!has`. Without a target, the headline should be "спожито" (eaten) | important | 🍽 Фудтрекер |
| V7 | Portion | 1) "Частка від цілей дня" (share of today's targets) is four rings with "—" and no word on why or what to do. 2) Macros have no units ("3.6 Білок", "37 Калорії"). 3) The 38/12/50% badges are unexplained, and fat's 12% is painted `--warn` as if it were a warning | `shots/demo_portion.png` | `ui/screen-food.js:993` (`col(...)` without "г"/"ккал"), `:997` (rings with no empty state), `:486` (fat = `var(--warn)`) | important | 🍽 Фудтрекер |
| V8 | Training tab right after importing from Hevy (real data) | The 9 imported workouts and the weigh-ins are nowhere on the main screen: only "З чого почнемо" (where to start). Nothing confirms the import worked; the history is only in Progress and Me | `shots/real_tab-train.png` | `ui/screen-train.js:61`: with no active block the screen returns only the start card, without the history, weight and activity tiles | important | 🏋 Тренування |
| V9 | Finish workout | The data-loss warning "Невідмічених сетів: 27. Вони не збережуться." (27 unticked sets will not be saved) is tiny grey text in the middle of the screen, far from the Save button | `shots/demo_finish.png` | `ui/screen-finish.js:49` `<p class="tiny muted">`. It needs `warn` and to sit next to the action | important | 🏋 Тренування |
| V10 | Friends (signed in), server unavailable | "Немає звʼязку з сервером." (no connection to the server) with no "Retry" button. The same text sits in each of the four tabs | `shots/supp_13_uk_dark_tab-crew-signed-error.png` | `data/api.js:220` | important | 📸 Тіло, фото й друзі |
| V11 | Water, "Цілі вручну" (targets by hand: goals / today) | The Save button is visible straight away, before anything changes (CLAUDE.md design: "A Save button appears only after something actually changed. Everywhere.") | `shots/s4.png` (water), `shots/s2.png` (goals), `shots/s3.png` (today) | `ui/screen-water.js:105`, `ui/screen-food.js:751`, `screen-strategy.js:203` | important | 💊 Добавки й харчування |
| V12 | The whole app | Rule 12 holds only partly. 1) **Four back-button styles**: the kit icon (day, learn, photos, search, portion); the blue text "‹ Назад" (~15 screens: ex, lib, history, body, acts, mesoNew/Edit, weekly, how, onboarding, newEx…); the outlined "‹ До тренування" (finish); the blue text "Назад" under the main button (supplement sheets); plus "‹ Налаштування" inside sheets. 2) `uiScreen` is used in **6 of 40** UI files. 3) **~720 inline `style="margin/padding"`** (screen-import 87, food 80, onboard 73, train 72, meso 53). 4) Spacing outside the 4/8/12/16/24/32 tokens is on **78/78** screens (6, 10, 14, 18, 20, 22 px), including the kit itself: `--sp-5:20px` (`index.html:2419`), `.k-btn` padding 20 px (`:2451`), `.k-bar` 18 px (`:2460`) | `shots/demo_ex.png`, `shots/demo_finish.png`, `shots/g1.png`, `shots/s3.png` | `.backlink` `index.html:201`; old screens in `screen-*.js` (see counts) | important (systemic) | 🎨 Дизайн |
| V13 | Buttons on all screens | CLAUDE.md says "one control height, one radius per family". In practice: heights 54 / 48 / 44 / 38 px, radii 16 / 14 / 12 / 11 px (most common: `btn` 54/r16 on 32 screens, `btn.sm` 38/r11 on 20, 48/r14 on 19, `k-btn` 44/r12 on 4). Secondary buttons in sheets ("Порахувати з моделі", "Скасувати", "Імпортувати ще файли") are ~28–30 px tall: the hierarchy is right, the size is not | `shots/s2.png`, `shots/s3.png` | `.btn.sm` `index.html:733`, `.k-btn` `:2451`, `.btn` (old) | important | 🎨 Дизайн |
| V14 | Many screens | Tap targets under 44 px (CLAUDE.md: 44): `.iconbtn` 40×40 (`index.html:204`, everywhere: gear, logger ⋯, steppers), `.btn.sm` 38 (`:733`), `.pill` 34 (`:1335`, day and program chips), `.infob` 30 (`:1127`), `.abbri` (i) 17×17 (`:1120`), logger: exercise name 23 px tall and set number 32×40, the "Спереду/Ззаду" (front/back) switch 32 px, `exseg` 32 px. Most of these are in `layout-lint.baseline.json`, i.e. known but not fixed | `out/lint-report` (by screen) | as listed | important | 🎨 Дизайн |
| V15 | Contrast, WCAG AA | 1) **dark:** `--fg-3` #8B8B95 on sheet surfaces (#2C2C2E) = **4.16** (sheet labels: profile, choice/prot/wizard/mbQuick descriptions, menu chevrons, cycle). 2) **light:** `--fg-3` #6B6B74 on `--ctl` fills = **4.23** (search row macros, daystrip weekdays, the "00:00–17:00" timeline fold). 3) **light:** `.pill.ok` text = **3.46**, `.pill.warn` 4.38, `.pill.bad` 4.49, the 1RM delta on the exercise card 3.64. 4) Text dimmed with `opacity`: future days in the activity calendar **2.50**, "×" in "Минуле" (previous) in the logger **2.50**, chart labels and axes 3.07–3.56, `+2.5` on volume bars 2.85. 5) The white "1" on the red badge = **2.78**. 6) The (i) inside `button.abbr` 2.65–2.98 | `shots/demo_tab-train.png`, `shots/demo_log.png`, `shots/demo_lib.png` (light), `shots/s3.png` | tokens `index.html:48`, `:77`; `.pill.ok/.warn` `:1337-1338`; `.day.fut{opacity:.55}` `:922`; `.setrow .prev .x{opacity:.55}` `:1447`; `.vclab` `:1525` | important | 🎨 Дизайн |
| V16 | Charts, (i), daystrip, cycle | Text under 11 px: the (i) inside `button.abbr` is **8.5 px**, `.sethead .abbri` 9.5 px, volume column labels 10.5 px, chart axes 10–10.5 px, daystrip weekdays 10 px, cycle 10 px. The (i) is also a 17 px or smaller tap target | `shots/demo_tab-prog.png`, `shots/demo_log.png` | `index.html:1120-1125`, `:1525`; `charts.js` | important | 🎨 Дизайн |
| V17 | Logger | The weight and reps fields and the RIR button have no accessible name. VoiceOver reads "90, text field" and "button" for every set: there is no way to tell which set or which field | — | `ui/screen-train.js:397-400` (`sw_/sr_` without `aria-label`, `sf_` without a label) | important | 🏋 Тренування |
| V18 | Charts, links, body map | The CLAUDE.md design rule ("Monochrome, with ok/warn/bad as the only accent colours") is not kept: bars and lines are blue (`--hi`): weekly duration on Me, body weight, 1RM on the exercise card, the food timeline; links are blue ("Показати все · 5", "Додати фото", "Назад"); the volume map is purple; `--warn` is used as the colour of fat. Partly overlaps "іконки м'язів" (muscle icons), which is already in progress | `shots/demo_tab-me.png`, `shots/demo_tab-prog.png` | `--hi` `index.html:50/79`; `screen-food.js:486,997` | important | 🎨 Дизайн |
| V19 | Exercises (`exList`) | Search here is the screen's own field (`#exq`) inside the page, not the shared full-screen search that the exercise picker uses (CLAUDE.md: "One shared component — food, exercises, friends…"). That gives two different exercise searches: different filters, "+ Своя" (own) at the top right versus "+ Створити свою вправу" (create your own exercise) as a row | `shots/kb.png` (exList vs search-exercise) | `ui/screen-exercise.js:292` `viewExList`; `app.js:135` (`#exq` handler) | important | 🏋 Тренування |
| V20 | Logger on iPhone SE | The tab bar stays in the logger: on SE about 3.5 set rows are visible under the header, the totals and the target card | `shots/demo_log.png` (SE) | `app.js:137` hides the tab bar only during the first run | minor | 🏋 Тренування |
| V21 | Finish → note, keyboard (uk, 13) | In 1 of 4 runs the page jumped up 347 px while typing, and the textarea ended up under the keyboard. In the other three it stayed put. Needs reproducing on a device | `shots/kb_13_uk_finish-note.png` | probably a `render()` on input with `keepY` (`app.js:100`) | important (unstable) | 🏋 Тренування |
| D1 | My limits (learn) | The on/off control is a pair of chips, "Увімкнено / Вимкнено" (on / off). Elsewhere (my day, settings, meals) it is a switch | `shots/g4.png` | `ui/screen-learn.js` | minor | 🧠 Самонавчання |
| D2 | Ready-made programs, Your own plan vs Block draft | The same question, "Днів на тиждень" (days a week), is answered with chips in one place and a segmented control in another | `shots/g2.png`, `shots/demo_lib.png` | `screen-onboard.js:400`, `screen-meso.js:112` vs `screen-draft.js:26` | minor | 🏋 Тренування |
| D3 | All screens with abbreviations | Three implementations of (i): `.abbri` (17 px circle in text), `button.abbr` (word + 8.5 px "i"), `.infob` (30 px circle). They differ in size, colour and tap area | `shots/demo_tab-prog.png` | `index.html:1114-1127` | minor | 🎨 Дизайн |
| D4 | Links | Two link styles: blue (`--hi`) and underlined `--fg` ("М'язи за сесію", "Програми з фокусом — нижче") | `shots/demo_log.png`, `shots/demo_lib.png` | — | minor | 🎨 Дизайн |
| D5 | Phase | The screen title "Фаза" is a 15 px label, while other screens have a 28 px `ptitle` / `k-title` | `shots/g1.png` | `ui/screen-food.js:167` | minor | 💊 Добавки й харчування |
| D6 | `run` with no plan, `swap` with no workout | Dead ends: "План не обрано" (no plan chosen) / "Тренування вже закінчено" (the workout has already ended) as text only, no button out. Rule 16: say what to do | `shots/g2.png` | `screen-onboard.js:260`, `screen-swap.js:16` | minor | 🏋 Тренування |
| D7 | Activities → "Історія" (history) with no records | A sheet with only the title and nothing under it | `shots/s1.png` | `screen-activities.js:54` | minor | 🏋 Тренування |
| D8 | Strategy | "Зважувань у перший тиждень 4 / 2" (weigh-ins in the first week 4 / 2): the numerator is larger than the denominator. The Check-in tile is 7 white bars with no caption. The big "+0.18%" has no "/тиждень" (per week) | `shots/demo_strategy.png` | `ui/screen-strategy.js` | minor | 💊 Добавки й харчування |
| D9 | Exercise card → table | "23 лист. 26": a two-digit year reads like a day | `shots/demo_ex.png` | `screen-exercise.js` (date format) | minor | 🌐 Мови |
| D10 | "Видалити чернетку?" (delete the draft?) | The "Видалити" (delete) button is neutral, not `danger`, unlike the other confirmations | `shots/s2.png` | `screen-meso.js:70` | minor | 🏋 Тренування |
| D11 | Progress photos → camera | With the camera unavailable the error is small grey text at the very bottom under a black viewfinder, and the main button is still "Зробити фото" (take photo). The gallery should become the main action | `shots/g4.png` | `screen-bphoto.js:99` | minor | 📸 Тіло, фото й друзі |
| D12 | Photo comparison | When a photo is missing (another device), a grey box with no caption | `shots/g4.png` | `screen-bphoto.js:40` | minor | 📸 Тіло, фото й друзі |
| D13 | New user | A red "1" on "…" from the very first launch, before any data exists ("Час замірів", time to measure) | `shots/empty_tab-train.png` | — | minor | 🧩 Інтерфейс |
| D14 | Volume map (Progress) | The front/back switch is a `div` with `onclick`, no role and no name: VoiceOver does not see it as a button | — | `#bm*` in `volchart.js` / `body.js` | minor | 🎨 Дизайн |
| D15 | Fields that have only a placeholder | `#exq`, `#bwin` (weight), `#nx_name`, `#msg_in`, `#exnote`, `#pi_in`, the day name in "Свій план" (your own plan): the placeholder is the only label | — | the matching `screen-*.js` | minor | 🎨 Дизайн |
| D16 | Sheets that take typing | Activity, barcode, newFood, quickAdd, goals, water, account, profile: typing inside a popup (rule 11). This is known debt (`test/no-popup-input.test.js`), listed here for completeness | `shots/s1.png`–`s4.png` | — | minor (known) | per area |
| — | Desktop 1440 | The sheet sits off-centre, and the layout is the stretched mobile one | `shots/desk.png` | — | **already in progress** (desktop version) | — |
| — | Weekly report | Numbers with no units ("43 → 44.4") | `shots/demo_weekly.png` | — | **already in progress** | — |
| — | Muscle icons / body map | — | — | — | **already in progress** | — |

## Consistency between screens (summary)

- **Back:** four styles, see V12. The most visible problem, because it shows up on every second screen.
- **Toggles:** a switch, chips, or a segmented control for the same job (D1, D2).
- **Numbers:** comma or dot (V1), "−" or "-" (V2), units sometimes there and sometimes not (V7, weekly).
- **(i) and links:** three and two variants (D3, D4).
- **Empty states:** some good (Progress "Цього тижня сетів ще немає. Торкнись м'яза…" — no sets this week yet, tap a muscle), some a bare "—" (V6, V7) or text with no action (D6, V10).

## Usability: taps to the main action (measured on the 13)

| Action | Path | Taps |
|---|---|---|
| Log a set | Training → "Почати" (start) → ✓ | 2 |
| Add a food from the base | Food → "+ Додати їжу" (add food) → type → "+" on the row | 3 + typing |
| Log weight | "…" → Тіло (body) → type in the field → "Записати" (log) | 3 + typing |
| Settings | "…" → ⚙ | 2 |

Main actions are short. The cost is on the way back: four back styles, and on SE with the keyboard up some sheets lose their ✕ (K2).

## What works well (keep it)

- `prefers-reduced-motion` turns off all animation (`index.html:2331`).
- The odd-set check (100 кг × 125) gives a clear explanation and "Все вірно, лишити як є" (all correct, keep as is), with no blocking.
- In search, "Шукаю…" (searching), "нічого" (nothing) and the results occupy the same place, and old results do not flicker.
- Long food and plan names wrap correctly in both languages.
- Dark and light are on par: no screen lost content when the theme switched.
- No `pageerror` on any of the 2,936 renders.

## Summary in Ukrainian

**Знахідок: 40** — 3 критичні, 20 важливих, 17 дрібних (+3 позначені «вже в роботі»).

Топ-10 для координатора:
1. **K1** 🌐 — англійська «Аналіз» напівперекладена («ніби жиру none зовсім»); корінь `shell.js:564`.
2. **K2** 🎨 — шторки з полем при клавіатурі вилазять верхом за екран (SE −180 px), ✕ не видно; `.sheet{max-height:88vh}` → `--vvh`.
3. **K3** 🍽 — порція: «100» не виділяється, ввід дописується (250 → 100250 г), без ліміту, цифри вилазять.
4. **V1/V2** 🌐 — кома/крапка впереміш в українській, дефіс замість мінуса; `fmtNum()` використано 3 рази, решта `toFixed`.
5. **V5** 🍽 — немає мережі = «у базі нічого»; помилка маскується під порожній результат.
6. **V6/V7** 🍽 — головне число «—» при записаній їжі; кільця «—» без пояснення; макроси без одиниць.
7. **V12/V13** 🎨 — 4 стилі «Назад», 4 висоти й 4 радіуси кнопок, kit лише в 6/40 файлів, ~720 inline-відступів.
8. **V15/V16** 🎨 — контраст нижче AA (fg-3 у шторках 4.16, pill.ok у світлій 3.46, затемнені opacity 2.5), текст 8.5–10 px.
9. **V8/V9** 🏋 — після імпорту з Hevy головна не показує історію; попередження «сети не збережуться» дрібним сірим.
10. **V4/V3** 🎨 — шторка профілю росте на 66 px під час набору; нижня панель порції лишається під клавіатурою (перевірити на iPhone).
