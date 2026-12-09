# Garmin Connect — setup notes

Code: `worker/garmin.js` (server), `public/js/ui/screen-garmin.js` (screen and sync),
`schema.sql` (tables `garmin_*`). Tests: `test/worker-garmin.test.js`, `test/garmin-screen.test.js`.

## Two modes, kept apart

| | Starter Access (everyone) | Personal API (owner only) |
|---|---|---|
| Who | any signed-in account | `GARMIN_OWNER_EMAIL` (default `vanshvab@gmail.com`); every other account gets **403** on the server |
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
| `GARMIN_OWNER_EMAIL` | `vanshvab@gmail.com` |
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

## Disconnect and deletion

Disconnect / account deletion: `DELETE /user/registration` at Garmin (required by Garmin when consent is withdrawn in our app), tokens nulled, the person's `garmin_starter` records and events deleted, the slot freed. Account deletion then erases every `garmin_*` row (`worker/account.js ERASE`). Data already delivered stays on the phone.

## Not verified against Garmin yet — check when access is granted

- **Personal API**: Garmin's public pages describe it (key → 24-hour token, 28 read endpoints, ranges of 28–31 days, one year for daily summaries) and Garmin's own client (github.com/garmin/connect-personal-api-python) gives the rest: the token is `POST …/personal-api-key/token` with `Authorization: ApiKey <key>`, answered with the bare JWT as text; the read paths are the defaults in `PERSONAL_PATHS`. Their replies are Garmin Connect's format (`fromConnect()` maps it); the field names were taken from Connect's known format, not from a recorded reply — replace the test's replies with a recorded, de-identified one at the first real pull. Garmin's terms for it: own use only, not for a commercial service to other users — which is why it is owner-only and never mixed with Starter.
- **Push payload field names** follow the Health API (`summaryId`, `activityType`, `startTimeInSeconds`, `calendarDate`, `lastNightAvg`, `bodyBatteryValuesTimeOffsetMap`…). `garminNormalize()` is the one place to adjust.
- Starter apps show as "unverified" on Garmin's consent page until Enterprise onboarding (reported by developers).
