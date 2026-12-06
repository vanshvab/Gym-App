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
