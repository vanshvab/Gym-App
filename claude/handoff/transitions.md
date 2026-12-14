# Handoff: 🎨E Page transitions (11–12 Dec 2026) — under Design Director fdc55682

Rule 0: English first. No new UI strings in this work.

## State
- In main: **388de0d** (v470), through the merge queue (full suite 289/289 green twice). Live overhuman.app not checked from this chat (no web access to it) — coordinator checks.
- ui/transition.js is the one implementation; render() (app.js) calls ntBegin → ntRelease → ntPlay. Old pushIn/popIn/tabIn CSS removed.
- Tab: new page from the side the pill moves to (±100%), old drifts ∓30% and fades, 260 ms cubic-bezier(.22,.8,.3,1). Push: from the right; pop (Back, browser back): old leaves right (ghost z 25, above header), page returns from −30%. Reduce-motion: new page fades 160 ms only.
- Pill spring (tabs.js, 460 ms) starts in the same task; not retimed (Director's file).

## Decisions (and why)
- Not View Transitions: render() is synchronous; VT snapshots sit above the glass tab bar, so backdrop-filter blurs nothing during the slide.
- Old page = the old `main` element turned into a fixed viewport layer (`main.nt-ghost`), only on-screen children kept, each pinned absolute at its measured rect, margin 0 (sibling rules change). Nodes are not moved → no restyle, strips keep scroll, chart bars do not regrow. New page = fresh `main#view` inserted before it (keeps `.appbar.hide+main`, getElementById finds new first). DESKVIEW re-observed.
- Header (.appbar) copy goes with the old page; live header animates with the new one.
- While sliding, the ghost loses ids not named in CSS, onclick and has-bar (kitFit and workout bar read the document); PADEL in it → padClose().
- Only person moves slide: render inside click/touchend/pointerup/keydown/keyup/popstate/submit/change (window.event). Code navigations appear instantly and end a running slide. Keeps the ~280 tests that render from page.evaluate unaffected.
- Cleanup is timed by the ghost's own animation (the new page's element can be redrawn mid-slide, e.g. search).

## Tests
- test/nav-motion.test.js (20 checks, en+uk). Freeze frames with commitStyles+cancel — a paused compositor animation screenshots a later frame. Mutations dir/head/pin/finish/calm/quiet/hand all red.

## Cost (4× CPU, lifter seed, tap → next frame, median)
food 67→84, health 37→43, me 29→45, prog 121→154 (prog already over 100 before), train 51→70 ms. perf-budget.test.js still green (it renders without events, so it does not include motion). ⚡ may want a motion-inclusive budget.

## Open / risks
- Search (.srch) and chat (.chatv) animate their own fixed layer; if redrawn mid-slide they appear without the slide.
- Fixed bars inside #view other than these (fselbar, numbar) are not compensated (not open at arrival in practice).
- Not checked on a real iPhone (Safari).
- Pull-down sheet close, deep links and onboarding: no slide by design.
- Queue bug for 🛡 (seen 12 Dec): a batch was "blocked: main itself fails test/sync-integrity.test.js" — that file did not exist on main (it came with a ticket); ship-queue.js treats a missing test at prefix 0 as red and blames main.

Key files: public/js/ui/transition.js, public/js/app.js (render), public/index.html (script line), test/nav-motion.test.js.
