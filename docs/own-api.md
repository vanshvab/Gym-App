# My API (worker/own-api.js)

A person's own key to their own OVERHUMAN records: their spreadsheet, script or program reads them. Read only. An item of Pro (`api` in `PRO_ITEMS`); while the limits are not in force everybody has it. Exporting data from the app stays free.

## For the person

More → Import and export → My API → Create a key. The key is shown once; three keys at most. Deleting one stops it at once.

## For the program

```
curl -H "Authorization: Bearer ohk_…" https://overhuman.app/api/v1/workouts?from=2026-12-01
```

| Address | What it gives |
|---|---|
| `/api/v1/me` | units, the key's name, each list with its count, first and last day |
| `/api/v1/workouts` | strength sessions: `id`, `date`, `name`, `duration_min`, exercises with sets (`kg`, `reps`, `rir`, `warmup`, `seconds`, `km`) |
| `/api/v1/activities` | runs, rides, walks and the rest: `type`, `name`, `time`, `duration_min`, `distance_km`, `kcal`; `avg_hr` with a health key |
| `/api/v1/weight` | `date`, `kg` |
| `/api/v1/measurements` | `date`, `what` (neck, waist, bicepL …), `value`, `unit` |
| `/api/v1/meals` | a row a day: totals and each food |
| `/api/v1/daily` | only with "Sleep and heart rate too": `sleep_min`, `resting_hr`, `hrv_ms`, `steps`, `active_kcal` |

`from` and `to` are dates (`2026-12-01`), both optional and inclusive. `limit` is 1–200 (50 when not said), `offset` starts at 0; `next_offset` is `null` on the last page. Newest first. Numbers are in kilograms, kilometres, minutes and centimetres, whatever the app shows.

| Answer | Meaning |
|---|---|
| 401 `api.key` | no key, a wrong one or a deleted one |
| 403 `api.pro` | the account has no Pro now; the key works again when it is back |
| 403 `api.sync`, `api.health`, `api.age` | no copy in the account; the key was made without sleep and heart rate; the account's age |
| 400 `api.date`, `api.page` | the dates or the page |
| 429 `api.limit` | more than 120 requests an hour for a key or 240 for the account; `Retry-After` says how many seconds to wait |

The records are the ones the app has synced to the account, so a change on the phone is here after its next sync.

## Not given

Anything that came through a connected service (Garmin, the owner's own Garmin key included, Wahoo, Polar, Hammerhead, and any added later): their terms. A file the person exported from a service and imported here is their own and is given. Friends, photos, messages, the cycle, wellbeing, injuries, supplements and medicines, body fat, routes, notes, AI texts, name, e-mail and age are not given either.

## The table

`api_keys`: `id`, `user_id`, `name`, `hash` (SHA-256 of the key, unique), `health`, `created_at`, `used_day`; index `idx_api_keys_user`. Requests are counted in `rate_hits` under a hash. Erased with the account.
