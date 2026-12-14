# 🎨B (Health & More) — handoff, 13 Dec 2026 (night)

## Done and in main
- №2 recEmpty, №1 photos empty-state button, slider «Today» (50c2da6), №6 Reminders → Hour hint, B2 Friends long names, B3 History gap + profile tiles, Connections neutral icons + Zwift «Soon» row, Today strip jump-back fix.

## Today = tile grid (Ivan P0, 13 Dec 21:53) — ship started 21:54 (log /tmp/ship-grid.log), NOT in main when written
- Strip gone; `uiTileGrid` in kit.js (minimal; Design Lead 2 may replace). Tiles: wide Workout (primary Start), Food, Water (tracker on only), Weight ("−0.3 kg vs 11 Dec", Log weight, tick by title only when logged), Check-in. No Steps (Ivan 21:52). Cycle tile not built: no cycle state/screen yet.
- Files: public/js/ui/kit.js, public/js/ui/screen-health.js, public/js/data/strings/nd.js, public/index.html (`.k-tgrid…`), test/day-strip-weight.test.js (36 checks). If the ship died: the edits exist only in /home/claude/gym-app working tree (uncommitted); re-run `scripts/ship.sh "<msg>"` with those 5 paths via `setsid nohup`, otherwise redo from this description.

## NOT STARTED: Garmin metric cards (Ivan 22:00 and 22:03) — spec found, nothing changed
Code: `public/js/ui/screen-activities.js` (recChart, recSlide, recPeriodCard, recDelta, recSlideTo, REC_PREV, REC_N), domain `public/js/domain/recovery.js` (`recoveryPeriod`), CSS `.rec*` in index.html ~1788 and ~2399–2444. The file is old Ukrainian-literal code (DICT via tr()): any changed/new text must be a `t('nd.…')` key in strings/nd.js (English first), reusing a Cyrillic literal count is baselined — do not add literals. Ownership: check with the coordinator (activities/endurance area) before editing.
Ivan: keep the design ("I like it"), improve a little, check every one of the 6 cards (sleep, hrv, rhr, bb, stress, steps). Order of work:
1. 22:03 (his main dislike): remove the separate carousel (`#recsl`, `.recdots`, recSlideTo/recSlid/recMark); tapping a metric row (`.recrow`) opens that metric's chart card (recSlide body) inline right under the row: accordion, one open at a time, tap again closes, opened row stays in view, smooth height animation without layout jump (rule 9), open choice kept via `viewOf/viewSet` (not `ST.settings.recK` DOM-only) and a row in test/state-persists.test.js; first load = first row open or rows only (decide with Design Lead 2). Each row's chevron/aria-expanded.
2. Units of change: one stated rule per metric — % for HRV and steps, absolute for scores/bpm/minutes (recDelta already does hrv/steps %, sleep h:m, others absolute) — show it plainly with the previous value: "down 8 from 40 (previous 30 days)"; colour from `m.good` per metric (lower stress good, lower HRV bad, lower RHR good, check bb, steps up good, sleep longer good) — verify each direction in domain/recovery.js.
3. Partial today: leave today out of average/best/worst until complete (or say "so far"), hollow dot on the chart; same for steps, Body Battery, stress today vs full-day averages.
4. Chart: nice y ticks (not the axis midpoint next to the dashed average), label the dashed line "avg 32"; title aligned to the "Garmin" label's left edge with a token gap before (i); Garmin band for stress (0–25 rest, 26–50 low, 51–75 medium, 76–100 high) shown as "32 · low", sourced in the info sheet.
5. Verify numbers against the real Garmin fixture for all 6 metrics, en/uk, dark/light, rule 16 shots; before/after to the coordinator. Ivan's own numbers already checked by the coordinator: HRV 46 vs 43 = +7 %, steps 6,176 vs 7,339 = −16 %, stress best 14 (Thu 10 Dec), worst 48 (Thu 3 Dec), 30/30 days.

## Open / for the Director
- layout-lint does not sweep the Friends screen (hand-built `div.seg.crewseg`); B2 is covered by test/friends-long-names.test.js.
- Official Zwift/Garmin logos only from brand kits Ivan supplies.
- Never verified on live overhuman.app.

## Notes
- ship.sh goes through the merge queue (1–2 h). Start with `setsid nohup`; never grep public/js without excluding vendor/.
