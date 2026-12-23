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
- `domain/endur-records.js`: `pwrCurve(from,to)`, `pwrCompare(a,b)`, `pwrNew(id)`. Measured bests only, e-bikes left out, nothing
  stored. No screen reads it: the look waits for a mockup and Ivan's yes (bike.md, build order 10).
- `docs/garmin-application.md` brought up to date (tiers of autumn 2026, §10.1 fees, §15.11 AI, a question to send);
  `docs/partner-applications.md` is new: Wahoo, Polar, Hammerhead. Only Ivan can send them.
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

## 23 Dec — a night corrected or added by hand (Ivan, 22 Dec, from the mockup: «все так»)

- `ST.sleepFix[date] = {on, from, to, at}`; the watch's own record in `ST.daily` is never touched, so one tap brings it back and a new sync does not undo the correction. It is a decision (`SYNC_DECISIONS`), cleared by `on:false`.
- Every reader of a day goes through `dayRead(date)` (`domain/activities.js`), never `ST.daily[date]`: a corrected night has the length and the times, and no stages or score, because nobody measured them. The formulas did not change. The MCP answer marks it `typed_by_hand`.
- The way in is Recovery › Sleep (`recInfo('sleep')`): last night, and the watch's newest night when that is another day. The Recovery card keeps its look; only a card with no Sleep row at all gets «Add sleep».
- Ceiling 16 h: `SLEEP_FIX_MAX`, S276. Test: `test/sleep-fix.test.js`, on the real de-identified Garmin history.
