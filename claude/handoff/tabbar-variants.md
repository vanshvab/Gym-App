# Beta tab bar — variants for Ivan (Design Director, 11 Dec ~13:00)

Task from 🎯 (Ivan, 12:30 + 12:32): no labels under the icons (Ivan's decision overrides the earlier Q8 «з підписами»; record it in docs/redesign/decisions.md in the push), VoiceOver keeps aria-label in both languages (already there: tabs.js sets aria-label + title from tabLabel), a lower and modern bar, an unmistakable active tab. Main variant is V1, from Ivan's Pinterest example «Expandable Tab Bar» (own implementation, no copied code or graphics).

Screenshots sent to the coordinator: Tabbar-variants.png (iPhone 13 dark uk + light en, then V1 on SE in four tabs). Height on iPhone 13 incl. the 34 px home indicator:
- Today (with labels): 92 px.
- **V1 expandable pill (recommended):** 84 px. Inactive = icon only (fg-3); active = violet pill `--pick-strong` #6D28D9 with a white icon + its name (white on violet ≈ 7:1, AA in both themes). SE: the longest pill «Аналітика» 134 px, nothing cut; every tap area ≥ 50×44. The badge sits at the pill's corner.
- V2 floating glass capsule (iOS 26): 76 px — the lowest, but the page shows/fades under it; active = soft grey pill.
- V3 flat and low (Linear): 82 px; active = light violet tile + a 3 px bar on the top edge.

## Implementing the chosen one (one push)
- tabs.js: stop rebuilding the bar's innerHTML on every tab switch. Toggle `aria-current` on the existing buttons, so the width animates (one pill shrinks while the other grows: flex-grow + label max-width, 0.32 s). With reduce-motion: no transition.
- index.html: `--tab-h` 58 → 50 for V1, height + safe-area as today; drop the `.tcap` label rules in the phone block (the desktop sidebar keeps `.tlbl`).
- Tests: tabbar-steady + layout-lint/a11y-lint sweep (SE/13/Pro Max, both themes and languages); a new test: only the active tab shows its name, every button ≥ 44 px, the pill text never overflows on SE in en/uk, nothing under the bar (page end), reduce-motion = no transition. The ui-inventory key for the tabs is by role + accessible name, so it stays.
- The screenshot-only CSS (with a 34 px stand-in for env(safe-area-inset-bottom)): /home/claude/qa/tab/variants.css in the Director's session; the V1 part is the start of the real rule.
