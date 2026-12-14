# 🎨B — Health / Today design (B2 session, 14 Dec 2026)

## State
Health is as Ivan wants it. It keeps the Today strip, the Garmin slider and charts, Patterns, How to improve, the Weight card with its input, Body fat, Measurements, Photos and Reminders. The only change landed by this zone on 14 Dec is the list of metrics under the Garmin slider.

## Landed
- `d7bc06b9` (PR #6) — **the metric list under the Garmin slider, variant B.** Ivan picked it on 14 Dec at 15:09, out of A/B/C.
  - Each row shows the name and "was X" on the left. In the middle is a 64 px line of the period: one point per day with a reading, from the same series as the card's chart, coloured by the change's verdict. On the right is the average, with its change under it.
  - Dividers are inset. The picked row is marked by a bar at its edge and a bold name. Every row and number is kept, and a tap still picks the card above.
  - When there are too few days to compare, the row says "Too few days yet" (`nd.recFewDays`). The old sentence wrapped and made that row taller.
  - Code: `ui/screen-activities.js` (`recRow`, `recRowLine`), the `.recrow` block in `index.html`.
  - Tests: `test/recovery-rows.test.js`, 70 checks on the owner's real Garmin export. Every average, "was" value and % is worked out from the raw days. It also checks the verdict colours, that the line covers the period, equal row heights, the tap, and a metric with a single reading. Mutation-checked.
  - The `recoverySection` reference in `test/fixtures/blocks/` was recaptured, because the look changed as Ivan chose.
  - Live: `overhuman.app/js/ui/screen-activities.js` serves `recRowLine`.

## Decisions (Ivan, 14 Dec)
- **Today tile grid: cancelled** (11:40). It was never pushed. Do not redo it, including the kit `uiTile` `act` / `done` additions made for it.
- **The Garmin slider stays exactly as it is.** No accordion, no chart or card polish: no tick, avg-label, stress-band or delta-wording changes. See `claude/decisions/2026-12-14-garmin-slider-stays.md`.

## Open items
- Nobody has looked at the new list on a real account yet: Health → Recovery → the list under the slider, in light and dark.
- Domain finding, not acted on (owner 🧠, `domain/recovery.js`): steps and stress for *today* are a partial day. When the period's anchor day is today, they still count in the average, best and worst. Raise it only if Ivan asks.
- Tool notes:
  - Ship only with `scripts/ship-pr.sh`.
  - The "merged: <hash>" line it prints at the end is main's newest commit, which can be someone else's. To get the real merge hash, use `gh api repos/vanshvab/gym-app/pulls/<n> --jq .merge_commit_sha`.
  - `scripts/ship.sh` fails inside a git worktree, because `.git` is a file there.
