# 🧩 Interface & state — status, 12 Dec 02:45 (supplements claude/handoff/interface.md and the 🧩 section of claude/tasks/queue.md)

## 🧩 Interface & state
1. ✅ One navigation stack (11 Dec) — see handoff/interface.md.
2. ✅ P1 «Health → Sport after a restart» — `f966e8a` (in main). `tabsApply()` before `restoreUI()`; beta cold start opens Health (T05a). Test `test/resume-tabs.test.js`.
3. ✅ P0 «blurred screen after closing a profile menu» — `52bf2cd` (in main). `sheetAtRest()` in ui/shell.js; test `test/sheet-stuck.test.js`.
4. ⏳ P0 «blur stuck after choosing theme / language» + «must not happen anywhere» — commit `e58dca1` (local, rebased on b2986e8; NOT in main yet). Chromium never reproduced the exact iPhone case (theme/lang pills, pull, Escape, tab switch all end clean), so it is a guarantee, not a point fix:
   - `renderSheet()` is the only place a scrim is made (test reads the source).
   - `scrimGuard()` in ui/shell.js (after every redraw via MutationObserver, setting change, visibilitychange/pageshow/resize/orientation, a sheet closing, and a 2 s heartbeat): removes an orphan or second scrim, redraws a sheet that has no scrim, puts a parked sheet / overridden backdrop at rest, clears `sheet-open` with no sheet, resets a page left blurred (inline leftovers cleared + `html.unstick` for a moment). Backdrop layer released before removal (`scrimRelease`). Uses `performance.now()`, not Date.now (tests freeze the clock).
   - Tests: `test/scrim-guard.test.js` (source check, 7 hand-injected defects × 2 designs, theme/language through real pill taps × 4 ways out, settings sheets × 5 ways, reload), `test/scrim-sweep-screens.test.js`, `test/scrim-sweep-sheets.test.js`, helper `test/scrim-lib.js`. Mutation: scrimGuard switched off → the defect cases go red. Full suite 291/291 green before rebase.
   - **Ivan must confirm on the iPhone** (not real WebKit — WebKit cannot be installed here: the proxy blocks playwright.download.prss.microsoft.com and cdn.playwright.dev).
5. ⏳ 📸 Friends item 1 — commit `ca8e80d` (local, same push as 4): friend/request rows on kit `uiRow` (`.crewrow`, avatar `--ava-lg` 52px, name + @handle ellipsis, actions never shrink; a request puts Accept/No on its own line), texts as `t()` keys (crew.requestsIn/friendsTitle/requestsOut/accept/decline/waiting/message). Privacy: server returns no email on any people route (checked: friends, feed, comments, messages, invites, pulse, blocks, requests); `test/friends-privacy.test.js` (server + screen, both mutation-checked red), `test/friends-row.test.js` (SE/13/Max × en/uk × dark/light). No server change needed.
6. T37 onboarding screens — after T43/T44 and 🎨's concept.

## Exact next step
`cd /home/claude/gym-app && git fetch && git rebase origin/main && scripts/ship.sh "P0 never leave a blurred screen behind (with friends rows)"` in the background; `scripts/ship.sh status` to see the ticket. It carries both commits (e58dca1, ca8e80d; hashes change on rebase). A ship started at ~02:35 was running the suite when this note was written; if the environment restarted, just run it again. Then report the hash to Ivan and the coordinator.

## For 🛡 (not changed by me)
- `handleFromEmail(email)` (worker/index.js ~line 47) derives the default PUBLIC handle from the email's local part (a–z0–9_, ≤16 chars), so a friend can see part of someone's address in their handle. Decide whether to stop deriving it.

## Notes
- Do not edit tracked files while ship.sh runs (it tests the working tree); a git worktree of origin/main (`git worktree add /home/claude/gh-p0 origin/main`) is a safe place to work meanwhile.
- `docs/redesign/decisions.md` conflicts on every rebase: insert new blocks before an existing heading, not at the end.
- Weekly limit: stopped at the 98% line.
