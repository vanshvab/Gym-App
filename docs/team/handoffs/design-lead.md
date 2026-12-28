# 🎨 Design Lead — kit and layout (14 Dec 2026, night)



## What is held and dragged keeps its shape (28 Dec 2026, bug; branch pr/drag-keeps-shape-1228 on 366e66474)
Ivan, of a photo: «Воно нічого не повинно вилазити і деформуватися, все повинно працювати адекватно», «І все має бути плавно».
- Cause: the lifted programme was a copy with its own width, padding, 2° tilt, 1.02 scale and a button's transition; every list
  of `ui/drag-sort.js` scaled its row by 1.02 and its order by the row's middle, so the last place could not be reached.
- One set of pieces in `ui/drag-sort.js` for programmes, folders, every ordered list, the two strips, food: one frame loop, the
  page measured once at the lift, the held one moved by transform only and kept on the screen, others make exact room, the
  drop glides into place before the redraw (`dragLand`, `dragRedraw`), `dragHolds()` keeps `renderBg` back.
- Decisions: the edge scrolls only once the finger went that way; over the row of folders the card rises above the finger, so the
  folder's name and "Drop here" stay in view; the six dots go on the held card only where no text is; a held row of a sheet
  does not pull the sheet; a day's session changes places with the one it is dropped on, the day's name stays.
- `test/drag-keeps-shape.test.js`, `-dark`, `-light` (22 kinds of list, frame by frame; 84 red on the old code), `test/drag-smooth.test.js` (`@serial`, 40
  programmes, 12 folders, processor 4x slower). An added list gets a row in `CASES`.
- Open: Chromium only, no real iPhone. The redraw after a drop with 40 programmes is still one long frame (nothing moves in it).
  A whole block of food is still dragged as its small tag (its own design). Reduce-motion on the strips keeps the faded tile.

## Bottom bars under real safe areas (23 Dec 2026, bug)
After #421 (workout bar half off the screen) every reachable screen with a `.k-bar`, and the food pick bar, was driven
with an iPhone's insets (59 / 34), a real touch, `renderBg()` in the middle of the drag, and the keyboard for its fields.
- None trembles or covers the last row: at most 0.5 px off its place in any frame.
- An empty strip of 34 px under the button on every bar over the tab bar: the inset was in `--nav-h` and again in the
  bar's padding. `index.html` `.k-bar`: `max(0px, --safe-b - --nav-h)`.
- `app.js` render(): the tab bar is hidden before `kitFit` measures the page, not after; the new first run (`obNew`, off)
  had its button 78 px too high until the next redraw.
- `test/bottom-bar-inset.test.js` (9 of 18 red with both taken out).
- Open: Chromium only, no real iPhone; the new-exercise and plan-priority bars were not on screen in the sweep.

## Every control has a place in the map (26 Dec 2026, #579)
- Baseline 4558 → 6393, every key with its row in `test/ui-inventory.map.json`; `--write` reports none without a place
  (measured again: 410 controls on 31 screens and sheets had none). No key removed; the app is not touched.
- `test/ia-map.test.js` `SCREEN_OF`: my gyms, one service (`link`), the states of My programs, sheets that no `…Sheet`
  function draws (they live on the screen that opens them). `ia.md` § 9: `gyPickSheet`, `mbGoalSheet`, already named in § 8.
- The Sport pages drawn in Bike (`nd-form-home`, `nd-gear-in`, `nd-gear-off`, `nd-sport-edit`) say Bike, not Gym; the rows
  of them already committed were corrected.
- Open: a control that is not in the baseline is still only a NOTE of `ui-inventory`, so the list falls behind again until
  someone runs `--grow` and `--write`. The person's own Sport modes (padel, yoga …) stand under Gym: ia.md has no mode for them.

## ui-inventory guards every control again (21 Dec 2026)
The baseline had fallen ~1,500 keys behind: a control not in it is never checked (CLAUDE.md «Nothing goes»).
- #265 (merge 402595cd0). `test/ui-inventory.test.js`: `DATA_ROWS` — a row of reference data is keyed as its list, not
  by its name: `.exrow` (exercise catalogue: exList, search-exercises, pick) → `screen|list|rows: exercise`;
  `locPickCountry(` → `rows: country`; `locPickCity(` → `rows: city`. The row's own key still goes to `judge` as
  `data`, only so the row keys committed before (exList ~60, pick ~70) stay covered; it is never offered by `--grow`.
  Judge test for it, red with `data` taken out of `here`.
- Walk made deterministic: bpCam gets a fake canvas MediaStream while it is walked (CI refused the headless camera and
  the shutter and flip read as gone); search-city waits for `locLoad()` (its cities appeared only if an earlier screen
  had loaded data/cities.json). Both reproduced locally before the fix.
- Baseline 1400 → 2121 (no key removed). `test/ia-map.test.js`: places for the nd-* tab pages per mode, chat-rx,
  coach/cycle sheets, swapList, search-exercises; `PLACED_IN` reads recPat/recHow (§ 2) and endurHist (§ 3) from
  ia.md's sections. On main d980ebb27 `--report` finds 0 controls missing from the baseline.
- Open: exercise names drawn from the fixture (stats, sessEdit, swapList) stay as plain keys; a fixture change there
  reads as a removal. Names cut at 48 characters keep a trailing space in their key (crew-feed, lib) — left, since
  trimming would retire committed keys.
- For tech-lead (from the share-editor agent, not fixed here): `test/strings.test.js` strips comments with a pattern
  that also matches `/*` inside a string literal — share-card.js hid ~100 lines from the scan that way.

## Mode switches in colour — variant B (21 Dec 2026)
Ivan, 21 Dec: «вони візуально непримітні. Їх треба якось виділити кольором… незрозуміло, що виділено»; of four variants «варіант B… найадекватніше і схожим на стиль»; «має бути подібна логіка, як і знизу, з подібною анімацією»; «Running Red… Swimming Blue» (Bike green); «спорт… теж фіолетовим»; of the built shots «Да, випускай перемикачі». Sport keeps its sideways slider («Swim… наче як окей… можна свайпнути далі»).
- `index.html`, after `.k-segrow .k-sic`: the pinned switch (`.k-segbar`, uiScope — Sport, Food, Analytics, and since #248 Friends) is the tab bar's live tab: hue over the card by `--acc-pill`, a 1.5 px ring and the icon in the hue, the name `--fg`; the other names `--fg-2`, their icons in their hue. `--mh` per mode from `data-v` (button) / `data-cur` (row, for the sliding pill), both now written by `uiSeg`. Hues: `--mode-bike/run/swim/other/food`, Gym = `--acc-train`, Overall = `--acc-stats`, anything else `--acc` (Friends in More: neutral). Classic keeps the plain pill. The value pickers (plain uiSeg) are untouched.
- Slate `--acc-train` is purple #A98BFF / #6A45D9 (was slate #ADC0D4 / #42576E); the trained days and heat map keep their slate; the rest timer follows `--acc-train`. The Sport palette keeps its indigo.
- Motion: `PILL_SPRING` (tabs.js) is the one spring for the tab bar and the switch; `scopeSet` → `ntScope(d)` (transition.js) slides the page as a tab change does, the header with the switch stays; reduce-motion fades.
- Close to judging colours by Ivan's decision: Bike green ~ `--ok`, Run crimson ~ `--bad` (leans pink).
- Tests: `test/seg.test.js` 8 and 9 (every palette × theme × mode; slide / fade), its rgb() now reads color(srgb …); `area-accents`, `train-colour` expect the purple.
- Open: Friends' switch (neutral pill + ring) was not shown to Ivan; a real iPhone not checked.

## The tab bar hung mid-screen on return to the app (21 Dec 2026, bug)
Ivan, 21 Dec: «Часом коли заходжу в апку меню зависає», «А потім падає».
- Cause: the home-screen app shrinks its WINDOW with the keyboard; brought back after one, iOS keeps the short window a while with nothing focused. `vvSync` rightly drops `html.kb`, so the fixed tab bar showed on the short window's bottom edge (~half-way down) until iOS gave the height back. `--kbh` was not it.
- #249 (e820b17fe): `tabLag()` in `kit.js`, run at the end of `vvSync` (so inside pageshow/visibilitychange, before the frame), measures the bar's layout bottom against `vvFloor()` — the window, the visual viewport, and with `navigator.standalone` held upright the screen (only when more than `KB_MIN` short) — and writes the gap to `--tblag`; `nav.tabbar{translate:0 var(--tblag)}`. Re-read every frame while non-zero, so it never doubles once iOS fixes itself.
- Follow-up: the island, the workout bar (`.wkbar`), the food pick bar (`.fselbar`) and `.k-bar` take `--tblag` off their `bottom`; `kitFit` fills to `vvFloor()` without the keyboard; `toastFit` (shell.js, interface zone, minimal) measures against `vvFloor()` and is refit when the lag changes.
- Tests: `test/tabbar-resume-short.test.js`, `test/bottom-bars-resume-short.test.js` (each red with the fix taken out). Not verified on a real iPhone; the number pad (`.kpad`) is not corrected. `toastFit` lists `#wbar`, an id nothing has (the workout bar is `#wkbar`) — left as is, not this ticket.

## The pad mid-screen and a sheet that did not show, on return to the app (26 Dec 2026, bug)
Ivan, 26 Dec, a recording of a live workout: «Є такий баг / лаг, коли сидиш в кількох екранах».
- The recording is the first look at the short window on a real iPhone: iOS cuts a fixed layer off at the short window's bottom edge, and draws the page down to the screen's. So moving a fixed layer down by `--tblag` (above) took it out of sight; the effort sheet on `vvFloor()` was all below the cut.
- While the window is short, `lagPlace()` in `kit.js` sets `html.vvlag`: the fixed layers of the bottom edge and the full-height ones become `absolute`, moved by `--lagy` (the page's scroll). The pad takes `--tblag` now. `.k-bar` is not docked (fixed) meanwhile.
- 27 Dec, Ivan's recording («Меню зараз тріпає як незрозуміло що»): the tab bar, moved after the scroll by script, shook in every scroll. `html.vvlag` is now on only while the pad or a sheet is open, and holds only those two: the page does not scroll under them. Everything else is `position:fixed` again, as before #636. Never put into that list a layer that stands over a scrolling page.
- Test: `test/pad-resume-short.test.js`. It works the cut out itself, Chromium does not make one. Not verified on a real iPhone.

## Blank bottom bar over the page (20 Dec 2026, bug)
Ivan, 20 Dec, screen recording of Add caffeine: «Якийсь чорний блок скролиться який перекриває контент. Треба виправити. Всюди де така фігня повторюється.»
- Cause: `uiBar` (`.k-bar`) is sticky above the tab bar and paints `var(--bg)` with a top line. On a screen whose only bar control is a Save drawn `.k-idle` (hidden until something changes), the bar kept painting: an empty ~70 px slab the list scrolled under.
- Fix, once, in the kit block of `index.html`: `.k-bar:not(:has(>:not(.k-idle)))` paints nothing and takes no tap; it keeps its place, so nothing jumps when Save appears, and Save brings the surface back.
- Screens it fixed (found by the new check): cafmore, suppOwn, water, sessEdit, planFolder, planLook; by reading the code also meal edit and the recipe screen (same pattern, not in the lint, not screenshotted).
- Check: `blank-bar` in `test/layout-lint.test.js` (screens and sheets) — a bar with nothing visible in it that paints a background. With the defect put back it fails on those six screens.


## The online mark on a face (20 Dec 2026)
Ivan, 20 Dec: «Він якийсь незрозуміло працює на кожному елементі… на деяких він transparent, частково на деяких він типу Z-індекс має вищий, ніж сама іконка… Воно має бути всюди виглядати адекватно»; of the picture: «Випускай виправлений значок.»
- Cause: the outline on a face without a photo (`.avasil`) has a drop-shadow filter, which paints it in a layer above the mark, so the shoulders covered the mark on outline faces and not on photos.
- `index.html`, one rule by `.cl-dot`: `--dot: clamp(10px,26%,16px)` of the face, bottom-right, `position:relative; z-index:1`, opaque; the ring is a 2.5 px notch masked out of the face (`.cl-face:has(>.cl-dot)>.fava`, mask + composite), so it is whatever surface is behind. Drawn only by `clFace()` (Chats strip and thread rows).
- Test: `test/online-mark.test.js` (real Worker; uk 13 and en SE, dark and light; on top via elementFromPoint, opacity 1, corner and size ±1 px, the ring's pixel from a real screenshot equals the surface beside the face). Main's CSS put back: 6 fail.
- Not verified: a real iPhone (mask-composite needs iOS 15.4+).

## Avatars — rounded squares, a gradient and an outline when there is no photo (20 Dec 2026)
Ivan, 20 Dec: «мені не подобається, реалізація колом, будь-якої аватарки на будь-якому екрані. Треба зробити, прямокутником, з закругленими краями. Всюди.»; then of people with no photo «вони повинні бути якимсь градієнтом… Але в одній гамі»; of the two variants «саме силует людини, а не ініціали. Так виглядає цікавіше.»; of the online dots «Тоді виправляй».
- `index.html`: `--ava-r:24%` (corner as a share of the side, every size 28–96 px) on `.fava`, `.idav`, `.meava` and their `img`, and on the Chats strip's «+ Add» tile (`.cl-plus`, with `--ava-bg` / `--ava-edge` so it does not blend into the light page). Online dots `.cl-dot` / `.cl-pdot` are rounded squares (30%).
- No photo: `avaFor()` (`data/avatars.js`) and `avaHtml()` (`screen-profile.js`) draw `avaBlank()` — an inline SVG outline — on `.ag0`–`.ag7`, eight muted gradients picked by `avaTint(handle)` (h=h*31+code, mod 8), so a person has the same one everywhere; your own uses your handle. A photo still replaces it (`hydrateAvas`).
- The initials are gone from avatars, so two controls whose first line was the letter are now keyed by the name: `test/ui-inventory.renames.json` (tab-me and sheet:profile, "I" → "Ivan").
- Tests: `test/avatar-friends.test.js` expects the outline on ag2 for `ivan` (worked by hand; checked by shifting the pick).
- Not verified: Pro Max pictures; SE checked in English only.

## Tab shortcuts — hold a tab (20 Dec 2026)
Ivan, 20 Dec: «Затискаючи нижні елементи меню хочеться щоб вилітали шорткати до потрібних трошки схованих функцій»; he approved variant A by sending back its mockup (iOS context menu above the held tab).
- `ui/tabs.js` (tab shortcuts block): a hold of 450 ms with under 10 px of drift on a tab of the new design's bar opens `#tscmenu` (role=menu) above it with `haptic('heavy')`; the page blurs under `.tsc-scrim`, the bar is raised above it, the held tab lifts, the others dim. Lifting on an item runs it; a tap outside closes it on the lift and swallows the click that follows. A right click / `contextmenu` opens it too. Escape and an outside tap give the focus back to the tab; arrows, Home and End move through the items. With a sheet up nothing opens. The items are the `TSC` table (each calls a function the app already had); `tscRun(tab,k)` moves to the tab first.
- CSS: one block before `/* ---- sheet ---- */` in `index.html`. Reduce-motion: the menu and the veil only fade (`!important` on purpose, over the page-wide «no animation» rule).
- Hint: the second tap on the open tab, once, stores `ST.settings.tabscHint=true` through `save()` and shows `tabsc.hint` on the island.
- Settings → «Tab shortcuts» (`#p_tabsc`, new design only; `screen-profile.js`, interface zone, one line) opens the `tabsc` screen (`viewTabsc`, route in `app.js`): every tab's shortcuts as rows; a row runs its shortcut where it is, so Back returns to the list.
- Strings: `data/strings/tabsc.js`. Tests: `test/tab-shortcuts.test.js` (real touch through CDP), a row in `state-persists`, `nd-tabsc` in `test/sweep.js`, ia.md and the inventory map.
- Not verified: the real iPhone haptic, VoiceOver's double-tap-and-hold, iOS Safari's own long-press behaviour on the bar (only Chrome's touch emulation).

## No jumps — fields and screens (15 Dec 2026, shipped by the release train)
Ivan, 15 Dec: «екрани не повинні стрибати ніде ніяк… все повинно бути плавно, смуз… як в преміальних додатках»; approved: «Якого нахрін підтвердження? Роби!».
- Fields (`kit.js` vvSync): a page without a bottom bar keeps the tab bar's room under the keyboard (`--kbroom`); as the keyboard goes, the room is held before `--kbh` falls and the scroll glides back in 300 ms (reduce-motion: at once; a touch stops it). Two CSS lines in the kit block of `index.html`.
- Screens: the 12 vendored woff2 files are preloaded in `index.html`; their late arrival reflowed the first screen sideways.
- Tests: `test/layout-stability*.test.js` (every text field, iPhone 13 uk and SE en, keyboard the iOS way) and `test/screen-stability*.test.js` (six files, the browser's layout-shift record over every screen and sheet). Both are `@serial` and slow (up to ~190 s of a 240 s limit): if CI times one out, report it; never raise the limit.
- Open: `test/screen-stability.baseline.json` (only shrinks) holds two shifts in other zones' files: the body-photo camera bar when the camera is refused (`screen-bphoto.js`), and a sheet section snapping its height as it steps back to its parent sheet (`shell.js` `sheet()`).
- Rebased onto the logger's set pad (#120, 3ec3be2c) without conflicts.

## Palettes after Ivan's picks (14 Dec)
Ivan's words, in order: «З calm треба більш нейтральний варіант. Бо хлопцям не всім зайде», «N1, Сланець», «Sport теж ок варіант», «Базову чорну тему, як зараз, з жовтими акцентами в тренуваннях теж лиши» and «Оновлюй палітри».

Three palettes, each chosen by `html[data-pal]`:

| Palette | How it is chosen | Dark | Light |
|---|---|---|---|
| N1 Slate | the default, no attribute | #EBBAD4 #B1A5D9 #90C7DD #85A6D7 | #562B4E #5C4D85 #2C5E7A #345284 |
| Sport | `data-pal="sport"` | #50D9EF #908FFE #C978E2 #319CFC | #005C71 #4E3DBC #832298 #0364B4 |
| Classic | `data-pal="classic"` | main's look before the hues | main's look before the hues |

- Classic means: no area hue, the black/white pill, the data blue, the volume band, water as on main, and the orange rest timer. The rest timer reads the new `--rest-hue` and `--rest-fg` tokens.
- Training's yellow (`--warn`: the tip-card edge, the rest-chip icon, the PR star from the logger-yellow work) is untouched in every palette.
- The colour-blind floor is 9.3–9.4. Red or orange Health was rejected: it scores 3.0 against bad in dark and 2.6 against warn in light.
- block-moved bodyWeight: Ivan approved the new line colour. The coordinator re-takes the picture, because the classifier refuses it to this agent.
- Next ticket: the Settings › Colours picker, pictures first. It should be a synced setting that sets `data-pal`.

## Area hues — the Calm palette (shipped in this PR)
Ivan, 14 Dec: «Можна додати трошки кольорових фокусів у дизайн додатка, для спрощення навігації»; shown Calm and Bold: «Можна calm».
- Tokens: the AREA HUES block in `public/index.html`, right after the theme blocks. `--acc-health/-train/-food/-stats` (dark #D87BC9 #AF8CEB #75CAF2 #6EA0E8, light #9D3D8E #7347AF #066A8A #2E5BA6), `--acc-more` = `--fg`, `--acc-pill` 20 % / 12 %. Calm is the default palette: `:root` and `:root[data-pal="calm"]`. Another palette is one more pair of blocks under `html[data-pal]`.
- `--acc` comes from `html[data-area]`. `ui/tabs.js` sets it in `renderTabs()` (`tabsArea`) from each tab's new `area` field. Strategy, More and Friends are `more`, with no hue.
- What was replaced:
  - inside the four areas, `--hi` is now `--acc` and `--zone-1/2` are 26 % / 50 % mixes of it;
  - `--wdf` is `--acc-food`;
  - the rest timer (`--rest-fg`, plus every #FF9F0A and rgba(255,159,10,…)) is `--acc-train`.
- Icons: the Health day-strip cells wear the hue of the area they lead to.
- The tab bars:
  - new design: the tinted pill, with the icon and name in the hue;
  - classic: the live icon in the hue;
  - More keeps the black/white pill;
  - the desktop sidebar is untouched.
- `ui/transition.js`: the leaving page (`main.nt-ghost`) keeps its own `--acc/--hi/--zone-*`. Without that, its chart turned the new tab's hue on the first frame, which nav-motion caught.
- Kept: ok/warn/bad, the body map, heat, the macro colours, `--accent`, the island, and the cycle's colours (the cycle agent owns those).
- Tests:
  - `test/area-accents.test.js` (new, mutation-checked) checks each area's token, the pill name contrast ≥ 4.5 on the painted pill, and that state colours are unchanged;
  - `tabbar-capsule` now holds the black pill on More plus the tinted Food pill;
  - CLAUDE.md's Design line was rewritten as palette.md proposed.

## Open
- Colours picker (Ivan: «Але більше опцій кольорових на вибір»): only pictures so far, in scratchpad `accents/picker/`. The palettes are Calm, Bolder, Ocean, Dusk and Monochrome; Sunset and Forest were rejected (CVD). Build it once Ivan picks the set, as a SYNC_FIELDS setting setting `html[data-pal]`.
- The workout bar's rest countdown (`.wktime i`) is still `--warn`. It was not in the approved mock, so ask Ivan before moving it to `--acc-train`.



## Radar, variant A (14 Dec, night) — Ivan: «А - топ варіант»
- History: the 10 Dec concept (zone band, glow, hollow state points) and the "Halo"/"Facet" rounds were rejected («Лайно»; «Зроби подібним до hevy»). Three Hevy-like colour pairings were shown (scratchpad `radar3/compare.png`); Ivan picked A, violet over grey.
- `ui/radar.js` (🧩 zone, assigned by the coordinator): `radarSvg(cur,prev,mode,names)` draws a plain hexagon, 4 thin grid rings, this period violet (`--radar-cur` = `var(--acc-train, #AF8CEB / light #7347AF)`, follows Calm PR #53 if it lands), the period before grey underneath with a thinner edge. No state dots, no MEV/MAV/MRV rings any more.
- Scale: `radarRel(cur,prev)` — sets ÷ the largest axis in either period. Drawing only; `distPos`/`volStatus`, the rows, statuses and conclusion are untouched.
- Size: the viewBox is the card's inner width (`radarW()`, window − 60, 240…330), so a unit is a pixel. `radarFit` picks the largest name size from 14 down to 11 at which every name fits beside its spoke and clears its neighbours; detailed two-word names go on two lines (`radarLines`). Groups are 14 px on every phone; Detailed with 10+ muscles on an SE drops to 11 px and a small figure — the honest limit of the width.
- Legend `.rdrkey` with the two period names (`dist.leg.*`: this/last week, that week/the week before; `radarWeekNames(now)`), replacing the "Rings: MEV, MAV, MRV · dashed" caption; keys `dist.rings` / `dist.prevRing` deleted (the caption was not a ui-inventory control). The aria-label names both periods with every axis's sets (`dist.altPer`, `dist.altItem`).
- Callers: `musVolWeekly` / `musVolProg` (`ui/charts.js`) pass `names`.
- Tests: `test/screen-radar.test.js` rewritten for the drawing — the radius against sets/max worked out in the test, Ivan's April/March by hand (arms 8.9 = 1, chest 6.6 → 0.742, March back 7.4 → 0.831), legend and aria names, names ≥ 11 px. Mutations put back: scale by this period's max only → red; names at 10 px → red; the SE detailed clash (before `radarFit`) → red.
- Open: the app has no month/period switch for the radar yet (T35); the prototype month shots in `radar3/` were by injection only.

## State
Muscle volume now has three looks the person picks between: Columns (volchart, unchanged), Zones (C) and Radar (the hexagon, restored). They live on branch `design/muscle-distribution-c` (PR #46, auto-merge off). Round 4 and the headline fix ship on PR #46 with Ivan's «Так, відправляй».

## Round 4 — the look switch (Ivan on PR #46, 14 Dec: «Дай тоді інший варіант як опційний / на вибір користувача … Також схема теж треба, шестикутник той. ! Як опція #3»)
- A `uiSeg` labelled Columns / Zones / Radar (`dist.look.*`, icons `lookCols/lookZones/lookRadar` in `ui/icons.js`). It sits at the top of the muscle-volume block in both places.
- The pick is one view choice, `viewOf('mus.look')`, the same everywhere. Before any pick, the weekly report shows Zones and Analytics shows Columns (`MUS_LOOK_DEF`; `musLook(place)` / `musLookSet`).
- `ui/charts.js`: `musVolWeekly(f,prev,title)` for the weekly report, `musVolProg(look,wk,…)` for Analytics › Gym › Weekly volume.
- Periods by place:
  - Weekly report: every look draws the report's week. Columns has no ‹ › of its own there, because the report has its own week navigation. Radar dashes the week before.
  - Analytics: every look draws Analytics' calendar week (`VWK`, ‹ › kept). Zones and Radar get it as a card above them. Zones adds Block / Year, which end on that week.
- Out of zone, minimal:
  - `ui/screen-weekly.js` (🤖) calls `musVolWeekly`.
  - `ui/screen-progress.js` (🧩): `progVolHTML` hands non-Columns looks to `musVolProg`, and `progVolBlock` holds the switch. Its title became the key `dist.weekVol`; that DICT line was deleted and the baselines were shrunk.
- Headline fix (Ivan: «виправ заголовок Зон»): a week, block or year that is not the current one is named by its dates (`dzSpan`, keys `dist.lead.at.one/two`): "Chest led 6–12 Apr" / "6–12 квіт. попереду — груди". `dzCard({now})` is told by its place whether the week is current. Regression tests in mus-looks.
- SE: the switch items take `--sp-1` padding under 360 px, so the three fit without a sliding strip (`.ml-seg`).
- Tests:
  - `test/mus-looks.test.js` (new) covers the defaults, the shared pick, the ring line only in Zones, Analytics' ‹ with Zones on the right week, Columns on the report's week, and the fit on SE in en and uk.
  - `test/screen-radar.test.js` is restored next to screen-distbars. The radar e2e in `weekly.test.js` is restored.
  - A `mus.look` row was added to state-persists.
  - ui-inventory: only the 12 switch keys were added (tab-prog, weekly, weeklyApplied, weeklyFocus), with their ia-map rows.

## Landed (committed locally, not shipped)
- **Zone bars**, Ivan's pick of 14 Dec («це оффігенно», about the first-round C screenshot in uk dark). Spec: `claude/design/muscle-distribution.md`.
  - The card is `dzCard({to,title})` in `public/js/ui/charts.js` (design zone).
  - Headline: "Chest led this week". It names the group furthest along its own scale, plus the next one when it is within 15 %.
  - The period switch is Week / Block / Year. It is a `uiSeg`, kept as `viewOf('dist.period')`, read through `dzPer()` and set through `dzSetPer()`.
  - The scale line shows MEV, MAV and MRV, each with `abbrInfo()`. It is a grid of the four zones; the labels are not positioned by hand.
  - One row per group, in the fixed order Chest, Shoulders, Arms, Core, Legs, Back. Each row has its name, its state in words, its sets, and an SVG capsule track. The track's lengths are percentages, and its capsule shape comes from a `clipPath`.
  - The track zones: under MEV 42 %, the growth zone tinted `ok` with the MAV tick, over MRV hatched `bad`. A knob in the state's colour marks the current sets, and a hollow ring marks the period before.
  - A tap on a row opens its muscles, each on its own track, with its range, indirect sets and the `vcAdvice` sentence.
  - Kept from the radar card:
    - the Groups / Detailed chips (`radarSetMode`, `ST.settings.distMode`);
    - the balance lines (`radarBalHTML`);
    - "What MEV, MAV and MRV mean";
    - the comparison with the period before (now the ring, with a line saying so).
  - Appear motion: the bars fill from the left in 450 ms, 25 ms a row, ≤ 575 ms in all. It plays only when the period, view or week changes (`DZ_SEEN`), not for a tap, and is static under reduce-motion.
  - Periods (the two open points, settled by the coordinator):
    - the block runs from the active mesocycle's `start`, or the last 28 days when there is none, or when it starts after the report week or more than a year before it;
    - the year is the last 365 days;
    - a long period is averaged from its first workout;
    - the period before has the same length.
  - Strings: the `dist.lead.*`, `dist.sub`, `dist.prevMark`, `dist.per.*` and `dist.each` keys in `data/strings/dist.js`.
  - CSS: the ZONE BARS block in `index.html`, after RADAR.
  - `ui/radar.js` (🧩) is untouched. Since round 4 its card is drawn again as the Radar look.
  - Tests:
    - `test/screen-distbars.test.js` carries the radar test's claims over to the zone bars (screen-radar is back beside it since round 4). It adds Ivan's real week of 11–17 Apr 2026, worked out by hand from the CSV: sets, state and bar for each row, the opened Arms, the period windows and the motion. Mutation-checked.
    - `test/weekly.test.js`: the radar-names e2e now checks the zone bars' text size, containment and contrast.
    - `test/state-persists.test.js`: a new `dist.period` row.

## Decisions
- A, D and the round-2 redesign were stopped by the coordinator on 14 Dec. Do not restyle C: it is Ivan's picture.
- Round 4: three looks, one shared pick; the per-place defaults hold (Zones in the report, Columns in Analytics). No look was restyled.

## Open items
- Ship it with `scripts/ship-pr.sh` after the coordinator's review.
- Next: the Radar look redesign (Ivan: «Радар жахливий»), pictures first, no ship.
- Not checked: a real account on a phone.

## 22 Dec: the top of the page, one definition (branch `claude/top-menus-clear`)
- `--topfree` in `index.html` (24 px under the safe area, 0 with no status bar) is the only place that reads `env(safe-area-inset-top)`. The app bar, the pinned switch, screens without a bar, the search, the chat, the rest timer, sheets, the first run and the sidebar all read it as `max(own space, --topfree)`. A new thing at the top does the same.
- A screen without the app bar gets a solid strip of `--topfree` (`body::before`), so scrolled lines no longer run under the clock.
- The Sport switch showed two sports because "Ski & snowboard" (#286) stretched every item to its width. In a pinned switch each item is now its own content and one padding, so the gap between neighbours is the same everywhere (Ivan, 22 Dec: «вони не однорідні»). Spare width is shared equally when all fit. `test/seg.test.js` measures the gaps (Friends included); it no longer asks for one width.
- `test/top-clear.test.js` sets the safe area through the browser (62 / 59 / 47 px) and sweeps every lint screen and sheet. It is red with the old files.
- Open: not seen on a real iPhone 18 Pro. The depth of the iOS fade is the one measured for the search on 21 Dec.

## 23 Dec: no ovals and no circles
- Every `999px` and `50%` radius in `public/index.html` is a rounded corner now, by the size of the thing: up to 6 px 2, to 15 px 3, to 26 px 7,
  to 36 px 10, 44 px `--r-sm`, above it 16 or `--r`. `--meter-r` is 3 px. Sizes, colours and places are untouched.
- `test/no-ovals.test.js` sweeps 293 screens and sheets by computed style. Left round: `.k-spin`, svg drawings.
