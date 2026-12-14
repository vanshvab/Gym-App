# Handoff — 🛡 Tech lead (Security and structure 3), 12 Dec 02:45 (stopped at 98% weekly usage)

Earlier history: `claude/handoff/security.md` in the repo (state on the night of 11 Dec).

## Done (all in main)
- **Merge queue — b2986e8 (v466).** `scripts/ship-queue.js`:
  - First come, first served, in batches; the state lives on origin in branch `ship-queue`, in `queue.json`.
  - The holder puts the batch on main, runs the FULL suite once, and pushes.
  - Red batch: bisection, only the culprit is dropped and its author gets the log, then a full run again.
  - The holder beats every 60 s and is taken over after 600 s without a beat.
  - Commands: `scripts/ship.sh status` and `ship-queue.js cancel N`.
  - Test: `test/ship-queue.test.js` (8: scratch repo, 3 clones, one red).
  - Details and current state: `claude/handoff/merge-queue-resume.md`.
- **Pushes and the old lock:** 0bd021a, 72759fb, 56e0871, a86472c, 765d589 (`ship-push.sh`, `ship-lock`, beat, `.git/ship-green`).
- **Test selection by function:** 107866e, 861539d (`scripts/test-impact.js`, `scripts/trace/coverage.cjs`).
- **D1:** 845a8de (api.js → ui/account.js, ui/screen-crew.js) and 312bcc5 (pulse.js → ui/pulse-ui.js, `emitData`/`onData`).
- **D3 step 1:** 966c5b7 (`saveHook`).

## Next (exact order, after the reset)
1. The queue: follow the steps in `merge-queue-resume.md`.
   - Fix the flaky tests only if a batch goes red on them.
   - Remove `lock_branch` once no chat runs the old ship.sh.
2. Claude Code migration: `claude/tasks/claude-code-migration.md`. Nothing done yet.
3. D1: the remaining data/ files (sync.js, avatars, hevy, i18n, import-ai, photos, program-import, research).
   - Pattern: data → `emitData`, ui → `onData`.
   - The list in ARCHITECTURE.md is kept honest by a test.
4. Then D3 (namespaces), D2 (split worker/index.js), E (docs match the code, wrangler env blocks).

## Pitfalls
- Never wrap ship.sh in `timeout N`; use `run_in_background` only.
- If a session dies while holding the queue, the next ship.sh takes it over after 600 s, with no data lost.
- Hub files (index.html, i18n.js, top-level code of store.js/kit.js/app.js) make catch-ups big: put changes inside named functions.
