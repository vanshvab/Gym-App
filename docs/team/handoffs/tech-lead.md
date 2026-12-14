# Tech Lead 🛡 — handoff (14 Dec 2026, last session before the move to Claude Code)

Area: architecture, worker/API, sync, CI, `scripts/ship.sh` and the merge queue (`docs/team/areas.md`).

## Landed
- **Merge queue**, `scripts/ship-queue.js`:
  - Commits: b2986e8 (the queue), 75d114f (a test that a ticket adds no longer counts as "main itself fails").
  - First come, first served. The state lives on the `ship-queue` branch, in `queue.json`.
  - The holder runs the FULL suite once per batch.
  - A red batch is bisected; only the ticket that turned it red is dropped, and its author gets the log.
  - Test: `test/ship-queue.test.js` (9 checks).
  - Commands: `scripts/ship.sh status` and `node scripts/ship-queue.js cancel N`.
- **Push plumbing**:
  - Commits: 0bd021a, 72759fb, 56e0871, a86472c, 765d589.
  - `ship-push.sh` says why a push failed.
  - The old `ship-lock` lock has a heartbeat.
  - `.git/ship-green`: a commit that already passed the full suite is not tested whole again.
- **Test selection by function**: 107866e, 861539d (`scripts/test-impact.js`, `scripts/trace/coverage.cjs`).
- **D1, "data/ draws nothing"**:
  - 845a8de: `api.js` → `ui/account.js` and `ui/screen-crew.js`.
  - 312bcc5: `pulse.js` → `ui/pulse-ui.js`, with `emitData` / `onData` in `core/store.js`.
- **D3 step 1**: 966c5b7 (`saveHook`).
- **Timing tests run alone (`@serial`)**: `tr-engine` and `logger-keyboard` (9578224).
- **Queue that survives its holders** (P0, 13 Dec 20:29; commit in the queue after this doc). Main got nothing from a9cf4f8 for two hours:
  - Cause: holders are ship.sh runs inside chat sessions. They are stopped after a while: a background command after 30 min by default, a chat a few minutes after its turn ends. A batch of ten tickets (a full suite of about 28 min, a bisection, the full suite again) took more than an hour. vm:1797 held 18:53–20:05 and was stopped mid-batch; vm:14971 began the same batch from zero at 20:15. Nothing was kept between holders.
  - Fix: a batch is at most `queue_batch=4`. Each result is written the moment it is known, and the ticket leaves the queue then. Full-suite verdicts and bisection probes are kept on the queue branch by git tree hash, so a takeover reads them instead of running again. `status` prints what the holder is doing. CLAUDE.md: ship.sh runs with `timeout` 7200000.
  - Test: `test/ship-queue.test.js`, now 12 checks: five tickets → batches of 4 + 1; a holder killed after the red full suite → the next one does not run it again, drops the culprit and pushes the rest. Mutations (no cap; no verdict reuse) each turn it red.


## 14 Dec — landed
- **Fewer conflicts** (Ivan's decision `claude/decisions/2026-12-14-fewer-conflicts.md`):
  - 6313bd7 — ship.sh rebased onto the newest main right before the ticket; a base older than 30 min was refused.
  - da2b1ba — `docs/team/owners.md` + `scripts/owners.js`: one owner per file; a warning on another zone's files.
- **Old queue**: 0c91ca1 (#86, a waiter that lost the race no longer ran the queue beside the winner).
- **A2, offline logger (VoC backlog)** — cb25dcd (PR #4), 20f8839 (PR #19):
  - `test/logger-offline.test.js`: iPhone 13, two devices on one account, 10 checks.
  - It found coming back online synced nothing; fixed in `data/sync.js`: sync on `online`; after a network failure
    (api status 0) a retry at 15/30/60/120 s, then every 5 min.
- **Load-sensitive tests run alone (`@serial`)**: desktop, perf-budget, ship-queue — 0ef33cf (PR #5).
- **ship.sh and its queue retired for main** — 5e7b8e7 (PR #23):
  - `retired=` in `scripts/ship.conf`: ship.sh stops at once; ship-queue.js answers only `status`.
  - The `ship-queue` branch is cleared (holder none, #89 cancelled, `retired` in queue.json).
  - Test `test/ship-retired.test.js`.
  - Ship only with `scripts/ship-pr.sh`.

## Open (not in main — local worktrees of a session that has stopped; redo from this list)
1. **Ivan's decision needed**: the open workout (`ST.draft`, in `SYNC_SKIP`) never syncs, so a phone lost mid-workout
   loses the sets. The logger's "saved on this device / synced" line (VoC A2) waits for this answer.
2. **T-A2 perf baseline**: `test/perf-cold.test.js` (@serial) + `docs/perf.md` + probe `serve:'cloudflare'` /
   `Probe.cold()`.
   - Measured locally: iPhone 13, slow 4G + 4× CPU, HTTP/2 + brotli; cold 236 requests, 1.89 MB, ready 10.8 s.
   - The limits must be re-measured on GitHub runners before it can gate `ci`.
   - Must land before T-A3 (esbuild).
3. **`strings/food.js` split** into food / food-plan / food-water (422 keys, unchanged): agree with the food zone
   first, then add owners.md rows for the new files.
4. **`scripts/merge-baseline.js`** (a git merge driver for the test baselines): GitHub's merge does not use it, so it
   only helps local rebases. Low value now.
5. **Old queue features not shipped** (P0 lane, batch memory, ship.sh in a git worktree): moot since PR #23.
6. **Architecture plan** (`claude/tasks/architecture-hardening.md`): T-A7 launch screen with tips (brief v3), then
   T-A3 esbuild, T-A4 data/ draws nothing, T-A5 @ts-check, T-A6 ES modules; update ARCHITECTURE.md with each.

## Next, in order (13 Dec)
0. Run the queue where nothing stops it: a GitHub Actions workflow (or one long-lived session) as the holder, with sessions only submitting. Needs a token that may push to `main` and a runner with Chrome; until then every holder is a chat.
1. Remove `lock_branch` from `scripts/ship.conf` once no session runs the pre-b2986e8 ship.sh. While the old lock is set, the queue holder also waits for it; that cost 25 minutes in the first live run.
2. D1: the remaining `data/` files that still draw (the list in ARCHITECTURE.md is kept honest by `docs-match-code`):
   - sync.js, avatars, hevy, i18n, import-ai, photos, program-import, research
   - The pattern: data → `emitData`, ui → `onData`.
3. D3: namespaces and a test of the lists.
4. D2: split `worker/index.js` and build a route table.
5. E: docs that match the code; the wrangler env blocks equal for both environments.

## Pitfalls
- Never wrap ship.sh in `timeout`. Run it with `run_in_background` and let it wait: it may be the session that runs the batch.
- The full run takes about 22 minutes on 2 cores. Hub files (index.html, i18n.js, top-level code in store.js / kit.js / app.js) make catch-ups large.
- A test that measures time or frames gets `@serial: <why>` in its first lines. Never "retry until green" (decision 12 Dec, 01:38).
