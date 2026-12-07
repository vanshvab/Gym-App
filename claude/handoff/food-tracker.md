# Handoff: 🍽 Food tracker (7 Dec 2026)

Scope: food database, units and portions, OFF/USDA, barcode and label scanners, calories and macros, day totals, diary.
Rules: CLAUDE.md + project rules. Ship only via scripts/ship.sh. Reply to Ivan in Ukrainian; commits in English.

## State (in main)
- K3, V5, V6/V7, N1 (4-digit kcal on SE) closed. Offline crash fixed (api.js jsonRead/jsonFetch, SW index.html fallback only for navigations).
- Diary fold fix (v211): needs Ivan's check of scrolling on a real iPhone (WebKit not installed on his Mac, do not install).
- AI label reader: POST /api/food/label (deepseek-flash, then claude-haiku-5-5), no limits on labels (Haiku and DeepSeek carry no day allowance since row 81; only the abuse guard applies), per-model reasons shown in #label_why.
- Scanner: zxing-wasm in js/scan-worker.js reads EAN/UPC/ITF/Code128/DataMatrix/QRCode; gtinFrom() in domain/food.js extracts GTIN from "(01)…", FNC1, ]d2, Digital Link URLs (valid check digit required).
- Unknown code -> camera sheet opens on Label with LABEL_CODE; the product is saved under that code (rows 79-80 of the table).

## Open (table rows)
- 79-80 (P0): real prod cause of "The table could not be read" is NOT confirmed. Worker secrets/logs are invisible from the session. Ask Ivan to retry the Norfersk label; #label_why now names the model and status. Suspect: deepseek-flash refusing image input, missing key, timeout.
- Golden set: Norfersk label (Norwegian, 525kJ/125kcal, fat 5.0, carbs 0.0, protein 20.0, salt 0.1) needs Ivan's photo in the project; plus the 21-photo run per model (recording method undecided: with "no limits" the allowlist option is moot).
- Placeholder dimming (row 79 item 3): 🎨 owns the general rule. Current form has only namePh; check on screenshots.
- design-audit 🍽 rest: Add press animation + undo toast, meal time choice, «Це інший продукт», per-code value corrections (shared proposals with 🛡), diary editing (tap to edit amount/unit/time/day, copy, swipe delete with undo, "(100 g) (100 g)" label with plurals), «В обране» / «Редагувати як свій продукт» labels, recipes, F3 OFF plausibility, F4 densities, F5 female norms live check.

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
