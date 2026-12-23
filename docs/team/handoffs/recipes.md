# Recipes: the catalogue (23 Dec 2026)

State
- 36 dishes: `data/recipes.js` (food ids and grams), `domain/recipe-rules.js` (macros, labels, gates, difficulty, hearts), `data/strings/recipes.js` (names and steps, English first), `ui/screen-recipes.js` (the catalogue in Food › Recipes, screen `rcp`).
- "Add to diary" makes the same record as "New dish" (`recipeFood`) and opens the existing portion page. Hearts are `ST.food.rfav {id: 1 or 0}`.
- Ivan approved the look (23 Dec, variant 2 of the numbers block) and its release once an independent review has no remarks. The review's eight remarks are fixed.
- A dish handed to the diary carries `rcp` (the recipe's id): the portion page says from it that the grams are the weight before cooking. Its ⋯ offers only "Change the dish", which makes it one's own and has the field for the cooked weight.
- Pictures: 480, 720 and 1200 wide. A card takes one of the first two, a recipe's page may take the third.
- A product of one's own in place of an ingredient: a tap on an ingredient opens `rcpSwapSheet`; scan, label and search are the existing flows, whose choice comes back through `rcpPicking` / `rcpPicked` in `openPortion`, `quickFood` and `bzTap`. Kept in `ST.food.rswap {"recipe/food": {at, f}}`, `f: null` = the recipe's own again; a decision (`SYNC_DECISIONS`). `recipeNow(r)` is the recipe with those products in it; the catalogue and its cards never change. An unknown macro stays unknown, and a label or level that needs it is not shown. All sugar of a packaged product counts as free sugar, which errs high.
- A recipe made one's own ("Make it yours"): an ordinary own dish (`saveDish`, `ST.food.custom`) that carries `rcp`, whose parts say in `of` which ingredient they stand for; a part with no `of` was added. No second store: sync, tombstones, export and import are the dishes'. Its page is the screen `recipe` with `RC.rcp` (`viewRcpOwn`), so the entry, the draft and the search that adds a part are the dish editor's. `RC.was` decides whether Save is offered. The picture and the steps are read from the catalogue.
- "My recipes" is the one list of own dishes, first on the page once there is one; below it a line and "Suggested recipes". With none the page is as it was.
- Tests: `test/recipe-rules.test.js`, `test/recipes-screen.test.js`, `test/recipe-swap.test.js`, `test/recipe-own.test.js`.

Choices made while building, for Ivan to see
- The filters narrow the suggested recipes only; one's own always show.
- "New recipe" is the plus beside "My recipes"; with no own dish it is the button at the end, as before.
- Six swiping rows in the order of the day; a chosen meal, or a row of one or two, is laid out two by two.
- The stepper multiplies grams and totals; the line under it keeps one portion's figures.
- "No added sugar" is stricter than the brief: bought bread, wraps, peanut butter, tinned tomatoes, soy sauce and whey do not get it, as their packs may add some. The sheet behind the labels names those foods.
- The time of a dish holds the minutes of its steps (`test/recipe-rules.test.js`).

Open
- An own copy has no field for the cooked weight: its page counts the raw grams, and the portion page says so. A dish made from nothing, or from a recipe through ⋯ › Change the dish, still has it.
- An own copy keeps our picture; a photo of one's own can be put only on a dish made from nothing.
- No batch-cooking mode and no variations; the principles page is not built.
- The catalogue has filters and no search.
- "Add to diary" always means today, even when another day's diary was open; the time is changed on the portion page.
- The drawing beside a dish is read off words in its name (`foodPicKind`), so some differ between the languages: the burger is a cheese in English and meat in Ukrainian.
