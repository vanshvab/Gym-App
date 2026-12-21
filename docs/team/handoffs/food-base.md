# 🍽 Food base — handoff

## Search finds the food however it is typed (21 Dec 2026)
- Ivan, 21 Dec: «чи підбирає коли ти пишеш слова з тайпу… іншу варіацію слова… люди можуть по-іншому це писати».
- `domain/food.js`: `foodMatches` now ranks (whole name typed > whole word > word begun > inside a compound; the name's first word; list order last) and reads each query word in its other forms (`wordForms`: Ukrainian case endings, English/Norwegian plurals, Latin-typed Ukrainian/Russian, synonym groups). In the basic foods an unknown Latin word (a brand) is left out unless it is a typo; a typo still goes to "did you mean". `foodSuggest` also reads the query on the other keyboard as a food name ("jdtc" → «овес») and in the other alphabet ("gerchka", "чікен"); ties go by list order (chicken breast before chicken broth). Indexes and distances are kept per food (WeakMap, keyed by the names) — the per-keystroke work fell to about half in Chrome at 4× CPU slowdown.
- `data/foods.js`: `FOOD_SEARCH` (letter folding, transliteration both ways, 72 synonym groups: Russian, British/American, Norwegian); `k` words added on cheddar (ost, gulost, Norvegia, Jarlsberg), walnut, oatmeal, peanut butter, heavy cream, water.
- `test/food-search-corpus.test.js`: 262 queries in 11 kinds + 65 held-out, top-3 hit rate with thresholds (97 % / 90 % per kind / 90 % held out), exact-first checks, and the same through the running app. Before: 79 % / 77 %; after: 100 % / 100 %.
- Open: the shop search (Open Food Facts) gets the query as typed — a typo or a wrong layout reaches it uncorrected (that is `screen-food.js`, zone foodui). "did you mean" still offers a near word for a food the base does not have ("granola" → canola oil, "курага" → chicken), as before. The oatmeal's icon is the water bottle (`foodKind` reads "with water").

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
