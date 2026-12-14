# Tile grid ("bento") for summary data (Ivan, 13 Dec 21:41)

Ivan (with a reference: "Hi, Miranda" — Activity 10.6k steps, Distance 5.2 km, Calories 326 kcal, Weekly goal 75% +3.2% from last week with a mini bar chart): "Some data should be shown like this, in several tiles, to save space and open on tap."

Owner: Design Lead 2 (3ba0a5ee) builds the kit primitive and decides which screens use it; screen owners adopt it in their files (rule 1, rule 12).

## Primitive: TileGrid + Tile (kit)
- 2-column grid, token gap (12), tiles span 1 or 2 columns, 1 or 2 rows (a tall tile for a hero metric). Grid fills the width; no magic heights — row height from the kit.
- Tile: title + chevron (top), one main number with unit (the most visible thing, rule 16), optional one secondary line (change vs last week with a real minus −, or target progress), optional micro-visual (sparkline, 7 mini bars, ring) drawn from real data only.
- Whole tile is the tap zone (≥44 px), pressed state, opens the metric's full-screen detail page with Back (rule 11: never a sheet from a sheet). Detail page: chart, history, explanation, actions.
- States in the same footprint: loading skeleton, "no data — why and what to do" (rule 16), error. No height jumps (rule 9).
- Text: numbers via Intl, ellipsis on titles, en/uk lengths tested; light/dark.
- Reorder/hide tiles: later, persisted (rule 8).

## Where (proposal for Design Lead 2 to confirm with owners)
- Today: steps, active kcal/expenditure, training this week (sessions/sets vs plan), protein/kcal left, weight trend, sleep/readiness, water — each opens its existing screen.
- Body: weight trend, waist, body-fat estimate, photos count.
- Progress/Stats: weekly sets vs MEV/MRV, lifts going up, volume, streak.
- Nutrition: kcal left, protein, fibre/quality, water.
- Endurance: distance, time, load.
Only metrics we really have; a tile with no source is not shown.

## Done when
Primitive in the kit with layout-lint tests (no overlap/overflow, tap zones, centered, SE/13/Pro Max, dark/light, en/uk); first screen (Today) migrated with rule 16 shots; numbers on tiles equal the numbers on their detail pages (same functions, test).
