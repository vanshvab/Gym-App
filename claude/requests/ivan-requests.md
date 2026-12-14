# Ivan's requests — ledger (coordinator keeps it; nothing is dropped)

Rule (Ivan, 14 Dec 11:41): every request Ivan makes is written here the moment he makes it, in his own words, with owner and status. Every patrol walks this list top to bottom and chases each open line until it is verified live. A line is closed only with: commit hash + live check + Ivan told. Before any brief, quote his words; change only what he named.

Status: OPEN (not dispatched) · SENT (owner has it) · WORKING · SHOTS (waiting for Ivan's pick) · QUEUED #n · LIVE vNNN (verified) · DONE (Ivan told) · PAUSED (by Ivan)

| # | Date | Ivan's words (short) | Owner / chat | Status | Next check |
|---|---|---|---|---|---|
| 1 | 14 Dec 09:4x | (Row withheld from the public mirror: a family member's personal data. Full text in the claude.ai project.) | | | |
| 2 | 14 Dec | Her number = her plan; may warn, never forbid; then analyse food, weight, training, sleep and advise + adapt the rest | A2 | warning + "Raise to N" LIVE in 27f1b203; analyse-and-advise = next ticket | ticket number |
| 3 | 14 Dec | Manual target must work on all devices (sync) | A2 | PR #10 (A2, food.style in SYNC_FIELDS), CI running 17:5x | merge → live check on two devices |
| 4 | 14 Dec 11:40 | Health screen: keep EVERYTHING; only the metric list under the Garmin slider looks bad | 🎨B2 5ffc4587 | MERGED d7bc06b (PR #6, variant B, Ivan picked 15:09) | live check → Ivan told |
| 5 | 14 Dec 11:01/11:09 | Body fat % jumps — keep the card and improve | A4 1809fbf8 | MERGED: honest ± 43c619c (PR #11), one number app-wide 565fba0 (PR #15) | live check → Ivan told |
| 6 | 14 Dec 10:10 | Two numbers per lift: real PR and estimated max (+ target) | A5 17a051e9 | PR #8 (A5), updated 17:53, CI queued | merge → live check |
| 7 | 14 Dec 11:12 | Poor night → lighter day, professionally with all inaccuracies | A5 | MERGED 661a28b (PR #7); Ivan's own history has 5 of 8 sessions needed, so he sees nothing yet | live check → Ivan told |
| 8 | 14 Dec 11:19 | Share previews + share images for every share/invite moment, variants before main | 🎨F 13815c89 | SENT (after #24–28), spec claude/tasks/share-link-preview-spec.md | variants → Ivan |
| 9 | 14 Dec | Invite link must add friend / offer account then add | 🎨F | LIVE v488 (a94c3c43); signed-out path untested | Ivan or wife: open link without account |
| 10 | 14 Dec | Bench 125×1 counts as 1RM 125, not 129.2 | A5 | LIVE v487 | DONE |
| 11 | 14 Dec | Competitor research; no Apify for now; Apple RSS only | research 79771697 | WORKING | report |
| 12 | 14 Dec 10:06 | What users miss in Garmin / Apple watches | research 79771697 | SENT | report |
| 13 | 14 Dec 10:02 | Pro charter approved except "free never becomes paid" | decision doc | DONE | — |
| 14 | 14 Dec | Multiple devices allowed; later "My devices / sign out others" | wave 2 | OPEN (later) | — |
| 15 | 14 Dec 12:24 | Day strip variant B with rectangular selected-day plate | 🎨D 19d9bdd7 | LIVE v489 (e40f2a83), told 14:16 | — |
| 16 | 14 Dec | Sport tile instead of bodyweight tile | 🏋2 0b09c01e | WORKING | picture |
| 17 | 14 Dec | Per-side / dumbbell counting audit (VoC B1) | 🏋2 | SENT (after #16) | audit doc |
| 18 | 14 Dec | Logger offline proof (VoC A2) | Tech Lead c553b5d7 | MERGED cb25dcd (PR #4): offline workout is sent when the network returns; e2e test/logger-offline green | coordinator iPhone check |
| 19 | 14 Dec | Launch screen with witty rotating tips (voice A, v3.1) | Fable copy 085ef1ff / Tech Lead T-A7 | waiting Ivan's yes on v3.1 | ask Ivan |
| 20 | 13–14 Dec | Female physiology, cycle v3, day status, doctor PDF | 🌸 c22ae0e4 / 🏋2 | PR #12 (🌸, cycle in the rest of the app) RED 16:13: test/block-moved bodyWeight | 🌸 fixes on the same PR |
| 21 | 13 Dec | Friends: clean look, chats list, contacts, referral, share profile, groups | 🎨F | partly LIVE; groups/referral later | — |
| 22 | 13 Dec | Muscle distribution redesign A (radar) + C | Design Lead 2 | PAUSED by wave rule | resume wave 2 |
| 23 | 13 Dec | Coach accounts | coach chat | PAUSED by Ivan | — |
| 24 | 14 Dec 12:13 | Chat: "gap below is very big" | 📸 subagent (Claude Code; taken over 14 Dec 18:58 — 🎨F stopped with a handoff, no branch for these) | WORKING phase 1: reproduce + pictures; #27 fix on a branch | pictures → Ivan |
| 25 | 14 Dec 12:13 | Chat: can't reply to a specific message | 📸 subagent (Claude Code; taken over 14 Dec 18:58 — 🎨F stopped with a handoff, no branch for these) | WORKING phase 1: reproduce + pictures; #27 fix on a branch | pictures → Ivan |
| 26 | 14 Dec 12:13 | Chat: can't edit messages | 📸 subagent (Claude Code; taken over 14 Dec 18:58 — 🎨F stopped with a handoff, no branch for these) | WORKING phase 1: reproduce + pictures; #27 fix on a branch | pictures → Ivan |
| 27 | 14 Dec 12:13 | Chat: tap on notification/popup doesn't open the chat | 📸 subagent (Claude Code; taken over 14 Dec 18:58 — 🎨F stopped with a handoff, no branch for these) | WORKING phase 1: reproduce + pictures; #27 fix on a branch | pictures → Ivan |
| 28 | 14 Dec 12:13 | Chat: no animations | 📸 subagent (Claude Code; taken over 14 Dec 18:58 — 🎨F stopped with a handoff, no branch for these) | WORKING phase 1: reproduce + pictures; #27 fix on a branch | pictures → Ivan |
| 29 | 14 Dec 12:48 | (coordinator) Queue: P0 fast lane + no silent restarts | Tech Lead | SUPERSEDED by the CI gate (#30); PR #23 retires ship.sh and its queue for main | PR #23 merge |
| 30 | 14 Dec 14:19 | "Solve this problem, no limits" — tests on GitHub, fast (affected tests < 10 min, full suite after merge + nightly) — TOP PRIORITY | 🛡3 CI gate d04e5af1 | LIVE: ruleset main-gate on, ship-pr.sh, test selection, nightly, alarm (04356ff, 8525ec4) | — |
| 31 | 14 Dec 14:22 | Fewer chats with clear zones; picture before code; weekly summary | coordinator | DONE: decision claude/decisions/2026-12-14-ways-of-working.md; weekly task trig_014vtQt9mHYswo1ufpDFXTha (Sun 19:37) | — |
| 32 | 14 Dec 14:27 | "Send me a message whenever everything's ready, so I can move everything to Code" (Claude Code) | coordinator | DONE: Ivan opened the Claude Code coordinator session 14 Dec | — |
| 33 | 14 Dec 18:5x | Claude Code session 1: .claude/settings.json (allowlist, no direct push to main, Cyrillic lint), .claude/agents/ per zone + read-only QA, shipped through ship-pr.sh | coordinator | PR #24, CI running | merge → Ivan told |
