# Register of settled decisions

Ivan, 15 Dec: «щоб вона розуміла, чому вона рахує так, а не інакше … щоб система не виправляла те, що і так правильно».

This is the list of what is decided, why, and what test holds it. The weekly audit (`docs/team/audit/README.md`) reads it
before it fixes anything.

**Rules**
- A finding that contradicts an entry here is never fixed directly. It goes to Ivan as a question, with the new evidence,
  and names the entry's id.
- An entry with **NO TEST** gets a test, or the weekly run flags it.
- A new decision gets a row in the same PR that implements it. An entry is changed only by Ivan's word, quoted with its
  date. A replaced entry is marked `superseded by Dnn` and is never deleted.
- Numbers: the evidence for every constant is its row in `docs/science/sources.md` (Snn). This register says which choice
  was made. The register of sources says where the number comes from.
- Older product decisions in Ukrainian (redesign): `docs/redesign/decisions.md`. The ones that bind the logic are copied
  here.

Test column: `file` › test name (abridged). `file` alone means the whole file holds it.

## Process and product

| Id | Decision | Why | Test | Code |
|---|---|---|---|---|
| D001 | English is the source of every text. Ukrainian sits beside it as a key, never in DICT, never as a Cyrillic literal in `public/js`. | Ivan, 11 Dec 16:34 (rule 0). | `test/cyrillic-literals.test.js` (baselines only shrink) | `core/lang.js`, `data/strings/*` |
| D002 | Nothing is removed. A designed block's look, content or behaviour, and any logic or calculation, changes only with Ivan's yes. Adding, fixing bugs and moving blocks need no yes. | Ivan, 10 Dec («Покращуємо, не погіршуємо»). | `test/ui-inventory.test.js` (baseline only grows) | `test/ui-inventory.baseline.json` |
| D003 | Integrations go only through official APIs, within the service's terms. Licensed data only. | Ivan, 10 Dec. | **NO TEST** (review only) | `worker/garmin.js`, `data/hevy.js` |
| D004 | Rule D: the coordinator decides product questions with expert chats, records the decision and tells Ivan afterwards. Ivan is asked only for his hands, his visual picks and removals. | Ivan, 12 Dec 00:19. | — (process) | `docs/team/hierarchy.md` |
| D005 | Rule E: a data type is done only when it is importable, exportable, synced, used where evidence supports it and shown where it changes a decision. | Ivan, 13 Dec 18:26. | `test/ecosystem.test.js` › "one phone holds every source whole…" | `docs/team/specs/one-ecosystem-rule.md` |
| D006 | Area hues mark place only. `ok` / `warn` / `bad` are the only colours that judge, and only against a target or a sourced rule. | Ivan, 14 Dec («Можна calm»); compare rule, 15 Dec. | `test/compare-rule.test.js` (guard on sign-picked colours) | `public/index.html` CSS, `domain/compare.js` |
| D007 | Every comparison: the chosen period is the window; the baseline is the mean of at least 3 finished columns with data; an open column only against the same first days; silence on thin data; no colour without a target. | Ivan, 15 Dec «ок», «І так зі всім»; S23. | `test/compare-rule.test.js` › "cmpPeriod agrees with the rule, worked independently, on 400 seeded histories"; `test/compare-real.test.js` | `domain/compare.js` (`cmpPeriod`, `cmpSay`) |
| D008 | Every number the logic decides with has a row in `docs/science/sources.md` and an `@source` tag. | CLAUDE.md, Tests. | `test/science-sources.test.js` (baseline only shrinks) | `docs/science/sources.md` |
| D009 | Tests use real fixtures only. The expected value is worked out independently, never read off the code. | CLAUDE.md, Tests. | — (review; the audit checks it) | `test/fixtures/real/` |
| D010 | One movement is one catalogue entry. Duplicates are folded, never added. | `docs/team/specs/catalogue-no-duplicates.md` (Ivan, do not reopen). | `test/catalog-dupes.test.js` › "no two entries share a name…" | `domain/catalog.js`, `domain/exercise-merge.js` |
| D011 | Endurance metrics are named Load · Fitness · Fatigue · Form. No TSS, CTL, ATL, IF or NP on screen. | Ivan, Q2 (`docs/redesign/decisions.md`). | `test/no-terms.test.js` | `domain/train-load.js` |
| D012 | No circles anywhere in the cycle and period screens: calendar, rings, dots, icon tiles. | Ivan, 14 Dec («Не використовуємо круги в календарях та інших місцях у циклах / місячних»). | `test/cycle-no-circles.test.js` | `ui/screen-cycle.js` |
| D013 | A list of movements shows the mannequin with the target muscle lit; elsewhere a photo or the mannequin, never both stacked. | Ivan, 7 Dec. | `test/exercise-icons.test.js` | `exPic()` |
| D014 | Every abbreviation (MEV, MRV, RIR, RPE, 1RM, HRV…) carries an (i) through `abbrInfo()`. | CLAUDE.md, Design. | `test/session-muscles.test.js` (partial) | `abbrInfo()` |
| D015 | A Save button appears only after something changed. | CLAUDE.md, Design. | `test/sheet-steady.test.js` (partial) | kit |
| D016 | Search is a full screen. A popup takes no typing. | CLAUDE.md, Search and sheets. | `test/no-popup-input.test.js` | `ui/nav.js` |
| D017 | Analysis and advice only when the data backs it, with the numbers shown. Too little data is silence. | CLAUDE.md, Text. | `test/compare-rule.test.js` (silence below min) | all advice |
| D018 | The code computes every number; the AI only explains it and is sent the verdict the screen shows. | Rule E; nutrition handoff, 14 Dec. | `test/lift-trend.test.js` › "the weekly AI is sent the verdict the screen shows for each lift…" | `domain/weekly.js`, `worker/ai-coach.js` |

## State and sync

| Id | Decision | Why | Test | Code |
|---|---|---|---|---|
| D020 | Every change goes through `save()`. A choice is stored as a value, never as a missing field. | CLAUDE.md, State. | `test/state-persists.test.js` | `core/store.js` |
| D021 | A record two devices can decide differently carries `at`; the newer decision wins whole (`SYNC_DECISIONS`). | CLAUDE.md, State. | `test/sync.test.js`; `test/thresholds.test.js` › "thresholds are decisions the sync protects…" | `data/sync.js` |
| D022 | A record of something that happened is removed only by a tombstone (`dropRec`). Every list is one of the five kinds. | CLAUDE.md, State. | `test/sync.test.js` › "nothing is removed from a synced list without writing the deletion down"; `test/sync-picks.test.js` | `core/store.js` `dropRec`, `data/sync.js` |
| D023 | A reading does not write. State is cleaned once where it arrives. | CLAUDE.md, State. | `test/reads-dont-write.test.js` | `normalizeFood()` |
| D024 | A redraw nobody tapped for calls `renderBg()`. | P0, 11 Dec. | `test/typing-survives.test.js` | `app.js` |
| D025 | A view choice goes through `viewOf` / `viewSet`, never a top-level `let`. | CLAUDE.md, State. | `test/state-persists.test.js` | `core/view.js` |
| D026 | Cycle data stays on the device and is not synced (private store). Each kind of sharing would be the person's own switch. | SECURITY.md; Ivan, 13 Dec («the person decides»). | **NO TEST** that it never leaves the device | `core/private.js` |
| D027 | A guessed location is stored with `at:0`. Removing it is the value `source:'none'`. Checked at most once in 30 days. | Ivan, 14 Dec («Береться раз. Не постійно трекати»); S25. | `test/location.test.js`, `test/location-sync.test.js` | `domain/geo.js` |

## Training

| Id | Decision | Why | Test | Code |
|---|---|---|---|---|
| D030 | Only direct sets (the muscle is the target) are held against RP's landmarks. An assisting muscle gets 0.5 per set, shown beside the count, never added into the landmark comparison. | S20 (Pelland 2025), S21. | `test/volume-zone.test.js` | `training.js:16` `IND_SET`, `volumeOf` |
| D031 | Zone rule: under 4 fractional sets is "too little"; under MEV with at least one direct set is "slow growth"; with no direct set it is "too little", except where the week's MEV is 0. Slow growth is amber. | S20; Ivan, 15 Dec («А, підсвічувати», look A). | `test/volume-zone.test.js` › "Shoulders at 0 direct sets said…"; `test/volume-zone-screens.test.js` | `training.js:90` `volZone` |
| D032 | Glutes: MEV 0 when a squat, leg press or deadlift is in the week, otherwise 8 (`mevAlone`); mv 6, MAV 24, MRV 27. | S21 (RP glute guide: «Glutes can grow from quad/hamstring work alone»); Ivan, 14 Dec («Ок по нових нормах для сідничних»). | `test/volume-zone.test.js` | `muscles.js:96` `MUS`, `training.js:85` `mevFor` |
| D033 | Landmarks per muscle: the upper end of each RP range, MRV its middle; one value per muscle. | S21. Audit 2 checked 11 muscles against rpstrength.com on 15 Dec: they match. Hamstrings now follow rpstrength.com's hamstring guide by the same rule — 2 / 4 / 8 / 11 (finding TL7; Ivan, 15 Dec: «Новий, новий посібник RP. Да, новий посібник RP.»). | `test/volume-zone.test.js` | `muscles.js:96` |
| D034 | Squats count toward the adductors, not the hamstrings; glutes get the half set. | Ivan, 14 Dec («Тут роби професійно, згідно з наукою»); S20. | `test/squat-muscles.test.js` › "no squat in the catalogue counts toward hamstrings" | `catalog.js` |
| D035 | Hinges give the assisting half set to the erectors, not the lats. Traps assist rows; close-grip presses target the chest; drills count no sets. | Ivan, 14 Dec («ВИПРАВИТИ, будь ласка»); S24. | `test/exercise-muscles.test.js` › "every movement the audit changed…" | `catalog.js` (#94) |
| D036 | Short on time, the plan trims by each muscle's whole week (direct + 0.5 × assisting) and never folds a set that leaves a muscle under MEV. | Ivan, 15 Dec («Так»; «Що там по трицепсу?»). Contested by TL8. | `test/trim-fractional.test.js` › "a 2-day plan short on time keeps calves and side delts at their minimum…" | `rebuild.js` (#104) |
| D037 | RIR across a block: 3, 2, 2, 1, 0; deload RIR 5; RIR floor 1 on lifts where the bar can fall. | RP guides (audit 2, 15 Dec: matches); S09. | `test/domain.test.js` (rirMin) — **no named test for the schedule** | `meso.js` `DELOAD_RIR`, catalogue `rirMin` |
| D038 | Deload: week 1's load in the first half of the week, half of it after, about half the reps. A slot keeps at most half its sets (3 → 1). | RP back guide l.221 (audit 2: word for word). The 3 → 1 change is on branch `rt/training` (cdb74f16), not on main. | `test/deload-signal.test.js` (3 → 1 on the branch only) | `meso.js` |
| D039 | Load target: w × (30 + reps + RIR) / (30 + reps + target), so reps hold while RIR falls. | RP method (audit 2: 100 kg × 10 @2 → @1 is 102.3). Constants `ADD`, `LIFT`, `PLAIN_RIR` are unsourced on main. | `test/load-repeat-rir.test.js`, `test/domain.test.js` | `meso.js:428` `suggestLoad` |
| D040 | Two missed sessions in a row mean local MRV; one miss is held and repeated; the recovery session is half sets, reps and load, then resumes halfway. | RP back guide l.219 (audit 2: matches). | `test/domain.test.js` (partial) — **no named test** | `meso.js:718` `applyFeedback` |
| D041 | e1RM is Epley with the reserve counted: w × (1 + (reps + RIR)/30). A true single (reps + RIR ≤ 1) is its own load. | S15; Ivan, 14 Dec. | `test/e1rm-single.test.js` › "125 kg × 1 with nothing left is a 1RM of 125.0, not 129.2" | `stimulus.js:67` `e1rm` |
| D042 | The estimated max uses only sets of 10 reps or fewer counting the reserve, from the last 6 weeks of the lift. | S16, S13. | `test/lift-bests.test.js` › "estimate on 12 Feb 2026 is ~130 kg from 100 × 9…" | `records.js:53` `EST_MAX_REPS` |
| D043 | Records are real lifts only. An estimate is never a record. A first time is not a record. | `records.js` comment; Ivan, 15 Dec («рекорди мають вискакувати, коли вони є»). | `test/lift-bests.test.js` › "rep records are the heaviest weight done for at least N reps…" | `records.js:54` `liftBests`, `:99` `liftNewBests` |
| D044 | On an assisted machine less help is better: the record is the least help. | Statistics audit T1; Ivan, 15 Dec. | `test/assisted-twin-records.test.js` › "Assisted Pull Up: the real best is the least help, 13.6 kg × 10…" | `records.js` `exAsst` branches (#101) |
| D045 | Hammer Curl 17.5 kg × 11 is not a record: 17.5 kg had already been done for 12 reps. | Audit 2 checked Ivan's question, 15 Dec. | On branch `rt/training` (`training-numbers-agree`); **no test on main** | `records.js` |
| D046 | Lift direction (`liftTrend`): last 3 sessions against the 3 before, at least 6 sessions, deloads and block week 1 left out, ±2.5 % step and 8 of 9 pairs agreeing. | S13; audit A4 D1 (it used to say "down" in 44 of 45 weeks); real scatter 8.2 %. | `test/lift-trend.test.js` › "every lift on every week of the real export: liftTrend equals the rule worked out by hand" | `training.js:228` |
| D047 | Warm-ups and timed or distance blocks are not hypertrophy volume. A failure set reads RIR 0. | Audit 2 checked, 15 Dec. | `test/distribution.test.js`, `test/deload-signal.test.js` (partial) | `training.js` `exCountsVolume`, `workSets` |
| D048 | A workout that crosses midnight is dated its start day. All dates are local. | Hevy convention; tracking audit checked, 15 Dec. | **NO TEST** named for it | `core/dates.js` |
| D049 | Week streak: the week still going neither counts nor breaks it. | Ivan, 7 Dec («0 weeks in a row» on a Monday); audit A5. | `test/week-streak.test.js` | `training.js` `trainedDays` |
| D050 | Statistics says "so far" for a week still going. | Audit A4 D11. | `test/compare-real.test.js`, `test/domain.test.js` | `domain/stats.js` |
| D051 | Without a soreness answer the plan adds no sets ("no answers, I change nothing"). | `meso.js` `setChange` `nodata`; audit 2 TL11 judged it honest. | `test/domain.test.js` (partial) | `meso.js:633` |
| D052 | Every Hevy title in Ivan's export (91) maps to its catalogue movement. Importing the same file twice adds nothing. | Audit 2 (exercises, import), 15 Dec. | `test/hevy-real-full.test.js`, `test/hevy-dupes.test.js` | `data/hevy.js` |
| D053 | A watch strength session on a day Hevy also logged counts once, by Hevy; on a day without Hevy it is Strength, not Cardio. | Statistics audit F1 (#98). | `test/garmin-week-real.test.js` › "26 Oct 2025, This week: … Strength, not Cardio — 1 · 11 · 3.3 h" | `domain/activities.js` `actWeek` |
| D054 | A person's own name for a Garmin exercise always wins over the table. The table never writes one. | Import handoff, 14 Dec. | garmin tests | `gxResolve` |

## Nutrition and body

| Id | Decision | Why | Test | Code |
|---|---|---|---|---|
| D060 | Her number is her plan. A typed target is never clamped, overridden or changed by the app. The app warns once and offers Apply / Keep mine. | Nutrition handoff, 14 Dec (do not reopen). | `test/manual-target-mine.test.js` › "she types 1 500: the day shows 1 500, not the floor"; `test/plan-review.test.js` | `nutrition.js:1370` `dayGoalsFloored`, `planReview` |
| D061 | Expenditure is measured: mean intake − Δtrend × 7700 / days, over the usable window (14–28 d). | S10; MacroFactor argument (closed loop). Audit 2 judged 7700 both ways defensible. | `test/audit-nutrition.test.js`, `test/day-floor.test.js` | `nutrition.js:185` `expenditure` |
| D062 | The weight trend is computed per day: interpolate between weigh-ins, then t += 0.25 × (v − t). | Audit A4 D5 (per weigh-in gave −160 to +480 kcal a day of bias); S10. | `test/weight-trend.test.js` | `nutrition.js:40` `trendSeries` |
| D063 | Starting estimate: Mifflin–St Jeor × 1.55. | S64. | `test/audit-nutrition.test.js` | `nutrition.js:592` `estimateTdee` |
| D064 | On a cut no day is under the energy-availability floor (30 / 25 kcal per kg fat-free mass + measured exercise, or the allowance when unmeasured). A typed target is exempt (D060). | S01, S06, S11. | `test/day-floor.test.js` › "property: 1600–3400 kcal × 1–6 training days, no day under the floor…"; `test/energy.test.js` › "thresholds: a woman 30, sex not stated 30, a man 25" | `diet.js:270` `dietFloor`, `nutrition.js:647` `dayFloor` |
| D065 | Protein: a level the person picks (1.6 / 2.0 / 2.4 g/kg; on a cut 2.0 / 2.2 / 2.6) is the target. Untouched, the cut uses Helms 2.3–3.1 g/kg fat-free mass. | S65, S01; Ivan, 15 Dec («Воно має працювати»). Audit 2 judged the Helms cut target justified above RP's ~2.2 g/kg. | `test/protein-manual.test.js` | `diet.js:304` `dietMacros`, `nutrition.js:958` `PROT_LEVELS` |
| D066 | One protein bar: a day is "reached" at 90 % of its target (to 110 %), everywhere. | S60; Ivan, 15 Dec («хз. Роби професійно»). | `test/food-stat-wave2.test.js` › "N10: … one bar, 90 % of the target, everywhere" | `nutrition.js` `PROT_NEAR` |
| D067 | A past food day is judged by the target in force that day. | Ivan, 15 Dec («ТАК»). | `test/food-stat-wave2.test.js` › "N1: I changed my target to 2 900 on Friday…" | `nutrition.js:1335` `dayTargets` → `dayTargetOn` |
| D068 | On target = within ±5 % a day (at least 50 kcal / 3 g / 8 g), ±3 % a week; protein up to 10 % over. | S66. | `test/food-mode.test.js` | `nutrition.js` `FOOD_BAND` |
| D069 | Carbohydrate follows the kind of day 3 : 5 : 7 : 9 (rest, training, hard, long), 0.75–1.75 of the mean, never under the floor; a deload week × 0.92. | S04, S67; `docs/brain-spec.md` §4. | `test/day-carbs.test.js` › "split 5,5,5,5,3,3,3 of 250 g: rest held at 0.75 of the mean…" | `nutrition.js:1335`, `fuel.js:112` `carbSplit` |
| D070 | Water: 35 ml of drinks per kg of the latest weigh-in, rounded to 50 ml; 2 L stands in without a weight; the second button is 500 ml. | S12, S19; Ivan, 14 Dec («2 варіанти 250 та 500»). | `test/water-latest-weight.test.js` › "no recent weigh-in: the suggestion is 35 ml × the latest weight, 2 900 ml"; `test/water-entries.test.js` | `water.js:54` `waterSuggest`, `:79` `waterGoal` |
| D071 | Supplement limits: magnesium from supplements 250 mg a day; iron 45 mg without a prescription, "as prescribed" above it. | S63; Ivan, 15 Dec («ок»). | `test/food-stat-wave2.test.js` › "N13: …" | `supplements.js` |
| D072 | One body-fat number for the whole app (`bodyFatNow`): tape (US Navy) and photo combined, carried along the weight trend, never moved by one weigh-in. | Audit A4 D6, body-fat decisions, 14 Dec; S69. | `test/bodyfat-trend.test.js` › "Body fat card: no jump with no new reading…"; `test/bodyfat.test.js` | `nutrition.js:339` `bodyFatNow`, `bodyfat.js:145` `bfCombine` |
| D073 | A typed body-fat figure is never averaged in. It stands alone only when it is newer than every reading. Tape and photo are treated as fully correlated for the ±. | Audit A4 decisions (it may be the card's own number copied); D12 (±3.7, not ±2.6). | `test/bodyfat.test.js` | `bodyfat.js:145` |
| D074 | A photo reading stands for the model's best guess (`pt`), not the middle of its range. Photo and tape more than 5 points apart are both shown, never averaged. | S62; Ivan, 15 Dec («ок, напевно, треба професійно»). | `test/food-stat-wave2.test.js` › "N12: the photo screen said 13.2 %…" | `photofat.js:73` `pfPoint` |
| D075 | Weight pace: least squares over 21 days, at least 5 weigh-ins over at least 10 days; one function for every screen. | Weight-pace comment (one function after two screens disagreed). `PACE_DAYS` is unsourced. | `test/weight-pace.test.js` | `training.js:441` `weightPace` |
| D076 | The coach judges a cut's pace from `weightPace` when the model has no phase pace. | Statistics audit N9, rejected in part (coach.js:213). | `test/food-stat-wave2.test.js` › "N9: … it judges the pace now" | `coach.js:213` |
| D077 | A phase may be planned up to 84 days ahead and 56 days back. | S14 (product decision, 13 Dec). | `test/phase-plan.test.js` | `nutrition.js` `PHASE_PLAN_*` |
| D078 | No training or calorie changes by cycle phase. | Evidence the screen cites (phase effect on performance is trivial); cycle audit 2 checked. | **NO TEST** | `cycle.setsNote` |

## Recovery, endurance, cycle

| Id | Decision | Why | Test | Code |
|---|---|---|---|---|
| D080 | A night is flagged short below 360 min, or 90 min under the 30-night median. The body is flagged when ln HRV < mean − 1 SD or resting HR > mean + 1 SD (30 nights, at least 14). The vendor sleep score never counts. | S17. | `test/night.test.js` › "the vendor sleep score never counts…" | `night.js` |
| D081 | The night offer needs 14 baseline nights, 8 proof sessions and a z-test. On Ivan's data it is rightly silent. | S17; links audit, 15 Dec. | `test/night-offer.test.js` | `night.js:121` `nightOffer` |
| D082 | "HRV the morning after training" (`aftertrain`) is a real finding and stays. | Links audit, 15 Dec: −17.4 % with weekday matched, Welch t = −3.6. | **NO TEST** that guards it | `recovery.js` |
| D083 | The deload signal is held only after two exposures in a row are down, on at least half the sets. | S03. | `test/deload-signal.test.js` › "one exposure down is not held; two in a row are" | `deload-signal.js:198` |
| D084 | Training load: power, pace, heart rate (Banister) or effort, first source with data; Fitness 42 d, Fatigue 7 d; nothing guessed. | S07; `docs/redesign/load-model.md`. | `test/train-load.test.js` › "an hour at the threshold heart rate is 100…" | `train-load.js:30` |
| D085 | The energy cost of an activity with no watch figure comes from the 2011 Compendium. | S05; audit 2 checked the MET values. | `test/energy.test.js` | `energy.js` `MET` |
| D086 | Cycle forecast: luteal 14 ± 2 d; the fertile window is the ovulation day and the 5 before; normal cycle 24–38 d; regular when the spread is ≤ 9 d. | S18 (Wilcox 1995). Contested by CY-C2, CY-C12. | `test/cycle.test.js` › "the forecast equals the independent calendar method on 3000 generated histories" | `cycle.js:144` `cycPredict` |
| D087 | The next-period range is an 80 % prediction interval: sample SD × t(0.90, n−1) × √(1 + 1/n). | Statistics audit F9; cycle audit 2 checked it by hand (±12 on the real data). On branch `wave2/health` (a7dbc113), **not on main**. | `test/cycle.test.js` (on the branch) | `cycle.js` |
| D088 | Water days (5 before a first day to day 2) show as grey marks on the weight chart. | Ivan, 14 Dec 18:56 (yes). | `test/cycle-app-links.test.js` | `cycleMarks` |
| D089 | Ovulation from temperature: 6 baseline readings, then 3 higher, the third ≥ 0.2 °C above. | Standard three-over-six rule; cycle audit 2 checked. | `test/cycle.test.js` | `cycle.js` `cycBbtShift` |
| D090 | Gaps of a pregnancy or a long pause are left out of the cycle model. | Cycle audit 2 (794, 615, 78-day gaps dropped). | `test/cycle-import.test.js` | `cycle.js:94` `cycModel` |

## Count

81 entries (D001–D018, D020–D027, D030–D054, D060–D078, D080–D090; the gaps between groups are left for new rows).
Without a test: D003, D026, D048, D078, D082 (5). Partial, or not on main yet: D014, D015, D037, D038, D040, D045, D051, D087 (8).
