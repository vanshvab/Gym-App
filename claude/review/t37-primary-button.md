# Review request: T37 first run, the primary button redone (12 Dec)

From 🎨C. For Design Lead 2 (3ba0a5ee), then QA (fc35d0f6). Do not show it to Ivan until both have passed it.

## Why
Ivan (12 Dec, 00:05): the main button "works badly". Between steps it morphed between a wide pill and a round arrow and back. It changed size, shape and position, so it read as a glitch.

## What changed (`ui/screen-onboard-new.js`, behind `ST.settings.obNew`)
- **One primary button:**
  - it is the kit's `uiBtn(...,'primary')`, full width in the kit's bottom bar (`uiScreen` bar, safe area);
  - it has the same place and size on all 8 steps;
  - only its label changes: Continue / Show my plan (body step) / Start (welcome and plan);
  - no morph.
- **Disabled state:** the kit's own disabled style (same shape, opacity .4). Used on sports, goal and level until something is chosen.
- «Skip all» moved from the bar to the welcome header, where «Skip» sits on every question. The bar holds one button everywhere.
- **Step transition:** as in the transitions handoff (pages):
  - forward from the right, Back from the left;
  - 260 ms, `cubic-bezier(.22,.8,.3,1)`;
  - only `transform` + `opacity` (compositor);
  - it starts at 40% opacity, so a frame is never empty;
  - with reduce-motion it only fades, 160 ms.

## How it was checked
- `test/onboard-new.test.js`, 11 checks green:
  - the button's rect on all 8 steps equals welcome's, full width;
  - the first frame of a new step has opacity ≥ 0.4;
  - with reduce-motion no slide;
  - reload, Back, Skip, flag off.
- Mutations go red: opacity 0, reduce-motion ignored, an extra button in the bar, no `flex` on the button.
- The whole flow by real taps on SE / 13 / Pro Max × en/uk: the button's rect was sampled every frame → exactly 1 rect on each device, 0 page errors.
- Drawing one step at 4× CPU: 11–29 ms (median).
- The layout-lint and a11y-lint rules on 13 states × 3 iPhones × uk/en (+ keyboard), dark/light: 0 violations of my own. The one left is the shared `sheetclose` 1×1, which real layout-lint does not check on sheets.

## How to look yourself (live, once `ship.sh` has pushed; the hash will be in the commit "T37 first run: one primary button")
On a **test** account (answers go into the real profile), iPhone or DevTools iPhone 13:
`ST.settings.obNew=true; ST.onboard={done:false,at:'welcome'}; save(); render()`
Walk: Start → pick sports → Continue → goal (the (i) sheet, Choose) → level → place (open a group, strike something out) → week → body (keyboard) → Show my plan → plan → Back, Back.

## Checklist for the review (rule 16)
- [ ] The button does not move, resize or change shape on any step, including during transitions.
- [ ] The disabled state reads as disabled, not broken (dark and light).
- [ ] No empty frame between steps; the direction is right for forward and Back.
- [ ] Reduce-motion: fade only.
- [ ] Keyboard on the body step: the bar stands on the keyboard and nothing hides.
- [ ] No lag on a real iPhone.

Screens and video are ready in the 🎨C chat (en, iPhone 13, dark+light). I send them to the coordinator after the review passes.
