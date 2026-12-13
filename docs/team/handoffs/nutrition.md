# Nutrition engine (A2) — handoff

## State (14 Dec)

- **Audit fixes, in main (ticket #69):**
  - N1 `9e71254`
  - N2 `619dd98`
  - N3 `4827af1`
  - N9 `3374d5b`
  - N4+N10 `89dfba7`
  - N12 `7ee67f4`
  - N14 `1fd93ba`
  - N5 `523e3ef`
  - tests re-derived on the per-day trend: `9b9c815`
- **Adaptive expenditure.**
  - This work follows the project doc `claude/qa/bug-2026-12-13-adaptive-expenditure.md` and ships in the ticket after #69.
  - The work is split into four commits:
    - the engine (`ADAPT`, register row S14);
    - the DICT clean-up;
    - the incomplete-day note;
    - the auto check-in and the Diary insight.
  - The two Cyrillic baselines are left as on main. They are one-line JSON files, so any two edits conflict in the merge queue; shrinking them is a separate ticket.
- **Next in the queue:**
  - `claude/tasks/nutrition-intelligence-spec.md` B, B2, B3 and C.
  - The day-status spec §3 (sick, alcohol), once 🏋2's contract arrives.
- **Finding for B.** `fuelAdvice` (brain-spec 4.3, before / during / after a long session) and `carbsVsScience` are not called by any screen.
- **Full audit.** The audit, its defect list and the regression risks are in the project doc `claude/qa/algo-audit-nutrition.md`.

## Decisions

- **Expenditure (`domain/nutrition.js`).**
  - **Blend.** Expenditure is the starting estimate (Mifflin × 1.55, sd 15 %) blended with the measurement by inverse variance.
  - **Measurement.** It is the mean counted intake minus the least-squares slope of the weigh-ins × 7 700 kcal/kg. Its variance is var(intake)/n plus 7 700²·σ²/Sxx. σ² is shrunk toward 0.5 % of bodyweight with two pseudo-points.
  - **Start.** The measurement starts from 3 counted days and 2 weigh-ins on different days. There is no hard gate.
  - **Daily step.** The blend walks no more than 2 % a day.
  - **Window.** The window is 4 weeks, or the cycle length when a cycle is kept. It never crosses a life event (`measureFrom`).
  - **Constants.** All of these are set in `ADAPT`.
- **Check-in (`checkIn`).**
  - It follows the figure whole (gain 1), bounded at 10 % a week (`ADAPT.WEEK`).
  - Holds are judged on the raw measurement (`dietCorrect` `o.raw`).
- **Auto check-in (`autoCheckIn()`).**
  - It runs at boot (`app.js`) and nowhere else, because a read does not write.
  - It is skipped for the manual style and when `settings.ciPropose` is on.
  - The previous goals and plan are kept in `food.ciAuto`, and Undo restores them exactly.
- **Readiness.** There is one readiness rule: `measureNeeds` / `modelReadiness` / `measureNeedsText`. Strategy's "Model ready %" is the data share.

## Open items

- **Real-data test.** Swap the synthetic intake in `test/adaptive-expenditure.test.js` for a de-identified export of Ivan's live diary day totals, weigh-ins and `food.days`. It has been requested from the coordinator.
- **For A5.**
  - `food.ciAuto` and `food.plan` merge by the ordinary path and are not in `SYNC_DECISIONS`.
  - Earlier: N6, protein thresholds (Ivan picks); N8, sync hands back older values.
- **For others.** N11 (oats) goes to 🍽2. N13 and the N15–N23 P2 items remain.
- **Live check.** After deploy, check the Diary cards and the switch on the live overhuman.app.
