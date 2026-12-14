# 🎨 Design — tasks for 🎨A / 🎨B / 🎨D (Design Director, 11 Dec)

Rules for every task: beta only unless said; nothing goes (CLAUDE.md, first rule); moves are recorded in docs/redesign/ia.md + test/ui-inventory.map.json with «рішення Івана 11.12»; strings via t('nd.*') en first + uk; kit primitives only (uiScreen/uiList/uiRow/uiBlocks/uiSeg), spacing tokens; ship only via scripts/ship.sh in the background (`JOBS=2 timeout 7000 scripts/ship.sh "msg" > /tmp/ship.log 2>&1` with run_in_background; it copies itself, run it from the repo root, not from a copy).
**Done =** ship.sh green + a test that is red before the change (put the defect back and see it fail) + screens SE / 13 / Pro Max, dark / light, uk / en (rule 16 checklist in the report) + Director review after the push.

## P0 (Ivan 21:16) — every segmented switch moves onto the kit's uiSeg (Director 2, 11 Dec ~23:00)
The component is in the kit (`uiSeg` in ui/kit.js, see its comment; test/seg.test.js). Sport / Food / Analytics mode switches already use it (uiScope = uiSeg pinned): sticky glass, icon + name, one size, slider, black pill that slides.
- **Pinned** (a screen's MODE switch): `uiScope({key,items:[[v,label,icon]],cur,label})`.
- **Plain** (a VALUE picker in a card / form / sheet): `uiSeg({id:'unique-id',items:[[v,label,icon?]],cur,label,act:"yourFn({v})"})` — `{v}` becomes the quoted value. A sheet that redraws in place calls `segSettle(sheetRoot)` after drawing.
- layout-lint rule `seg` is red for any role=tablist / .seg with 2+ buttons not drawn by uiSeg. Your lines are in test/layout-lint.baseline.json; **take them out as you move each switch** (`node test/layout-lint.test.js --prune` / the sheets half). The list only shrinks.
- Every item gets an icon. In icons.js: gym bike run swim other overall diary strategy recipes approach hike walk ski surf paddle row climb yoga ball. A missing one → ask the Director (one line style, 24 grid), do not draw your own in a screen file.
- Keep each control's accessible name (ui-inventory keys are screen + role + name). If a control's role changes (button → tab), run the inventory test and list the rename for Ivan, do not just grow the baseline.

### 🎨A (Sport & Analytics) — next task, before A1
- Drop the local `.k-scope` version (the kit has it now); rebase onto the uiSeg commit.
- Move: `tab-train|nd-sport-gym` `div.bento>div.tile.w2>div.seg`; `tab-me|nd-stats-gym` `div.card.mechart>div.seg.mech-seg`; body-map front/back `div.bmsw` (`tab-prog`, `nd-stats-all`, `nd-stats-gym`, `ex`) — ask the owner of the body map file if it is not yours.
- Endurance activity types (surf etc.) in Sport → Other: use the icon names above.
### 🎨D (Food & Body) — next task
- Move: `tab-food|nd-food-log` `div.seg.fdview`; `body` `div.card.setcard>div.setrow2>div.seg`; camera `div#cam>div.camtop>div.camseg` (`sheet:scan`, `sheet:label camera`).
### 🎨B (Health & More)
- Move: `sheet:profile` `#p_fmode .seg` and `div.setrow2>div.seg` (Settings pickers via segPick), `nd-health` `div.setrow2>div.seg`. state-persists rows read `#p_fmode .seg button` — update the selector to `.k-seg [role=tab]`.
### Not a design file
- `ex` `div.card.exprog>div.seg.exseg` (screen-exercise.js) → 🏋 via the coordinator.

## Director reviews (rule 16), 11 Dec ~10:30
Probe: /home/claude/qa/review.js in the Director's session (beta, SE/13/Pro Max × dark/light × uk/en, LINT + A11Y + Cyrillic-in-en on each = 60 draws per push).
- **c8ef22d 🎨A Sport screens — PASSED.** Nits folded into A1 (empty-week card padding to one line height).
- **7224159 🎨B Patterns / How to improve empty — PASSED with fixes → task B4.**
- 360a620 / e2dfd31 (Director) on live overhuman.app: not checked from the session (proxy 403) → coordinator's browser.

## 🎨B · Health & More (owns screen-health.js, screen-profile.js More/Settings, crew list)
### B4. Review fixes for 7224159 (Patterns / How to improve, empty) — do first, small
- Ukrainian wording (rule 14): `nd.recFewT` → e.g. «Поки замало днів для порад»; `nd.recEmptyHow` → e.g. «Без показань годинника немає з чого вибирати». English is fine.
- The heading of the empty card (`.recempty .endname`) sits on its text with no visible gap: one token gap (`--sp-2`) through the kit container's `gap`, in the shared hero rule; tell 🎨A.
- Test: the gap equals the token (±1 px), uk and en; red before the fix.
### B1. Health «Смуга дня» — compact, 3 variants for Ivan (queue 🎨 п.1)
- 3 variants on the REAL beta behind `viewOf('nd.dayVariant')`: a) 2×2 tiles, b) one slider row of chips, c) rings. Food stays in every variant. No new number. Height on iPhone 13 ≤ 50 % of today's; lints clean; taps ≥ 44. Screens of all 3 (13, dark + light, en) to the coordinator for Ivan with a recommendation. Ship only after Ivan picks.
### B2. Friends list with long names (queue п.5)
- Avatar fixed size (token), name and code ellipsis on one line each, action never wraps. Add 3 friends with long de-identified names to the lint seed so layout-lint sweeps `crew`; red before the fix. Work in ui/screen-crew.js.
### B3. Report 🔍 2026-12-10 №4, №5 (Profile)
- №4 History: title → «62 хв · 20 сетів» one token gap. №5 tiles: value baselines aligned in en (±1 px), uk and en.

## 🎨A · Sport & Analytics (owns screen-sport.js, screen-progress.js, endurance screens)
### A1. Report 🔍 №1 — volume labels `.vclab` cut without «…» (Progress)
- Decide by measurement: 2 lines if the chart has room, otherwise ellipsis + the full name on tap. Never a hard cut. Then the Director extends the lint (D2).

## Director — kit, lint, canvas
- **uiSeg P0 — shipped 11 Dec** (this file's top section). Follow-up in the next kit push: edge fade 24 → 16 px so a hidden item peeks (SE uk Analytics: the 4th item was fully inside the fade).
- D2. layout-lint: horizontal clip without ellipsis = red — after A1.
- Queue (handoff redesign-t00.md): rule-16 review of ef1d58a and 🎨D weekly variants; `--kcal` token; equal-height cards in swipe rows + lint `hrow`; Health in Warm Glass.
