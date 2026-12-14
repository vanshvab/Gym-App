# Handoff — 🏋🧠 Brains P2 / P3 (cardio → muscles, deload signal)

State 2026-12-11 evening. Plan: `claude/tasks/brain-plan-2026-12-11.md` (P2, P3). Spec: `docs/redesign/load-model.md` 2.5, `docs/brain-spec.md` §3.

## P2 — shipped c612f6d (v445)
- New `domain/cardio-rest.js` (own file, so train-load.js stays 🚴's): `cardioTired(now)` → `{muscle:{until,act,load}}`, `cardioRestH(type,load)`, `cardioTiredInto(out,now)`. Load from `loadOfAct`. Legs (bike, spin, run, treadmill, hike, walk, ski, snowboard): ≥20 → 8 h, ≥50 → 24 h, >100 → 48 h for run/hike only (else 24). Swim → back, sdelt, fdelt, triceps, chest: ≥30 → 8 h, >60 → 24 h. Boundary 50 / 30 goes to the longer window. Window starts at the activity's END (date + `t` + dur; noon when no time).
- `week-flow.js muscleTiredness()`: one call; existing reasons win, cardio only fills empty → `'cardio'`. UI already treats any value as "tired"; no dedicated text yet (P6/🎨).
- `learn-obs.js`: a local-MRV break that started inside a cardio window for that muscle weighs 0.5 (`cardio:true` on the obs), like a bad night.
- `test/cardio-rest.test.js` 17; mutations red: long-sport filter, sport→muscle map, bounds, unfinished counted, cardio overwrites, window from start, learn weight, week-flow call.
- Open: treadmill is NOT in the 48 h set (spec says "біг і хайк"). Real-data check impossible (private doc 2.5).

## P3 — shipped be3854a (v448)
- New `domain/deload-signal.js`: `strengthHeld(now)`, `recoveryWeek(date)`, `dlsRecovery`, `deloadSignal(m,now)`, `deloadDecline(m,now)` (writes `ST.learn.dec['deload:<id>:<week>']={choice:'reject',down,at}`; SYNC_DECISIONS already covers learn.dec.*).
- `deload.js`: `deloadAdvice(m,now)` → `why:'mrv'|'systemic'`, `evidence` only for systemic; MRV object unchanged + `why`. `deloadStart(m,now)`, Undo keep `why`.
- Decisions taken while implementing (flag to 🧠 if wrong):
  1. K and "held lower" count MOVEMENTS (a movement held on any plan day counts once), not movement × day.
  2. Imported Hevy sessions: plan day = the `D<n>` in the title; a renamed day keeps its number ("Lower #1" → "Lower Heavy" are both D2); a name seen once with a number stands for it. Week/RIR/% weight/MESO stripped.
  3. Warm-up / non-volume movements (`exCountsVolume`) never count.
  4. Without a watch (<2 metrics): ≥3 check-ins that week, ≥ half sore or weaker; else Fatigue warning `tired`; else strict S-only.
- `test/deload-signal.test.js` 30, incl. real Garmin (2025-10-14 moved date: HRV 52.2 vs 70.4 z −1.82, RHR 53.4 vs 50.7 z +2.13; R on 77 of 914 days — independent Python) and real full Hevy (title → day mapping; Smith squat 120×6@0 → 100×8@3 margin −2.2 down).
- Mutations red: twice-in-a-row, day key, AND→OR, strict, 7 h, 2 beats, down-as-reference, quiet, decline forever, K, deload week compared, half, warm-up counted.

## ⚠ Divergence from the private doc (needs 🧠)
The plan's acceptance "exactly one S∧R signal in the year, 12–13 May" is NOT met by the spec text as implemented: on the real data S holds on 7 days (mid-July 2025 moved dates = Feb 2026 real), S∧R on 0 days. Around 2025-10-05…16 (real 3–14 May) R is true and 4–7 movements are held lower, but K is 17–26 here vs 12–18 in the private check, so "≥ a third of K" fails. The private method (K definition, RIR fill, day grouping) is not written down precisely enough to reproduce. Not tuned to match — 🧠 should state K exactly, then the test gets the regression row.

## Not done / next
- P6 screens (🎨): card text for `why:'systemic'` (sheet now still prints the MRV sentence if opened for a systemic case; the card itself only shows on `sg.endNow`, so users don't see it yet). "Not now" button → `deloadDecline`. Cardio reason text in the logger/home.
- state-persists row for "Not now" once the control exists (P6).
- Live overhuman.app not checked (domain only, no UI change; fetch needed approval).
