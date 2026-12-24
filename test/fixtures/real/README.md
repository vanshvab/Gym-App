# Real, de-identified fixtures

`hevy-ivan-anon.csv` — nine real workouts of the owner (Hevy API, read 4 Dec 2026
through hevy-mcp), written in Hevy's own CSV export columns so they go through the
verified `hevy-workouts` adapter like any exported file.

De-identified how:
- every date moved back by the same 210 days (order and gaps between sessions kept);
- workout ids, routine ids and notes dropped; descriptions were empty;
- titles, exercise names, set types, weights and reps are exactly as logged.

What it is evidence of: a real history as Hevy stores it carries **no RIR or RPE on a
single set** and no per-muscle soreness or pump. `test/learn.test.js` holds the learning
engine to that fact: such a history must teach the MRV nothing.

`hevy-bodyweight-anon.json` — the owner's real weigh-ins from Hevy (read 6 Dec 2026
through hevy-mcp). Weights exact; each date replaced by its distance in days from the
last weigh-in, which both removes the calendar dates and lets a test put the history
right before its own today. `test/weight-pace.test.js` uses it: every screen that
shows a weight pace has to show the same one.

`garmin-ivan-anon.json` — the owner's real Garmin Connect history (export of
3 Dec 2026) as the state holds it after an import: 770 activities and 938 days of
sleep, HRV, resting pulse, Body Battery, readiness and training load. Built by
`scripts/garmin-anon.js` with the app's own reader (`garminReadZip`), so it is exactly
what an import writes.

De-identified how:
- every date (and the sleep start/end times) moved back by the same 210 days — 30
  whole weeks, so weekdays, order and gaps stay true;
- activity names dropped (they name places); the Garmin type stays;
- Garmin activity ids replaced by a running number (`garmin:a1` …);
- every measured number exact.

What it is evidence of: Garmin's effort scale is RPE × 10 — 159 activities at raw 10
("very light", average pulse 116) and 24 at raw 100. `test/garmin-real.test.js`
holds the fixture to that and to having nobody in it. The load and deload brains
(P1, P3) are tested on it.

`hevy-ivan-full-anon.csv` and `hevy-measures-anon.csv` — the owner's full Hevy export of
11 Dec 2026 (`workout_data.csv`: 145 workouts, 4164 rows; `measurement_data.csv`: 47 dates of
weight and tape), made by `scripts/hevy-anon.js`. The raw files are not in the repo.

De-identified how: every date moved back by the same 210 days (as the Garmin fixture);
`description` and `exercise_notes` emptied; everything else exactly as logged.

What it is evidence of: unlike the nine-workout file, this history has an RPE on 731 sets
(6 to 10, halves included), 146 timed blocks, drop sets and failure sets, and 8 tape days
with all 14 body columns. `test/hevy-real-full.test.js` imports both through the real
importers. The nine-workout file stays: other tests hold exact numbers from it.

`food-week-ivan.json` — the owner's real food week (Mon 7 – Fri 11 Dec 2026) as day totals
and targets, read from the live app on 11 Dec. No food names, only the totals the week card
draws. Dates are kept: the test freezes its clock on that Friday. `test/food-week-card.test.js`
holds the week card to it — four days 396–578 kcal over the target that the old grid drew as
merely "full".

`tape-ivan.json` — the owner's real tape check-ins (9, 19 Jan – 7 Dec 2026) as `msRows()` held them on
11 Dec; Hevy import ids and source tags dropped, every value exact. The 25 Oct check-in has the abdomen
only. `test/body-tape.test.js` holds the Measurements card to it: the waist 84 → 84 read blank.

`usda-sr-legacy.txt` — the USDA FoodData Central SR Legacy rows (April 2018, public domain)
for every food of the app's base list (`data/foods.js`), recorded on 11 Dec 2026 from the
official download, whose file name, size and SHA-256 are in the file's header. Not
de-identified: it holds no person. Per 100 g: energy, protein, carbohydrate, fat, sugars, added
sugars, fibre, saturated fat, sodium; USDA's Atwater factors for the row; its first household
portions. `test/food-base.test.js` holds every base row to it, and `test/food-add.test.js`
reads the factors from it.

`food-tables.txt` — the published rows behind `data/foods-more.js`, one per food, copied on 23 Dec 2026
from the publishers' own files: Matvaretabellen 2026, USDA FNDDS 2021-2023, BLS 4.0, Ciqual 2025 and the
Swiss Food Composition Database 7.1. Each table's file name and SHA-256, its own column headings and its own
way of writing figures are in the file; licences in `LICENSES.md`. No person in it. `test/foods-more.test.js`
compares every figure of the list with it. `test/fixtures/food-queries.txt` — 221 food searches in three
languages, written before the list was looked at.

`period-calendar-deidentified.pc` — a real Period Calendar (iPhone) backup, shared with
the owner's consent on 13 Dec 2026, for the cycle-tracking import reader
(`docs/team/specs/cycle-tracking.md`, 4.2; doc with checks: `docs/team/specs/period-calendar-fixture.md`).
SHA-256 d208116175e264d106a6160fc365938a8eb6ee69e8adbf81c4ff506226e9b05d, 3 967 bytes.
The real structure is kept: a Java block-data stream wrapping a ZIP whose `cloud.db`
(SQLite) holds 58 period rows (20151219..20260425) and 24 note rows.

De-identified how:
- every date and timestamp moved by one secret number of days (not recorded);
- free-text notes, the profile name, height, neck and any e-mail blanked; uid = 1;
- the sexual-activity columns zeroed (a reader must never select them);
- the obfuscated `1.user` / `1.period` / `1.note` emptied; SQLite vacuumed, no free pages.
`test/cycle-import.test.js` reads it through the real reader and checks every number against Python sqlite3.
