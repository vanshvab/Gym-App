# Handoff: import / integrations (AI import, Garmin, Hevy, Recovery card)

State at v243 (last shipped: de301e7 + the PI_OCR cleanup commit after it).

## Done
- AI import 1-6 shipped: server chain, reading with honest failure states and consent, review screens for the program and for workouts (photo/text, duplicates).
- Design audit V12 + D15 on the import screens (67d2ed8). "Перенести програму" is on the kit.
- Recovery card as a carousel, one slide per metric (de301e7). The kept metric is `ST.settings.recK`, stamped and synced.
- Dead `PI_OCR` constant and the unreferenced vendored `public/js/vendor/tesseract/` removed (Ivan wants model reading only); its LICENSES.md entry too.

## Open (not mine, or blocked)
- Golden live-test per model (deepseek-flash photo, deepseek-v4-pro text, claude-haiku-5-5 fallback): needs Ivan's golden photos and keys. Report the numbers; if DeepSeek is worse, say so.
- A real Garmin export fixture for the slider (now synthetic: `test/fixtures/garmin-format/week-bad-night.json`, sleep and HRV only).
- Deploy check on live overhuman.app: not done, the sandbox cannot reach it. Ivan checks in the morning: caches v220, v239, v243.
- `worker-security.test.js` is flaky (reported to the coordinator, not fixed).
- Owned by 🏋: V8 (home shows no history after a Hevy import), the logger header timer that jitters, the workout editor (2 icons: exit and pencil; reorder, rename, replace, delete with warnings).
- Old "‹ Back" on the Activities screen: owner of that screen or 🎨.

## Pitfalls
- Keys for `t()` must appear literally in source (strings.test.js). Dynamic keys go through explicit maps (PI_WHY_TXT, PI_FLAG_TXT).
- Clearing a synced value = a stamped empty value (`piKeep()`), never null/delete, or the other device hands it back.
- Cyrillic units: JS `\b` fails; use the letter lookahead in import-structure.js (IS_KM, IS_DUR_MIN).
- Timed rows are `sec = round(minutes*60)` or 0; never invent a duration.
- Hash prefix is `structure:v2:`; change the prompt or schema, bump it.
- Edits near the top of store.js: check the `mesos:[], sessions:[], draft:null,` line survives (a comment once swallowed it).
- New i18n DICT entries go before `  "Закрити": "Close",`. Conflict in the sorted strings list in index.html / sw.js: keep both sides.
- ship.sh takes about 330 s; wrap long commands in `timeout`. If it is cut off after the commit, soft-reset and rerun it.

## Key files
- `public/js/ui/screen-progimport.js` (entry, review, workouts review, draft keeping)
- `public/js/data/workout-import.js`, `public/js/data/program-import.js`
- `public/js/domain/import-structure.js` (shared validator, also loaded by the Worker)
- `worker/import-ai.js`
- `public/js/ui/screen-activities.js` (Recovery carousel)
- `public/js/data/strings/imp.js`
- Tests: `test/workout-import.test.js`, `test/import-fixtures.js`, `test/sync.test.js`, `test/state-persists.test.js`, `test/program-text.test.js`
- QA scripts in `/home/claude/qa`: step6-workouts.js, step7-entry.js, step8-recovery.js

## Agreements
- Import stays the priority; the coordinator approves any import/structure change.
- Models: photo -> deepseek-flash, text -> deepseek-v4-pro, fallback on error / timeout / invalid JSON -> claude-haiku-5-5. Offline or limit: an honest "not now" plus hand-made or retry.
- Waves of 3-4 chats, no shared files. Tests: only changed files while working, the full set once in ship.sh. Screens: changed ones only, SE + 13, one theme.
