# Interface and state — handoff

## State (14 Dec)

- The new design is everyone's design (Ivan, 14 Dec: «Він вже має бути у всіх»).
  - `ndOn()` (`ui/tabs.js`, design zone — one line, agreed with the coordinator) reads a missing
    `settings.newDesign` as ON; only a stored `false` is the classic app.
  - A `false` stored while the design was opt-in is moved once by `ndMoveAll()` (`app.js`):
    `newDesign=true`, `newDesignAll=1`, through `save()`. Both are plain settings, so `data/sync.js`
    stamps them per field and the move wins the merge over an account's older `false`. Nothing is deleted.
  - Where it runs: on window `load` when signed out (after the sync baseline, so the move is stamped),
    and at the end of `syncApply()` (`data/sync.js`, tech zone — one line beside the other arrival
    normalizers) when signed in, so a newer `false` chosen on another device arrives first and is kept.
  - `setNdS()` (Settings › App switch) writes `newDesignAll=1` with every tap: a person's answer after
    the move is never moved again.
- The switch stays (nothing goes). Label: "New design (beta)" → "New design" / «Новий дизайн»
  (Ivan, 14 Dec: «Це вже не бета»); rename in `test/ui-inventory.renames.json`.

## Decisions

- Old-design tests set `newDesign:false` at runtime after boot; the move only runs on load and on a
  sync arrival, so a test that reloads or syncs with the classic design also sets `newDesignAll:1`.
- Regression: `test/new-design-everyone.test.js` (fails with the old `ndOn()`, and without the move).

## Open

- An offline signed-in device with a legacy `false` stays classic until its first successful pull.
