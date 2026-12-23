# Wahoo, Polar and Hammerhead: the server part

`worker/links.js`, tests in `test/worker-links.test.js`. Off until the keys are set; no screen uses it yet.

## How a workout gets from a device to the app

1. The person connects and approves on the service's own page.
2. The service sends us a notice that a workout is there. We keep its id, nothing else.
3. The phone asks for waiting ids, fetches each .FIT through us, reads it with `domain/fit.js` like a file picked by
   hand, and says it has it. The file is never stored on the server.
4. At most every 6 hours the service is also asked for its latest list, so a lost notice loses no workout.

| Route (`/api/links/…`) | What |
|---|---|
| `GET status` | for each service: ready (keys set), on, lost, how many wait |
| `POST :service/connect` | the address of the approval page |
| `GET :service/callback` | the browser back from it; returns to `/?link=<service>&s=connected`, `denied`, `expired`, `taken` or `error` |
| `GET :service/waiting` | ids not taken yet |
| `GET :service/file/:id` | the .FIT, passed through |
| `POST :service/taken` | `{ids}` the phone has |
| `POST :service/disconnect` | tells the service, deletes everything here |
| `POST :service/hook` | the service's notices |

## Turning one on

Give the company these two addresses (`<service>` is `wahoo`, `polar` or `hammerhead`):

- Redirect: `https://overhuman.app/api/links/<service>/callback`
- Webhook: `https://overhuman.app/api/links/<service>/hook`

Then the owner enters the secrets, each with `npx wrangler secret put NAME`:

- `LINKS_TOKEN_KEY` once for all: `openssl rand -base64 32`. Changing it later makes everyone reconnect.
- `WAHOO_CLIENT_ID`, `WAHOO_CLIENT_SECRET`, `WAHOO_HOOK_SECRET` (Wahoo calls it the webhook token)
- `POLAR_CLIENT_ID`, `POLAR_CLIENT_SECRET`, `POLAR_HOOK_SECRET` (shown once, when the webhook is created with
  `POST /v3/webhooks`)
- `HAMMERHEAD_CLIENT_ID`, `HAMMERHEAD_CLIENT_SECRET`, `HAMMERHEAD_HOOK_SECRET`

## Where they differ (their own documentation, read 23 Dec 2026)

| | Wahoo | Polar | Hammerhead |
|---|---|---|---|
| Documentation | https://cloud-api.wahooligan.com | https://www.polar.com/accesslink-api/ | https://api.hammerhead.io/v1/docs |
| Token | 2 hours, renewed with a new pair | long, no renewal | renewed |
| Before connecting | past workouts are there | only what is synced after connecting, 30 days | past workouts are there |
| Notice is proven by | our token inside the body | HMAC-SHA256, hex | HMAC-SHA256; hex or base64 is not stated, both are read |
| A failed notice | repeated | whether it is repeated is not stated; 7 days of failures switch the webhook off, and it is then turned on by hand | not repeated, so the list matters |

## Not done yet

- The rows in the app where a person connects a service (shown to Ivan first).
- Reading the waiting files on the phone.
- Sending a planned workout to Wahoo and Hammerhead.
- A check against each real service: everything so far ran against a stand-in built from the documentation.
