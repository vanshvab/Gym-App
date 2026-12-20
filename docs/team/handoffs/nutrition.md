# Nutrition engine (A2) — handoff

Written 14 Dec, 19:30. A2 has stopped and the work moves to Claude Code. A fresh session for this zone starts here.

## Done (in main)

- **Audit fixes (ticket #69).**
  - N1 `9e71254`
  - N2 `619dd98`
  - N3 `4827af1`
  - N9 `3374d5b`
  - N4+N10 `89dfba7`
  - N12 `7ee67f4`
  - N14 `1fd93ba`
  - N5 `523e3ef`
  - tests re-derived on the per-day trend: `9b9c815`
- **P0: a calorie target typed by hand stays hers** — `27f1b20` (ticket #82).
  - `setManualTargets` stores `food.style='manual'`.
  - `normalizeFood` repairs older states that lost the style.
  - The floor no longer raises a target she chose (`dayGoalsFloored` skips manual).
  - Under the floor she gets one note with the floor and its reason (`manualUnderFloor`, `manualFloorCard`), plus "Back to automatic" (`autoTargets`).
  - The goals sheet is on keys.
  - Test: `test/manual-target-mine.test.js`.
- **Keep mine + the plan review** — `1fc5a30` (PR #9).
  - **Keep mine.** The under-floor note is said once per number: `floorNoteShown` / `dismissFloorNote`, stored as `food.floorSeen`.
  - **Plan review** (`planReview()` in `domain/nutrition.js`, `reviewCard()` in `ui/screen-food.js`).
    - Shown only for the manual and macros styles.
    - The code judges the weight pace (`dietPace`) against the phase aim, and the lifts going down against those going up.
    - When off track, it suggests kcal = expenditure + aim × 7 700 / 7, rounded to 10 and never below the day floor.
    - "Apply" keeps her macros split. "Keep mine" stores `food.reviewSeen=sugg`, so the same number is never asked again.
    - Her kcal never changes by itself.
  - Tests: `test/plan-review.test.js`, worked by hand on real weigh-ins; mutation-checked.
- **food.style syncs by the time it was answered** — `19a77f1` (PR #10).
  - In `data/sync.js`, the plain values of `food` are in `SYNC_FIELDS`, so the newer answer wins on both devices.
  - Tests: two in `test/sync.test.js` — "targets typed by hand stay hers…" and "the later answer on the style wins in both directions…".

## Open

1. **Adaptive expenditure (MacroFactor-like).**
   - This work is done but NOT in main. It is on branch `a2-adaptive` (remote head `8a0d1ce`, 5 commits on top of an older main):
     - engine (`ADAPT`, sources row S15);
     - DICT clean-up;
     - incomplete-day note;
     - weekly auto check-in with a why-card and Undo;
     - this handoff's older version.
   - Brief: project doc `claude/qa/bug-2026-12-13-adaptive-expenditure.md`.
   - To land it:
     - Rebase onto main. Expect conflicts in `docs/science/sources.md` (keep S15 or take the next free number) and `app.js` (keep both `phaseDue` and `autoCheckIn`).
     - Drop the old handoff commit (this file replaces it).
     - Re-run the nutrition tests and layout-lint, then `scripts/ship-pr.sh`.
   - Once it lands, `planReview` uses the adaptive figure automatically, because it calls `expenditure()`.
   - Still owed: swap the synthetic intake in `test/adaptive-expenditure.test.js` for a de-identified export of Ivan's live diary.
2. **Adapt the rest of the system around her plan.**
   - Ivan's rule (14 Dec): training, deload, protein and recovery adapt to her chosen kcal, with numbers and Undo. They are never changed silently.
   - Training already reads `trainingLimits` (`atFloor`). Nothing else is built yet.
3. **Next specs, in order:**
   - `claude/tasks/nutrition-intelligence-spec.md` B, B2, B3 and C.
   - `claude/tasks/day-status-spec.md` §3 (sick, alcohol), after 🏋2's contract.
   - Finding for B: `fuelAdvice` and `carbsVsScience` are not called by any screen.
4. **For A5 (sync).**
   - `food.ciAuto` and `food.plan` (adaptive branch) merge by the ordinary path and are not in `SYNC_DECISIONS`.
   - N8 (sync handed back older values) needs re-checking after #10.
5. **For others.** N11 (oats) goes to 🍽2. N13 and N15–N23 (P2) are listed in the project doc `claude/qa/algo-audit-nutrition.md`.
6. **Live check.** After deploy, on overhuman.app with her account, check:
   - typed 1500 → the target shows 1500 + the floor note;
   - "Keep mine" hides it;
   - the second device shows the same.

## Caffeine of the day (15 Dec, branch `claude/caffeine-day`, waiting for Ivan's yes on the pictures)

- Ivan, 15 Dec: coffee and energy drinks are logged as food; under the water card only the day's caffeine and the
  time of the last dose («Да-да-да, було б чудово»).
- Domain (`domain/nutrients.js`): `caffeineDay(d)` → `{mg, last, lastMin, items}`; the entry's own `nut.caffeine`
  first, else `CAF_TYPICAL` by base food or name (S117), else nothing; decaf, herbal tea and coffee-flavoured foods
  never get a figure (`CAF_NOT`). Time = the entry's `t`, else its meal's time. `CAF_EFSA` (S115), `CAF_SLEEP_GAP`
  and `cafLate` (S116) are the one 8-hour rule: `suppNotes` reads it too (and now treats a bedtime after midnight as
  that night's — before, a 00:30 bedtime made an 08:00 dose "late").
- Rule E: `suppNotes` warns on caffeine logged late today; `recoveryPatternsCalc` (brains zone, touched minimally)
  says a caffeine pattern only with 5 late and 5 other logged days and nights 20 min or more shorter.
- UI: `caffeineCard()` / `caffeineInfo()` in `ui/screen-supps.js`, one call in `screen-food.js` (foodui zone), two CSS
  lines in `index.html` (shared). Pictures: scratchpad `caffeine/`.
- Open: no real logged day with coffee exists in the repo (the test day is built with `addFood` on the base list's
  USDA coffee row); USDA/EFSA hosts were refused here, so S115–S117 are marked NOT VERIFIED.

## Waiting for Ivan's pick

- **N6, protein thresholds.** g/kg on a cut vs maintenance; options in `claude/qa/algo-audit-nutrition.md`. No picture.
- **Plan review card copy and look.** No pictures are kept, because the A2 workspace was not persistent. To regenerate them:
  - Boot `test/probe.js` with `TAB='food'` and the state from `test/plan-review.test.js` (real weigh-ins from 2026-04-05, 2 800 kcal for 14 days, style 'manual').
  - Screenshot `#planreview` on SE / 13 / Pro Max, dark/light, uk/en.

## Decisions (do not reopen)

- Her number is her plan. The app warns once and recommends with Apply / Keep mine. It never clamps, overrides or auto-changes her kcal; the same holds for the macros style.
- The code computes every number; AI only explains.
- The two Cyrillic baselines stay as on main in feature commits (one-line JSON conflicts in every queue); shrinking them is its own ticket.
