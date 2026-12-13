# 🎨D Food design — handoff (13 Dec 2026)

Owner files: `ui/screen-food.js`, `ui/screen-water.js`, `ui/screen-body.js` (see areas.md).

## Done
- 58fafb3 Weekly nutrition A · 8b359e4 Measurements A · c944f10 Week report A ("Day by day" kept open through
  background redraws; re-checked 13 Dec on main, no new push needed).
- Phase start (brief `claude/qa/bug-2026-12-13-strategy-phase-start.md`, this commit):
  - Food → Strategy → Phase: the "When" card (Duration stepper · Start · computed End). Start keeps the app's
    wheels (Ivan, 13 Dec 19:39: «the wheel was fine, it did not fit and did not go into the future»): a tap on the
    row opens day · month · year under it across the whole card, 8 weeks back to 12 ahead (years 2026–2027 only).
    Tried and dropped on Ivan's word: quick-choice buttons (Today / Next Monday) and an always-open calendar.
  - A later start is a plan: `planPhase()` stores it on the running phase as `phase.next` (it syncs inside the stamped
    `food.phase` decision, no new sync rule). `phaseDue()` makes it the phase on its day: at boot (app.js), when the
    app comes back to the screen (app.js visibilitychange), and where a sync arrives (sync.js). Same id and stamp
    on every device. `startPhase()` clears a plan as `null`.
  - The phase screen is on keys (`food.ph*`); `PHASE_LEN` reads keys through getters (the wizard uses it unchanged).
  - The phase switch is the kit's `uiSeg`; the "Where these numbers come from" chevron no longer spills on SE.
  - Tests: `test/phase-plan.test.js` (range, plan, reload, Monday begins by itself, resume, clear; mutation-checked),
    a `state-persists` row, the phase screen added to layout-lint and a11y-lint.

## Waiting for Ivan's pick
- Water: A glass tube that fills (recommended) / B ring of the day / C seven glasses — prototypes `/home/claude/proto/wt*`.
- Photo: A pose cards (recommended) / B pose switch + checklist; side figure from Ivan's SVG still to add.
- Analytics: A four equal tiles (recommended) / B model checklist.

## Open / notes
- Food segmented switch → Director's kit component (`uiSeg` is in main) — own push.
- Phase screen still has a Save button that shows before anything changed, and preset texts come from domain/diet.js
  through DICT (💊's file) — rate lines print a hyphen, not a true minus (`rateKg`).
- Live check of the shipped work on overhuman.app: 🔍.
