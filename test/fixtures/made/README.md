# Made-up fixtures

Health, training, food and body histories of people who do not exist. Each file is written by a script in `scripts/`
from a fixed seed and the figures written in that script; no script reads another history. The FORMAT is the one the
named app exports: its columns, its gaps and its oddities. The expected numbers in the tests are worked out from these
files by hand or by a second, separate calculation, never read off the app's output.

To change a file, change its script and run it; do not edit the file.

| File | Script | Format |
|---|---|---|
| `period-calendar.pc` | `make-fixture-period-calendar.js` | Period Calendar (iPhone) backup: Java block data around a ZIP with `cloud.db` (`docs/team/specs/period-calendar-fixture.md`) |
| `food-week.json` | `make-fixture-body.js` | day totals and targets of a week of food, as the app counts them |
| `tape.json` | `make-fixture-body.js` | tape check-ins as the state keeps them (`ST.profile.ms`) |
| `bodyweight.json` | `make-fixture-body.js` | weigh-ins from the Hevy API, each as days before the last one |
| `hevy-full.csv` | `make-fixture-hevy.js` | Hevy's `workout_data.csv`: 202 workouts, 5742 rows, 14 Apr 2025 – 26 Apr 2026; RPE on 1226 sets, timed warm-ups, drop and failure sets, a carry in kilometres |
| `hevy-measures.csv` | `make-fixture-hevy.js` | Hevy's `measurement_data.csv`: 43 dates, 41 with a weight, 9 with tape (one with the abdomen only) |
| `hevy-nine.csv` | `make-fixture-hevy.js` | the same columns, nine workouts with no RPE on any set, as a history kept without it looks |
| `garmin.json` | `make-fixture-garmin.js` | a Garmin Connect archive as the state holds it after an import: 580 activities, 942 days of sleep, HRV, resting pulse, Body Battery, readiness and load; effort as raw RPE × 10, as Garmin writes it |

`hevy-full.csv`, `hevy-measures.csv`, `garmin.json` and `test/real-nutrition.js` are one lifter: the watch writes the
gym sessions of the Hevy file, so after a change in `make-fixture-hevy.js` run both scripts.
