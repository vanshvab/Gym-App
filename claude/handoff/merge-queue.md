# Handoff — 🛡3 CI GATE (2026-12-14)

## State: the gate is live
- Ruleset `main-gate` (Ivan, 14 Dec): PR required, squash only, required status `ci` (GitHub Actions), not
  "up to date", no bypass. Auto-merge on, head branches deleted. Merge queue does not exist for a personal repo.
- Every chat ships with `scripts/ship-pr.sh "msg" [paths]`. ship.sh can no longer push to main (GH013).
- `.github/workflows/ci.yml`: jobs plan → test 1/6…6/6 → ci; selftest; impact-map; alarm.
  - PR: `scripts/ci-select.js` picks the tests the change can reach (scripts/test-impact.js over everything since the
    newest impact map of a green full run on main). Whole suite when the map is missing/not an ancestor, when core,
    sync, kit, strings, i18n, worker, index.html, sw.js, app.js, a test helper, CI or an owners.md `shared` file
    changes, or over half the suite is picked. Docs only → no test.
  - push to main, nightly (01:17 UTC), by hand: whole suite. Main runs are never cancelled (cancelled runs gave no map
    and a false alarm, #17).
  - impact-map: merged traces of a green full run on main → cache `impact-map-<sha>`.
  - alarm: main red → issue `ci-red` (one open; later reds comment); next green closes it; cancelled = silent.
- Each shard: `scripts/ci-run-shard.sh` — green only on run-tests.js exit 0 AND "N passed, 0 failed" for exactly its
  files; red stays red (rule D). Every step `shell: bash` (pipefail). `selftest` proves red/lying/empty shards are red.
- Deploy stamps sw.js (`scripts/stamp-sw.js`, wrangler [build] + [env.legacy.build]): `overhuman-v<N>-<commit>`.

## Measured
- Full suite on GitHub: ~10–10.5 min warm (shards 4–9 min + ~1.5 min setup); cold browser install +8 min (once per
  cache). Floor: `test/scrim-guard.test.js` ≈ 8.7 min as one file → split it (🎨) to go under 10 min.
- 12 PRs at once × 7 jobs hit the free plan's 20 concurrent jobs: selection is what keeps PRs short.

## Open
- scrim-guard split (🎨). desktop.test.js / net-safe / logger-offline: load-flaky, being moved to @serial or fixed.
- `scripts/ci-weights.json`: refresh from job logs now and then (`node scripts/ci-shard.js --weights <logs>`).
- ship.sh / ship-queue.js (Tech Lead) are now unused for main; CLAUDE.md "Before pushing" should say ship-pr.sh.
