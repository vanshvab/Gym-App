# Garmin push payloads — recorded, not invented

Garmin publishes the Health and Activity API summary formats (field names and
sample bodies) only inside the Garmin Developer Portal, after a program request
is approved. The public pages describe the data, not the JSON
(https://developer.garmin.com/gc-developer-program/health-api/). Copies of the
specification found on document-sharing sites are not Garmin's publication and
are not used here.

So until access is granted, the payloads in `test/worker-garmin.test.js` and
`test/worker-garmin-consent.test.js` use Garmin's documented FIELD NAMES with
figures of our own. This folder is where the real ones go.

## Recording real pushes (your own watch)

1. On both Workers set `GARMIN_CAPTURE` to `1` (a plain var, `[vars]` and
   `[env.legacy.vars]` — or the dashboard's Variables). Only the accounts on
   `GARMIN_PERSONAL_EMAILS` are recorded, each only its own; nobody else's pushes ever are.
2. Connect Garmin in the app with your listed account and let the watch sync for
   a day or two — a run, a night's sleep.
3. In the app: Garmin Connect → Personal API panel → "Download the recorded pushes".
   The server has already replaced the Garmin user id with `GARMIN_USER`,
   dropped tokens, callback URLs and coordinates, and hashed the summary and
   activity ids. Read the file once anyway before committing it.
4. Save one push per file here, named after its kind:
   `activity-run.json`, `daily.json`, `sleep.json`, `hrv.json`, `stress.json`,
   each as `{"body": <the push body>, "expect": <the record>}`, where `expect`
   is worked out BY HAND from the body (minutes = seconds ÷ 60, km = m ÷ 1000,
   local time = startTimeInSeconds + startTimeOffsetInSeconds) — never copied
   from what the code returns.
5. Add a test that sends each body to the webhook on the real Worker
   (`test/worker-harness.js`) and compares the record with `expect`; check it by
   breaking `garminNormalize()` once. Then turn `GARMIN_CAPTURE` off again: the
   server keeps at most 60 recordings for 14 days.
