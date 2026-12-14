# Merge queue — state and next step (🛡, 12 Dec 09:20)

## In flight
- Fix in `scripts/ship-queue.js`: a failing test missing on main (added by a ticket) is no longer read as
  "main itself fails". At each bisection prefix, only the failing test files that exist there are run; where none
  exists, the prefix counts as passing. Cause: the 12 Dec batch #3–#14 was blocked by `test/sync-integrity.test.js`,
  a test the Sync ticket adds, which fails together with the Food base ticket.
- Regression test in `test/ship-queue.test.js` (9th case: D renames, E adds a test of a missing function → only E
  dropped). It was red before the fix (mutation-checked).
- Submitted via ship.sh at ~09:20 (log /tmp/ship14.log in the 🛡 session). If it is not in main: the commit is
  local in the 🛡 clone, and also reachable from `ship-queue` history once its ticket was queued. Re-run
  `scripts/ship.sh x scripts test` with `run_in_background`, no `timeout`.

## Next
1. The blocked tickets (#3–#14) re-submit via their own sessions. The Sync ticket will be dropped with the
   sync-integrity log until its loader also loads the file that now defines FOOD_ROWS (owner of Sync).
2. Flaky `tr-engine` / `logger-keyboard`: fix only if a batch goes red on them (no green-on-retry).
3. Remove `lock_branch` from ship.conf when no chat runs the old ship.sh.
4. Claude Code migration (`claude/tasks/claude-code-migration.md`).
