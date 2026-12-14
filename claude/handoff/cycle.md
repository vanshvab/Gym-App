# 🌸 Cycle + female physiology — handoff (13 Dec 2026, ~22:55)

Owner files: ui/screen-cycle.js, domain/cycle.js, data/cycle-import.js, data/strings/cycle.js, test/cycle*.test.js. Specs: claude/tasks/cycle-tracking-spec.md, female-physiology-spec.md, doctor-report-spec.md.

## Landed / queued
- **346007b on main** — domain/cycle.js forecast (cycModel/cycPredict/cycCalendar/cycFlags/cycBbtShift), test/cycle.test.js.
- **#55 queued (2fa5434)** — .pc import reader + sql.js 1.17.0 + test/cycle-import.test.js. Full suite 325/325 green before queueing. Ticket survives the session ending (#45 did).
- **Branch cycle/links (6bcf89c, on top of the import commit)** — ecosystem links. Ship with scripts/ship.sh from a clone of main once #55 is on main (cherry-pick 6bcf89c only). Targeted tests green (cycle*, strings, gender, globals, cyrillic, docs-match-code); full suite not yet run.
  - cycPhaseOn, cycWaterSpans/cycWaterOn (−5…+1 around a first day; White et al. 2011), cycPattern (paired-by-cycle, 95 % t, ≥3 cycles), cycWeekContext.
  - screen-cycle.js: cycleMarks (red first day + grey water-day weigh-ins), cycleTodayCell, cycleTapeNote, cycleWeekNote, cycleIsWaterDay.
  - One guarded line each in screen-health.js (Today strip card), screen-weekly.js (weight section sentence), screen-body.js (tape note).
  - Tests: test/cycle-links.test.js, test/cycle-app-links.test.js on the .pc fixture + real weigh-ins + real Garmin RHR/HRV.

## Waiting on others
- **A2 (nutrition 9c313f75):** check-in/pace hook. API: `cycleIsWaterDay(date)` → boolean (opt-in guarded, never a date). Proposed rule: in checkIn(), when the last weigh-in of the pace window is a water day, the pace verdict 'bad'/'warn' caused by a gain is replaced by an info flag ("cycle water") and the plan is not moved on that check-in (same as 'held'). Test: real weigh-ins with a +0.8 kg reading on a water day from the .pc fixture → no target change; the same reading on a non-water day → unchanged behaviour.
- **Concept v4** with Design Lead 2 for review, then Ivan. Not built yet.
- **Teal accent** — Ivan's yes pending; building with cycle-only teal tokens.
- **Sync / BBT-tests storage** — SECURITY.md says on-device only; Ivan 21:23: "the person decides" → private by default, each sharing her own reversible switch. Needs 🛡 to design consented sync; until then on-device.

## Next (order from coordinator 21:24)
1. Build the v4 screen after review (full screen go('cycle'), kit, strings, state through private.js, import preview screen with cyiRead+cyiPlan, honest ranges + confidence from day one, irregularity flag).
2. 0a cravings quick log + own pattern after 2 cycles + opt-in planned treat; 0b hormonal symptom chips 0–3; 0c pain 0–10 + "stopped usual activities", pain-day training lighter/swap/skip, gentle red-flag. Rules + sources register rows; owners apply.
3. Doctor report PDF (on device, same functions, toggles, en/uk, A4/Letter).
4. 0d pregnancy/postpartum with A2 + training; then section 2 (REDs, iron, bone, BF floor), menopause, female muscle maps.
