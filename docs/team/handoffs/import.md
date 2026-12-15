# ⌚ Import (Garmin, Hevy, PDF programs)

State on 13 Dec 2026. Earlier history: `claude/handoff/import-t50-t52.md` in the claude.ai project (Ivan's archive).

## Landed
- `e3e714c` — a long PDF is read in parts, with honest reasons when it fails (P0, 11 Dec).
- `3492c13` — `aiGuardRoom` says the exact wait (one minute, not one hour).
- `13163de` — T50: a guide written week by week comes in as blocks → weeks → days (`domain/program-format.js`, `PROGF`). Each block is one mesocycle with the author's sets per week (`wk` / `dlw`); later blocks are queued.
- `4f3465e` — steps 2+3: one import job is one request for the per-minute AI guard (`ai_calls.job`, `AI_BURST_JOB`=30, both envs); a scanned PDF is read page by page as pictures, asking first when it runs past 12 pages.
- T52 (one ticket): `domain/import-tables.js` reads the tables by rule. Only `loose` pages go to the model. Excel/CSV use the same mapping. The check screen gets the "How it was read" card.

- 14 Dec — the Garmin screen put back after a restart asks for its status itself (`garminWant` / `garminFetch` in `ui/screen-garmin.js`, one request in flight, drawn with `renderBg()`); before, it spun for ever. Test: `test/garmin-resume.test.js`.
- 14 Dec — Garmin exercises (audit finding A7; Ivan: «Має бути все чітко і правильно»). The bar dip, the back extension and the gym warm-up map to the right Garmin exercise both ways (TRX dip, banded back extension and running warm-up were wrong); 22 common lifts got their exact Garmin name (`BYNAME` in `scripts/garmin-exercises.js`), 6 more Garmin names read back as a movement we already name (`GX_ALSO`) and 6 offer the closest movement first without choosing it (`GX_NEAR`). Ivan's real watch sets recognised: 809 → 1747 of 2604. Test: `test/garmin-ex-audit.test.js`.

## Decisions
- Rule first, model second. The 60-page limit holds only for the model path; a guide read by rule has no page limit.
- When the model fails on the loose pages, the tables still come in and the failed pages are named. The import is not lost.
- pdf.js joins runs that stand close on one line. `disableCombineTextItems` does not exist in pdf.js 3.x, so the reader cuts a glued run before "Exercise" (`ptabSplitHead`).
- A screen that holds a server answer only in page memory asks for it when drawn without it (after the draw, on a timer, never inside the read): core/resume.js can put any stacked screen back without its opener having run.
- Ivan's PDFs never go into the repo. The tests build their own PDFs (`test/pdf-make.js` `{words}` / `{scan}` pages).
- `domain/garmin-ex.js` is generated: change `scripts/garmin-exercises.js` (BYNAME / ALSO / NEAR) and run it on the FIT SDK 21.223 profile (`npm pack @garmin/fitsdk@21.223.0` into a scratch folder). It refuses a name not in the profile, an id not in the catalogue, and a pair two movements would share. A Garmin name is linked exactly only when it is the same movement; equipment the name does not say (plié squat, Garmin's unloaded "back squats") stays a question with the closest movement offered.
- The person's answer (`ST.exAliases["g:…"]`) always wins over the table (`gxResolve`); the table never writes one.

## Open
1. **T52 on Ivan's real programs.** The target is 320/320 and 425/425 rows, 0 cells unread (`docs/redesign/program-import.md` §2). This needs his two PDFs on his machine (a connected folder, or him running the import). Not done. The rule was built on our own PDFs laid out from `read-pdf.py`, so real files may show cases it does not cover yet: vertical labels split per letter, a different header wording, merged cells.
2. **Scan test reply.** `SCAN_READING` in `test/pdf-scan-import.test.js` is a hand transcription, not a recorded vision reply. Record a real one and replace it.
3. **Consent for rule-only PDFs.** A PDF read wholly by rule still asks the AI consent first (`needsAi` in `ui/screen-progimport.js`), though no model is called. Ask only once loose pages exist.
4. **T51 ("the program leads itself").** Not started. Its core is the training engine (`domain/meso.js`, the logger's targets, swaps, deload), which is 🏋's zone (`areas.md`). The coordinator decides whether 🏋 does it, or ⌚ with 🏋's consent. The plan is in `docs/redesign/program-import.md` §3–4: `m.script={p,block}`, weeks read through `PROGF.weekView`, ramp off, written deload, and the switch "as written / by the app's rules".
5. **Garmin names still asked about** on Ivan's history (35 kinds, 857 sets; 56 of them carry no exercise): the category-only rows (LATERAL_RAISE, BENCH_PRESS, PULL_UP …), and names that fit more than one of ours (WEIGHTED_LEG_CURL, the crunch-category WEIGHTED_LEG_EXTENSIONS, WEIGHTED_SLIDING_HIP_ADDUCTION 174 sets, CABLE_DIAGONAL_RAISE). They are his to settle once; not guessed.
