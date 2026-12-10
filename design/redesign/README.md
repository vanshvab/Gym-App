# Redesign concept — first pass (10 Dec 2026)

What Ivan was shown as the first visual of the redesign in `docs/redesign/`. It is a concept, not app code:
nothing here is loaded by the app, and nothing in `public/` was changed to make it.

- `screens/` — what Ivan saw: sheets A–E (three phone screens each, first screenful; iPhone 13, dark, one light),
  sheets 1–6 "was / now" (every screen at full length, the current app beside the redesign, so each kept block can
  be found in its new place), and the new Recipes mode of Food.
- `prototype/inject.js` — a throwaway overlay for the running app. It replaces `renderTabs` and `viewFor` in the
  page so the app draws the new shell: five tabs with labels, the mode switch, Health as a composition, the
  endurance modes and the Analytics modes. Every existing block is drawn by its own function, unchanged;
  the new blocks reuse the classes of the cards named as their models in `docs/redesign/ia.md`.
- `prototype/seed.js` — demonstration data for the pictures (food days, a diet phase, measurements, recovery
  days, activities): the fixture lifter has sessions and weigh-ins only.
- `prototype/full.js` then `prototype/pairs.js` — the full-length "was / now" sheets: the app as it is, then the
  same app with the overlay, side by side. Output goes to `prototype/full/` and `prototype/pairs/`.
- `prototype/shoot.js` — boots the app through `test/probe.js` with the demo lifter, seeds demonstration
  recovery days and activities (the fixture has none), injects the overlay and takes the screenshots into
  `prototype/out/`. Run: `node design/redesign/prototype/shoot.js` (optionally a name filter, e.g. `sport`).

Known limits of the concept, for whoever takes task T00 on:
- Numbers on the new blocks (load, form, plan of the week, thresholds, the start) are invented for the picture.
  In the app they come from `domain/` only (`docs/redesign/flows.md`, section 7).
- The tab bar is drawn with a solid background and labels by a style override; the real one is the kit's job (T01).
- The six-item switch in Analytics scrolls sideways on a phone; whether that or icons — Q12 in `decisions.md`.
- The moved blocks (history strip in Gym, the 12-week chart in Analytics · Gym) are placed by moving DOM nodes
  after the draw. The real move is a change of the composing `view*` function (`docs/redesign/architecture.md`, 3).
- Activity rows still show emoji; the mannequin-style sport icons are task T20.

## Distribution radar (Ivan, 10 Dec)

- `screens/8-radar-dark.png`, `8-radar-light.png` — the radar as the second style of the picture in the weekly volume
  card of Analytics · Gym: the Body · Radar switch, the period, the period before as a grey shape, the growth zone,
  one sentence of verdict and four totals with their change. `8-radar-body-view-dark.png` is the same card on Body.
  Brief: `docs/redesign/improve.md` §8; task T35.
- `prototype/radar.js` draws it (`node radar.js` from `prototype/`, writes `radar/`). Positions and states come from
  the app's own `distShape()`; the sets per muscle and the four totals are picked by hand for the picture.

## First run (Ivan, 10 Dec)

Everything is in `prototype/onboarding/`. The spec is `docs/redesign/onboarding.md`; tasks T36–T44.

- `flow.js` — which questions are asked and what the answers decide. `node walk.js` walks every combination of answers
  and twenty named people (`--md` prints them as a table).
- `week.js` — a week built from sessions per sport, one to three a day, by rules with their sources in the header.
  `node walk-week.js` builds 6,384 weeks and holds each against the rules.
- `stations.js` — what stands in a place to train, and what each movement of the catalogue needs.
  `node check-stations.js` runs it over the real `public/js/domain/catalog.js` (`--list` prints what each station unlocks).
- `proto.head.html` + `proto.body.html` + `build.py` — the clickable page (the app's tokens and fonts, the three logic
  files and the catalogue's names inlined); published at https://claude.ai/artifact/UVBvdx8ikPjrocWNrx6P1K.
  `python3 build.py && node shots.js` rebuilds it and takes the screens.
- `prototype/onboarding/focus-table.js` — what an emphasis of one zone or two does to the week (sets, visits, the
  week's total) for 2–6 days, and which pairs go together, computed by booting the app's own program logic; one zone
  through it is checked to be the app's own week. `build.py` inlines it, so the numbers and the refusals on the plan
  are never typed. `shots-focus2.js` and `shots-style.js` take `screens/9-onboarding-j…l`.
- `prototype/program-format/` — someone else's program, as written: `read-pdf.py` reads its tables cell by cell,
  `format.js` is the shape that holds blocks, weeks, two effort targets, last-set techniques, authored substitutions
  and choice slots, and answers whether the app's mesocycle can carry it; `check.js` proves it on real programs
  (which are not in the repository) with the app's own exercise matcher. `docs/redesign/program-import.md`.
- `prototype/onboarding/zone-reach.js` — which zones each kind of place can carry, from the real catalogue and the
  stations (`docs/redesign/program-builder.md`, 4.1).
- `screens/9-onboarding-a…d` — goal and level; place and week; four plans; the same in the light theme.
  `9-onboarding-e…` — the screens reworked after Ivan's comments on the prototype: welcome, what the gym lacks,
  free days, body data with its info sheet.

## T00 + T06 — navigation, endurance screens, "was / now" (🎨, 10 Dec)

The running app with an overlay (`prototype/inject.js` for T00, `prototype/improve.js` for T06, styles in
`prototype/proto.css`); the app's code is not changed. Every designed block is drawn by its own function.
Published for Ivan: https://claude.ai/artifact/PKXiNtfL4hoEibyLE9nT8a

Rebuild (from `prototype/`, each boots the app through `test/probe.js` on `seed.js`):

    node shoot2.js [name-filter]   screenshots -> out2/*.png + out2/index.json (screens.js: the list and the setup)
    node taps.js                   the 23 daily scenarios of flows.md §2, tapped for real -> out2/taps.json
    node blocks.js                 every moved block, live app vs new place, element by element -> out2/blocks.json
    node lint.js [--live] [name]   the app's own layout-lint and a11y-lint over the overlay (or the live app)
    python3 -I gallery.py          the review page -> out2/gallery/ (img/ locally, pack/ for the published page)

Results of 10 Dec: blocks 48 of 52 identical (the other 4 are the 12-week chart without the Weight mode, R3);
taps 23 of 23 within flows.md; lint: no new violation in new blocks. The kept blocks' own lint findings (recovery
rows, body cards) exist in the live app on the same data — the app's lint fixture has no watch or food week, so
its baseline never sees them.

Placeholders on purpose: load / fitness / fatigue / form, plan, zones, records, races and gear figures (computed in
stages 2–7); sport marks are emoji until T20; §1 band of the norm uses ±10 % (sleep ±30 min) until T18 returns the
edges; §2's two figures are read off the finding's sentence until T18 returns them as fields.
