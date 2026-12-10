# Handoff: 🍽 Food tracker (7 Dec 2026)

Scope: food database, units and portions, OFF/USDA, barcode and label scanners, calories and macros, day totals, diary.
Rules: CLAUDE.md + project rules. Ship only via scripts/ship.sh. Reply to Ivan in Ukrainian; commits in English.

## State (in main)
- K3, V5, V6/V7, N1 (4-digit kcal on SE) closed. Offline crash fixed (api.js jsonRead/jsonFetch, SW index.html fallback only for navigations).
- Diary fold fix (v211): needs Ivan's check of scrolling on a real iPhone (WebKit not installed on his Mac, do not install).
- AI label reader: POST /api/food/label (deepseek-flash, then claude-haiku-5-5), no limits on labels (Haiku and DeepSeek carry no day allowance since row 81; only the abuse guard applies), per-model reasons shown in #label_why.
- Scanner: zxing-wasm in js/scan-worker.js reads EAN/UPC/ITF/Code128/DataMatrix/QRCode; gtinFrom() in domain/food.js extracts GTIN from "(01)…", FNC1, ]d2, Digital Link URLs (valid check digit required).
- Unknown code -> camera sheet opens on Label with LABEL_CODE; the product is saved under that code (rows 79-80 of the table).

## Wave 2 (7 Dec, evening) — in main
- 9acaf03 label read: DeepSeek thinking off. Ledger shows deepseek-flash label call 7 Dec 11:45 UTC (1728/124 tokens) with no Claude fallback after it → likely read; Ivan to confirm on the Norfersk photo.
- b67a306, 852b347 diary entry edit/copy/undo; 9a5c967 Add says how much + Undo.
- 9fe15d0 food page redesign (amount + unit + "Add at HH:MM" in the bar, one block kcal/macros + one energy-split bar, one line "left for the day", composition folded, star in header, "…" = correct numbers / read label / dish change-dup-delete). "Edit as my own food" removed. My dishes: id + at, units "уся страва" + "порція", tombstone on delete.
- 04fc411 food page holds still while typing (split per 100 g, over-limit/no-target share the day slot); OFF names HTML-decoded (offText).
- Diary as meals (this wave's last ship): foodMeals/dayMeals/moveFood/mealSet in domain/food.js; meal cards, empty meals as pills, hold-and-drag (mealDrag), entry screen meal chips, mealedit screen, dishFromMeal.

## Shared number pad (kit.js) — for the logger chat and anyone
- `uiPadField({id,value,label,oninput,sug,max,attrs})` draws the field (inputmode="none": no system keyboard); a tap on any `[data-pad]` opens the pad, `padOpen(el)` / `padClose()` by hand. Keys 1–9 0 , / space ⌫ hide Done; first key replaces; `data-done="fnName"` on the field names the global function run on Done; hardware keys map to the same keys. While up: `html.pad` (tab bar away, `--padh` lifts `.k-bar`). `decNum()` reads fractions ("1 1/2" = 1.5). Test: test/number-pad.test.js. The portion uses it; the set logger still uses the system pad (screen-train.js note) — switch by drawing its fields with uiPadField.

## Wave 3 (10 Dec) — OFF photos, dish photo, F3–F5
Others changed food while this chat was idle (8–9 Dec): 39a71ea/8a7f95d (diary bar Edit/Copy/Move on iPhone), 2cf3b43 (number pad opens on tap), e0e4279 (product page no longer shakes), 122a889/56ae0dc (Professional/Soft modes, new pictures), b22c1ca/6d3e33e ("unsaved entry").
- **OFF product photo.** `https://images.openfoodfacts.org` is the one host added to `img-src` (worker/headers.js = public/_headers, SECURITY.md, PROVIDER table in docs-match-code). `offFood` keeps `food.img` only if it matches that host (`offImage`); `foodThumb(x,size)` draws it over the mannequin (class `in` on load, `onerror` removes it). Fields `image_front_small_url,image_small_url` are asked from the legacy search and the v2 product call only; search-a-licious is not asked (its `fields` support was not verifiable) — add there if it accepts them.
- **F3** OFF plausibility (`offFits`, food-sources.js): kJ slip (kcal ≈ kJ) is converted; impossible rows (>900 kcal, a macro >100 g, p+c+f >105 g) are dropped; a row whose kcal does not match Atwater from its macros gets `food.chk {by,was}` and the product page shows the `food.doubtful` line. Real OFF replies: none of 12 doubted.
- **F4** densities (food.js `liquidDensity`, `densityFromPortions`): USDA/base drinks open in ml with the density from their own cup/fl oz/tbsp/tsp portion, else by name (milk 1.03, juice/soda 1.04, cream 1.01, wine 0.99), else 1. OFF/label liquids stay 1 ml = 1 unit (their `_100g` is per 100 ml already).
- **F5** female norms (nutrients.js `NUT_AGE`, `nutRef` with `ctx.age`): magnesium 19–30, iron/calcium 51+, B6 51+, vitamin D 71+ (NIH ODS).
- **Dish photo.** Chosen from camera/gallery on the dish screen (`#rc_photo`, `rcPhotoRow/File/Drop`), shrunk (`photoShrink(file,720,.8)`), stored in IndexedDB `overhuman-photos` under `dish:<id>`; the dish carries only `ph:1/0` (never deleted). Device-only: on another device the img hides itself and the drawing stays. Copy of a dish starts with `ph:0`; deleting a dish deletes the picture. `hydratePhotos` now raises `in` on a `.ficon` parent. Test: test/food-dish-photo.test.js.

## Open
- Golden set: Norfersk photo itself is not in test/fixtures/labels (only its values in food-label.test.js) — needs Ivan's photo.
- OFF photos and search-a-licious: not verified live (sandbox has no egress to OFF); check a barcode scan on overhuman.app after deploy.
- Drag is verified in Chromium touch emulation only; check on iPhone (hold 420 ms, edge auto-scroll).
- Meal windows colour legend (mwOn) is no longer drawn in the diary (hours are gone); the gap warning stays.
- F3–F5 were not defined in the audits (only named in food-trust.test.js); read as above — tell me if Ivan meant something else.
- Dish photo is not copied when a dish is duplicated, and is not kept in the unfinished-form draft (a blob).

## Pitfalls
- Service worker controls the page: page.route can't intercept same-origin fetches after it takes control; route before SW control.
- Frozen clock blocks taps (double-tap guard): use clockRun in probe.js.
- domain.test.js carb-cycling case fails on Mon/Tue on main; test on another weekday.
- strings.test.js scans t('literal') only: never build keys as t('prefix_'+x); use a literal map (LABEL_FAIL, LABEL_WHY).
- Dynamic ship time: 20-40 min because of repeated catch-ups; always run with timeout and in background.
- GS1: a 14-digit GTIN with leading 0 is the shelf GTIN-13; HRI text "(01)…" is accepted.

## Key files
public/js/ui/screen-food.js (scanner, label flow, portion, diary), public/js/domain/food.js (GS1, addFood, limits), public/js/domain/food-label.js, public/js/scan-worker.js, public/js/data/api.js, public/js/data/strings/food.js, public/sw.js, worker/index.js (label route, aiReserve/aiAskImage).
Tests: scan-gs1, worker-label, food-label, food-label-flow, scan-config, scan, food-lookup, food-portion, food-search-net, net-safe, diary-scroll; fixtures test/fixtures/codes/.

## Agreements with other chats
- 🤖 AI: row 81 landed (limits by model strength, cheap models have no day allowance); label reads therefore need no special flag. The abuse guard (worker/ai-guard.js, 🛡: burst per minute, share of the day) still holds; each model try is one call, so a retry counts twice.
- 🎨 Design: placeholder style guideline; layout primitives.
- 🛡 Security: shared product-value proposals per code; lock_branch idea for scripts/ship.conf to shorten pushes.
- 🌐 Languages: all food strings via strings('food',…) and t(); no new Cyrillic in English.
