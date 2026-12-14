# 🌸 Cycle + female physiology — handoff (14 Dec 2026, 19:20)

Zone: `public/js/ui/screen-cycle.js`, `public/js/domain/cycle.js`, `public/js/data/cycle-import.js`,
`public/js/data/strings/cycle.js`, `test/cycle*.test.js`.
Specs (project docs): `claude/tasks/cycle-tracking-spec.md`, `claude/tasks/female-physiology-spec.md`,
`claude/tasks/doctor-report-spec.md`.

## Done
- `346007b4` — forecast (`domain/cycle.js`): `cycModel`, `cycPredict`, `cycCalendar`, `cycFlags`,
  `cycBbtShift`. Test: `test/cycle.test.js` (3000 generated histories vs an independent calendar method; mutation-checked).
- `64c89b6d` — Period Calendar `.pc` import (`data/cycle-import.js`, sql.js 1.17.0 vendored, lazy):
  sniff by bytes, named columns only (sexual-activity columns never queried — tested with markers),
  merge plan where her own entry wins. Test: `test/cycle-import.test.js` on the de-identified fixture.
- PR #12 (this PR) — the cycle in the rest of the app (rule E): `cycPhaseOn`, `cycWaterSpans`/`cycWaterOn`,
  `cycPattern` (her own luteal-vs-follicular difference, paired by cycle, ≥3 cycles), `cycWeekContext`;
  `cycleMarks` (grey water-day marks on the weight chart — Ivan's yes 14 Dec 18:56, references recaptured),
  `cycleTile()` for Today's tile grid, `cycleTapeNote`, `cycleWeekNote`, `cycleIsWaterDay`.
  Sources row S18. Tests: `test/cycle-links.test.js`, `test/cycle-app-links.test.js` (fixture + real weigh-ins + real Garmin).

## Open items
1. **A2 (nutrition):** apply `cycleIsWaterDay(date)` in the diet check-in: a gain on a water day → info flag
   "cycle water", no target change on that check-in. Test: real weigh-ins with a high reading on a fixture water
   day → no change; same reading on another day → unchanged behaviour.
2. **🎨B (Today):** render `cycleTile()` (returns null without tracking). Until the full screen exists its `go`
   opens `cycleSheet()`; switch to `go('cycle')` when the screen lands.
3. **Build the full Cycle screen** from concept v4 after Design Lead 2's review (see open pick A).
   Range display: cap ±7 days with a "cycles vary a lot" line when the spread is wider (concept); not in
   `domain/cycle.js` yet.
4. **Import screen** (file pick → preview → Import) on `cyiRead` + `cyiPlan`; Apple Health `export.xml`,
   generic CSV/JSON, Flo/Clue when real de-identified samples exist. Photo/text AI reader waits for Ivan.
5. **Privacy/sync:** SECURITY.md keeps cycle data on the device. Ivan 13 Dec: "the person decides" — private by
   default, each sharing (sync, AI explain, partner/Crew, export) her own reversible switch. Needs 🛡 design.
   BBT/tests storage blocked by the same rule.
6. **Female physiology spec** order: 0a cravings, 0b hormonal symptoms, 0c pain (+ doctor report PDF),
   0d pregnancy/postpartum (with A2 + training), then REDs/iron/bone/BF floor, menopause, female muscle maps.
   Every number via `docs/science/sources.md`; S18 citations are "not checked yet".

## Open picks (Ivan)
- **A. Cycle screen concept v4** — phase bands, every day mark, one-tap day log. Pictures: concept sheets sent
  in chat 13 Dec (`cycle-v4-sheet.png`, `cycle-v4-full.png`); concept code is throwaway, not in the repo.
- **B. Teal** as the cycle-only accent for the fertile window (coordinator recommends yes).

Fixture data (the wife's Period Calendar backup) stays de-identified: `test/fixtures/real/period-calendar-deidentified.pc` only.
