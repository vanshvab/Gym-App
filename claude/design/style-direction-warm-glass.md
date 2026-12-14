# OVERHUMAN beta — style direction «Warm Glass» (draft, Design Director, 11 Dec)

Source: Ivan's mood board, 11 Dec 12:38 (3 shots: a medical record with stacked accordions, stacked tabs with a copper glow, a voice prompt with chips and a light wave), refined by his tab-bar feedback at 14:27 (black, rounded rectangles — decisions T-bar3). Spirit, not a copy: OVERHUMAN's own look. Designed blocks change their **style, never their content**. Waits for Ivan's yes on one screen (Health) before it goes into the kit.

**Conflict to clear with Ivan:** CLAUDE.md says «monochrome, ok/warn/bad the only accents». This direction adds ONE warm accent (copper) for depth and the open state of a card. It is never used for meaning (ok/warn/bad keep that), never for navigation, and it is not the violet of «chosen» (body map).

## Two accents, two jobs
- **Black = the live navigation element** (Ivan, 14:27): the live tab, the live segment of a switch, the selected chip. The text colour with the page colour on it — black/white in light, the inverse in dark. No glow, no gradient.
- **Copper = warmth and depth** of content: the open accordion card, its glow, the light wave. Never a control state.

## What we take
1. A dark base with a faint dot grid (the page only, never behind text in cards).
2. **Rounded rectangles, not capsules** (Ivan, 14:27): soft large corners from the kit's tokens; a shape inside another keeps the outer corner less its inset, so the curves run parallel. Cards stack like an accordion: title row «Label: **Value**» + chevron; one open card at a time.
3. The open card: a warm, soft gradient (copper → rust → burgundy into the surface) with a glow from one corner.
4. One line = a muted label + a bright value («Вага: **84,1 кг**»).
5. A thin dashed trend line (weight, HRV) where only the direction matters.
6. Square glass icon buttons (44 × 44) with a badge; chips with an avatar/dot.
7. Depth: stacked cards (the next one peeks 8 px under the open one), a soft shadow.
8. A light wave as a rare accent (at most one per screen: a workout running, a record).
9. Type: Onest for the UI and Unbounded for the brand (vendored). No new font without Ivan.

## Tokens (proposal; contrast by WCAG relative luminance)
| Token | Dark | Light | Check |
|---|---|---|---|
| `--bg` | #08080A (kit today) | #F4F4F6 (kit today) | — |
| `--bg-dots` | radial 1 px dots, 20 px step, fg at 5 % | fg at 6 % | decoration only |
| `--surf` (card) | #141417 | #FFFFFF | — |
| `--surf-2` (stacked/closed card) | #1D1D21 | #F0F0F3 | — |
| `--nav-on` (live nav element) | `--fg` #F5F5F7 with `--bg` text | `--fg` #0B0B0D with `--bg` text | ≈ 18:1 both |
| `--cu` (copper, text/icons) | #E08A5A | #A4522A | on bg: 7.6:1 / 5.8:1 — AA |
| `--warm-a` → `--warm-b` (open card) | #3A2420 → #141417 | #F6E6DC → #FFFFFF | white on #3A2420 ≈ 14:1; label #A8A3A0 ≈ 5.7:1 · light: #1C1C1E ≈ 15:1, label #6B625D ≈ 4.9:1 |
| `--glow` | radial, #E08A5A at 18 %, top-left, 60 % of the card | #E8A27A at 22 % | under text never above 18 % |
| `--lbl` (muted label) | #A8A3A0 | #6B625D | AA on surf and warm |
| `--r` (card, panel) | 20 px (kit) | same | the tab panel uses it (T-bar3) |
| inner shape | `--r` − inset (tab pill 14 px) | same | parallel curves |
| `--r-sm` (icon button, chip, field) | 12 px (kit) | same | 44 × 44 tap |
| `--glass` | bg 72 % + blur 24 px + 1 px inner line 10 % fg | same recipe | — |
| `--depth` | 0 10 30 rgba(0,0,0,.30) | 0 8 24 rgba(0,0,0,.10) | — |

Reduce-motion: no glow animation, no wave motion, accordion opens without a transition. Spacing stays on `--sp-*`.

## Next steps (in order)
1. Ivan says yes to this direction (or adjusts copper / gradient).
2. One screen, Health, in this style on the REAL beta with real data behind a view choice (`viewOf('nd.style')`: today / warm) — screenshots SE / 13 / Pro Max, dark + light, uk + en, layout-lint + a11y-lint clean.
3. After Ivan's yes: the tokens go into kit.js / index.html for the whole beta (old design unchanged); screens follow one by one, each with rule-16 screenshots.
