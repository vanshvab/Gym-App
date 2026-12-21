# Brains — self-learning, MEV/MRV, recovery

Zone files (docs/team/owners.md): `domain/learn*.js`, `domain/muscle-rest.js` (added 21 Dec 2026),
`domain/recovery.js`, `domain/soreness.js`, `domain/load.js`, `domain/day-ready.js`, `domain/explain.js`,
`ui/screen-learn.js`, `ui/sore-checkin.js`, `ui/ready-hint.js`.

## State (21 Dec 2026)

Audit of the zone on main 0b780fe08 (Ivan: «Нічого не поламалося? … чи оцей мозок, алгоритми нашої
апки… адекватно працюють відповідно до науки і досліджень?»). Zone tests all green; one red file
outside the zone, `test/recovery-rows.test.js` (Health list slider "N px off the stress card", a
different iPhone each run — scroll timing, not Brains). Mutation checks on learn.js / learn-obs.js /
soreness.js: 8 of 9 killed; the survivor (`RCV_MIN.heavy` 1.2 → 1.0) is now killed by
`test/recovery-usual-load.test.js`.

Learning cannot run away: bounds are held where the numbers are READ (`lmLearned`, `learnedStart`,
`learnedWeeks`), one step per accepted proposal, a new answer needs new evidence, no RIR → no evidence.
A new user and the owner's real Hevy history give 0 proposals and 48 h rest for every muscle.

## Landed in this ticket

- a1 Patterns: "usual" Load only with all 28 days of history behind the week and a usual above zero
  (`RCV_USUAL_DAYS`, S161). Before: a lifter who began 12 days earlier read "Load 303 a week against
  your usual 60"; one back after four weeks off read "the load is your usual" against 0.
- a2 Learn: the block length "in force" is the planned length of the latest block of the goal group
  (`lrnWeeksNow`; an ended block keeps its plan in `m.ended.planned`), not a fixed 5.
- c6 `muscleRestInfo` kept per state (`stMemo`). Owner's 145 sessions, Node: a second home draw's
  22 muscles 110 ms → 0.2 ms; `muscleTiredness` ×5 37–91 ms → 1 ms.
- c7 sources.md S140, S161–S166: `LRN`, `RCV_PAIRS`/`RCV_LOOK`/`RCV_USUAL_DAYS`, `REC_HOURS`/`REC_LOOK_H`
  (tag only in week-flow.js, another zone, at the coordinator's request), `SORE_MIN_H`/`SORE_LOOK_H`,
  `SORE_LEVELS`, `ASST_FLOOR` (new `test/assist-floor.test.js`), `EXPLAIN_FREE`. Baseline 207 → 197.
- a4 day-ready.js comment: learning has no off switch.

## Open — each needs Ivan's OK (logic changes), proposals from the audit

- b1 One "all good" soreness tap cuts a muscle's wait to 24 h (soreness.js `soreTired`), even when the
  lifter's own performance set 72 h; contradicts muscle-rest.js ("never shorter than 48 h") and DOMS is
  a weak signal (Nosaka 2002). Proposal: "fresh" never below the learned window / 48 h.
- b3 Patterns compares groups of 5+ days with fixed gaps, no sample-size test: 43 of 158 short-night
  findings on the owner's history have Welch |t| < 2. Proposal: a t ≥ 2 (or n-scaled) gate.
- b4 `lrnBadNight` (learn-obs.js) is a second bad-night rule (raw HRV, 10 readings, no 180-min floor)
  next to `hrvState`/`sleepState`; differs on 17 of 938 real nights.
- c4 `dayReady`/`readyAdjust`/`readyLines` have no caller (dead). As written they would fire on 97 of
  358 real days (27 %). The live hint is `nightOf` (domain/night.js, personal proof gate). Remove or
  point at `nightOf`.
- c8 Default rest by effort: to failure 72 h, short of failure 48 h (Morán-Navarro 2017).
- c10 (languages zone) explain.js `EXPLAIN_RULES` still Ukrainian literals through DICT.
- `domain/night.js` has no owner in owners.md (left unowned on the coordinator's word).

## Hashes

- this ticket: see the PR "Brains: …" merged after 3727e48dc.
