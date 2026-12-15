# Weekly self-audit: the playbook

Ivan, 15 Dec: «повний аудит треба пропускати раз на тиждень обов'язково. І виправляти всі помилки … вночі в п'ятницю …
щоб я бачив зміни … все повинно перевірятися, покращуватися, не ламатися і тільки рости».

**When:** every week, Friday night. **Same scope every time** (below), so runs can be compared.

## Inputs, read in this order
1. `docs/team/audit/findings.md`: what is already known. Nothing is reported twice.
2. `docs/team/decisions.md`: what is settled and why. Never "fixed" back.
3. `docs/architecture/logic-map.md`: the checklist of numbers.
4. `docs/science/sources.md`, `CLAUDE.md`, `docs/team/areas.md`, `git log origin/main` since the last run.

## Scope: every zone of `areas.md`
| Area | Covered by an audit so far |
|---|---|
| Statistics and comparisons | yes (ST, CMP) |
| Import (Hevy, Garmin, files) | yes (IMP) |
| Exercises and catalogue | yes (X) |
| Training logic and progression | yes (TL) |
| Links between modules (nutrition, recovery, the rest) | yes (LNK) |
| Tracking end to end | yes (TRK) |
| Cycle | yes (CY) |
| Body fat (tape, photo, combined) | **not yet** |
| Endurance and Garmin (load, zones) | **not yet** |
| AI coach and weekly report | **not yet** (only through ST) |
| Sync and state | **not yet** |
| a11y and layout | **not yet** (lints only) |
Each run covers every row of the logic map, then rotates one "not yet" area in depth until all are done.

## Method
- Real fixtures only (`test/fixtures/real`), domain booted as the tests do, screens through `test/probe.js`.
- The expected value is recomputed independently: by hand or from the published formula. Never the code's own output.
- Each finding: id, area, severity, file:line, the real-data case (input → shown → should show), the source, the fix,
  confirmed or plausible.

## Severity
| P0 | wrong number or broken flow a user will hit; safety; English-first violation |
|---|---|
| P1 | inaccurate or misleading |
| P2 | unclear |
| P3 | polish |

## What the run may fix on its own
All four must hold:
1. a logic or number bug;
2. a failing regression test is written first, on real data, named after what the person saw, and goes red with the
   defect put back;
3. nothing visible changes (no designed block's look or content);
4. it contradicts no entry in `decisions.md`.
Ship through `scripts/ship-pr.sh`, one PR per finding group, English message quoting Ivan.

## What it only proposes to Ivan, with evidence
- any visual change;
- any removal;
- anything that contradicts a settled decision;
- money, infrastructure and legal matters.

## The decisions rule
- A finding that contradicts a `decisions.md` entry is never fixed directly. It is raised as a question to Ivan with the
  new evidence and the entry's id.
- A decision with no test gets one in the same run, or is listed as flagged in the run report.

## Output
1. `docs/team/audit/runs/YYYY-MM-DD.md`: checked (logic-map rows, areas), found (new ids), fixed (PR links),
   proposed (questions for Ivan), re-checked and still holds.
2. `findings.md` updated: new rows, status changes, counts.
3. A short summary for Ivan in Ukrainian, plain language, problems first, at most 10 lines.

## Re-checking
The next run re-verifies every finding marked fixed in the last run, on current main, with its test and by hand. A
regression reopens the row.

## Never
- Weaken a test or grow a baseline. Red stays red; never re-run until green.
- Take a number from the code as the expected value.
- Fix outside the four conditions above.
