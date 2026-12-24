# Wahoo, Polar, Hammerhead and Intervals.icu: the server part

`worker/links.js`, tests in `test/worker-links.test.js`. Off until the keys are set; the rows appear in Connections only for a service whose keys are set
(`public/js/data/links.js`, `public/js/ui/screen-links.js`, tests in `test/links-screen.test.js`).

## How a workout gets from a device to the app

1. The person connects and approves on the service's own page.
2. The service sends us a notice that a workout is there. We keep its id, nothing else.
3. The phone asks for waiting ids, fetches each .FIT through us, reads it with `domain/fit.js` like a file picked by
   hand, and says it has it. The file is never stored on the server.
4. A workout that might be a double of one already there is not added: the service's screen asks, through the
   importer's own preview.
5. At most every 6 hours the service is also asked for its latest list, so a lost notice loses no workout.

| Route (`/api/links/…`) | What |
|---|---|
| `GET status` | for each service: ready (keys set), on, lost, how many wait |
| `POST :service/connect` | the address of the approval page |
| `GET :service/callback` | the browser back from it; returns to `/?link=<service>&s=connected`, `denied`, `expired`, `taken` or `error` |
| `GET :service/waiting` | ids not taken yet |
| `GET :service/file/:id` | the .FIT, passed through |
| `POST :service/taken` | `{ids}` the phone has |
| `POST :service/disconnect` | tells the service, deletes everything here; for Wahoo also its workouts in the account's copy |
| `POST :service/hook` | the service's notices |
| `POST intervals/plan` | planned workouts into the calendar at Intervals.icu, or out of it: `{put, del}` |

## Turning one on

Give the company these two addresses (`<service>` is `wahoo`, `polar` or `hammerhead`):

- Redirect: `https://overhuman.app/api/links/<service>/callback`
- Webhook: `https://overhuman.app/api/links/<service>/hook`

Then the owner enters the secrets, each with `npx wrangler secret put NAME`:

- `LINKS_TOKEN_KEY` once for all: `openssl rand -base64 32`. Changing it later makes everyone reconnect.
- `WAHOO_CLIENT_ID`, `WAHOO_CLIENT_SECRET`, `WAHOO_HOOK_SECRET` (Wahoo calls it the webhook token)
- `POLAR_CLIENT_ID`, `POLAR_CLIENT_SECRET`, then `POLAR_HOOK_SECRET`. Polar makes the webhook only when our address answers
  its ping, and shows the signing key once, in the answer. So: set the first two and `LINKS_TOKEN_KEY`, run the command below
  on your own computer (it asks for the client secret), and put `signature_secret_key` from the answer into
  `POLAR_HOOK_SECRET`. Until that key is set only a ping is answered.
  `curl -u <client id> -H 'content-type: application/json' -d '{"events":["EXERCISE"],"url":"https://overhuman.app/api/links/polar/hook"}' https://www.polaraccesslink.com/v3/webhooks`
- `HAMMERHEAD_CLIENT_ID`, `HAMMERHEAD_CLIENT_SECRET`, `HAMMERHEAD_HOOK_SECRET`

### Intervals.icu

We only write planned workouts into the person's calendar there. The rules were read on 24 Dec 2026:
[sign-in](https://forum.intervals.icu/t/intervals-icu-oauth-support/2759), [calendar upload](https://forum.intervals.icu/t/uploading-planned-workouts-to-intervals-icu/63624),
[limits](https://forum.intervals.icu/t/api-access-to-intervals-icu/609) (5000 requests a day at least, 100 a person up to 500 people).

1. On Intervals.icu, Settings › Apps › Manage App: the redirect is `https://overhuman.app/api/links/intervals/callback`. No webhook is needed.
2. In Cloudflare the owner enters `INTERVALS_CLIENT_ID` and `INTERVALS_CLIENT_SECRET`, and `LINKS_TOKEN_KEY` if it is not there yet (`openssl rand -base64 32`; one key for all services).
3. The row appears in Connections. Try it first with one account: connect, plan a ride, Send to… › Intervals.icu, look at the calendar there, move the ride here, reopen the app, look again, take it off, disconnect.
4. To hide it again, delete `INTERVALS_CLIENT_SECRET`.

The day a workout is changed here it is sent again: when the app is opened, or left. A version decided earlier never replaces a later one.
Changing the threshold alone does not resend a workout that went as a .FIT.

## Where they differ (their own documentation, read 23 Dec 2026)

| | Wahoo | Polar | Hammerhead |
|---|---|---|---|
| Documentation | https://cloud-api.wahooligan.com | https://www.polar.com/accesslink-api/ | https://api.hammerhead.io/v1/docs |
| Token | 2 hours, renewed with a new pair | long, no renewal | renewed |
| Before connecting | past workouts are there | only what is synced after connecting, 30 days | past workouts are there |
| Notice is proven by | our token inside the body | HMAC-SHA256, hex | HMAC-SHA256; hex or base64 is not stated, both are read |
| A failed notice | repeated | whether it is repeated is not stated; 7 days of failures switch the webhook off, and it is then turned on by hand | not repeated, so the list matters |

Polar and Hammerhead count in the free plan's limit of connected services (`worker/billing.js`, integrations); Wahoo and Garmin do not.

What each agreement asks, and what must be done before each is switched on: `docs/legal/connection-terms.md`.

## Not done yet

- Sending a planned workout to Wahoo and Hammerhead. Routes are postponed (Ivan, 24 Dec).
- A check against each real service: everything so far ran against a stand-in built from the documentation.
