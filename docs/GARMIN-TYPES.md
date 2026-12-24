# Garmin activity types → sport, and the fields (T21)

Code: `public/js/domain/sport-map.js` (`sportOf(key)`, `sportOfFit(sport, sub)`). Test: `test/sport-map.test.js`.

## 1. The map: one rule over Garmin's own words

Sources:
- **FIT SDK profile 21.223** (Garmin International, npm `@garmin/fitsdk`, read 10 Dec 2026): `types.sport` and
  `types.subSport`, the numbers and words every Garmin device writes into an activity file. https://developer.garmin.com/fit/
- **Garmin Connect activity type keys** are the same words in snake_case (`trail_running` = running + trail, `e_bike_mountain` =
  e_biking + e_bike_mountain). The keys this app already meets in exports are in `domain/garmin.js` (`GARMIN_TYPE`).
- The complete list of Connect keys is in Garmin's Activity API specification, which is published only in the Developer
  Portal. **When access is granted, check the rule against that list**. The rule reads words, not a list, so a key missing
  from both still lands somewhere sensible.

Ivan's rule (10 Dec, `docs/redesign/ia.md`):

| Sport | Garmin words that make it | Subtype |
|---|---|---|
| `run` | running, run, treadmill, ultra, obstacle (not wheelchair) | treadmill (also indoor_running), trail, track, road, virtual, ultra, obstacle, outdoor |
| `bike` | cycling, biking, bike, bmx, cyclocross, e_bike…, virtual_ride, spin, hand_cycling | **ebike first** (an e-bike's power is not the rider's alone; T28 keeps it out of the power curve), indoor, road, gravel, cyclocross, mtb, track, virtual, recumbent, bmx, commute, hand, outdoor |
| `swim` | swim, lap_swimming, open_water | pool, open_water |
| `gym` | strength (strength_training; FIT training + strength_training) | strength |
| `other` | everything else: skiing, snowboarding, hiking, walking (speed walking too), climbing, rowing, yoga, pilates, HIIT, team sports, golf… | Garmin's own word |

**An unknown type is never lost:** it is `other` with its own word as the subtype (`sport_250` for a FIT number the profile
does not know yet).

## 2. Not imported: what is not an activity

| Type | Decision | Why |
|---|---|---|
| multi_sport, transition, transition_v2 | not imported as such | The container of a triathlon: its legs are their own activities (swim, bike, run) and are imported as those. From a .FIT file they stay joined: `multi` (the event), `leg` (its place) and `tr` (seconds of the transition before it), `rideLegs` in `domain/import-rides.js`. Showing a race as one record with its legs is for T24/T29 (`r.multi` already links a leg to its container). |
| sleep | not an activity | The night lives in the Recovery card. |
| breathwork / breathing, meditation | **not imported** | No physical load: they would add zero-effort "activities" to the week and to training load. |
| incident_detected, assistance | not an activity | A safety record. |
| driving, motorcycling, flying | not imported | The person is carried by a machine: speed and distance are not theirs. |
| golf | **imported, as other** | It is walking a course (often 6–10 km). Earlier versions left it out; Ivan's rule puts everything that is activity in "other". |

## 3. Fields per sport

What `garminActivity()` (`domain/garmin.js`) reads from the export today: type, name, duration, distance (not for strength),
elevation gain, average and max heart rate, calories, training load, aerobic and anaerobic training effect, average power,
normalized power, cadence (run / bike / swim), SWOLF, pool length, VO2 max, RPE, time in five HR zones, the multisport
parent, and for strength the exercises with sets, reps and top weight (and set by set from the FIT file, `domain/fit.js`).

Still to take, for T10, T24 and T28: max power, elevation loss, swim strokes and stroke type, laps / splits / intervals,
best efforts by duration and distance, temperature. **Not added yet, on purpose:** the export's field names must come from a
real export (rule: nothing from memory), and the repo has none (`test/fixtures/garmin-format/` holds synthetic rows only).
**Needed from Ivan:** his Garmin data export (Garmin Account → Data Management → Export Your Data). With it, the fields go
into `garminActivity()` with de-identified fixtures.

## 4. What each path gives

| | Export archive | Garmin Connect Starter (push) | Personal API (listed accounts) |
|---|---|---|---|
| History | everything | **none**: from the moment of connecting | 28–31 days per request, one year for daily summaries |
| Activity summary (type, time, distance, HR, calories) | yes | yes (Activity API summary) | yes |
| Power, cadence, training effect, zones | yes | to check against the portal spec | yes (Connect format) |
| Laps, best efforts, streams | in the FIT files | only in the FIT file (Activity Files push, callback URL; to check) | partly |
| Strength sets | FIT files | FIT file | to check |
| Sleep, HRV, Body Battery, steps | yes | yes (Health API) | yes |

So a person with **Starter alone**:
- has no history: curves, records and "since" comparisons start empty and fill up from the day of connecting;
- has laps and best efforts only if the FIT file is fetched.

## 5. Garmin's terms that bind new screens and data (Q10)
- Attribution "Garmin [device model]" on every screen and export that shows Garmin data (API Brand Guidelines).
- 30 days' written notice to Garmin before a new display format of Garmin data (§6.6): the activity screen, records,
  endurance plans.
- Garmin data is not passed to a third party's product without written approval (§5.2(o)): the Claude connector leaves Starter
  data out.
- AI processing needs explicit consent (§15.10). Today Starter data stays out of the weekly AI.
- Data goes when consent goes. Disconnect, deregistration and a withdrawn permission purge the server and every device.

Links: docs/garmin-application.md §4.
