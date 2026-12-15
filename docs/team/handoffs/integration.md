# Integration (A5) — cross-area links, data and state

Full audit, map of the links and the open list: project doc `claude/qa/algo-audit-integration.md`.
Session stopped on 14 Dec 2026, 19:10 (Ivan: all work moves to Claude Code). Nothing half-done is in main.

## Done — on main
- Sync fixes: 392a2ba, 91e1ce3, 092324d, 335b7c0, 5ab47c5, ae6b2bd.
- One 1RM for the Claude connector (the app's rules): b4dc531. One week streak: 201853e.
- Science sources register and the `@source` guard: be4ade7.
- Ecosystem guard `test/ecosystem.test.js` (every consumer's number against one worked out from the real files): c6c02c26.
- A hard cut's hold on added sets shows in the logger, the Training tab and the deload sheet: 46626387.
- A true single is its own 1RM (125 × 1 → 125.0), S15: d0283995.
- Short night → lighter-day OFFER in the logger, S17 (`domain/night.js`, spec `claude/tasks/poor-night-readiness-spec.md`): 661a28bf (PR #7).
- Real best and estimated max, two numbers kept apart, S16 (`liftBests` / `liftNewBests` in `domain/records.js`; exercise page, Analytics progress list, session summary): 7925d88c (PR #8). The estimate counts reps in reserve in the 10-rep cap (64 × 10 at RIR 2 is a 12-rep max and stays out); the "single within reach" line is for compound lifts only.

## Decisions
- "Weekly sets vs MEV/MRV": A1's d1f295a / 2615056 is the one rule; my copy was withdrawn as a duplicate.
- "Is a lift rising": A4's `liftTrend` is the one rule.
- Rep records are "heaviest weight for at least N reps" (doing 9 reps is also doing 8), dated the first day it was done; equalling a record is not a new one.
- Short night: it is an offer, never automatic; shown only after the lifter's own history proves it (8+ sessions after a flagged night, drop > 2 SE of their usual spread). On Ivan's real data: 54 of 876 nights flagged (~1 in 16), only 5 of the 8 sessions needed — he sees nothing yet, by design.

## Open
- 🧠 Sessions after a flagged night carry `night` (the choice, sleep, HRV, resting HR, the proven drop). The MEV/MRV learner and the e1RM trend should weight them as low-readiness days, not as regression — not done.
- ⌚ The night's UTC offset is not stored by the Garmin import (`sleep.o`: push `startTimeOffsetInSeconds`; export `sleepStartTimestampLocal − GMT`). `nightOf` already refuses after a time-zone move when `o` is present; without it the check cannot run.
- `dayReady` (`domain/day-ready.js`, the old 7-day rule) is read by no screen now and is superseded by `nightOf`. Removing it needs Ivan's OK (ask via the coordinator); its tests live in `learn.test.js` / `ecosystem.test.js`.
- Validation threshold: the offer waits for 8 flagged sessions with a usual to compare (`NIGHT_PROOF_MIN`, S17, a D-level product decision). Revisit when real users have that history.
- Unshipped, local only: 4a811e6 "Sync: body fat and calorie check-ins are in order after a merge" (adds `profile.bf`, `food.checkins` to `SYNC_SORTED`, two cases in `test/sync-integrity.test.js`, red before). Worth a PR by the sync owner.
- Still from the audit: R10 readiness, R7 which week, R8 body fat (proposals in the project doc, wait for Ivan); calorie floor waits for A2's N1; sport map is ⌚'s (R4); Garmin training calories need `GARMIN_CAPTURE=1` and Ivan's recorded pushes; R1 stamp an edited workout `at`; R5 undo of an import should travel.
- Flaky under load (seen 14 Dec, each green alone): desktop "13 dark logger" shot, perf-budget "train 3.2 > 3", ship-queue "batch of four". The Tech Lead was asked to mark them `@serial`.
