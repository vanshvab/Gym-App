<!-- Copied from the claude.ai project doc `claude/qa/bug-2026-12-13-background-redraw.md` on 13 Dec 2026. Open P0; from the move to Claude Code on, this file in the repo is the source of truth. -->

**Status: CLOSED, 21 Dec 2026** (re-checked against origin/main 3727e48dc; every point below with the commit and the test that fails on the defect).

1. **Trigger, traced** (54f48d2e0, 13 Dec; written down in the header of `test/background-steady.test.js`): a loop in the sync, not a timer. `syncPushShrinks` stopped a push that would shorten a history this device remembered holding; when the remembered count could never be met again (the records gone from the account too), every push found the same gap, fetched the account's copy, called `renderBg` (then a full rebuild of `#view`) and pushed, which scheduled the next push 4 s later: a full rebuild every ~4.4 s for as long as the app was open.
2. **Root fix** (54f48d2e0): `data/sync.js` lowers the remembered counts to what exists once the account's copy is merged, and redraws after a pull, a 409 or that fix-up only when what the screen shows changed (`syncShown`); `app.js` `viewPut`/`viewMorph`: a background redraw puts in only the nodes whose markup changed, so a picture, a strip's offset and an opened section keep their DOM. "Day by day" open/closed is `viewOf('food.wrDet')`; a strip's sideways offset is kept by id on any redraw of the same screen (`keepX` in `render()`).
3. **Global invariant test**: `test/background-steady.test.js`, iPhone SE and 13, en and uk, Health, Sport, Food, Analytics, More and Body (three real photos): 15 s of real time on each screen with every timer running, the traced trigger armed and another device's revision merged in: no node made anew (no picture fetched again), no strip moved, no opened section closed, layout shift 0, the account asked at most twice (once for the trigger, once for the pull), no redraw at all; plus one `renderBg` with nothing changed keeps every node, and after a weigh-in arrives only its part is new. Red on main before 54f48d2e0 (26 failures, its commit). Mutation-checked again on 21 Dec, each red: morph off (48 failures), the count not lowered (20), the pull redrawing without a change (20), a timer calling `render()` (50).
4. **Screen parts**: Today strip ff88e1475 (id on the strip, kept across a redraw), then variant C 7b0db30e2 and 87be45d24 (Ivan's pick, 20 Dec); Day by day kept in `viewOf('food.wrDet')`. Neither patches the redraw.
5. **Captures**: made on 21 Dec (before = a9cf4f8b2, the commit before the root fix; after = main 3727e48dc), Health → Today with two swipes, Food → week with Day by day open, Body → Photo, 10 s each while the sync fires; handed to the coordinator to show Ivan. In the before clip the three photos are made anew at 4.8 s (counted in the page); the strip and Day by day already held there, fixed by point 4 before the root fix.


# P0 — a background redraw every few seconds destroys screen state (coordinator, 13 Dec 16:40)

Ivan sent four iPhone recordings (en). Coordinator checked them frame by frame (15 fps diff):

| Recording | Screen | Symptom |
|---|---|---|
| 12 Dec 12:17 | Health · Today strip | jumps back to the first card ~1 s after a swipe, 3× in 18 s |
| 11 Dec 23:55 | Food · week card | "Day by day" opens and then closes by itself; page jumps |
| 12 Dec 12:21 | Health · Body · Photo | the three photos go blank for one frame and reload — at 2.1 s and 6.5 s (every ~4.4 s) — "мигає все" |
| 12 Dec 00:09 | Sport (pinned segmented switch) | the switch moves while scrolling — separate P0 (Design Lead 2, 7a43a0c) |

**One root cause (hypothesis to confirm with a trace):** something redraws the whole screen on a timer (~4.4 s) or on every sync tick, rebuilding DOM nodes. That (a) resets scroll positions (Today strip), (b) resets open/closed state kept only in the DOM (Day by day), (c) re-creates <img> nodes so photos reload and blink.

**Owner of the root fix:** ⚡ perf — it already fixed the same class in the volume chart (f677224). Files in app.js / render layer belong to 🧩; ⚡ coordinates with 🧩 and the Tech Lead, minimal change, explained in the commit.

**Definition of Done:**
1. Find the exact trigger (timer / sync / visibility / clock tick) with a trace; write it down.
2. Fix at the root: a background redraw happens only when the data it shows changed, and never rebuilds an unchanged node (images, scrollers, disclosures keep their DOM / state). UI state (open/closed, scroll offsets) lives in view state (viewOf/viewSet).
3. Global invariant test across all tabs (en + uk, SE/13): with a background sync and the timer firing for 15 s — no <img> is re-created, no scroller's scrollLeft/scrollTop changes, no disclosure toggles, no layout shift. Red on current main, green after; mutation-checked.
4. 🎨B (Today strip) and 🎨D (Day by day) fix only their screen-specific parts on top of this; they do not each patch the redraw.
5. 10 s capture for Ivan of Health → Today, Food → week, Body → Photo while a sync fires, before/after.
