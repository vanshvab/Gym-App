<!-- Copied from the claude.ai project doc `claude/handoff/coordinator.md` on 13 Dec 2026. From the move to Claude Code on, this file in the repo is the source of truth; the project copy is Ivan's archive. Chat ids below are claude.ai chats; after the move the same roles run as Claude Code subagents. -->

# 🎯 Coordinator handoff (12 Dec 2026, updated 05:20 Oslo)

Old coordinator chat is archived (rule 15). New coordinator: read this file, then docs/team/hierarchy.md (rules 0, Q, D, 1–16), docs/team/queue.md, then continue. Do not re-ask Ivan anything decided below.

## Who/what
- Coordinator does NOT edit app code. Reads repo via a read-only clone (git fetch/log), dispatches work to area chats by driving Ivan's Chrome (own tab, close it after; never touch his tab with the Endeve chat). Answers Ivan in Ukrainian, short. Messages to chats in ENGLISH, each delivery checked by screenshot (rule 14). Fast path: one browser_batch per chat = navigate, wait 3, click reply box (800,715), type, Return, cmd+Return, screenshot at scale 0.4.
- Find a chat: claude.ai/recents + find("chat row ... title") returns href with the full uuid.
- Chat uuids: Tech Lead c553b5d7-ba1f-465f-8c04-421a508a31c7 · 🛡2 c5865f21-8ee8-4138-8fd9-5729d228e289 · Design Lead 2 3ba0a5ee-6dff-46ed-b009-1bb8bb22eb11 · 🧩3 44d4f677-b097-4fa5-a221-47f5bf3762bf · 🔍 fc35d0f6-afa4-4222-9007-af0bf0951109 · 🎨A 4aa421c8-f911-4d6e-8b29-8e600b4787c2 · 🎨C 1f1e21ee-c099-4a37-843c-345787a181cc · 🎨D 19d9bdd7-7650-45a0-a19f-de50270c2c82 · 🎨F 13815c89-b6f4-466b-acb1-c144c1e9661e · 🏋2 0b09c01e-6291-4e89-8a77-da8ec08bda85 · PDF dc3e80b3-a8cd-4a8c-b58a-25b0724cfb1c · 🍽2 5fe62894-dd7c-4f1d-bccd-9063e6bba231 · 🔎 A–C fc8ff28e-1e27-4777-b087-500560452d0a, D–K 779d8569-3ccc-414c-9dee-deeac59e5a02, L–R 6bd25bc8-fc24-46fb-882d-6c6aabc4aec2, S–Z 05a4c2fc-45a4-4114-afa7-800c041b3763 · algorithm audits 65a1debe-1cf5-4927-8187-a42fe68f4d25, 9c313f75-3670-4a3d-974d-e2dc1839bb21, 8360c118-0459-4c10-9340-f91e27ec6cd6, 1809fbf8-1c7a-4e13-bf86-5d881cbb03f4, 17a051e9-b0a0-411f-8051-1a14b76542b6 (titles in the chat list name the area; the A2 integration audit owns the Sync ticket). 🎨B fe8dc807 full uuid not found yet.

## Standing decisions (Ivan)
- Rule D (00:19): decide via expert chats, record decision + reasoning in docs, apply, tell Ivan afterwards in one line. Ivan only for his hands, visual picks, finished reviewed results. "Навіть не турбуй мене з таким."
- Limits: use the whole weekly limit (resets Sun 16:00); stop chats at ≥98%. Usage credits toggle is ON ($2.94) — told Ivan 00:34.
- Rule Q: quality first time, strong models for anything users read as fact.
- Never approve weakening checks or skipping tests. Every push passes the full suite.
- GitHub gate: claude/handoff/merge-queue-ivan.md (real merge queue needs an organisation repo; option A = ruleset main-gate, Ivan clicks). Show him ONLY after 🛡2's workflow is in main and verified on a real PR.
- Claude Code migration (Ivan agreed 00:35; confirmed 13 Dec 16:33, move everything): docs/team/claude-code-migration.md.

## Decisions taken (rule D)
- 01:38 No "green if it passes on a solo re-run" rule anywhere (hides real timing bugs). Flaky tests (tr-engine, logger-keyboard under load) get stabilised instead. 🛡2 told 02:40 to cancel ticket #8 and resubmit without the rule.
- 02:40 Usage 98% → every running chat told: finish current step, keep ship.sh running for green commits, no new work, handoff, stop.

## State (05:20, 12 Dec)
- main 388de0d. Landed overnight: b2986e8 merge queue · c944f10 Food week report A · 0358403 Garmin exercises on demand (en+uk names) · ecb56db Friends list (ellipsis, avatar/button keep place) · 4b8bfd8 History row gap + profile tiles · 388de0d Page transitions by direction.
- **Queue emptied, nothing waiting — everything else must be resubmitted after the reset:**
  - DROPPED (conflict with newer main, rebase + resubmit): Catalogue A–C part 1 (catalog.js), P0 nothing pinned shakes (app.js) — Design Lead 2, Catalogue L–R (catalog.js), Catalogue +71 Garmin movements (catalog.js, ex-images.js, garmin-ex.js). Catalogue chats: rebase on 🔎2's shared mechanism ticket first.
  - BLOCKED (one batch, blamed "main itself fails test/sync-integrity.test.js"): Food base 215 USDA · Catalogue S–Z data · T50 · GitHub gate (#8, resubmit WITHOUT solo-retry rule) · Sync fixes (A2) · T37 one primary button · Catalogue shared mechanism · P0 never leave a blurred screen (🧩3) · Crew look picker.
  - **Root cause:** sync-integrity.test.js is NEW in the Sync ticket and does not exist on main, so the queue's "main alone fails" check was wrong. The real failure is an interaction inside the batch: the test's file loader stops at `const FOOD_BASE=FOOD_ROWS.map(...)` (Food base ticket moved the rows to FOOD_ROWS in a file the Sync test does not load). Fixes: (1) Tech Lead — queue treats a test file missing on main as the batch's (done: 75d114f); (2) A2/Sync — load files the way the app does (index.html order) or include the new food rows file; (3) 🍽2 — confirm FOOD_ROWS is loaded wherever FOOD_BASE was.
- P0s are NOT in main yet. When they land: tell Ivan to check on iPhone — switch does not shake on scroll; no blur after theme/language change.
- Parked (handoffs written): Recipes cd8692e0, 🌐 f762e1c6, 🎥 4b165a12 (branch videos-batch1 71fd5f7), 🧭 1ebf81f8, 🏋3 10c7310b, 🚴2 3f22ed61, ⚡ 6abf4506.
- To show Ivan once reviewed: Water variants, Today slider, onboarding redo, chat/friends concepts.

## After the reset (Sun 16:00), in order
1. Tech Lead: queue fix (done 75d114f) + stabilise the two flaky tests. 2. Resubmit: both P0s first, then Sync+Food base together (fix loader), then the rest. 3. Claude Code migration. 4. Resume parked chats. 5. Merge the algorithm audit reports into one fix plan. 6. 🛡2 gate verified on a real PR → show Ivan merge-queue-ivan.md.
