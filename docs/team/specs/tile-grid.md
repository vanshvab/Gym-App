# Tile grid — kit primitive and where it goes (Design Lead, 13 Dec)

Ivan, 13 Dec 21:41 (reference «Hi, Miranda»: Activity 10.6k steps, Distance 5.2 km, Calories 326 kcal, Weekly goal 75 %
with mini bars): «some data should be shown like this, in several tiles, to save space and open on tap».

## The primitive (ui/kit.js — Design Lead)
`uiTileGrid(tiles, label)` + `uiTile(o)`, CSS `.k-tgrid` / `.k-tl` in the kit block of index.html, strings `data/strings/kit.js`.
- Two columns, `--sp-3` gap, one row height `--tile-h` (worked out from the tile's lines, tokens only). `span:'w'` = two
  columns, `span:'t'` = two rows (a hero metric).
- A tile: title + chevron · ONE number with its unit (the most visible thing) · at most one line under it (`sub`, or
  `delta {n,digits,unit,of}` written by `uiSigned` with a real minus −) · at most one picture from data the caller
  passes (`viz {bars:[…],hi}` / `{spark:[…]}` / `{ring:f}`; `null` in bars = a day with no record).
- The whole tile is one button (≥ 44 px, named «title, figure, line» for VoiceOver) and runs `go` — the metric's own
  full screen with Back (rule 11: never a sheet, never a sheet from a sheet).
- States in the same footprint: `state:'loading'` (shimmer), `value:null` + `why` («no data — why and what to do»,
  two lines), `state:'error'` (tap retries). A metric with no source at all is not given a tile (`null` in the list).
- `data-metric="<id>"` on every tile and `data-value` on its figure: an adopting screen's test reads the tile's
  figure and its detail page's figure from the SAME function and holds them equal.
- Held by test/tile-grid.test.js (SE/13/Pro Max × en/uk × light/dark on the lifter fixture's real records: one size,
  every state in the same place, layout-lint and a11y-lint clean, real minus, bars in proportion to the records, no
  picture without data, the whole tile taps, reduce-motion). Mutation-checked.
- `uiTiles` (the old static figure tiles) stays for figures that open nothing; a figure that should open its own page
  moves to `uiTileGrid`.

## Where it goes — only metrics we really have (each owner adopts it in their own file)
Above the grid on Today: the «How are you today?» status chips (`dayStatusRow`, 🏋2) — see day-status-placement.md.

| Screen | Owner | Tiles (source function) | Tap opens |
|---|---|---|---|
| **Health · Today — first** (P0 today-strip: «if a sideways strip cannot show what matters without cutting, use the compact 2×2») | 🎨B | Weight (newest weigh-in + `weightPace`, spark of the weigh-ins) · Food today (kcal eaten / left from the day's targets) · Workouts this week (sessions vs the plan, bars per day) · Recovery or Sleep (only with watch data, else no tile) · Water (only when the tracker is on) · **Cycle** (`cycleTile()` from 🌸, only with tracking on and data — docs/team/specs/day-status-placement.md) | weight / food diary / Sport / health detail / water / cycle |
| Body | 📸 | Weight, Waist (`msRows()[0]`), Body-fat estimate (bfAi, its range), Photos (count, last date) | the body screen at that block |
| Analytics · Stats | 🎨A | `statsSummaryTiles` → the grid (workouts, time, volume, sets with their change) · sets vs MEV this week | stats screen at that total |
| Food · Diary/Strategy | 🎨D | kcal left, protein, water | the diary / strategy block |
| Sport · endurance | 🎨A | distance, time, load (endur-stats) | the sport's history |

Each adoption: the tile's figure and its detail page's figure from one function, with a test; rule-16 shots
(SE/13/Pro Max × dark/light × en/uk); its layout-lint baseline lines for the replaced block go.

Later (not now): reorder / hide tiles, kept through `save()` (rule 8).
