My map (23 Dec, `pr/explored-map-1223`): spec section 11. Off: `EXPLORED_ON`, `EXPLORED_KEEP`. Open for Ivan: the look of the fog,
whether tracks may be kept on the phone (privacy text), which places come next, whether a trail may count past the park's border.
With tracks on, `account.askBody` and `account.done` ("Data on this phone stays") have to say that the tracks go. `explore/*.json` has to go to the bucket.

# Endurance — handoff (22 Dec 2026, the real map of Routes)

Plan and state: `docs/team/specs/run-hike-routes.md`, sections 10 and 12. Built behind `ROUTES_ON=false`
(`ui/screen-routes.js`): map and list by sport, near me, filters, search, a route's page, own GPX, photos of one's own,
offline, following. Tests: `trails`, `map-file`, `trails-ui`.

Decisions waiting for Ivan: the pictures; the bucket (section 10); the privacy text; whether hearts and done marks travel
with the account; the hike's orange `--route-line`, used on route screens only (the sport's own hue elsewhere is unchanged).
Next: the whole of Norway as map tiles (the scripts take any bbox), weather, then section 11.
Unconfirmed: Kartverket's importance codes; walking a route with a real phone.

---

# Endurance — handoff (22 Dec 2026, run, hikes and routes)

Plan: `docs/team/specs/run-hike-routes.md`. In code, on no screen: `domain/summits.js` (mountains from a track),
`domain/routes.js` (one route record, GPX), `ui/route-map.js` (drawn map and height profile), `data/summits-no.json`
(GeoNames, CC BY 4.0, rebuilt by `docs/redesign/summits-data.py`). Tests: `summits.test.js`, `routes.test.js`.

Next, in order: Ivan's answer on the four pictures; privacy text and consent; `lat`/`lon` in the readers of PR 415;
then "My peaks" with storage (record kinds in the spec, section 4). Before a source is used, open its licence page:
Kartverket, OSM and Garmin pages were closed to the machine this was written on.
Not done: a GPX file opened on a real watch; hills and cliffs in the mountain list.

---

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
