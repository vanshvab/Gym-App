# 🎨C — T37 first run (onboarding) — handoff (12 Dec, ~04:00, stop at 98 % of the weekly limit)

Owner: 🎨C (Opus). Lead: 🎨 Design Director. Rule 0: English first.

## State
- In main and live: 8c228eb (concept behind `ST.settings.obNew`) and 5c7c9b1 (the morphing button; Ivan rejected it 12 Dec 00:05).
- **Redo «one primary button» — commit 967493d, NOT in main.** Tests green; it is in the new merge queue as **ticket #11**.
  - At stop: holder `vm:17059` has held the queue ~85 min; tickets #3–#10 have not moved; main got only 0358403 and c944f10 after b2986e8. Looks like a stuck holder → 🛡.
  - The ship.sh process in the 🎨C chat will most likely be stopped after the chat ends, and the ticket will then be left without its owner.
  - Clone with the commit: `/home/claude/gym-app` in the 🎨C chat (the environment has already restarted once; the files survived). Log: `/home/claude/qa/ship8.log`.
- After the reset:
  1. `git log origin/main | grep "one primary button"`. If it is not there:
  2. `scripts/ship.sh status`; if #11 hangs without its owner, `node scripts/ship-queue.js cancel 11`;
  3. from the clone, `git fetch && git rebase origin/main`, then `scripts/ship.sh "T37 first run: one primary button" public/js/ui/screen-onboard-new.js` (the commit is already made, ship.sh pushes it).
  4. If the clone is gone, recreate it from the description below (the commit message describes everything).
- Earlier attempts: 285/285 green. One fail was `tr-engine` (a timing test under load, not my file). Then a GitHub 503, the old lock and an environment restart.

## What 967493d changes (only `screen-onboard-new.js`, `index.html` .obn CSS, `strings/onboard.js` next→Continue, `test/onboard-new.test.js`)
- The FLIP morph is removed. The primary button is the kit's `uiBtn(...,'primary obn-cta')`, full width in the kit's bottom bar, on all 8 steps. Only the label changes: Start / Continue / Show my plan / Start. Disabled is the kit's dimmed state.
- «Skip all» moved from the bar into the welcome header (like «Skip» on questions).
- Step transition `obnEnter(dir)`, as in the transitions handoff:
  - forward from the right, Back from the left;
  - 260 ms, `cubic-bezier(.22,.8,.3,1)`, transform + opacity;
  - starts at opacity .4 (never an empty frame);
  - reduce-motion: fade 160 ms.
- Checks:
  - `onboard-new` 11/11: the button rect is the same on 8 steps and full width; the first frame ≥ .4; reduce-motion has no slide. 4 mutations go red.
  - Real taps through the whole flow on SE/13/Pro Max × en/uk: 1 button rect in every frame.
  - Drawing one step at 4× CPU: 11–29 ms.
  - Lint on 13 states: 0 violations of my own.

## After it is in main
1. Review: Design Lead 2 (3ba0a5ee) → QA (fc35d0f6) using `claude/review/t37-primary-button.md` (checklist + how to turn it on live).
2. Only after both pass: screens + video to the coordinator.
   - `/home/claude/qa/obn/OVERHUMAN-T37-{dark,light}-{1,2,3}.jpg` (new version) and `/home/claude/qa/obnvid/OVERHUMAN-T37-flow.mp4`.
   - Recreate with `/home/claude/qa/obn-shots.js` / `obn-video.js` (they boot `test/probe.js` with `ST.settings.obNew=true`).
3. When the transitions module (🎨E, ticket #7) lands, it may be worth moving `obnEnter` onto its `ntPlay`. That needs the Director's decision.

## For the Design Director / 🧩 stage 2 (unchanged)
- The kit primitives `obnPick` / `obnFold` / `obnStep` / `obnDays` are proposals for `kit.js`.
- Stage 2 (🧩):
  - switching on the new flow;
  - «Start» → phase (T39), program (T38);
  - `SYNC_FIELDS` for nested `profile.level/week/gym.place/event`;
  - screens in `sweep.js` / ui-inventory;
  - state-persists rows (`obn.fold`).
