# Handoff: 🍽2 Food base and food quality (13 Dec 2026)

Owner: 🍽 Food tracker. Nutrition target logic belongs to A2 (9c313f75).

## Now: food quality card — spec A of `claude/tasks/nutrition-intelligence-spec.md` (concept stage, nothing built)
- The concept is published as the artifact "Food quality card — concept" (https://claude.ai/artifact/9rejwPP7o5mQNNqu2MmiX8). It has three phone sketches: a day card under the diary, a week card in Strategy, and "What moved it" with a swap. Its numbers are examples, computed with the USDA base.
- Waiting for Ivan's / 🎯's yes on four points:
  1. Placement.
  2. "≥ value, no verdict" below 80 % known (recommended).
  3. Swaps keep the kind of food (recommended; an unrestricted search gives beans with pumpkin seeds for a burger).
  4. Sodium 2,300 mg (the app's existing nutRef) or WHO 2,000.
- A diary for the tests is made by a script (`scripts/make-fixture-*.js` → `test/fixtures/made/`), never taken from an account. Fields: date, t, name, g, per, nut, meal, mid, code, qty, unit, plus the meal definitions.
- Coverage to expect: sodium and saturated fat are known for most calories, fibre for less than half, added sugar for the least.
- Data problems, each to become a check before the card trusts a number:
  - Sodium of a fraction of a mg per 100 g: grams stored as mg.
  - Added sugar above total sugar.
  - Sodium over 1,500 mg per 100 g of a ready dish: most likely salt typed as sodium.
  - Foods logged without nutrients.
  - Diary entries do not keep their base id.
- The swap keeps the kind of food and the same P/C/F; it lowers sodium and saturated fat and adds fibre.
- Build order after the yes:
  1. Data checks, and `base` on new diary entries (addFood).
  2. `domain/food-quality.js`, one function per number, references from nutRef / meal-windows (no second copy of a number).
  3. Tests on the made diary, with values worked by hand.
  4. Register rows (docs/science/sources.md).
  5. Screens through 🎨D's kit, with rule 16 screenshots.
- Next after that: spec B3, sports-fuel rows (gels, chews, drink mixes, electrolyte tabs) from manufacturers' labels, brand-neutral, with the label source per row, plus "scan the label".

## Done: food base, in main as `0c9fd33` (v474)
- `public/js/data/foods.js` has 215 USDA SR Legacy rows (fdcId, sugars, fibre, saturated fat, sodium, free-sugar flag).
- `public/js/domain/food-base.js` provides `baseAmount`, `baseTotals`, `saltFromSodium`, `baseNeedsProfile` and `baseRefresh` (migration for recents and favourites; diaries untouched).
- Guard: food-base.js without foods.js stops with a clear sentence. `test/food-rows-loaded.test.js` checks the loading order in index.html, sw.js and every harness.
- Corrections to old values: peanut butter 598 kcal, roasted thigh 179, cooked ground beef 230, breads, cheddar, mozzarella.
- All 36 recipe ingredients are present (mapping in `claude/tasks/recipes.md` §10). No USDA row exists for skyr, kvarg, Norwegian cottage cheese, casein, oat milk, kefir or sweetener.
- Open:
  - The `other` category chip (🎨D).
  - Matvaretabellen (Ivan decides).
  - Old diary entries have no `nut`.
  - Not yet checked on the live overhuman.app.
