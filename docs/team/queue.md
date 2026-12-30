<!-- Copied from the claude.ai project doc `claude/tasks/queue.md` (last updated 11 Dec 22:05) on 13 Dec 2026. From the move to Claude Code on, this file in the repo is the source of truth; the project copy is Ivan's archive. Open P0s are in docs/team/p0/. -->

# State at 14 Dec 2026 19:05 — move to Claude Code (read this first)

The per-request ledger is `claude/requests/ivan-requests.md` (every line marked). The sections below this one are the queue as of 11 Dec; treat them as backlog for the Claude Code coordinator, checked against the ledger and `git log` before starting anything.

## Old claude.ai chats — finishing their task in hand, then handoff and stop
Each one ships via `scripts/ship-pr.sh`, writes `docs/team/handoffs/<zone>.md` in its last PR and stops. Do not start their tasks again; take them from the handoff.

| Chat (claude.ai) | Zone | Finishing now | Open for Ivan's pick (goes into its handoff) |
|---|---|---|---|
| Nutrition algorithm audit (A2) | food targets | food.style sync PR; analyse-and-advise card for a hand-typed target | — |
| Gym-App integration audit (A5) | analytics / readiness | real best + estimated max PR | — |
| Чат і екран друзів (🎨F) | friends / chat | Share your link → personal ?inv= token link (ledger 34) | chat fixes 1–5 (pictures sent 16:35); share preview variants A–D |
| Тренування: вправи Garmin (🏋2) | training | Sport tile; program notes keep line breaks (ledger 33); per-side audit | pictures for both before merge |
| Cycle tracking screen redesign (🌸) | cycle | cycle-in-the-rest-of-the-app PR | pictures before merge |
| Ship.sh merge queue (Tech Lead) | tooling | retire ship.sh queue PR | — |
| research | research | competitor voices (Apple RSS), Garmin / Apple watch gaps | — |
| Body algorithm audit (A4), Today tile grid and Garmin slider (🎨B2), CI gate (🛡3), Archive (📚), Redesign Food screen blocks (🎨D) | — | done; handoff only if not written yet | — |

## Strength for my body weight (Ivan, 28 Dec 2026)
«сила відносно твоєї ваги … це пріоритетна задача»; of variant B: «Да, варіант Б прикольний … повинно бути більше … вправ»; «все, що ти можеш знайти, що має якісь певні стандарти».
- (a) `training`, on `pr/strength-level-1228`: on My strength the ratio, a level and the share of people who compete, for the bench press, squat and deadlift; the ratio over time; every lift trained, with a search. No sport ranks anywhere.
- (b) open: a level for other movements. Sources to open first: Piper et al. 2021 and 2022, Int J Strength Cond (10RM percentiles by body weight, students of 18–25, 1,095 men and 371 women: bench press, seated front press, lat pulldown, leg press, preacher curl), Lei 2026, Sports 14(7):294 (snatch, clean and jerk), Statistics Canada (grip, jump), the US Army's own test tables, openstreetlifting (pull-up and dip with weight), published measured ratios between lifts. Nothing is taken from commercial tables.

## Recaps page and its Statistics block (Ivan, 26 Dec 2026)
«Сторінка дуже дивна, як і сам блок. Назва не відповідає вмісту. Та й 2026 року немає. Треба виправити. А також зробити стильовіше. В стилі сайту. Розподіли задачу між агентами, постав в чергу.»
- (a) `ai`: the running year in the list, marked as still going; the name covers years and months. Done in the PR that adds this entry.
- (b) design-lead: restyle of the page (`recapList`) and of its block in Statistics (`recapEntry`). Ivan picked variant A on 27 Dec, with a switch between the years: «Подобається варіант А по підсумкам, але також повинні бути інші роки. Щоб можна було і переключатись між 24-м, 25-м, 26-м та іншими». Built in the same PR.
- (c) the same PR: the year switch as a slider, the screen of the month by weeks, the running month on the list. Ivan, 27 Dec: «Перемикачі років слайдером», «Додай … тижні. Зроби професійніше. Якісніше. Зручніше».
- (c) qa-reviewer: checks both (a) and (b); both are built.

## Commands by voice: a set in the gym, pause and lap on the move (Ivan, 29 Dec 2026: «Роби все одночасно»)
- Built: the microphone beside the logger's title and in a recording's header (`ui/voice-cmd.js`); one tap, one sentence, read on the phone (`domain/voice-cmd.js`, words in `data/voice-words.js`); the same recogniser with its own hint (`worker/voice.js` kind gym | sport). Gym: «сто на вісім, два в запасі» fills and ticks the next set, «скасуй» takes it back, «додай підхід». Recording: пауза / продовжуй / коло / наступний / назад / скільки / фініш (Finish pauses and asks). Behind the same switch as food by voice (`VOICE_ON`), the same consent; the privacy page's Voice paragraph already covers it.
- Open: listening without a tap (hands-free) only in the store app, on the phone's own recogniser, with its own privacy line and Ivan's yes; swimming has no microphone (the phone is not in the pool).

## Food by voice (Ivan, 28 Dec 2026)
«Окей, можна почати розробляти таку штуку. Додати в план розробки.»
- (a) `foodui`: the microphone in the food search, the sentence read on the phone (`domain/food-say.js`), the found list, one Add with Undo; speech by Whisper on our Worker (`worker/voice.js`), typing as the other way. Built, off (`VOICE_ON`).
- (a2) `foodui`: one way in for voice, photo and typing, one list; a photo with a note, foods and grams by Claude (`worker/meal.js`), calories from our base. Ivan, 28 Dec: «Також аналіз їжі за фото», «Також до фото можна давати примітки», «Ai буде підбирати». Built, off with the same switch. His yes to the look, 28 Dec: «Супер», «Подобається», «Роби».
- (b) The consent and privacy lines for the photo, the note, the words and the recording: his yes, 28 Dec, «Так». In the same PR as the code (ground rules 5.3, 5.10).
- (c) Ivan: ten sentences and a few photos through Admin › Voice check on his iPhone, in Safari and from the home screen; then `VOICE_ON = "1"`. Too many wrong: Azure, by a key.
- (c2) The card stands on the owner's own Add food while `VOICE_ON` is "0" (`voiceSeen`, ground rule: the owner has everything whatever the switches say); Ivan, 29 Dec: «Голосу ж не з'явилося».
- (d) `later`: adding what was said to the plate (PR 703).
- (c3) `foodui`, Ivan, 29 Dec, after trying it: «Українську набагато гірше розуміє», «треба мати можливість його якось змінити… швиденько поправити», «описати страву. AI буде сам робити це все», «із того всього наговореного виділити тільки їжу», «швидше повинен вмикатися мікрофон», voice and photo «входить в Pro та Max». Done: a sentence with anything unsettled goes to Claude whole (`worker/meal.js` {text, lang} → {w, names, g, said, sure}), which drops the talk around the food and reads misheard words by sense; the phone still reads each found food by its own words; a typed description is read the same way 1.4 s after the typing stops; the field grows to show the whole sentence; the microphone and its module open in parallel; `voice` is a Pro item (worker/billing.js). Measured 29 Dec on 25 Ukrainian sentences (synthetic voices, 22 dB noise): Whisper large-v3 is no better than turbo (13 % vs 11 % words wrong), so the fix is in the reading, not the model. Then: Ivan's yes, then `VOICE_ON = "1"`.
- (e) `foodui`: the shopping list by voice, own and family: several products in one sentence, checked before they are added. Ivan, 29 Dec: «список покупок теж голосом було б гарно додавати». After (c); not built.

## Voice coach on runs and rides (Ivan, 29 Dec 2026)
«Ой, давай зробимо. Постав його як план, і щоб не забулося і не загубилося.» Plan: `docs/team/specs/voice-coach.md`.
- (a) endurance, voice-coach thread: `domain/voice-cues.js` (what is due when), `ui/voice-say.js` (the one voice for coach, turns, ski runs), `strings/voice.js`, tests on real recorded runs and rides. Nothing on screen.
- (b) One picture of the «Voice coach» sheet with a sample sentence, Ivan's yes, then the sheet and the hook in `ui/play-tiles.js` (recording thread).
- (c) Route thread (`ui/ride-route.js`, PR 757) and `ui/snow.js` speak through `voiceSay()`.
- (d) Store app: locked screen, background GPS between Start and Finish, music ducks (`docs/team/handoffs/store-app.md` › «Voice coach»). Needs Ivan's word on background location.
- (e) Open: Norwegian voice before the app has Norwegian.

## Bluetooth trainers: everything that connects (Ivan, 29 Dec 2026)
«Підключення тренажерів по Bluetooth: підготувати код для всього, що можна підключити.» Extend what exists (`domain/ble.js`, `domain/trainer.js`, `data/trainer.js`: bike trainers, power, cadence, heart rate), never redo it. One PR per item; tick it here when merged. Endurance zone, sensors thread. If the weekly limit runs out, stop at a finished item.
- Not for people until the Bluetooth SIG question is answered (`docs/partner-applications.md` › «Bluetooth SIG», `docs/native.md`). The question was drafted 24 Dec for their web form; no sign that it was sent (29 Dec). On iPhone it works only in the store app (Safari has no Bluetooth).
- [x] (1) FTMS 0x1826 reading (PR of 29 Dec, `bleMachine`, a device's `fm`, source `gym`; still to record them, item 3): treadmill (0x2ACD), rower (0x2AD1), cross trainer (0x2ACE), step climber (0x2ACF), stair climber (0x2AD0). `data/trainer.js` drops a treadmill and a rower today: fix it. Figures as the machine sends them: speed, incline, distance, pace, strokes, power, calories, heart rate, time.
- [ ] (2) Concept2 PM5 (RowErg, SkiErg, BikeErg) over its own open Bluetooth protocol (concept2.com/support/software-development). Read Concept2's terms first.
- [ ] (3) A session from these machines is recorded under the right sport, with no duplicate of the watch's record: builds on the rule of PR 805 (the dedicated device wins).
- [ ] (4) Treadmill control (speed, incline): NOT built, read only. A safety question; Ivan decides.
- [ ] (5) Closed systems (Peloton, iFit / NordicTrack, part of Technogym): official access only, nothing worked around. To check: whether each has a public developer programme or a partner route, and whether its machines also send standard FTMS.
- [ ] (6) Tests on bytes taken from the specifications, plus the emulator (`test/fake-trainer.js`), since no real machine is at hand; and a list of what Ivan checks on real machines (`docs/native.md` › Bluetooth).
- Ivan, 29 Dec: no Wahoo application for now, trainers connect directly over Bluetooth. ROUVY letter sent 29 Dec to support@rouvy.com (`docs/partner-applications.md`).

## For Claude Code (nobody in claude.ai works on these)
- Live checks: body fat ± and one number (565fba05), short-night offer (661a28bf).
- Ask Ivan: launch screen tips v3.1; whether the Health metric list (d7bc06b9) looks right.
- Wave 2: "My devices / sign out others"; muscle distribution A + C; friends groups; coach accounts: the pause was lifted by the owner on 28 Dec («Зняти, звісно, паузу»); spec `docs/team/specs/coach-accounts.md` (amended 28 Dec), pictures approved 28 Dec; built on its own branch and released as its own update, never merged into main half-done.
- After the old chats stop: pick up every open pick from their handoffs and show it to Ivan (picture before code).

## Postponed without a date (Ivan, 24 Dec 2026). Nothing is deleted, nothing of it is shown to people

**Selling Pro.** Pro itself is shown again since 25 Dec (Ivan: «Ну тоді включай, вмикай про»; `specs/pro-hidden.md`), nothing limited or sold. What is left before it can be bought:
- Website, Stripe: ready in code (orders, the customer's page, cancelling, withdrawal, letters, the owner's rehearsal on a test key). Not done: the live keys and the price in Stripe, so nothing could ever be bought.
- App Store and Google Play: on the branch `pr/store-app-1224` (`handoffs/store-app.md` there): the store apps sell nothing and name no price. Not started: the purchase screen, the native shop, the server's reading of store purchases.
- The four future functions of Pro stay in the plan, without a date.
- The abuse limits of the AI and its money stop stay on.

**Maps, routes and following by GPS.** «Поки без карт.» The code stands on the branch `pr/explored-map-1223`, switched off and not merged. Map files are not uploaded; the search for local routes is not started.
- To come back it needs: the safety screen before the first Start; a legal check; the business form; easy routes only at first.
- Until then: no "Soon", no mention in the store texts, no permission for constant (background) location in the apps.
- Ordinary running and cycling, their recording, charts and sync are not affected.
- Ivan's clarification of the same day: «My map» for running and walking (what the person has already covered, no way led and none advised) goes on in a PR of its own, switched off until his yes.

# Task queue (coordinator)

New tasks wait here until their area chat is free. When a chat closes, its successor takes its tasks from here together with its handoff.

## Onboarding — the chain (Ivan, 11 Dec: "put it in the order")
**Status:**
- Logic of the branches is in the app (T36 ✅). The time model is done (T38 ✅).
- Not built yet: the week assembly (T43), the equipment positions (T44), the screens (T37).
- The prototype only ever existed as a prototype.

**Order** (per docs/redesign/tasks.md):
1. **T44 equipment positions in domain/** → 🏋, Sonnet. Use the extended list: 69 stations, with the coordinator's additions to O7 approved.
2. **T43 week assembly in domain/** → 🏋 together with 🚴, Sonnet, numbers from 🧠.
3. **T37 onboarding screens:**
   - the concept → 🎨 Opus, from the prototype https://claude.ai/artifact/UVBvdx8ikPjrocWNrx6P1K, built on real kit, not a redrawing;
   - the screens → 🧩 (Opus if the save/sync of answers is involved).
   - They work in both the old design and the beta.
4. **T42 texts** → 🌐, Sonnet, English first.
5. **T39** nutrition from the start → 💊. **T41** questions where an answer is needed → 🎨 (uiAsk) + area owners.
6. **🔍 checks** every screen before Ivan sees it.

**Rough timing:** 3–5 days after the current wave (🏋 is busy with O13 swaps + draft.js).

## 📸 Friends & social (Ivan, 11 Dec) — new 📸 chat
**Local, from the city in Location (Ivan, 15 Dec: «подивитися, де розміщені твої друзі… хто ще займається з твого міста… можливо, ти їх знаєш… які клуби розміщені в твоїй локації… доєднатися до Voss Long Cycle Club, Voss MTB Club, Mova Sport»). Paused until Ivan says go; it needs the 1,000+ city list (claude/cities-1000).**
- **Friends map:** where friends are, at city level only, and only for those who turned on `locShare`.
- **People from your city** in Feed ("you may know them"), opt-in to be found. Nobody is listed by default (GDPR: consent, Art. 6(1)(a)).
- **Asks are part of the game, never paperwork (Ivan, 15 Dec: «щоб це була частина гри… щоб момент бюрократії не відчувався взагалі»).** No first-run or settings list of "fill this, allow that". Each ask comes when the person meets what it unlocks, with the payoff in sight: «Want clubs and partner rewards near you? Turn on location»; on the feed, who sees your workouts (default Everyone, Ivan 15 Dec), maybe «open yours to see theirs» (Ivan: «може, це не найкращий варіант»). "Not now" always works and the feature degrades gracefully (consent stays free).
- **Challenges with partner rewards (Ivan, 15 Dec), Garmin-style:** 10,000 steps a day for a month; 100,000 steps a month; climb Everest's height; a 10-day streak in any sport (all sports count). A done challenge unlocks a discount from a local partner (clubs are free, no money either way — Ivan: «клуби без грошей, а все інше потім обдумаємо»).
- **Feed like Hevy (Ivan, 15 Dec: «Треба щоб як в hevy… Усі і по дефолту. Але людина може це змінити… Не при реєстрації. Коли відкриває цей екран»):** follows instead of mutual-only friends, workouts of people you follow shown by default, a Discover list; the visibility choice appears once on the feed with Everyone preselected, changeable in privacy settings; existing users (promised friends-only) see it once, never switched silently; under-18 private and out of Discover.
- **Clubs in your location:** groups people create or join (a cycling club, an MTB club, a gym). Each has a name, a sport, a city and members. Joining is open or by request, and there is a club feed.
- **Local clubs and partner rewards for 16–17 too (Ivan, 15 Dec: «трактувати місцеві клуби можна рекламою… велосипедний клуб у твоєму місті. Доєднуйся та знайомся з людьми які на одній хвилі. Це позитивна фіча. Пробіжи кілька маршрутів, чи будь стрікт з програмою 1 місяць і отримай знижку від локального партнера»).** A feature, not an ad: a «Local» section the person opens, filtered by the city they pick there (contextual, not profiling, so DSA Art. 28(2) allows it for minors). Partner rewards unlock for a done challenge (routes run, a month on the program). For 16–17: clubs and rewards yes, no adult-only categories (alcohol, gambling, dieting, supplements), no person-to-person contact with adults they do not already know (safeguarding).
- **Legal first:** discoverability is opt-in; 16–17-year-olds stay out of "people near you" unless the lawyer says otherwise; a report and block button.

1. **Bug, soon — sent to 🎨 after the Analytics fix:**
   - the friends list breaks: a long name or code and the email go under the "Message" button, and the button covers the text;
   - the avatar is too small.
   - **Privacy:** check that nobody else's email is ever shown to a friend. Show only the name or handle, never the email; test it.
2. **Chat redesign. Concept 🎨 Opus; implementation 📸 (Opus for sync/push).**
   - Level: Telegram / iMessage — stylish, so people want to write here.
   - **Must have:**
     - the other person's avatar and name in the header and next to messages;
     - bubbles grouped by time;
     - read status;
     - chat backgrounds (a few of our own, licensed);
     - the input stays fixed above the keyboard (rule 9);
     - replying to a message.
   - Report and block (store rules) stay.
   - 2–3 options for Ivan on the real beta.
3. **Friends screen redesign.**
   - People as rows or cards with a large avatar, name, short bio and a "Message" action that never covers the text.
   - Search is a full-screen page (rule 9/11).
4. **Platform people in the feed + profile.** — в роботі: 🧭 social (spec → docs/redesign/social.md, 11 Dec 23:10)
   - **Spec:** 🧭 Fable. **Before code:** 🛡/📱 legal (GDPR).
   - **Profile:** a short bio ("who I am, what I do") and an optional location at region level only (for example Voss / Vestland / Norway), never coordinates.
   - **Discovery:**
     - only people who turned on "public profile" (off by default);
     - minors are never shown;
     - report / block;
     - hide me from search.
5. **Gamification + local partner discounts.** — в роботі: 🧭 social (spec → docs/redesign/social.md, 11 Dec 23:10)
   - **Spec:** 🧭 Fable + 🧠 (fair challenge rules). **Before code:** legal (consumer law, advertising, store rules on rewards, partner agreements).
   - **Challenges:** a marathon or distance, a training streak, a mesocycle completed without gaps. Our own verification from real data (Garmin / the logger); no self-report for rewards.
   - **Rewards:** discounts at local partners, by the person's region (Voss → Vestland → Norway), for example 20 % at a shop.
     - The partner, the terms and the code are managed by an admin.
     - The person's data does not go to the partner without separate consent.
   - **Roadmap:** a new stage after coach accounts. Add it to docs/roadmap.md with ordering decided by Ivan.

## 🚴 Endurance (new chat — create when B1 starts)
- **Weather outside (Ivan, 28 Dec 2026: «погода клас»).** On `pr/ride-weather-1228`; the place to about 1 km where location is allowed (28 Dec: «якщо у людини вмикнена локація, можна показувати точно»). One shared answer: `wxFor(sport,date,min)` and `wxBetter(x)` in `domain/weather.js`; the tiles, the adapting plan and the one week read it, never the rows. MET Norway's terms: agreed by Ivan, 28 Dec 2026 («Все окей, все погоджую, давай далі»). After the deploy: look once at the headers of the Worker's outgoing call.
1. **Structured workout builder: bike first, then running and swimming (Ivan, 11 Dec). Model: Opus (data model, export); screens 🎨 Opus.**
   - **Why:** follow a program built in our app on a smart trainer, the TrainingPeaks way, and have something to show Zwift in the partner application.
   - **Depends on:**
     - B1 from 🧠 (`claude/brain-spec-2026-12-11.md` §2.6): thresholds with a date (domain/thresholds.js) — FTP, threshold pace, CSS, threshold HR;
     - zones per Coggan / Friel.
   - **A workout is a list of steps:**
     - each step is warm-up / work / rest / cool-down;
     - its duration is time or distance;
     - its target is % FTP, power zone, % threshold HR, pace or CSS, a range or a single value, with an optional cadence;
     - steps can be repeated (N×), with nested blocks.
   - **Builder screen:**
     - steps are added and reordered (drag-sort, existing);
     - a chart of the workout by intensity;
     - totals: time, distance, planned load (the B1 formula), time in zones;
     - a library of templates — our own structures, not copied from other platforms: sweet spot, VO2, threshold, endurance, recovery.
   - **Into the calendar:** the workout is placed on a day and is visible in plan/actual.
   - **Export through official channels only:**
     - **Garmin Training API:** a cycling/running/swimming workout as FIT workout steps. Extend domain/garmin-workout.js beyond strength.
     - **Zwift:** the partner Training API, after the partnership is approved. Keep the data model compatible with their workout format.
     - **Wahoo, other platforms:** only partner APIs (roadmap, stage 3).
     - Files for manual upload are not offered (Ivan: inconvenient).
   - **Plan/actual:** a completed workout (Garmin) is compared with the plan by load (B1 §2.6: 80–120 % = done).
   - **Rules:**
     - state saving (8);
     - kit (12);
     - no popup inside a popup (11);
     - both languages;
     - names without TSS/CTL/ATL/IF/NP (T16).
   - **Tests:**
     - the model and its total load against an independent calculation (property);
     - FIT export decodes with the official SDK back into the same steps (as stage 2 does);
     - save → reload → sync;
     - negatives: no FTP set, an empty workout, very long repeats.
2. **Zwift partner application.** After the bike builder works and the ENK exists.
   - Ivan submits the partner form.
   - The application includes screens of the builder and the export, plus the privacy policy.
3. **(Later) Direct trainer control over Bluetooth (FTMS).** Only in the native app for the stores, because Safari on iPhone has no Bluetooth.
   - The control logic can be written and tested in advance.
   - Not started until Ivan decides.

## 🧭 Architecture & IA (next chat)
1. **Calendar (Ivan, 11 Dec). Spec — Fable; then 🎨 Opus (screens) and Opus (data/sync).** — ✅ spec done: T60, docs/redesign/calendar.md (2f5629f, 🧭 b51d3fe7). Do not dispatch again; next are K0–K10 in tasks.md T60.
   - **Stage:** in the roadmap with stage 2, "redesign + endurance". Record it in docs/roadmap.md and tasks.md (new T number).
   - **One calendar for everything:**
     - gym workouts and mesocycles;
     - bike / running / swimming / other;
     - deloads;
     - planned and completed sessions, in the same place.
   - **Views:**
     - a day list (the phone default);
     - a week with plan/actual (as in T26 / docs/redesign);
     - a month with dots and load per day;
     - the switch Overall / Gym / Bike / Run / Swim / Other, as in Analytics.
   - **Actions:**
     - move a session to another day: drag or "Move";
     - mark it as skipped;
     - add a planned session, including from the 🚴 builder.
     - The rules for "two hard sessions in a row / key session" come from the existing week logic and are not duplicated.
   - **Links:**
     - the mesocycle and plan days (🏋);
     - the B1 load forecast (🧠: loadForecast);
     - B2 carbs per day (the day type comes from the calendar);
     - Garmin: planned sessions go to the watch (Training API), completed ones come back;
     - later, coach accounts: the coach assigns into the athlete's calendar and the athlete confirms.
   - **Without Garmin:** manual entry and files.
   - **Where it lives in the IA:** decide in ia.md (Sport? Health? a separate entry?), within 3 taps of every daily scenario (flows.md).
   - **Rules:**
     - state saving (8);
     - no popup inside a popup (11);
     - kit primitives (12);
     - both languages;
     - nothing that exists disappears (ui-inventory).
   - **Before the spec:** the legal and trademark check (calendar sync with Google/Apple — only via official APIs, if at all; decide separately).
2. **Specs for "📸 Friends & social" items 4–5** (see above). — в роботі: 🧭 social

## 🧩 Interface & state
1. **In progress since 11 Dec, urgent:** one navigation stack. Back, close, swipe and the system back return to the previous screen with its scroll, in both the old design and the beta.
2. **T37 onboarding screens** — after T43/T44 and 🎨's concept (see "Onboarding" above).

## ⌚ Import & Garmin
1. **P0, in progress since 11 Dec:**
   - Hevy duplicates: 292 records instead of 147;
   - Garmin RPE 1 read as 10.
2. **Garmin exercises on demand (Ivan, 11 Dec). Model: Sonnet; Opus if the sync gets involved.** (landed 0358403, 12 Dec)
   - When an exercise comes from the watch or a .FIT import and is not in our catalogue (no mapping by Garmin code), the app offers two choices:
     - **(a) "Match with ours":** a full-screen search over the catalogue (rule 9/11), with the closest by Garmin category first;
     - **(b) "Add as new":** the name comes from Garmin (en, plus a uk translation); muscles, type (compound/isolation) and equipment are pre-filled from the Garmin category. The person confirms or edits.
   - **Storage:**
     - the person's own exercise goes through the shared state layer (rule 8), with sync;
     - the "Garmin code → our id" mapping is remembered, so the next import does not ask again.
   - **Tests:**
     - an unknown exercise in a real .FIT (anonymised);
     - add → reload → sync → value in place;
     - a second import does not ask again;
     - both languages.
3. **Cycle data from Garmin (Ivan, 11 Dec). Model: Opus (health data, sync, legal).**
   - **Source:** Garmin's women's health data, through the official Health API — the menstrual-cycle summaries.
     - First check in the developer portal that this data is available on Starter and on what terms; until then, do not promise it in the UI.
   - **Into the existing cycle tracker** (screen-cycle.js / domain), not a second one:
     - cycle start days, phase and length come in with a "Garmin" label;
     - a manual entry by the person has priority and is never overwritten (rule 8);
     - Garmin data only adds days that are missing.
   - **Privacy:** this is health data (GDPR Art. 9).
     - Separate consent for this category specifically, off by default.
     - On disconnect or withdrawn consent, the Garmin cycle data is deleted from the server and devices; manual entries stay.
     - It never goes to AI as text (rule 2).
     - A line in privacy.html, both languages.
   - **The cycle's effect on recommendations** (if it is ever added): only through 🧠 with sources; it is not part of this task.
   - **Tests:**
     - real Health API response shape from the portal spec (contract test);
     - merge with manual entries;
     - withdrawn consent deletes everything Garmin;
     - both languages.
   - **Prerequisite:** Garmin approval of the Starter application, which waits on Ivan's ENK.
4. **Our own workouts without a watch do not go to Garmin** (Ivan, 11 Dec: a manual .FIT upload is inconvenient). Only planned workouts go to Garmin, through the Training API.
5. **Waiting for Ivan's decision (coordinator asks; nothing to build until then), after the P0 PDF fix e3e714c:**
   - one import job's parts counted as one AI request against the per-minute guard (now a long guide waits a minute between rounds) — touches the limits, so 🛡 Tech Lead's zone;
   - reading scanned PDFs (no text layer) as pictures, page by page — paid vision calls per page; today they are refused honestly with "add screenshots".

## 🎯 Core promise — what the app was built to do (Ivan, 15 Dec: «це все має саме так працювати… це ж логіка цього застосунку»)
Each is P1: the app claims it, so a gap here is a bug, not a feature. Check what exists first (rule 9).
1. **Readiness changes today's plan.** `domain/day-ready.js` (sleep, HRV → one rep more in reserve) exists, but `ui/ready-hint.js` `readyLines` is never called (audit L15). Wire it into the logger, and fold `recoveryWeek` into the same rule. Add the food, cycle and soreness inputs only where a source backs them.
2. **Plateau detection.** A lift with no e1RM gain over N sessions at a steady RIR is flagged. Suggest a variation swap or a deload, by RP/Nippard rules. Source rows are needed for N and the threshold.
3. **Personal exercise ranking.** `domain/ex-progress.js` already reads which movements move. Rank them by the person's own progress rate per muscle, and offer a swap for a stalled one (`domain/swap.js`).
4. **"It hurts" and "I'm ill" (Ivan, 15 Dec: «воно має бути або захворів, або болить»).**
   - **Pain: built.** Soreness check-in → «Біль у суглобі чи гострий біль» → `domain/avoid.js` injuries: the exercise is marked, a swap is offered and its weight stops climbing. Check that it also works from inside the logger, on the exercise itself.
   - **Illness: built (26 Dec, `domain/ill.js`, `ui/ill-card.js`, `test/ill.test.js`).** An "I'm ill" mark pauses the plan and progression, and offers an
     easier first workout (1-3 days ill) or an added easier week (4+ days) on return. State: `handoffs/training.md`.
     All of this is a proposal the person accepts, per the rule below.
Each needs a test on combined data (rule E).

**The rule over all four (Ivan, 15 Dec):** «застосунок повинен підлаштовуватись, але людина повинна завжди погоджуватися».
- The app never changes a plan by itself. It proposes: "We recommend X". Examples of X: raise the weight, swap this exercise, take a deload.
- Every proposal shows:
  - the reason in plain words;
  - the data it rests on, with the number of days or sessions behind it;
  - the source behind the rule.
- A proposal appears only once the minimum data window the source asks for is met. With too little data there is no proposal.
- Every proposal offers the same actions: **Accept**, **Decline**, **Later** (it comes back after a set time) and **Ask AI** (the coach explains or adjusts it).
- Each answer is stored, synced and stamped (`at`). A declined proposal is not asked again until new data changes it.
- This is one shared proposal component used by every module, never one per screen.

## 🏋 Training & programs
1. **In progress:** O13 swaps + O19/O20/O21 + draft.js on the T38 time model.
2. **T44 → T43** for onboarding (see "Onboarding" above). Ahead of item 3: the first run matters to every new user.
3. **Fill the catalogue with popular Garmin exercises (Ivan, 11 Dec). Model: Sonnet; data checked against sources.**
   - **Candidates:**
     - the Garmin exercises (FIT SDK profile, the scripts/garmin-exercises.js list) that our catalogue does not have — no exact match by code;
     - drop near-duplicates and variants of what already exists.
   - **Pick about 100,** most common in gyms and hypertrophy programs (Nippard / RP / the program-patterns.md list), not exotic ones.
   - **Each one gets full data:**
     - uk/en name;
     - primary and secondary muscles (as in the catalogue, for MEV/MRV);
     - type (compound/isolation);
     - equipment (stations.js);
     - Garmin code;
     - a short technique description in both languages;
     - an image only if licensed (free-exercise-db or our own).
   - **Exclusion:** no Garmin text or images go into the repo — the FIT SDK licence. Codes and names are allowed, as in stage 1.
   - **Tests:**
     - catalogue integrity: every field filled, no duplicates;
     - search finds them in both languages;
     - export to Garmin carries the exact code.
4. **Multi-week guides come in as one long list of days (⌚, 11 Dec, after the P0 PDF fix e3e714c). Model: Sonnet. Owner 🏋 (plan model) with ⌚ (reader) — T50 → T51 → T52 in docs/redesign/tasks.md.**
   - **Now:** a 12-week PDF guide is read correctly but arrives on the check screen as 60 separate days (W1 Lower 1 … W20 Upper 2). Nothing is lost, but the person has to build the mesocycle by hand.
   - **Wanted:** the import keeps the guide's shape — blocks, weeks, days, rows (T50 `program-format.js`: `weekView()`, `compat()`); repeated weeks become one mesocycle with its week-by-week changes; a guide that drives itself (`compat().mode === 'script'`) is followed as written, with the "as written / by the app's rules" switch (T51).
   - **Hand-off from ⌚:** the parts reader (`piParts` / `piReadParts` / `piMergeParts` in data/program-import.js) already returns days in page order with their week in the name; T52 (rule-based table reader, AI only for pages the rule could not read) plugs in before it.
   - **Tests:** both of Ivan's real programs give the numbers in program-import.md §2; a 12-week guide gives 1 mesocycle × N weeks, not N × days; sync of the plan between devices.

5. **My gyms: equipment tied to the gym you are in (Ivan, 15 Dec, from a new user's feedback «Прив'язка доступного спорядження до локації/залу»). Not a priority — after the P0 logger fixes. Owner 🏋 (avoid.js, stations.js), with 🧩 for the picker.**
   - **Ivan:** «щоб можна було мати власні зали, умовно 5, в які я ходжу, або створити новий зал. І обрати, яке в кожному залі спорядження, і перед стартом тренування обирати, в якому ти залі зараз тренуєшся… щоб автоматично розуміти, що там є… побудувати розумно, прогнати кілька тестів».
   - **Now:** one gym record (`gymState()` / `gymEdit()` in domain/avoid.js: `have` stations, `no` blocked movements, `eq`, plate/bar setup in plates.js).
   - **Wanted:**
     - several gyms (home, main gym, a hotel…), each with a name, its stations (`have`), blocked movements, plates and bar; create, rename, archive (never delete history: past workouts keep the gym they were done in);
     - before a workout starts: which gym today — last used by default, and the one whose saved location is nearest when Location is on (domain/geo.js; ask, never switch silently);
     - the plan and swaps for that session read that gym's equipment; loads step by that gym's plates/dumbbells;
     - the current single record becomes the first gym (migration, no data lost).
   - **Rule E:** synced (a stamped list, `at`), exported/imported, every module reads the gym of the session through one selector.
   - **Tests:** migration of the single gym; two gyms with different stations give different swaps for the same day; the gym of a past session stays after editing gyms; sync across two devices; state-persists for the chosen gym.

6. **Far plans — one arm vs the other (Ivan, 15 Dec: «Одна рука може бути сильніша від іншої. Треба балансувати», then «На потім, далекі плани»). Not before Ivan says go. Owner 🏋.**
   - **Now:** one-side exercises are recognised by the catalogue field `side` (arm / leg / stance, `SIDE` in domain/catalog.js, 20 Dec «Так, вносимо»), read by `exSide()` in domain/training.js; the name is the fallback for exercises the lifter makes. The weaker-side hint is in. Left and right are still one number.
   - **Agreed direction (the light version):**
     - recognise one-side exercises properly (catalogue field, not the name) — done 20 Dec;
     - the hint «Start with the weaker side, match its reps with the stronger one»;
     - L/R reps only behind a per-exercise switch, off by default, one weight (a weight per side only when needed);
     - an imbalance note only from those L/R records: 3+ sessions, a steady gap over 10% (limb-asymmetry literature, 10–15%; needs its sources.md row), with the numbers; silence otherwise;
     - both sides are ONE set for the muscle's volume; no rest timer between sides.
   - **Why light:** a 10–15% gap is common and the evidence that it harms or slows growth is weak; two fields on every set cost a tap on every set.

## 🎨 Design & layout
**In progress / priority (11 Dec, beta):**
- spacing between blocks on every tab;
- Analytics «Overall» = gym blocks on top + cardio below;
- «Activities» → Analytics;
- Connections + Import & export in «More»;
- the friends list bug.

**After that:**
1. **Health → "Day strip" in a compact form (Ivan, 11 Dec, not urgent). Model: Opus.** (now a P0: docs/team/p0/today-strip.md, closed 21 Dec)
   - **Now:** rows (session, food against target, weigh-in, check-in) take a lot of space. Ivan: "definitely not in rows".
   - **Keep:**
     - all items, food included;
     - every item opens its section in one tap.
   - **Show Ivan 2–3 options** before building, on the real app (beta) with his data, not as a redrawing:
     - tiles 2×2;
     - a horizontal slider of cards;
     - one compact line of rings or numbers;
     - or something better.
   - **Every option:**
     - height noticeably smaller than now;
     - the main number is the most visible;
     - tap targets ≥ 44;
     - SE / 13 / Pro Max, dark/light, uk/en;
     - 🔍 checks it before Ivan sees it.
2. **T37 onboarding concept**, on real kit (see "Onboarding" above).
3. **Chat and friends concepts** (see "📸 Friends & social" above).
4. QA findings from report-2026-12-10-main.md:
   - No. 1: muscle labels clipped in the weekly volume chart;
   - No. 4: empty gap in the workout history;
   - No. 5: uneven profile tiles.
5. A lint check: text-overflow clip without an ellipsis = red.

## 🌐 Languages (next chat)
- QA No. 2: the profile shows «of 14 November 2026» → «Member since 14 November 2026» / «З нами з 14 листопада 2026».
- T07; T42 onboarding texts — after the concept.
