# Handoff — 🏋 Training & programmes (logger, exercises, plans/mesocycles)

State on 2026-12-07 13:40. Everything below is shipped to main; nothing is half-done.

## Shipped in this chat (newest first)
- ecb913b header buttons 44 pt (--lbar = --tap + 13px); header test measures header taps (lint skips .appbar)
- 2dcc4e7 row 66 reopened: logger totals are the app bar's 2nd row (#barRow, logBarHtml, .appbar.log, --lbar 53px) — one sticky layer, no iOS seam; clock reserves 1:00:00; labels keys train.lb*. test/logger-header-steady rewritten (per-frame scroll + 3 s ticks, see-through grid, one line). Awaits Ivan's iPhone confirmation — Chromium only
- 9f6ec4b row 83 (P0, iPhone, Barbell Row): dayBare() in meso.js drops a leading "D1 - " from day names (newMeso + every draw beside our D-number); barbell warm-ups on the gym's plates (plates.js plateNearest), ramp sets carry gw and validate.js never questions an app-chosen number nor holds warm-ups to the working step; exPic photo lies over the eq icon (no empty square offline). test/logger-row83
- 06b246d audit recheck D6 / D7 / D10 and the 44 px term button (.abbr); test/train-recheck.test.js
- 4f239f0 workout title in the reader's language (draft.title → draftTitle(), train.logTitle); "− Set" is a key (U+2212)
- 3f26656 "Deload now?" sheet + undo card on domain/deload.js (🧠's deloadAdvice/Start/Undo); test/deload-ui
- fb40f21 block length: "Week 3 of 6", row under the week strip → chips 3–8 (domain/plan-list.js blockWeeksRec / blockSetWeeks / blockRirsFor)
- f3b30d6 soreness check-in on 🧠's soreCheck() (domain/soreness.js reads/merges, ui/sore-checkin.js); pain → injuries hold the weight
- d4bc21c warm-up sets (domain/warmup.js, profile switch) + plates (domain/plates.js, gymEdit)
- a880912 next day marked + "Order of the days"; e6046c3 progress by exercise (domain/ex-progress.js)
- 1b8de6b one exercise form for new/edit (ST.exOv overrides of the catalogue, exById cache)
- 72b3cf3 nextMuscleDay = the day that really trains it next; 74e1dc2 pause > 10 days → repeat week
- 0a1cb9c "Muscles this session" (domain/session-volume.js) + one (i) icon (kit uiInfo / uiInfoGlyph)
- 37700a1 logger header holds still (fixed --abh in CSS, one-line totals bar); 964c822 swipe from the whole row + uiExBtn
- e9bbd9e audit V8/V9

## Open (rows of claude/design-audit-recheck-2026-12-07.md)
- V19 — exList has its own `#exq` search; move to the shared full-screen search (rule: search is a screen of its own)
- V20 — tab bar still visible in the logger (SE): hide it on screen 'log' (index.html CSS + app.js class)
- V21 — Finish: typing the note makes the page jump; the field ends under the keyboard (744–844 vs edge 508). Rebuild the note as kit uiField on uiScreen/uiBar, test 30 chars → no move
- V12 (shared with 🎨) — old "‹ Назад" on my screens: ex, history, how, lib, mesoEdit, mesoNew, newExOpt (gone), run, acts, prog; finish "‹ До тренування"
- From the first audit, still mine if not closed: D2 closed, V17 closed
- Asked earlier, not built: soreness "2 strong in a row" into MRV detection — 🧠's area, data is in ST.soreLog

## Pitfalls
- layout-lint and its baseline skip .appbar: anything moved into the header leaves the lint's sight — measure it in logger-header-steady, never read a vanished baseline line as a fix.
- Nothing in the logger page may be sticky at the top again: the header test fails on any sticky/fixed in main with top ≤ header height.
- Photos (jsdelivr) are blocked in the sandbox: every exthumb.ph falls back to the eq icon in tests. To test a loaded photo, boot with page:{serviceWorkers:'block'} — the SW's fetches go past page.route.
- Domain tests boot a FILES list without plan-list.js: a helper newMeso needs lives in meso.js, not plan-list.js.
- ship.sh runs ~6–25 min when main is busy (catch-ups). Always `timeout 1700`; never soft-reset onto a newer origin with an old tree — rebase instead.
- Flaky tests not mine: weekly.test (random property lo=hi=0), net-safe. Re-run ship once.
- state-persists runs every CONTROL in one page in order: a control that edits the active plan breaks later ones (weekly report). Use a plan of its own (see "Block length probe").
- strings.test: every t() must be a literal key (no 'area.'+x); uk plurals need one/few/many/other.
- gender.test flags "був/лишився" anywhere in uk strings — rephrase.
- uiChips calls fn(value,this); uiRow escapes value (no HTML in it).
- probe.js boot({clock}) + page.clock.setFixedTime for hour-based tests; WebKit cannot be installed — say "measured in Chromium".
- tr() still translates old Ukrainian literals in screens; new text only through t() keys in data/strings/train.js.

## Key files
- ui/screen-train.js (tab, logger, finish helpers, plates, block/deload sheets), ui/screen-meso.js (editor/builder), ui/plan-sheet.js, ui/sore-checkin.js, ui/screen-exercise.js, ui/swipe-row.js
- domain/week-flow.js, plan-list.js, meso.js (shared with 🧠), soreness.js, session-volume.js, warmup.js, plates.js, ex-progress.js
- data/strings/train.js (areas: train, fin, prog, exform, warm, plates, sore, pain, block, deload, acts)

## Agreements
- 🧠 owns the numbers (muscleRestH, learnedWeeks, deload.js, soreCheck format, MRV detection); I draw and act. Keep their tests green.
- 🎨 owns kit.js / lint; I added uiExBtn, uiRow{del}, uiInfo/uiInfoGlyph, .k-info CSS — new (i) only through these.
- 🌐: new text only as keys; the stored dayName stays English for history/exports (now built from dayBare).
- Old sessions keep their dayName ("D1 · D1 - …"); histName strips our own D-prefix, so history reads "D1 - Upper Heavy". Not migrated on purpose.
