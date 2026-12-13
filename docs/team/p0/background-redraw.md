<!-- Copied from the claude.ai project doc `claude/qa/bug-2026-12-13-background-redraw.md` on 13 Dec 2026. Open P0; from the move to Claude Code on, this file in the repo is the source of truth. -->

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
