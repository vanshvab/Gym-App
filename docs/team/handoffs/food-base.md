# 🍽 Food base — handoff

## State (20 Dec 2026)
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

## Open
- `FOOD_FIX_KEY` Worker secret: Ivan sets it (`wrangler secret put FOOD_FIX_KEY`); without it the feature is off and the app works as before. Never rotate it casually: pending tokens stop matching.
- S121: EU Reg. 1169/2011 Annex XIV not checked against the text (eur-lex blocked from the session).
- A correction made offline is not queued; it is sent only when saved while online.
- The estimate panel (e) from the mockups is not built.
