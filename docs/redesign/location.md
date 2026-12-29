# Location — "who is from where" (spec, 14 Dec 2026)

Status: **BUILT** (Ivan answered the eight questions on 14 Dec; section 8 keeps them verbatim). The admin panel that
reads it is a separate task with its own spec; coach accounts read one field of it later
(`docs/team/specs/coach-accounts.md`).

Ivan, 14 Dec, verbatim: «Ще має бути локація. Щоб розуміти хто звідки. Береться раз. Не постійно трекати.
Перевіряти раз на місяць чи кілька.» — *There must also be a location, to understand who is from where. It is taken
once, not tracked continuously; checked once a month or every few months.* Then the purpose: «Локація для профілю. Щоб
давати якісні поради навколо щодо турів чи якісь локальні знижки.» — *Location for the profile, to give good advice
nearby about tours or some local discounts.* He pointed at Settings › Profile (avatar, name, email, then My day) as
the place.

Pictures Ivan saw (mock): `/tmp/claude-0/s/464797175958/scratchpad/location/` `1-profile-row-*`, `2-location-screen-*`,
`3-still-prompt-*`. The built screens: `built-*` in the same folder.

---

## 1. Purpose and the minimum data

"Who is from where" and "what is near you" are answered by a **country** and at most a **city**. Nothing finer is
kept: **no coordinates are ever stored or sent**, no history of places, no IP address.

Everything lives in the synced state (`ST.profile`), so it is exported, imported and synced like the rest (rule E):

| record | shape | kind (`test/sync-picks.test.js`) |
|---|---|---|
| `ST.profile.loc` | `{country, city, cityUk, cityId, source, confirmed, at, checkedAt}` | a decision taken whole, in `SYNC_DECISIONS` |
| `ST.profile.locShare` | `{on, at}` — visible to friends, **off** until turned on | decision, `SYNC_DECISIONS` |
| `ST.profile.locOffers` | `{on, at}` — show local offers, **on** until turned off | decision, `SYNC_DECISIONS` |
| `ST.profile.locCoach` | `{on, at}` — a coach may see it; asked when a coach is linked, absent until then | decision, `SYNC_DECISIONS` |

- `country`: ISO 3166-1 alpha-2. `city`: the English (GeoNames) name or what the person typed; `cityUk`: the
  Ukrainian name where the list has one; `cityId`: the GeoNames id, `0` when typed.
- `source`: `net` (guessed from the connection), `gps`, `list`, `typed`, or `none` — **removed is a value**, never a
  missing field, so it travels between devices and is never guessed over.
- The app's own guess is not a decision: it is stored with `at:0`, so anything the person decides on any device wins.
- `checkedAt` moves with the monthly check; it never moves `at`.
- The switches sit directly on the profile, each its own decision: under one parent object an old backup without that
  parent would bring back none of them, and `syncKeepDecisions` guards a decision only where its parent exists.
- A read never writes: the readers (`locPlace`, `locPref`, `localOffersOn`, `locShared`, `locCoachAnswer`,
  `locSummary`) return defaults; only the writers (`locSetPlace`, `locClear`, `locGuess`, `locChecked`, `locPrefSet`)
  create records, through `save()` (`public/js/domain/geo.js`).

### How it is found

1. **The country, once, by itself** (Ivan Q1: «Так»). After sign-in, on app open, the phone asks
   `GET /api/location/guess`, which answers only `request.cf.country` (`''` for none, `XX`, `T1`/Tor) and stores
   nothing. The phone compares it with the country of its own time zone (IANA `zone.tab`, public domain). Both agree →
   `{country, source:'net', confirmed:0, at:0}`. They disagree (VPN, Private Relay abroad, clock set by hand) →
   nothing; tried again a day later. The time zone is never sent. A city is never guessed.
2. **The city from the person**: the Location screen, with the shared full-screen search over the vendored city list
   (country first, then city; a city not on the list is kept "as typed").
3. **"Use my location"** (Ivan Q2: «Так», now, on tap only): one `getCurrentPosition` with
   `{enableHighAccuracy:false, maximumAge:600000, timeout:10000}`. The coordinates go into the on-phone nearest-city
   lookup (haversine over the list, no further than `LOC_NEAR_KM` = 300 km) and are dropped in the same function; the
   city name, GeoNames id and country are stored. Nothing of the profile watches the position. The one
   `watchPosition` of the app is in `data/place-source.js`, for following a route (Ivan, 24 Dec 2026: GPS only from Start to
   Finish, the place stays on the phone; `docs/team/specs/run-hike-routes.md`, section 10). Denied or unavailable: a toast
   says so and the person picks the city.
4. **No account, no location** (Ivan Q6: «Так»): the row in Settings is drawn only when signed in, and the check on
   open runs only when signed in.

### The city list

GeoNames `cities1000` (every place with ≥ 1 000 people, 172 415 rows; until 15 Dec `cities15000`, 34 006 rows, where
Ivan could not find Voss, 6 000 people), **CC BY 4.0**, from GeoNames' own dump (`download.geonames.org/export/dump`).
Built by `docs/redesign/location-data.py` into `public/data/cities.json`: grouped by country, each row
`[idStep, name, lat100, lon100, uk, popK]` (the id as the step from the one before, coordinates in whole hundredths of
a degree); `locRows()` in `domain/geo.js` turns it back into `[id, name, lat, lon, cc, uk, popK]`, biggest first.
5.8 MB, 2.1 MB gzipped, one file, loaded only when the search or "Use my location" opens, then cached by the service
worker. Its attribution is in `public/data/cities.LICENSE.txt` and on the privacy page. Time zone → country: `zone.tab`
plus the `tzdata.zi` links (public domain) → `public/js/data/tz-country.js`.

Ukrainian city names: Ukrainian cities by matching the KMU-2010 transliteration back to their English name (3 593
names in all); forty foreign capitals and large cities written by hand; every other city is shown in English.
GeoNames' own "uk" alternate names were not used: many are Russian or historical forms.

No reverse-geocoding service is used: every one we could use sends the coordinates off the phone.

## 2. The check every 30 days

- **When:** on app open (1.5 s after boot, and when the app comes back from the background), signed in, at most once
  per `LOC_RECHECK_MS` = 30 days since `checkedAt` (Ivan Q5: «Так»). Never a timer of its own, a push, a background
  task or the Geolocation API.
- **How** (`locVerdict` in `domain/geo.js`, `locOnOpen` in `ui/screen-location.js`):
  - the network country or the time-zone country equals the stored country → `checkedAt` moves, nothing on screen;
  - the two signals disagree with each other (VPN) → nothing, tried again after `LOC_RETRY_MS` = 1 day;
  - **both** agree on another country → the sheet, once: "Still in Oslo? Your phone's time zone now says Sweden.
    Nothing changes unless you say so." [Update…] [Yes, still here]. "Yes" and pulling the sheet down both move
    `checkedAt`. "Update…" opens the Location screen with Sweden proposed: "Set Sweden as my country", or pick a city.
    Nothing is written until the person picks.
- Never updated silently, a guess included. The sheet never opens over another sheet, a live workout, its finish or onboarding; it waits for the next open.
- Ukrainian declines city names, so the question reads «Досі тут: Осло?» and the body «…показує країну Швеція»
  (the name stays in the nominative; a sentence is never glued around a declined form).

## 3. Who sees it

| who | what | default |
|---|---|---|
| the person | Settings › Profile › Location row ("Oslo, Norway") and its screen | always |
| friends | what the person set — city and country (Ivan Q3: «Так») — while "Visible to friends" is on: `locShared()` | **off** |
| local offers | the city and country choose relevant tours and discounts **in the app only** (no push, no email), while "Show local offers" is on: `localOffersOn()` | **on** (Ivan Q8) |
| the owner | the separate admin panel (Ivan Q4: «Мені як всім. Але мені в профілі треба окрема адмін панель де я бачу все та всіх.»); it reads `locSummary()` — one plain object per account, nothing in it the person does not see on their own screen | its own spec |
| a coach | asked once, when the coach is linked (Ivan Q7: «Ні. Це буде плутати. Треба про це одразу питати.»): the answer is `ST.profile.locCoach` `{on, at}`, read by `locCoachAnswer()` (`null` = not asked yet). The question itself belongs to coach accounts | not asked yet |

Not built here, each its own ticket: the friend card line (it reads `locShared()` from the friend's state on the
server — that server read is the crew owner's), the offers themselves (they read `localOffersOn()` and
`locPlace()`), the admin panel, and the coach question.

## 4. GDPR and the app-store frame

The controller is one private person in Norway; GDPR applies through the EEA Agreement; the supervisory authority is
Datatilsynet; nothing on the privacy page has been checked by a lawyer yet (`docs/legal-questions.md`). City and
country are ordinary personal data, not Art. 9, but they sit beside health data and are protected the same way.

- **The country guess:** legitimate interest, Art. 6(1)(f): country only, from a signal the server already receives,
  shown on the person's own Profile with its source, one tap to correct or remove ("Remove location" writes
  `source:'none'`, and a `none` is never guessed over).
- **City, "Use my location", visible to friends:** the person's own act on a screen that says what is kept.
- **Local offers** (Ivan Q8: «Ні. Це як реклама за безкоштовний доступ. Просто що доцільна.»): no separate opt-in;
  the privacy page says city and country choose relevant local offers in the app, under legitimate interest; the right
  to object to direct marketing (Art. 21(2)) is the "Show local offers" switch, on by default, stored as a value with
  `at`, never deleted.
- **Privacy page** (`public/privacy.html`, English and Ukrainian): the "In short" line now reads "No trackers, no
  analytics, no ads from other companies, nothing sold. Local offers in the app use only your city and country, and
  one switch turns them off."; a Location paragraph, the legitimate-interest line with Art. 21(2), how long (as long
  as the account, only the current place), and the GeoNames attribution.
- **Retention, erasure, export:** one record, overwritten, no history; it is part of the state, so deleting the
  account deletes it, and the backup file exports and imports it like the rest.
- **The iOS prompt** cannot be worded by a PWA; it is shown only after the person tapped "Use my location", under our
  line "Once. Only the city leaves the phone."
- **Security headers:** `Permissions-Policy` was `geolocation=()`, which blocks the API; it is now `geolocation=(self)`
  in `public/_headers` and `worker/headers.js`, explained in `SECURITY.md` (Ivan Q2).
- **App Store, if ever wrapped natively:** `NSLocationWhenInUseUsageDescription` with the same sentence; App Privacy
  "Coarse Location — linked to the user — App Functionality". Google Play: "Approximate location".

### For the lawyer (in `docs/legal-questions.md`, section 10)

- **L1** Is legitimate interest a sound basis for the guessed country and for choosing local offers by city, with a
  switch to object, or is consent needed?
- **L3** ePrivacy (ekomloven § 3-15; EDPB Guidelines 2/2023 on Art. 5(3)): is comparing the device's time zone with
  the network country on the phone, sending nothing, "access to information in terminal equipment"?
- **L4** Is "no ads from other companies" accurate once local offers from partners are shown?

## 5. Code

| piece | file |
|---|---|
| model, readers, writers, the 30-day verdict, nearest city, search folding | `public/js/domain/geo.js` |
| time zone → country | `public/js/data/tz-country.js` (built) |
| strings `location.*`, English first | `public/js/data/strings/location.js` |
| Profile row (signed in), the Location screen (`go('loc', {cc})`), its two searches (`locCity`, `locCountry`), "Use my location", the check on open and its sheet | `public/js/ui/screen-location.js`, `ui/screen-profile.js`, `app.js` |
| `GET location/guess` | `worker/index.js` |
| `SYNC_DECISIONS` rows | `public/js/data/sync.js` |
| icons `pin`, `locate` (Lucide) | `public/js/ui/icons.js` |
| constants `LOC_RECHECK_MS`, `LOC_RETRY_MS`, `LOC_NEAR_KM`, `LOC_EARTH_KM` | row S25 in `docs/science/sources.md` |

## 6. Tests

- `test/location.test.js` — zone → country on the real `zone.tab`; nearest city on the real list with haversine
  distances worked by hand; the verdict table (29 / 31 days, VPN, both agree); the writers store no coordinates; one
  `getCurrentPosition`; one `watchPosition`, started from "Start" on a route only, cleared at "Finish" and on leaving, never
  saved or sent; the headers allow `geolocation=(self)`.
- `test/location-sync.test.js` — two devices through the real worker: a city set on one is on the other; "Show local
  offers" off survives the other device pushing; removal travels; the guess never beats a decision; an older backup
  never brings back an older place or switch.
- `test/location-e2e.test.js` — through the running app with a real reload: a picked city survives a reload; "Show
  local offers" off is stored at the tap and survives a reload; 29 days asks nothing; a VPN asks nothing; both
  signals elsewhere ask once; the question never opens over a sheet; "Update…" writes nothing until a pick; the guess;
  signed out, no row; "Use my location" keeps no coordinates; the backup file carries it.
- `test/state-persists.test.js` rows for the place and both switches; `test/reads-dont-write.test.js` draws the
  screen, the proposal and both searches; the screens and sheets are in `test/sweep.js` and `test/layout-lint.test.js`
  (so in layout-lint, a11y-lint, ui-inventory, ui-en, ui-uk); `test/nav-back.test.js` opens Location from Settings and
  comes back to the sheet at its scroll.

## 8. Ivan's answers, 14 Dec (verbatim)

| # | question | answer |
|---|---|---|
| Q1 | Take the country automatically, city only by the person? | «Так» |
| Q2 | Build "Use my location"? | «Так» — now, on a tap only |
| Q3 | Friends see what the person set, if turned on? | «Так» |
| Q4 | Owner view with counts? | «Мені як всім. Але мені в профілі треба окрема адмін панель де я бачу все та всіх.» — a separate admin panel, its own spec; no counts view here |
| Q5 | Every 30 days, asking only when both signals differ? | «Так» |
| Q6 | No location row without an account? | «Так» |
| Q7 | A hidden coach permission, off by default? | «Ні. Це буде плутати. Треба про це одразу питати.» — asked when the coach is linked |
| Q8 | A separate opt-in for local offers? | «Ні. Це як реклама за безкоштовний доступ. Просто що доцільна.» — no opt-in; a switch to object, on by default |
