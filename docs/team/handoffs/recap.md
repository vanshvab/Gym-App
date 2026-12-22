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

## The year so far, things, distances, a page per sport (22 Dec)

- The year and the month still going have their recap at once (`recapYGoing`, `recapGoing`): told up to today, named «so far», the year held against last year up to the same day, the month against nothing. The full year is ready on 28 December, a month on the 1st. The cards are as before.
- Files: `domain/recap-facts.js` (what is said), `ui/screen-recap-facts.js` (its pages: `things`, `far`, `sp-<sport>`), pictures of places in `img/places/` (drawn for us, cut out, 800 px at most). Sources S280 to S287.
- Things: ONE scene, large, never repeated; a count is only in the words (Ivan, 22 Dec: «намалювати лише одного… по одному, але якісно і з цікавинкою»). The workout card and the recap ask one engine, `thingPick` (`domain/share-things.js`): one object, then two or three, then a part of something bigger, then a handful, else the nearest, marked rough. 86 scenes, 57 told objects; several scenes of one object rotate. Each scene has its own lines (`data/strings/things.js`: `one`, `many`, `part`), under them what one weighs. The object is worked out from the period's name, is not the one of the period before, and is not repeated in one recap. `b747` and `mriya` have no picture.
- A new scene: the picture through `scripts/things-import.js`, its name in `SHARE_SCENES`, its lines in `things.js` and the tables of `ui/share-words.js`; a new object also a mass with its source.
- Distances: one picture of the place at the end; how many times is in the words; a part of a way (Earth, Moon) has a thin line. Straight lines, and the page says so. It never says the person was there.
- Share: every page of a month and a year but the private ones and the last, which has its own. When the phone refuses the share sheet because drawing took too long after the tap, the picture is kept and one more tap sends it (`shareAgain`). Not reproduced on a real iPhone.

Open
- A test on a real iPhone of Share from the installed app.
- Gibraltar and the English Channel share one picture; Oslo is always the start, so it has none.

## The gym a watch alone recorded, and empty pieces (22 Dec)

- `recapGym(from,to)` is `statsTotals` plus the days with a watch `strength` activity and no counted workout in the log:
  one workout a day, its minutes, never sets, weight or records. Days, workouts, minutes and the rows of the lists read it.
- A piece of a multi-sport recording (`multi`) with neither time nor distance is not an activity (`recapReal`). An entry
  typed in by hand without them stays.
- A year's row says from which month it was recorded, when not from January, and its most frequent sport with the count.
- The usual hour and the muscles still read logged workouts only.
