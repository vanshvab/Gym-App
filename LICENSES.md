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

## ZXing — barcode decoding

`public/js/vendor/zxing-0.21.3.min.js` is the UMD build of `@zxing/library`
0.21.3, unmodified. It is vendored rather than loaded from a CDN for two
reasons: the app is meant to work in a gym with no signal, and a decoder
fetched at the moment of use fails exactly when it is needed. It is not in the
service worker's precache list, so it costs nothing to install for anyone who
never scans; the first scan fetches it and the service worker keeps it from
then on.

Why it is needed at all: Safari has no `BarcodeDetector`, so on an iPhone this
is the scanner, not a fallback.

```
Apache License, Version 2.0
Copyright ZXing authors and the @zxing/library contributors
https://www.apache.org/licenses/LICENSE-2.0
```

## human-muscle — the body map

`public/vendor/human-muscle.js` is `@lucawahlen/human-muscle` 1.0.0,
unmodified: a custom element carrying a front and a back body with twenty
named muscle groups, each of which takes its own fill and opacity.

Why vector rather than the anatomy photographs it replaces. Those are a stock
series; twenty of them is tens of megabytes in an app that is under one, none
of it is licensed for publishing, and a raster cannot be recoloured — the
accent colour changed once in a single afternoon, and in the light theme the
cut-outs would read as pieces of a different app.

It is loaded on demand, the first time a screen asks for a body, so it costs
nothing on the screens that never do.

One correction is applied at runtime rather than to the file: the model has
shapes its own list of muscle groups does not cover — `shins` is one, and
there is at least one more with no id — which nothing styles and which
therefore paint black. Anything that comes out black is repainted in the
colour of an unlit muscle.

```
MIT License
Copyright (c) 2025 Luca Wahlen
https://github.com/LucaWahlen/human-muscle-anatomy
```

## Phosphor Icons

The glyphs in `public/js/ui/icons.js` are Phosphor Icons (regular and fill
weights), inlined as SVG paths. MIT License, Copyright (c) 2020 Phosphor Icons.
Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files, to deal in the Software
without restriction, subject to the condition that the copyright notice and
this permission notice are included in all copies or substantial portions.
THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.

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
