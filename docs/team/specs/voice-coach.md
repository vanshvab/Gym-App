# Voice coach on runs and rides: what it says, when, and how it gets to a locked phone

Ivan, 29 Dec 2026 (voice, of the gap review against TrainingPeaks, Runna and Strava): «Ой, давай зробимо. Постав його як план, і
щоб не забулося і не загубилося.» The gap review: project artifact `KWkFwomiakAtBuptQi8nA9` (sport gaps, item 1).
Status: **plan. Logic and tests may be built; nothing visible is published before Ivan's yes to a picture** (ground rules 8).
Queue entry: `docs/team/queue.md` › «Voice coach on runs and rides». Native part: `docs/team/handoffs/store-app.md` › «Voice coach».

## In short

- During a run or a ride the phone speaks: each kilometre (or lap, or every N minutes) the split, the pace or speed and the time;
  in a planned workout what to do now and what comes next, with a countdown at the end of each step; and, if wanted, «a bit fast»
  or «a bit slow» against the step's target.
- **One voice for the whole app.** Turns of a planned route (`ui/ride-route.js`, PR 757), the ski run said aloud (`ui/snow.js`),
  the pause and the lap sound (`ui/play-tiles.js`) and the coach all speak through one queue, so two of them never talk at once.
- **Web version: works while the screen is on** (the recording screen keeps it on). A locked iPhone suspends a web page: no
  voice and no GPS. Full use, pocket and locked, comes with the App Store app (see store-app.md). Nothing here waits for it.
- Everything is said on the phone by the phone's own voice (`speechSynthesis`; in the store app the system's speech). No text,
  no place and no number leaves the phone for it.

## How the real apps do it (checked 29 Dec 2026, their own help pages)

| App | When it speaks | What it can say | Switches |
|---|---|---|---|
| Runna | each km or mile (feedback distance); pace alerts outside the target | lap number, lap time, pace; «speed up / slow down»; pause warning | per item on/off, feedback distance, volume; run only ([support](https://support.runna.com/en/articles/8159780-setting-up-and-managing-your-audio-cues)) |
| Strava | each ½ or 1 km/mile (run, trail run); start, stop, pause (run, ride, walk) | split time and pace; live segments (subscription) | Record › Customize › Audio cues ([support](https://support.strava.com/hc/articles/216917237-Audio-Announcements)) |
| Nike Run Club | at a chosen frequency | time, distance, pace | which items, how often; voice on/off on the watch ([help](https://www.nike.com/help/a/nrc-settings)) |
| Runkeeper | by time and/or distance | time, distance, average and current pace, split pace, average and current heart rate ([guide](https://help.runkeeper.com/en/hc/the-audio-stat-guide)) | each stat on/off, interval |

What we take: Runna's lap + pace and its target alerts, Runkeeper's choice of items, NRC's «by distance or by time», Strava's start/
pause/finish. What none of them do and we can: one voice that also carries the route's turns, and a ride gets the same coach as
a run (Runna and Strava split cues are run-only).

## What is said, and when

Priority decides who speaks when two are due (1 is highest). A cue that waited more than 5 s behind a higher one is dropped, not
said late: an old split is wrong information. A turn (1) interrupts anything; nothing interrupts a turn.

| # | Cue | When | Default |
|---|---|---|---|
| 1 | Turn (route thread, `rideSayTurn`) | 200 m before, at 30 m | on when following a route |
| 2 | Step change in a planned workout | at the step's start: what now; 10 s before its end: what next; last 3 s: three tones, no words | on |
| 3 | Target alert | outside the step's range for 15 s in a row; again no sooner than 60 s later; never in the first 30 s of a step | on in a workout with targets |
| 4 | Split | every 1 km (run) / 5 km (ride), or every N minutes | on |
| 5 | Start, pause, auto-pause, resume, finish | at the event | on |
| 6 | Ski run ended (`snowBeat`) | after each run | as today, off |

The lap (`pltLap`) keeps its tones and buzz; the split cue follows them by 0.4 s so the two do not overlap.

### The sentences (English first, Ukrainian and Norwegian beside it)

Numbers are spoken, never shown: the domain hands the voice words, not `5:42` (a speech engine reads «5:42» as a time of day).
Pace is «five forty-two per kilometre»; time over an hour «one hour five minutes». Plural forms through `t()`'s plural keys.

| Key | English | Українська | Norsk (bokmål) |
|---|---|---|---|
| `voice.split` | Kilometre {n}. Five forty-two per kilometre. | Кілометр {n}. П'ять сорок два на кілометр. | Kilometer {n}. Fem førtito per kilometer. |
| `voice.splitRide` | {n} kilometres. Twenty-eight kilometres an hour. | {n} кілометрів. Двадцять вісім кілометрів на годину. | {n} kilometer. Tjueåtte kilometer i timen. |
| `voice.time` | Time: twenty-eight minutes. | Час: двадцять вісім хвилин. | Tid: tjueåtte minutter. |
| `voice.avg` | Average five fifty. | У середньому п'ять п'ятдесят. | Snitt fem femti. |
| `voice.hr` | Heart rate one fifty-two. | Пульс сто п'ятдесят два. | Puls hundre og femtito. |
| `voice.power` | Power two hundred ten watts. | Потужність двісті десять ват. | Effekt to hundre og ti watt. |
| `voice.stepNow` | Interval two of six. Four hundred metres at four twenty to four thirty. | Відрізок два з шести. Чотириста метрів по чотири двадцять – чотири тридцять. | Drag to av seks. Fire hundre meter på fire tjue til fire tretti. |
| `voice.stepNext` | Ten seconds. Next: two minutes easy. | Десять секунд. Далі: дві хвилини легко. | Ti sekunder. Neste: to minutter rolig. |
| `voice.fast` | A bit fast. Target four twenty to four thirty. | Трохи швидко. Ціль чотири двадцять – чотири тридцять. | Litt fort. Mål fire tjue til fire tretti. |
| `voice.slow` | A bit slow. Target four twenty to four thirty. | Трохи повільно. Ціль … | Litt sakte. Mål … |
| `voice.powerHi` / `powerLo` | Ease off a little. Target two hundred to two twenty. | Трохи легше. Ціль двісті – двісті двадцять. | Litt roligere. Mål to hundre til to hundre og tjue. |
| `voice.start` | Started. | Почали. | Startet. |
| `voice.pause` / `autoPause` / `resume` | Paused. / Auto-paused. / Resumed. | Пауза. / Автопауза. / Їдемо далі. (run: Продовжуємо.) | Pause. / Autopause. / Fortsetter. |
| `voice.done` | Workout done. Ten kilometres in fifty-eight minutes. | Готово. Десять кілометрів за п'ятдесят вісім хвилин. | Ferdig. Ti kilometer på femtiåtte minutter. |
| `voice.last` | Last interval. | Останній відрізок. | Siste drag. |

The words in the table show the shape; the numbers are filled in by the domain. Ukrainian is ти-form and gender-neutral
(`test/gender.test.js`): «Почали», never «Ти почав».

**Norwegian:** the app speaks the app's language, and today that is Ukrainian or English. The Norwegian column is written now so it
is ready, and goes live with Norwegian in the app (a languages-zone decision, not this plan's). Open for Ivan: a separate
«voice language» before then (Norwegian voice in an English app). Not asked yet: one question at a time.

### The switches (built 29 Dec, `ui/voice-coach.js`)

One row «Voice coach · Every 1 km» in «Перед стартом» (`pset`), right after auto-pause; the sliders button on the ride opens
the same screen mid-ride, so the row is there too. It opens one sheet (a popup: no typing), one screen high on an iPhone 13:

- **Voice** on/off: `ride.voice`, also the switch of the route's turns, so off is silence everywhere. Its line says the truth
  of the web version: it speaks while the screen is on.
- **How often**: on foot ½ · 1 · 2 · 5 km (1 km first, as Runna and Strava), on a bike 1 · 5 · 10 km (5 km first: a ride covers
  a kilometre in two minutes, and a voice every two minutes is noise). Kept per sport (`voice.every.<sport>`).
- **What it says**, one list: pace (on foot) or speed (bike) for the split, time, heart rate, power (bike only), what now and
  what next, «a bit fast / slow», start, pause, finish. All on by default, as in Runna; each one `voice.<what>`.
- **Hear an example**: says the first split as it would sound with the switches as they stand.

Left out, to keep the sheet one screen high and because none of the four apps' users miss it: the average pace, and a split by
time. The domain already handles both (`say.avg`, `every.s`); a switch can come later.

## How it is built

- `public/js/domain/voice-cues.js` (no DOM): `voiceDue(prev, now, plan, opts)` → the cues due between two beats of the ride, each
  `{k, prio, key, params}`; `voiceWords(n, kind)` spells numbers, paces and durations for the language. Pure, so the cue logic is
  tested without a browser. Its constants (15 s, 60 s, 30 s, 5 s, 10 s) each get a row in `docs/science/sources.md` with their
  source (Runna's documented behaviour is a product convention, level D) and `@source`.
- `public/js/ui/voice-say.js`: the one speaker. `voiceSay(text, {prio, kind})`, `voiceHush()`, `voiceCan()`. A queue; priority as above; drops stale
  cues; `speechSynthesis` on the web, `globalThis.OverhumanVoice` when the store app defines it. The audio session stays `ambient`
  (music keeps playing; in the store app it ducks under the voice). iOS lets a page speak only after a tap: the Start tap unlocks it.
- The recording screen (`ui/play-tiles.js`, recording thread) calls `voiceBeat(r, s)` from its beat, guarded with `typeof`, as it
  does for `routeForRide`. `rideSayTurn` (PR 757) and `snowBeat` switch to `voiceSay()`.
- A planned workout's steps come from what exists: `r.c.plan` → `calGet(id).steps`, `stwFlat` / `stwSec` / `stwAbs`
  (`domain/workout-build.js`).

### Tests

`test/voice-cues.test.js` (built 29 Dec):
- the split against a real run (`test/fixtures/rides/run.tcx.gz`, a Garmin watch with auto-lap every mile): replayed point by point,
  each mile is called within 3 s of the watch's own lap, with the pace worked out by hand from the watch's lap time;
- a ride says its speed over the split; a GPS jump is no kilometre; nothing is said while paused;
- a planned interval workout: each step at its start, the next 10 s before the end, «a bit fast» after 15 s out of range, not in a
  step's first 30 s, not again within 60 s, and the count starts over when the pace comes back;
- the one voice, with a `speechSynthesis` that behaves like the browser's (one sentence at a time, `cancel()` errors the current one):
  a turn cuts off a split, priorities in order, the same kind replaces the one still waiting, stale sentences dropped, hush;
- the sentences in English and Ukrainian with their plural forms, written out by hand.
Each check was proven by putting its defect back. Still to add with the sheet: a round trip through `test/probe.js` and the rows
in `test/state-persists.test.js`.

## Order

1. Logic and tests (`voice-cues.js`, `voice-say.js`, `strings/voice.js`), nothing on screen. May merge: it changes nothing visible.
2. The «Voice coach» sheet and the beat (built 29 Dec), shown to Ivan as finished screens for one approval before it merges.
3. Turn and ski voices onto `voiceSay()`: ski in the same PR as the sheet, turns in the route thread's PR 757.
4. The store app's part (store-app.md): locked screen, background GPS, ducking music.
5. Later, each its own yes: half-way and last-km words in a race, a summary at the finish with the plan's numbers, the watch.

## Owners

New files (`domain/voice-cues.js`, `ui/voice-say.js`, `strings/voice.js`, the tests) belong to the voice-coach thread, endurance zone.
`ui/play-tiles.js` and the ride settings belong to the recording thread («Переробити екран запису вело й бігу»), `ui/ride-route.js` to
the route thread («Планувати маршрут на карті заздалегідь»): they make the one-line hook in their own files.
