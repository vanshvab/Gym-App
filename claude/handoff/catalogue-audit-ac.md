# Handoff — 🔎1 catalogue audit, range digit + A, B, C (stop at 98 % weekly limit, 12 Dec ~03:10)

Full report with the table of all 168 movements: `claude/qa/catalogue-audit-AC.md`.

## State

| Step (coordinator's order) | State |
|---|---|
| (1) Data fixes: muscles, track, stations, Garmin; 10 photo replacements + 4 additions; range test + manifest | commit **8d2134e** "Catalogue audit A-C, part 1", 288/288 green, **ticket #5 in the merge queue** (03:05: holder vm:17059 alive, 2 tickets ahead; D–K's shared mechanism is #12). The ticket lives on origin's `ship-queue` branch: the holder lands it without my session (my session was restarted, its ship.sh process ended). If it is not in main when you read this: `scripts/ship.sh status` → its result. If dropped or red: rebase and run `scripts/ship.sh` again. |
| (2) 45 wrong photos out + manifest in D–K's format | ready: `claude-audit-ac/photo-check-ac.json` on branch **`wip/catalogue-audit-ac`** (4837788). Waits for D–K's shared photo-manifest commit (queue ticket #12). |
| (3) Technique (168 cards) + names | ready: `claude-audit-ac/exd-ac.js` on the same branch (`strings('exd',…)` desc/s1../m1../safe.<id>; `strings('exn',…)` name.<id>, find.<id> — D–K's format from catalogue-audit-DK.md). Gender + lang tests green on it (scratch copy). Waits for D–K's adapter `domain/exercise-text.js` (same ticket #12). |

Branch `wip/catalogue-audit-ac` is NOT for main: it only carries the files (also the sources `final1-4.js`, `batch0.log.json`, `garmin-changes.json`, `report.md`). Delete it after step 3 lands.

## Exact next steps (after the reset)

1. `git pull`. Is "Catalogue audit A-C, part 1" in main? If not, see step (1) above.
2. When D–K's mechanism commit is in main:
   - copy `photo-check-ac.json` to `test/fixtures/photo-check-ac.json` (check the field names against D–K's own `photo-check-dk.json`; range.re is `^[0-9A-Ca-c]`);
   - apply its photos to `public/js/data/ex-images.js`: remove the 45 `removed` rows, add `s_alternating_dumbbell_shoulder_press: "Standing_Alternating_Dumbbell_Press"` (the 5th addition; the card rewritten in step 3 is standing);
   - delete my interim `test/catalogue-audit-ac.photos.json` and point `test/catalogue-audit-ac.test.js` at the fixture (verdict `wrong` → `removed`, photo null).
3. When the adapter is in main: copy `exd-ac.js` to `public/js/data/strings/exd-ac.js`, add its `<script>` line in index.html (alphabetical strings block), add to the range test: every card of the range read through the adapter, no line shared with any other card, no template wording, every row present (the "every card rewritten" test). Mutation-check it (put one family line back → red).
4. Ship each step through `scripts/ship.sh` in the background; keep it running until it lands.

## Decisions for the coordinator (not changed by me)
- Conditioning rows counting as hypertrophy sets (Burpee, Box Jump, Ball Slam, Battle Ropes; same as D–K's item 2).
- Back Squat / Anderson Squat hams secondary (a swap test is built on it); Barbell Shrug compound by default (S–Z made Trap Bar / Wide Grip Shrug isolation — align Barbell / Behind the Back / Dumbbell Shrug the same way).
- Back Extension erectors vs hams; Cable Twist Up to Down = Cable Woodchop (duplicate); lunge muscles across ranges.
- Garmin core/russianTwist not given to Bodyweight Russian Twist (a watch's rows under it may be weighted).
- The `cyr-ok` question is moot: text goes in as keys under `data/strings/` (outside the literal lint).
