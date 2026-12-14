# Recipes & the Principles tab — spec (no code in main yet)

**в роботі: 🍽 Recipes & principles (Opus), since 11 Dec 21:27.** Task from Ivan through 🎯. Research behind every number: `claude/knowledge/nutrition-recipes-research.md` ("research" below).

**Status (13 Dec 19:00) — paused by the coordinator (limits) until further notice:** all 36 recipes have grams and pass their level gates, computed from the food base, which is in main since 13 Dec (`0c9fd33`, 215 USDA foods). **Pictures are in main:** commit `fc04d78` (ticket #31), full suite green (296 of 296), checked on the live site — 28 real photos + 8 AI illustrations as `public/img/recipes/<id>.webp` (1200 × 900) and `<id>-s.webp` (480 × 360), with the table "Recipe pictures" in `LICENSES.md` and `test/recipe-images.test.js`. Ivan (13 Dec 16:57): add the ones there are, he uploads further photos himself. Next: the recipes code (step 2). Screens: 🎨D 19d9bdd7.

**Decisions that override the text below (read these first):**

| When | Decision | Effect on this spec |
|---|---|---|
| 12 Dec 00:01, Ivan | Kitchen testing as a condition to publish is cancelled; recipes must be right from the start | §8 no. 5 is closed; `tested` stays in the model as optional |
| 12 Dec 00:05, 🎯 | Label thresholds, marked "our rule": **High protein ≥ 30 % of energy, Low carb ≤ 25 %, Low fat ≤ 20 % of energy**; "No added sugar", not "sugar-free"; first set 36 | Replaces the first three label rows in §4. Risk: our "Low fat" (share of energy) is not the EU claim (3 g per 100 g) — the wording goes with the legal question |
| 12 Dec 00:08, 🎯 | Levels are **Strict · Balanced · Flexible** (uk Суворо · Збалансовано · Гнучко); the tab is **Principles** (uk Принципи) | Wherever the text says Pro / Amateur / Tasty or Approach, read the new names. File names (`approach-rules.js`) are internal and may stay |
| 12 Dec 11:48, Ivan | Photos are **mixed**: a real licensed photo only where it truly matches; otherwise an AI illustration made from the recipe's exact ingredients and portion, one style, small "illustration" label. A recipe is never changed to fit a photo | §2, §3 `img.kind`, test 8, §10 |
| 13 Dec 16:31, 🎯 for Ivan | Card and catalogue patterns: one-glance card, meal sections with counts, batch cooking for 2–3 days, protein per portion highlighted. Nothing copied from the competitor page; no fake discounts | New §11 |

---

## 1. What is built

Food gets a fourth item in its switch: **Diary · Strategy · Recipes · Approach**.

| Tab | Holds | Layers |
|---|---|---|
| **Approach** (new) | Why and how we eat | 1 Concept → 2 Approaches (three levels) → 3 Rules (numbers with sources) |
| **Recipes** (extended) | 4 Recipes only: the catalogue with filters, and under it the person's own dishes | Each recipe names its level and links to that level's rules |

- **Nothing goes:** today's Recipes tab lists the person's own dishes with "New recipe" (`viewRecipes()`, `openRecipe()`). All of it stays, as a "My recipes" block of the same tab. `ui-inventory` keeps every control.
- **The switch** is the Design Director's shared component (pinned, glass, icons, slider). This spec only adds the item `approach` to `FOOD_SCOPES`.
- **Tab name.** Recommended: en **Approach** / uk **Підхід** (Ivan's word, and it names what is inside: three approaches). Shorter alternative if four items do not fit on an iPhone SE: en **Guide** / uk **Гід**. 🎨D checks the fit.
- **Level names.** Recommended: en **Pro · Amateur · Tasty**, uk **Профі · Аматор · Смачно**, each with one line under it: "Contest-prep precision" / "Solid macros, real life" / "Good food, decent macros". "Mr. Olympia" is not used anywhere: registered trademark, and an untested contest (research §2).

## 2. Sources and licences (short form; full table in research §6)

| Source | Text | Photo | Use |
|---|---|---|---|
| Our own recipes: ingredients are facts, steps written by us | ours | — | **the whole catalogue** |
| Our own photo of the cooked dish | — | ours | **yes, best** |
| A real, found photo of the same dish: CC0 / public domain, Unsplash License, Pexels License, CC BY with attribution | — | per photo, recorded in `claude/knowledge/recipe-photos.md` | **yes, where it truly matches**; no CC BY-SA, NC or ND, nothing from food blogs or recipe sites |
| AI illustration made from our own recipe (Ivan, 12 Dec) | — | ours under the tool's terms; prompt, tool and date recorded in the manifest | **yes, where no real photo truly matches**; labelled "illustration"; the served file carries the IPTC AI mark in its XMP (a resized copy cannot keep the generator's C2PA signature; the originals are kept, see the manifest) |
| USDA FoodData Central, ingredient numbers | CC0 | — | **yes** (already our base) |
| USDA MyPlate Kitchen | attribution required; some recipes are not USDA's own; no licence statement | origin not stated | ideas only; photos no |
| NHS Healthier Families | all rights reserved, no commercial use | same | no |
| based.cooking, Wikibooks | see research | see research | not for the catalogue |
| Recipe sites, blogs, videos, the bought guide | protected | protected | **never** |

Rule for every author of a recipe here: write from the ingredient list and your own method; never open another recipe's text while writing; no headnote, structure or photo taken from anywhere.

## 3. Data model

Plain JS globals, no build. New files (owner 🍽 Recipes): `data/recipes.js` (the catalogue), `domain/recipe-rules.js` (pure maths: macros, labels, gates), `domain/approach-rules.js` (the rules table and sources), `data/strings/recipes.js` and `data/strings/approach.js` (`strings()` with English first, Ukrainian beside it). No DICT entries, no Cyrillic in code.

```js
// data/recipes.js — one record
{ id:'pro-egg-white-oat-plate',   // stable, kebab-case, never reused
  level:'pro',                    // 'pro' | 'amateur' | 'tasty'
  meals:['breakfast'],            // 'breakfast'|'snack1'|'lunch'|'snack2'|'dinner'; one or two
  sweet:false,                    // true = also listed under Sweets
  diff:1,                         // 1 easy | 2 medium | 3 advanced — checked against the rubric below
  time:{prep:5,cook:10},          // minutes
  tech:['simmer','pan'],          // techniques used; feeds the difficulty rubric
  servings:1,
  items:[{base:'egg-white',g:250},{base:'spinach',g:60}, …],  // ids of FOOD_BASE, grams in the state the base names
  trace:['salt','pepper','cinnamon'],   // whitelist only, carries no macros
  cookedG:null,                   // finished weight in grams, measured at the test cook; null until then
  steps:6,                        // step texts live in strings: recipes.<id>.s1 … s6
  img:{kind:'found',page:'https://…',author:'…',licence:'Unsplash',checked:'2026-12-13'},  // files by id: public/img/recipes/<id>.webp and <id>-s.webp
  // or img:{kind:'generated',tool:'…',checked:'2026-12-13'} — drawn with the "illustration" label; or img:{kind:'own',author:'…'}
  batch:3,                        // optional: the dish keeps and scales; largest number of portions to cook at once (§11)
  vars:[{swap:['rice-w-r','rice-b-r']}],  // optional variations as ingredient swaps, so the numbers are recomputed (§11)
  tested:null }                   // {by,at} once someone has cooked it; null = not kitchen-tested
```

- Name and one-line description: `recipes.<id>.name`, `recipes.<id>.sub`. Steps: `recipes.<id>.s<n>`.
- **Ingredients only by base id.** Anything with energy must be in `FOOD_BASE`. `trace` is a fixed whitelist of things under 5 kcal a serving (salt, pepper, dried and fresh herbs, spices, vinegar, a squeeze of lemon, capers, baking powder, a non-sugar sweetener). Lemon juice used by the spoon is an ingredient (§10). Water is an ingredient with 0 kcal.
- **Nothing about the person is stored here.** The catalogue is app data. Proposed: "Add to diary" goes through the existing dish path (`recipeFood()` → portion screen), so saving and sync stay the existing layer; to be confirmed with 🍽 Food tracker in step 2.
- **Images:** vendored under `public/img/recipes/` in two sizes per id (page 1200 × 900, card 480 × 360), not precached; each id has a row in the `LICENSES.md` table "Recipe pictures", which `test/recipe-images.test.js` holds against the folder. The `img` fields here must agree with that table (test 8).

**Difficulty rubric (code checks the stored `diff` against it)**

| Level | All of |
|---|---|
| 1 Easy | ≤ 20 min in total, ≤ 6 ingredients with energy, one heat source or none, no technique beyond chop / mix / boil / pan |
| 2 Medium | ≤ 45 min, or two things cooking at once, or a batter or sauce that has to come together |
| 3 Advanced | > 45 min, or oven and hob timed together, or a technique that can fail (setting, emulsion, dough) |

## 4. Rules in code

All in `domain/recipe-rules.js`, each constant with its source id beside it. Energy shares use 4/4/9 kcal per gram of protein / carbohydrate / fat, so they do not depend on water lost in cooking.

**Macros per serving** = Σ (base per 100 g × grams ÷ 100) ÷ servings. No AI, no typed-in totals.

**Labels (any level)**

| Label | Rule | Source |
|---|---|---|
| High protein | protein ≥ 20 % of energy | EU Reg. 1924/2006 Annex |
| Low carb | carbohydrate ≤ 26 % of energy | research definition (Feinman 2015) |
| Low fat | fat ≤ 3 g per 100 g of the finished dish — shown only when `cookedG` is measured or the recipe is no-cook | EU Reg. 1924/2006 Annex |
| No added sugar | no ingredient flagged `freeSugar` | EU Annex; WHO 2015 |
| High fibre | fibre ≥ 3 g per 100 kcal | EU Reg. 1924/2006 Annex |

"Sugar-free" is deliberately absent: its legal line is 0.5 g sugars per 100 g, which yogurt, fruit and vegetables all exceed. The honest wording is **No added sugar**.

**Level gates — a recipe carrying a level must pass them (our rules, derivation in research §4)**

| Per serving | Pro | Amateur | Tasty |
|---|---|---|---|
| Protein share of energy | ≥ 30 % | ≥ 25 % | ≥ 20 % |
| Protein amount: meal / snack or sweet | ≥ 30 g / ≥ 20 g | ≥ 30 g / ≥ 20 g | ≥ 20 g / ≥ 10 g |
| Fat share of energy | ≤ 25 % | ≤ 35 % | — |
| Free sugars | none | ≤ 5 % of energy | ≤ 10 % of energy |
| Energy density | ≤ 100 kcal per 100 g | — | — |

**Needed from the food base (owner 🍽 Food tracker — a request, not my file):**

1. Per ingredient used in recipes: sugars, fibre, saturated fat (USDA SR Legacy, the same rows the base already cites) and a `freeSugar` flag. Until then only the macro labels and gates can run.
2. New ingredients: done — every ingredient of the final 36 is in the base at `f468c96` (§10).

## 5. Tests (step 2; each must be able to fail)

| # | Test | Expected value comes from |
|---|---|---|
| 1 | Every `base` id exists; every gram value is a sane amount | the real `FOOD_BASE` |
| 2 | Macros of every recipe | a table worked by hand from the base rows, with the sum written out |
| 3 | Every recipe passes the gates of its own level; every label shown is true | the tables above, coded a second time in the test |
| 4 | Property: scaling servings scales macros and leaves shares unchanged; adding water changes density only | independent formula, 2 000 random recipes |
| 5 | Mutation: each threshold moved by one step turns at least one test red | — |
| 6 | Every recipe has name, description and all steps in English and Ukrainian; no Cyrillic in English, no English interface words in Ukrainian | key scan |
| 7 | `diff` matches the rubric; time > 0; meals and level are from the lists | rubric coded in the test |
| 8 | Every image file exists and has a row in the photo manifest; `kind` is `own`, `found` or `generated`; a found photo has a `LICENSES.md` line, a licence on the allowed list and its credit text; a generated one has its tool and check date and is drawn with the "illustration" label | file system and the manifest |
| 11 | Batch mode: N portions = N × every gram, per-portion numbers unchanged; a variation's numbers equal the recipe recomputed with the swap; a variation that fails the level's gates is red | independent formula; the gates coded in the test |
| 9 | Every rule in `approach-rules.js` has a source that exists, and any number the app already has is read from `domain/nutrition.js`, not typed again | constant comparison |
| 10 | Screens (🎨D): filters keep their value after reload and sync; rule 16 checklist on SE / 13 / Pro Max, dark and light, en and uk | running app |

## 6. Approach tab — structure for 🎨D

All text through keys; every number comes from `approach-rules.js`; every rule row has a grade chip (A–D) and opens its sources. No popup inside a popup: a rule's sources are a screen of their own with Back.

| Layer | Content | Form |
|---|---|---|
| **1 Concept** | Seven short statements (research §1): energy balance; protein and training; more protein when lean and dieting; timing is a convenience; the diet you keep wins; food quality is how you stay full; a stricter level is a phase, not a rank | Short cards, one number as the example in each |
| **2 Approaches** | Three cards: who it is for, what it asks of you, what it costs, how long (research §2) | Card per level; tap opens its rules |
| **3 Rules** | Per level: rate of change, protein a day and a meal, fat, carbs, fibre, free sugars, discretionary food, meal pattern (research §3) — then "Rules for a recipe" (§4 here) | Rows: rule, number, grade; "our rule" marked as such |

- The Pro level opens with **one short line about the risks** and nothing else: no age gate, no legal review (Ivan, 11 Dec 22:53). Draft: en "Contest-level dieting is a short phase with a real cost: hunger, low energy, mood. It is not a way to eat all year." / uk «Дієта рівня змагань — це коротка фаза зі справжньою ціною: голод, брак сил, настрій. Так не їдять цілий рік.»
- From a recipe: the level chip opens Approach › Rules of that level; Back returns to the recipe with its scroll.
- Recipes filters: level, meal (Breakfast · Snack 1 · Lunch · Snack 2 · Dinner), Sweets, and the labels. Stored through `viewOf` / `viewSet`.

## 7. Six samples (two per level)

Macros below are computed by a script from the app's own `FOOD_BASE` and cross-checked by hand on two of them. Times and difficulty are estimates until someone cooks the dish; nothing has been kitchen-tested. These six were written before the photo search; the photos belong to the 36 dishes in §10, and each sample differs from its §10 dish in some ingredient, so the samples show the format, not the final set. Grams are in the state the base names (raw cod, dry oats, boiled broccoli).

| # | Recipe | Level · meal | kcal | P | C | F | P / C / F % of energy | Labels | Gates |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Egg-white omelette, blueberry oats | Pro · breakfast | 342 | 35.5 | 42.1 | 3.7 | 41 / 49 / 10 | High protein, No added sugar | pass (49 kcal/100 g with the cooking water) |
| 2 | Cod with broccoli and salad | Pro · dinner | 399 | 52.8 | 25.7 | 11.2 | 51 / 25 / 24 | High protein, Low carb, No added sugar | pass (53 kcal/100 g) |
| 3 | Chicken and rice bowl | Amateur · lunch | 576 | 44.4 | 70.4 | 12.3 | 31 / 49 / 19 | High protein, No added sugar | pass |
| 4 | Yogurt berry bowl | Amateur · snack 2 | 343 | 31.7 | 39.5 | 7.8 | 36 / 45 / 20 | High protein, Low fat (1.8 g/100 g, no-cook); No added sugar only with a peanut butter that is 100 % peanuts | pass |
| 5 | Beef and tomato pasta | Tasty · dinner | 665 | 40.3 | 71.6 | 23.6 | 24 / 43 / 32 | High protein, No added sugar | pass |
| 6 | Banana-oat pancakes with dark chocolate | Tasty · sweets | 524 | 30.3 | 60.0 | 19.0 | 23 / 45 / 32 | High protein | pass if the chocolate's sugar is ≤ 10 % of energy (needs sugar data) |

Sample 2 sits one point under two limits (carbs 25 % against 26, fat 24 % against 25); in the catalogue a recipe should clear its gates with room.

### 1. Egg-white omelette with spinach and tomato, blueberry oats · Омлет із білків зі шпинатом і томатом, вівсянка з лохиною
Pro · Breakfast · Easy · 15 min · 1 serving

Egg white 250 g · spinach 60 g · tomato 100 g · rolled oats, dry 40 g · blueberries 50 g · water 200 ml · salt, pepper, cinnamon

1. Put the oats and the water in a small pot, bring to a simmer and cook 4–5 minutes, stirring, until thick. Take off the heat and cover.
2. Dice the tomato. Heat a non-stick pan over medium heat with no oil.
3. Put the spinach in the dry pan and stir about 1 minute until it wilts. Add the tomato for 30 seconds.
4. Pour the egg whites over the vegetables, season, and lower the heat. As the edges set, pull them to the centre so the liquid runs underneath: 3–4 minutes in all.
5. When the top is just set, fold the omelette in half and slide it onto a plate.
6. Spoon the oats into a bowl, top with the blueberries and a pinch of cinnamon.

1. Всип пластівці в невелику каструлю, залий водою, доведи до слабкого кипіння і вари 4–5 хвилин, помішуючи, поки загусне. Зніми з вогню й накрий.
2. Наріж томат кубиками. Розігрій сковороду з антипригарним покриттям на середньому вогні без олії.
3. Поклади шпинат на суху сковороду й мішай близько хвилини, поки осяде. Додай томат на 30 секунд.
4. Влий білки на овочі, посоли, поперчи і зменш вогонь. Коли краї схопляться, зсувай їх до середини, щоб рідке затікало під низ: усього 3–4 хвилини.
5. Щойно верх схопиться, склади омлет навпіл і переклади на тарілку.
6. Виклади вівсянку в миску, зверху лохина і дрібка кориці.

### 2. Cod with broccoli and tomato-cucumber salad · Тріска з броколі та салатом із томатів і огірка
Pro · Dinner · Easy · 20 min · 1 serving

Cod fillet, raw 250 g · broccoli 200 g · spinach 50 g · tomato 150 g · cucumber 100 g · olive oil 8 g · lemon juice, salt, pepper, dried dill

1. Bring a pot of salted water to the boil. Cut the broccoli into florets.
2. Pat the cod dry with paper and season both sides with salt, pepper and dill.
3. Heat half the oil in a non-stick pan over medium-high heat. Lay the fish in and leave it 3–4 minutes, until the underside is golden.
4. Turn the fish, lower the heat to medium and cook 2–3 minutes more, until it flakes easily and is no longer glassy in the centre.
5. Meanwhile boil the broccoli 3–4 minutes, until bright green and just tender. Drain well.
6. Slice the tomato and cucumber and toss with the spinach, the rest of the oil, lemon juice and a pinch of salt.
7. Plate the fish with the broccoli and the salad and squeeze lemon over the fish.

1. Закипʼяти каструлю підсоленої води. Розбери броколі на суцвіття.
2. Обсуши тріску паперовим рушником, посоли, поперчи й посип кропом з обох боків.
3. Розігрій половину олії на антипригарній сковороді на вогні трохи вище середнього. Поклади рибу й не рухай 3–4 хвилини, поки низ стане золотистим.
4. Переверни рибу, зменш вогонь до середнього і готуй ще 2–3 хвилини, поки вона легко розпадатиметься на пластівці й не буде склистою всередині.
5. Тим часом вари броколі 3–4 хвилини, поки стане яскраво-зеленою і ледь мʼякою. Добре відцідь.
6. Наріж томат і огірок, змішай зі шпинатом, рештою олії, лимонним соком і дрібкою солі.
7. Виклади рибу з броколі та салатом і збризни рибу лимоном.

### 3. Chicken and rice bowl with broccoli and carrot · Боул із куркою, рисом, броколі та морквою
Amateur · Lunch · Easy · 25 min · 1 serving

Chicken breast, raw 160 g · white rice, dry 70 g · broccoli 120 g · carrot 60 g · olive oil 7 g · water 150 ml · salt, pepper, paprika, garlic powder

1. Rinse the rice. Put it in a pot with the water and a pinch of salt, bring to the boil, cover and cook on the lowest heat 12 minutes. Leave it covered, off the heat, 5 minutes more.
2. Cut the chicken into 2 cm pieces and season with salt, pepper, paprika and garlic powder.
3. Cut the broccoli into small florets and slice the carrot thinly.
4. Heat the oil in a pan over medium-high heat. Add the chicken in one layer and cook 5–6 minutes, turning, until browned and no longer pink inside (74 °C in the centre).
5. Boil or steam the broccoli and carrot 3–4 minutes, until just tender. Drain.
6. Fluff the rice with a fork, put it in a bowl and top with the chicken and vegetables.

1. Промий рис. Поклади в каструлю з водою і дрібкою солі, доведи до кипіння, накрий і вари на найменшому вогні 12 хвилин. Зніми з вогню й залиш під кришкою ще на 5 хвилин.
2. Наріж курку шматочками по 2 см, посоли, поперчи, посип паприкою і сушеним часником.
3. Розбери броколі на дрібні суцвіття, моркву наріж тонкими кружальцями.
4. Розігрій олію на сковороді на вогні трохи вище середнього. Виклади курку в один шар і смаж 5–6 хвилин, перевертаючи, поки підрумʼяниться і не буде рожевою всередині (74 °C у центрі).
5. Відвари або приготуй на парі броколі й моркву 3–4 хвилини, поки стануть ледь мʼякими. Відцідь.
6. Розпуши рис виделкою, виклади в миску, зверху курка й овочі.

### 4. Greek yogurt bowl with berries, oats and peanut butter · Грецький йогурт із ягодами, вівсянкою та арахісовою пастою
Amateur · Snack 2 · Easy · 5 min · 1 serving · no cooking

Greek yogurt, non-fat 250 g · strawberries 100 g · blueberries 50 g · rolled oats, dry 20 g · peanut butter 10 g

1. Spoon the yogurt into a bowl.
2. Remove the strawberry stalks and halve the berries. Add them with the blueberries.
3. Sprinkle the oats on top.
4. Add the peanut butter in small dots, or stir it in. Eat straight away, or chill 2 hours if you like the oats soft.

1. Виклади йогурт у миску.
2. Прибери хвостики з полуниці й розріж ягоди навпіл. Додай їх разом із лохиною.
3. Посип зверху пластівцями.
4. Додай арахісову пасту маленькими крапками або вмішай. Їж одразу або постав у холодильник на 2 години, якщо любиш мʼякі пластівці.

### 5. Beef and tomato pasta · Паста з яловичиною і томатами
Tasty · Dinner · Medium · 30 min · 1 serving

Ground beef 90 % lean, raw 120 g · pasta, dry 80 g · tomato 200 g · carrot 40 g · olive oil 5 g · cheddar 15 g · salt, pepper, dried oregano

1. Put a large pot of salted water on to boil. Grate the carrot and dice the tomatoes.
2. Heat the oil in a deep pan over medium heat and cook the carrot 2 minutes.
3. Turn the heat up, add the beef and break it up with a spoon. Cook 4–5 minutes, until no pink is left.
4. Add the tomatoes, salt, pepper and oregano. Simmer without a lid 10–12 minutes, stirring now and then, until the tomatoes fall apart into a sauce.
5. Meanwhile cook the pasta 1 minute less than the packet says. Keep half a cup of the cooking water, then drain.
6. Put the pasta in the sauce with 2–3 tablespoons of the cooking water and cook together 1 minute.
7. Serve with the cheese grated on top.

1. Постав велику каструлю підсоленої води. Натри моркву, томати наріж кубиками.
2. Розігрій олію в глибокій сковороді на середньому вогні й готуй моркву 2 хвилини.
3. Додай вогню, поклади фарш і розбий його ложкою. Смаж 4–5 хвилин, поки не зникне рожевий колір.
4. Додай томати, сіль, перець і орегано. Туши без кришки 10–12 хвилин, час від часу помішуючи, поки томати розваряться в соус.
5. Тим часом вари пасту на хвилину менше, ніж написано на пачці. Залиш пів склянки води з-під пасти, решту злий.
6. Переклади пасту в соус, додай 2–3 столові ложки тієї води і прогрій разом 1 хвилину.
7. Подавай, натерши зверху сир.

### 6. Banana-oat pancakes with dark chocolate · Бананово-вівсяні панкейки з чорним шоколадом
Tasty · Sweets · Medium · 20 min · 1 serving (about 6 small pancakes)

Banana 100 g · eggs 100 g (2) · rolled oats, dry 40 g · cottage cheese 100 g · dark chocolate 10 g · cinnamon, salt, baking powder

1. Blend the banana, eggs, oats, cottage cheese, cinnamon, a pinch of salt and half a teaspoon of baking powder until smooth. By hand: mash, then whisk hard; the batter will be coarser. Rest it 5 minutes so the oats thicken it.
2. Heat a non-stick pan over medium-low heat. A good non-stick pan needs no oil.
3. Pour in batter for pancakes about 8 cm wide. Cook 2–3 minutes, until bubbles appear and the edges look dry.
4. Turn gently and cook 1–2 minutes more. Repeat with the rest of the batter.
5. Chop the chocolate and scatter it over the hot pancakes so it melts.

1. Збий блендером банан, яйця, пластівці, сир, корицю, дрібку солі та пів чайної ложки розпушувача до однорідності. Без блендера: розімни і сильно збий вінчиком, тісто буде грубішим. Дай постояти 5 хвилин, щоб пластівці його загустили.
2. Розігрій антипригарну сковороду на вогні трохи нижче середнього. Добрій антипригарній сковороді олія не потрібна.
3. Наливай тісто на панкейки завширшки близько 8 см. Готуй 2–3 хвилини, поки зʼявляться бульбашки, а краї підсохнуть.
4. Обережно переверни і готуй ще 1–2 хвилини. Так само приготуй решту тіста.
5. Подрібни шоколад і посип ним гарячі панкейки, щоб він розтанув.

## 8. Decisions for Ivan (one batch)

**All eight are closed** (see the decisions table at the top): no. 1 gates as written, labels by the 12 Dec thresholds; no. 2 "No added sugar"; no. 3 Strict · Balanced · Flexible; no. 4 mixed photos; no. 5 no kitchen-test condition; no. 6 36 recipes; no. 7 Principles; no. 8 one short risk line before Strict. The table below is kept as the record of what was asked.

| # | Question | Recommendation |
|---|---|---|
| 1 | Rules for a recipe: the labels and the level gates in §4 | **Yes as written.** Labels follow EU law and one research definition; the gates are our own and are shown as "our rule" |
| 2 | "Sugar-free" | Replace with **No added sugar**; "sugar-free" cannot be true for food with dairy, fruit or vegetables |
| 3 | Level names and the Olympia reference | **Pro · Amateur · Tasty**; describe Pro as contest prep for a natural athlete; no "Mr. Olympia" in the app |
| 4 | Photos | **Decided: real found photos** of the same dish or one that looks very close, under an allowed licence; a recipe with no honest photo is swapped for an equal one (same level and meal). Earlier recommendation (generated, labelled) is withdrawn |
| 5 | Kitchen testing | **Every recipe is cooked once before it is published** (confirms times, steps, finished weight for "Low fat" and density). Who cooks is Ivan's call; untested recipes stay out |
| 6 | Size of the first set | **36**: 3 levels × 6 groups × 2. Then grow to 54 |
| 7 | Tab name | **Approach / Підхід** |
| 8 | Pro level | **Decided: one short risk line, no 18+, no legal chat** (draft in §6) |

## 9. Step 2 — plan after the "yes"

| Order | Work | Owner |
|---|---|---|
| 1 | Base additions: sugars, fibre, saturated fat, `freeSugar`, missing staples | 🍽 Food tracker (through 🎯) |
| 2 | `domain/recipe-rules.js`, `domain/approach-rules.js` with tests 1–5, 7, 9 | 🍽 Recipes |
| 3 | First 36 recipes in `data/recipes.js`, strings en + uk, tests 2, 3, 6 | 🍽 Recipes; uk checked by 🌐 |
| 4 | Photos: done for the first set — 36 pictures copied, cropped and in main (`fc04d78`) with their `LICENSES.md` rows and test. Left: the credit line or "illustration" label on the card and page, and test 8 once `data/recipes.js` exists. Ivan adds or replaces photos himself (kind "Own photo" in the table) | 🍽 Recipes |
| 5 | Screens: Approach tab, Recipes catalogue and filters, recipe page; `FOOD_SCOPES` item | 🎨D |
| 6 | Legal questions (research §7) | legal chat through 🎯 |

Risks: four items in the Food switch may be tight on an iPhone SE; gates one point from a limit make fragile recipes (keep a margin); a found photo shows someone else's cooking, so each one is checked by eye against the recipe (same main ingredients, same form on the plate) and the recipe is swapped when nothing honest exists.

## 10. The 36 recipes — final set with grams (13 Dec)

Computed by a script from `FOOD_BASE` at commit `f468c96` (215 rows; the data file `foods.js` is identical in main, where the base landed as `0c9fd33`); the same sums go into `domain/recipe-rules.js` with a hand-worked table as the test's expected values. Grams are per serving, in the state the base names (raw chicken, dry rice and oats). Ids carry no level, so a recipe can move level without a new id. **All 36 pass the gates of their level** (§4): protein share and grams, fat share, free sugars, and for Strict the energy density. Steps, times, difficulty and the en + uk texts are step 2.

| # | id | Level · meal | Dish | Items (base id, g) | kcal | P | C | F | P / C / F % | Fibre | Image |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | spinach-omelette | Strict · breakfast | Spinach and tomato omelette | egg-raw 50, egg-white 250, spinach 60, tomato 100 | 233 | 36.2 | 8.2 | 5.7 | 63 / 14 / 22 | 2.5 | photo |
| 2 | protein-oats | Strict · breakfast | Protein oatmeal with banana, blueberries and chia | oats-r 50, whey 32, blueb 60, banana 50, chia 5, water 250 | 405 | 33.4 | 58.1 | 5.6 | 32 / 56 / 12 | 10.5 | photo |
| 3 | yogurt-berries | Strict · snack 1 | Greek yogurt with berries | gy-0 250, strawb 100, blueb 50 | 208 | 26.6 | 23.9 | 1.4 | 49 / 45 / 6 | 3.2 | photo |
| 4 | cottage-toast | Strict · snack 1 | Cottage cheese on whole-wheat toast with tomato | cottage-1 150, bread-ww 32, tomato 60 | 199 | 23.1 | 20.1 | 2.7 | 47 / 41 / 12 | 2.6 | photo |
| 5 | chicken-rice-broccoli | Strict · lunch | Chicken breast with brown rice, broccoli and red pepper | chk-raw 180, rice-b-r 50, broc-raw 150, pepper-red 80, olive-oil 5, lemon-j 10, water 110 | 518 | 49.3 | 53.5 | 12.1 | 38 / 41 / 21 | 7.4 | photo |
| 6 | shrimp-stirfry | Strict · lunch | Shrimp with broccoli and bell pepper | shrimp-c 200, broc-raw 200, pepper-red 100, garlic 6, soy-sauce-ls 15, olive-oil 5 | 354 | 56.3 | 22.4 | 6.8 | 60 / 24 / 16 | 7.5 | photo |
| 7 | banana-shake | Strict · snack 2 | Banana protein shake | banana 100, milk-0 250, whey 32 | 287 | 34.6 | 37.3 | 1.1 | 47 / 50 / 3 | 3.6 | photo |
| 8 | veg-yogurt-dip | Strict · snack 2 | Vegetable sticks with Greek yogurt dip | gy-0 200, cucumber 120, carrot 80, pepper-red 80, garlic 3 | 194 | 23.0 | 25.0 | 1.3 | 45 / 49 / 6 | 4.6 | illustration |
| 9 | cod-greens | Strict · dinner | Cod with broccoli and tomato-cucumber salad | cod-r 250, broc 200, spinach 50, tomato 150, cucumber 100, olive-oil 6, lemon-j 10 | 384 | 52.8 | 26.3 | 9.2 | 53 / 26 / 21 | 10.0 | illustration |
| 10 | tuna-salad | Strict · dinner | Tuna salad with egg, rocket and tomatoes | tuna-can 150, egg-boil 50, tomato 120, rocket 40, lemon-j 10 | 285 | 46.7 | 7.4 | 7.0 | 67 / 11 / 23 | 2.1 | photo |
| 11 | eggwhite-pancakes | Strict · sweets | Egg-white oat pancakes with yogurt and strawberry | egg-white 150, oats-r 40, banana 60, gy-0 60, strawb 60 | 338 | 28.8 | 48.6 | 3.5 | 34 / 57 / 9 | 6.8 | photo |
| 12 | baked-apple | Strict · sweets | Baked apple with cinnamon yogurt | apple 182, gy-0 220 | 224 | 23.0 | 33.0 | 1.2 | 39 / 56 / 5 | 4.4 | illustration |
| 13 | eggs-on-toast | Balanced · breakfast | Scrambled eggs on whole-wheat toast with tomatoes and mushrooms | egg-raw 100, egg-white 100, bread-ww 64, tomato 100, mushroom 100 | 396 | 35.5 | 35.9 | 12.4 | 36 / 36 / 28 | 6.0 | photo |
| 14 | overnight-oats | Balanced · breakfast | Overnight oats with yogurt, blueberries and raspberries | oats-r 50, gy-0 220, milk-0 100, blueb 50, raspb 50 | 408 | 33.4 | 60.0 | 4.7 | 32 / 58 / 10 | 9.5 | photo |
| 15 | tuna-sandwich | Balanced · snack 1 | Tuna sandwich with tomato and rocket | bread-ww 64, tuna-can 100, gy-0 30, tomato 50, rocket 15 | 308 | 37.4 | 30.9 | 3.4 | 49 / 41 / 10 | 4.7 | photo |
| 16 | cottage-berries | Balanced · snack 1 | Cottage cheese with blackberries and oats | cottage 200, oats-r 20, blackb 80 | 272 | 24.8 | 30.8 | 6.3 | 35 / 44 / 20 | 6.3 | photo |
| 17 | burrito-bowl | Balanced · lunch | Chicken burrito bowl with rice, black beans, corn and peppers | chk-raw 160, rice-w-r 60, bean-c 80, corn-can 50, pepper-red 80, gy-0 40, lemon-j 10, olive-oil 5 | 641 | 53.4 | 81.0 | 11.0 | 34 / 51 / 16 | 10.4 | photo |
| 18 | pork-potatoes | Balanced · lunch | Pork tenderloin with roasted potatoes and carrots | pork-tend-r 180, pot-raw 250, carrot 100, olive-oil 8 | 500 | 43.9 | 53.4 | 12.4 | 35 / 43 / 22 | 8.1 | illustration |
| 19 | yogurt-bowl | Balanced · snack 2 | Greek yogurt bowl with banana, strawberries, oats, chia and peanut butter | gy-0 250, banana 60, strawb 80, oats-r 20, pb 10, chia 5 | 386 | 32.4 | 46.7 | 9.4 | 32 / 47 / 21 | 7.4 | photo |
| 20 | berry-smoothie | Balanced · snack 2 | Berry, banana and yogurt smoothie | gy-0 200, milk-1 150, blueb 60, raspb 60, banana 60 | 300 | 27.3 | 44.2 | 3.1 | 35 / 56 / 9 | 6.9 | photo |
| 21 | chili | Balanced · dinner | Beef and black bean chili | beef90-r 150, bean-c 120, tom-crush 200, onion 60, garlic 6, pepper-red 80 | 540 | 45.7 | 55.4 | 16.5 | 33 / 40 / 27 | 17.1 | illustration |
| 22 | chicken-curry | Balanced · dinner | Chicken curry with rice | chk-raw 170, rice-w-r 60, gy-0 60, tom-crush 150, onion 60, garlic 6, olive-oil 6 | 592 | 52.1 | 68.7 | 11.6 | 35 / 47 / 18 | 4.8 | photo |
| 23 | chia-pudding | Balanced · sweets | Chia pudding with raspberries | chia 25, milk-0 150, gy-0 150, raspb 80 | 303 | 25.5 | 32.9 | 9.0 | 32 / 42 / 26 | 13.8 | photo |
| 24 | syrnyky | Balanced · sweets | Cottage cheese pancakes (syrnyky) with yogurt and berries | cottage-1 200, egg-raw 50, oats-r 30, butter 5, strawb 60, blueb 30, gy-0 50 | 431 | 40.8 | 36.8 | 13.2 | 38 / 34 / 28 | 4.9 | photo |
| 25 | avocado-egg-toast | Flexible · breakfast | Avocado toast with fried egg | bread-ww 64, avocado 50, egg-raw 100, lemon-j 5 | 385 | 21.6 | 32.6 | 19.1 | 22 / 34 / 44 | 7.2 | photo |
| 26 | shakshuka | Flexible · breakfast | Shakshuka with toasted bread | egg-raw 150, bread-ww 32, tom-crush 250, pepper-red 80, onion 50, garlic 6, olive-oil 7 | 487 | 28.6 | 44.4 | 23.4 | 23 / 35 / 42 | 9.3 | photo |
| 27 | yogurt-honey-walnut | Flexible · snack 1 | Greek yogurt with honey and walnuts | gy-full 200, honey 7, walnut 15 | 313 | 20.3 | 15.8 | 19.8 | 25 / 20 / 55 | 1.0 | illustration |
| 28 | quesadilla | Flexible · snack 1 | Chicken quesadilla | tortilla-w 49, chk-cook 80, cheddar 30, pepper-red 50 | 411 | 36.1 | 28.2 | 16.7 | 35 / 28 / 37 | 2.2 | photo |
| 29 | caesar | Flexible · lunch | Chicken Caesar salad | chk-raw 160, romaine 150, bread-w 25, parmesan 15, gy-0 40, olive-oil 8, lemon-j 10, garlic 3 | 444 | 49.7 | 20.9 | 17.4 | 45 / 19 / 36 | 3.9 | photo |
| 30 | salmon-mash | Flexible · lunch | Salmon on mashed potatoes with spinach and carrot | salmon-r 150, pot-raw 250, milk-1 40, spinach 80, carrot 60, olive-oil 5 | 609 | 40.1 | 54.4 | 26.2 | 26 / 35 / 38 | 8.7 | photo |
| 31 | caprese | Flexible · snack 2 | Caprese salad | mozz-ps 80, tomato 200, olive-oil 5 | 283 | 21.2 | 10.0 | 18.1 | 29 / 14 / 57 | 2.4 | photo |
| 32 | turkey-cheese-sandwich | Flexible · snack 2 | Turkey and cheese sandwich | bread-ww 64, turkey-c 60, cheddar 21, tomato 50, romaine 20 | 347 | 31.6 | 30.7 | 10.7 | 37 / 36 / 28 | 4.9 | illustration |
| 33 | bolognese | Flexible · dinner | Spaghetti with beef and tomato sauce | beef90-r 120, pasta-r 80, tom-crush 200, carrot 40, onion 40, garlic 3, olive-oil 5, parmesan 10 | 692 | 42.2 | 83.2 | 21.4 | 24 / 48 / 28 | 8.2 | photo |
| 34 | burger | Flexible · dinner | Beef burger with cheese, salad and yogurt-tomato sauce | beef90-r 130, bun 60, cheddar 21, tomato 40, romaine 20, onion 15, cucumber 20, gy-0 30, tom-paste 5 | 522 | 40.9 | 37.1 | 22.7 | 32 / 29 / 40 | 2.5 | photo |
| 35 | banana-pancakes | Flexible · sweets | Banana-oat pancakes with dark chocolate | banana 100, egg-raw 100, oats-r 40, cottage 100, darkchoc 10 | 524 | 30.3 | 60.0 | 19.0 | 23 / 45 / 32 | 7.7 | illustration |
| 36 | choc-yogurt-mousse | Flexible · sweets | Chocolate yogurt mousse with strawberries | gy-full 200, cocoa 10, darkchoc 10, strawb 80, honey 5 | 317 | 21.3 | 28.7 | 15.9 | 25 / 33 / 42 | 6.4 | photo |

**What changed against the 11 Dec list, and why (Ivan, 12 Dec: a recipe is not bent to a photo).** Where the photo-fit change touched the macros (no. 2, 4, 8, 9, 10, 16, 30, 35) both versions were computed; the other changes were swaps of one berry or vegetable for another and were judged by reading the lists.

| # | Decision | Numbers |
|---|---|---|
| 2, 4, 5, 6, 10, 13–17, 19, 20, 23, 24, 34 | Photo-fit version kept with its real photo: not worse | e.g. no. 2 fibre 10.5 g against 8.0 g, protein 32 % against 36 %, still inside the gate; no. 16 fibre 6.3 g against 1.7 g |
| 7 | Oats taken out again (they were only beside the glass in the photo); real photo kept | — |
| 8 | Stays a vegetable snack, as plain sticks with a yogurt dip (no beetroot, avocado or relish, which only copied the photo); illustration | fibre 4.6 g against 2.1 g for the rice-cake original |
| 9 | **Restored** to cod with broccoli and salad; illustration | fibre 10.0 g against 3.8 g for the photo-fit version |
| 12 | Walnut crumbs removed; illustration | — |
| 18 | **Restored** to pork tenderloin with potatoes and carrots; illustration | — |
| 21 | Corn removed; illustration | — |
| 27 | Blueberries removed (Ivan removed the photo); honey 7 g so free sugars stay under 10 % of energy (7.1 %); illustration | — |
| 28 | Avocado moved from the recipe to a variation; real photo kept | 411 kcal instead of about 490 for a snack |
| 30 | Mash made with milk and olive oil, no butter; real photo kept | saturated fat 5.7 g, fibre 8.7 g, level with the original |
| 35 | **Restored** (no peanut butter, no nuts); illustration | 524 kcal and 23 % protein against 637 kcal and 21 % (0.7 point above the gate) |

Tight margins to watch in step 2: no. 25 (21.6 g protein against the 20 g gate), no. 1 and no. 10 (fat 22–23 % against 25 %).

**Base ids used (65):** egg-raw, egg-white, spinach, tomato, oats-r, whey, blueb, banana, chia, water, gy-0, strawb, cottage-1, bread-ww, chk-raw, rice-b-r, broc-raw, pepper-red, olive-oil, lemon-j, shrimp-c, garlic, soy-sauce-ls, milk-0, cucumber, carrot, cod-r, broc, tuna-can, egg-boil, rocket, apple, mushroom, raspb, cottage, blackb, rice-w-r, bean-c, corn-can, pork-tend-r, pot-raw, pb, milk-1, beef90-r, tom-crush, onion, butter, avocado, gy-full, honey, walnut, tortilla-w, chk-cook, cheddar, romaine, bread-w, parmesan, salmon-r, mozz-ps, turkey-c, pasta-r, bun, tom-paste, darkchoc, cocoa. All exist at `f468c96`. Not needed after all: `beet-c`, `cabbage`, `sirloin-r`, `rice-b-c`, `ricecake`, `pork-tend` (cooked), `greenbean`, `pineapple`, `zucchini` — they stay in the base.

**"No added sugar" and the base.** `freeSugar` is set for honey and dark chocolate among these ingredients, so no. 27, 35 and 36 do not carry the label. Bread, bun, peanut butter, canned tomatoes and canned corn have no USDA added-sugar figure and are not flagged; for dishes with them (4, 13, 15, 17, 19, 21, 22, 25, 26, 29, 32, 33, 34) the label is **not shown**, because we cannot show it is true.

## 11. Card, catalogue and batch cooking — patterns for 🎨D (13 Dec)

Taken as patterns only from a competitor page Ivan sent; no text, image or price trick from it is used. Everything is built from kit primitives; every text through keys, English first.

**Recipe card (in the catalogue): readable at one glance**

| Element | Content | Source |
|---|---|---|
| Image | 4:3, the real photo with a small credit on the recipe page, or the illustration with the label "Illustration" on the image | manifest |
| Title | the dish name, up to two lines | `recipes.<id>.name` |
| Subtitle | the three or four main ingredients, one line | `recipes.<id>.sub` |
| **Protein per portion** | the largest number on the card, in the protein token colour: "36 g protein" | code, from the base |
| Chips | kcal · fat · carbs, smaller than protein | code, from the base |
| Time badge | total minutes (prep + cook) | `time` |
| Level chip | Strict / Balanced / Flexible; opens that level's rules | `level` |

**Recipe page**

1. Image, title, subtitle, level chip, time, difficulty.
2. One row of numbers per portion: protein first and largest, then kcal, fat, carbs; under it the labels that are true (High protein, Low carb, Low fat, No added sugar, High fibre).
3. Portions stepper (1–6). Ingredients with **grams** for the chosen number of portions, and the household unit where the base has one (1 slice, 2 eggs, 1 scoop).
4. Numbered steps.
5. Variations: each is an ingredient swap, shown with its own numbers, recomputed by the code. A swap that would fail the level's gates is not offered. Tips about spices and herbs are plain text, since they carry no numbers.
6. "Add to diary" for one portion (existing dish path).

**Catalogue**

- Sections by meal in the order of the day, each with its count: Breakfast · 6, Snack 1 · 6, Lunch · 6, Snack 2 · 6, Dinner · 6, Sweets · 6. The count is the number of recipes shown after the filters, so it never promises more than there is.
- Filters above the sections: level, labels, "Batch-friendly". Kept through `viewOf` / `viewSet`.
- The person's own dishes stay under the catalogue as "My recipes" (Nothing goes).
- No discount badges, no countdowns, no "was / now" prices.

**Batch cooking (2–3 days)**

- A recipe with `batch:N` shows "Cook for 2–3 days": the stepper jumps to 2, 3 or up to N portions; every gram is multiplied in code; the per-portion numbers do not change.
- The page then says how to split and keep it: "Divide into 3 equal portions. Keeps in the fridge for up to 3 days." Before this number becomes a constant it is checked against a food-safety source (USDA FSIS gives 3–4 days for cooked leftovers, as far as I recall; not re-read).
- Dishes that suit it in the first set: 5, 14, 17, 18, 21, 22, 23, 24, 33. Not offered for dishes that do not keep (omelette, toast, salads with leaves, smoothies, thin pancakes).
- "Add to diary" still logs one portion; the batch is not stored as state beyond the stepper's value.
