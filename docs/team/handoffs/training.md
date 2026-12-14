# Handoff — 🏋 Training & programmes (executor, Sonnet), 14 Dec 2026

Older detail (T44, T43, T56, T-GX 2): the project doc `claude/handoff/training.md`.

## Done (in main)
- T44 stations `5833c3e`, T43 week builder `c02ccea`, first 69 Garmin movements `d2525bb` (and earlier V19/V12/V21/V20, T56, T38, O13 — see the project doc).
- **Squats: adductors, not hamstrings (Ivan, 14 Dec: "Тут роби професійно, згідно з наукою")** — this PR. `catalog.js`: no squat lists `hams` any more (6 rows lost it: back, low-bar, pause, box, wide-stance barbell, Anderson); 21 rows gained `adduct` as assisting (barbell squats to depth, Smith, every leg press, hack / pendulum / V / belt / machine / reverse hack). Half set hoisted to `IND_SET` in `training.js`, `@source S20`; evidence and what was NOT readable in `docs/science/sources.md` S20; `test/squat-muscles.test.js`; `test/swap.test.js` re-derived (the back squat is now a full match for a leg press).
- **My programs: New program / New folder no longer read as a switch (Ivan, 14 Dec: "Це не зрозуміло чи кнопки чи свічі. І що вони роблять. Не очевидно", picked mockup A "Варіант а")** — this PR. `screen-plans.js` `viewPlans()`: two `k-btn` of the same secondary weight, each with its icon (clipboard-plus, folder-plus — two Lucide paths added to `ui/icons.js`, design-lead zone, minimal), gap `--sp-3`, label left-aligned (`.placts` in index.html). Ids, onclicks and names kept. `test/plans-create-buttons.test.js` (SE/13/Max × en/uk; fails on the old markup). Mockups B and C were not chosen.

## Open
1. **Program notes keep line breaks — PR #31, NOT merged, waits for Ivan's yes.** Root cause: `planNoteClean` collapsed whitespace; fix keeps the text as typed (trim ends, CRLF to LF, cap 600), programme note is a textarea (`uiField {rows}`), `.k-note` (pre-wrap, overflow-wrap:anywhere) on the plan sheet note and the logger note. Test `test/note-linebreaks.test.js`: 17 of 19 red before, 19 green after; plan-folders, plans, state-persists, ui-inventory, cyrillic-literals, globals green. Not checked: layout-lint and a11y-lint on the new textarea, the look screen on SE/Pro Max, the slot-note and exercise-page notes (already textareas, stored raw — only the logger line needed pre-wrap). If Ivan says yes: run `scripts/ship-pr.sh` on that branch (full CI) and look at the look-screen shots first.
2. **T-GX 2 — 71 more Garmin movements, branch `t-gx2-garmin-71` (commits `cc582e3`, `950f26a`), never landed** (the old ship.sh queue starved it). It no longer rebases cleanly: `test/domain.test.js` now checks photos against audit manifests `test/fixtures/photo-check-<range>.json`, and the 71 movements have no verdict there. Also the catalogue audit (4 Fable auditors) now owns the rows. Decide with the audit owners whether to re-add the 71 (rows + BYNAME + garmin-popular test are ready) with manifest verdicts; the `cyr-ok` markers on the bilingual rows are needed.
3. **Sport tile (Ivan, 22:30 13 Dec):** remove the "81.7 kg Bodyweight" tile from Sport > Gym (weight lives on Today and Body); replace with one training number from an existing function ("Sets this week 26 of 52" or "Muscles in the growth zone 7 of 12", same number as its detail page); every tile must open its detail on tap or not look tappable. Not started.
4. **Per-side audit (voc backlog B1):** audit only, no code — how a dumbbell pair, single-leg/Bulgarian per side, per-hand flags are counted in volume, e1RM/PR and the Hevy and Garmin importers, on Ivan's real Hevy export; write `claude/qa/audit-2026-12-14-per-side.md` with one proposed rule. Not started.
5. **Day status** (`claude/tasks/day-status-spec.md`: sick/alcohol layer, skip-sessions option, adaptation card with per-owner lines, API `isStatusDay`/`statusFor(date)`): not started.
6. **Squat booking, left on purpose** (S20): lunges and split squats still list `hams` and no `adduct` (the lunge re-booking is its own ticket); goblet, dumbbell, bodyweight, box and Anderson squats give no adductors (no trial). `Sumo Squat` (dumbbell) has no `adduct` while the barbell and kettlebell sumo squats do — an old inconsistency, not touched. `coach.js` line "n*0.5" is the same half set as `IND_SET` but is another zone's file. No full text was read for S20 (PubMed browser check, publishers out of reach): when a session has access, confirm Kubo 2019 table values, Plotkin's hamstring figure, Maeo's leg press paper (hamstrings, adductor magnus %), and the Pelland DOI.

## Open picks for Ivan (pictures)
Program note, before / after, plan sheet, iPhone 13, en and uk, dark and light (`docs/team/handoffs/img/`):
- before: `notes-before-sheet-{en,uk}-{dark,light}.png` — the warm-up is one line;
- after: `notes-after-sheet-{en,uk}-{dark,light}.png` — heading, numbered points, indent and blank line kept.
Question: is this the look you want, and should notes also be longer than 160 characters (now 600)?

## Pitfalls
- Never use `scripts/ship.sh` (refused on main); `ship-pr.sh` only. A branch/PR that must wait for a yes is pushed by hand and opened with `gh api` WITHOUT auto-merge.
- Boot probes through `test/probe.js`; shots by `/tmp`-style scripts with `boot({lang,seed:'lifter',theme})`.
