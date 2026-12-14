# Ivan's requests — ledger (nothing is dropped)

Rule (Ivan, 14 Dec 11:41): every request Ivan makes is written here the moment he makes it, in his own words, with owner and status. Each open line is chased until it is verified live. A line is closed only with: commit hash + live check + Ivan told. Before any brief, quote his words; change only what he named.

**Move to Claude Code (14 Dec 19:00).** The Claude Code coordinator owns this file from now on. Every open line carries one of two marks so nothing is done twice:
- **claude.ai чат «…», доробляє сам** — an old claude.ai chat finishes it, ships via `scripts/ship-pr.sh`, writes its handoff to `docs/team/handoffs/<zone>.md` and stops. Do not start it again; pick it up from the handoff.
- **для Claude Code** — nobody in claude.ai works on it; the Claude Code coordinator takes it.

Status: OPEN · SENT · WORKING · SHOTS (waiting for Ivan's pick) · IN MAIN (merged, not checked live) · LIVE vNNN-<commit> (verified on overhuman.app) · DONE (Ivan told) · PAUSED (by Ivan)

Shipping since 14 Dec ~17:05: PR only via `scripts/ship-pr.sh`, required check `ci` (ruleset main-gate). Live at 14 Dec 18:50: `overhuman-v492-d7bc06b`.

| # | Date | Ivan's words (short) | Owner | Status | Mark / next |
|---|---|---|---|---|---|
| 1 | 14 Dec 09:4x | (Row withheld from the public mirror: a family member's personal data. Full text in the claude.ai project.) | | LIVE v492-d7bc06b (27f1b203 + 1fc5a305) | для Claude Code: confirm on her phone |
| 2 | 14 Dec | Her number = her plan; may warn, never forbid; then analyse food, weight, training, sleep and advise (Apply / Keep mine) + adapt the rest with numbers and Undo | A2 | warning + "Raise to N" + "Keep mine" LIVE; analyse-and-advise card not built | claude.ai чат «Nutrition algorithm audit» (A2), доробляє сам |
| 3 | 14 Dec | Manual target must work on all devices (sync) | A2 | 1fc5a305 LIVE; food.style sync PR open (pr/food-style-syncs-by-the-time-it-was-answ-1214-154652) | claude.ai чат «Nutrition algorithm audit» (A2), доробляє сам |
| 4 | 14 Dec 11:40 | Health screen: keep EVERYTHING (Today strip, Garmin slider, charts, weight input, body fat, measurements, photos, reminders); only the metric list under the Garmin slider looks bad | 🎨B2 | LIVE v492-d7bc06b (d7bc06b9, variant B Ivan picked) | для Claude Code: Ivan says if it looks right on his phone |
| 5 | 14 Dec 11:01 | Body fat % jumps (14.x → 15.1) — keep the card and improve | A4 | trend fix 37b0a237 LIVE; honest ± 43c619c8 + one number app-wide 565fba05 IN MAIN 18:48 | для Claude Code: live check |
| 6 | 14 Dec 10:10 | Two numbers per lift: real best and estimated max (+ target); estimate only from sets ≤10 reps | A5 | Ivan approved picture 15:29; PR open (pr/real-best-and-estimated-max-two-numbers-1214-154545) | claude.ai чат «Gym-App integration audit» (A5), доробляє сам |
| 7 | 14 Dec 11:12 | Poor night → lighter day, professionally, with all inaccuracies in mind | A5 | 661a28bf IN MAIN 18:47 (offer only, never automatic) | для Claude Code: live check; show Ivan once ≥8 flagged sessions validate it |
| 8 | 14 Dec 11:19 | Share previews + share images for every share / invite moment; variants shown before main | 🎨F | variants A–D made (claude/tasks/share-inventory-variants.md), not shown to Ivan yet | claude.ai чат «Чат і екран друзів» (🎨F): leaves it in handoff as open pick → для Claude Code to show Ivan |
| 9 | 14 Dec | Invite link must add the friend / offer account then add | 🎨F | LIVE v488; superseded by 34 | see 34 |
| 10 | 14 Dec | Bench 125×1 counts as 1RM 125 | A5 | LIVE v487 | DONE |
| 11 | 14 Dec | Competitor research (Apple RSS only, no Apify) | research | WORKING | claude.ai чат research, доробляє сам |
| 12 | 14 Dec 10:06 | What users miss in Garmin / Apple watches; what to improve in the app | research | SENT | claude.ai чат research, доробляє сам |
| 13 | 14 Dec 10:02 | Pro charter approved except "free never becomes paid" | — | claude/decisions/2026-12-14-pro-charter.md | DONE |
| 14 | 14 Dec | Multiple devices allowed; later a "My devices / sign out others" list | — | OPEN (wave 2) | для Claude Code |
| 15 | 14 Dec 12:24 | Day strip variant B with a rectangular selected-day plate | 🎨D | LIVE v489 + v491 (40bc0abe) | DONE |
| 16 | 14 Dec | Sport tile instead of the bodyweight tile ("weight is already on Today, don't duplicate") | 🏋2 | WORKING | claude.ai чат «Тренування: вправи Garmin» (🏋2), доробляє сам |
| 17 | 14 Dec | Per-side / dumbbell counting audit | 🏋2 | SENT (after 16) | claude.ai чат «Тренування: вправи Garmin» (🏋2), доробляє сам |
| 18 | 14 Dec | Logger offline proof: a workout logged with no network is sent when the network returns | Tech Lead | LIVE v492-d7bc06b (cb25dcd1) | DONE (told 17:28) |
| 19 | 14 Dec | Launch screen with witty rotating tips (voice A, v3.1) | — | waiting Ivan's yes on v3.1 | для Claude Code: ask Ivan |
| 20 | 13–14 Dec | Female physiology, cycle v3, day status, doctor PDF | 🌸 | WORKING; PR open (pr/cycle-in-the-rest-of-the-app-rule-e-phas-1214-154842), pictures to Ivan before merge | claude.ai чат «Cycle tracking screen redesign» (🌸), доробляє сам |
| 21 | 13 Dec | Friends: groups; referral later | — | partly LIVE | для Claude Code |
| 22 | 13 Dec | Muscle distribution redesign A (radar) + C | — | PAUSED (wave rule) | для Claude Code (wave 2) |
| 23 | 13 Dec | Coach accounts | — | PAUSED by Ivan | для Claude Code (when Ivan resumes) |
| 24 | 14 Dec 12:13 | Chat: "the gap below is very big" | 🎨F | SHOTS — picture sent 16:35, waiting Ivan's yes; code ready (1620990) | claude.ai чат «Чат і екран друзів» (🎨F): open pick in handoff, stops |
| 25 | 14 Dec 12:13 | Chat: can't reply to a specific message | 🎨F | SHOTS 16:35 | same as 24 |
| 26 | 14 Dec 12:13 | Chat: can't edit messages | 🎨F | SHOTS 16:35 | same as 24 |
| 27 | 14 Dec 12:13 | Chat: tapping a notification / popup doesn't open the chat | 🎨F | SHOTS 16:35 | same as 24; then a real-iPhone check |
| 28 | 14 Dec 12:13 | Chat: no animations | 🎨F | SHOTS 16:35 (a9e3390) | same as 24 |
| 29 | 14 Dec 12:48 | Queue race fix, flaky tests @serial, retire ship.sh queue | Tech Lead | race fix 0c91ca10, @serial 0ef33cfe IN MAIN; retire PR open (pr/ship-sh-and-its-merge-queue-are-retired-1214-175055) | claude.ai чат «Ship.sh merge queue» (Tech Lead), доробляє сам |
| 30 | 14 Dec 14:19 | Tests on GitHub, fast — top priority | 🛡3 | LIVE: ruleset main-gate, check `ci`, PR runs affected tests only (bf5b8311); handoff 04356ffc | DONE (told 17:45) |
| 31 | 14 Dec 14:22 | Fewer chats; picture before code; weekly summary | — | — | DONE |
| 32 | 14 Dec 14:27 | "Send me a message whenever everything's ready, so I can move everything to Code" | — | archive a90cfcfe; told 17:45; Claude Code coordinator running since 18:49 | DONE |
| 33 | 14 Dec 16:11 | Program notes (e.g. warm-up): "I format the text — column, indents, 1, 2, 3 — when I save it all becomes one line. Fix it." | 🏋2 | SENT 16:13 (cause: public/js/domain/plan-folders.js planNoteClean collapses all whitespace; notes rendered without pre-wrap); picture first | claude.ai чат «Тренування: вправи Garmin» (🏋2), доробляє сам |
| 34 | 14 Dec 18:37 | "Чому коли я запросив людину, він має підписуватись, а не приймає мій запит? Навіщо мені підтверджувати?" | 🎨F | SENT 18:40 (cause: Friends → Share your link gives /?add=<nickname>, a request; it must give the personal /?inv=<token> link, which befriends at once; ?add= stays request-only) | claude.ai чат «Чат і екран друзів» (🎨F), доробляє сам; then a live test with a new account |
| 35 | 14 Dec 20:3x | Exercises: "дати можливість видаляти та замінювати фотографії або відео ... щоб кожен користувач мав дефолтну опцію і змінну опцію ... змінна опція належить тільки йому ... запам'ятовується на його пристрої. Для всіх є дефолт, але дефолт треба зробити ідеально. Треба перевірити кожну вправу ... Якщо його нема ... нічого не треба фантазувати." | 🏋 subagents (Claude Code) | photos: all 639 checked by eye, D-K IN MAIN b9a84344 (#38), A-C / L-R / S-Z on branches; videos: 208 checked, 11 wrong out, 2 moved, on a branch; per-person delete/replace being built | ship the ranges one at a time; pictures of the edit feature → Ivan |
| 36 | 14 Dec 20:38 | "Вирішуй поточні задачі і запускай все інше." — close every 'for Claude Code' line, chase the claude.ai lines; lift the roadmap pause: docs/roadmap.md stage 1 coach accounts spec first (Ivan's yes before code), later stages' specs in roadmap order; start 14, 21, 22; roadmap into CLAUDE.md 'Start there'; 19 tips v3.3 rewrite; one message with every pending pick | coordinator | WORKING | specs and pictures → Ivan |
