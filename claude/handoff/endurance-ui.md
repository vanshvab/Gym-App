# Handoff — 🚴 structured workout builder: screens and "Send to Garmin" (11 Dec, stopped at the weekly limit)

## EXACT STATE (23:45, 11 Dec)
- **NOT in main.** Local commit `261403f` in the coordinator's cloud workspace (`/home/claude/gym-app`, main, one commit ahead of `d35a0ae`).
- ship.sh ran the whole suite on the rebased tree: **284 test files, 284 passed, 0 failed**. It then waited in the push queue (lock held by other sessions) and was stopped by its own 1700 s timeout → **nothing pushed**.
- Patch of the commit: `/home/claude/gym-app/claude/handoff/endurance-ui.patch.txt` (same workspace; untracked).

## Next step (first thing for whoever continues)
1. In that workspace: `cd /home/claude/gym-app && git fetch --depth=50 origin main && git rebase origin/main`, then `scripts/ship.sh "<same message>"` in the background with a longer timeout (≥ 2700 s) and watch the log. Expect only list-line merges (index.html, app.js, sweep.js).
2. If the workspace is gone: rebuild from the description below (new: `public/js/ui/screen-stw.js`, `public/js/data/strings/stw.js`, `test/stw-builder.test.js`; small edits in `app.js`, `index.html`, `screen-sport.js`, `test/sweep.js`, `docs/redesign/ia.md`).
3. After the push: check live overhuman.app (beta → Sport · Bike → Manage → Structured workouts).

UI only, over 🚴2's model (`domain/workout-build.js`) and export (`gwCardio` in `domain/garmin-workout.js`). No number is computed in the UI: totals, zones and load are `stwTotals`, watts/paces `stwAbs`, validity `stwCheck`.

## What the commit contains
- `public/js/ui/screen-stw.js` — routes `stwLib {sc}`, `stwEdit {id}`, `stwStep {id,s}`, `stwThr {sp}`.
  - Library: your workouts (swipe to delete, Undo), our 5 templates (`STW_TPL`), the threshold row, "New workout".
  - Editor: name field (kept as typed, no redraw), intensity chart (one bar per step as done, height = % threshold, ink depth = zone, dashed line = 100 %), tiles Time / Distance / Load (with (i)), Time in zones, steps (repeat blocks with − / + rounds, "Add a step to this repeat"), hold-and-drag reorder (`ui/drag-sort.js`, per level), "Send to Garmin". Bar: Add step · Add repeat.
  - Step: kind, length (time min+s / distance km or m) on the app's number pad, target (metric chips by sport, zones 1–5 or own range), today's watts/pace or why not, cadence (bike/run).
  - Threshold: bike watts, run min:s per km, swim min:s per 100 m → `thrSet` (one record per Save, never per keystroke); Save hidden until a change; form draft `stwthr:<sport>`.
- Entry: Sport · Bike / Run / Swim → Manage → "Structured workouts" (one row added in `screen-sport.js`, 🎨A's file).
- Strings: `data/strings/stw.js`, English first, literal keys only. No abbreviations on screen (threshold, not FTP; Load, not TSS).
- Saving: every change = copy → `stwCheck` → `stwSave` (stamped). An invalid change is refused with its reason and nothing is written. No change → no new stamp.
- Send: Garmin consent sheet (same strings and policy link as the strength send, `settings.garminSendOk`), `gwCardio(w,today)`; no threshold → message + "Set threshold" action, nothing sent; else POST `integrations/garmin/workouts` `{key:'stw:<id>', name, sport, steps, hash}`. Server today answers `garmin.training_off` → said plainly.

## Tests
- `test/stw-builder.test.js` (21, running app, en): template → saved and opened; totals by hand (1 h 11 min, load 67); 8 chart bars; + round → 1 h 28 min; zone 3 = 76–90 %, 15 min = 900 s; real drag reorders; swipe delete + Undo; last step refused; rounds stop at 71 (24 h); consent; no threshold → nothing sent; threshold Save idle→visible, 250 W kept; request body in absolute watts (1190/1225, 1138/1163); reload keeps all; name typed keeps focus and position; sync: newer edit wins, a removal travels. Mutation: reorder / zone / minutes broken → 5 red.
- Screens added to `test/sweep.js` ND_SCREENS (`nd-stw-*`) → layout-lint, a11y-lint, ui-en, ui-uk, ui-empty-lang, one-info, keyboard-steady, typing-survives cover them. Lint clean on all three iPhones, both languages. Screenshots (SE/13/Pro Max × dark/light × en/uk, with keyboard and number pad) sent to the coordinator in chat.
- ia.md § 8 has the four routes. `ui-inventory.baseline.json` holds no beta (`nd-*`) screens yet, so none of these were added.

## Open (for others)
- 🎨A: Sport · Bike/Run/Swim still shows "Coming to this screen: … zones and thresholds …" — now stale; the line is yours to reword.
- 🎨 Design Director: no shared segmented control in kit.js besides `uiScope` (a view key); the builder uses `uiChips`. Swap if a kit segment arrives.
- ⌚ / 🛡: the cardio body carries `sport` (not yet read by `worker/garmin.js`) and cardio step fields `gwCheck` does not check. The Training API body is still not written.
- 🚴2 / 🛡: `ST.stw` is not in `SYNC_DECISIONS`, so a stale device's push can bring back an older copy of a workout. Their call.
- Calendar placement waits for 🧭 (T60).
