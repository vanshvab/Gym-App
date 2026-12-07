# Handoff — 🧩 Interface, bugs, saving

Zone: shared state and persistence, login, the screens nobody else owns. Written for whoever picks this zone up next.
Read CLAUDE.md first; this only adds what is not in it.

## Where it stands

- **Everything typed is kept (table row 72, P0) — done for measurements.** `core/drafts.js` holds the records
  (`ST.forms`), `ui/form-draft.js` is the one implementation, `ui/screen-body.js` is the first form on it.
  `test/form-draft.test.js` types, hides the page, reloads for real, reopens the form; four defects put back fail it.
- **Muscle distribution radar — done.** `domain/distribution.js` + `ui/radar.js`, wired into the weekly report and
  built to be reused by the monthly one. `test/distribution.test.js` (real Hevy export, 8 mutations) and
  `test/screen-radar.test.js`.
- **P0 phase rate (asked four times) — done.** Decisions are defended on every sync path, not only on a merge, and
  `ST.phlog` records who touched the phase and when.
- **Design audit D13, V4 — closed.** V4's root cause: a Save button's held space was `display:block` while the
  button itself is `inline-flex`, six pixels shorter, so the sheet's CONTENT grew on the first character.

## Open, in the order Ivan set

1. **Share card** — one shared function that turns a card (radar, summary, records) into an image to send. No body
   weight and no photos by default.
2. **Monthly report** — built on 🤖's shared kit pieces (period picker, period summary with delta); do not write your
   own. Plus: month calendar with training days and the week streak (tap a day → that workout), top exercises, a
   Main Muscle Groups table with half sets for indirect work and collapse/"see N more", records of the month, and for
   every number what it means for growth.
3. **Drafts for the rest of the forms (row 72 continues)** — food, new exercise, profile, anything with typing. One
   line each: `uiFormDraft(id, root)` after it is drawn, `uiFormDone(id)` on save, `uiFormDef(id, …)` once.
4. **Code audit C3, C5, C6** — the leftover inline exercise-list search, the macro table copied four times, the
   service worker caching 404s and one-time-code URLs.

## Pitfalls that cost time here

- **A read must not write.** `test/reads-dont-write.test.js` draws every screen and popup and fails if the stored
  state moves. A draft is written by typing and by the page being hidden — never by a form being drawn.
- **A push REPLACES the account's copy.** Any rule that protects a decision has to run on the push path too
  (`syncGuardPush`), not only in `syncMerge`. This is what made the phase rate come back four times.
- **Three tests flake under the parallel runner** and have blocked pushes repeatedly: `test/net-safe.test.js`
  ("the service worker is in control"), `test/food-label-flow.test.js`, and `test/keyboard-steady.test.js`
  ("activity · 13 · en: typing moved … 343 → 341.5", a sub-pixel). All three pass on their own. None are this
  zone's files — `net-safe` is 🛡, `food-label-flow` is 🍽, `keyboard-steady` is 🎨. Between them and the empty
  push lock, a one-line change took five ship runs this morning.
- **`scripts/ship.conf` has `lock_branch=` empty**, so pushes race; mine lost twenty times in a row once. It can only
  be switched on after Cloudflare Workers Builds is set not to build non-production branches.
- **`CONTROLS` in `test/state-persists.test.js` conflicts on every parallel push** — the list merge driver does not
  cover that table. Resolve by keeping both rows.
- Ukrainian strings are checked for masculine forms addressed at the reader (`test/gender.test.js`): "зупинився",
  "ти ввів" fail. Keys built at runtime (`t('a.b.'+k)`) need a family entry in `test/strings.test.js`.

## Key files

`core/store.js` (save, blank), `core/drafts.js`, `data/sync.js` (SYNC_SKIP, SYNC_FIELDS, SYNC_DECISIONS),
`ui/form-draft.js`, `ui/kit.js`, `ui/screen-search.js`, `domain/distribution.js`, `ui/radar.js`,
`ui/screen-weekly.js`, `ui/screen-body.js` (shared with 📸).

## Agreed with other chats

- 🤖 builds the shared period picker and period summary; this zone builds the monthly report on them.
- 📸 owns `ui/screen-bphoto.js` and the camera; the measurement sheet in `ui/screen-body.js` was touched here only
  for the draft layer.
- 🎨 owns the sheet height with the keyboard up (K2, V3, V21) and the kit's primitives.
- Recheck N2 is closed in `ui/radar.js` by another chat, but its axis names still render at **9.9 px on an iPhone
  SE** (the card gives the chart ~256 px for a 304-unit viewBox). Its owner was told; not fixed here to avoid
  rewriting another chat's commit.
