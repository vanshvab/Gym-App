# 🍽 Food base — handoff

## The longer list: 98 more basics and 1,145 more foods (23 Dec 2026) — Ivan: «розширь базу продуктів, всі можливі способи, відправ агентів шукати»
- `data/foods.js` +98 everyday basics (Matvaretabellen). `data/foods-more.js` (new, loaded when Food opens, offline through `LAZY`): dishes, bakery, sweets, drinks, rarer plain foods. Sources of the 1,243: Matvaretabellen 883, FNDDS 199, BLS 91, Ciqual 66, Swiss 4. Preference per food: Matvaretabellen, FNDDS for dishes as eaten, BLS, Ciqual, Swiss.
- A row's id is its table's letter + the table's own code (`n01.337`, `f2707613`, `bX530353`, `c…`, `s…`): permanent, diaries point at it. Values are the table's, rounded; what a table does not give is a hole, never 0. FNDDS counts carbohydrate with fibre, the four European tables without (`FOOD_TABLES`).
- Free sugar: Matvaretabellen measures added sugar; for a dish of another table it is "not known" (null), never 0.
- Search: `baseFind` over `FOOD_ALL`. Basics keep their order and come first among equals; the longer list follows by how fully the name answers; for a one-word query two foods of a kind, then the others, then the rest of that kind (an order, nothing is hidden by it). What a dish is made WITH counts for less than what it is. The screen shows up to 12 basics and 6 more (or as many as make 12).
- The basic foods picker gets the new fruits in Fruit and moves cloudberry, lingonberry, blackcurrant and sour cherry there from Vegetables.
- 221 queries written beforehand (`test/fixtures/food-queries.txt`): 106 → 199 with the right food in the first three. The older corpus: 258 of 262 -> 261, 65 of 65 held out.
- Pictures: rules only, no new drawing. On the plate until drawn: amaranth, psyllium, puff and filo pastry, artichoke, Jerusalem artichoke, cassava, nori, capers, sea buckthorn, rosehips, papaya, passion fruit, lychee, guava, star fruit, jackfruit, rambutan, physalis, quince, loquat, miso, bibimbap, tteokbokki, pakora, éclair, baklava.
- NOT there, no table has them: syrnyky, pelmeni, chicken cutlet, Olivier, vinaigrette salad, holodets, ryazhanka, corn porridge, khalva, adjika, kvas, ranch dressing, cauliflower rice, raspeball, medisterpølse. Dishes that must be calculated from ingredients are a separate change.
- Left out because the table prints only "traces" or "< 0.3" for a macro: xylitol, baked carp, Landjäger, black radish, baked aubergine, baked pumpkin, greengages, chestnut purée, coconut water.
- Tests: `test/foods-more.test.js` (every figure against `test/fixtures/real/food-tables.txt`), `test/food-search-corpus.test.js` now reads both lists as the screen does.

## 87 Ukrainian and Norwegian foods in the basic list (22 Dec 2026) — Ivan: «тестуй, покращуй, запускай», «щоб не перероблювати»
- 34 rows from USDA SR Legacy (salo, kielbasa, varenyky, deruny, sauerkraut, pearl barley…), 1 from USDA FNDDS (cabbage rolls), 52 from Matvaretabellen 2026 (brunost, knekkebrød, lefse, makrell i tomat, fiskekaker, fårikål…). Fixtures: `usda-sr-legacy.txt`, `usda-fndds.txt`, `matvaretabellen.json`, each with its SHA-256.
- A Matvaretabellen row has its id in the last column (`mvt` on the food) and its whole nutrient profile, so its page asks nobody. CC BY 4.0: the source line on the food's page, Privacy and Terms name Matvaretabellen 2026, Mattilsynet. Never drop these.
- That table counts carbohydrate without fibre, USDA with it: they are not compared row to row, and the energy check has a formula for each.
- NOT added, no source has them as they are eaten: borscht (FNDDS's is a 20 kcal vegetable soup), syrnyky, ryazhanka, kvas, holodets, halva, 9 % kyslomolochnyi syr, plain skyr, raspeball, bacalao the dish. Own recipe or barcode for now; do not give them another food's numbers.
- Search: `FOOD_SEARCH.own` — a word that begins like another word and is its own food («вареники» no longer lists everything «варене»).
- Tests: `test/food-base.test.js` (every value against its table, 50 queries in three languages), `food-suggest`, `food-icons`, `food-kind`.

## Food pictures redrawn (22 Dec 2026) — approved by Ivan («ну, окей, насправді мені подобається»)
- Ivan, 22 Dec: «просто його треба трошки покращити: якість, і щоб вони відрізнялися візуально, бо лимон і лайм, там різниці майже немає… Яблуко від помідора майже не відрізняється… Молоко від йогурта».
- 161 own drawings in the style the set had (61 redrawn, 100 new) in `design/food-icons/`; `node design/food-icons/build.js` writes them into `public/js/data/food-icons.js` (never by hand; a second run changes nothing). 296 ids, all 196 old ones kept; 68 are still Fluent Emoji (MIT).
- `domain/food-kind.js`: a food that borrowed a neighbour's picture has its own (lime, orange, grapefruit, pomelo, kefir, cappuccino, mozzarella, chicken breast, each nut…); eggplant is no longer an egg, sugar a sweet, broth a leg. Answers are kept in a Map, as the same names are asked on every draw.
- Weight: 270 → 427 KB raw, 71 → 97 KB gzipped. Parse about 1.5 → 3.5 ms; drawing all 215 basic foods at once about 1.5–2 times the old time (desktop Chrome, a loaded machine; not measured on a phone).
- Test: `test/food-icons.test.js` (pairs differ in grey too, size, well-formed, no id lost).
- Weaker ones, if they are ever touched again: feta, sugar and garlic are pale on a white card; flat white / cappuccino, dry pasta, chia, dark chocolate on dark.

## Search follow-ups: the shop asked what was meant, no wild "did you mean", cheese and milk order, the oatmeal's bowl (21 Dec 2026)
- Shop search (Open Food Facts): `foodShopQuery(q, list)` in `domain/food.js` gives the query the phone's own search understood — the "did you mean" correction ("chiken" → chicken, "uhtxrf" → гречка, "jdtc" → овес), Ukrainian typed in Latin as the Cyrillic word ("grechka" → гречка, "kuryache file" → куряче філе, "yaytse" → яйце), an English typo kept English ("brocoli" → broccoli); a brand or a food the phone does not know goes as typed ("tine lettmelk", "granola"). `ui/screen-food.js` (foodui zone) calls it in one place, the `live` hook, with the same list "did you mean" reads. USDA is asked with the same corrected query when it is in Latin.
- "Did you mean" bar raised (S160, `SUG_ONE/SUG_TWO/SUG_READ/SUG_BEGIN`): 1 edit up to 7 letters (was 5), 2 up to 11 (was 8); read on the other keyboard or in the other alphabet a word under 6 letters must match exactly; a mistyped beginning counts from 5 letters, and may be up to the cap longer than typed ("kyling" → kyllingbryst). A reading in the other alphabet costs one more than a typo in the alphabet typed ("брокколі" → «броколі», not "brokkoli"). Nothing now offered for granola, курага, fiskekaker, кутя, борщ, сало, sushi, skyr, ramen (all were offered another food on main). New synonym group «цвітн цветн cauliflower blomkål» (the Russian «цветная капуста» was found only by the 2-edit allowance).
- Order: `FOOD_SEARCH.apart` (`data/foods.js`) — words that make another food of the one beside them (cottage cheese, chocolate). A food whose name, in the alphabet the query is typed in, holds one comes after the rest unless the query holds it too. "cheese" / "ost": cheddar (Norvegia) first, every cottage cheese after feta, parmesan, cream cheese. "melk": Milk 2 %, then skimmed; milk chocolate after every milk. Ukrainian «сир» is deliberately unchanged (cottage first): the Ukrainian name of cottage cheese is not marked, since «сир» means both.
- Icon: `foodKind` (`domain/food-kind.js`) — when the rule that matched is a medium (water, milk, kefir, cream, sour cream, oil, butter, sauce) and the words before "with/in/on/med/i/på/на/у/в/з/с…" or before the first comma name a food that is not that medium, the food is drawn. On the base and the recorded shop products exactly two names change: "Oatmeal, cooked with water" bottle → bowl, "Greek yogurt, whole milk" milk carton → yoghurt cup.
- Numbers: corpus battery 262/262 → 261/262 ("ifyfy", a wrong layout AND a wrong first key, is no longer placed — deliberate, it is two changes at once); held-out 65/65 → 65/65. Tests: `test/food-shop-query.test.js` (new: 16 domain cases + 5 typed in the running app, OFF answered from the recorded products), `test/food-suggest.test.js` (+5), `test/food-search-corpus.test.js` (+3), `test/food-kind.test.js` (+4). Each was red with its defect put back.
- Open: "kyling" asks the shop for "kyllingfilet" (the correction is the whole name word a beginning matched, as "did you mean" always showed it). A word typed on the wrong keyboard that the phone cannot place (a brand, "сщщз" for "coop") still goes as typed: there is nothing to tell it is a layout slip. `test/food-search-corpus.test.js`'s in-app part lets the live shop search go to the network (refused in the sandbox); it does not depend on the answer.

## Search finds the food however it is typed (21 Dec 2026)
- Ivan, 21 Dec: «чи підбирає коли ти пишеш слова з тайпу… іншу варіацію слова… люди можуть по-іншому це писати».
- `domain/food.js`: `foodMatches` now ranks (whole name typed > whole word > word begun > inside a compound; the name's first word; list order last) and reads each query word in its other forms (`wordForms`: Ukrainian case endings, English/Norwegian plurals, Latin-typed Ukrainian/Russian, synonym groups). In the basic foods an unknown Latin word (a brand) is left out unless it is a typo; a typo still goes to "did you mean". `foodSuggest` also reads the query on the other keyboard as a food name ("jdtc" → «овес») and in the other alphabet ("gerchka", "чікен"); ties go by list order (chicken breast before chicken broth). Indexes and distances are kept per food (WeakMap, keyed by the names) — the per-keystroke work fell to about half in Chrome at 4× CPU slowdown.
- `data/foods.js`: `FOOD_SEARCH` (letter folding, transliteration both ways, 72 synonym groups: Russian, British/American, Norwegian); `k` words added on cheddar (ost, gulost, Norvegia, Jarlsberg), walnut, oatmeal, peanut butter, heavy cream, water.
- `test/food-search-corpus.test.js`: 262 queries in 11 kinds + 65 held-out, top-3 hit rate with thresholds (97 % / 90 % per kind / 90 % held out), exact-first checks, and the same through the running app. Before: 79 % / 77 %; after: 100 % / 100 %.
- Open (then): the shop query, "did you mean" for foods the base lacks, the oatmeal's icon — all done in the section above.

## State (21 Dec 2026)
- Shipped: PR #234 merged as `ea6c0fb19` on main (21 Dec), CI green, 17 checks. Branch commits: `1a0b15d41` the feature, `cfe79fbd2` age-16 test on local dates, `8581241a9` and `c5bfae771` merges of main, `560e73e3e` the CI fixes (ARCHITECTURE.md rows for `domain/food-crowd.js` and `worker/food-fix.js`, `worker/schema-sql.js` regenerated, the two new tables registered in `test/worker-schema.fixed.json`, whole SQL statements in `worker/food-fix.js`: one SELECT per product in a batch, fixed DELETE pairs for rollback).

- Shared corrections of a product's numbers (Ivan, 20 Dec: «якщо… один користувач змінює… лише для неї… 3 людини… стає правилом»; «Людину не питати»; «Не повинна бути інформація, хто виправив, чому виправив»). One PR across zones, authorised by the coordinator.
  - Rules: `public/js/domain/food-crowd.js` (S120–S123), shared with the Worker.
  - Server: `worker/food-fix.js`, tables `food_fix_pending` / `food_fix_shared` in `schema.sql`, routes `GET food/fix` (public), `POST food/fix`, `POST food/fix/rollback` (owner), hourly sweep, erase via HMAC recompute (`worker/account.js`).
  - Phone: `screen-food.js` — `fixApply` (own > shared > source) on open, log and quick add; `fixFetch` per product and for search results; `fixSend` from «Доповнити продукт» and «Цифри не ті — виправити»; the quiet line «{what}: уточнено спільнотою» with its (i).
  - Privacy/terms: section «Shared food corrections» (EN + UK), How long, Terms «Your content».

## Decisions
- No question; a saved correction always counts (Ivan). Past entries are never recalculated.
- 3 different adult accounts, ≥14 days old, food on ≥3 days, within ±5 %, energy by EU factors within 10 % / 5 kcal (17/17 real labels pass, Ivan's 21-g example fails).
- Contributors told apart only by HMAC(FOOD_FIX_KEY, account + product); deleted on decision, after 90 days, on erase. Eligibility checked at submit, not stored.
- A shared value equal to the source's (within 5 %) is not marked.
- Estimates (calories / similar foods / AI) stay personal — not built yet.
- Worker SQL is written as whole statements, never glued from pieces, so `test/worker-schema.test.js` checks each against `schema.sql` (21 Dec).

## Open
- `FOOD_FIX_KEY` Worker secret: Ivan sets it (`wrangler secret put FOOD_FIX_KEY`); without it the feature is off and the app works as before. Never rotate it casually: pending tokens stop matching.
- S121: EU Reg. 1169/2011 Annex XIV not checked against the text (eur-lex blocked from the session).
- A correction made offline is not queued; it is sent only when saved while online.
- The estimate panel (e) from the mockups is not built.
- No test covers rolling back a whole product (`POST food/fix/rollback` with no nutrient); only the one-nutrient rollback is tested in `test/food-fix-worker.test.js`.
- The live deploy of #234 was not checked after the merge.
