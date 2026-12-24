# Real workout files

Files real devices and apps wrote, published by their owners in open-source projects under licences that allow the use.
`anon.js` took out positions, serial numbers and user profiles (in a GPX every longitude is moved by one constant, so
distances stay exact and the place does not); every other byte is the device's. Dates are as published.

| File | Written by | From | What it shows |
|---|---|---|---|
| `garmin-edge810-power.fit.gz` | Garmin Edge 810, power meter | python-fitparse | power, pulse, 8 laps, no time zone |
| `garmin-edge800-indoor.fit.gz` | Garmin Edge 800, trainer | python-fitparse | indoors: no distance |
| `zwift.fit.gz` | Zwift | python-fitparse | pulse 0 means none; a local time of 1989 |
| `wahoo-elemnt.fit.gz` | Wahoo ELEMNT | python-fitparse | 2 h 48 min of pauses, UTC+8 |
| `coros-pace2.fit.gz` | COROS Pace 2 | python-fitparse | fields narrower than their type; UTC written as local |
| `garmin-fr70-run.fit.gz` | Garmin FR70 | python-fitparse | an old watch: time since switched on, one reading in 5 s |
| `garmin-triathlon.fit.gz` | Garmin fēnix 2 | python-fitparse | seven legs, three of them transitions |
| `garmin-pool.fit.gz` | Garmin fēnix 3 | tormoder/fit | pool, UTC−6 |
| `planned-workout.fit.gz` | FIT SDK | python-fitparse | a planned workout, not a done one |
| `run.tcx.gz`, `other.tcx.gz` | Garmin | python-tcxparser | laps; sport "Other" |
| `edge1000-power.tcx.gz` | Garmin Edge 1000, power meter, through Garmin Connect | sweatpy | two minutes long; power in a TCX, 5 laps, a pause |
| `edge1000-pulse.gpx.gz` | the same ride through Garmin Connect | sweatpy | pulse in a GPX; Garmin leaves the power out |
| `track.gpx.gz`, `route.gpx.gz` | GPSBabel | gpxpy | no sport; a route with no times |

`expected.json` is worked out by `expected.py` without the app: python-fitparse, Python's XML reader, a slow search.
Not covered by a real file yet: power in a GPX.

Licences: python-fitparse, tormoder/fit and sweatpy MIT, python-tcxparser BSD 2-Clause, gpxpy Apache 2.0; notices in `LICENSES.txt`.
