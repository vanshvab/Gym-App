# Tech Lead 🛡 — handoff (13 Dec 2026)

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

## Next, in order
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
