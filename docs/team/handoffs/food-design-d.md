# 🎨D Food design — handoff (14 Dec 2026, last session; the work moves to Claude Code)

Owner files: `ui/screen-food.js`, `ui/screen-meals.js`, `ui/screen-water.js`, `ui/screen-body.js`, `ui/screen-bphoto.js`
(see areas.md).

## Done (all in main)
- 58fafb3 Weekly nutrition A · 8b359e4 Measurements A · c944f10 Week report A.
- 9705d18 Phase start can be planned for a later day: Strategy → Phase "When" card, the app's wheel (Ivan, 13 Dec:
  «the wheel was fine»), 8 weeks back to 12 ahead (`PHASE_PLAN_BACK/AHEAD`, S14). `planPhase()` stores `phase.next`;
  `phaseDue()` starts it on its day (boot, visibilitychange, sync). Quick-choice buttons and an open calendar were
  tried and dropped on Ivan's word. Test: `test/phase-plan.test.js`.
- 53b0e6c Diary day strip pinned under the Diary / Strategy / Recipes switch (`uiPin`, `segDock` extra row).
- d574623 Water card variant A (header + bar, +serve / +500 / Custom / Undo, week line).
- e40f2a8 (v489) Ivan's picks of 14 Dec:
  - Day strip variant B (12:24): a thin calorie bar under each date; only the open day has a tile, in the strip's own
    12 px rectangular shape («more rectangular, like the existing form»). Test in `food-day-strip-pinned.test.js`.
  - Water week variant A (08:39): one ring per day, date inside, share of goal under it, second lap past the goal.
  - One meter token (`--meter-h` 4 px, `--meter-main` 10 px for headline bars: water, day kcal; `--meter-r`,
    `--meter-track`) on every value bar.
- 40bc0ab (v491) One open day for the whole Food screen (Ivan, 14 Dec 14:04, «not in sync»): the water week has no
  pick of its own; its chip is the diary's open day and a tap opens that day (`pickDay`). `water.day` is gone.
  Test: `water-week.test.js` (mutation: chip on today only → red).

## Waiting for Ivan's pick (pictures)
- Photo: A pose cards (recommended) / B pose switch + checklist — side figure from Ivan's SVG still to add.
- Analytics: A four equal tiles (recommended) / B model checklist.
- Pictures of the last picks: `/home/claude/qa/DayStrip-B-tile.png`, `/home/claude/qa/Water-week-rings-before-after.png`,
  `/home/claude/qa/sync/fix-i13-light-en.png` (session machine; sent to Ivan in chat).

## Open
- The diary's open day (`FDAY`) is not a stored view choice: after a restart the Diary opens on today. Decide whether
  it should persist (`viewOf`), and add a `state-persists` row if so.
- Selected-day tile colour in the strip is the light plate of variant B, not the old solid black/white — Ivan did not
  object; one CSS line if he wants it back.
- Food segmented switch → Director's kit component (`uiSeg` is in main) — own PR.
- Phase screen: Save shows before anything changed; preset texts still come through DICT (domain/diet.js, 💊's file);
  rate lines print a hyphen, not a true minus (`rateKg`).
- Live check of the shipped work on overhuman.app: 🔍.
- Shipping is `scripts/ship-pr.sh` only (ruleset main-gate, 14 Dec 17:05).
