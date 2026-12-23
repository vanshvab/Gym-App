# Recipes: the catalogue (23 Dec 2026)

State
- 36 dishes: `data/recipes.js` (food ids and grams), `domain/recipe-rules.js` (macros, labels, gates, difficulty, hearts), `data/strings/recipes.js` (names and steps, English first), `ui/screen-recipes.js` (the catalogue in Food › Recipes, screen `rcp`).
- "Add to diary" makes the same record as "New dish" (`recipeFood`) and opens the existing portion page. Hearts are `ST.food.rfav {id: 1 or 0}`.
- Branch `pr/recipes-1223`, not shipped: waits for Ivan's yes on the screens.
- Tests: `test/recipe-rules.test.js`, `test/recipes-screen.test.js`.

Choices made while building, for Ivan to see
- The person's own dishes stand under the catalogue, unchanged.
- Six swiping rows in the order of the day; a chosen meal, or a row of one or two, is laid out two by two.
- The stepper multiplies grams and totals; the line under it keeps one portion's figures.
- "No added sugar" is stricter than the brief: bought bread, wraps, peanut butter, tinned tomatoes, soy sauce and whey do not get it, as their packs may add some.

Open
- No batch-cooking mode and no variations; the principles page is not built.
- The empty state of own dishes still says "No recipes yet" under a page of recipes: its wording needs a yes.
