# Where day status and the cycle live (Design Lead decision, 13 Dec)

Ivan, 13 Dec: «the cycle must be in a convenient place, same as illness and alcohol» — nothing buried in More.
Final layout for 🏋2 (day-status layer, spec `claude/tasks/day-status-spec.md`, chat 0b09c01e) and 🌸 Cycle
(`docs/team/specs/cycle-tracking.md`, chat c22ae0e4). Screen owners render the hooks; nobody draws another's part.

## Today (Health tab, ui/screen-health.js — 🎨B renders the two hooks, nothing else)
Top to bottom, right under the header:
1. **«How are you today?» — `dayStatusRow({where:'today'})`** (🏋2, new `ui/day-status.js`). One row of kit chips
   (`uiChips` look, 44 px, wrap — not a switch, several can be on): **Sick · Alcohol · Bad sleep**, then **Period ·
   Symptoms** only for someone who turned cycle tracking on. The cycle chips are kinds 🌸 registers in the layer
   (`dayStatusKind({id:'period', when:cycleOn, …})`), so the row is one function and one order.
   - First tap sets the status for today with its default (Sick: severity 1, Alcohol: 2 drinks, Period: start today) —
     **one tap to log**. The chip turns filled («Sick · day 2») and the §6 notice card appears under the row.
   - A tap on a filled chip opens its short full-screen page (`go('status',{kind})`, Back returns here): details
     (neck check / drinks and when / flow and pain), **Better / End**, Undo. Never a sheet.
   - §6 «what changed» card: `dayStatusNotice()` (🏋2), under the row, only while a status is on; each line comes from
     the owner that made the change through the layer's API.
2. **Tile grid** (`uiTileGrid`, docs/team/specs/tile-grid.md) — Today's tiles, and among them the **Cycle tile:
   `cycleTile()`** (🌸, ui/screen-cycle.js) returns uiTile options or `null` (tracking off, or no period logged yet):
   title «Cycle», figure «Day 9», line «Next period in 4–6 days» (a range from domain/cycle.js, never a single date the
   data does not support), ring = day / usual length; tap → `go('cycle')`. Same number on the tile and the cycle screen,
   from one function (test).

## The same chips elsewhere (one function, `where` changes only its size)
- Logger (🏋2's own screen): `dayStatusRow({where:'log'})` in the workout's header block — a sick or alcohol day is
  set where the decision to train is made.
- Food diary (🎨D / 🍽): `dayStatusRow({where:'food'})` under the day strip — alcohol logged as a status adds its own
  kcal line (A2, spec §3).
- Not in More, not in a sheet. Settings keep only «Cycle tracking on/off» (🌸) and the status list's order (later).

## Privacy and look
- Cycle chips and the Cycle tile never render in Crew, shared images or reports unless she shares them (🌸 rule).
- Status chips: monochrome, filled = on (the kit's on state), no red/green moralising; ok/warn/bad colours only where a
  rule needs them (fever).

## Tests (each owner in its own files)
- 🏋2: from a cold Today, **one tap** on «Sick» → `ST` holds today's status (Playwright counts the taps), reload,
  other device (rule 8); second tap opens the page; Better ends it; the notice lists only real changes; the row in the
  logger and the diary is the same function.
- 🌸: the cycle chips exist only with tracking on; `cycleTile()` figure = the cycle screen's figure; `null` without data.
- 🎨B: Today renders both hooks in this order; layout-lint and a11y-lint clean; rule-16 shots SE/13/Pro Max ×
  dark/light × en/uk with a status on and off and with cycle tracking on and off.
- Design Lead reviews every push of the three.
