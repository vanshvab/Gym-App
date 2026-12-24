# Run, hikes and routes: sources, architecture, stages

22 Dec 2026, zone endurance. Status: the real map, the routes near you, search, one route, following it and saving it for
offline are built (section 10) behind `ROUTES_ON`, which stays off until Ivan has seen the pictures and the bucket exists.

## Коротко для Івана

- **Вершини, на яких ти був:** вже вміємо впізнавати їх за треком і називати. Для Норвегії в застосунку 20 872 гори з
  назвами. Щоб заповнити твою історію, треба ще раз завантажити архів Garmin: треки ми досі не зберігали, бо обіцяли
  цього не робити. Спершу потрібні твоє «так» на екран і новий рядок у політиці приватності.
- **Справжня карта вже є:** гори, вода, ліс, стежки, хатини й назви, темна й світла. Свої файли, без Google.
- **Маршрути поруч:** офіційно позначені: Норвегія з Kartverket і OpenStreetMap, решта світу з OpenStreetMap. Окремо біг,
  походи й вело. «Найвідоміші» означає: повз гору чи місце, про яке пише Вікіпедія, або національний маршрут. Популярність з'явиться, коли наші люди самі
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
| Kartverket, Tur- og friluftsruter | Norwegian foot, ski and cycle routes | CC BY 4.0, credit "© Kartverket" | read in the catalogue's own record (kartkatalog.geonorge.no, d1422d17-6d95-4ef1-96ab-8af31744dd63), 22 Dec 2026; in use |
| Overture Maps | the base map: land, water, land cover, roads, paths, places, already cut and joined | base, transportation and divisions ODbL; places CDLA-Permissive 2.0, Apache 2.0 or CC0; land cover from ESA WorldCover CC BY 4.0. It has **no hiking or cycling routes**: those are joined from OpenStreetMap by our script | read; in use |
| Terrain Tiles (Tilezen, AWS Open Data) | heights for relief, contours and climb | credits by country; Norway © Kartverket | read; in use |
| Natural Earth | the sea, seen from far | public domain | in use |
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

`ui/route-map.js` draws the route itself where the map cannot open: no library and no request.

### What "popular" means here

1. **Marked route**, on an official or OSM network. The list opens on the best known: a route is known when it passes within
   200 m a mountain, cliff, lake or waterfall that has a Wikipedia article (more languages, more known), or is national or
   regional. Near you, ten kilometres weigh as much as one step of that (S315). The (i) by the list says so in words.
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
  can only ask. Numbers: S334 in `docs/science/sources.md`; they are our own choice, tried on three open tracks.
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
| Norway map and routes, about 2.6 GB | 0, under 10 GB | [R2](https://developers.cloudflare.com/r2/pricing/): 10 GB and 10M reads free, no charge for traffic; the size is scaled up from the two areas built, Oslo and Jotunheimen |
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

## 10. The map as built

```
scripts/maps/overture_extract.py   one area out of Overture, by bbox, never a whole theme
scripts/maps/build_map.py          -> <area>.pmtiles, <area>-dem.pmtiles   (zoom 6-14, heights to 12)
scripts/maps/build_world.py        -> world.pmtiles, 2 MB                  (sea and towns, zoom 0-6, no borders on purpose)
scripts/maps/osm_relations.py, kartverket_routes.py, build_routes.py -> routes/{osm,kv}/<square>.json, routes/names.json
R2 bucket  ->  GET /api/map/<file> (worker/map.js)  ->  data/map-store.js  ->  ui/map-view.js, ui/screen-routes.js
```

- The routes of the whole of Norway were built once as a trial: 9,182 of them (8,476 hikes, 677 rides, 29 runs), before pieces of
  one path were joined. As map tiles, Oslo and Jotunheimen are built.
- MapLibre is 1.5 MB (415 KB compressed), fetched on the first opened map and then kept by the service worker.
- A square of 1° by 0.5° is the smallest place the server is ever asked about. "Near me" looks round the town of the
  profile, or opens the search by place: the phone's position is asked for by "Start" only (Ivan, 24 Dec 2026).
- Climb: heights every 25 m along the line, counted from 10 m up. Length and climb against published figures:

| Route | Ours | Published |
|---|---|---|
| Gjendesheim – Besseggen – Memurubu | 14.1 km, 1,041 m | about 14 km, 1,000 to 1,200 m (Visit Norway) |
| Preikestolen, one way | 4.2 km, 356 m | about 4 km; 500 m is quoted for the whole trip, where ours is 430 m (up both ways) |
| Trolltunga, one way | 11.1 km, 1,012 m | 27 to 28 km there and back, about 900 m; the route in OpenStreetMap is 2.5 km shorter each way |
| Romsdalseggen, from Venjesdalen | 10.6 km, 913 m | 10.3 km, 970 m (Visit Norway) |
| Spiterstulen – Galdhøpiggen, one way | 6.5 km, 1,402 m | 11 to 13 km there and back, about 1,300 m |
| Maridalsrunden | 19.5 km | 21 km (OSM tag) |
| Losbyrunden store | 10.3 km | 9.8 km (OSM tag) |
| Blekslirunden | 7.2 km | 7.5 km (OSM tag) |
| Kultursti Hogstad | 4.9 km | 5.1 km (OSM tag) |
| Trulsrunden | 4.4 km | 4.4 km (OSM tag) |

  The last five rows check the length only: their source gives no climb. A route whose line has a real hole or
  branches is left out rather than guessed.
- One path that Kartverket keeps as several numbers is joined where the pieces touch; several routes left with one name carry
  the nearest place in the title ("Kyststi Oslo, Bekkelaget"). A line within one metre of height for over 2 km lies on a
  lake (a boat) and is left out. No rise of 10 m in a row reads "no climb", never "0 m".
- Difficulty: the source's own grade, else an estimate and called one (S336). Time: DIN 33466 (S313), on foot only.
- Kartverket's code for the importance of a route is read as 1-3 = national, regional, local; its code list was closed to
  the build machine, so this reading is unconfirmed. It moves the order only.
- Kept in the account: hearts, done marks and names of own files, with the square, no coordinates (`ST.trails`). Kept on the
  phone only: own GPX lines, own photos, saved maps.
- Following works while the screen is on. A web app stops when the phone locks, and the screen says so.

### The bucket (owner's step, once; then after each rebuild only step 2)

1. Done: the bucket `overhuman-maps` exists and is bound as `MAPS` in `wrangler.toml` (top level only). While it is empty the
   app says the map is not here yet (404); a bucket that fails answers 503 and the phone opens its own copy.
2. Upload the output folder with its paths: `index.json`, `world.pmtiles`, `<area>*.pmtiles`, `routes/**`. Files over 300 MB
   need `rclone` with an R2 key; wrangler refuses them. A changed `.pmtiles` gets a new name, because phones keep the old
   one for a month; `index.json` names the current one and goes up last.
3. Open `/api/map/index.json`.
4. After Ivan's yes: `ROUTES_ON=true` in `ui/screen-routes.js`, and the privacy text (position from Start to Finish, kept routes) first.

### Ivan's corrections of 23 December

- **The line is the source's own.** `pack()` thinned it to 6 m: 13 points a kilometre, up to 6.45 m from the trail. Now every
  point is kept: 68 a kilometre (OpenStreetMap), 110 (Kartverket), at most 0.62 m of rounding. The routes of the two areas
  went from 0.63 to 2.0 MB (215 to 582 KB packed). The map draws it with no thinning of its own (`tolerance:0`), and the
  distance from the trail is measured to the same points. Our base map's own paths are within about 1 m at their last zoom.
- **Off the ground** (`scripts/maps/stretches.py`, tested by `test/maps-stretches.test.js`). The terrain model gives the
  mountain over a tunnel and the water under a bridge, so there the height is a straight line between the two ends. Marks
  are read by the metre. The road through Svotunnelen, 8.3 km: 837 m of climb before, 42 m now. Lysefjordruta: 3 357 m
  (3 852 before). A tunnel under a fjord goes deeper than its ends; no open data says how deep, so that climb is missing.
  Kartverket's file marks no tunnels: OpenStreetMap's are used where the line follows one, not where it only crosses.
- **The source counts its shares in metres**, we had read them in degrees: ends of roads were off, at worst by hundreds of
  metres, and a route could carry a spur that is not in it or fall out as "has a hole".
- **A loop** is one whose ends meet or that OpenStreetMap marks `roundtrip=yes`.
- **Ferries** are kept apart, `boat: [[from km, to km]]` along the line. They are in the line and not in the length, in what is
  left, or on the foot of the height picture. The screen does not say yet that a route has one: that needs a drawing and
  Ivan's yes. Of the ready routes in Oslo and Jotunheimen none has a ferry; Lysefjordruta has 22.2 km of it in 266.
- **Which line is which**: a tap on a line or a row lights that route and fades the others; its name stands under the map.
  The arrow, or a second tap, opens the page. Lines that share a path come up in turn.
- **On the way** one message at a time: no signal, an unsure position, off the trail, else what is left. A reading the phone
  doubts by more than 50 m neither raises nor ends the alarm; one older than 45 s is shown hollow, with its hour. When the
  phone is silent for half of that it is asked again. The passed part is what was seen passed, not all that lies behind.
- **Start to Finish** (Ivan, 24 Dec 2026: GPS only from "Start" to "Finish", the place stays on the phone). `rtBegin` is the one
  start. "Finish", Back, another tab, the page of the map's sources: every way out ends the watch and wipes the fixes, the
  heading, the part walked, the mark, the ring and the view that followed (`rtEnd`, `mapForget`). Coming back, or opening the
  app anew, does not start it: only "Start" does. The map's tiles are asked for by the part of the map on the screen.
- **Before the first "Start"** a short safety screen is agreed to: `settings.trailSafe = {v, at}`. A text that changes in
  substance raises `RT_SAFE_V` and is asked again; the same words are behind the (i). The numbers, looked up on 24 Dec 2026:
  112 is the police and 113 medical help (DSB, https://www.dsb.no/brannsikkerhet/nodmelding/nodmeldetjenesten/); an accident
  outdoors is reported to the police on 112, who start the rescue (Hovedredningssentralen,
  https://www.hovedredningssentralen.no/english/). Weather is yr.no, warnings of avalanche, flood and landslide varsom.no (NVE).
- **Web and store app** (Ivan: both stores soon, in the Capacitor shell already decided). `storeApp()` (`core/store-app.js`) says
  which of the two this is; `data/place-source.js` is the one place that gives positions (`PLACE_SRC`: `can()`, `watch(got, failed)`).
  On the web the screen has to stay on and the route's page and the panel say so. In the store app neither says it, and only
  the battery advice is left. So the store app must not go out without a source that works with the screen off: until then the
  missing note would mislead. Nothing of the shell is in this repo yet.
- **My map** is light on the light page, with a thin veil and no clouds; in both themes the streets and trails that the share
  is counted of and are not passed yet are drawn.

## 11. My map: the fog (23 Dec), built and switched off

Ivan, 23 Dec: the map is under fog, and the streets, towns and mountains come out of it where one has run, ridden or walked,
with the share of the city passed. `EXPLORED_ON=false` (`ui/screen-explored.js`), looks (`EXPLORED_FOG` 1 clouds
with a lantern, 2 clouds over relief, 3 night clouds; 4 no clouds, light theme only) until he chooses. Ivan, 23 Dec: «Робимо хмари,
але з апдейтом», «Хмари теж круті але не на білому фоні»: so under clouds the map stays dark in the light theme too. One colour;
how often a street was passed is the strength of its line. The clouds are a WebGL picture over the map (`ui/map-fog.js`).

- **The share** is the length of street passed over the length of all public streets inside the districts (S330); in the mountains
  marked trails, from 50 m instead of 20 because two good maps draw one trail that far apart (S333), and summits (S331). A walk's
  part outside the national park's border is not in its share (Besseggen: the first 1.6 km). `explore/<id>.json` per place, `scripts/maps/build_explore.py`: Oslo 436 KB (141 KB gzipped,
  1 241 km), Jotunheimen 63 KB (24 KB). `index.json` lists them under `explore`. Paths in parks are not counted.
- **Speed.** A track is counted once; the result is kept as piece numbers. 2 065 tracks, 3.5 million points: 9 s the first time,
  the screen alive meanwhile, then half a second when one is added (desktop browser); how open the ground is takes 0.1 s to work out again then,
  about 0.01 s with a year of tracks. The clouds drift at 15 pictures a
  second without redrawing the map, and stand still with reduce-motion.
- **Places need tracks, and the app keeps none.** FIT, TCX and GPX import used the positions for nothing or for the distance and
  dropped them; Garmin's push is stripped of them in the Worker; following a route keeps them in memory. So with
  "My map" switched on by the person (`settings.explore`, off for everybody at first; `exploring()` in `data/map-store.js`) an imported file leaves a thinned track (S332) in IndexedDB, about 60 bytes a kilometre.
  Not in the state, so no sync, export, friends or AI. Goes with the workout deleted or the import undone, with "Delete the
  tracks" on the screen, and with "Clear everything". Files imported before have to be picked again.
- **Whose the tracks are.** Never another person's, so narrower than `syncOwner`, which puts what was made without an account into
  the first account signed into. An account's tracks lie under its id and show only while it is signed in; deleting the account
  deletes them. Tracks kept without an account join an account only while the phone has known no other: the first one, or the
  same one again. Any other account finds none, and they are deleted at that sign-in. An account deleted from another phone
  leaves its tracks here, unseen, until "Clear everything". Checked with real accounts in `test/explored-ui.test.js`.
- **Before it is switched on:** Ivan's yes and the privacy text, because the policy promises "never a history of places".

## 12. Specified, not built

- **Weather.** MET Norway Locationforecast 2.0 (CC BY 4.0; api.met.no was closed to this machine, so its terms are to be
  opened first). Through our Worker only: `GET /api/map-weather?lat=&lon=` of the route's start rounded to 2 decimals, never
  the person's place; our own User-Agent as MET asks; answers kept for everyone until their `Expires`. On the route's page:
  today and the next day in one line, wind and rain first for a mountain. No answer, no block.
- **Reviews and other people's photos.** Tables `route_reviews(id, route, user_id, stars, text, at, state)` and
  `route_photos(id, route, user_id, key, at, state)`; written only after a consent of its own, with place data stripped from
  the picture, checked by `worker/moderation.js` before anybody sees it, reported and blocked through `worker/safety.js`,
  deleted with the account. Nothing is shown until real people have written: no stars at zero.
- **Inviting friends inside the app.** Today "Share" sends the text and the GPX through the phone. Later a planned hike in the
  friends' plan (`compete`, consent `plan`): route id, name and day, never a start time next to a home.
- **A route of a chosen length from home.** Needs a routing server (section 2, Valhalla). `routeCan('length')` is its switch.
- **What a plan may hold back**: `routeCan('offline' | 'guide' | 'length')`, all open now. Everything else is free. It is asked
  when something starts; a saved map and a route already being followed are never cut off.

## 13. Postponed, 24 Dec 2026

Ivan: «Поки без карт». Maps, routes and following by GPS wait, without a date; nothing is deleted. The branch is
`pr/explored-map-1223`, not in main. `ROUTES_ON` and `EXPLORED_ON` are false: nobody sees any of it.

**Done.** Ivan's 13 corrections of 23 Dec; tunnels, loops, ferries and shares in the route data; one source of positions
(`data/place-source.js`); the safety text before the first "Start"; GPS from "Start" to "Finish" only, wiped at the end;
the routes beside the chosen one much paler; "Near me" by the town of the profile, without the phone's position.

**Not done.**
- The privacy text does not speak of following a route yet; it needs Ivan's yes.
- Nothing says on the screen that a route has a ferry. No filters by surface, no `.FIT`, no routes of a chosen length.
- The store app has no source of positions that works with the screen off.
- "Near me" may read the position once on a tap only if Ivan allows it; the commit "Near me looks round the town of the
  profile" stands alone, so that it can be taken back.

**Tests.** None is known to be red. Green on the last code: trails, trails-ui, trails-move, location, explored, routes, map-file,
docs-match-code, globals, strings, gender, cyrillic-literals, sw, owners, ia-map, no-popup-input, no-static-wait. Not run on it,
because the work was stopped: explored-ui, one-info, block-moved, reads-dont-write, nav-back, boot-every-tab, sync,
state-persists (it has a new row), ui-inventory, a11y-lint, layout-lint, layout-lint-sheets, preflight and the whole suite.

**Map files are not uploaded**, and there is no bucket. They were built on a working machine that does not last: build them
again with `scripts/maps`. Before an upload look at the `explore` list in `index.json`: building the routes anew has dropped
it once, and without it My map is empty.

**To go on**: merge main into the branch, run the tests named above as not run, build the files, take new pictures of both themes.

**Conditions for coming back**: the safety screen (built, section 10), a legal check, the form of the business, and only easy
routes at first.
