# 🎨 Design Lead — kit and layout (14 Dec 2026, evening)

## State
Muscle distribution, look C (zone bars), is built and committed in the Design Lead worktree. It is **not pushed and has no PR**; the coordinator ships it. The weekly report draws it in the radar's place.

## Landed (committed locally, not shipped)
- **Zone bars**, Ivan's pick of 14 Dec («це оффігенно», about the first-round C screenshot in uk dark). Spec: `claude/design/muscle-distribution.md`.
  - The card is `dzCard({to,title})` in `public/js/ui/charts.js` (design zone).
  - Headline: "Chest led this week". It names the group furthest along its own scale, plus the next one when it is within 15 %.
  - The period switch is Week / Block / Year. It is a `uiSeg`, kept as `viewOf('dist.period')`, read through `dzPer()` and set through `dzSetPer()`.
  - The scale line shows MEV, MAV and MRV, each with `abbrInfo()`. It is a grid of the four zones; the labels are not positioned by hand.
  - One row per group, in the fixed order Chest, Shoulders, Arms, Core, Legs, Back. Each row has its name, its state in words, its sets, and an SVG capsule track. The track's lengths are percentages, and its capsule shape comes from a `clipPath`.
  - The track zones: under MEV 42 %, the growth zone tinted `ok` with the MAV tick, over MRV hatched `bad`. A knob in the state's colour marks the current sets, and a hollow ring marks the period before.
  - A tap on a row opens its muscles, each on its own track, with its range, indirect sets and the `vcAdvice` sentence.
  - Kept from the radar card:
    - the Groups / Detailed chips (`radarSetMode`, `ST.settings.distMode`);
    - the balance lines (`radarBalHTML`);
    - "What MEV, MAV and MRV mean";
    - the comparison with the period before (now the ring, with a line saying so).
  - Appear motion: the bars fill from the left in 450 ms, 25 ms a row, ≤ 575 ms in all. It plays only when the period, view or week changes (`DZ_SEEN`), not for a tap, and is static under reduce-motion.
  - Periods (the two open points, settled by the coordinator):
    - the block runs from the active mesocycle's `start`, or the last 28 days when there is none, or when it starts after the report week or more than a year before it;
    - the year is the last 365 days;
    - a long period is averaged from its first workout;
    - the period before has the same length.
  - Strings: the `dist.lead.*`, `dist.sub`, `dist.prevMark`, `dist.per.*` and `dist.each` keys in `data/strings/dist.js`.
  - CSS: the ZONE BARS block in `index.html`, after RADAR.
  - Out of zone, one line, the coordinator's order: `ui/screen-weekly.js` (🤖) `weeklyVolumeHTML` now calls `dzCard` instead of `radarCard`. `ui/radar.js` (🧩) is untouched and still supplies the shared helpers (`radarName`, `radarTone`, `RADAR_ST/GR`, `radarBalHTML`, `radarSetMode`). Its own SVG is no longer drawn anywhere.
  - Tests:
    - `test/screen-distbars.test.js` replaces `test/screen-radar.test.js` (git mv) and carries every claim it made. It adds Ivan's real week of 11–17 Apr 2026, worked out by hand from the CSV: sets, state and bar for each row, the opened Arms, the period windows and the motion. Mutation-checked.
    - `test/weekly.test.js`: the radar-names e2e now checks the zone bars' text size, containment and contrast.
    - `test/state-persists.test.js`: a new `dist.period` row.

## Decisions
- C only; A, D and the round-2 redesign were stopped by the coordinator on 14 Dec. Do not restyle C: it is Ivan's picture.

## Open items
- Ship it with `scripts/ship-pr.sh` after the coordinator's review.
- The radar's own drawing (`radarSvg`, `radarCard`, `.rdr*` CSS) is now dead code in 🧩's file. Removing it needs Ivan's yes ("nothing goes") and 🧩's hands.
- Analytics (🎨A) does not show a distribution card today; if it gets one, it should call `dzCard`.
- Not checked: a real account on a phone.
