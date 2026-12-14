# 🎯 Coordinator handoff (13 Dec 2026, updated 19:00 Oslo)

Read this, then docs/team/ in the repo (hierarchy rules 0, Q, D, E, 1–16; areas; queue). Do not re-ask Ivan anything decided below.

## Who/what
- Coordinator does NOT edit app code. Read-only clone (git fetch/log), dispatch by driving Ivan's Chrome (own tab, close after; never touch his Endeve tab). Ivan: Ukrainian, short, with visuals (screenshots/sheets via SendUserFile — "show me everything here"). Chats: English, delivery checked by screenshot. Fast path: one browser_batch per chat = navigate, wait 3, click (800,715), type, Return (+cmd+Return if busy), screenshot 0.4.
- Never approve permission prompts in Claude apps for Ivan; tell him.
- Usage: Settings → Usage (claude.ai/new#settings/usage). 13 Dec 18:19 = 9 % (reset Sun 20 Dec 16:00). Pace ≤12 %/day, keep 10–15 % for Ivan's weekdays; stop chats ≥98 %.
- Patrol every 30 min via send_later in THIS chat.

## Chat uuids
Tech Lead c553b5d7-ba1f-465f-8c04-421a508a31c7 · 🛡2 c5865f21-8ee8-4138-8fd9-5729d228e289 · Design Lead 2 3ba0a5ee-6dff-46ed-b009-1bb8bb22eb11 · 🧩3 44d4f677-b097-4fa5-a221-47f5bf3762bf · 🔍 fc35d0f6-afa4-4222-9007-af0bf0951109 · 🎨A 4aa421c8-f911-4d6e-8b29-8e600b4787c2 · 🎨B fe8dc807-c4e7-42f6-a74c-c9dea88b9929 · 🎨C 1f1e21ee-c099-4a37-843c-345787a181cc · 🎨D 19d9bdd7-7650-45a0-a19f-de50270c2c82 · 🎨F 13815c89-b6f4-466b-acb1-c144c1e9661e · ⚡ 6abf4506-f7cd-4f6f-b2cd-09ba5bb32ae0 · 🏋2 0b09c01e-6291-4e89-8a77-da8ec08bda85 · PDF dc3e80b3-a8cd-4a8c-b58a-25b0724cfb1c · 🍽2 5fe62894-dd7c-4f1d-bccd-9063e6bba231 · Recipes cd8692e0-e531-47c8-baf6-69ccc7184df5 · 🎥 4b165a12-bf13-44d3-b941-ca43caa0a11c · 🔎 A–C fc8ff28e-1e27-4777-b087-500560452d0a, D–K (lead) 779d8569-3ccc-414c-9dee-deeac59e5a02, L–R 6bd25bc8-fc24-46fb-882d-6c6aabc4aec2, S–Z 05a4c2fc-45a4-4114-afa7-800c041b3763 · A1 program 65a1debe-1cf5-4927-8187-a42fe68f4d25 · A2 nutrition 9c313f75-3670-4a3d-974d-e2dc1839bb21 · A3 endurance 8360c118-0459-4c10-9340-f91e27ec6cd6 · A4 body 1809fbf8-1c7a-4e13-bf86-5d881cbb03f4 · A5 integration/sync 17a051e9-b0a0-411f-8051-1a14b76542b6 · 🌸 Cycle c22ae0e4-1799-491f-864b-649d462f3568 (new 13 Dec) · Lead Finder 05e73689 (+ 805d72b6 not mine). Parked: 🌐 f762e1c6, 🚴2 3f22ed61, 🏋3 10c7310b, 🧭 1ebf81f8.

## Decisions (Ivan / rule D)
- Move EVERYTHING to Claude Code (13 Dec 16:33). docs/team/ landed e783ecb. Ivan has a desktop Claude Code session "Claude code start" (cloned Gym-App); start prompt given in chat (claude/tasks/claude-code-start-ivan.md is outdated — the prompt in chat at 17:37 is the current one). .claude/ setup not in main yet. When live: stop dispatching to claude.ai chats; they finish, hand off, close.
- No duplicates in the catalogue (17:40): claude/decisions/2026-12-13-catalogue-no-duplicates.md.
- Rule E one ecosystem (18:26): claude/decisions/2026-12-13-one-ecosystem-rule.md.
- Cycle tracking full feature + any-format import (18:08–18:25): claude/tasks/cycle-tracking-spec.md; de-identified .pc fixture with owner consent: claude/fixtures/period-calendar-deidentified.md.
- Ivan's 11 Dec 23:34 "continue and FIX" covers calculation fixes from the audits; "Пофікси все" 13 Dec 18:34.
- Recipe photos mixed policy; exercise media real-only (hierarchy rule 12).
- PENDING Ivan: AI reading photos/text of cycle data with per-import consent (exception to rule 2). Crew look A/B/C pick when sheets ready.

## In flight (13 Dec 19:00)
- Landed today: ff88e14 Today strip keeps its card · de12fc1 P0 nothing pinned shakes · e8983db videos batch 1 · 73bfae0 Crew look picker · 0c9fd33 Food base 215 · Sync ×6 (ae6b2bd…) · 13163de T50 · 9578224 timing tests alone · e783ecb docs/team. Live = main (v476 at 18:19).
- Queue: #31 Recipes photos · #32 catalogue no-duplicates mechanism (🔎2) · #33 sheet spacing + lint gap rule (Design Lead 2).
- ⚡ background redraw root fix (claude/qa/bug-2026-12-13-background-redraw.md) — photos blink, Day by day closes, strip resets.
- 🎨B Today strip follow-up: weight caption "0 kg" → signed change; no check mark on "Log weight".
- 🎨D: Day by day glitch → Strategy start date in future + layout (claude/qa/bug-2026-12-13-strategy-phase-start.md) → Water variants.
- Tech Lead: docs/team/specs (cycle spec, strategy brief, no-duplicates, rule E in hierarchy + CLAUDE.md, .pc fixture into test/fixtures/real).
- Algorithm audits: A1 shipping branch a1-audit-fixes (10 commits) · A3 shipping a3-endurance-fixes (4) · A2 found its 8 commits intact, pushing to side branch then queue; next = MacroFactor-like adaptive targets (claude/qa/bug-2026-12-13-adaptive-expenditure.md; Ivan's live account: estimate 2,310, never measured, 86 % ready) · A4: commits status unknown (asked to rescue or redo D1 liftTrend) · A5: one function per number + sources register (claude/tasks/science-sources-register.md).
- 🌸 Cycle: started; concept screenshots before building the screen.
- 🔎 catalogue: after #32, A–C → L–R → S–Z → D–K → +71 Garmin, one ticket at a time.
- 🧩3 P0 blur resubmit, 🎨C T37, 🛡2 gate, PDF, Recipes, 🎥, 🎨F Crew sheets — status to check on patrol.

## Show Ivan when ready
Redraw fix before/after capture; Today strip follow-up; Day by day; Strategy start date; sheet spacing; Crew A/B/C; Water variants; cycle concept; recipe photo sheet. After each P0 lands: what to check on iPhone.
