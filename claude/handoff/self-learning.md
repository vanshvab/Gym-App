# Handoff — 🧠 Brains / self-learning (2026-12-11)

## State
- Shipped earlier (main): per-muscle MRV learning, block length, starting volume, recovery,
  deload advice/start/undo, readiness hint (see git log up to 7e38bc2). Spec: project doc
  `claude/self-learning-spec.md`.
- **B1–B4 spec approved 11 Dec 2026** (coordinator for Ivan, all 10 points). No code yet.
  - Public: `docs/redesign/load-model.md` (B1 = T22 step 1), `docs/brain-spec.md` (B4, B2, B3,
    code map, minimum data, sources).
  - Private (Ivan's real numbers, never into the repo — it is public): project doc
    `claude/brain-spec-2026-12-11.md`.
  - Implementation plan by area and model: project doc `claude/tasks/brain-plan-2026-12-11.md`.

## Open tasks (all in the plan; 🧠 writes no more code here)
- P1 train-load + thresholds (Opus) · P2 cardio → muscle rest (Opus, 🏋 one call) ·
  P3 deload signal (Opus) · P4 carbs by day kind (Opus) · P5 energy availability (Opus) ·
  P6 screens (🎨 Opus) · P7 keys uk/en (🌐 Sonnet) · P8 step-2 personal calibration (🧠 spec
  is in load-model.md 2.3; build only after P1 has run on real accounts).
- Real-data fixtures: de-identified export of the owner's history (dates shifted, no names)
  into `test/fixtures/real/`; expected values are in the private doc.
- Still open from before: readiness hint check on a real Garmin export; 🏋 UI for the deload
  button (`deloadStart`), readiness lines, soreness check-in.

## Decisions that are easy to get wrong
- Gym ↔ cardio rate is ONE constant, `LOAD.GYM_SET = 3.0`, marked "convention": no study
  gives it. Bounds seen on real data: 2.4 (heart rate) to 9 (effort × time).
- Strength drop for the deload signal is the engine's own `perfOfSet() === 3`, same exercise
  ON THE SAME PLAN DAY, twice in a row. A plain "top e1RM −3 %" fired on 30 % of real pairs.
- Deload needs strength AND recovery (2 of HRV / sleep / resting HR beyond 0.5 SD of the own
  28 days). Recovery alone was true on 9 % of real days.
- Carbs: the old two-kind split is the special case of the new 3:5:7 parts (within 5 %).
- Energy availability thresholds are the existing `DIET.SEX` ones (25 / 30); resting cost is
  the app's own Mifflin formula; MET values must carry their Compendium code in the code.
- Names: Load · Fitness · Fatigue · Form only (`test/no-terms.test.js`).
- Sources were checked on 11 Dec; the unverified ones were removed (list in brain-spec.md 9).
  Effort / exercise-type multipliers, zone tables and Form word bounds are marked conventions.

## Data bugs found on the owner's account (handed to the coordinator)
- Every Hevy session is in the state twice (292 for 147) → ⌚ P0.
- Garmin RPE 1 is read as 10 (`garminActivity`: raw 10…100, only > 10 is divided) → ⌚ P0.
- Probably: `dayTargets()` takes a rest day under the energy floor when `food.plan.floor` is
  empty → 💊.

## Key files (mine)
- `public/js/domain/learn.js`, `learn-obs.js` — the model and its evidence; `muscle-rest.js`
  (48/72 h); `deload.js`, `day-ready.js`; `muscles.js` (`lm`, MRV table, shared with the engine).
- `public/js/ui/screen-learn.js`, `ui/ready-hint.js`, `data/strings/learn.js`, `ready.js`.
- Tests: `test/learn.test.js` (expected values worked out in Python).

## Rules that bite
- Precedence: hand `lmSet` > accepted learned (clamped) > RP table.
- Estimates are recomputed, never stored; only answers are (`ST.learn.dec[key]`, with `at`,
  in `SYNC_DECISIONS`). A new answer waits for NEW evidence (`n`). Readers never write.
- Imported Hevy history has no RIR → teaches MRV nothing (by design).
- A cut never raises an MRV. Deload undo is a stamped record, never null.
- 🏋 owns the logger, meso UI and `week-flow.js`; it calls `muscleRestH(k)` via `restH`.
