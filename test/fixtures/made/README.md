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
