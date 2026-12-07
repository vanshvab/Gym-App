# Handoff — 🏋 Programs & folders (My programs, folders, plan states, switching)

State on 2026-12-07. Continues claude/handoff/training.md for everything about the list of plans.

## Built in this chat
- "My programs" screen (`plans`): folders (make, rename, delete without losing plans, order, fold), a plan's
  state as a badge (Active / Unfinished + "stopped at week 3 of 6 · 12 Dec" / Finished), archive row.
  The way in is the first row of the Training tab (`plansEntry`), also with no plan on and on "What do we train?".
- Folder name is a screen of its own (`planFolder`, kit field, Save only after a change, form draft `pf:*`).
- Switching asks first (`planSwitch`, ui/plan-switch.js) on every way a plan goes on: Continue, library,
  builder, import, Start over, "Repeat program". Three outcomes of `planLeaveCheck`: free / stop / finish.
- One workout off plan: a session with `mesoId:null`, `week:0`, `off:{from,day}`; moves no block.
- Coming back (`planReturnAdvice`): ≤10 days go, 11–14 repeat last week advised, >14 new block advised.
- Hevy import: the plan keeps the Hevy folder's name and lands in a folder "Hevy" (`dirName` on the plan state).

## Data
- `ST.plans = {fname, ford, fshut, in}` — four flat maps, each value stamped by SYNC_FIELDS. A folder exists
  while `fname[id]` is non-empty; deleting writes `''`. Reads: `plansRead()`; writes: `plansEdit()`.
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
- Off-plan workout takes the source plan's current week targets (RIR of that week). If the owner wants a
  flat moderate target instead, it is one line in `planOffOf`.
- Rows from training.md still open and untouched here: V19, V20, V21, V12.
- For 🎨/🧩 (shell.js, every sheet): the sheet's ✕ is 36×36, a sheet does not take focus when it opens and
  Escape does not close it. Measured on the new sheets, 7 Dec; contrast, names and other taps were clean.

## Pitfalls
- A new way to switch a plan on must go through `planSwitch({go, off})`, and the write through
  `activateMeso` — setting `m.active=true` by hand leaves no record and `normalizePlans` undoes it at boot.
- `normalizePlans` rewrites a losing 'on' record as left at the winner's `at` — deterministic on purpose.
- The form draft watches `#pf_form`, not `#view`: a root that outlives its screen keeps other screens' fields.
- Tests list folder names as digits ('2027') in sweep.js / layout-lint: a word would fail ui-uk or ui-en.
- The switch sheet's actions are `position:sticky` on the sheet's bottom edge (.pswacts): on 320×568 the facts
  scroll under them. test/plan-switch.test.js section G holds it; do not move the buttons back into the flow.
- strings.test: every t() key literal — no `t(cond?'a':'b')`.
- flow.test.js reads the plans on the `plans` screen now ("Мої програми" row on `how`).
- Two-device tests (plan-folders, plan-switch) merge in the page with syncCombine + syncApply and move the
  clock with page.clock.setFixedTime; `SYNCBASE=syncFlat(ST)` after loading a device's state.

## Key files
- domain/plan-folders.js, domain/plan-status.js, domain/plan-list.js, domain/meso.js (activateMeso, runLeft)
- ui/screen-plans.js, ui/plan-sheet.js, ui/plan-switch.js; entry points in ui/screen-train.js (beginDay `off`,
  startRepeat), ui/screen-onboard.js (runStart → runStartNow), ui/screen-meso.js (delMeso, planState dir)
- data/strings/plans.js; data/sync.js (SYNC_FIELDS, normalizePlans in syncApply); data/program-import.js (from/dirName)
- test/plan-folders.test.js, test/plan-switch.test.js, test/plans.test.js, test/plan-pause.test.js

## Agreements
- 🧠 Self-learning: `planCutShort(m)` marks a block left or closed by hand. Only the mark; learn-obs.js is
  untouched and already skips an unfinished block's length and a week ended with days missing (m.skip).
- 🛡 sync.js: two additions only (SYNC_FIELDS paths, the normalizePlans call). 🎨 kit.js: `uiRow({attr})`;
  icons.js: `folder`. ⌚ program-import.js: `from` on the draft, `dirName` on the plan.
