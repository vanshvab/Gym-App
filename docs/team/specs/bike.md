# Bike profile: gap audit, spec and build order (for Ivan's yes, before any code)

Ivan, 22 Dec 2026: «також можеш запустити роботу з вело профілем, має бути як в training peaks навіть краще».
Earlier, 14 Dec: «Арсенал training peaks для байка» (`coach-accounts.md` 6.5).
Status: **proposal. Nothing here is built.** Code audited at `c3817924`. Builds on `docs/redesign/load-model.md`,
`calendar.md`, `flows.md` §6 and `architecture.md` §6; where this file is silent, they decide.
Mockups: `overhuman-reports/bike-2026-12-22/index.html` (outside the repo).

## Коротко для Івана

- **Більша частина розрахунків уже є, але їх не видно.** Навантаження, Фітнес, Втома, Форма, пороги з історією, зони й
  кроки тренувань пораховані в коді, а екранів для них немає. Тому перші результати буде видно швидко.
- **Чого справді бракує:** календаря «план і факт», читання файлів поїздок (відрізки, рекорди, крива потужності),
  екрана поїздки, конструктора, прогнозу до старту й надсилання на пристрої.
- **Твоя історія здебільшого без потужності:** з 543 поїздок у твоєму архіві потужність є в 11, а пульс у всіх. Тому
  все головне має працювати з пульсу, а ватти лише додають точності.
- **Де краще за TrainingPeaks:** зал і вело в одному календарі; поїздка впливає на пораду щодо ніг у залі; кожна порада
  показує, з яких чисел вона взялась; працює без датчика потужності й без годинника; поріг ніколи не змінюється без
  твого «так».
- **Потрібні твої рішення** (розділ 5): вигляд екранів, два виправлення розрахунків, де зберігати посекундний запис.
- Годинники, браслети, датчики й інші програми: окремий файл `devices.md`.
- Від тебе також залежать заявки на офіційний доступ: Garmin Training API, Zwift, Wahoo.

## 1. TrainingPeaks against us

**How TrainingPeaks was checked.** Its help centre answered HTTP 403 to every direct read, so no help page was opened.
The left column comes from search-engine excerpts of the pages linked, and each needs a look by a person before we
quote it anywhere. Points with no support even in an excerpt are listed under the table as unverified.
`H/` = `https://help.trainingpeaks.com/hc/en-us/articles/`. All code paths are under `public/js/`.

| TrainingPeaks | We have today | Gap | What we do, and where it is better |
|---|---|---|---|
| **Threshold and history.** Dated history with who changed it (Premium or coach); a notice when a ride suggests a new one ([H/204073584](https://help.trainingpeaks.com/hc/en-us/articles/204073584), [H/38282119235469](https://help.trainingpeaks.com/hc/en-us/articles/38282119235469), [H/204072304](https://help.trainingpeaks.com/hc/en-us/articles/204072304)) | Partial. Dated values `domain/thresholds.js:46` `thrAt`, `:48` `thrSet`; proposal `:118` `thrPropose`; merged by decision time (`SYNC_DECISIONS`, `data/sync.js:234`) | No screen calls either function, so a power threshold cannot be set in the app. No test protocol. The proposal reads the whole-ride average, not the best 20 min | Zones screen with history, a test, a proposal that shows its arithmetic. **Better:** never changes by itself, never lowers by itself; past load is not rewritten |
| **Zones.** Several calculators and custom zones ([H/360017420092](https://help.trainingpeaks.com/hc/en-us/articles/360017420092), [H/15526591385741](https://help.trainingpeaks.com/hc/en-us/articles/15526591385741)) | Domain only: five power and five heart-rate zones, `domain/thresholds.js:29`, source S42 | No screen. Custom zones absent | Show the same five. No custom zones in v1: planned steps already take any % range |
| **Ride analysis.** Power, heart rate, cadence; laps; custom selections; climbs ([H/36837856738957](https://help.trainingpeaks.com/hc/en-us/articles/36837856738957), [H/208916857](https://help.trainingpeaks.com/hc/en-us/articles/208916857)) | Partial. Import keeps average and weighted power, cadence, max pulse and seconds in heart-rate zones (`domain/garmin.js`, `garminActivity`); the sheet `ui/screen-activities.js:67` shows none of these | No laps, no trace, no power zones. `domain/fit.js` reads strength files only; `data/garmin.js:41` stops at any other | A ride screen: facts, against the plan, trace over its target, intervals, zones, best efforts. **Better:** the last block says what the ride changes in the gym |
| **Best efforts and power curve** ([H/115001332452](https://help.trainingpeaks.com/hc/en-us/articles/115001332452), [H/39623285599245](https://help.trainingpeaks.com/hc/en-us/articles/39623285599245)) | Missing | Needs second-by-second files | Measured bests only, 5 s to 1 h, over 90 days, a year, all time. E-bike rides left out |
| **Fitness, fatigue, form over time** ([H/210442928](https://help.trainingpeaks.com/hc/en-us/articles/210442928)) | Domain only: `domain/train-load.js:243` `loadSeries`, `:253` `loadState`, `:272` `loadWarnings`; used by `domain/day-ready.js:163` and `domain/deload-signal.js:182` | Nobody can see it | Two tiles and one screen, in our words. **Better:** gym sessions count in the same load; a word beside the number; silence until 42 days |
| **Calendar, planned against done** with colours: within 20 % green, further off yellow, orange, red if not done ([user guide](https://www.trainingpeaks.com/learn/trainingpeaks-athlete-user-guide/), [H/231472468](https://help.trainingpeaks.com/hc/en-us/articles/231472468)) | Missing. The model is written (`calendar.md` 3.1), no `ST.cal` in code | All of it | One calendar for gym and bike. Approved rule: 80–120 % Done, 50–80 % Partly, over 120 % Over plan, below 50 % Missed (`load-model.md` 2.6). **Better:** always a word, never colour alone |
| **Workout builder.** Steps, repeats, ramps; targets by threshold %, pulse, pace or effort; cadence ([H/235164967](https://help.trainingpeaks.com/hc/en-us/articles/235164967), [H/115003760832](https://help.trainingpeaks.com/hc/en-us/articles/115003760832)) | Domain only: `domain/workout-build.js:85` `stwTotals`, `:113` `stwCheck`, `:169` `stwSave`. Steps, repeats, ranges, power or pulse, cadence | No screen; no ramp step; no effort target | Builder screen; add both. **Better:** watts beside % at once, on the athlete's threshold of that day |
| **Workout library** ([H/231470308](https://help.trainingpeaks.com/hc/en-us/articles/231470308)) | Domain only: five templates `domain/workout-build.js:148`, own list `ST.stw` | No screen | "My workouts" with our own templates; more are added only with a source |
| **Plan to race day.** Annual plan by load, fitness projected to the event ([planning article](https://www.trainingpeaks.com/learn/articles/a-look-at-planning-by-tss-with-the-new-atp/), [H/224662768](https://help.trainingpeaks.com/hc/en-us/articles/224662768)) | Missing: no events, no `loadForecast` | All of it | Race date, projection from the rides actually planned, a taper offered as a proposal. No year-long periodisation in v1 |
| **Devices and indoor platforms.** Garmin, Zwift, Wahoo and others; .ZWO, .FIT, .ERG, .MRC export ([H/115000325647](https://help.trainingpeaks.com/hc/en-us/articles/115000325647), [H/360020392591](https://help.trainingpeaks.com/hc/en-us/articles/360020392591)) | Partial. `domain/garmin-workout.js:122` `gwCardio` already turns bike steps into Garmin steps; the app sends strength only; the server answers `garmin.training_off` (`worker/garmin.js:589`) | Approval by Garmin; no file writer | Garmin Training API first; files as a fallback (2.7); Zwift and Wahoo only after partner approval |
| **Gear.** Distance per bike or shoes, web only ([H/231472468](https://help.trainingpeaks.com/hc/en-us/articles/231472468)) | Missing | All of it | Bike and parts with distance and "check at N km" set by the person. Last in the order: it changes no training decision |
| **For a coach.** Library, assigning, compliance at a glance, comments ([H/231470308](https://help.trainingpeaks.com/hc/en-us/articles/231470308), [home view](https://www.trainingpeaks.com/blog/announcing-the-new-home-view-for-coaches/)) | Shape agreed, not built here (`coach-accounts.md` 6.5) | Needs `ST.cal` and the server | See 2.4. **Better:** a coach's workout and threshold are offers the athlete accepts |
| **Sensors live.** Not claimed for TrainingPeaks | Domain only: `domain/ble.js`, `domain/ble-session.js` | No use of `navigator.bluetooth`; iPhone Safari does not offer it | Waits for the native wrapper; not in this plan |

**Not verified about TrainingPeaks:** export to Hammerhead; which formats each plan level exports (pages disagreed); how
comments on a workout behave; whether its future fitness line is drawn dashed; current prices and the Premium border.

**Names.** NORMALIZED POWER, INTENSITY FACTOR and TRAINING STRESS SCORE appear in TrainingPeaks' trademark
[filings](https://trademarks.justia.com/owners/trainingpeaks-llc-4253944); their present legal status was not confirmed.
The UI says Load, Fitness, Fatigue, Form, Weighted power and "% of threshold" (decision Q2, `test/no-terms.test.js`).

## 2. The bike profile

### 2.1 Fields, and the decision each number changes

| Field | Where from | What it decides |
|---|---|---|
| Threshold power, dated | test, typed, or accepted proposal | power zones, watts in planned steps, Load of rides with power |
| Threshold and maximum heart rate, dated | test, typed, or estimate marked "≈" | heart-rate zones, Load without power |
| Weight | the existing weight log, never copied | W/kg only |
| Best efforts | ride files | the threshold proposal; the curve |
| Fitness, Fatigue, Form | `loadState` | day readiness and deload signal (already), race-day projection |
| Usual week: hours, days | past rides, corrected by the person | what "over the usual" means in planning |
| Race: date, name, distance, climb | the person | the projection and the taper offer |
| Equipment: power meter, trainer, watch | what past rides carried; the person can correct | which targets the builder offers first |
| Bikes and parts | the person | a service reminder, nothing in training |

A number with no decision is not on the bike home. Work in kJ and cadence stay on the ride screen.

### 2.2 The home screen

Order in the mockup: today against the plan, next workout, Form and Fitness, the week, the four existing week tiles,
profile, recent workouts, Log a finished workout, Manage; planning ahead (`sportPlan`) stands above them all. Everything in `viewEndur` (`ui/screen-sport.js:49`) stays, including the
"against last week" line under Time. The one text that goes is the "coming" note
(`nd.soonSport`), piece by piece as each promise becomes real. The ride's details move from a sheet to a screen;
all its cells stay. Both are changes to existing screens, so they are part of choice A.

### 2.3 Data model

- `ST.thr`, `ST.stw`: as they are. `ST.cal`: as `calendar.md` 3.1. Steps are copied into the entry, not referenced.
- On an activity, optional and synced: `laps`, `best` (duration → watts) and a power histogram in 10 W bins.
  Zones are computed from the histogram on reading, so a corrected threshold never leaves stale zone times.
- The trace (one point a second) never goes into `ST`: it stays in the device store, like photos
  (`data/photos.js`). A device without it shows the summary and says the trace is on the other phone.
- Export carries laps, bests, calendar, events and gear. Removal goes through `dropRec`.

### 2.4 Coach compatibility

The body of a coach's bike workout is the same `stw` steps in % of threshold. Accepted, it is the athlete's own `ST.cal`
entry with `by:{k:'coach'}`; watts are resolved on the athlete's device. A coach's threshold arrives as a `thr` proposal
and shows in the same card as the app's own. Lap numbers are stable, so a note can attach through `sub`.

### 2.5 Proposed changes to existing calculations (none made; P1 done 23 Dec; the others each need Ivan's yes)

- **P1. Planned bike load. DONE** (Ivan, 23 Dec: «думаю так, роби професійно»). `stwTotals` added squares step by step, while a done ride uses weighted power, so a workout
  ridden exactly as written read high. Measured on our templates: recovery 1.00, endurance 1.02, sweet spot 1.10,
  threshold 1.11, short hard intervals 50.7 → 61.4 = **1.21, that is "Over plan"**. Proposal: plan the load through
  the weighted power of the expanded steps, the same formula as the done ride. The mockups show P1.
  Heart-rate workouts were not measured; the same check on them belongs to that PR.
- **P2. Highest heart rate seen.** `hrMaxSeen` (`domain/thresholds.js:65`) takes the third-highest maximum as soon as
  there are three activities. After three easy demo rides the threshold came out near 120 bpm and the load too high.
  **Built** (Ivan, 23 Dec): what was seen counts once it is within 10.8 beats (S277) of the age formula; until then the formula stands.
- **P3. Best 20 minutes.** Not a new rule: `load-model.md` 2.6 already says best 20 min in 42 days × 0.95. **Built**
  (Ivan, 23 Dec): a ride read from a file gives its measured best 20 minutes (`best[1200]`), any other its average, which can only be lower.

### 2.6 Science

- Load, zones, the 42 and 7 day constants and leg recovery keep their rows (S07, S42, S43).
- Taper: [Bosquet 2007](https://pubmed.ncbi.nlm.nih.gov/17762369/), 27 studies: two weeks, volume down 41–60 %,
  intensity and frequency kept. Agrees with [Wang 2023](https://pubmed.ncbi.nlm.nih.gov/37163550/). Gets its own row
  in `sources.md`. "Fresh" on race day describes the projection; it does not promise a result.
- No modelled power curve: how well such models hold at the ends is disputed
  ([Drake 2023](https://link.springer.com/article/10.1007/s00421-023-05274-5), read in excerpt only). We show what was measured.

### 2.7 Workout files for other platforms (Ivan, 22 Dec: «давай додамо») — how

- **One quiet row**, "Send to…", in the workout's menu. Never a card on the home. The person picks the platform, not the format;
  the choice is remembered. Where an official connection works, it stands first and the file goes under "Other ways".
- **First: .ZWO** (Zwift, MyWhoosh, ROUVY, Karoo). **Then .FIT** for a Garmin Edge by cable. **.ERG** only if someone asks:
  it holds power alone and no names of steps.
- **Phone first.** Zwift takes the file only through a computer; so on the phone the row opens the share sheet (Files, AirDrop,
  mail) and says in one line what to do on the computer. On the desktop it downloads.
- **% of threshold, not watts**, in .ZWO, so the file follows the threshold set in Zwift; the screen says to keep both the same.
- A step by heart rate or effort has no equal in a power file. It is never turned into guessed watts: the row says which steps
  do not fit, and offers .FIT for a watch.
- The file is a copy: a workout changed later says "the file is from an older version", and offers it again. A done ride comes
  back the usual way and is matched to the plan by day; the file makes no second entry.
- **To check before writing the instruction:** the folder on Windows. Zwift's help names `Documents/Zwift/Workouts/<id>`, while
  2026 [forum threads](https://forums.zwift.com/t/help-custom-workout-import/669686) say it moved to `%LocalAppData%\Zwift`;
  on Mac the [help page](https://support.zwift.com/en_us/custom-workouts-ryGOTVEPs) still names Documents. `architecture.md` 6.5a has the old path only.
- **Built, 23 Dec:** the files (`domain/workout-file.js`: `wofZwo`, `wofFit`) and the row on a planned workout (`ui/workout-send.js`). The
  "older version" notice waits for `calSent`; a line says that the file is a copy. Garmin's own decoder reads every .FIT it writes; nobody has opened a .ZWO in the real Zwift yet.
- Tests: T54 (every template reads back the same); a workout with a pulse step is refused with the reason; opening in the real
  Zwift is a check by a person.

### 2.8 Pause and shift, and the phone first (research of 22 Dec) — proposal

The complaint: one illness or missed week breaks a plan, and a hard workout cannot be changed from a phone. Mockup of
23 Dec: `overhuman-reports/step5-2026-12-23/` (outside the repo). Nothing here is built.

- **Two choices, both shown before they happen:** move everything from today by N days, or skip those days and keep the
  rest on its dates. The sheet names the next workout with its old and new date and how many workouts fall out.
- **A race never moves.** When a shift runs into it, the workouts that no longer fit are named, easy ones first, never
  the race week itself. Undo returns every date.
- **No reason is asked.** Illness is health data and the shift does not need it.
- Only planned entries move; a done workout and a day pinned by the person stay. Each moved `ST.cal` entry is a stamped
  decision, so two phones agree. A coach's entries move for the athlete, and the coach sees it.
- The app does not make the first week back easier by itself: that would be a new rule and needs a source and Ivan's
  yes. The race projection reads the lower Fitness from the days off anyway.
- **The builder (PR 7) is made for the phone first**, as already drawn in the bike mockups; the wide layout follows.
- Tests: shift over a race, over a done ride, over a month end and a clock change; undo; the same shift on two devices.
- Build: with PR 6 (calendar screens); the arithmetic in `domain/calendar.js` with PR 5.

## 3. Sources, and what the person sees without them

The owner's archive (`test/fixtures/real/garmin-ivan-anon.json`): 543 rides, all with heart rate, 541 with heart-rate
zones, **11 with power, all indoor**. Without a power meter is the main path, not an edge case.

| Feature | Needs | No power meter | No Garmin | Too little data |
|---|---|---|---|---|
| Load | time plus power, pulse or effort | from heart rate, and says so | ride file, or time and effort 1–10 | from the first ride |
| Zones | a threshold | heart-rate zones | the same after typing a value or a test | estimate from age, marked "≈" |
| Fitness, Form | load over days | the same | the same | Fatigue from day 14; Fitness and Form from day 42, with the date |
| Ride trace, laps | ride file | pulse, speed, cadence | .FIT, then .TCX and .GPX | summary only; the screen says what is missing |
| Power curve | files with power | row not shown; the source list says what a meter adds | files work | from the first ride with power, saying how many rides it holds |
| Calendar | nothing | targets by pulse or effort | the person marks the workout done | works from day one |
| Race projection | 42 days and a plan | the same | the same | the date and plan show, the projection does not |
| Send to a device | Garmin approval | heart-rate targets | file, (2.7) | works |

By hand the app has no effort field today (`ui/screen-activities.js:7`), although `loadOfAct` already accepts effort. PR 3 adds it.
Whether the present Garmin connection can hand over original ride files was not checked; the archive import can.

## 4. Build order

One PR per line. New files get an `owners.md` row first; strings go through 🌐 as one shared ticket at a time.

| # | PR | Owner and files | Tests |
|---|---|---|---|
| 1 (built, 23 Dec) | Form and Fitness screen and tiles. Domain is ready, so this shows first | sport: `ui/screen-form.js`, `ui/screen-sport.js` | series against hand-worked 42/7 day values; days 13, 14, 41, 42; Back |
| 2 (built, 23 Dec, P2 with it) | Thresholds and zones screen, typed value, test, proposal card; P2 if yes | sport: `ui/screen-zones.js`; endurance: `thresholds.js` | a new value leaves past Load alone; "Not now" survives reload and sync; three easy rides |
| 3 (built, 23 Dec, without the effort field) | Ride screen from fields already imported; effort in the manual form | sport: `ui/screen-act.js`, `ui/screen-activities.js` | every old cell found (`ui-inventory`); rides with power, pulse only, neither |
| 4 (built, 23 Dec) | `ST.cal` in state and sync | tech: `data/sync.js`, `core/**` | two devices move one entry; removal; size with 2,000 entries |
| 5 (built, 23 Dec, no screen) | `domain/calendar.js`: plan and done linked, states; P1 if yes | endurance: `calendar.js`, `workout-build.js` | borders 50, 80, 120 %; two rides in a day; each template ridden as written is Done |
| 6 (built, 23 Dec, no month view) | Calendar screens, phone and wide; home shows the plan | design, sport: `ui/screen-cal.js` | totals equal the sum of days; layout-lint on three iPhones and wide |
| 7 (built, 23 Dec, without ramps and effort) | Builder and "My workouts"; ramp step, effort target | endurance: `workout-build.js`; sport: `ui/screen-build.js` | draft survives reload; steps read back the same; Garmin steps for ramp and effort |
| 8 | Ride files: .FIT, then .TCX and .GPX; laps, bests, histogram; trace in the device store; P3 | import: `fit.js`, `ride-file.js`, `data/garmin.js`; endurance: `endur-records.js` | real files only; bests by an independent slow search; duplicate of a Garmin ride; state size |
| 9 (built, 24 Dec) | Trace, intervals and best efforts on the ride screen | sport: `ui/screen-act.js` | pauses; missing power; no trace on this device |
| 10 (built, 23 Dec) | Power curve | sport: `ui/screen-records.js` | e-bike left out; period borders |
| 11 | Race and projection: `loadForecast`, taper offer | endurance: `train-load.js`, `events.js`; sport: `ui/screen-events.js` | empty plan gives plain decay; projection equals `loadState` once the days pass |
| 12 | Garmin Training API for bike; .ZWO, .FIT, .ERG (2.7) | import: `garmin-workout.js`, `workout-file.js`; tech: `worker/garmin.js` | file of every template reads back; second send does not duplicate |
| 13 (domain built, 24 Dec; screens wait for Ivan's yes) | Gear | sport: `ui/screen-gear.js`; endurance: `gear.js` | distance is a selector over activities, never a stored sum |

PRs 1–3 need no new data and give the profile its first real value. PR 8 needs real ride files with power, laps and
pauses as fixtures. PRs 1, 3 and 6 also need an independent look by 🔍 before Ivan sees them.

## 5. Open choices for Ivan

| | Choice | Recommendation |
|---|---|---|
| A | The look, the home order, and the ride details as a screen in place of a sheet | Yes, as in the mockups |
| B | Workout files for Zwift and others | **Yes** (Ivan, 22 Dec: «давай додамо»), replacing his no of 11 Dec (`queue.md`). How: 2.7 |
| A | The look, answered | **A answered** (Ivan, 23 Dec, of the mockups: «починай, вони ок»), with rounded rectangles in place of every oval and circle |
| C | P1 and P2, two corrections of calculations | **P1: yes** (Ivan, 23 Dec). **P2 and P3: yes** (Ivan, 23 Dec: «Роби так як було б правильніше і професійніше») |
| D | The second-by-second trace: this phone only, or the account too | **Yes to the recommendation** (Ivan, 23 Dec): phone only at first; summaries, laps and bests sync |
| E | Is there, or will there be, a power meter or smart trainer? | **Answered** (Ivan, 22 Dec): «професійні атлети мають все, деякі люди без. маємо бути готові до всього». Both are full paths: `devices.md` 3. The power curve follows ride files |

**Only Ivan can do:** the applications to Garmin (Training API), Zwift and Wahoo. Garmin's
[programme page](https://developer.garmin.com/gc-developer-program/enterprise/training-api/) confirms that it sends
workouts to the Garmin calendar with the user's permission. Wahoo's terms were seen only through third parties.

Decided here, not asked: five zones stay; no modelled curve; no custom zones in v1; the app never lowers a threshold;
gear is last; live sensors wait for the native wrapper.
