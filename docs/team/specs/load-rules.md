# One body, one week: shared load rules for every sport (draft 1, 29 Dec 2026)

Status: proposal. Nothing visible changes before Ivan's yes. Owner thread: «Узгодити навантаження між усіма видами спорту».
Every thread that gives, moves or limits load reads these rules and the one reading (`domain/one-week.js`), never a copy.
No medical claim, no promise to prevent injury: the rules lower known risks and say so in those words.
Evidence level as in `docs/science/sources.md`: A trials/meta-analyses, B single good studies, C coaching practice, D our own convention.

Sources, second pass (29 Dec, abstracts and repository records; PubMed Central does not open from this session, so no full text was read):
- Confirmed as cited: Bosquet 2007 (Med Sci Sports Exerc 39:1358; 27 studies; two weeks, volume -41-60 %, intensity and frequency kept). Eddens 2018 (Sports Med 48:177; strength before endurance in one session: +6.9 % lower-body dynamic strength, CI 2.0-11.9). Llanos-Lagos 2024 (Sports Med 54:895; moderate certainty for high load and plyometrics). Blagrove 2018 (Sports Med 48:1117; 24 studies; running economy +2-8 %, not in every study). Rønnestad 2010 (Eur J Appl Physiol; twice a week for 12 weeks, then once a week for 13 kept leg strength and muscle size; only 6 riders a group). Lauersen 2018 (BJSM 52:1557; sport in general, ages 12-40, RR 0.34).
- Corrected: Bickel 2011 (Med Sci Sports Exerc 43:1177): a third of the volume kept muscle size in adults of 20-35 but NOT in adults of 60-75; strength was kept in both. Rule D4 now carries the age line. Doma 2017 (Sports Med 47:2187) and 2019 (49:669) say "several hours to days" and give no fixed recovery time; the 48 h in C2 is therefore our own number (D), inside the app's existing S600 line. For runners a strength programme did not lower overuse injuries in the one large trial found (Toresdahl 2020, New York City Marathon), so no sentence may promise fewer injuries.
- Third pass, 29 Dec, for the first switch (`ahead` + `why`: on the eve of a long or hard run or ride, and within two days of a start, the gym offers a day without legs and says why). Asked by Ivan: "not from memory; the way professional apps, coaches and people do it". Found, by search (abstracts and the publishers' own pages; full texts were not reachable from this environment):
  - Studies. Doma, Deakin, Bentley 2017 (Sports Med 47:2187): one strength session leaves fatigue that lowers the quality of the endurance sessions after it when recovery is short. Doma & Deakin 2013 (Int J Sport Health Sci 11:1): running economy worse 6 h after a strength session, and the next day when strength came before the run. The 2022 systematic review and meta-analysis of muscle damage and running (Science & Sports, S0765159722002453): soreness and muscle function worse at 24 and 48 h; running economy unchanged at easy pace but worse at higher intensity 24 h after; all-out running impaired for up to 48 h in three studies, too few to pool. So: the eve is well supported for a hard or long run (B); the second day before is supported by few studies (C, no longer only our own number); an easy run is not affected, and the rule leaves it alone.
  - Coaches and apps. Runna (blog "How to balance running and strength training", support "Adding strength training to your Runna plan", "When to complete your strength sessions"): never a hard leg session the day before a key running session; lower-body sessions kept away from intervals and long runs; same day with 6 h between when both must be done. Coaches quoted by Outside Run, Runners Connect, Runner's World: no lower-body strength the day before a long or hard run; strength after the run on hard days. The rule as built is this practice; nothing in it was changed.
  - What stays honest in the wording: it is an offer (the person can still pick the leg day), it says "legs kept for tomorrow's run", and it promises nothing about injuries. People used to lifting recover faster (repeated-bout effect, Doma), which is one more reason it is an offer and not a lock.
- Not verified, not to be used as a source until opened: Impellizzeri 2020, Murlasits 2018 (removed below), Blagrove's session frequency.
- Already rows in sources.md: Frandsen 2025 (S400), Seiler 2010 (S407), Burke 2011 (S04), Sporer & Wenger 2003 (S43), Robineau 2016, Schumann 2022 (week-build.js).

## 1. What exists on main today

| Area | File | What it does | Knows about the others? |
|---|---|---|---|
| Gym volume (MV/MEV/MAV/MRV, RP) | muscles.js, meso.js, learn*.js | sets per muscle, progression, learned MRV | only: a drop right after cardio counts half as evidence |
| Gym day choice | week-flow.js, cardio-rest.js | 48-72 h per muscle; legs rest 8/24/48 h after cardio DONE | backward only; needs a known Load |
| Gym deload | deload.js, deload-signal.js | MRV reached, or strength down + recovery worse | no (plans' light weeks unknown) |
| 1RM peak block | plan-peak.js | 3-4 weeks to a test | no (starts, long runs unknown) |
| Gym day readiness | day-ready.js (BUDGET, legs after cardio) | +1 reserve, -1 set | sleep, HRV, pulse, Form; cardio done |
| Run/bike/swim plan | start-plan.js, start-free.js, start-own.js | weeks, 10 % rule, light week 4, taper, 80/20 | gym LEG days (soft), other plans' key days, shared cap of fast work |
| Plan day by day | start-adapt.js | missed, tired, more than planned | strength on the day |
| The combined week | one-week.js | 20 rules across sports, sleep, diet | everything — but all ten switches are OFF |
| First-week builder | week-build.js | R1-R9 (6 h apart, goal first, swim pairs with legs) | onboarding only |
| Load, Fitness/Fatigue/Form | train-load.js | one Load for all sports incl. gym | yes |
| Food by load | fuel.js, nutrition.js, energy.js | carbs by day kind, energy availability | load done; planned days only with the switch |
| Ski, snowboard, hike, other | cardio-rest.js, sport-map.js | legs 24 h at most, only with pulse | "other" sports load no muscle at all |
| Advice | coach.js (Analytics, gym only), recovery patterns (Health), plan questions (plan page), day-card hints | four places | not one voice |

## 2. Where they contradict today (live app, switches off)

1. The gym offers leg day on the eve of a long run or a start (own check of 28 Dec: within three mornings of 72 of 74 starts). Fix built, off (`ahead`, `cal`).
2. Three different morning verdicts: gym budget, recovery card, the plan's "tired day". Fix built, off (`verdict`).
3. The gym coach says "add sets" while the diet rule holds them (fix built, off: `diet`), and says "legs under MEV, add" to someone running 50 km a week (not built).
4. A swim plan keeps its hard days off gym LEG days; swimming loads back, shoulders, triceps, chest. It should mind upper-body days. Not built.
5. Illness: the gym waits, run and ride plans forget it after a week; back from illness the gym is lighter, plans are not. Fix built, off (`ill`, `verdict`).
6. Gym block and plans grow and peak in the same weeks; gym deload and plans' light weeks do not see each other. Not built.
7. Alpine skiing, snowboard, hiking down: eccentric leg work counted as 24 h at most and only with pulse; football, padel, rowing, climbing, HIIT, cross-country skiing's upper body tell the gym nothing. Not built.
8. The 1RM peak block and a start can land in the same week; neither says so. Not built.
9. Food feeds tomorrow by habit, not by what is planned; a hard cut runs beside a demanding plan silently. Fix built, off (`food`, `ask`).
10. Which goes first on a shared day, and how far apart, is decided only in onboarding; daily cards are silent.
11. After a start nothing eases: next day the gym may offer heavy legs, the other plan a hard workout. Not built.
12. Small: a "break" is 7 days for plans and 10 for the gym.

## 3. The shared rules

Order when two rules meet (kept from one-week.md): **health → a start → the person's own choice → everything else.** Advice is an offer with Accept / Decline and Undo; a programme or plan in force changes only on a tap.

**Words every module uses.** A session has a sport, a kind, a region and a Load.
- Kind: `easy`, `hard`, `long`, `race`, `strength`. A **key session** is hard, long, a race, a heavy leg or upper day (compounds within 3 reps of failure), or a 1RM test.
- Region: legs / upper / whole. run, ride, hike, walk, alpine ski, snowboard, football, racket sports, HIIT → legs. swim, paddling, climbing → upper. rowing, cross-country ski → whole.
- Eccentric sports (run, trail descents, hike, alpine ski, snowboard, football, racket) cost legs longer than ride or swim.

### 0. The model is how professionals train (Ivan, 29 Dec: «як займаються професійні атлети»)
The STRUCTURE is the professionals' and is the same at every level; only the DOSE follows the person's level and history.
- Structure taken from elite practice: phases to a start (base, build, peak, taper); most work easy and a few key sessions (Seiler 2010; Haugen 2022, sessions of world-class distance runners, already S423/S424); hard days apart, easy days truly easy; heavy strength in the base phase and held with little volume near a start (Rønnestad 2010); a lighter week every third or fourth; a planned break after the main start.
- Dose never copied from a professional: weekly volume, the count of fast workouts and the longest session come from the person's own last twelve weeks (S400-S406). A professional's week on an amateur's body is the commonest way to get hurt, so the app says "built the way professionals build it, sized for you".
- Wording on screen may say "as elite runners structure it" only where a row in sources.md backs that structure.

### 0b. Every person is met where they are (Ivan, 29 Dec: «у людей різний досвід … під кожного треба щоб програма могла підлаштуватися»)
Experience is read per sport, and what carries over from other sports is counted, not ignored. Two readings, never one word "level":
- **The engine** (heart, lungs, general fitness) carries across sports. A rider or a swimmer who starts running has it already. Read from Fitness in all sports together (train-load.js) and the other sports' twelve weeks.
- **The legs for this sport** (tendons, bones, joints used to the impact) do not carry over. They are read only from this sport's own history. Today `stpBase` reads only this and calls a strong rider who starts running a plain beginner.
- What each decides: the DOSE limits (the week's growth, the 10 % line, the longest, how much impact) follow the legs for this sport. The CONTENT (targets by pace or power instead of minutes, how much is explained, how complex a workout is) follows the engine and the person's own correction of their level.
- The case to guard most: a big engine on new legs (a rider, a lifter, a footballer who starts running). They can run further and faster than their legs are ready for, so the plan keeps the beginner's growth and says why in one line, and fast running comes only after weeks of easy running. Tissue adapts slower than fitness: accepted physiology, C; the number of weeks is ours, D.
- Six people the rules must fit: first-timer in everything; returning after years; lifter who starts running; rider or swimmer who starts running; regular amateur; professional (only the person says so: every number by hand, the app advises and never limits beyond health and the 10 % line being said).
- Nothing is "for the experienced only". Every kind of work has a form for each level: jumps for a beginner are low hops in a small dose, for the experienced box jumps; strength for a beginner is lighter and simpler, never absent. What changes with the stage is the form, the dose and the moment it is offered.
- The right moment: an offer comes when its stage is reached (base before speed; strength at the start of a plan, not in its last weeks; a harder size only after weeks held), and is not repeated after a No until something changes.

### A. Health first (exists; make it one stop)
A1. Illness, a marked sore place, pregnancy, under 18: one record stops or limits every sport the same way. C/D.
A2. Back after illness or 7+ days off: the first session of EVERY sport is easier; never catching up. One number for "a break": 7 days. D.
A3. Low energy availability (energy.js `low`/`long`): no plan grows, no sets are added, until it is back. IOC REDs consensus 2023 (S-row exists). B.

### B. A start comes first
B1. Day of a start and the day before: nothing hard or long in any sport, no leg work in the gym (built).
B2. Two days before: no heavy legs, no hard workout (built as `ahead`).
B3. NEW taper for the gym: in the plan's taper weeks leg work keeps its weight and loses sets (to RP's MV), last heavy leg day at least 5 days before a start longer than 90 min. Before a run of 60 km or more: 7 days (coach practice, D). Endurance taper: Bosquet 2007 meta-analysis (volume -41-60 %, intensity kept), A for endurance; for the gym part C.
B4. After a start: one table for every module, the season's `seaRest(sp,km,{prio,kmh,level,age})` (S931-S933: Martínez-Navarro 2021, Bernat-Adell 2021, coach practice): days off, then calm days (nothing hard, no longest session, no heavy legs in the gym). Run: 5 km 0/3, 10 km 0/5, half 1/7 (2 off when over 2 h), marathon 2/14. Ride by hours: to 2 h 0/1, to 4 h 1/2, to 6 h 1/5, longer 2/7. Run "as training": calm days halved up to the half; a first-timer x1.5, from 50 years x1.25. Beyond a marathon or 8 h the same function hands over to the ultra plan's `ultraTail(x)` (rest / easy only / half volume from the day after the finish; Millet 2011, Burgess 2009, Hoffman 2016, C; rides C/D), so there is still one answer. A start in ANY sport marks these days for every plan, the gym and the food. B/C. Before a start in ANOTHER sport a plan takes only B1 and B2 (1-2 days with nothing hard and no longest), never a full taper of its own: a taper sharpens the sport that races (`seaCross`).
B5. NEW a 1RM peak block and a start: the app says when the test week and a start or the plan's biggest week meet, and offers to move the test. D.

### C. Key sessions keep their distance
C1. No two key sessions for the same region on consecutive days by default; never a third day in a row. One day a week holds nothing. C (hard/easy principle), Seiler 2010 for the easy share.
C2. Legs and endurance, by what the person is training for:
- A plan to a start is on (endurance first): hard and long days stay off heavy-leg days and the day after (exists). Heavy legs go on the same day as the hard workout, 6 h or more after it, or on the day after it when the next day is easy; never in the 48 h before a long or hard one. Doma 2017/2019 reviews (strength work lowers endurance quality for hours to days, no fixed figure), B for the direction and for the eve; the second day before, C (all-out running impaired up to 48 h in three studies, 2022 meta-analysis); Robineau 2016 (6 h), B.
- Muscle or strength first: leg day is fresh: no hard or long leg cardio in the 24 h before (48 h after a long run, hike, ski or snowboard day). Sporer & Wenger 2003, B; the 48 h, D.
- One session with both: the goal's part goes first. Eddens 2018 meta-analysis (strength first: +6.9 % leg strength), A.
C3. Upper body the same way: a hard or long swim and a heavy upper day are not on consecutive days; a run or ride pairs with an upper day, a swim with a leg day (week-build R4, now everywhere). Fixes conflict 4. B/D.
C4. Eccentric and "other" sports count by time when there is no pulse: 60 min or more of alpine ski, snowboard, hiking down, football, racket = a key leg session, legs 48 h. DOMS time course B; minutes D.
C5. One count of fast workouts a week across all sports: 1 / 2 / 3 by level, at most 20 % of the week's time (exists; Seiler 2010). A heavy gym day is not a fast workout but is a key session for C1.

### D. One thing grows at a time
D1. The longest session: at most 10 % over the longest of the last 30 days (exists; Frandsen 2025, 5,205 runners, B). For the ride and swim the same line is our convention, D.
D2. The week in all sports over 1.3 × the four-week mean: offer to drop easy work (built, off). Weak evidence: the weekly ratio did not predict injury in Frandsen 2025, and the acute:chronic ratio is disputed. Kept as a quiet hint, D.
D3. NEW While a plan's weeks grow (build, peak), gym leg sets hold: no "add a set" for quads, hams, glutes, calves; they grow again in the plan's base, light and off weeks. The same for upper sets beside a swim plan. RP: MRV is what one recovers from in total, cardio lowers it (practice, C).
D4. NEW Leg volume beside real endurance (a plan in force, or 3+ leg-cardio sessions a week): the target is MV to MEV, not MEV to MRV; "under MEV" is not a warning there. Bickel 2011 (a third of the volume kept size and strength at 20-35), B; RP landmarks, C. From 60 years on the target stays at MEV: at 60-75 a third did not keep muscle size (same study).
D5. NEW Lighter weeks meet: a gym deload is offered in the plans' light week when the two are within a week of each other; new plans put their light week on the gym's deload when a block is running. D.
D6. Strength for runners and riders (thread «Додати силові в план бігу»): offered only when endurance is the focus and legs get under MV in the gym. Up to MEV, never over: quads 6, hams 4, calves 6 sets a week; 2 sessions a week, 1 in taper weeks, none in the last 5 days; heavy and short of failure (4-8 reps, 2-3 in reserve); placed by C2. Blagrove 2018, Llanos-Lagos 2024 (economy improves, moderate certainty), A; Rønnestad 2010 (2 a week, then 1 keeps it; 6 riders a group), B-. Said as "stronger, more economical", never "prevents injury": Lauersen 2018 is sport in general; the one large trial in runners found no effect (Toresdahl 2020).
D7. Casual sport beside the gym (once a week or less, easy): nothing changes; it is only counted (rest window, food).

### E. The morning (built, off)
E1. One verdict for all sports: go / careful / easy / ill. Careful: one more in reserve; a hard run or ride may swap with an easy one. Easy: one set fewer, easy instead of hard, the long one at 0.6. A composite score has no validation: D, said as "your readings", never as a diagnosis. "CNS fatigue" is never named: it is not measured.

### F. Food follows the week (exists + built, off)
F1. Carbs by the kind of day, planned days included: rest / train / hard / long (Burke 2011, A). NEW kinds for the race-food thread: `load` (the 1-2 days before a start over 90 min) and `race`.
F2. A hard cut beside a hard plan, or in the last 8 weeks before a long start: said once, smaller plan or maintenance offered (built). The way out it names is the food goal "Start" of the race-food thread: it exists while a start over 90 min stands in the calendar, pauses a cut (maintenance from 14 days before, or from the taper), and gives the earlier phase back after.
F3. Sleep moves no calories. Protein and the floor stay the diet rule's.

### G. One voice
G1. Every piece of advice comes from the one reading and has one home: the lamp. The same line may also stand where it applies (day card, plan page). Never two lines that pull apart: the order above decides.
G2. At most one question a day; declined is remembered and not asked again for the same reason.
G3. Each line says what, why in one sentence with the person's own number, and what changes on Accept.

### H. A base and one theme (Ivan, 29 Dec: «сушка, балк, мейнтенанс… як основні загальні, але… на це можна надягати як тему… запланувати рейс чи підготуватися до чогось… воно повинно органічно доповнювати одне одного. І не плутати людей»)
Three things describe a person at any moment, and no module keeps a fourth.
- **The base** is the general goal: cut, bulk or maintain. Exactly one is in force, always. It is the diet phase (`ST.food.phase`, `profile.goal` follows it). Nothing but the person's own tap or a theme (below) moves it.
- **The main sport** is the style, not a goal: gym, run, bike, swim or triathlon (the first-launch choice, read through one getter, `sportMain()`). It decides which page Sport opens on, what a "key session" is (words above), how the day's carbs follow the work (F1) and which leg target the gym uses (D4). It decides what is shown FIRST and what is offered unasked, never what is available: a gym-only person is not pushed race themes, plans to a start or endurance advice, and a rider is not asked gym questions, but every sport, a start and the gym stay one plain tap away for everyone (Nothing goes; gym to a first race is a main path). Adding a sport or a start switches its advice on (D7).
- **A theme** is preparation for one dated thing and is temporary: a start (a race, an ultra, a start of several days, a season of starts) or a stage show. A theme has a beginning, the day itself, a tail of recovery and an end, and it always ends. A 1RM test week is not a theme: it is a week of the gym's own block (B5).

H1. A theme sits on top of the base and never replaces or deletes it. What the theme changes it changes for its own days only, and every module reads the result through one selector (`nowFrame()`: `{base, sport, theme, paused, back}`, built from the themes' readers `rfTheme()`, `stageTheme()`, `seaTheme()`), never its own copy.
H2. The base when a theme starts and ends:
- A start under 90 min: the base does not move. Only the day kinds `load` / `race` apply (F1).
- A start over 90 min, an ultra, several days: a cut is PAUSED at maintenance from 14 days before, or from the first taper week if that is earlier (F2), through the recovery days of B4. A bulk stays; on `load` and `race` days the race food stands instead of the surplus, not on top of it. Maintenance does not move. The pause is COMPUTED from the start's own calendar entry, which is the stored decision; `ST.food.phase` is never written by a theme (a reading does not write, and there is nothing for two devices to disagree on). The phase's week count leaves the paused days out. The cut is simply there again the day after the window, said once; removing or moving the start is the Undo. Nobody is asked the phase question again.
- A stage show: the theme IS a cut with its own last week, so it takes the base over. Starting it from a bulk or maintenance is the person's own tap ("this starts a cut until <date>"). After the show the base is maintenance, never an automatic return to a cut or a jump into a bulk; the app asks once what comes next. (Recovery after contest dieting: the stage thread's sources; here the direction only, C.)
- Health stays first in every theme: A1-A3 are not overruled. While energy availability is low no plan grows, whatever the theme asks for.
H3. One theme leads at a time. Several starts are ONE theme, the season (main / on the way / as training, the season thread's `prio`): the nearest start leads inside its own window, the main one decides the shape of everything else. Two themes of different kinds (a show and a start):
- Their windows may not overlap: a show's last 4 weeks and its first 2 weeks after, against a start's taper, day and B4 tail. D, our caution: a deep deficit and a fuelled long start pull opposite ways.
- When the dates overlap the app says so at the moment the second one is added and asks which one leads. The other becomes "as training" (no taper of its own, no pause of the phase) or is moved; it is never silently dropped.
- Whatever leads, food during a start over 90 min is always given (the hourly plan). That is safety, not a preference.
H4. Triathlon is one sport with three disciplines, not three plans. One plan, one start, one taper, one count of fast workouts (C5), one long-session rule per discipline (D1); a brick is one session with two parts. A person with a triathlon plan who adds a marathon gets a second start in the same season (H3), never a second plan running beside the first. Run, Ride and Swim pages show the same plan's days for that discipline.
H5. One place says it. One line, built from `nowFrame()`, the same words wherever it stands: "Base: Cut · Now: preparing for <start>, 6 weeks to go · the cut is paused until <date>". Its home is the top of the lamp page (G1); the Food strategy page and the plan page show the same line, never their own wording. A theme is started from one list ("Prepare for…": a start, a season, a show) reached from the plan page and from Food strategy; both open the same list.
H6. Names. Three base goals stay exactly three (the picker offers three; a theme is a row under them, as race food already is). No theme is called a "goal", a "mode" or a "phase" in the interface: the base is the goal, the theme is "preparing for <name>".

## 4. People to test against (each a fixture in `test/one-week.test.js`)

1. Gym only, 4 days. Nothing new may appear.
2. Gym with legs twice + one easy 5 km run a week. No strength offer; run only counted.
3. Gym + a casual swim. Upper day not after a hard swim; otherwise silent.
4. Runner 40 km a week, half-marathon plan, no gym. Strength offered (D6).
5. Runner with an own 6-day push/pull/legs programme + marathon plan. Programme untouched; leg sets hold (D3); days arranged (C2); taper (B3).
6. Rider to 160 km + gym 3 days.
7. Triathlete: three plans + gym 2 days (Max). Fast-work count (C5), light weeks (D5).
8. Hard cut + hard-size 10 km plan (F2, A3).
9. Gym 4 days + weekend alpine ski or snowboard, no pulse (C4).
10. Beginner: Couch to 5K + first full-body programme, 3 + 3 days.
11. 1RM squat test in the week of a 10 km start (B5).
12. Back after 10 days ill with two plans (A2).
13. Under 18; pregnancy marked; a sore knee marked (A1).
14. Run start Saturday, ride start the next Sunday (B1, B4).
15. Swimmer with an upper/lower split (C3).
16. Football or padel twice a week + gym with legs (C4).
For each: no rule fires twice, no two lines contradict, nothing in a programme or plan moves without a tap, a week never loses its rest day.

## 5. Order of work

1. Show Ivan and switch on what is built and tested, one picture at a time: first `ahead` + `why` (legs kept for tomorrow's long run or start), then `verdict`, `ill`, `food`, `ask`, `diet`.
2. Build the missing rules behind the same kind of switch: C3 (swim/upper), C4 (ski, other sports), D3-D5 (gym and plans grow in turn), B3-B5 (taper, after a start, 1RM).
3. The lamp: one page for all advice (G).

## 6. Plain faults fixed on the branch (no look changes, each with a test)

1. A swim plan kept its hard and long swims away from gym LEG days. Now from the program's heavy upper-body days (`stpHeavy`, `stpGym(sport)`, `staGym(d, sport)`); the sentences that named "leg day" on a swim plan name the heavy upper-body day. Test: `test/swim-gym-days.test.js`, defect put back.
Not touched, because the fix is a switch that waits for Ivan's yes: run and ride plans forgetting an open illness after a week (`WKO_ON.ill`, built and tested); `wko.gym` ("Your leg days changed") still says legs for a swim, it is off.
