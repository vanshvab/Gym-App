# Third-party licences

Everything the app ships that someone else wrote is listed here, with the
notice its licence requires kept intact.

## Lucide — icons

Most icons in `public/js/ui/icons.js` are Lucide, inlined as SVG paths rather
than loaded from a CDN. Five icons in that file are ours and are not covered
by this notice; the file says which.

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

`public/js/data/food-icons.js` holds 108 of Microsoft's Fluent Emoji in the
Flat style, taken from `@iconify-json/fluent-emoji-flat` 1.2.6 and unmodified
apart from being cut down to the food set. Which food gets which picture is
decided in `domain/food-kind.js`.

```
MIT License
Copyright (c) Microsoft Corporation
https://github.com/microsoft/fluentui-emoji/blob/main/LICENSE
```

## Nutrition data

Generic foods (`data/foods.js`, built into `FOOD_BASE` by `domain/food-base.js`) are per-100 g
figures from USDA FoodData Central, SR Legacy (April 2018) — a US government work in the public
domain (CC0 1.0). Each row carries its fdcId; the recorded source rows are in
`test/fixtures/real/usda-sr-legacy.txt`. The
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
nothing in them paints black and has to be repainted afterwards.

## Lucide

The line icons in `public/js/ui/icons.js` are Lucide, inlined as SVG.

ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.

Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

## Tabler Icons

The barbell glyph is from Tabler Icons. MIT License, Copyright (c) 2020-2024 Paweł Kuna.
https://github.com/tabler/tabler-icons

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
