# Run, hikes and routes: sources, architecture, stages

22 Dec 2026, zone endurance. Status: research and plan; the first code (mountains, route record, drawn map) is in the
repo but on no screen. Nothing visual ships before Ivan's yes.

## Коротко для Івана

- **Вершини, на яких ти був:** вже вміємо впізнавати їх за треком і називати. Для Норвегії в застосунку 20 872 гори з
  назвами. Щоб заповнити твою історію, треба ще раз завантажити архів Garmin: треки ми досі не зберігали, бо обіцяли
  цього не робити. Спершу потрібні твоє «так» на екран і новий рядок у політиці приватності.
- **Маршрути поруч:** чесно й безкоштовно можна показати офіційно позначені маршрути: Норвегія з Kartverket, решта світу,
  зокрема Іспанія, з OpenStreetMap. Це «позначені», а не «популярні». Популярність з'явиться, коли наші люди самі
  погодяться ділитися пробіжками.
- **Strava як джерело не підходить:** її правила забороняють робити подібний застосунок на її даних. Сегменти й теплову
  карту не беремо. Усе корисне робимо на своїх даних.
- **На годинник:** файл маршруту вже створюємо; його можна вручну відкрити в застосунках Garmin, COROS, Suunto, Polar і
  Wahoo. Кнопка «одним дотиком» потребує дозволу кожної компанії, і заявку подаєш ти.
- **Гроші:** Норвегія, за оцінкою, вміщується в безкоштовний обсяг Cloudflare. Карта всього світу коштує близько
  2 доларів на місяць за зберігання. Ціну Garmin треба питати в них.

## 1. What we have today

- Garmin push gives summaries only. No track is received or stored, and `public/privacy.html` says so. The text of our
  Garmin application says it too: "We do not use GPS tracks or location."
- The archive import opens FIT files of strength sessions only. Files are read on the phone and not kept, so past hikes
  need the archive opened again. Whether the archive's activity JSON holds a start point was not checked.
- The readers of PR 415 (`domain/fit.js`, `domain/import-tracks.js`) return time, distance, height, heart rate, cadence and
  power. They need `lat` and `lon` added. We add to them, we do not write a second reader.
- `domain/workout-build.js` already builds run workouts with pace steps. The calendar and the builder screens belong to
  the bike plan (`bike.md`); running uses the same ones.

## 2. Sources and licences

"Read" means the service's own page or licence file was read here. "Excerpt" means only search excerpts were seen,
because the page is closed to this machine: **it must be opened and confirmed before that source is used.**

| Source | What it gives | Terms | Checked |
|---|---|---|---|
| [GeoNames](https://www.geonames.org/) | names and places of mountains, world | CC BY 4.0: name the source | read; in use |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | marked routes (route relations: international, national, regional, local), peaks with heights, the base map | ODbL. Visible "© OpenStreetMap contributors" ([attribution](https://osmfoundation.org/wiki/Attribution)). A database derived from it and used publicly must be offered under ODbL ([FAQ](https://osmfoundation.org/wiki/Licence_and_Legal_FAQ)) | excerpt |
| Kartverket, Tur- og friluftsruter | Norwegian foot, ski and cycle routes | the [product sheet](https://register.geonorge.no/data/documents/produktark_turrutebasen_v5_turrutebasen-2_.pdf) says no conditions; Kartverket's free products are otherwise CC BY 4.0. Credit "© Kartverket" in both cases | excerpt; the two differ, confirm in the catalogue |
| Kartverket, place names and elevation | names, heights | CC BY 4.0 | excerpt |
| Nasjonal Turbase / UT.no | trip descriptions, cabins | current terms not found | **not used** until DNT confirms in writing |
| [Strava](https://www.strava.com/legal/api) | – | a person's data may be shown only to that person; no app that competes with or replicates Strava; [policy](https://www.strava.com/legal/api_policy): no combining, no AI, no scraping, cache up to 7 days | read. **Not usable**: segments are Strava data; for the heatmap we found no licence to reuse it |

OSM rules that shape the build:
- Not the public tile server: its [policy](https://operations.osmfoundation.org/policies/tiles/) forbids bulk and offline
  loading and it may block an app (excerpt).
- Not the public Overpass server: its [wiki page](https://wiki.openstreetmap.org/wiki/Overpass_API) sends commercial use to
  own or paid servers (excerpt).
- So: a regular extract, processed by our script, served from our storage. OSM and Kartverket routes stay in separate files,
  so the ODbL duty stays on the OSM file, which we offer for download.

### Engines and map code

| Part | Licence (read) | Decision |
|---|---|---|
| Valhalla | MIT | the candidate when we draw a loop of a chosen length; needs a server of its own |
| GraphHopper | Apache 2.0 | alternative |
| BRouter | MIT | alternative, light, made for cycling and hiking |
| MapLibre GL | BSD-3 | the moving map, vendored, loaded only on the map screen |
| PMTiles | BSD-3 | one map file on R2, read by parts, no tile server |

Until the moving map, `ui/route-map.js` draws the route itself: no library and no request.

### What "popular" means here

1. **Marked route**: on an official or OSM network. This is the word on the screen. Order: distance from you, then network
   (national before local), never an invented score.
2. **Popular with our people**: only from those who opted in, only above a minimum number of different people on a stretch,
   start and end cut off. The minimum is a decision for that stage and needs a privacy assessment first.
3. We never write "popular" for the first kind.

## 3. Watches

| Watch | A route | A workout | Needs |
|---|---|---|---|
| any below | our GPX file, opened by hand in the maker's app | – | nothing; the file is built and tested, the button is not |
| Garmin | [Courses API](https://developer.garmin.com/gc-developer-program/courses-api/) | Training API | Ivan's application. The programme [reportedly reopened](https://openwearables.io/blog/garmin-connect-developer-program-reopened) on 21 Oct 2026; Courses may be in a paid tier; ask Garmin |
| COROS | partner API takes GPX and KML | ask in the same form | [application](https://support.coros.com/hc/en-us/articles/17085887816340-Submit-an-API-Application) (excerpt) |
| Suunto | Route API imports GPX | ask | partner application (excerpt) |
| Polar | by hand in Polar Flow; the API seems read-only | – | excerpt |
| Wahoo | Routes API with a FIT file | as `bike.md` | excerpt |

The GPX file was not opened on a real watch or in any maker's app.

## 4. Architecture

```
file reader / official API / our map file  ->  adapter  ->  routeOf()  ->  routeMap, routeHeights, routeGpx
track of a walk  ->  summitsOn(points, mountains)  ->  {sure, maybe}  ->  names saved after consent
```

- **One route record** (`domain/routes.js`): `{src, ext, kind, name, by, pts, km, up, down, top}`. A route from anyone else
  without its credit `by` is refused, so attribution cannot be forgotten on a screen or in a file.
- **Mountains** (`domain/summits.js`), the honest rule: a visit is certain when the track itself has a top (20 m up and
  down) within 100 m of the mountain. Up to 300 m we ask "Was this …?". Passing by is not a visit. A track without heights
  can only ask. Numbers: S280 in `docs/science/sources.md`; they are our own choice, tried on three open tracks.
- **Height shown**: the registered one, or the track's own marked "≈". GeoNames' terrain estimate is about 150 m too low at
  the median against registered heights in Norway, so it is never shown.
- **Known gaps of the mountain list**: about 675 of 20,872 have a registered height; hills and cliffs (Preikestolen,
  Trolltunga, Vettakollen) are filed under other kinds and are missing. The Kartverket names or OSM peaks fill this next.
- **Storage**: `ST` gets mountains only (id, name, date, source, the person's answer). A visit is a record: tombstone,
  `SYNC_HISTORY`, `SYNC_SORTED`. The answer yes/no carries `at`. Import, export and sync tests per rule E.
- **Tracks**: stay on the phone. Two real walks thinned to a 10 m error took 3 KB (146 points) and 10 KB (439 points), so
  500 activities are about 2–5 MB: small for a phone store, too big for `ST`. On our server only by separate consent.
- **Near you**: the phone fetches a coarse square of the map file and picks routes itself; the exact place is not sent.

## 5. What others offer and what we do

| What people use | We | Stage |
|---|---|---|
| map of your run | drawn map, then a moving one | 1, 3 |
| height profile, climb | built | 1 |
| find a route near you, also abroad | marked routes; Norway first, then the world | 2, 3 |
| route onto the watch | file by hand; one tap after approvals | 1, 5 |
| peaks you have climbed | from your files, with a question when unsure | 1 |
| running plan to a race, moved around your week | from your own threshold, sharing the week with gym and bike | 4 |
| pace targets on the watch | the existing builder; Training API | 4, 5 |
| draw or generate a loop | own routing server | 6 |
| turn-by-turn voice, live location | not planned: a web app stops in the background | – |
| segments and leaderboards | own best times on your own repeated routes only | 6 |
| popularity map | our people's opt-in | 6 |

What others do not join: the gym. Heavy legs yesterday changes today's run, from the one load we already count.

## 6. Stages

0. **Done in code, on no screen**: mountains from a track, route record, GPX file, drawn map and profile.
1. **My peaks and my routes from files.** Coordinates in the PR 415 readers, consent, "My peaks", route detail, GPX in and
   out. No approval, no money. Waits for: Ivan's yes to the pictures, the privacy text, PR 415.
2. **Norway near you.** Kartverket routes processed into our file. Waits for: the licence confirmed in the catalogue, a dry
   run of the size, a storage bucket.
3. **The world and a moving map.** OSM routes and base map as PMTiles.
4. **Running plan** in the shared calendar. Every number of the plan needs its row in `sources.md` first.
5. **One tap to the watch**, per maker, as approvals arrive.
6. **Loops of a chosen length, own best times, popularity by consent.**

## 7. Cost per month

| Item | Cost | Basis |
|---|---|---|
| GPX, mountains, drawn map | 0 | static files we already serve |
| Norway map and routes | 0, if under 10 GB | [R2](https://developers.cloudflare.com/r2/pricing/): 10 GB and 10M reads free, no charge for traffic; the size is an estimate, not measured |
| World map, about 110 GB | about $1.5–1.9 | (110 − 10) GB at $0.015, $0.0185 from 2027; size from [Protomaps](https://docs.protomaps.com/deploy/cost) (excerpt) |
| Reads over 10M | $0.36 per million | same page |
| Routing server (stage 6) | not priced | only when that stage is chosen |
| Garmin | ask | no public price found |

## 8. Legal duties

| Duty | How |
|---|---|
| Credit the source | `by` on the map and in the file; a sources line in the app's licences (GeoNames is in use as a file, its line must be on screen when stage 1 ships) |
| ODbL share-alike | OSM-derived file kept apart and offered for download |
| Consent for places | asked the moment it unlocks something ("Find the peaks you have been on"), refusing costs nothing else, withdrawing deletes the visits |
| Privacy text | today it promises no tracks and no history of places; changed **before** stage 1, in both languages |
| Garmin application | its sentence on GPS must be changed before any track is taken by API; files the person opens are separate |
| Home hidden | on anything shared: start and end cut off. The cut must not reveal home by its middle: shift it, do not centre it |
| Special category data | a place can reveal a clinic or a church; so names of mountains only on the server |
| Safety | "The marking and the weather can change. Check before you go" on a hike; we promise no difficulty the source does not state |
| Impact assessment | before stage 6. The Norwegian authority [required one](https://edpb.europa.eu/news/national-news/2021/norwegian-dpa-alesund-municipality-fined-use-strava_hr) for pupils' use of a sport app because of location (excerpt) |

This is a reading by an engineer, not legal advice.

## 9. Only Ivan can

1. Say yes or no to the four pictures.
2. Approve the new privacy text and the consent question.
3. Apply to Garmin (Training and Courses, with price), COROS, Suunto, Wahoo.
4. Write to DNT if UT.no trips are wanted.
5. Allow a storage bucket at stage 2 and the world map's cost at stage 3.
