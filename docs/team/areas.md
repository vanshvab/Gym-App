# Areas and owners (like CODEOWNERS)

One owner per file (hierarchy rule 1). The machine-readable map is `docs/team/owners.md` (`scripts/owners.js`; `ship.sh` warns when a ticket touches another zone's files); this page is the prose. A worker that needs a change in a file it does not own asks that file's owner, or the owner's lead. It does not make the edit itself.

**Shared data files take one ticket at a time, in an order the coordinator sets:**
- `public/js/domain/catalog.js`
- `public/js/data/ex-images.js`
- `public/js/domain/garmin-ex.js`
- the `<script>` block of `public/index.html`

Ticket shape for each area: `docs/team/queue.md`. Rules: `docs/team/hierarchy.md`.

## Tech Lead 🛡 — architecture, server, sync, CI, the push queue
- `worker/**`, `schema.sql`, `wrangler.toml`
- `scripts/**`, `.gitattributes`
- `public/sw.js`
- `public/js/core/store.js`, `public/js/core/*` (shared with 🧩 for state rules)
- `public/js/data/api.js`, `public/js/data/sync.js`, `public/js/data/pulse.js`, `public/js/data/consent.js`
- `test/worker-*.test.js`, `test/ship-*.test.js`, `test/run-tests*.test.js`, `test/test-impact.test.js`
- `SECURITY.md`, `ARCHITECTURE.md`, `SETUP.md`, `docs/legal-questions.md`

## Design Lead 🎨 — kit and layout rules
- `public/js/ui/kit.js`, `public/js/ui/tabs.js`, `public/js/ui/icons.js`, `public/js/ui/transition.js`, `public/js/ui/nav.js`
- the CSS in `public/index.html`
- `test/layout-lint*`, `test/a11y-lint*`, `test/keyboard-steady*`, `test/ui-inventory*`

**Screen workers under the Design Lead:**
- 🎨A Sport: `ui/screen-sport.js`, `ui/screen-activities.js`, `ui/volchart.js`
- 🎨B Health and More: `ui/screen-health.js`, `ui/screen-connect.js`
- 🎨C Onboarding: `ui/screen-onboard*.js`, `ui/screen-wizard.js`
- 🎨D Food and Body screens: `ui/screen-food.js`, `ui/screen-meals.js`, `ui/screen-water.js`, `ui/screen-body.js`, `ui/screen-bphoto.js`
- 🎨F Chat and friends concept: no files of its own until a concept is accepted

## 🧩 Interface and state — whatever has no other owner
- `public/js/app.js` (render, `renderBg`)
- `public/js/ui/shell.js`, `ui/form-draft.js`, `ui/account.js`
- `ui/screen-profile.js`, `ui/screen-day.js`, `ui/screen-crew.js` (until 📸 takes it), `ui/pulse-ui.js`, `core/view.js`, `core/drafts.js`
- `test/state-persists*`, `test/reads-dont-write*`, `test/typing-survives*`, `test/nav-back*`

## 🏋 Training and catalogue
- `domain/catalog.js` (in queue order), `exercise-*.js`, `training.js`, `meso.js`, `session*.js`, `plan-*.js`, `programs.js`, `swap.js`, `warmup.js`, `week-*.js`, `stations.js`, `draft.js`, `deload*.js`, `stimulus.js`, `muscle*.js`, `records.js`, `strength.js`
- `ui/screen-train.js`, `screen-strength.js`, `screen-finish.js`, `screen-meso.js`, `screen-plans.js`, `screen-exercise.js`, `screen-swap.js`, `screen-doctor.js` (with `domain/doctor.js`), `screen-draft.js`, `plan-*.js`, `workout-bar.js`
- `data/ex-images.js` (in queue order)

## ⌚ Import (Garmin, Hevy, PDF programs)
- `domain/garmin*.js`, `fit.js`, `import*.js`, `program-text.js`, `ocr-columns.js`
- `data/garmin*.js`, `hevy.js`, `import*.js`, `program-import.js`, `workout-import.js`, `ex-match.js`, `new-exercise.js`, `zip.js`
- `ui/screen-garmin.js`, `screen-import.js`, `screen-progimport.js`, `garmin-*.js`
- `worker/garmin.js`, `worker/import-ai.js`: changes are reviewed by 🛡

## 💊 Nutrition, phases, supplements
- `domain/nutrition.js`, `diet.js`, `energy.js`, `fuel.js`, `meal-windows.js`, `supplements.js`, `supp-safety.js`, `water.js`, `nutrients.js`
- `ui/screen-supps.js`, `screen-strategy.js`
- the year plan: `ui/screen-year.js`, `domain/year-plan.js`, `data/strings/year.js`

## 🍽 Food base
- `domain/food*.js`, `data/food-icons.js`, and the food fixtures under `test/fixtures`

## 🚴 Endurance
- `domain/train-load.js`, `thresholds.js`, `workout-build.js`, `workout-verdict.js`, `ble*.js`, `endur-stats.js`, `cardio-rest.js`, `sport-map.js`

## 🧠 Brains (self-learning, MEV/MRV)
- `domain/learn*.js`, `recovery.js`, `soreness.js`, `load.js`, `day-ready.js`, `explain.js`
- `ui/screen-learn.js`, `ui/sore-checkin.js`, `ui/ready-hint.js`

## 🌐 Languages
- `public/js/core/lang.js`, `public/js/data/strings/**`, `public/js/data/i18n.js` (it only shrinks)
- `scripts/cyr-scan.js`, `test/cyrillic-literals*`, `test/i18n-*`, `test/gender*`

## 🤖 AI in the app
- `data/ai-coach.js`, `data/ai-limit.js`, `ui/screen-claude.js`, `ui/screen-weekly.js`, `domain/coach.js`, `domain/weekly.js`
- comparing two periods: `ui/screen-periods.js`, `ui/screen-periods-set.js`, `domain/compare-periods.js`, `domain/compare-sets.js`
- the plan to a start (run, bike): `ui/screen-start.js`, `ui/screen-start-set.js`, `domain/start-plan.js`, `domain/start-own.js`, the season `ui/screen-season.js` + `domain/season.js`, on `domain/prep.js`
- the plan to a start (run, bike): `ui/screen-start.js`, `ui/screen-start-set.js`, `domain/start-plan.js`, `domain/start-own.js`, on `domain/prep.js`; the pace of a race over its climbs: `domain/race-pace.js`, `ui/screen-race-pace.js`
- the plan to a start (run, bike): `ui/screen-start.js`, `ui/screen-start-set.js`, `domain/start-plan.js`, `domain/start-own.js`, on `domain/prep.js`; the pace of a race over its climbs: `domain/race-pace.js`, `ui/screen-race-pace.js`; the race time forecast: `domain/race-time.js`, `ui/screen-race-time.js`
- `worker/ai-coach.js`, `worker/body-ai.js`, `worker/mcp.js`; 🛡 owns `worker/ai-guard.js`

## 📸 Body, photos, friends
- `domain/bodyfat.js`, `photofat.js`, `body-map.js`
- `data/photos.js`, `data/avatars.js`
- `ui/screen-bfai.js`, `ui/screen-checkin.js`, `ui/screen-crew.js` (social), `ui/share-card.js`, `ui/share-sports.js`, `ui/camera.js`
- `worker/avatar.js`, `worker/safety.js`

## 🌸 Cycle tracking (new area, Ivan 13 Dec)
- `ui/screen-cycle.js` (today a sheet; becomes a full screen), new `domain/cycle.js` (predictions: next period, ovulation, fertile window, irregularity flags)
- cycle import/export readers (Period Calendar .pc, Apple Health, Flo, Clue, generic tables, photo/text) and their fixtures, e.g. `test/fixtures/made/period-calendar.pc`; readers plug into the one import pipeline (rule E)
- touches other areas only through their owners: weight chart and pace (💊), Today strip (🧩), reminders (🔔), the sync lists (🛡)
- spec: `docs/team/specs/cycle-tracking.md`; health data under GDPR art. 9, so a privacy/legal check and an expert check before ship (rule D)

## ⚡ Performance
- budget tests and perf fixes, together with the owner of the file being changed; minimal edits, each explained in its commit

## 🔍 QA
- owns no code
- reviews screens after pushes (rule 16)
- writes reports to `docs/team/qa/`
