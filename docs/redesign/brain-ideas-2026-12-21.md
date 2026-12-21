# Brain ideas, 21 Dec: strength on a cut, cardio and legs, one recovery budget

Status: **spec and pictures only. No code until Ivan says yes to the pictures** (rule U: spec → mockup → his yes → code).
Ivan, 21 Dec: «Додаємо все. Ну тобто додаємо те, що в нас немає.»
Zone: brains (`domain/learn*.js`, `recovery.js`, `soreness.js`, `load.js`, `day-ready.js`, `explain.js`). Feature A also
touches nutrition (`domain/nutrition.js`, `diet.js`), which is not ours: A is designed as a hand-off, below.

Pictures (iPhone 13, uk, dark; the real app booted through `test/probe.js`, the new cards put in the page only for
the mockup; every number on them is an example):

- `scratchpad/brain-ideas/A-sila-na-sushtsi.jpg`
- `scratchpad/brain-ideas/B-kardio-i-nohy.jpg`
- `scratchpad/brain-ideas/V-resurs-na-sohodni.jpg`

The rules every feature here follows:

- The app proposes and never changes anything by itself. What the person logs always wins.
- Every number shown comes with its figures ("118 → 111 kg"). When there is too little data, the app says nothing.
- Only `ok`, `warn` and `bad` judge a state. Area hues are never used for a state.
- Every abbreviation gets an (i): e1RM, RIR and MEV already have one through `abbrInfo()`. **HRV has none yet**: it
  needs an `ABBR_KEY` entry (`ui/shell.js`) and its text.
- Evidence levels are those of `docs/science/sources.md` (A–D). Combining several signals into one call is our own
  rule (D) wherever the text says so.
- Proposed source rows are numbered S146–S148. S143–S145 are taken by the nutrition branch now in progress
  (`KCAL_STEP`, `BRIDGE`/`BREAK`, `DIET_REVIEW`). The final numbers are assigned at merge.

---

## A. Strength on a cut → offer a slower deficit

### What exists today

- `planReview()` (`domain/nutrition.js:1120`) already has a "strain" branch: on a cut, if more lifts are going down
  than up (`exProgressList`) **and** weight is falling faster than the aim, it offers a calorie figure. Two limits:
  - it runs only for hand-set targets (`dietStyle()!=='auto'`);
  - "more down than up" has no minimum, so one lift down and none up is enough.
- `liftTrend()` (`domain/training.js:336`, S13) is the one rule for "a lift is going down":
  - best e1RM of the last 3 sessions against the 3 before, within 42 days;
  - a change of at least 2.5 % (one rep at ten reps, by Epley);
  - 8 of the 9 session pairs agree.
- `dietTraining()` (`domain/diet.js:573`) already tells training what the diet means:
  - on a cut, the volume ceiling is MAV;
  - on a hard cut (deficit over 500 kcal a day, or faster than 0.75 % a week), no sets are added;
  - it cites `murphy2022`: "a deficit takes away muscle gain, not strength".
  - The training side reads the food side. Nothing yet goes the other way, from training to food.
- In progress, not merged: "Suggested changes" (nutrition worktree, `suggList` / `suggApply` / `suggNotNow` /
  `suggUndo`, step cap `KCAL_STEP` S143, `breakOffer` S144, and a goal-change confirmation).

### The gap

- On the app's own targets (style `auto`), nothing ever links falling strength to the diet.
- On hand-set targets, the check is a loose count. It has no breadth rule, does not check that the drops happened
  inside the cut, and does not leave out a deload, a break or bad sleep.
- There is no single selector both nutrition paths could read.

### The rule

A new selector in our zone, `cutStrength(asOf)` (proposed file `domain/learn-cut.js`). It reads only shared
selectors and stores nothing.

| Step | Rule | Number | Source |
|---|---|---|---|
| 1 | Only during a cut: `curPhase().kind==='cut'`, at least 14 days in | 14 d | the check-in's own settling window, `DIET.LOOP` (S01, C) |
| 2 | Main lifts: compound movements (`ex.t==='compound'`) with a `liftTrend` that is not null | — | S13 |
| 3 | The last 3 sessions of each lift fall inside the cut | 3 | `LIFT_K` (S13) |
| 4 | A lift is down: `liftTrend(...).state==='down'`, a drop of at least 2.5 % with 8 of 9 pairs agreeing | 2.5 %, 8/9 | S13 (arithmetic and our measurement on real data, D) |
| 5 | Broad enough: at least 2 main lifts down, at least half of the main lifts, and more down than up | 2, ½ | **S146, D** |
| 6 | Weight is really falling: `weightPace()` over 21 days, losing and outside its own noise (`dietPace`, not 'edge') | — | S141 |
| 7 | Silent when something else explains it: a deload week, or `dlsQuiet` (a deload or a break of 10+ days in the last 14 days); `deloadSignal` is active (the deload card speaks instead); 2 of the last 3 sessions came after a flagged night (`nightOf().flag`) | — | S03, S17 |

**What X is.** The task asked for "more than ~X % over ~2 weeks".

- X is 2.5 % per lift, agreed by rank over the last 3 sessions. At 1.5 sessions a week, that is about two weeks.
- No study gives a threshold specific to a cut. The premise does have evidence:
  - Murphy & Koehler 2022 (Scand J Med Sci Sports 32:125; meta-analysis, A, checked by web search 21 Dec): a deficit
    held back lean mass gains (ES −0.57, p 0.02) but not strength (ES −0.31, p 0.28). Strength that falls on a cut is
    therefore not the expected cost of a cut. It means the deficit or the recovery is too much.
  - Garthe 2011 (B, from memory, as in S141): athletes losing weight more slowly kept more lean mass and strength.
- The breadth rule (2 lifts, half of them) is ours, D. It follows the same idea as "several movements" in the deload
  signal (Grgic 2020: a single test varies by about 4 %).

**What is offered.** One step down a ladder per check-in, and never more than that:

1. Aggressive (0.75–1 % a week) → recommended (0.5–0.75 %).
2. Recommended → cautious (0.25–0.5 %).
3. Cautious → the diet break already being built (`breakOffer`, 1 or 2 weeks at maintenance, S144).

The calorie change is capped by `KCAL_STEP` (S143: at most 10 % and 250 kcal a week). The goal stays the same: it is
still a cut. The goal-change confirmation is not used, because the goal does not change.

**Worked example** (the mockup):

- 84 kg, recommended preset (aim 0.6 % a week = −0.50 kg).
- Measured pace: −0.62 kg a week.
- Lifts: squat 118 → 111 (−5.9 %, down), bench 96 → 92 (−4.2 %, down), Romanian deadlift 140 → 140 (holding).
  2 of 3 are down.
- Offer: rate 0.6 → 0.375 %.
- Calories: (0.6 − 0.375) % × 84 kg = 0.189 kg a week × 7700 / 7 = 208 kcal a day → +210 (under the 250 cap).
  So 2 150 → 2 360.

### The hand-off (no duplication)

- **Ours:** `cutStrength()` returns
  `{lifts:[{exId, ref, now, d, state}], down, up, main, pace:{perWeek, aim}, next:{preset}|{break:true}, quiet:'deload'|'night'|null}`,
  or null.
- **Nutrition's** `suggList()` adds one kind, `'strength'`, placed after `goal` and `break` and before `kcal`:
  - it is shown when `cutStrength()` is non-null and the person has not said "Not now" in the last week
    (`food.suggNoStrength = 'YYYY-MM-DD|<preset>'`, per-field sync like `suggNoKcal`);
  - `suggApply('strength')` sets the slower preset through the existing phase writer (`planPhase` / `startPhase`,
    same kind) with `phaseNote('strength', …)`, so `phaseStory()` can say who slowed it and why;
  - Undo uses the same pattern as `suggUndoKcal`.
- `planReview()`'s `strain` branch reads `cutStrength()` instead of its own count, so the two paths can never
  disagree.
- For style `auto` this is the only way strength reaches the diet. For `manual` / `macros` it replaces the
  "strain" figure.
- **Order of work:** nutrition's Suggested changes merges first. Then one ticket from us (`learn-cut.js` and its
  tests) and one from nutrition (the `'strength'` kind and its strings). We do not edit their files.

### Data and Rule E

- **Import:** nothing new. It reads `ST.sessions` (Hevy, Garmin strength, the logger), `ST.profile.bw` and the food
  phase.
- **Export / sync:** the only new stored value is the person's answer, `food.suggNoStrength`, which goes in
  `SYNC_FIELDS`. The phase change itself is already in the export and in `ST.phlog`.
- **Who reads it:** nutrition (`suggList`, `planReview`), the coach (the "lifts falling" line could point to it) and
  the weekly report.
- **Shown:** on Food, in the Suggested changes card (variant 1), plus one pointer line on Sport (variant 2). The (i)
  carries the arithmetic and the evidence level.
- **Tests:** real Hevy history (the owner's squat and bench) inside a cut phase built in the fixture. Expected values
  worked out by hand from S13. Mutation checks on steps 4–7.

### Risks

- **A short cut has little data.** Two weeks in, 3 sessions of each lift often do not all fall inside the cut. The
  answer is silence, which is honest but late.
- **Technique or exercise changes** read as a drop. `LIFT_GEAR` handles an equipment step. A swap of variation makes
  the lift a new one, so its `liftTrend` is null.
- **Illness** is not in the data. Strength falls, and the app offers a slower cut. The cost is small (a slower week),
  and "Not now" answers it.
- **Two cards on one subject:** if the deload signal and this both fire, the deload wins (step 7), so the person is
  never told two different remedies.

---

## B. Cardio eats the legs

### What exists today

- `cardio-rest.js` (S43). After a ride, run, hike, ski and so on, the legs (quads, hamstrings, glutes, calves) count
  as recovering for:
  - 8 h at Load 20–50;
  - 24 h at Load 50–100;
  - 48 h above 100 for a run or a hike.
- After a swim, the upper body counts as recovering in the same way.
- `cardioTired()` (`:65`) → `cardioTiredInto()` (`:83`) → `muscleTiredness()` (`week-flow.js:70`) → `weekRecDay()`
  (`week-flow.js:79`): the recommended day moves away from legs.
- **Volumes are not touched** (file comment, lines 29–31). There is no number on screen saying which run or how long.
- `learn-obs.js:80` `lrnAfterCardio`: an MRV break right after cardio counts as half evidence (`LRN.half`).
- `train-load.js` (S07): Load per activity, plus Fitness, Fatigue and Form.

### The gap

1. If the person trains legs inside the window anyway (no other open day, or they choose it), nothing changes in
   the session.
2. The person never sees why the day moved.
3. There is nothing about the long run: whether their running is costing their legs, measured on their own history.

### What the evidence actually says

- **Wilson JM et al. 2012**, J Strength Cond Res 26:2293–2307 (meta-analysis, A; checked by web search 21 Dec,
  figures not re-read). Across 21 studies:
  - running alongside strength training cost hypertrophy and strength; cycling did not;
  - the frequency (r −0.26 to −0.35) and duration (r −0.29 to −0.75) of endurance work were linked to smaller gains.
- **Schumann M et al. 2022**, Sports Med 52:601–612 (meta-analysis of 43 studies, A; checked by web search):
  - no interference on average with maximal strength (SMD −0.06) or whole-muscle hypertrophy (−0.01);
  - explosive strength was blunted (−0.28), more when both were done in the same session than when they were ≥ 3 h
    apart.
- **Lundberg TR et al. 2022**, Sports Med 52:2391–2403 (A; checked by web search): muscle fibre hypertrophy slightly
  smaller (−0.23), clearly so for type I fibres with running (−0.81), preliminary.
- **Sporer & Wenger 2003** (B, S43): leg strength is down 4–8 h after cardio and back by 24 h.

**Honest reading:**

- The acute effect (hours to a day) is real.
- The chronic effect is small on average, depends on mode (running more than cycling) and dose, and differs from
  person to person.
- So the app **moves** leg work and offers a **lighter session** when it cannot be moved. It does **not** cut the
  week's leg volume or lower MEV/MRV on population evidence. The long-run advice is shown only when the person's own
  history proves it.

### The rule

| Part | Rule | Number | Source |
|---|---|---|---|
| B1 Move | As today, `weekRecDay`. New: the day card says why, with the activity's date, time, distance, minutes, Load and when the legs are ready | windows of S43 | S43 (B time course, D bands) |
| B2 When legs cannot move | Starting a day whose muscles `cardioTired()` still holds opens a short choice (a popup, no typing). **Variant 1:** same weight, 1 rep fewer, +1 RIR on the leg compounds (`nightLighter` shape), sets as planned. **Variant 2:** −1 set on each leg movement, weight as planned, never under the week's MEV of that muscle | 1 rep / 1 set | Sporer & Wenger 2003 (B); the size of the step is ours, D, the same step night.js uses (S17) |
| B3 Same day, order | Cardio logged or planned less than 3 h before the leg session: one line, "legs first, or 3 h apart" | 3 h | Schumann 2022 (A) |
| B4 Own-data insight | Leg compound sessions inside a cardio window against outside it, each session's best e1RM against the median of the 42 days before (the `nightResidual` method); shown only with at least 8 sessions inside and a drop over 2 standard errors of the person's usual spread. Advice: keep 3 h apart or use different days; swap one run a week for a ride | 8, 2 SE, 42 d | gates reused from S17 (D); advice Wilson 2012, Schumann 2022, Lundberg 2022 (A) |

Proposed row **S147**: the B2 step, B3's 3 h, and B4 reusing S17's gates.

### Data and Rule E

- **Import:** `ST.activities` (Garmin, Strava files, typed, and cardio inside a logged session through `sessCardio`).
  Already imported, exported and synced. Nothing new is stored except the person's choice for the day: a decision
  `ST.learn.dec['legs:<date>'] = {choice:'rir'|'sets'|'plan', at}`, in `SYNC_DECISIONS` (`learn.dec.*` is already
  there).
- **Who reads it:**
  - the logger targets;
  - `learn-obs` (already: half evidence);
  - the weekly report (the B4 line);
  - C below, as a muscle-specific input.
- **Shown:** the Sport day card (B1), the start-of-session choice (B2), the Sport or Analytics insight card (B4).

### Risks

- **Load needs thresholds** (heart rate or pace). Without them `loadOfAct` is null, and nothing is said. Many new
  users hit this. Pointing them to thresholds is a separate ticket.
- **Watch time zones:** `cardioEndMs` uses local time. A run recorded abroad can shift the window by hours.
- **Two "lighter" offers on one day** (short night + run). They go through C's single budget, so only one card
  shows.
- **B4 needs months of history:** silence for most people, which is honest.

---

## C. One recovery budget

### Map: who does what today

| Signal | Where | What it decides | Window and rule |
|---|---|---|---|
| HRV, sleep, resting HR — one night | `activities.js:174` `hrvState`, `:184` `rhrState`, `:193` `sleepState` (S02, S40) | the shared reading rule | 30 nights before, at least 14; ln HRV < mean − 1 SD; sleep < 6 h or 90 min under the median |
| Morning verdict | `activities.js:238` `recoveryRead`, verdict at `:265` | Health and Activities card: go / careful / easy | 2 bad, or short sleep + 1 more = easy |
| Logger hint | `day-ready.js:27` `dayReady`, `:38` `readyAdjust` | −1 rep, +1 RIR | HRV low or sleep low. **No screen calls it today** (grep: no caller outside its own file and the strings) |
| Lighter-day offer | `night.js:42` `nightOf`, `:91` `nightProof`, `:114` `nightOffer`, `:125` `nightLighter` (S17) | the logger offer (`screen-train.js:589`) | short night AND body low, and only after 8 of the person's own sessions prove a drop |
| A night, for learning | `learn-obs.js:66` `lrnBadNight` | MRV evidence weight | **its own rule**: raw HRV (not ln), 10 readings, `LRN.badSleep` 360 |
| A week of recovery | `deload-signal.js:147` `recoveryWeek`, `:172` `dlsRecovery` (S03) | the deload proposal (with strength) | 7 days against 28, z 0.5 |
| Strength held lower | `deload-signal.js:125` `strengthHeld` | the deload proposal | twice in a row, 3+ movements |
| Periods over time | `recovery.js:106` `recoverySummary`, `:202` `recoveryPatterns`, `:430` `recoveryFocus` (S41) | Health analytics | periods and patterns, not today |
| Soreness | `soreness.js:34` `soreNow`, `:44` `soreStrongNow`, `:92` `soreTired` | the recommended day | strongly sore = recovering |
| Cardio | `cardio-rest.js:65` `cardioTired` | the recommended day | S43 windows |
| Fatigue | `train-load.js:272` `loadWarnings` ('tired'), `:253` `loadState` (S07) | the deload fallback, Load screen | Form < −30 % on 5 of 7 days |
| Deficit | `nutrition.js:1221` `dietSetsRule`, `:1195` `trainingLimits`, `diet.js:573` `dietTraining` | no added sets on a hard cut, MAV cap | 500 kcal / 0.75 % |
| Cycle | `cycle.js:276` `cycPhaseOn`, `:345` `cycPattern` (S18) | Cycle screens only; **training never reads it** | own pattern from 3 cycles |

### The overlaps

1. **One night is judged three ways.**
   - Rule S02 is used by `dayReady`, `nightOf` and `recoveryRead`.
   - `lrnBadNight` has its own rule: raw HRV, 10 readings, a 360-minute fixed cut. It can call a night bad that the
     Health card calls normal, and the other way round.
   - Fix: `lrnBadNight` reads `hrvState` / `sleepState`. Small, our zone, its own ticket.
2. **Three outputs for one morning.**
   - `recoveryRead` says "careful" on HRV low alone.
   - `dayReady` would say −1 rep. It is not wired, so the person sees nothing in the logger.
   - `nightOffer` stays silent, because it needs a short night and personal proof.
   - The same morning reads differently on Health and on Sport.
3. **Two versions of "sleep is low".** `sleepState.lvl` (bad or warn) against `nightOf.short` (bad only). Both
   are defensible, but they should be named differently on screen.
4. **Mean and SD are computed in four places** (`readMean`/`readSD`, `nightMean`/`nightSD`, `dlsVal` + inline SD,
   `lrnBadNight` inline). Same arithmetic, separate copies.

### The proposed model: `dayBudget(date, mesoDay)`

One selector in `day-ready.js` (our zone), replacing `dayReady`. It reads everything through the shared selectors
above and stores nothing.

**Inputs that apply to the whole body** (each adds 0 or 1 point; each needs its own baseline, otherwise it is "no
data"):

| Input | Counts when | Baseline needed | Source |
|---|---|---|---|
| HRV | `hrvState(date).low` | 14 of 30 nights | S02 (B) |
| Sleep | `sleepState(date).lvl!=='ok'` | 14 of 30 nights | S02 (A), S40 |
| Resting HR | `rhrState(date).high` | 14 of 30 nights | S02 |
| Fatigue | `loadWarnings(date)` has `'tired'` | 42 days of Load | S07 (B/C) |
| Cycle | only when `cycPattern` found the person's own lower e1RM in this phase (≥ 3 cycles, 95 % interval off zero) **and** the person has given the cycle consent | 3 cycles | S18 (D); McNulty 2020, Sports Med 50:1813 (A, checked by web search): on average performance is "trivially" lower in the early follicular phase, low-quality evidence, "a personalised approach" — so no population rule |

**Context, shown but never counted:**

- **Deficit** (`dietSetsRule`). The plan already stops adding sets on a hard cut. Cutting today's sets because of the
  diet alone has no support: `roth2022`, already cited in `dietTraining`, linked lower volume with more lean-mass
  loss.
- **Soreness** (`soreNow`).

**Inputs that apply to particular muscles**, never to the whole budget:

- strongly sore (`soreStrongNow`);
- cardio window (`cardioTired`).

These muscles get B2's step. Everything else follows the systemic points.

**Combining (D, our rule).** It keeps `recoveryRead`'s existing count, so Health and Sport finally agree:

| Points | Today | Example: Upper Heavy, 27 sets |
|---|---|---|
| 0 | as planned, 100 % | 27 |
| 1 | sets as planned, +1 RIR on compounds (= today's `dayReady`, now wired) | 27 |
| 2 | −1 set on each compound movement, about 85 % | 23 of 27 |
| ≥ 3 | −1 set on every movement, about 70 %; never under 1 set per movement or under the week's MEV of a muscle | 19 of 27 |

Proposed row **S148**: the point count, 85 %, 70 % and the 2-input minimum.

- Level D: no study validates a composite score.
- Saw AE et al. 2016, Br J Sports Med 50:281 (systematic review, A; from memory, not re-checked): the person's own
  feeling tracks training load better than the objective markers. That is why soreness stays a direct input and why
  "As planned" is always one tap away.
- Bell 2023 (S03): deload decisions are made on performance and fatigue together.
- The 85 / 70 % are between "as planned" and a deload week (about half the volume in RP practice, C). They are ours,
  D.

**Silence:**

- fewer than 2 systemic inputs with a baseline: no card and no number;
- a deload week;
- `deloadSignal` active: the deload card speaks instead.

**Night offer:**

- `nightOffer` stays. It is the personal-proof path.
- When it is shown, the budget's 1-point line is not, because the remedy is the same.
- Long term, both could be one card. That is an open question for Ivan, not decided here.

### Data and Rule E

- **Import:** Garmin dailies (`ST.daily`), activities, sessions, the soreness check-ins (`ST.soreLog`), food phase,
  cycle. All of it is already imported, exported and synced.
- **New stored data:** only the person's answer for the day, `ST.learn.dec['budget:<date>'] = {choice:'take'|'plan', pts, at}`
  (`SYNC_DECISIONS` already covers `learn.dec.*`).
- **Who reads it:**
  - the logger targets;
  - `learn-obs`: a session taken on a reduced budget is weaker evidence about MRV, like a bad night now (`LRN.half`);
  - the weekly report ("3 days on 85 %");
  - Health's morning verdict, through the same point count.
- **Shown:** the Sport day card, as variant 1 (its own card) or variant 2 (one row → sheet). Every row shows its
  number, the person's usual and an `ok` / `warn` / `bad` word.

### Risks

- **False calm or false alarm.**
  - Each input has a 1 SD band, so about 1 day in 6 is "low" for each by chance alone.
  - With 3 inputs, 2 of them low together happens by chance a few days a month.
  - The step is small (−1 set), and "As planned" is always one tap.
- **Garmin data arrives late.** A night not yet synced at 7 am reads as "no data". The card appears after the sync
  through `renderBg()`.
- **Cycle data is special-category health data (GDPR art. 9).** It may be read for training only under the cycle's
  own consent (branch `pr/cycle-its-own-gdpr-consent…`). The privacy page must name the use (memory note: privacy
  pages are updated with any change to what is used). Until that is settled, the cycle input stays off.
- **One number looks more certain than it is.** The (i) says level D in plain words.

---

## Open questions for Ivan (real choices only)

1. **A — where:**
   - variant 1: only in Food's Suggested changes;
   - variant 2: also one pointer line on Sport.
2. **B — when legs cannot move:**
   - variant 1: same weight, 1 rep fewer;
   - variant 2: 1 set fewer per leg movement.
   - Variant 1 keeps the week's volume; variant 2 keeps the weight.
3. **C — look:**
   - variant 1: its own card above the day, with all signals;
   - variant 2: one row inside the day card, opening a sheet.
4. **C:** should the lighter-day offer (`night.js`, personal proof) fold into the budget card, or stay a separate
   offer?

## Not verified

- The papers' numbers were checked through search summaries, not read in full: Wilson 2012, Schumann 2022, Lundberg
  2022, Murphy 2022, McNulty 2020.
- Garthe 2011 and Saw 2016 are from memory.
- The 2.5 % / 2-lift / 85 % / 70 % / 3-point rules are not tested on the owner's real data yet. The next step after a
  yes is to run them over the real Hevy and Garmin history and report how often each fires.
- The nutrition hand-off is designed against unmerged code in another worktree. Names may change before it merges.
- The mockups are the real app with injected cards. Layout-lint and a11y-lint were not run on them (no code).
