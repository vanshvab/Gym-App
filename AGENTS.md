# AGENTS.md — OVERHUMAN for Codex and other coding agents

The rules live in `CLAUDE.md`. This file does not repeat them: it points to them, so the two never drift apart.
Read `CLAUDE.md` in full before the first change, in parts of about 70 lines (it is long and every line is a decided rule).

## Where things are
- `CLAUDE.md` — the standing rules: English first, nothing goes, state and sync, the kit, tests, shipping.
- `docs/ground-rules.md` — product, safety, data, partner and security decisions; read it whole before the first change.
- `docs/team/README.md` — start here for how the team works; then:
  - `hierarchy.md` — roles and rules 0, Q, D, E, 1–16;
  - `areas.md` and `owners.md` — which zone owns which file (one owner per file);
  - `queue.md` — tasks waiting; `p0/` — open P0 briefs with their Definition of Done;
  - `handoffs/<zone>.md` — the last state of each zone; write yours before you stop.
- `docs/roadmap.md` and `docs/redesign/` — the product plan; read before planning a feature.
- `ARCHITECTURE.md`, `BACKLOG.md`, `docs/science/sources.md` (every number the logic decides with).
- `.claude/agents/<zone>.md` — what each zone covers; read as reference.
- `.agents/skills/` — Codex skills for this repo: `overhuman-ship`, `overhuman-zone`, `overhuman-screen-check`.

## Never
- Remove a feature or a visual element, or change the look, logic or a calculation without the owner's yes.
- Write a Cyrillic string in `public/js/` (outside `data/`) or add to `DICT` (`data/i18n.js`). Text is a key:
  `t('area.key')`, English first, Ukrainian beside it in `public/js/data/strings/<area>.js`.
- Weaken, skip or delete a test to make it pass; grow a baseline that may only shrink; re-run red CI without a fix.
- Push to `main`, force-push, or merge with `--admin`. `main` takes pull requests whose `ci` is green.
- Write storage or the network from a screen: every change goes through `save()` (`core/store.js`).
- Commit keys, secrets, email addresses, personal data or paths with a user name. The repository is public.
- Touch DOM from `public/js/domain/` or `public/js/core/`. Add a CDN. Store the Hevy API key.

## Before a task
1. Check `docs/team/queue.md`, `docs/team/handoffs/` and `git log` that it is not done or claimed.
2. Find your zone (skill `overhuman-zone`) and stay in its files.
3. Work in a git worktree of your own, cut from a fresh `origin/main`. One agent per folder.

## Tests on a Mac
- Browser tests need Playwright from the shared cache, in every command:
  `NODE_PATH="$HOME/.cache/overhuman-pw/node_modules" node test/<name>.test.js`
- A test passes only on its `N passed, 0 failed` line. `SKIP no browser`, a crash or a timeout is a failure.
- While working, run only the tests of the files you changed. Long runs go in the background.
- Fonts differ from CI: `block-moved` is red on macOS. Compare an odd failure with a clean `origin/main`.
  CI on GitHub decides.
- The whole suite: `node scripts/run-tests.js` (parallel, prints the failing files).

## Shipping
- `scripts/ship-pr.sh "English message" [paths…]` — commit first, then run it. It cuts a `pr/…` branch from the
  newest main, runs the pre-flight, pushes and opens the PR. To update a PR, check out its `pr/…` branch and run it again.
- On this Mac it ends with a 404 and "GitHub refused auto-merge": expected, the PR is open. Do not re-run it for that.
- Merging is the skill `overhuman-ship`: green `main`, update the branch, green `ci` on the new SHA, merge pinned to that
  SHA, green `main` again before the next one.
- UI changes are checked on screenshots first (skill `overhuman-screen-check`).
