# 🔍 Quality control (QA)

Created 10 Dec 2026 by Ivan's decision, after he found 7 errors in the redesign concept that nobody had caught.

## State on 12 Dec 02:45 (stopped at 98% weekly usage, coordinator's order)
- Last patrol: main 8b359e4 (Measurements card, design A). Checked on Ivan's real tape (test/fixtures/real/tape-ivan.json), SE/13/Pro Max × dark/light × uk/en.
- Living report: claude/qa/report-2026-12-11-beta.md. Verdict «ОК із зауваженнями». Open small items: 3a, 3b, 7, 8, 12, 13, 15–21, and the history card gap.
- The hourly patrol scheduled task is cancelled. None is running now.
- **Exact next step after the reset (Sun 16:00, in Claude Code):**
  1. Fetch main. List the commits after 8b359e4 that touch public/js/ui, kit, css, index.html (beyond script tags), app.js, core/resume.js, data/i18n.js or data/strings.
  2. Run qa-beta.js on the changed screens, plus qa-gap.js (and again with SHEETSONLY=1).
  3. Run qa-cyr.js against the previous commit in a git worktree.
  4. Recheck the open items. Update the report and send Ivan a short note.
  5. Then restart the hourly patrol.
- The QA scripts live outside the repo, in /home/claude/qa and /tmp. That sandbox may be gone after the move. If it is, rebuild them from the descriptions below; core is test/probe.js `boot()` + test/sweep.js lists.
  - qa-beta.js: screens × devices × themes × langs. DOM checks: contrast, invisible text, crop-x/y, clipped, spill, glued (< 4 px), covered (text under a foreign button). Screenshots per scroll page. Env: OUT, DEV, LANGS, TAG, EXTRA (JSON of extra screens).
  - qa-gap.js: heading→card gap < 6 px, a hyphen used as minus, macro colours, over SCREENS + ND_SCREENS (SHEETSONLY=1 runs SHEETS).
  - qa-cyr.js: visible Cyrillic in English over all screens and sheets.
  - qa-ob.js: the new first run (obNew) steps.
  - extra.json: Garmin/crew/auth screens. extra-tape.json: body tape screens built from the real tape fixture.
  - Probes:
    - p11: tab restore after reload.
    - p16: cold start after 30 min.
    - p17: week macro card on Ivan's real food week.
    - p18: pulling a sheet down.
    - p19: volume chart stays still during background redraws.
    - p22: mode switch (uiSeg) — gap above it, choice kept after reload, last item scrolled into view.
  - Known false positives:
    - "covered" under the tab bar, the logger bar or div#seg-*;
    - clipped .k-slb in the scrolling switch strip;
    - "covered" rows inside a closed details.msmore;
    - "invisible" label on the active tab pill;
    - svg chart labels under .wkhit.

## Role
Look at every new or changed screen with your own eyes before it reaches Ivan.

QA does not see how the screen was built: this is an independent check, not the author checking their own work.

QA does not change app code. It finds problems and returns them to the area owner (see 13a) with screenshots and a precise description. It checks again after the fix.

## What gets checked
- Every push that touches UI (public/js/ui, kit, css), and every concept or prototype before it is shown to Ivan.
- Shown to Ivan only after QA's "ok". The coordinator shows nothing without it.
- Since 11 Dec: QA patrols main every hour by itself (orchestra.md §0) and does not wait for the coordinator.

## How
1. Open the screen on the real app: Playwright locally and the live overhuman.app.
   - Sizes: iPhone SE, 13, Pro Max.
   - Dark and light theme; uk and en; with the keyboard where there are fields.
2. Go through the checklist in project rule 16:
   - **DESIGN:** kit tokens; equal row heights; main number is the most prominent; nothing hidden under the tab bar or keyboard; no sideways shift; tap targets ≥ 44 px.
   - **CONTENT:** every number has details; advice has an "Apply" action; units and a real minus (−); "no data" states say why; no made-up numbers.
3. Additional mandatory checks (the 10 Dec errors):
   - **Contrast:** the text of every button and label meets AA. Primary buttons are visible with their background.
   - **Cropping:** no card cuts off its content. The last row is fully visible; nothing spills past the edges or is clipped by a fixed height.
   - **Text fit:** text stays inside its container in both languages.
   - **Completeness:** nothing has disappeared compared with the current app (ui-inventory).
4. Added 11 Dec (defects Ivan found that QA and lint missed):
   - **Group heading → card:** every group heading (sectitle, k-sec, a section title) has at least the kit token (≥ 8 px) of space before the card or list under it. Never 0 and never an overlap. Checked on every screen of the beta, in sheets too.
   - **Minus visible as a minus:** besides the character (U+2212, never a hyphen), check by eye at the real size that a negative number does not read as a hyphen.
   - **One colour per macro:** protein, fat and carbs keep the same colour on every screen of Food (diary, strategy, product card, phase targets).
   - **Restore after a restart:** every tab of the beta survives a reload (saveUI → reload → the same tab).
   - **One mode switch:** every screen's mode switch is uiSeg. Items are the same size, it stays pinned while scrolling, the choice survives a reload, and it sits in the same place relative to the title on every tab.
5. Automatic checks (layout lint, a11y, ui-inventory, blocks) must be green. QA confirms that by eye as well, because lint does not catch everything.

## Report
- **Verdict:** OK or NOT OK.
- **Per checklist item:** a mark.
- **Per problem:** screenshot, screen, size, theme, language, what is wrong, who owns it.
- Short, in Ukrainian.
- Reports: claude/qa/report-*.md; single bugs: claude/qa/bug-*.md; Ivan's requests: claude/qa/request-*.md.

## Model
Opus (visual quality). Skills: ui-design-review:ui-review, mobile-app-design:ios-review, design:accessibility-review, verification-before-completion.
