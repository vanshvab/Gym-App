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
First item after the Sunday 16:00 reset, together with the two P0s already waiting (shake on scroll, stuck blur). Owner 🎨B (fe8dc807) with Design Lead 2 (3ba0a5ee) review; 🧩 if the redraw source is in app.js/render.
