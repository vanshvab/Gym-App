# Handoff: 💊 Supplements and nutrition screen (2026-12-07)

Area owner: this chat. Read CLAUDE.md first. Ship only with scripts/ship.sh.

## State (all in main, last mine: 747f119, cache v226)
- 586d50a  Supplements: doses, forms, timing checked against NIH ODS / EFSA / labels; source URLs sit in the comment block of domain/supplements.js. Anchor `at:'wake'` in suppIdeal.
- 34f2523  Weight pace: ONE function, weightPace() in domain/training.js (21 days, least squares, min 5 weigh-ins, span >= 10 d). Every screen and coach.js use it. bwTrend is gone.
- 6521420  Water card: days with no entry are not counted; today counts only after "Мій день" ends (dayClosed in domain/day.js); goal line, values, tap on a column opens that day (pickDay). Same for week blocks in the nutrition cards (dashWeek).
- 790063a  Design audit V11 (Save only after a change: uiDirty in kit.js), D5 (Phase screen on uiScreen).
- 747f119  Strategy "What feeds the model": modelReadiness() in domain/nutrition.js (thresholds come from measureNeeds, not copied), rows per source, 4 intro cards (ST.food.modelIntro), audit D8.

## Open tasks (audit table rows; mine are done)
- My rows V11, D5, D8: closed. No other rows are in my area.
- Optional, only if asked: (a) the nutrition section's own "kg/week over 14 days" (calorie engine) still uses its own window; align it with weightPace(); (b) "Сон і самопочуття" row on the model block has no action (nowhere to answer outside a workout).
- NOT mine: food audit F1-F5 (🍽 Фудтрекер); audit rows K1-K3, V1-V10, V12-V21, D1-D4, D6, D7, D9-D16 belong to 🌐 🎨 🍽 🏋 📸 🧩 🧠 chats.

## Pitfalls
- tr() replaces whole phrases: a sentence with a number needs each literal as its own key. New keys go before `"Закрити": "Close",` in i18n.js or in data/strings/food.js (t()). test/strings.test.js fails on defined-but-unused keys.
- Gender-neutral test flags verbs like "показав"; reword in the noun form.
- A reading must not write (test/reads-dont-write.test.js). Lazy records: read returns defaults, writer attaches.
- A new control needs a CONTROLS entry in test/state-persists.test.js (see stratIntroDone).
- ship.sh conflicts on sw.js / layout-lint.baseline.json: resolve, `git rebase --continue`, `git reset --soft HEAD~1`, `git checkout public/sw.js`, re-run. Baselines may only shrink.
- Long ship runs: give them a long timeout and run in the background.
- test/domain.test.js carb-cycling depended on the weekday (fixed upstream in bb5570e).

## Key files
domain/: nutrition.js (measureNeeds, modelReadiness, phaseNote), water.js (waterWeek, waterSummary), day.js (dayClosed), supplements.js (SUPPS), training.js (weightPace, weightPaceText).
ui/: screen-strategy.js (stratInputs, stratIntroDone), screen-water.js (waterWeekHtml), screen-food.js (dashWeek, goals sheet, viewPhase), screen-supps.js, kit.js (uiDirty).
Tests: weight-pace, water-week, model-feeds, audit-nutrition, food-days. QA shots: /home/claude/qa (pace/water/audit/model-shots.js).

## Agreements with other chats
- 🍽 Фудтрекер owns the food diary and F1-F5; I only touch dashWeek and the day jump.
- 🎨 Дизайн owns kit primitives; uiDirty was added by me to kit.js: extend it there, not per screen.
- 🌐 Мови owns i18n migration; my new strings are already t() keys in data/strings/food.js.
