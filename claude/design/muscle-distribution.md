# Muscle distribution — two looks for Ivan (Design Lead, 13–14 Dec) — MOCKUPS, no code in main

Ivan, 13 Dec 22:20: «we have one lousy option — not stylish, not pretty, not convenient». Asked for (A) the Hevy-style
radar of six groups and (C) the Design Lead's best idea ((B) the rose dropped at 22:24). Wave 2 (14 Dec): mockups only,
no code shipped; screens were sent to the coordinator on 13 Dec (Ivan's real Hevy history, 145 workouts, SE/13/Pro Max ×
en/uk × light/dark, week and year, a group opened).

Both draw the SAME numbers: `distSets()` for the period and `distShape(…,'group')` (domain/distribution.js) — each
muscle's position on its own scale (1 = MEV, 2 = MAV, 3 = MRV), a group by the mean of its muscles, reported by its
worst. Six groups: Chest, Shoulders, Arms, Core, Legs, Back (neck has no MEV, `distAxes` leaves it out).

Common: a one-line headline in words («Chest led this week», «Back and arms led this block» — the group furthest along
its own scale, and the next when within 15 %); period switch Week / Block / Year (`uiSeg`, `viewOf('dist.period')`;
block and year averaged from their first workout); a tap on a group opens its muscles, each on its own track with sets
and state; «What MEV, MAV and MRV mean». Drawing scale: the same position read piecewise — under MEV 42 % of the
radius/track, MEV→MAV and MAV→MRV 24 % each, past MRV 10 % (on a straight scale a real week collapsed into the middle).

- **A · radar of six**: rings at MEV, MAV, MRV (MRV dashed), the shape filled with a soft glow, dots on the spokes; the six
  names with their sets around it are the 44 px taps.
- **C · zone bars (recommended)**: one row per group — name, state in words, sets a week, and a track split into its zones
  (under MEV · growth zone with the MAV tick · over MRV hatched) with the bar to where the group sits. Exact against the
  science, fits SE, the whole row is the tap.

Prototype code (not in main): Design Lead's local branch `placement`, commit efe117a (ui/distviz.js,
data/strings/distviz.js, CSS). After Ivan picks: ship the chosen look in the kit with its test (figures = distShape of
distSets per period, computed in the test; lints clean; tap opens the group; state-persists row for dist.period), delete
the other; screen owners (weekly report 🤖, Analytics 🎨A) replace `radarCard`; the muscle detail page is theirs; share
as image comes with the profile share.

**Decision (Ivan, 14 Dec, on the C screenshot in Ukrainian dark): «це оффігенно» — C is built** as `dzCard` in `ui/charts.js` and drawn on the weekly report. The block runs from the active mesocycle's start (the last 28 days without one), and the rows keep the fixed order. A and D were stopped. Hand-off: `docs/team/handoffs/design-lead.md`.
