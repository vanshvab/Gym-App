# Handoff — 🧠 Self-learning (2026-12-07)

## State
Shipped (main): per-muscle MRV learning, block length, starting volume, recovery
(df10d67…7516829); MRV = middle of RP's range (MEV/MAV unchanged) with library audit;
deload advice/start/undo; readiness hint from sleep/HRV (7516829); design audit D1,
V15/V16, wheel-sheet reset (90058b6 — its commit message was wrongly copied from
another chat's commit; the content is right); row 78 "learning always on, no switch"
(7e38bc2, v275). Spec: project doc `claude/self-learning-spec.md`.

## Open tasks
- Row 78 follow-up: none in code. Older cached app versions still read `learn.on`;
  it is written back `true` by `normalizeLearn()` (boot via save(), and syncApply).
- 7516829 readiness hint: verify on Ivan's real Garmin export (coordinator asks Ivan
  for the file). Built on synthetic numbers in the export format:
  `test/fixtures/garmin-format/week-bad-night.json`.
- Waiting on 🏋 (their UI, my domain): deload button calling `deloadStart` (not
  `endAccumulation`), readiness lines (`readyLines`/`readyAdjust`), soreness check-in
  UI writing `soreCheck({mesoId,week,day,ok,sore:{k:1|2},strength})`.

## Key files (mine)
- `public/js/domain/learn.js` — the model: grid posterior, `LRN` constants, Wilson.
- `public/js/domain/learn-obs.js` — evidence from blocks, proposals, `learnDecide`,
  `normalizeLearn`, legacy `ST.profile.lm` migration.
- `public/js/domain/muscle-rest.js` — `muscleRestH(k)` (48/72 h), soreness log format.
- `public/js/domain/deload.js`, `public/js/domain/day-ready.js`, `public/js/ui/ready-hint.js`.
- `public/js/ui/screen-learn.js`, `public/js/data/strings/learn.js`, `.../strings/ready.js`.
- `public/js/domain/muscles.js` — `lm`, `lmLearned`, `lmDefault`, `lmSave`/`lmReset`,
  `normalizeLandmarks` (shared with the engine; MRV table lives here).
- Tests: `test/learn.test.js` (~68 tests, expected values worked out in Python).

## Rules that bite
- Precedence: hand `lmSet` > accepted learned (clamped to [mav, mrv·1.25, 60]) > RP table.
- Estimates are recomputed, never stored. Only answers are stored:
  `ST.learn.dec[key]={choice,v,n,from,at}`; a new answer waits for NEW evidence (`n`).
- Sync: `SYNC_DECISIONS` has `['learn','dec','*']`, `['profile','lmSet','*']`;
  `SYNC_FIELDS` has `learn`. Deload undo is a stamped record (`undone:true`), never null.
  `soreLog` is one record per answer (arrays merge by id, local wins) — read newest.
- Readers never write: `learnRead()` for reads, `learnState()` only in writers.
- Imported Hevy history has no RIR → teaches MRV nothing (by design, shown on screen).
- A cut never raises an MRV; raising needs ≥2 blocks with ≥2 holds.
- `a11y-lint` / `layout-lint` baselines only shrink — remove lines you fix, or ship fails.
- Strings files must stay in alphabetical order (strings test).

## Agreements
- 🏋 owns logger/meso UI and `week-flow.js`; it calls `muscleRestH(k)` via `restH`.
- Files outside my area touched by one line each: `meso.js` (learnedWeeks/learnedStart,
  applyLearnedStarts in repeatMeso), `week-flow.js`, `app.js`/`sync.js` (normalize calls).
