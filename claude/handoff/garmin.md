# Handoff: ⌚ Garmin / import (updated 12 Dec 2026, 03:30 — ⌚3 Opus)

Application pack: docs/garmin-application.md. Types and fields: docs/GARMIN-TYPES.md.

## In main
- Starter + Personal API: 5d39881 (v363).
- Stage 1, exercise map: 271f814 (v389). The FIT SDK is NOT committed (license): `npm pack @garmin/fitsdk` into /tmp only.
- Stage 2, plan to the watch: 0eb2718 (v393). Server is gated with `GARMIN_TRAINING_ON="0"`.
- T21 sport map: dcf748d.
- P0 Hevy duplicates: 4a417e2. P0 Garmin RPE: 67389b6. Real Garmin fixture: a940b41 (test/fixtures/real/garmin-ivan-anon.json).
- **Garmin exercises on demand: 9299af1 (v431).**
  - An exercise from the watch that the app does not know is a tappable row «Not matched» in the activity detail → sheet `gxAskSheet`: 3 closest of ours (same Garmin category first), «Search all» (full-screen `pickExercise`), «Add as new» (`newExSheet` → the `newEx` SCREEN, prefilled; if the exact name already exists it is linked instead, no twin).
  - Memory: `ST.exAliases['g:<cat>:<sub>']={id,at}` — the same list as the name aliases, so save/sync/`syncMerge` come for free. `['exAliases','*']` is in `SYNC_DECISIONS` (data/sync.js).
  - Files: domain/garmin-link.js, data/garmin-link.js, ui/garmin-ex.js.
- **Garmin exercises on demand, part 2 — two names + closed gaps: 0358403 (v468), 12 Dec, ⌚3 Opus.** Tests green in ship.sh (283/283, then 198/198 on catch-up). Live check on overhuman.app not done from the chat (the session's network blocks the host) — coordinator.
  - Coordinator's decision (12 Dec): «Add as new» keeps Garmin's English name and asks for a Ukrainian one beside it (optional, typed by the person; Garmin has no uk, and a word-by-word translation would be bad Ukrainian).
  - Form (ui/screen-exercise.js, 🏋 zone, minimal): `NX.two` when the form starts from the watch (`o.from`) or edits a custom exercise that already has both names → fields «Name in English» (`#nx_name`) + «Name in Ukrainian» (`#nx_uk`, `nxUk`). Keys `exform.nameEn/nameUk/nameUkPlace` (en first).
  - Model (domain/exercise-search.js, 🏋 zone, minimal): custom `uk`/`en` already existed (imports set them) but were never read. Now `exOwnName(e,lang)` → `exTitle`/`exNameIn` read by language, never a mix; `exWords` indexes `e.uk` (search), `findExByName` matches it (twins); `buildCustomEx` writes `uk`/`en` as values ('' when one name); `updateCustomEx` rewrites both only when the form showed both, else keeps `en` = the one name (no stale English). Catalogue data untouched — no overlap with 🏋3's fill (EXN uk names + GX_MAP codes; once a code is in GX_MAP, nobody is asked).
  - Tests: garmin-link.test.js 14 → 19 (two names per language; search + twin by uk; reload + merge onto a device that lacked it; one-field edit; shared Garmin pair names neither — the gxTable branch that had no test). garmin-link-ui.test.js 12 → 16 (en+uk: labelled fields, uk typed via keyboard and kept, after reload the right name per language and no Cyrillic in English, the same codes imported again ask nothing more). Mutation: 6 rules put back → each red; UI mutation (`two=false`) → 6 red.
  - Rule-16 screens: SE / 13 / Pro Max × dark/light × en/uk, 4 states (row, ask sheet, form, keyboard): no sideways scroll, no tap < 44, field steady under the keyboard, 0 page errors. Sent to the coordinator.
  - Leftover: branch `wip/garmin-two-names` on origin (a parking copy of the same commit) — the chat's proxy refused the delete; delete it on GitHub.
  - Still open: a real watch-written strength **.FIT** in test/fixtures/real (the tests use garmin-ivan-anon.json, which the app's own reader made from Ivan's real export incl. its FIT sets — not a standalone .FIT). Needs a file from Ivan (same as Stage 3). Pre-existing, not ⌚: on iPhone SE the exercise form's bottom bar («Create») covers the «Type» chips until you scroll (🎨/🏋 form layout).
- **Full real Hevy export as fixtures: 3fcc6e5 (v437).** `test/fixtures/real/hevy-ivan-full-anon.csv` + `hevy-measures-anon.csv`, made by `scripts/hevy-anon.js`; `test/hevy-real-full.test.js`.
  - **Note for 🧠:** Hevy RPE is stored as whole RIR = 10 − RPE, a half RPE rounds to the NEXT whole RIR (9.5 → 1). Keeping raw RPE is a logic change: needs Ivan's permission.
- **P0 long PDF import, "The reader didn't answer": e3e714c (v449), live.**
  - Root cause: the whole text layer (Ivan's 26-page guide ≈ 38 000 chars) in one request; the Worker refuses past `IMP.text` (20 000) with 400, and `piStructure` mapped every thrown error to 'down'.
  - data/program-import.js: `readPdfPages` (text layer only, ≤ 60 pages) → `piParts` (whole pages, 4 000 chars) → `piReadParts` (3 at a time; garbled/overflowing answer re-read in halves split between pages; a burst refusal waits `PI_PACE.burstWait` and goes on) → `piMergeParts` (days in page order; `unread` / `pics` named on the check screen). Long pasted text the same way. Honest reasons: long, longText, scan, slow, consent, refused, limit. `PI_WAIT` 135 s.
  - Worker: 400 `{error:{code:'import.too_long',max}}` / `{code:'import.bad_body'}`; a reading with no exercises is a valid 'empty' (one model, charged once).
  - Test: test/pdf-long-import.test.js.
- **AI guard: "try again in 1 hour" for a minute's burst: 3492c13 (v461). Outside this zone (🛡 limits) by the coordinator's order — for Tech Lead review.**
  - Root cause: not an off-by-one in the limit itself. `aiGuardRoom` picked the wait from a SECOND count of the minute window after `aiGuard` had already refused → 3 600 000 ms.
  - Now `aiGuard` (worker/ai-guard.js) reads the account's last hour once, decides and works out the exact wait from the same rows, returns `{ no, retry }`. Limits untouched.
  - Tests in test/worker-ai.test.js: the race — red on the old code; minute wait 33 s / 36 s and hour wait 625 s worked out by hand; mutation on the window index turns all three red.

## Waiting for Ivan (the coordinator asks; do NOT build until he answers)
- One import job's parts counted as one AI request against the per-minute guard (🛡 limits).
- Reading scanned PDFs as pictures, page by page (paid vision calls).
- Multi-week guides (60 days instead of one mesocycle) are 🏋's T50–T52 — in claude/tasks/queue.md, 🏋 item 4.

## Waiting for input
1. **Stage 3, strength from the watch via .FIT, with merging** — needs a strength .FIT from Ivan. Uses `gxResolve`.
2. **Cycle data via the Health API** — waits for Starter approval (Ivan's ENK).
3. Stage 2, finish after the portal spec: body of `garminWorkouts()`, status, update/delete.
4. T18, then T50 + T52 (agree with 🏋).

## Pitfalls
- ship.sh's catch-up re-runs the affected tests (~20–25 min). Never start a second ship while one is alive.
- **The push queue is not FIFO** (scripts/ship-lock.sh): a freed lock goes to whoever polls first, a turn lasts ~20 min (catch-up under the lock), and the wait limit counts only sleep time (≈ 3 h of wall time). On 12 Dec night ⌚3 waited ~3 h for a turn (got it by the 600 s stale takeover). `SHIP_LOCK_POLL=2` helps a little. The cloud environment also restarts about every 30 min and kills a waiting ship — park a finished local commit on a `wip/<name>` branch first (never main by hand); the chat's proxy may refuse deleting that branch afterwards.
- ship.sh run with `&` inside a background tool call dies with its wrapper; run it as the background command itself, or `setsid nohup … &`.
- ship.sh stops on `test/docs-match-code.test.js` if a new file of core/domain/data/worker is not in ARCHITECTURE.md.
- `test/worker-routes.test.js` reads worker/import-ai.js as text and wants `return dep.bad(` before any spend — keep refusals going through `dep.bad` (it takes an object too).
- test/worker-ai.test.js prints "owner alert failed TypeError" three times — pre-existing noise, not a failure.
- A new `*Sheet` needs a row in docs/redesign/ia.md (ia-check). Do NOT run `ui-inventory.test.js --grow` / `ia-map --write` blindly.
- `git stash` doesn't stash untracked files; a rebase conflict in a shared list (SYNC_DECISIONS) must keep both sides.
