# Brains — handoff

Zone `brains` (docs/team/owners.md): learn*, recovery, soreness, load, day-ready, explain, screen-learn,
sore-checkin, ready-hint.

## State (21 Dec)

Ivan, 21 Dec, on the three brain ideas (spec `docs/redesign/brain-ideas-2026-12-21.md`): «Окей, тоді так і
робимо» — A variant 2, Б variant 1, В variant 2 with the short-night offer.

- **Б, legs after cardio** — shipped in PR #293. `legsCardio` / `legsWhy` / `legsLighter` / `legsDecide` in
  `domain/day-ready.js`; the day card line `#legswhy` with its (i) and the Start question `legsAsk`
  (as planned / lighter legs / another day) in `ui/ready-hint.js`. Lighter = same weight, 1 rep fewer, +1 RIR
  on the leg compounds only, sets as planned; null on a deload week.
- **В, today's budget** — shipped in PR #293. `dayBudget` (S148): one point each for HRV low, sleep low, resting
  HR high (S02 reading) and Form tired (S07); fewer than 2 inputs with a base is silence. 1 point = the lighter
  reps, 2 = −1 set on each compound, 3+ = −1 set on every movement; never under 1 set a movement or the week's
  MEV of a muscle; silent on a deload week and while `deloadSignal` speaks. `#budrow` in the day card opens
  `budgetSheet`. A taken set is for today only (`d.plan[src].rec=true`, never written back). The short-night
  offer is folded in: at 2+ points with short sleep, `nightOffer` decides `d.night`.
  Decisions: `ST.learn.dec['legs:<date>']`, `['budget:<date>']`, each with `at` (synced through
  `SYNC_DECISIONS` `learn.dec.*`).
- **A, strength on a cut** — domain only, this PR: `cutStrength()` in `domain/learn-cut.js` (S146). Not shown
  anywhere yet.

## Decisions

- The Form input is read only when the night's three can reach 2 inputs with it: it walks the whole Load history
  (about 60 ms on a laptop, ×4 on a phone, after every save) and put the Sport tab at 4.1 copies of the state
  against perf-budget's 3. A morning with readings still pays it; a real fix is a Load memo that survives saves
  which do not touch sessions or activities (train-load.js, endurance zone).
- The legs sheet shows "6 × 11 · 115 kg → 6 × 10 · 115 kg" as drawn in the approved mockup; a long name lets the
  second half go under the first.
- The cycle input of В is not built (spec: only with a personal pattern and consent; `cycPattern` is not read by
  training today).
- `LEGS_STEP` (1 rep, 1 RIR) is night.js's S17 step; ones get no register row.

## Open

- **A's screens** wait for nutrition's Suggested changes card (not on main on 21 Dec): the 'strength' kind in
  `suggList` and the one pointer line on Sport. `cutStrength()` returns `{lifts, down, up, main, pace, preset,
  next, quiet, start, days}`; `next` is the slower preset (fast → rec → slow) or null when quiet (deload, or
  2 of the last 3 session nights flagged by `nightOf`).
- The night fold of В is tested with `nightOffer` stubbed, not with a real 8-session proof.
- Б's variants 3–4 (the 8-week conclusion card) are not built.

## Commits

- PR #293 — Б and В (Sport day card, Start question, budget sheet).
- This PR — A's domain (`learn-cut.js`, S146) and this file.
