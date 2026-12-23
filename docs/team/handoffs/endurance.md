# Endurance — handoff (15 Dec 2026, wave 2 / health)

Branch `wave2/health`, cut from `fix/garmin-stats` (b1ca64ff, PR #98). Ivan, 15 Dec: «Перевір всі правила
кілька разів. Чи всі данні рахуються вірно. Чи вся статистика правильна і зрозуміла», «Всі неточності чи
помилки теж виправити по всіх аналізах», «Виправлення їжі в гармін теж виправляй».

## State
- One reading rule for a night (audit F6): `hrvState` / `rhrState` / `sleepState` / `readPeriod` in
  `domain/activities.js` (S02, S40). The Health card, How to improve, Patterns, `dayReady` and `nightOf` read
  only these. 30 days, at least 14 nights; ln HRV −1 SD warn, −2 SD bad; RHR +1/+2 SD; sleep < 6 h or 90 min
  under the median bad, < 7 h and under mean − 1 SD warn; periods by the smallest worthwhile change (0.5 SD).
- Stale watch data (F5): `recoveryRead().stale`; the card names the date and gives no verdict.
- Patterns (`domain/recovery.js`) on keys (`data/strings/rcv.js`), load from `loadDays` (gym + cardio, F7),
  today's partial steps/stress left out (F13), minimum differences named in `RCV_MIN` (S41).
- Activity cards: triathlon on keys with plurals and swim in metres (F10), steps = last 7 finished days
  (F15), empty week is one line (U25), speed vs pace, none for ski/snowboard (F16), durations with units (U17),
  Garmin load (i), sorted copies of the activity list (latent).
- Garmin energy (F4): a push stores `akcal` (Health API `activeKilocalories`), never `kcal`; energy.js takes
  nothing off `akcal`. Connect/archive `calories` stays `kcal` (kind not documented in the repo).
- Load from heart rate is marked an estimate when the profile has no sex (F22).
- Cycle: 80 % prediction interval with Student t (F9), phases/fertile window from 4 kept cycles or a measured
  sign, tiles "Usual" / "Shortest–longest" (U21), doctor sheet names the median "the middle cycle" (F8).

## Open
- F23 / F8 strategy tile (`ui/screen-strategy.js`, nutrition zone): still the ring and the plain mean 43.
- Expenditure window `lastCycleLen` (`core/private.js`) still the last single cycle (39).
- F4: legacy pushed activities already stored with active energy in `kcal` cannot be told apart; a recorded
  push and an archive row with `bmrCalories` would settle whether Connect's `calories` is total.
- F2 untouched (needs Ivan's raw rows).
- Garmin bands (Body Battery, stress) are from Garmin's manual pages read through search; the pages could
  not be fetched here.

## 23 Dec: the training calendar, without a screen (`domain/calendar.js`, `ST.cal`)
- Built: calendar.md K1 (state, sync) and most of K2 (`calPut`, `calMove`, `calSkip`, `calSeries`, `calSerSet`, `calLink`, `calStatus`, `calItems`,
  `calPlannedLoad`, `calWeekSummary`), and bike.md 2.8 (`calPause` shows, `calPauseDo` does, `calUndo` takes back).
- Not built: the gym program laid over the days (`calGymForecast`, needs K3), `calAsWeek`, `calSent`, K4, K5, every screen. Screens wait for Ivan.
- A planned ride's load is the weighted power of its steps, as for a done ride (`calWeighted`), so a workout ridden as written is Done.
  `stwTotals` is unchanged and still reads such a workout up to 21 % lower: proposal P1 of bike.md 2.5, waits for Ivan.
- Measured with 2,000 entries, half with steps: 908 KB, a save 3 ms, two months read in 4 ms. That is five years or more of plans; `calTidy` is
  not switched on, but the size has to be looked at again before a coach fills calendars.
- Cardio logged inside a gym session (`sessCardio`) is not matched to a plan yet.
