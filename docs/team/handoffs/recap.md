# Recaps: the month and the year (22 Dec 2026)

State
- Month: `domain/recap.js`, `ui/screen-recap.js`, `test/recap.test.js`, `test/recap-morph.test.js`. PR #355.
- Year: `domain/recap-year.js`, `ui/screen-recap-year.js`, `test/recap-year.test.js`. The shell (taps, swipe, kept place, share editor) is the month's; a year is `ym: '2026'`.
- Pictures: `shareMonthCanvas`, `shareYearCanvas` in `ui/share-card.js`; any year screen as a 9:16 picture is `recapYShot`, which paints the laid-out screen, so there is one drawing of each.
- Card: the month 1–7 of the next month (S250), the year 28 December – 14 January (S251). In the first week of January both stand.
- List (`recapList`, named «Recaps» / «Підсумки» since 26 Dec): every year with a story, the running one too, marked «Still going» and compared with the same days of the year before in words that say so (`recapYGoing`). Only the year's card waits for 28 December. 
- Look of the list (Ivan, 27 Dec, variant A plus a year switch): `uiSeg` with the years on top (view choice `recap.year`, the newest until one is chosen; no switch with one year), under it only that year: its card with a square a day, then a tile for each finished month with its calendar and counts as the Sport menu's icons (words in the name for VoiceOver). Gym days in full `--acc-stats`, other sports a quieter mix of it, as in the picture. A year with one month has the same card with nothing to open. The way in from Statistics is a tile of `ui/progress-strip.js`.

Decisions (Ivan, 22 Dec)
- Month: variant 1, a story of taps. Year: the seven screens approved, plus the numbers, records on their own screen, the usual hour, the radar with a rectangular switch.
- Days of the year: variant A, one violet by how much was done; a sport tapped in the sliding strip lights only its days in its own colour (`sportHue`, `ui/sport-hue.js`), a second tap gives all back. Many colours at once, split cells and outlines were refused. A choice keeps the story standing until the person moves on (`RECAP_YSTAY`).
- Weight, sleep and food: one private screen with no Share; in a poster only when switched on, for that year alone. No weight under 18. The cycle is not read.
- A year begun part-way says «Рахуємо з червня» and is compared with nothing.

Open
- Photos of the year (variant B): done, see below.

## The sculpted figure in the year (22 Dec)

- `recapYFig` picks a strength per muscle and calls the shared `bplFig`; the records call `exPic(…, {place:'recap'})`. The look (light, violet) belongs to `ui/body-figure.js` alone: change it there and the screens follow.
- The shared picture lays the same pieces on a canvas (`recapYMap`, `recapYTile`): a piece's sheet, box and opacity are read off the drawn figure. A new kind of effect there (a filter, a blend) must be added to those two.
- `recapHtml` makes a screen again while it still holds `data-bpl`, so a drawing that stood in for the figure is not kept.

## Photos of the year (22 Dec)

- Screen `yph`, before the end, only when the person chose photos: `recapYPicks`. Chosen on `recapPhotos` (a button on the last screen, the pencil in the top row of `yph`): one a month, from progress photos and workout photos.
- Kept as ids in `ST.recap[year].ph`; the pictures stay in the phone's store. On another phone the screen says the photo is not here.
- Never shared: `recapYCanShare` refuses it and the poster does not know it. Only for a person known to be 18 or older; an unknown age counts as not.

- The label of the best month in `yvol` never breaks into two lines.

## The month by weeks, the running month, the year slider (Ivan, 27 Dec: «Перемикачі років слайдером», «Додай … тижні. Зроби професійніше. Якісніше. Зручніше»)

- Screen `weeks`, second in the month's story (`recapWeeks`): whole weeks, Monday to Sunday; one on the edge of two months belongs to the month of its Thursday, one that has not ended waits. Figures are `statsTotals`, `weeklyFood`, `weeklyWeight` and `rcvMean`, the weekly report's own for the same seven days. One week with data is no screen. No weight under 18.
- Its look: one figure at a time as columns (`recap.wkm`), the week tapped (`recap.wk`) told in full under them, a button to its weekly report. Weight is a mark at its height, not a column: a column from zero shows nothing and a cut one lies. The first look, a table with one-day weeks at the edges, was refused («Цей екран дивний»).
- The report's own window starts on the day the person set, Friday by default, so its arrows stop at the last whole report.
- List: the running month is a card with nothing to open; month letters stand under the year's days; a key names the two tones where both are there.
- The year switch slides from three years, in the look of the sports strip.
- The way in from Statistics is the tile of `ui/progress-strip.js` (`pgsRecap`): its name and line are `recap.all` and `recap.allSub`; with a year's story and no finished month it is there without a picture.
- 30 Dec, screen `fact` of the month and the year: the weight beside several things (`shareMany`, `recapThings`): four together, or one from the strip; the choice is `recap.thing`, shared by both. Its Share opens `recapThing`: the picture as it is sent and the same strip. The seeded pick (`recapFactOf`) is always among the four.
