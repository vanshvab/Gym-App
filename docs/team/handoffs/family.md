# Family: one shopping list for up to five people — handoff (28 Dec)

Ivan, 28 Dec (voice): «створити сімʼю в нашому Overhuman і бачити там, умовно, свою дружину, що вона хоче купити»;
«цей список покупок має бути професійний, як найкращих апок». Pictures of steps 1–3 approved that day (project files
`family-shop-2026-12-28/`): 1-create-join (07:25 «Спільний список, да»), 2-shared-list, 3-remove-leave-v2 (12:37 «Yes»).
Up to five people, not six (08:33). Every person is their photo or our animal, never letters (12:32). No age split in
the family (08:00): only the app-wide 16+ rule applies.

## State

- Server `worker/family.js`: tables `families`, `family_members`, `family_invites`, `family_items`, `family_log`
  (schema.sql, worker-schema.fixed.json). Routes under `/api/family…` (worker/index.js, FAMILY_DEP = notify + L).
  Later decision about a line wins (`at` clamped to the last week); a second tick on a bought line adds `also`.
  Account erase: worker/account.js ERASE rows; retention 30 days (worker/retention.js).
- Client: `core/family-keep.js` (this phone's copy + the queue of changes, localStorage per account, never in ST),
  `data/family.js` (network, poll every 15 s while the list is on screen, `online` sends the queue, `?family=<token>` link),
  `ui/screen-family.js` (screens `family`, `faminvite`, `famlog`, `famitem`; the list itself is `viewFamShopTab`, which
  `viewRcpShopTab` hands over to while `famIn()`), strings `data/strings/family.js`.
- The person's own list (ST.food.rshop/rgot/rshopx) is untouched while in a family; leaving or being removed copies the
  family's open lines into it (`famCopyMine`).
- Privacy page: one item, one retention line, one legal-basis line in privacy.html, uk/privacy.html, no/privacy.html.
  NOT LIVE until Ivan's yes to that exact text.

## Tests

`test/worker-family.test.js` (24, server + retention), `test/family-shop.test.js` (two real phones on the real Worker,
offline included), sweep rows `nd-fam-*` / `nd-family*` (layout, a11y, ui-inventory), state-persists row for `fam.mine`.

## Open

- Ivan's yes to the privacy text and to the built screens (shown one at a time by the coordinator); the PR waits for both.
- Not built: push when someone else adds a line (only invite and join notify); a family Pro (thread «Pro prices»).
