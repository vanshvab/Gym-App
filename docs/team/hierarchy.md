<!-- Copied from the claude.ai project doc `claude/team/hierarchy.md` on 13 Dec 2026. From the move to Claude Code on, this file in the repo is the source of truth; the project copy is Ivan's archive. -->

# OVERHUMAN — team hierarchy (Ivan, 11 Dec 01:55: "a correct and effective hierarchy, the industry's best practice")

Complements claude/team/orchestra.md (roles, models, speed and savings rules).

**Rule 0 — ENGLISH IS THE MAIN LANGUAGE (Ivan, 11 Dec 16:34, said many times; he does not want to repeat it).** English is the source of every text and the main scenario for every test, screenshot and speed measurement. New or changed text only through t('key') with en first and uk beside it. No new phrases in the uk→en DICT, no Cyrillic in screen code. Every brief to every chat carries this line. The app must "fly" in English: no translation pass over HTML at render time.

**Rule Q — QUALITY THE FIRST TIME (Ivan, 11 Dec 23:02–23:03: "навіщо робити хріново, щоб потім перероблювати? Інвестуємо лімітами туди, де це потрібно").** Doing it right once is cheaper than redoing it. Spend the limits on correctness, not on volume.

**Rule D — DECIDE, DON'T ASK (Ivan, 12 Dec 00:19).** When a decision is needed, the coordinator does NOT ask Ivan. It opens expert chats (Opus or Fable, each one profession: hypertrophy coach per Nippard/RP, sports dietitian, sports physiologist, product/UX designer, legal/GDPR, security, etc.), consults them, decides, records the decision with its reasoning in the relevant doc, applies it (briefs the owner chat; docs/specs changes the coordinator commits itself) and tells Ivan afterwards in one line. Ivan reads the record later and may override. Only things that need his hands (a password, a code, a payment, a settings click with his account) or his explicit taste on a visual pick go to him. Also: "навіть не турбуй мене з таким" (00:05) — no small product questions to Ivan. Nothing unfinished or unreviewed is shown to him (00:05).

**Rule E — ONE ECOSYSTEM (Ivan, 13 Dec 18:26: "Дуже гарно сказано").** A new feature is not done until its data is imported, exported, synced and taken into account everywhere it makes sense.

**Rule U — UI/UX FIRST, THREE TIERS BY RISK (Ivan, 15 Dec: «Features shouldn't come before UI/UX», «ми спочатку малюємо екран, ти показуєш мені його, а потім… к на узгоджений екран ми… пишемо функціонал»; the tiers he approved the same day: «Робимо таким чином, впроваджую прямо зараз»).** Fixing the UI/UX of what already exists comes before new features in the queue. Every change goes by its tier:
1. A small fix that does not change the look: code it at once, with its regression test, no approval.
2. A change to the look of an existing screen: before/after pictures (a frame strip for motion) go to Ivan, ship after his yes.
3. A new feature or screen: mockup of every state first, Ivan's yes, then code and tests, then pictures from the real app before shipping; where a switch exists, it is on for Ivan first, then for everyone.
Every change passes the automated tests and screenshot comparisons. Motion (scrolls, keyboards, transitions) is judged live and by frame tests, never on a still picture alone.
- Every source (manual entry, watch, phone health store, other apps, files, photos, text) lands in ONE normalized store through ONE import pipeline; no screen-only silos.
- Modules read each other through shared selectors, not copies (training ↔ nutrition ↔ weight ↔ measurements ↔ sleep/HRV ↔ cycle ↔ supplements ↔ notifications ↔ weekly report).
- Definition of Done for any data type: (a) importable, (b) exportable, (c) synced (rule 8), (d) used by every module where evidence supports it (rule 7), (e) shown where it changes a decision — each with a test on combined data.
- Advice is computed by code from the combined data (rule 3); AI only explains.
Record: `docs/team/specs/one-ecosystem-rule.md`.

Model: product owner → delivery lead → discipline leads → area workers. Trunk-based development behind feature flags (the beta switch), small batches, one owner per file, independent review. Same pattern for every discipline.

```
Ivan (product owner: goals, taste, reads decisions afterwards, can override)
 └ 🎯 Coordinator (delivery lead): plans, decides with expert chats (rule D), dispatches, gates, reports. Commits docs/decisions itself.
    ├ Experts, on demand (rule D): one profession per chat, consult only, no code.
    ├ Thinkers, on demand, Fable: 🧭 architecture/IA · 🧠 brains · 💼 business. Spec only, then close.
    ├ 🎨 Design Lead (Opus): kit.js, tokens, tabs.js, layout/a11y lint, concept canvas, UI rules.
    │   Splits UI work by FILE, writes each worker's task with acceptance criteria,
    │   reviews every UI push against rule 16 (screens SE/13/Pro Max, dark/light, en/uk). Little code.
    │   ├ 🎨A Sport & Analytics: screen-sport.js, activity line icons
    │   ├ 🎨B Health & More: screen-health.js, More/settings grouping, empty states
    │   ├ 🎨C Onboarding (Opus): first-run screens (T37)
    │   ├ 🎨D Food & Body (Opus): Food screens, screen-body.js (Measurements, photos), Water
    │   └ 🎨F Chat & friends concept (Opus)
    ├ 🛡 Tech Lead (Opus): architecture, worker/API, sync, CI, ship.sh + push queue.
    │   ├ ⚡ Performance (Opus): speed and layout stability, budget tests
    │   └ domain workers: 🏋 training/catalogue · ⌚ import/Garmin · 💊 nutrition · 🍽 food base · 🚴 endurance ·
    │     🧩 state · 🌐 languages · 🤖 AI · 🎥 exercise videos · 🔔 · 📸 · 📱
    └ 🔍 QA Lead (Opus): independent pass on screens after pushes; never reviews own work; no code.
```

## Rules (and why each exists)
1. **One owner per file** (like CODEOWNERS). A worker needing a change in someone else's file asks that owner or its lead; it does not edit. **Shared data files (domain/catalog.js, ex-images.js, garmin-ex.js, index.html script block) are changed by one ticket at a time, in a fixed order set by the coordinator; the next one rebases on main after the previous lands** (12 Dec: five chats edited catalog.js in parallel and four commits were dropped on conflicts).
2. **Definition of Ready:** a worker starts only from a task with acceptance criteria. **Definition of Done:** tests green in ship.sh + screens for UI + lead review passed + live version checked.
3. **Independent review:** the author never approves its own work. UI → Design Lead; complex code → Tech Lead; whole screens → 🔍. A failed review is the author's next task.
4. **Span of control:** a lead runs at most 3–4 workers. WIP limit: one task per worker.
5. **Throughput cap:** main takes only a few pushes an hour. Add chats only where work is independent.
6. **Escalation:** worker → its lead → 🎯, which decides with experts (rule D). Ivan only for what needs his hands or his visual pick.
7. **Models:** leads Opus · Medium, workers Opus where a mistake is costly or hard to see (data, sync, catalogue, anything the user sees as fact), Sonnet only for mechanical work; thinkers Fable · High.
8. **Limits:** by default Ivan keeps 10–15 % of the weekly limit for his work days. When he says he is not working (11 Dec 22:41/23:38), the limit is used to the end — on quality, not volume (Rule Q).
9. **Claim before you start (11 Dec, after duplicates):** before ANY new task the coordinator checks three places — the queue doc, the handoffs, and `git log`/docs in the repo — that it is not done or claimed. The worker writes "в роботі: <chat>" next to the task in the queue doc before starting. A closed chat is never revived.
10. **New chats get repo access up front:** the brief contains the access confirmation line (Ivan's standing instruction, 11 Dec 10:03).
11. **ship.sh runs in the background** (run_in_background) and the chat watches its log.
12. **Content is correct, not just present (11 Dec 23:00, Dead Hang showed a pull-up photo; technique text was a generic template; cardio rows showed "—").** For every piece of content a user reads as fact — photos, videos, technique, nutrition numbers, names:
    - match it to its item by looking at it (photos/videos) or checking the primary source (numbers), and record "checked, how, date" in the manifest;
    - no template or filler text — a template is a bug;
    - when unsure, leave it empty and list it as missing; wrong is worse than missing;
    - tests check correctness (no duplicate/template text, every item matched, no "—" placeholders), not only that a field is filled;
    - real photos and media are FOUND with an open licence (CC0, public domain, Unsplash/Pexels licence, CC BY), not generated — **except recipe/dish photos (Ivan, 12 Dec 11:48, "змішаний — ок"):** a real licensed photo where one exists; otherwise an AI-generated image made from that recipe's exact ingredient list and portion, checked by eye against the recipe (ingredients, portion size, no odd artefacts — fused eggs, waxy food, melted cutlery), one consistent style across all, a small "illustration" label on the image (EU AI Act Art. 50 transparency), and recorded in the manifest as "generated, checked, date". Exercise photos/videos stay real-only.
13. **Nothing shakes or sticks (Ivan, many times; 12 Dec 00:10).** No element moves while scrolling once pinned; no scrim/blur outlives its sheet. Global invariant tests guard both (Design Lead 2, 🧩3).
14. **Messages to chats are in English** (11 Dec 23:11: Cyrillic typed into a busy chat lost its letters) and each delivery is checked by a screenshot.
15. **Fresh context, no drift (Ivan, 12 Dec 00:31: "чистити або перекидати на новий чат, щоб не галюцинувати; старий позначати як архів").** Every chat, the coordinator included: after its context has been compacted once, or when it notices itself repeating, contradicting a doc or guessing — it writes claude/handoff/<area>.md (state, decisions, open items, hashes), the coordinator opens a fresh chat for that area from the handoff, and the old chat is renamed "<name> · архів <date>" and never used again (rule 9: closed chats are not revived). Nothing half-done in main at the switch.
16. **Advisor (Ivan, 12 Dec 00:30).** Every Opus chat that writes code or content users read as fact runs with `/advisor opus` (stronger second opinion before committing to an approach, on recurring errors and before "done"). Fable advisor only with Ivan's usage-credits consent. If the chat surface does not accept /advisor, use rule D expert chats / independent 🔍 review instead.

## Current chats (12 Dec, 00:35)
- 🎯 Coordinator: new chat from claude/handoff/coordinator.md; old 🎯 chat archived.
- 🎨 Design Lead 2 3ba0a5ee (segmented component c9ceb4c; P0 shake on scroll) · 🎨A 4aa421c8 · 🎨B fe8dc807 (Today strip: B as one slider) · 🎨C 1f1e21ee (onboarding primary button redo) · 🎨D 19d9bdd7 (Day-by-day + week/Analytics + Water variants)
- 🛡 Tech Lead c553b5d7 (batching push queue) · 🛡2 c5865f21 (GitHub merge queue) · 🔍 fc35d0f6
- Audits (Opus): exercises 🔎1 fc8ff28e A–C · 🔎2 779d8569 D–K (owns the shared text adapter + photo manifest) · 🔎3 6bd25bc8 L–R · 🔎4 05a4c2fc S–Z; algorithms A1 65a1debe · A2 9c313f75 · A3 8360c118 · A4 1809fbf8 · A5 17a051e9 (cross-area)
- Workers: 🧩3 44d4f677 (P0 stuck blur, then friends) · PDF dc3e80b3 (T50 push, scanned PDFs, T51/T52) · 🍽2 5fe62894 (food base USDA)
- 🟢💰 LEAD FINDER 05e73689 (pinned; skill pack for Claude Code from Sun 13 Dec; B2B only — no cold email to private persons in NO/EU)
- Stopped at the limit (handoffs written): 🍽 Recipes cd8692e0 · 🎥 4b165a12 · 🧭 1ebf81f8 · 🏋3 10c7310b · 🚴2 3f22ed61 · 🌐 f762e1c6 · ⚡ 6abf4506 · 🏋2 0b09c01e
- Closed (do not reuse): Design Director fdc55682 · 🏋 f79a69ab · 🧩 457d9675, e607d023 · 💊 afc51435, eec9caf8 · 🎨 2d2a8516, 8541aa9a · 🛡 581151c5 · ⌚ 304e526e, db81f249 · 🚴 c722ee4a · 🧭 b51d3fe7 (calendar spec T60 done)
