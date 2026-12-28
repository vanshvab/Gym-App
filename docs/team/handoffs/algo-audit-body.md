# A4 — algorithm audit: body, weight, measurements, progress analytics

Session handoff, 14 Dec 2026. The full audit is the project doc `claude/qa/algo-audit-body.md`:
the map of 75 functions, defects D1–D31 with file:line, how to reproduce each, and the expected values.

## State
The audit is finished. Every P0 and P1 in this area is fixed and in main, except the ones waiting on a decision or
owned by another area (listed below).
I have no task in hand.

## Landed
| Defect | What | Commit |
|---|---|---|
| D1 (P0) | Weekly report "lifts": one shared rule, `liftTrend()` (last 3 sessions against the 3 before; at least 6 sessions; deloads and block week 1 left out; ±2.5 % and 8 of 9 pairs agreeing). It used to say "down" in 44 of 45 weeks. | `dce2ed6` |
| D2/D3 | The "Analysis" card and the exercise progress list both use `liftTrend()`. They disagreed on 456 of 788 lift-days. | `007b072` |
| D5 | Weight trend is computed per day: interpolated between weigh-ins, then t += 0.25·(v − t). It used to be computed per weigh-in, a bias of −160 to +480 kcal a day. | `0f0bfbf` |
| D11 | Statistics: a week still in progress says "so far". | `b6d8408` |
| Body fat card (P1, Ivan 14 Dec) | The tape and photo readings are carried along the weight TREND, not the raw weigh-in. The combined line on the chart ends on the card's number. The "Weight trend" row wraps instead of being cut off. | `37b0a23` |
| D12 | Honest ±: a photo read with the tape beside it is not independent of that tape. The ± is computed as if they were fully correlated (Ivan's readings: ±3.7, not ±2.6). | `43c619c8` (#11) |
| D6 | One body-fat number for the whole app: `bodyFatNow()` / `bfInputs()` (domain/nutrition.js). It feeds the card, the calorie floor, protein, energy availability and the check-in. A typed figure stands alone when it is newer than every reading. The chart's axis labels are whole numbers. | `565fba05` (#15) |

## Decisions (with the reasons)
- Lift direction needs both a step and agreement between sessions. On Ivan's history the real scatter from session to session is 8.2 %, so a step alone flags noise.
- Body fat moves with the trend, never one weigh-in. Scale noise of ±1 kg used to read as ±0.5 pt of fat.
  - At an ordinary noise of the scale, 95 % of days move ≤ 0.1 pt.
  - At σ 1 kg, 95 % of days move ≤ 0.3 pt.
- Tape and photo dependence: correlation 1, the upper bound. Nobody has measured the real correlation. A tape taken after the photo still narrows the ±.
- A typed body-fat figure is never averaged in, because it may be the card's own number copied.
  - With no reading in 6 weeks, the newest typed figure keeps its fat-free mass fixed at the weight of its day, as before. The card is empty then.

## Open items (not mine to fix, or waiting on Ivan)
- **D16** (Ivan): one definition of a streak. Several are in use now.
- **D7–D10** (A5 / owners):
  - D7: syncing weigh-ins and tape;
  - D8: the session sheet counts half sets of assisting muscles against MRV — a design decision for 🏋 and Ivan;
  - D9: `worker/mcp.js` computes e1RM its own way;
  - D10: units of imported tape measurements.
- **D31** (🤖): `worker/ai-coach.js:172` still describes the old lift rule.
- **D13–D30** (P2): with their owners. The list is in the project doc.
- **Body fat card** (🎨D, screen-body.js):
  - the chart has no point for a typed figure;
  - the screen "Body fat from photos" compares the photo with the tape alone, on purpose.
- **`scripts/ship-pr.sh`**: when a PR is already green and "clean", GitHub refuses to turn on auto-merge (HTTP 422), and the script then wrongly says the ruleset is off. Re-running the script after the merge queue was in place merged #11 and #15.
- **Not yet checked on the live overhuman.app** after the deploy: the Body fat card (± 3.7, stable from day to day) and the weekly report's lifts.

## Where things are
- Tests:
  - `test/lift-trend.test.js`, `test/weight-trend.test.js`, `test/bodyfat-trend.test.js` (real weigh-ins plus a property test of scale noise);
  - `test/bodyfat.test.js`;
  - `test/domain.test.js`: "one body-fat number…".
- Screenshots: `/home/claude/qa/bf/` (SE / 13 / Pro Max, dark and light, uk and en). This folder is local to this session.
