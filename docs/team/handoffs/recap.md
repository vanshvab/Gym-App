# Recaps: the month and the year (22 Dec 2026)

State
- Month: `domain/recap.js`, `ui/screen-recap.js`, `test/recap.test.js`, `test/recap-morph.test.js`. PR #355.
- Year: `domain/recap-year.js`, `ui/screen-recap-year.js`, `test/recap-year.test.js`. The shell (taps, swipe, kept place, share editor) is the month's; a year is `ym: '2026'`.
- Pictures: `shareMonthCanvas`, `shareYearCanvas` in `ui/share-card.js`; any year screen as a 9:16 picture is `recapYShot`, which paints the laid-out screen, so there is one drawing of each.
- Card: the month 1–7 of the next month (S250), the year 28 December – 14 January (S251). In the first week of January both stand.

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
