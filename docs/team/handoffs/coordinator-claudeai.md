# Handoff — claude.ai coordinator → Claude Code coordinator (14 Dec 2026, 20:20)

The claude.ai coordinator stops here. It dispatches nothing more; it only watched the old chats reach their handoff. Everything below is yours now.

## Read first
- `claude/requests/ivan-requests.md`: Ivan's requests, one per line, each marked **claude.ai чат «…», доробляє сам** or **для Claude Code**. It updates through PR #25 (open at 20:20). If #25 has not merged yet, read the file on its branch.
- `docs/team/queue.md`: the "State at 14 Dec 19:05" section, also in #25.
- `docs/team/handoffs/*.md`: one file per old chat.

## Blocker 1: CI (yours now, top priority)
- PR runs: some test shards hang in **Install Playwright** for about 25 min and get cancelled, so `ci` goes red on PRs that are fine. Seen on PRs #25, #33, #28 and #35, in shards 2/6, 4/6 and 5/6. Example: run 49354503130, job "test 4/6", 18:45 to 19:11.
- PRs that change only `docs/` or `claude/` still run the whole suite. `scripts/ci-select.js` is supposed to run no tests for docs-only changes, so check the path rule.
- Until this is fixed, a re-run of the failed jobs (`gh api -X POST repos/vanshvab/gym-app/actions/runs/<id>/rerun-failed-jobs`) works only sometimes.

## Open PRs at 20:20
| PR | What | Who / what it needs |
|---|---|---|
| #25 | ledger + queue at 19:05 (docs) | coordinator; blocked only by CI |
| #33 | A2 nutrition handoff (docs) | blocked only by CI |
| #28 | A4 algorithm-audit handoff (docs) | blocked only by CI |
| #35 | A5 integration handoff (docs) | red 3/6 plus cancelled shards: check whether the red is real |
| #27 | Share your link makes friends at once (ledger 34, P1) | red 5/6: check, then fix. Live test with a new account after merge |
| #26 | DRAFT: chat fixes 1–5 | **OPEN PICK, Ivan's yes needed.** Pictures sent to him 16:35 (Chat-actions / Chat-motion boards); no answer yet. Do not merge without his yes |
| #31 | Program notes keep line breaks (ledger 33) | **OPEN PICK, Ivan's yes needed** on the before/after pictures |
| #1–#3 | early CI-gate PRs (WIP / REST only) | close them if they are stale |

## Waiting on Ivan
- The research chat (claude.ai "Market research: competitor user pains") is stopped on a permission prompt to read itunes.apple.com, and only Ivan can answer it. After that it writes `claude/research/` plus `docs/team/handoffs/research.md`.
- Launch screen tips v3.1: still needs his yes.
- Picture approvals for #26, #31, and the share-preview variants A–D (`claude/tasks/share-inventory-variants.md`).
- The cycle change d54c3c8a was merged by the 🌸 chat at 19:41. The claude.ai coordinator did not see Ivan approve its pictures, so confirm with him.

## Live checks not done yet
Live at 18:50 was `overhuman-v492-d7bc06b`. The newer merges still need checking on overhuman.app:
- body fat ± and one number for the whole app (43c619c8, 565fba05)
- short-night offer (661a28bf)
- real best and estimated max (7925d88c)
- food.style sync (19a77f14)
- cycle (d54c3c8a)

## Ivan's standing rules (from the claude.ai project)
- Write every request into the ledger in his own words, and chase it until it is verified live.
- Change only what he named; quote his words in every brief.
- Picture before code: he sees any visual change before it ships.
- Quality first, but efficient: no extra work, no repeats.
- Bring him insights and better options in plain words, each with a recommended choice.
- Send him a short summary on Sundays.
- Answer him in Ukrainian, short.
