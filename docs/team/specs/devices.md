# Devices and apps: what connects, how, and when (Ivan, 22 Dec) — the plan is approved

«маємо бути готові до всього, і старого обладнання і нового. і професійних атлетів і аматорів. все має синхронізуватись з усім або з
більшістю найпопулярніших програм та годинників з браслетами та hrm та іншими девайсами»

Approved by Ivan, 22 Dec: «План пристроїв підходить?» — «так». Step 1, the files, is being built (branch `feat/ride-files`); each
later step that changes a screen still shows its mockup first.

Extends `docs/redesign/architecture.md` 6.5 and 6.5а (one shape of record, adapters write into it; duplicates merged). For the bike
screens see `bike.md`. Terms of the services were read from search excerpts on 22 Dec 2026, except Strava, whose agreement and API
policy were read in full. Every row is checked again on the service's own pages before its code.

**Only free options** (Ivan, 24 Dec 2026: «нам підходять лише безкоштовні опції»). Nothing that costs money is planned: Garmin Enterprise, Withings+, WHOOP's
membership and the Google Health audit are «платне, відкладено». A free service that turns paid goes to Ivan before any change. Intervals.icu is used only to
write planned workouts into the person's calendar; Garmin's data comes from Garmin. Trainers over Bluetooth wait for the Bluetooth SIG's written answer
(`docs/partner-applications.md`).

## Коротко для Івана

- **Чотири дороги покривають майже все:** файли тренувань, прямі офіційні підключення, Apple Health / Health Connect і датчики Bluetooth.
- **Файл — для всіх, і для старого обладнання.** Годинник чи велокомп'ютер, що віддає .FIT, .TCX або .GPX, працює без жодних
  дозволів. Це будується першим.
- **Більшість годинників і браслетів прийде через Apple Health і Health Connect.** Їх може читати лише застосунок з магазину, не
  вебсторінка. Тому «все з усім» повністю стане можливим після виходу в App Store і Google Play.
- **Strava як джерело не підходить:** її правила не дають показувати дані тренеру, давати їх ШІ, поєднувати з іншими й зберігати довше
  7 днів. Ті самі тренування беремо напряму з пристрою.
- **Екран підлаштовується під обладнання:** немає датчика — немає порожніх графіків, поради працюють із того, що є.
- **Від тебе:** заявки до сервісів (розділ 5). Їх може подати лише власник.

## 1. Four roads

| Road | Covers | Needs | Limits |
|---|---|---|---|
| **A. Files** .FIT, .TCX, .GPX | nearly any watch or bike computer, old ones too; exports of Zwift and others | nobody's approval | the person moves the file by hand |
| **B. Official cloud connection** | Garmin (exists), Polar, Suunto, Wahoo, COROS, Withings, WHOOP, Oura, Google Health (Fitbit) | an application, often a review; a server route per service | the service may refuse, limit users or change terms |
| **C. Phone health store** Apple Health, Health Connect | Apple Watch, Samsung, Amazfit and whatever else writes there | the native app (Capacitor, decided) and the stores' review | what each brand writes differs; not every brand passes cycling power |
| **D. Bluetooth sensor, live** | heart-rate straps, power meters, cadence, smart trainers with the standard profiles | Chrome on Android or a computer now; iPhone only in the native app, as Safari has no Web Bluetooth | the app must be open |

**ANT+ only sensors.** The ANT+ certification programme ended on 30 June 2025; sensors people own keep working. A phone app or a page
cannot count on reading them, so they arrive by road A through the bike computer or watch they are paired with, or by road D through
an ANT+ to Bluetooth bridge the person already has.

**To the watch: a planned workout on the wrist (28 Dec 2026).** Three ways were read in their makers' documentation.

| Watch | Way | State |
|---|---|---|
| Apple Watch | Apple's WorkoutKit from the iPhone app: a custom workout in the watch's Workout app on its date. iPhone iOS 17, watchOS 10; swims iOS 18 and watchOS 11. The watch shows seven days ahead. One warm-up, blocks of steps with repeats, one cool-down; each step ends by time, distance or by hand, and alerts by one thing. WorkoutKit itself answered on a Mac (macOS 26, `native.yml`): bike and run alert by pulse, power, pace or cadence (a treadmill run only by pulse and pace), a swim by pulse alone, so a swim's pace stands in the name of the step | built, `ui/watch-send.js`; not seen on a real watch |
| Garmin | the Training API, by our server | queue, changes, removals and errors built (`worker/garmin-plan.js`); Garmin's own request waits for its specification. Today: the .FIT file by cable |
| Wear OS, Samsung, Pixel | Health Connect has a record for planned workouts (`PlannedExerciseSessionRecord`, permission `WRITE_PLANNED_EXERCISE`), described for "workout apps" that read training plans on the phone | **not built.** Nothing in Android's documentation says that a watch, Samsung Health or Fitbit shows such a plan, and Health Connect itself does not run on Wear OS. Writing it would promise what we cannot see. Samsung's own pages could not be opened in this session. The other official way is an app of our own for Wear OS |

## 2. Device by device

| Device or app | Road first | Later | What it gives |
|---|---|---|---|
| Garmin watch, Edge | B, exists | A for laps and trace; Training API to send workouts | sleep, HRV, pulse, workouts, power |
| Apple Watch | A, if an app exports a file | C | workouts, pulse, sleep |
| Samsung, Amazfit | A where exported | C | the same, as far as written there |
| Xiaomi, Huawei bands | A where exported | C, reported as uneven: tested on a real band before we promise it | day totals, some workouts |
| Fitbit, Pixel Watch | — | C or Google Health API | sleep, pulse, workouts |
| Polar | A | B, open to register; only workouts after connecting, the last 30 days; none can be sent | workouts, pulse, sleep, HRV |
| Suunto | A | B, reviewed, gives .FIT | workouts |
| COROS | A | B, by application; asks for an established platform | workouts |
| Wahoo computer, KICKR | A | B, both ways; D for the trainer | rides, power, planned workouts to the ELEMNT |
| Hammerhead Karoo | A | B, self-service (`docs/partner-applications.md`); takes planned .ZWO and .FIT | rides |
| Zwift, MyWhoosh, ROUVY | A both ways (`bike.md` 2.7) | Zwift Training API if they accept us | indoor rides with power |
| WHOOP, Oura | — | B; both limit an unapproved app to 10 users | sleep, HRV, recovery |
| Withings and other scales | by hand, exists | C; платне, відкладено: Withings' own connection (Ivan, 24 Dec): since 13 Oct 2026 sharing with other apps needs the paid Withings+, with exceptions such as older accounts. The partner terms are behind a login and were not read, so nothing is claimed about AI or coaches | weight |
| Heart-rate strap, power meter, trainer | A through what records them | D | live pulse, power, cadence |

**Strava is not a source.** Its agreement (in force since 1 June 2026) allows data to be shown only to that person, forbids AI use,
combining and analytics, and limits a cache to 7 days. That conflicts with a coach's view, the shared load and one normalised store.
Reopened only if the terms change. The row in `architecture.md` 6.5 ("possibly") is answered by this.

## 3. From nothing to everything

What the person has decides what is drawn; nobody is asked to declare a level.

| Has | Load from | Targets in a workout | Drawn besides |
|---|---|---|---|
| nothing | time × effort 1–10 | effort | time, week, form once there are enough days |
| pulse | heart rate | heart-rate zones | time in zones, threshold pulse |
| power | power | watts and % of threshold | power curve, best efforts, W/kg |
| power and pulse | power | watts, pulse beside | both together |

- The profile's equipment is filled from what the files carried and can be corrected. One quiet line at the end of a screen says what a
  missing sensor would add (6.5), never an empty chart.
- Changing equipment does not rewrite the past: each workout keeps what its load was counted from.
- Two power meters read differently. The threshold and the curve name the meter where the file does, and a jump on a change of meter
  is said, not celebrated as a record.
- **The power curve is no longer last** (his answer to choice E of `bike.md`): it follows ride files directly.

## 4. Rules for every source

1. One adapter per source writing the common record; screens never ask which source. Origin is always shown (`actSourceLabel`).
2. One workout from several sources is one record (`domain/act-merge.js`): the richest is the main one, a person's own words are never
   lost, and an unsure match is asked. Without this, load is counted twice, so **it ships before the second source does**.
3. Day numbers (sleep, HRV, resting pulse, steps) come from **one chosen source per number**. Brands calculate them differently: two are
   never averaged, and a baseline starts again when the source changes.
4. Weight keeps its own log; a scale adds rows with their origin.
5. Raw second-by-second data stays on the device (6.2). Terms of each service decide what a coach or AI may see: a per-source flag, off
   until the terms were read. Garmin's rule for coaches is already in `coach-accounts.md`.
6. Disconnecting asks whether to keep or delete what came from it. If a service requires deletion, it is deleted, and said beforehand.
7. An adapter is called supported only after real, de-identified files or replies of that device pass. Until then: "should work".
8. Rule E: each source is importable, exportable, synced, used and shown, with a test on combined data.

## 5. Order

| # | What | Waits for |
|---|---|---|
| 1 | .FIT, .TCX, .GPX activities; laps and bests; origin | real files from several brands |
| 2 | Merging the same workout from two sources; one source per day number | 1 |
| 3 | Power curve and best efforts | 1 |
| 4 | Workout files out (`bike.md` 2.7) | the builder |
| 5 | Wahoo; server built, off until the keys are set. Polar and Hammerhead: built too, put off to Later (Ivan, 24 Dec: Polar 2.2, Hammerhead 3(f)) | Wahoo's answers and approval (`docs/partner-applications.md`) |
| 6 | Suunto, code after its approval; COROS after the launch, once there are users; then Oura. Платне, відкладено: WHOOP, Google Health, Withings (weight stays by hand) | approval by each |
| 7 | Apple Health and Health Connect | the native app |
| 8 | Bluetooth live: Android and computer, then iPhone | a screen for a live ride; the native app for iPhone |

**Only Ivan can do** (an application is a contract in his name; keys go into the server by his own hand, never into a chat):
the registered business is there (Ivan, 22 Dec; the privacy page names it), so nothing holds these back: Garmin (texts in
`docs/garmin-application.md`), Wahoo, Suunto; Zwift in March 2027, when its queue may open again;
COROS and Oura once there are users. WHOOP and Google Health cost money and are put off.
Also useful: one ride file with power, from any device, and one from a watch that is not Garmin.

Not promised: "everything with everything". A brand that offers neither a file, an official connection nor a health store cannot be
connected within the rules (no unofficial libraries, no scraping).
