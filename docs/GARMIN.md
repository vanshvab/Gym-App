# Garmin Connect — setup notes

Code: `worker/garmin.js` (server), `public/js/ui/screen-garmin.js` (screen and sync),
`schema.sql` (tables `garmin_*`). Tests: `test/worker-garmin.test.js`, `test/worker-garmin-consent.test.js`, `test/garmin-screen.test.js`, `test/worker-mcp.test.js` (Starter data kept out).

## Two modes, kept apart

| | Starter Access (everyone) | Personal API (listed accounts only) |
|---|---|---|
| Who | any signed-in account | the accounts on `GARMIN_PERSONAL_EMAILS` (comma-separated; `GARMIN_OWNER_EMAIL` is the fallback; default `hello@overhuman.app`; set as a Worker secret), each with its own key, token and records; every other account gets **403** on the server |
| Auth | OAuth2 + PKCE (S256), state, one-time | a personal key made on Garmin Connect Web → 24-hour access token (no refresh token: a new token is asked for with the key) |
| Data | **push**: Garmin POSTs summaries to our webhooks as the watch syncs; no history, no pull | **pull**: on request (Owner panel) and once a day by the cron |
| Records | `source_type = 'garmin_starter'` | `source_type = 'garmin_personal'` |
| Capacity | `GARMIN_STARTER_MAX_ACTIVE_USERS` (default 900, never above 990) | — |

## Environment

Secrets (`npx wrangler secret put NAME`, in both accounts/environments):

| Name | What |
|---|---|
| `GARMIN_CLIENT_ID` | Starter app client id (Garmin Developer Portal) |
| `GARMIN_CLIENT_SECRET` | Starter app client secret |
| `GARMIN_TOKEN_KEY` | 32 random bytes, base64 — AES-GCM key for tokens and the personal key: `openssl rand -base64 32`. Changing it makes stored tokens unreadable (people reconnect). |
| `GARMIN_WEBHOOK_SECRET` | 16–128 chars of `[A-Za-z0-9_-]`, part of every webhook URL: `openssl rand -hex 24` |

Vars (`wrangler.toml`, both `[vars]` and `[env.legacy.vars]`):

| Name | Default |
|---|---|
| `GARMIN_STARTER_MAX_ACTIVE_USERS` | `900` |
| `GARMIN_PERSONAL_EMAILS` | a Worker secret (`npx wrangler secret put GARMIN_PERSONAL_EMAILS`, both deploys) — comma-separated; the first sees the Starter capacity |
| `GARMIN_PERSONAL_TOKEN_URL` | optional — default Garmin's documented token endpoint |
| `GARMIN_PERSONAL_API_BASE` | optional — default `https://personal.connectapi.garmin.com` |
| `GARMIN_PERSONAL_PATHS` | optional, replaces the defaults (`PERSONAL_PATHS` in worker/garmin.js) — JSON, e.g. `{"activities":"/…?start={from}&end={to}","sleep":"/…?startDate={fromDate}&endDate={toDate}","hrv":"…","dailies":"…","stress":"…"}`; `{from}`/`{to}` are epoch seconds, `{fromDate}`/`{toDate}` are YYYY-MM-DD |

Optional overrides: `GARMIN_AUTH_URL` (default `https://connect.garmin.com/oauth2Confirm`),
`GARMIN_TOKEN_URL` (default `https://diauth.garmin.com/di-oauth2-service/oauth/token`),
`GARMIN_API_BASE` (default `https://apis.garmin.com/wellness-api/rest`) — the values in Garmin's OAuth2 PKCE specification.

Without the four secrets the Starter side answers `503 garmin.unset` and the screen says the connection is not available; the Personal API needs only `GARMIN_TOKEN_KEY`.

## URLs to register in the Garmin Developer Portal

- **Redirect (callback):** `https://overhuman.app/api/integrations/garmin/oauth/callback`
- **Push (webhooks)**, one per summary type, `<S>` = `GARMIN_WEBHOOK_SECRET`:
  - Activities: `https://overhuman.app/api/integrations/garmin/webhooks/<S>/activities`
  - Dailies: `…/webhooks/<S>/dailies`
  - Sleeps: `…/webhooks/<S>/sleeps`
  - HRV: `…/webhooks/<S>/hrv`
  - Stress details (Body Battery): `…/webhooks/<S>/stress`
  - Deregistrations: `…/webhooks/<S>/deregistrations`
  - User permission changes: `…/webhooks/<S>/permissions`

The route reads every top-level array it knows in the body (`activities`, `dailies`, `sleeps`, `hrv`, `stressDetails`, `deregistrations`, `userPermissionsChange`), so the last path segment is only a label. Garmin does not sign pushes; the secret in the path is the check (constant-time). Pushes are answered **200 at once**; summaries are stored deduplicated (Garmin user + kind + summary id + payload hash) and turned into records after the answer and by the cron (every 15 minutes, `wrangler.toml [triggers]`). The raw payload is dropped once processed; the log goes after 7 days.

## Capacity and the waitlist

A slot is free while `active Starter connections + slots offered to the waitlist (48 h) < cap`. It is checked when Connect is pressed (409 `garmin.full` → the person is put on `garmin_waitlist`) and again inside the single SQL statement that writes the link on the callback, so two people returning at once cannot both take the last slot; the one refused is deregistered at Garmin and queued. Disconnect, Garmin's deregistration push and account deletion free the slot and offer it (push notification) to the longest-waiting person, held 48 hours.

## Seamless, and what Starter does not give

After Connect nothing is pressed: Garmin pushes as the watch syncs, the cron and each push turn them into records,
and the app fetches what is new whenever it opens or comes back to the front (`garminSync`). The Garmin screen shows
"Last sync with Garmin" (the last push, `last_push_at`). Before the first push it says the data comes by itself and
that earlier days are not included. **No backfill:** Starter is push-only with no historical data (Enterprise has
one month or more), so no `/backfill` call is made. The application pack is `docs/garmin-application.md`.

## Consent: withdrawn → removed, on the server and on every device

- A User Permissions Change push without `HEALTH_EXPORT` deletes the day, sleep, HRV and stress records, and one
  without `ACTIVITY_EXPORT` deletes the activities. A late push of a withdrawn kind is not stored.
- Disconnect, a Deregistration push and account deletion remove both kinds.
- Each removal writes its time to `garmin_purges`, and the status returns it as `purged.{activity,health}`. The
  phone (`garminPurge`) then removes what came through Starter. Activities get a tombstone (`dropRec('act')`).
  A day loses exactly the readings Garmin sent (`gk`, recorded on arrival) and is stamped with the server's time,
  so every phone writes the identical record and the merge takes it whole. Archive imports and the Personal
  API data are the person's own files and stay.

## Garmin data stays inside the app

The Developer Program Agreement forbids passing End User Data to a third party's product without written approval
(§5.2(o)), and asks for a separate AI consent before AI processing (§15.10). So Starter data (`via:'garmin_starter'`):
- never reaches the Claude connector (`worker/own-data.js`), and neither does anything pulled with a personal key (`via:'garmin_personal'`;
  Ivan, 27 Dec: «чи можна просто не давати Garmin до нього»). A file the person exported and imported is their own and is given;
- is left out of what the weekly AI is shown (`weeklyRequest`: recovery is null when the week, or the 30 days
  its usual is taken from, holds readings from Garmin's API, Starter or Personal). The rule-based summary still uses them.

Attribution follows the API Brand Guidelines: "Garmin [device model]" (`garminSrc`), at the top of the Recovery card,
in activity rows and on the Garmin screen.

## Days on snow: where the runs come from

One record for every source: `down`, `vmax`, `runs`, `rideT`, `liftT`, `prof` (`public/js/domain/snow-runs.js`). A second source of the same day fills what is missing and never makes a second record.

| Source | Fills by itself | State |
|---|---|---|
| Starter push of the activity summary | the day, its length, climb, pulse; descent and top speed only once `GARMIN_SNOW_FIELDS` names Garmin's fields | names are inside the Developer Portal and were not seen in a real push, so they are not guessed |
| Starter push of the original file | runs, lifts, line of the day | NOT built. Garmin's public page says "Activity data files in .FIT, GPX, and .TCX formats are available for complete activity details"; the shape of that push is in the portal. The reader (`fitActivity` → `snowOf`) is ready for it |
| Personal API (accounts of `GARMIN_PERSONAL_EMAILS`) | runs, lifts, line: after a sync the phone asks for the original file of four days at a time (`GET /api/integrations/garmin/personal/file/<id>` → Garmin's `download-service/files/activity/<id>`, the path of its own public client) | built, checked against a stand-in only |
| Garmin's archive ("Export your data") | the whole history in one import | built, checked on a constructed archive |
| A .FIT or .GPX of one day (Garmin, Slopes) | that day | built, checked on constructed files |

To switch on, by the holder of the Garmin developer account:
1. Copy the summary's names for total descent and maximum speed (m/s) from the portal's Activity API page (or from a recorded push, `GARMIN_CAPTURE`) into the variable `GARMIN_SNOW_FIELDS`: `{"down":"<name>","vmax":"<name>"}`. Empty = off.
2. On the portal's endpoint page, see whether the app may receive activity files or details, and send the page's description of that push: the webhook is written from it.

**Not checked on a real day on snow.** No recording under a licence that allows it here was found, so the four numbers that tell runs from lifts (S580) were tried on constructed days only. Needed: one real .FIT of a resort day ("Export Original" in Garmin Connect), the same day from Slopes, and one backcountry day.

## Recording real payloads (`GARMIN_CAPTURE`)

`GARMIN_CAPTURE = "1"` (wrangler.toml, both envs) records the own pushes of the accounts on `GARMIN_PERSONAL_EMAILS`, de-identified: the user id becomes
a marker, tokens, callbacks and coordinates are dropped, and ids are hashed. At most 60 are kept, for 14 days. Each downloads their own from the Personal API panel (`GET /api/integrations/garmin/capture`, 403 for anyone else). Steps:
`test/fixtures/garmin-push/README.md`.

## Disconnect and deletion

Disconnect / account deletion: `DELETE /user/registration` at Garmin (required by Garmin when consent is withdrawn in our app), tokens nulled, the person's `garmin_starter` records and events deleted, the slot freed. Account deletion then erases every `garmin_*` row (`worker/account.js ERASE`). The phones remove the Starter data when they next see the status (above).

## Not verified against Garmin yet — check when access is granted

- **Personal API**: Garmin's public pages describe it (key → 24-hour token, 28 read endpoints, ranges of 28–31 days, one year for daily summaries) and Garmin's own client (github.com/garmin/connect-personal-api-python) gives the rest: the token is `POST …/personal-api-key/token` with `Authorization: ApiKey <key>`, answered with the bare JWT as text; the read paths are the defaults in `PERSONAL_PATHS`. Their replies are Garmin Connect's format (`fromConnect()` maps it); the field names were taken from Connect's known format, not from a recorded reply — replace the test's replies with a recorded, de-identified one at the first real pull. Garmin's terms for it: own use only, not for a commercial service to other users — which is why it is limited to a short list of named accounts (GARMIN_PERSONAL_EMAILS), each reading only its own data with its own key, never offered to the public and never mixed with Starter.
- **Push payload field names** follow the Health API (`summaryId`, `activityType`, `startTimeInSeconds`, `calendarDate`, `lastNightAvg`, `bodyBatteryValuesTimeOffsetMap`…). `garminNormalize()` is the one place to adjust.
- Starter apps show as "unverified" on Garmin's consent page until Enterprise onboarding (reported by developers).
