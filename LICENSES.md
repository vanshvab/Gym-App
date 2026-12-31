# Third-party licences

Everything the app ships that someone else wrote is listed here, with the
notice its licence requires kept intact.

## Lucide — icons

The line icons in `public/js/ui/icons.js` were Lucide's until 23 Dec 2026. They are now our own set, drawn on the
same 24-pixel grid. The notice stays for the common shapes (a check mark, an arrow, a pin) that still follow Lucide's.

```
ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2023 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2025.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The MIT License (MIT) (for portions derived from Feather)

Copyright (c) 2013-2023 Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Unbounded and Onest — fonts

`public/fonts/` holds the Latin and Cyrillic subsets of Unbounded (Copyright
2022 The Unbounded Project Authors) and Onest (Copyright 2021 The Onest Project
Authors), both under the SIL Open Font License 1.1. The licence travels with the fonts; the subsets are unmodified
in outline and reduced only in character coverage.

## zxing-wasm / zxing-cpp — barcode decoding

`public/js/vendor/zxing-wasm-3.1.8/` holds the reader build of `zxing-wasm`
3.1.8 (the IIFE `zxing-reader.js` and `zxing_reader.wasm`), unmodified. It is
zxing-cpp compiled to WebAssembly and runs in `public/js/scan-worker.js`. It
replaced `@zxing/library` 0.21.3 (pure JS), which read Ivan's packet photos
only when held square and took 100–290 ms a frame on a desktop; this one reads
all of them in 30–50 ms (test/scan.test.js). Vendored, not loaded from a CDN:
the app is meant to work in a gym with no signal. Not precached by the service
worker — the first scan fetches it (about 1 MB) and the service worker keeps it.

Why it is needed at all: Safari has no `BarcodeDetector`, so on an iPhone this
is the scanner, not a fallback.

```
zxing-wasm — MIT License, Copyright (c) Ze-Zheng Wu (licence file alongside)
zxing-cpp  — Apache License, Version 2.0, Copyright the ZXing authors and zxing-cpp contributors
https://www.apache.org/licenses/LICENSE-2.0
```

## Fluent Emoji (Flat) — food pictures

`public/js/data/food-icons.js` holds 68 of Microsoft's Fluent Emoji in the
Flat style, taken from `@iconify-json/fluent-emoji-flat` 1.2.6; the drawings
are unmodified, a few of them scaled to the size of the set. Every other
picture in the file is our own drawing in the same flat style, with its source
in `design/food-icons/`. Which food gets which picture is decided in
`domain/food-kind.js`.

```
MIT License
Copyright (c) Microsoft Corporation
https://github.com/microsoft/fluentui-emoji/blob/main/LICENSE
```

## Nutrition data

Generic foods (`data/foods.js`, built into `FOOD_BASE` by `domain/food-base.js`) are per-100 g
figures from USDA FoodData Central, SR Legacy (April 2018) — a US government work in the public
domain (CC0 1.0). Each row carries its fdcId; the recorded source rows are in
`test/fixtures/real/usda-sr-legacy.txt`. The Norwegian rows there, and the longer list
(`data/foods-more.js`), are taken from these tables; each row's id names its table and code, the values are
rounded, the English and Ukrainian names are ours, and the source is named on the food's page and in Privacy:

- Matvaretabellen 2026, Mattilsynet — CC BY 4.0, https://www.matvaretabellen.no
- USDA FoodData Central, FNDDS 2021-2023 — public domain (CC0 1.0), https://fdc.nal.usda.gov
- Bundeslebensmittelschlüssel (BLS) 4.0, Max Rubner-Institut — CC BY 4.0, https://www.blsdb.de
- Ciqual 2025 (French food composition table), Anses — CC BY 4.0, https://ciqual.anses.fr
- Swiss Food Composition Database 7.1, Federal Food Safety and Veterinary Office — free use, commercial
  included, with the source named, https://naehrwertdaten.ch

CC BY 4.0: https://creativecommons.org/licenses/by/4.0/. The rows as published are in
`test/fixtures/real/food-tables.txt` and `test/fixtures/real/matvaretabellen.json`. The
detail screen fetches the full profile from FoodData Central through the
worker. Packaged foods come from Open Food Facts (ODbL; each product's data
is shown with its source named on the food's page).

## The body map

`public/js/data/body-male.js` and `public/js/data/body-female.js` are the
figures from our own Figma file, page "Muscle Map": one vector per muscle,
exported as path data and nothing else. They are ours, so there is nothing
to credit here — this section exists to say what used to be in its place.

Until 2026-12 the map was `@lucawahlen/human-muscle` 1.0.0 (MIT, Copyright
(c) 2025 Luca Wahlen), vendored as `public/vendor/human-muscle.js`: a custom
element with twenty coarse muscle groups, loaded on demand. It is gone, file
and all. The figures here name every muscle the designer drew, they go into
the HTML with the rest of the screen rather than hydrating a frame late, and
nothing in them paints black and has to be repainted afterwards. Since 22 Dec 2026 no screen shows them.

The sculpted figure the app shows in their place (`public/img/body/*-2.webp`, `public/js/data/body-figure.js`) is ours too:
his and hers, front, back and in profile. The figures and their clothes were made with Recraft on 22 Dec 2026 on a paid plan, whose
terms give the images to the account's holder, commercial use included
(https://www.recraft.ai/docs/plans-and-billing/commercial-rights-ownership-and-copyright), but not for training AI. The
muscles, the violet and the red were then drawn over them by our own scripts. No photograph, real person, brand or
third-party picture was used. Each file says inside (XMP, `DigitalSourceType` = `trainedAlgorithmicMedia`) that it is
AI-generated.

The public site (`public/uk/`, `public/site/`) shows the same figure, enlarged four times on our own computer with ESRGAN
through upscaler.js (MIT) and cut by muscle: `public/site/img/{front,back}*.webp`, each with the same AI mark in the file.
`public/site/img/c-*.webp` are pictures of the app itself. Fonts and recipe photos are the app's own files, listed here.

## The food goal pictures (`public/img/goal`)

Six pictures of the same two mannequins, `<goal>-m.webp` and `<goal>-f.webp` for bulk, cut and recomposition. Made
with Recraft on 22 Dec 2026 on the same paid plan, from our own mannequin as the only reference; no real person, brand
or third-party picture was used. Each file says inside (XMP) that it is AI-generated.

## Lucide

The line icons in `public/js/ui/icons.js` followed Lucide until 23 Dec 2026; the set is now our own (see the note above).

ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.

Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

## Tabler Icons

The barbell glyph is from Tabler Icons, and so are the pictures of the movements that name no muscle
(`EX_ICON` in `public/js/ui/icons.js`: treadmill, bike, footsteps, kayak, stairs-up, ski-jumping, jump-rope,
massage, swimming, flame, snowflake, stretching, stretching-2, yoga, walk, run, run-sprint), their
paths copied verbatim from `@tabler/icons` 3.59.0, `icons/outline/`.
The caffeine card's cup, mug, bolt and moon (`cafCup`, `cafMug`, `cafBolt`, `cafMoon` in `ICON`) are Tabler's
`coffee`, `mug`, `bolt` and `moon`, copied the same way.
https://github.com/tabler/tabler-icons

```
MIT License

Copyright (c) 2020-2026 Paweł Kuna

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## free-exercise-db — the pictures of the movements

`public/js/data/ex-images.js` maps our exercise ids to directories in
`github.com/yuhonas/free-exercise-db`, whose images are served from jsDelivr
at a pinned commit. The repository is released into the public domain under
the Unlicense, which is why it is usable at all: the little animations a
commercial app shows are licensed assets, and the anatomy photo sets are
stock.

Two frames per movement, its start and its finish, crossfading — all the
pictures there are, and alternating them reads as the movement rather than
as two photographs.

The mapping was made by name, muscle and equipment together and then read
through by hand. The matcher on its own offered "V-Bar Pullup" for a pull-up,
"T-Bar Row with Handle" for a barbell row and "Clean Deadlift" for a
deadlift; a wrong picture on an exercise card teaches a wrong movement, which
is worse than no picture. 143 of 428 are verified; the rest have none and
their cards are built without the frame.

The commit is pinned because the file names in that repository are its
exercise names, and a rename upstream would turn silently into a missing
picture.

```
The Unlicense — public domain
https://github.com/yuhonas/free-exercise-db
```

## Program import libraries (vendored in public/js/vendor, loaded only when importing)

**pdf.js 3.11.174** — Mozilla Foundation. Apache License 2.0.
https://github.com/mozilla/pdf.js

**SheetJS Community Edition 0.18.5** — SheetJS LLC. Apache License 2.0.
https://github.com/SheetJS/sheetjs

**Garmin exercise codes** (`public/js/domain/garmin-ex.js`) — the official exercise_category and exercise-name
numbers of Garmin's FIT protocol, generated by `scripts/garmin-exercises.js` from the FIT SDK profile (FIT Protocol
License, Garmin International). The SDK itself is not part of this repository: its license allows using the FIT
protocol in our own software but not redistributing the SDK, so it is fetched into a scratch folder only when the table
is rebuilt. https://developer.garmin.com/fit/

## Sport pictures (`public/img/sport`)

One mannequin per sport, `<sport id>.webp` (160 × 160), vendored. All 26 are AI illustrations generated on 22 Dec 2026 with
Recraft (model `nano_banana_3`) on Ivan's paid account, whose output belongs to the account holder; then cropped, evened to
one ground, and the lit muscles set to the sport's hue; `light/<sport id>.webp`
is the same figure cut out of it for the light theme. No real person, brand or text is in them. Each file says what it is
in its XMP (`DigitalSourceType` = `trainedAlgorithmicMedia`). `test/sport-pictures.test.js` holds the folder.

The same illustrations cut out large, transparent, for the Activity card stand in `public/img/sport-big` (gym and run are two
more of the same day and kind). Same note in the XMP; `test/activity-card.test.js` holds the folder.

## Cardio pictures in the exercise list (`public/img/eq/cardio`)

One mannequin per machine or movement that names no muscle (192 × 192), vendored. All 13 are AI illustrations generated on
22 Dec 2026 with Recraft (model `nano_banana_3`) on a paid account, whose output belongs to the account holder; then cropped,
evened to one ground, and the lit muscles set to the app's violet. `<name>-l.webp` is the same picture with its ground cut
away, for the light theme. No real person, brand or text is in them. Each file says
what it is in its XMP (`DigitalSourceType` = `trainedAlgorithmicMedia`). `test/exercise-icons.test.js` holds the folder.

The machines of the «What are you riding today?» slider stand in `public/img/eq/cardio-big` (720 px, cut out, one file for both
themes): the same illustrations from their originals, in their sport's colour; the smart trainer drawn on 30 Dec 2026 the same way, and `cardio-s`
holds four of them small (240 px) for lists. `sport-big/bike.webp` was drawn anew the same day.
Same note in the XMP; `test/cardio-start.test.js` holds both folders.

## Gym equipment pictures (`public/img/eq/gym`)

One picture per station of `domain/stations.js` (69) six more (plate, no equipment, mat, chair, towel, backpack), and the attachments, small kit and household things of «My gyms» (`domain/gyms.js`), twice: `<id>.webp` for the dark theme and `<id>-l.webp` for the light
one, 160 × 160, cut out, vendored. AI illustrations generated on 22 Dec 2026 with Recraft (model `nano_banana_3`) on a paid
account, whose output belongs to the account holder; then cut out, toned to graphite and given one violet part. No brand
is in them. Each file says what it is in its XMP (`DigitalSourceType` = `trainedAlgorithmicMedia`).
`test/station-pictures.test.js` holds the folder.

## Pictures of gyms (`public/img/places`)

The 21 scenes offered as a gym's picture in «My gyms» (`GYM_PICS`, `domain/gyms.js`), vendored, each cut out on nothing in two
sizes: `<id>.webp` (900 × 900, the stage) and `<id>-s.webp` (480 × 480, a tile). AI illustrations generated on 22 Dec 2026 with
Recraft (model `nano_banana_3`, some sharpened with its crisp upscale) on a paid account, whose output belongs to the account
holder; then cut out and toned to graphite and violet. No real gym, person or brand is in them. Each file says what it is in its
XMP (`DigitalSourceType` = `trainedAlgorithmicMedia`). `test/gyms-ui.test.js` holds the folder.

## Pictures of the folders in «My programs» (`public/img/plans`)

The 54 pictures a folder of programs can have (`PLAN_PICS` and `PLAN_PICS_ICON`, `domain/plan-folders.js`): 31 folders (`f-*`) and
23 things on their own, 420 × 420 or smaller, cut out on nothing, one file for both themes, vendored. AI illustrations generated on
24 Dec 2026 on a paid account, whose output belongs to the account holder; toned to graphite and violet. No real person, brand or
text is in them. Each file says what it is in its XMP (`DigitalSourceType` = `trainedAlgorithmicMedia`).
`test/plans-screen.test.js` holds the folder.

## Pictures of OVERHUMAN Pro (`public/img/pro`)

Vendored, cut out on nothing, each for the dark theme (`-dark`) and the light one (`-light`): `have` (the mannequin holding the
violet plate, 760 px wide), `mine` (the plate in its hands, 800), `pair` (a large plate and a small one, 960), `steps` (climbing,
800), `fail` (the plate off the bar, 960 and 860), `rack` (five plates on a rack and a sixth beside it, 960 and 860), and `plate`
(192, both themes). AI illustrations generated on 22 Dec 2026 with Recraft on a paid account, whose output belongs to the account
holder; then cut out and evened to the page. For the plan on More, one picture for both themes: `plan-back`, `plan-rings`,
`plan-pull`, `plan-start`, `plan-grow`, `plan-card`, `plan-time`, `plan-key`, `plan-wall`, `plan-chess` (320 to 480 px, 25 Dec 2026, Recraft, model `nano_banana_3`, the same account). No real person, brand or text is in them. Each file says what it is in its XMP
(`DigitalSourceType` = `trainedAlgorithmicMedia`). `test/pro-screen.test.js` holds the folder.

## Sign-in pictures (`public/img/signin`)

The 15 animals of the sign-in screen (`SIGN_PICS`, `ui/screen-signin.js`), cut out, up to 1200 px on the long side, vendored.
AI illustrations generated on 22 Dec 2026 with Recraft (model `nano_banana_3`) on a paid account, whose output belongs to
the account holder, and chosen by Ivan. No name, logo or text of a real company is in them. Each file says what it is in its XMP (`DigitalSourceType` =
`trainedAlgorithmicMedia`). `test/signin-gate.test.js` holds the folder.

## Things lifted (`public/img/things`)

The pictures the lifted weight is told with on the workout's share card: one per object of `SHARE_THINGS` and the drawn
scenes of `SHARE_SCENES` (`domain/share-things.js`), cut out, 800 px at most, vendored, loaded when one is shown. AI
illustrations made for us in December 2026; the 45 scenes of 22 Dec with Recraft (model `nano_banana_3`) on a paid account,
whose output belongs to the account holder; then cut out, toned to one grey and one violet. No maker's logo and no real
person is in them. Those scenes say what they are in their XMP (`DigitalSourceType` = `trainedAlgorithmicMedia`).
`test/share-things.test.js` holds the folder.

## Pictures of places (`public/img/far`)

The 21 places a distance is told with on the sports share card (`FAR_ART`, `ui/share-sports.js`) are ours: made for OVERHUMAN
with Recraft in December 2026 on a paid plan, which gives the maker the rights to use the result commercially, then cut out.
So are the pictures in motion beside them, `giraffebike` and `tortoisebike` (a ride), `elephantrun`, `clockrun` and
`shoepeak` (a run) and `bathswim` (a swim), drawn in the same set as the things lifted.

## Recipe pictures (`public/img/recipes`)

One picture per recipe, in three sizes: `<recipe id>.webp` (1200 × 900, the recipe page), `<recipe id>-m.webp`
(720 × 540, the card on a sharp screen) and `<recipe id>-s.webp` (480 × 360, the card). They are vendored, never hot-linked. `test/recipe-images.test.js` holds this table against the
folder: every file has a row, every row has all three files, and each file carries its own credit or AI mark inside (XMP).

**Photographs — Unsplash License.** Found on unsplash.com with the free-licence filter; the line "Free to use under
the Unsplash License" was read on each photo's own page on 11 Dec 2026 and the licence text again on 13 Dec 2026
(https://unsplash.com/license): free use, commercial included, no permission or attribution required; not allowed are
selling the images without significant modification and compiling them into a similar or competing service. We credit
the photographer anyway, in the app and in the file. Each photo was cropped to 4:3 and resized.

**AI illustrations.** Where no photograph truly shows the dish, the picture was generated on 13 Dec 2026 from the
recipe's own ingredient list and portion (Canva AI, and Figma AI with the model gpt-image-2.5-flare, on Ivan's
accounts; both give the output to the account holder), checked by eye against the recipe, and is shown in the app
with the label "Illustration". The originals carry the generators' C2PA manifests; a resized copy cannot keep that
signature, so each file here says it instead in its XMP (`DigitalSourceType` = `trainedAlgorithmicMedia`), and the
originals are kept outside the repository (Ivan's Canva uploads, the Figma file "OVERHUMAN recipe illustrations").

**Adding or replacing a picture.** Put all three sizes in the folder under the recipe's id and add or change its row below:
`Unsplash photo` with the author and the page, `AI illustration` with the tool, or `Own photo` with whose it is.
Which photo, why it matches and what was rejected is recorded in the project document `claude/knowledge/recipe-photos.md`.

| Recipe id | Kind | Author or tool | Source |
|---|---|---|---|
| spinach-omelette | Unsplash photo | Louis Hansel | https://unsplash.com/photos/kxjDIU8ARV0 |
| protein-oats | Unsplash photo | Susan Wilkinson | https://unsplash.com/photos/ns-lpIwFUsk |
| yogurt-berries | Unsplash photo | Wesual Click | https://unsplash.com/photos/LymX5D2sSWM |
| cottage-toast | Unsplash photo | Rafael Maggion | https://unsplash.com/photos/IQfKlQIbcxw |
| chicken-rice-broccoli | Unsplash photo | Sonny Mauricio | https://unsplash.com/photos/DsfxM781CMk |
| shrimp-stirfry | Unsplash photo | Hanxiao Xu | https://unsplash.com/photos/NWBJibp32tc |
| banana-shake | Unsplash photo | Elena Leya | https://unsplash.com/photos/JfWhrxbmF-U |
| veg-yogurt-dip | AI illustration | Canva AI | generated for OVERHUMAN, 13 Dec 2026 |
| cod-greens | AI illustration | Canva AI | generated for OVERHUMAN, 13 Dec 2026 |
| tuna-salad | Unsplash photo | Farhad Ibrahimzade | https://unsplash.com/photos/LJ49dflDcH8 |
| eggwhite-pancakes | Unsplash photo | Yulia Khlebnikova | https://unsplash.com/photos/Aa4p91tib58 |
| baked-apple | AI illustration | Canva AI | generated for OVERHUMAN, 13 Dec 2026 |
| eggs-on-toast | Unsplash photo | amirali mirhashemian | https://unsplash.com/photos/4gmBIFraSuE |
| overnight-oats | Unsplash photo | Alisha Hieb | https://unsplash.com/photos/LzrMzmVWhJw |
| tuna-sandwich | Unsplash photo | Youjeen Cho | https://unsplash.com/photos/sBKLiRiunK0 |
| cottage-berries | Unsplash photo | Lala Azizli | https://unsplash.com/photos/EtR0Pj0txhs |
| burrito-bowl | Unsplash photo | Andrew Relf | https://unsplash.com/photos/iku1zhSNRU8 |
| pork-potatoes | AI illustration | Canva AI | generated for OVERHUMAN, 13 Dec 2026 |
| yogurt-bowl | Unsplash photo | Esra Afşar | https://unsplash.com/photos/fMc7IIC70ig |
| berry-smoothie | Unsplash photo | Denis | https://unsplash.com/photos/hsTwPUzFegQ |
| chili | AI illustration | Canva AI | generated for OVERHUMAN, 13 Dec 2026 |
| chicken-curry | Unsplash photo | gabbiistudios | https://unsplash.com/photos/7ZGOtqVZtAk |
| chia-pudding | Unsplash photo | Milada Vigerova | https://unsplash.com/photos/5fj-ShvSEnc |
| syrnyky | Unsplash photo | Masha Koko | https://unsplash.com/photos/WXNfNUFSeSU |
| avocado-egg-toast | Unsplash photo | Ben Kolde | https://unsplash.com/photos/FFqNATH27EM |
| shakshuka | Unsplash photo | Toa Heftiba | https://unsplash.com/photos/gWkvURhoMlA |
| yogurt-honey-walnut | AI illustration | Figma AI, gpt-image-2.5-flare | generated for OVERHUMAN, 13 Dec 2026 |
| quesadilla | Unsplash photo | Lottie Griffiths | https://unsplash.com/photos/FRObR62TyKk |
| caesar | Unsplash photo | Orkun Orcan | https://unsplash.com/photos/x-YS_Z_YPns |
| salmon-mash | Unsplash photo | jeff ahmadi | https://unsplash.com/photos/pVQI6tVoRRs |
| caprese | Unsplash photo | Bryony Elena | https://unsplash.com/photos/dJGeISqeEiw |
| turkey-cheese-sandwich | AI illustration | Figma AI, gpt-image-2.5-flare | generated for OVERHUMAN, 13 Dec 2026 |
| bolognese | Unsplash photo | Homescreenify | https://unsplash.com/photos/sA3wymYqyaI |
| burger | Unsplash photo | amirali mirhashemian | https://unsplash.com/photos/uhgJYtrO3fY |
| banana-pancakes | AI illustration | Figma AI, gpt-image-2.5-flare | generated for OVERHUMAN, 13 Dec 2026 |
| choc-yogurt-mousse | Unsplash photo | Adam Bartoszewicz | https://unsplash.com/photos/UonbgaDj5h8 |

## sql.js — reading a SQLite file on the phone (cycle import)

`public/js/vendor/sqljs-1.17.0/` holds `sql-wasm.js` and `sql-wasm.wasm` from the
npm package `sql.js` 1.17.0, unmodified (SHA-256 d6a9cc23…0fcd and 6918fd54…2765),
loaded only when a cycle backup is imported (`data/cycle-import.js`). SQLite itself
is in the public domain. Its licence, kept with the files in `LICENSE`:

```
MIT license

Copyright (c) 2017 sql.js authors (see AUTHORS)
```
The full notice is `public/js/vendor/sqljs-1.17.0/LICENSE`.

## qrcode-generator — the invite QR code

`public/js/vendor/qrcode-generator-2.0.4.js` is `dist/qrcode.js` of
`qrcode-generator` 2.0.4 by Kazuhiko Arase, MIT licence (the notice is kept at
the top of the file), unmodified. It draws the QR code of a personal invite link
on the phone (ui/crew-look.js), so the link never goes to a third-party QR
service. Loaded only when the invite sheet opens. "QR Code" is a registered
trademark of DENSO WAVE INCORPORATED.

## NSFWJS, its model, and TensorFlow.js — the 18+ check on the phone

`public/js/data/body-photocheck.js` checks a photo on the phone before it is
shared (Ivan, 15 Dec 2026: «Контент 18+ має присікатись»). It loads, only
then, three vendored files; nothing comes from a CDN, and nothing about the
photo leaves the phone for this check.

**TensorFlow.js 4.22.0** (`public/js/vendor/tfjs-4.22.0/tf.min.js`, the
`@tensorflow/tfjs` union bundle from npm, unchanged) — Google LLC. Apache
License 2.0. https://github.com/tensorflow/tfjs — the licence header is kept
at the top of the file.

**NSFWJS 4.4.0** — Infinite Red, Inc. MIT. https://github.com/infinitered/nsfwjs
Only the hosted MobileNetV2 model is used (`public/js/vendor/nsfwjs-4.4.0/mobilenet_v2/`,
`model.json` and `group1-shard1of1` from the repository's `models/mobilenet_v2`;
the weights are byte for byte those bundled in the npm package 4.4.0, SHA-256
8e7dddbb16acacc1bf1601b1b8a761e730ff934b7f2d7771312b2f000e5f5f13). The few lines
that feed it a picture (pixels to 0–1, resized to 224 × 224, corners aligned;
the class order drawing, hentai, neutral, porn, sexy) follow NSFWJS's
`infer()`; the library's own code is not shipped. Its LICENSE is in
`public/js/vendor/nsfwjs-4.4.0/LICENSE`.

**nsfw_model** — the trained weights NSFWJS serves. Copyright (c) 2020 The
nsfw_model Developers. MIT (its LICENSE.md, kept beside the weights as
`LICENSE-nsfw_model.md`). https://github.com/GantMan/nsfw_model — its
LICENSE.md notes that the project contains third-party material under other
licences; the weights themselves are released under the MIT terms. The
training images are not distributed by that project or by us.

```
MIT License

Copyright (c) 2019 Infinite Red, Inc.
Copyright (c) 2020 The nsfw_model Developers

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The test pictures `test/fixtures/fitness-shirtless-body-up.jpg` and
`test/fixtures/fitness-lower-back-curl.jpg` are `exercises/Body-Up/0.jpg` and
`exercises/Lower_Back_Curl/0.jpg` of free-exercise-db at the pinned commit
above (public domain, the Unlicense).

## MapLibre GL JS and PMTiles — the moving map

`public/js/vendor/maplibre-6.23.1/` is the browser build of the npm package `maplibre-gl` 6.23.1 (its module files, renamed to `.js`: the map, its
worker and its style sheet), unmodified. BSD-3-Clause; the full notice, with those of the code it includes, is
`public/js/vendor/maplibre-6.23.1/LICENSE.txt`. `public/js/vendor/pmtiles-4.5.0.js` is `dist/pmtiles.js` of `pmtiles` 4.5.0,
BSD-3-Clause, Copyright 2021 Protomaps LLC. Both are fetched only when a map is first opened.

## Map, terrain and routes (served from our bucket, made by `scripts/maps/`)

Every map carries "© OpenStreetMap contributors, Overture, Kartverket"; a tap opens the full list (`ui/map-view.js`, `mapBy`).
Licences read on 22 Dec 2026 unless said otherwise.

| Data | Licence | Credit |
|---|---|---|
| Overture Maps, themes base, transportation, divisions | ODbL 1.0; land cover from ESA WorldCover CC BY 4.0 | © OpenStreetMap contributors, Overture Maps Foundation |
| Overture Maps, theme places (names of huts) | CDLA-Permissive 2.0, Apache 2.0 or CC0, by the row's source; only rows' names and points are used | Overture Maps Foundation |
| OpenStreetMap route relations | ODbL 1.0. The route files made from them (`routes/osm/`) are offered under the ODbL too and can be downloaded where the app reads them; Kartverket's stand in files of their own | © OpenStreetMap contributors |
| Kartverket, Tur- og friluftsruter | CC BY 4.0 (catalogue entry d1422d17-6d95-4ef1-96ab-8af31744dd63 at kartkatalog.geonorge.no) | © Kartverket |
| Terrain Tiles (Tilezen, AWS Open Data); in Norway from Kartverket's heights | sources and credits listed by the project (tilezen/joerd, `docs/attribution.md`) | © Kartverket; Mapzen Terrain Tiles |
| Natural Earth 1:10m land, as the npm package `world-atlas` | public domain; the package ISC | – |
| GeoNames, names and links to Wikipedia | CC BY 4.0 | GeoNames |

`test/fixtures/maps/` is a small piece of the same files around Besseggen, under the same licences.

The streets of the Norwegian towns of My map (`public/data/explore/*.json`, made by `scripts/maps/build_towns.py` from Overture release
2026-12-16.0, themes transportation and divisions: the streets, the municipality's border and its districts) travel with the app
rather than from the bucket. They are a database derived from OpenStreetMap and are offered under the ODbL 1.0 as they are, at the
address the app reads them from; the credit is the one every map carries. Licence read on 28 Dec 2026.

## The tortoise on the page before deleting an account (`public/img/more/tortoise.webp`)

Ours: made for OVERHUMAN with Recraft (22 Dec 2026, a paid plan, which gives the maker the rights to use the result
commercially).

## Weather forecasts (MET Norway)

The forecasts for a workout outside (`worker/weather.js`) are based on data from MET Norway, Locationforecast 2.0, under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/) and NLOD 2.0. We cut the reply to the fields the app reads and work out the best
hours ourselves. The credit stands on the weather screen. The recorded replies in `test/fixtures/metno/` are under the same licence.

## Bring a friend and the partner programme (`public/img/bring`, `public/img/partner`)

Both are ours. The ten animals over the code (raccoons, penguins, cat, kangaroo, tortoise, hamster, bear, elephant, geese,
octopus) and the partner photographs were
made for OVERHUMAN with Recraft (22 Dec 2026, a paid plan, which gives the maker the rights to use the result commercially)
and composed by us; nobody in them is a real person.

## The three pictures on More (`public/img/more`)

The dumbbell with a plaster, the drop and the weight stack are ours: made for OVERHUMAN with Recraft (23 Dec 2026, a paid
plan, which gives the maker the rights to use the result commercially), then cut out and lightened for the dark theme.

## Bluetooth in the iPhone and Android apps (`@capacitor-community/bluetooth-le` 9.0.0, in the apps only)

MIT License

Copyright (c) 2021 Capacitor plugin for Bluetooth Low Energy

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
