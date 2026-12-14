# 🎨D Food: design — handoff

**STOPPED 12 Dec 02:41 (weekly limit 98 %). Nothing in flight: working tree clean, no ship.sh running, everything below is in main.** Resume after Sun 16:00 (Claude Code).

Owns: Food screen design (screen-food.js week/day cards, week report, analytics grid; water card in screen-water.js) and **public/js/ui/screen-body.js** (coordinator, 11 Dec 15:44).

## Done (in main)
1. ✅ Weekly nutrition A — 58fafb3 (v456). `dashWeek/wkReadout/wkParts/wkMoved`; `test/food-week-card.test.js`.
2. ✅ Macro colours on the M1 tokens — same commit (+ GC nutrient groups, `.mtag`; macro-colors baseline emptied).
3. ✅ Measurements A — 8b359e4 (v465). `msSeries/msDelta/msTone/msSpark/msSite`; bug 84→84 blank fixed; `test/body-tape.test.js` + `test/fixtures/real/tape-ivan.json`.
4. ✅ Week report A + Day-by-day fix — c944f10 (v467). `weekReportCard/wrDays/wrMacros(.wrmac)/wrAdvice/wrLines/wrTable`, open state `viewOf('food.wrDet')`; `test/food-week-report.test.js` + state-persists row.
Live check of all four on overhuman.app: not done by me (browser unreachable) → 🔍, incl. render count on Ivan's signed-in phone.

## Exact next step
Ask the coordinator for Ivan's picks (variants already sent), then implement the first picked one, own push each, ship.sh in the background (merge queue):
5. **Photo** — A pose cards (recommended) / B pose switch + checklist; (i) protocol checklist (8 items). Muted single-tone figures from `bodyFig` (tokens). Side figure: Ivan's SVG (Figma UfhEHkDYJj509ZZzRFL8Oq; uploaded as attachment 11 Dec 21:53) — converter /home/claude/proto/side/make.js → `public/js/data/body-side.js` (`BODY_SIDE`: sil, m:[id,group,title,d], det); source → design/body-side.svg; script line in index.html. Prototype /home/claude/proto/bp.js, bp.css, bp-shoot.js. If /home/claude/proto is gone after the move: the SVG must be re-sent by Ivan/coordinator.
6. **Analytics** (`insights()`) — A four equal tiles (recommended) / B model checklist. Prototype an.js/an.css/an-shoot.js. Energy balance + Goal progress depend on measured expenditure (`checkIn`→`expenditure`); «4 of 14» true by code.
7. **Water** (`waterCard()/waterWeekHtml()` in screen-water.js) — A «A glass tube that fills» (recommended) / B «Ring of the day» / C «Seven glasses». Prototype wt.js/wt.css/wt-shoot.js. Keep: quick add (serve, 500), undo, settings sheet, week with tap → pickDay, average + goal-reached line; Intl numbers everywhere.
8. Food segmented switch → Director's shared kit component once in main (own push).

Rules learnt on the way: no Cyrillic literal in public/js (use keys, e.g. `t('body.msCm')`); a draw must be identical for the same state (tabs-registry/new-design compare two draws) — motion goes on after render; don't reuse another card's container class (`.wkread`) — tests select by it.

## Notes for others
- Director: protein #0F248A (light) next to kcal `--hi` blue on the Day card reads as one colour; Day card empty space in the swipe row.
- `.mtag` "Молочне" (casein) carries the fat class in screen-meals.js — owner to decide.
