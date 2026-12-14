# VoC backlog for the coordinator (2026-12-14)

Routing: `claude/decisions/2026-12-14-voc-routing.md`. Updated 14 Dec 10:05 (run 2): A1 status, R1–R3. Updated 14 Dec 10:07 (run 3): section F "Watch ecosystem" added.

From `claude/research/voc-2026-12-14.md` (447 coded reviews / posts, 288 with a complaint or request; rows and links in `claude/research/voc-2026-12-14-data.md`). Research only: every item is a proposal for the coordinator to route, not a decision.

**How to read the evidence.** "n" counts reviews in the sample, not users in the market. The sample is App Store "most helpful" lists (US-heavy), with no Reddit and almost no Google Play; see the limits in the main doc. Effort is a rough guess from project docs (S ≈ days, M ≈ 1–2 weeks of one chat, L ≈ more). "Status per docs" has not been checked on screen.

Order = opportunity score in the main doc, then strategic value against the closest competitors (RP Hypertrophy, Hevy, MacroFactor).

---

## A. Protect what already works

### A1. Pro launch charter: a paywall users cannot resent
- **Problem:** the most frequent and most "quitting" complaint is about fairness of money, not about the amount alone.
- **Evidence:** price or paywall 85 of 288 (29.5 %), 16 of the 29 level-3 reviews; cycle apps 23 of 70; RP price 13 of 37; billing and support 14 with the highest mean intensity outside privacy (2.36). Links: Flo, Clue, MyFitnessPal, Boostcamp, RP rows in the data doc.
- **Proposal (decision doc, no code yet):** (1) nothing that is free today ever moves behind Pro; (2) no purchase prompt during a workout or while logging food — one calm entry point; (3) free trial of Pro before any charge; (4) renewal reminder before the charge, cancel in two taps, refund path stated; (5) one price logic across countries (RP is punished for AU / CA prices); (6) no ads, ever, including in the cycle tracker.
- **Owner:** 💼 Business with 🛡 (legal: renewal and withdrawal rules are already flagged ⚖️ R6 in `plan.md`) and 🎨 for the single entry point.
- **Effort:** S (document) → M when payments are built.
- **Status (14 Dec 10:02, `claude/decisions/2026-12-14-pro-charter.md`):** rules 2–6 approved; rule 1 ("nothing free ever moves behind Pro") rejected — Ivan keeps the freedom to move features, and no text may promise "free forever" except where a separate decision says so.
- **Added after the decision (proposal, not a rule):** 11 of the 51 paywall reviews are about a formerly free feature that now costs money (MyFitnessPal 3, Flo 4, Clue 2, Boostcamp 1, JEFIT 1; mean intensity 2.09, 4 at level 3). If a feature ever moves: people who already use it keep it (or get a long, stated notice), the change is announced in the app before it happens, and it is never a feature that holds the person's own data hostage (history, export, custom exercises). Owner 💼 + 🛡 when payments are built.
- **Measure:** share of support messages about billing; trial → paid conversion against the RevenueCat norms in `plan.md` (2.1–6.2 %); zero store reviews mentioning prompts.

### A2. Offline-first proof for the logger
- **Problem:** a lost workout is the most damaging single event in the sample.
- **Evidence:** reliability 50 (17.4 %); data loss 13 with mean intensity 2.38 and 6 at level 3 (JEFIT, Boostcamp, Clue, Wild.AI, Fitbod); RP users ask for offline because gym signal is weak.
- **Proposal:** an end-to-end test and a live check on an iPhone PWA: start a session with no network → log a full workout → lock the screen → kill and reopen the app → reconnect → every set is there once, on both devices. Show a small "saved on this device / synced" state in the logger so the person can see it. If any step fails, that is a P0.
- **Owner:** 🛡 (sync) with 🧩 (state) and 🏋 (logger); coordinator runs the live check.
- **Effort:** M (S if it already passes).
- **Measure:** the test in ship.sh; zero "lost workout" reports from the 25 testers.

### A3. Redesign without loss
- **Problem:** redesigns that remove a function or add taps are a churn trigger in every category.
- **Evidence:** UI 39 (13.5 %), 5 at level 3: Clue (analysis, tags, app lock removed), MacroFactor (drag-and-drop removed), JEFIT, MyFitnessPal, Garmin Connect, Oura, Strava.
- **Proposal:** make the existing "nothing that exists disappears" rule a test: the ui-inventory list is asserted against the beta design before it replaces the classic one; any removed or moved function needs a line in a changelog the user can read. Count taps for the five daily flows before and after.
- **Owner:** 🎨 with coordinator (rule), 🧩.
- **Effort:** S–M.
- **Measure:** inventory test green; tap counts not higher than before.

---

## B. Close the gaps the lifting competitors leave open

### B1. Per-side logging and single-vs-double weight
- **Problem:** unilateral lifts and dumbbell pairs are logged ambiguously, which breaks volume and PRs.
- **Evidence:** 4 reviews (RP, Hevy ×2, JEFIT) and Hevy's own team: the topic has come up "a lot" and affects analytics (https://www.hevyapp.com/community-updates/july-26/). Logging friction overall: 33 of 128 training-app complaints.
- **Proposal:** catalogue flag per exercise (bilateral / unilateral / per-hand load); the logger asks once how the person counts and then shows it on the row; volume, PRs and the Hevy / Garmin importers use the same rule. First step is an audit: how do we count a dumbbell press and a single-leg press today?
- **Owner:** 🏋 (logger + catalogue), ⌚ (import mapping), 🧠 (volume).
- **Effort:** M.
- **Measure:** property test "volume is the same whichever way the person enters it"; no manual corrections in tester sessions.

### B2. Injury and limitation mode
- **Problem:** "science" apps keep prescribing a body part the person cannot train.
- **Evidence:** 5 direct requests (RP ×2, Fitbod ×3), 15 in the wider theme; Hevy lists injury management as requested; at least 10 long reviews come from 44–62-year-old returners who praise injury caution.
- **Proposal:** extend the day-status layer (`claude/tasks/day-status-spec.md`) with "limited area" (body part, until a date or "until I say"): affected slots are skipped or swapped from the catalogue, other volume stays, those days are excluded from MEV / MRV learning, and one card shows exactly what changed with Undo. No medical advice; "see a physiotherapist or doctor" wording only.
- **Owner:** 🏋 with 🧠; 🌐 for text; 🛡 for the health-data rule.
- **Effort:** M–L.
- **Measure:** share of users who set it and keep training that week; no contradiction between screens (rule E).

### B3. A week that bends: move days, start any day, fit the time I have
- **Problem:** the closest competitor's plan is fixed.
- **Evidence:** 15 in the theme; 5 of 37 RP reviews (day order, Monday-only start, no sessions by duration); a Hevy user bought Pro only to swap days; Boostcamp swaps change the whole workout.
- **Proposal:** status per docs is "partly" (`rebuildDays`, time model T38, calendar "move session" in the queue). Finish and prove the three flows on screen: drag a day, start a mesocycle mid-week, "I have 40 minutes today". Then use it in the positioning line against RP.
- **Owner:** 🏋, calendar spec owner, 🎨.
- **Effort:** M (mostly finishing).
- **Measure:** the three flows in an end-to-end test; used by testers without help.

### B4. Reasons and sane first numbers
- **Problem:** automatic programming is the most loved feature (32 praise mentions) and is resented when it is opaque or its first numbers are off.
- **Evidence:** progression / explanation / goals 25 (8.7 %): Fitbod jumps (5), unexplained suggestions (Alpha Progression, MacroFactor, Cronometer, Lifesum), no starting-weight estimate (Alpha Progression, Hevy), no load increment that matches the plates available (RP).
- **Proposal:** audit against rule 16: every suggested load, set change, deload and calorie change shows its reason in one line with the numbers it used, and Undo. Add (a) a starting-weight estimate for a new exercise from related lifts, marked as an estimate; (b) a smallest load step per exercise or equipment so suggestions are loadable.
- **Owner:** 🧠 with 🏋 and 💊; 🤖 only for wording.
- **Effort:** S (audit) + M (a, b).
- **Measure:** share of suggestions accepted without edit; no suggestion without a reason (test).

### B5. Beginner and returner on-ramp
- **Problem:** RIR, warm-up sets and mesocycles confuse newcomers; a 59-year-old returner could not start a basic workout in RP.
- **Evidence:** beginners 15 rows; RP "too complicated", Strong "no guidance"; demos are what beginners praise (16 praise mentions for videos / animations).
- **Proposal:** in onboarding (T37 / T43 / T44): "start a first workout in one minute" path, RIR explained once in plain words with an example, and a demo for every movement in the starter programs before anything else in the catalogue.
- **Owner:** onboarding owner (🧩 / 🎨), 🌐, catalogue / videos.
- **Effort:** S–M inside work already planned.
- **Measure:** time from sign-up to first logged set; first-week retention of testers who are new to lifting.

### B6. Long-term progress and correct PRs
- **Problem:** people stay for the graph; wrong medals and missing long views irritate.
- **Evidence:** analytics 33 (11.5 %): PR accuracy (Hevy ×3), per-muscle volume over time (StrongLifts), long-term visualisation (RP three-year user), calendar view (RP), 1RM next to 10RM (Alpha Progression), progress photos (Alpha Progression, RP).
- **Proposal:** verify PR logic on real Hevy imports (assisted and bodyweight lifts, unilateral lifts from B1); add a multi-mesocycle view of volume and best sets per muscle and lift.
- **Owner:** 🏋 / analytics with 🧠; 📸 for photos (exists).
- **Effort:** M.
- **Measure:** PR tests on Ivan's real export; view opened weekly by testers.

---

## C. Positioning bets (evidence thinner, fit high)

### C1. The hybrid athlete: lifting that endurance tools can read
- **Evidence:** hybrid 15 (10 in endurance tools): WHOOP strength logging (3 reviews + forum thread https://www.community.whoop.com/t/feature-request-a-much-better-strength-training-experience/15924), TrainingPeaks strength sessions that do not sync, Garmin "easier Strength mode"; from the lifting side RP has no cardio (2), Alpha Progression users ask for cardio and a strap. Recovery-app users ask vendors to import lifting sessions instead of rebuilding them (https://feedback.bevel.health/feature-requests/p/hevy-app-integration-1).
- **Proposal:** keep one week view for gym + bike + run (in progress), and treat clean export of strength sessions (exercises, sets, load) through official APIs as a feature, not plumbing. Message for the Voss / Vestland cyclists in `plan.md`: "your lifting counts in your training load".
- **Owner:** endurance chat, ⌚, 🏋; 💼 for the message.
- **Effort:** M–L; Garmin parts wait for ENK.
- **Measure:** testers who log both sports weekly; interviews (question 1 in the main doc).

### C2. Garmin as the watch story
- **Evidence:** watch + integrations 37 (12.8 %); Apple Watch app requested 5 times (Alpha Progression 3, Boostcamp 2) and broken 7 times elsewhere; a Norwegian Hevy user asks for a Garmin watch app; a South African one names Garmin as the only missing thing (https://apps.apple.com/za/app/id1458862350).
- **Proposal:** Apple Watch is out of reach for a PWA — say so plainly and do not promise it. Planned sessions to a Garmin watch are built and gated; the blocker is Ivan's ENK → Garmin Starter application (`plan.md` week 1–2). Make that the watch answer and show it in the guest page.
- **Owner:** Ivan (ENK), ⌚, 🎨 (guest page K3).
- **Effort:** S for Ivan, then verification.
- **Measure:** planned session arrives on the watch and comes back completed, on a real device.

### C3. Cycle tracker: free, private, honest about patterns
- **Evidence:** paywall and ads 23 of 70 cycle reviews; life stages 9; privacy 4 with the highest intensity in the study (2.75); analysis removed or wanted 7; cycle-aware training has thin direct demand (2 praises, 3 complaints for Wild.AI) while at least 7 new cycle-synced workout apps have appeared.
- **Proposal:** the existing specs already choose the evidence-based line (no automatic program change; her own pattern after ≥ 3 cycles). Prioritise inside them: (1) no-period states never dead-end at setup (postpartum, breastfeeding, amenorrhoea, hormonal contraception, perimenopause); (2) full data export and delete, stated on the screen; (3) one graph "symptoms across my cycle"; (4) free, no ads, no prompts. Do not market "cycle-synced training" as a promise.
- **Owner:** 🌸 cycle owner with 🛡; 🌐.
- **Effort:** L (spec exists).
- **Measure:** setup completion for each state; export works; women testers keep logging after 2 cycles.

### C4. Food: do not fight on database size
- **Evidence:** food database + recipes 21 (7.3 %); the database is what nutrition users love most (12); MacroFactor board votes: meal planning 6,885, recurring meals 5,719, example meals to fill macros 4,824, web app 5,365 (https://feedback.macrofactorapp.com/). Our base is small per `nutrition-intelligence-spec.md`.
- **Proposal:** win on what the incumbents do badly rather than on breadth: label scan + own foods saved forever, recipes with portions for two and "cooked weight", recurring meals offered at the usual time, "what fits the rest of today" from the person's own foods. The adaptive model with its why-card is the headline (it answers three complaints directly: static goals, unexplained check-ins, wish for a correction factor). The PWA already is the "web app" MacroFactor users vote for.
- **Owner:** 🍽 with 💊.
- **Effort:** L in parts; each part M.
- **Measure:** median time to log a usual meal; share of days logged complete.

---

## D. Ideas worth borrowing (idea only, never text or assets)

| Idea | Seen in | Why | Owner |
|---|---|---|---|
| A demo for every movement | Hevy, Alpha Progression, StrongLifts (16 praise mentions) | Beginners and returners cite it first | catalogue / videos |
| Personal reply from the maker within a day or two | StrongLifts, Alpha Progression, Dr. Muscle (15) | Cheapest trust-builder at our size; needs the "Report a problem" form (K2) | 🧩 + Ivan |
| Short education where the decision is made (why RIR, why deload) | StrongLifts emails, MacroFactor articles, Boostcamp program notes | Fits science-first; turns rules into trust | 🌐 + 🧠 |
| Accurate PR medals and small awards | Hevy, Alpha Progression, JEFIT | Loved when correct, mocked when wrong — after B6 | 🏋 |
| Plate calculator and equipment per gym | Strong, StrongLifts, Fitbod, Hevy requests | Removes arithmetic mid-set; 7 equipment complaints | 🏋 |
| Partner view of the cycle (opt-in, selected items only) | Flo, Stardust requests (3) | Low evidence; privacy-heavy — park | 🌸 |

---

## E. Research operations (next run)

- **R1. Store reviews with stars and dates — blocked in this chat (run 2, 14 Dec 10:05).** Decision: no paid Apify, no scraping; use Apple's public customer-reviews RSS feed for the 25 apps on us / gb / no / de. Result: the fetch tool refuses that feed ("robots_disallowed", tried for Hevy on us and gb), and no other route was tried. Nothing was collected. A clean way forward, if wanted: Ivan opens the feed URLs himself and attaches the JSON files to this chat (25 apps × 4 storefronts × up to 10 pages is a lot by hand — start with the 7 lifting apps, `sortBy=mostRecent`, page 1–2, us + no); they are coded into the same ledger with stars and dates. Google Play: skipped by decision.
- **R2. Reddit — parked.** Skipped until Ivan registers an official Reddit API app himself; credentials never go into a chat. Until then the 11 subreddits in the brief stay uncovered. Pasted threads remain an option.
- **R3. Two interview questions — proposal for `claude/business/plan.md`, section 6.3 "Розмова з користувачем" (coordinator adds; this chat does not edit plan.md).** Insert after the current question 2, keeping the script at 20 minutes:
  - EN: "What do you use for food tracking, and what annoys you about using two apps?" · UK: «Чим ведеш харчування і що дратує в тому, що застосунків два?» — tests the one-app thesis, which only 4 of 288 reviews raise.
  - EN: "When did you last lose a logged number, or stop trusting one?" · UK: «Коли востаннє зникло записане число або ти перестав йому довіряти?» — tests the data-loss and PR-accuracy findings (F2, analytics).
  - How to record: note the app named, what happened, and what the person did next (workaround or switch); behaviour counts more than opinion.
- **R4. Method hygiene.** Second coder on a 10 % sample; keep the codebook in the data doc; refresh monthly and report only what changed.
- **R5. Not covered this time:** Gymshark Training, Juggernaut AI, Carbon Diet Coach, MacroFactor Workouts, YouTube comments, Trustpilot beyond MyFitnessPal page 1, Norwegian and German storefronts beyond 40 rows.

## F. Watch ecosystem — only what a PWA with Garmin's APIs can close (run 3)

Evidence: main doc, section 11 (54 forum threads and articles; W1–W6). Nothing here needs a native watch app. Every item is "to verify on a real device" before it is promised anywhere.

### F1. Garmin: exact targets on the wrist, corrections on the phone (closes most of W1)
- **Problem:** on a Garmin, editing reps and weight after a set is unreliable (10 forum threads): weight edit tied to rep counting, seconds-long edit window, rounding of 0.5 steps, edits lost.
- **Proposal:** the plan we send through the Training API carries exercise, set count, target reps and the exact load per set, so the person presses one button per set and edits nothing. After the session the activity comes back; a single "confirm sets" screen in OVERHUMAN shows plan vs recorded and lets the person fix only the sets that differed (the "Not matched" flow already exists for exercises). The phone stays the source of truth for sets; the watch gives time, heart rate and rest.
- **Check first:** does the load reach the watch unrounded for 0.5 kg / 2.5 lb steps, and does a planned strength workout from us show per-set targets on Fenix / Forerunner / Venu? (Forum reports say Garmin's own planned workouts round on the edit screen.)
- **Owner:** ⌚ with 🏋. **Effort:** M (send is built and gated; the confirm screen is new). **Depends on:** ENK → Garmin application. **Measure:** share of sets needing no correction; taps on the watch per set.

### F2. Garmin: our strength plan next to a Garmin Coach run or ride plan (W5)
- **Problem:** Garmin allows one Coach plan at a time, so endurance athletes cannot add a guided strength plan.
- **Proposal:** our sessions go to the watch as scheduled workouts, not as a Coach plan. Verify on a device that they sit in the calendar beside an active Garmin Coach plan; if they do, say exactly that in the guest page for cyclists and runners. The week view already combines gym and endurance load.
- **Owner:** ⌚ + endurance chat; 💼 for the message. **Effort:** S (a test), then copy. **Measure:** the test passes on a real watch with an active Coach plan.

### F3. Garmin: recovery context from the watch, no new numbers invented (W6)
- **Proposal:** sleep, HRV, resting heart rate and stress from the Health API shown next to the session and used only where the register supports it (rule 7): rest-time learning, deload signal context, "poor sleep before a hard session". No readiness score of our own.
- **Owner:** 🧠 with ⌚. **Effort:** M. **Depends on:** Garmin approval. **Measure:** every use has a register row and a test.

### F4. Clean export of sets for recovery platforms (W3)
- **Problem:** WHOOP and Bevel users ask those vendors to import lifting from the logger they already use (10 WHOOP threads; one with 23 replies).
- **Proposal:** make our export complete and documented (exercise, sets, reps, load, timestamps; CSV and JSON). Then check each vendor's official developer programme for a way to write or share a strength session; WHOOP and Oura have developer APIs, but whether they accept sets from a third party was not checked in this run. No integration is promised until that check is done.
- **Owner:** ⌚ with 🛡. **Effort:** S (export) + research. **Measure:** a tester can move a month of sessions out without loss.

### F5. Apple Watch: what we can do without a watch app (W2) — through Apple Health, by the user's own Shortcut
- **Limits, stated plainly:** a PWA cannot read or write Apple Health, cannot run on the watch, and cannot add sets to Apple's Workout app. An Apple Watch app is out of reach.
- **What is possible, each to verify on a current iPhone:**
  1. **Session into Health and the rings.** Apple's Shortcuts app has a "Log Workout" action (type, duration, energy). After finishing a session in OVERHUMAN, a link runs the person's own shortcut, which writes "Traditional Strength Training" with our duration to Health. No sets — Health has no public place for them from Shortcuts. A forum thread reports the duration field failing in 2022, so test it.
  2. **Health data into OVERHUMAN.** A shortcut with "Find Health Samples" reads weight, sleep, resting heart rate, HRV or the heart rate of a watch-recorded workout and sends it to our API with a personal token. Health data: separate opt-in, never to AI, 🛡 reviews the token and the endpoint (rule 2).
  3. **Manual import** of Apple's Health export file for history (weight, sleep, workouts).
  4. **Recommended use for watch owners:** start Apple's own strength workout on the watch for heart rate and rings, log sets in OVERHUMAN on the phone; item 2 then joins the two.
- **Experiment, not a promise:** Apple documents running shortcuts from the watch; a "set done" shortcut that calls our API and starts the rest timer could give one-tap logging from the wrist. Unknown latency and reliability.
- **Owner:** ⌚ with 🛡 and 🌐 (setup guide). **Effort:** M. **Measure:** a tester sets it up in under five minutes; sessions appear in Fitness.

### F6. Not closable from a PWA (say so, do not promise)
- Rep counting, the edit screens and firmware behaviour of Garmin's Strength mode; a Connect IQ watch app (a separate native product, not this stack); Apple Watch logging UI; WHOOP's Strength Trainer; COROS and Polar (no user evidence gathered, APIs not checked).

## Routing summary

| Item | Area | Effort | Depends on |
|---|---|---|---|
| A1 Pro charter | 💼 + 🛡 + 🎨 | S | Decided 14 Dec (rule 1 rejected); full doc when payments are built |
| A2 Offline proof | 🛡 + 🧩 + 🏋 | M | — |
| A3 Redesign without loss | 🎨 + coordinator | S–M | redesign T00 |
| B1 Per-side logging | 🏋 + ⌚ + 🧠 | M | audit of current counting |
| B2 Injury mode | 🏋 + 🧠 | M–L | day-status layer |
| B3 Flexible week | 🏋 + calendar | M | T38, calendar spec |
| B4 Reasons + first numbers | 🧠 + 🏋 + 💊 | S + M | — |
| B5 On-ramp | onboarding | S–M | T37 / T43 / T44 |
| B6 Progress + PRs | 🏋 / analytics | M | B1 |
| C1 Hybrid | endurance + ⌚ | M–L | ENK → Garmin |
| C2 Garmin watch | Ivan + ⌚ | S + verify | ENK |
| C3 Cycle priorities | 🌸 + 🛡 | L | cycle screen v3 |
| C4 Food | 🍽 + 💊 | L | adaptive model in main |
| F1–F3 Garmin targets, coexistence, recovery context | ⌚ + 🏋 + 🧠 | M | ENK → Garmin; device tests |
| F4 Export of sets | ⌚ + 🛡 | S | — |
| F5 Apple Health via Shortcuts | ⌚ + 🛡 + 🌐 | M | verification on a current iPhone |
