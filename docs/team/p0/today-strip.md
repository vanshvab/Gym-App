<!-- Copied from the claude.ai project doc `claude/qa/bug-2026-12-12-today-strip.md` on 13 Dec 2026. Open P0; from the move to Claude Code on, this file in the repo is the source of truth. -->

**Status: CLOSED, 21 Dec 2026** (re-checked against origin/main 3727e48dc).

- **The jump, at the root**: the strip has an id and is kept by it on any redraw of the same screen (ff88e1475); a background redraw no longer rebuilds an unchanged node at all (54f48d2e0, `docs/team/p0/background-redraw.md`). Tests: `test/day-strip-weight.test.js` "a redraw nobody tapped for … leaves the strip on the card it was on" (SE/13/Pro Max, en+uk); `test/background-steady.test.js` (sync and timers for 15 s, strip offset unchanged); `test/today-strip-steady.test.js` (21 Dec): after the theme or the language is changed in Settings the strip shows the tile it was swiped to. Mutation: `keepX` taken out of `render()` makes every theme and language check red.
- **No jank**: no scroll handler on the strip, native scroll-snap (`day-strip-weight`); `today-strip-steady`: a real finger swipe at 4× CPU moves the strip with 0 layouts and 0 style recalculations while the finger moves (a scroll handler that writes a style makes it red: 1 layout, 65–76 recalcs). Frame rate on a real iPhone is not measured here: headless Chrome has no display refresh.
- **Every tile names itself**: Ivan replaced the card design with variant C (7b0db30e2, 20 Dec, «мені подобається варіант C») and its spacing (87be45d24, «Та, мені подобається. Стало краще.»): each tile is one button with its word and one line; the weight tile says "Weight" / «Вага» with the last weight and its date or the change since, a tap focuses the weight field; taps ≥ 44 px (`day-strip-weight`).
- **Layout with Ivan**: the before/after pictures went to Ivan in the variant rounds above; the 10 s capture of swiping with a sync firing was made on 21 Dec and handed to the coordinator to show him.
- **Tests**: regression on a background redraw while scrolled (`day-strip-weight`, added with ff88e1475), scroll work per frame (`today-strip-steady`), layout-lint on the strip (`.hstrip` is in `HSCROLL`, no baseline lines), en+uk.


# P0 — Health · Today strip (Ivan, 12 Dec 12:17, iPhone screen recording, en)

Commit in main: **2690bcb** (05:20, 🎨B fe8dc807: "Health: the Today strip is one low sideways strip of cards…").

## What Ivan saw (18 s recording, frames checked by the coordinator)
1. **Jumps back by itself.** He swipes to "Not logged today" / "Check-in", and within ~1 s the strip is back at the first card (Upper Light). Happens repeatedly (frames 4→8, 10→13, 15→17). Same class as the volume-chart bug fixed in f677224 (a background redraw — renderBg / sync / timer — redraws the strip and its scrollLeft returns to 0).
2. **Lags / stutters** while swiping.
3. **Not convenient:** cards are cut at both edges (the calorie figure and "Check" half-visible), you see ~1.5 cards; the strip looks like a broken list, not a designed control.
4. **Where to add weight is not clear:** the weight card says "Not logged today · Log" with a small scale icon — the word "Weight" is nowhere; the button does not say what it logs.

## Required fix (Definition of Done)
- Root cause of the jump, not a patch: the strip keeps its scroll across every redraw (sync, background render, timers, theme/lang change) — keep scrollLeft by key like VCKEEP, or do not redraw an unchanged strip at all.
- No jank: no layout or style work per scroll frame; scroll-snap native; 60 fps at 4× CPU on iPhone 13 profile.
- Weight card: title **"Weight"** (uk «Вага»), main figure = today's weight or last weight + date, action **"Log weight"** (uk «Додати вагу»), 44 px tap target. Same pattern for every card: title (what), figure, one action that names itself.
- Re-think the layout with Design Lead (rule 16): if a sideways strip cannot show what matters without cutting, use the compact 2×2 grid instead. Show Ivan before/after screenshots (SE/13/Pro Max, dark/light, en/uk) and a 10 s screen capture of swiping with a background sync firing.
- Tests: regression test that fires a background redraw while the strip is scrolled and expects the same card in view (red on 2690bcb); per-frame scroll stability; layout-lint on the strip; en+uk.

## Order
First item after the Sunday 16:00 reset, together with the two P0s already waiting (shake on scroll, stuck blur). Owner 🎨B with Design Lead review; 🧩 if the redraw source is in app.js/render. The root cause is shared with docs/team/p0/background-redraw.md.
