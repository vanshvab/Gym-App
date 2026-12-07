# Handoff — 🏋 Programs & folders (My programs, folders, plan states, switching)

State on 2026-12-07. Continues claude/handoff/training.md for everything about the list of plans.

## Built in this chat
- "My programs" (`plans`): folders, each with a colour and an icon; a program's state leads the line under its
  name (Active / Unfinished · week 4 of 5 · 7 Dec / Finished). Way in: first row of the Training tab (`plansEntry`).
- Into a folder (v2, after the owner could not add anything): empty folder shows "New program here" / "Add
  existing"; a filled one ends with an "Add a program" row; both are also in the folder's ⋯ menu. A new folder
  goes straight to the tick list (`planPick`, fresh). "New program here" rides on the route (`planDirNow`, the
  `dir` of the nearest `how` entry) and the run screen has "Save for later" (`startPlan({idle})`).
- Hold and drag a program between folders and within one (ui/plan-drag.js → `planPlace`). Sorting: by hand /
  recent / by name (`ST.plans.sort`, sheet behind the sliders icon).
- Look screens: `planFolder` (name, colour, icon), `planLook` (name, description, colour, icon). Form drafts `pf:*`, `pl:*`.
- Switching asks first (`planSwitch`, ui/plan-switch.js): free / stop / finish; one workout off plan
  (`mesoId:null`, `off:{from,day}`); coming back ≤10 go, 11–14 repeat week, >14 new block (`planReturnAdvice`).
- Hevy import: the plan keeps the Hevy folder's name and lands in a folder "Hevy" (`dirName`).

## Data
- `ST.plans = {fname, ford, fshut, fcolor, ficon, in, pcolor, picon, pnote, sort}` — flat maps plus one plain
  value, each stamped by SYNC_FIELDS. A folder exists while `fname[id]` is non-empty; deleting writes `''`.
  Reads: `plansRead()`; writes: `plansEdit()`. Colours are names (PLAN_COLORS); their look is CSS (.pltile).
- `m.run = {s:'on'|'stopped'|'done'|'off', at, week, day, date}` written in `activateMeso` / `runLeft`
  (meso.js), `planArchive`, `planFinishEarly`. Taken whole by `at` in syncMerge. `m.active` follows it in
  `normalizePlans()` (boot + syncApply). Plans from before have no record: `planStatus` reads the sessions.
- Archived stays its own flag (`m.archived`), not a state.

## Open
- The ACTIVE plan after a long break gets no question (only a plan switched back on does). Same advice
  should show as a card on the Training tab. Not built.
- `m.archived` and `m.ord` are plain unstamped fields: two devices changing them apart can lose one. Moving
  them into `ST.plans` maps (like `in`) would fix it; needs a migration of existing values.
- No recorded Hevy API reply (routines + folders) in test/fixtures: `parseHevyRoutines` has no real-data
  test. Recording one is ⌚ Import's; the folder filing itself is tested from `draftToPlan` on.
- Drag was tested with a mouse pointer in Chromium, not with a finger on iOS: the owner checks it on the phone.
- Rows from training.md still open and untouched here: V19, V20, V21, V12.
- For 🎨/🧩 (shell.js, every sheet): the sheet's ✕ is 36×36, a sheet does not take focus when it opens and
  Escape does not close it. Measured on the new sheets, 7 Dec; contrast, names and other taps were clean.

## Pitfalls
- A new way to switch a plan on must go through `planSwitch({go, off})`, and the write through
  `activateMeso` — setting `m.active=true` by hand leaves no record and `normalizePlans` undoes it at boot.
- The form draft watches `#pf_form`, not `#view`: a root that outlives its screen keeps other screens' fields.
- Tests list folder names as digits ('2027') in sweep.js / layout-lint: a word would fail ui-uk or ui-en.
- "By name" sorts by the name as shown (`planGroups(m=>tr(m.name))`): library names are stored in Ukrainian.
- Colour tiles: the icon ink is darkened on the light theme (`--pl-ink`) to keep 3:1 on its own tint.
- The switch sheet's actions are `position:sticky` on the sheet's bottom edge (.pswacts): on 320×568 the facts
  scroll under them. test/plan-switch.test.js section G holds it; do not move the buttons back into the flow.

## Key files
- domain/plan-folders.js, domain/plan-status.js, domain/plan-list.js, domain/meso.js (activateMeso, runLeft)
- ui/screen-plans.js, ui/plan-sheet.js, ui/plan-switch.js, ui/plan-drag.js; entry points in ui/screen-train.js (beginDay `off`,
  startRepeat), ui/screen-onboard.js (runStart → runStartNow), ui/screen-meso.js (delMeso, planState dir)
- data/strings/plans.js; data/sync.js (SYNC_FIELDS, normalizePlans in syncApply); data/program-import.js (from/dirName)
- test/plan-folders.test.js, test/plan-switch.test.js, test/plans.test.js, test/plan-pause.test.js

## Agreements
- 🧠 Self-learning: `planCutShort(m)` marks a block left or closed by hand. Only the mark; learn-obs.js is
  untouched and already skips an unfinished block's length and a week ended with days missing (m.skip).
- 🛡 sync.js: two additions only (SYNC_FIELDS paths, the normalizePlans call). 🎨 kit.js: `uiRow({attr})`;
  icons.js: `folder`. ⌚ program-import.js: `from` on the draft, `dirName` on the plan.
