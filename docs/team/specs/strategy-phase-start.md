<!-- Copied from the claude.ai project doc `claude/qa/bug-2026-12-13-strategy-phase-start.md` on 13 Dec 2026. From the move to Claude Code on, this file in the repo is the source of truth. -->

# Food → Strategy → Duration: layout + future start (Ivan, 13 Dec 18:04, iPhone, uk, light)

Owner: 🎨D (Food screens) for layout; phase logic in domain/diet.js / nutrition.js — touch minimally, explain in the commit (owner 💊).

## What is wrong (from Ivan's screenshot)
1. **Start date cannot be in the future.** The wheel stops at today; Ivan wants to plan a phase that starts e.g. next Monday.
2. **Layout is crooked and wasteful:** "Weeks" field and "Start" sit in two half columns; the inline date wheel opens inside the right half, pushes the left field to the middle, the year column touches the screen edge; big empty gaps; the wheel offers years back to 2024 (useless).
3. Text shows under the tab bar at the bottom of the page ("межа калорій і білок на сушці…") — rule 16: nothing under the tab bar.

## Definition of Done
- Start: quick choices first — Today · Next Monday · Pick a date — then a date picker for the rest. Allowed range: from the current phase's start (or 8 weeks back for corrections) to 12 weeks ahead. No years list.
- Future start = a planned phase: until the start date the current phase and its targets stay as they are; the screen says "Starts Mon 14 Dec · in 1 day", the switch happens on that date by itself (no extra tap), check-in and pace count from the new start. Nothing in the targets is computed from a phase that has not started.
- One card of rows (kit Row/ListCard): Duration (stepper, weeks) · Start · End (computed, read-only, e.g. "Mon 8 Mar"). The RP note under it. Tokens only, no half-column layout, nothing touches the edge.
- State: planned start persists and syncs (rule 8: change → reload → sync → value in place); a newer choice is never overwritten by an older one.
- Tests: today/next Monday/date in 12 weeks/past date in range/out of range refused; the day before start uses old targets, the start day the new ones (computed independently); layout-lint SE/13/Pro Max, dark/light, en/uk; nothing under the tab bar on this page.
- Screenshots before/after to the coordinator, then Ivan.
