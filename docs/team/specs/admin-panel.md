# Admin panel — specification (Ivan, 14 Dec)

Status: **SPEC, waiting for Ivan's yes. Nothing is coded before it.** Written 14 Dec 2026 by 🛡 Tech Lead.
Ivan's words: «мені в профілі треба окрема адмін панель де я бачу все та всіх».

## Коротко українською (для Івана)

Окремий екран «Адмін» у Профілі, який бачиш лише ти. Сервер сам знає, що це ти: твій ідентифікатор акаунта
лежить у секреті Cloudflare, не в коді, не у файлі й не в телефоні. Будь-хто інший на кожен адмінський запит
отримує «404 — такого немає», так само, як на адресу, якої не існує.

Що там буде: люди (скільки, реєстрації по тижнях, хто активний, країни й міста), картка кожної людини на дотик,
здоров'я синхронізації, витрати й ліміти ШІ, підключення Garmin, сповіщення, скарги. Відгуків і звітів про збої в
застосунку зараз немає зовсім — їх треба буде побудувати окремо, якщо захочеш.

Спочатку лише перегляд. Будь-яка дія над людиною (скинути, видалити, заблокувати) — окремий пізніший крок,
з підтвердженням і записом у журнал. Кожне відкриття чиїхось даних пишеться в журнал: хто, що, коли.

Вісім рішень для тебе — у розділі 8 (A1–A8), до кожного є рекомендація. Головні: рядок у політиці
приватності; дані про здоров'я конкретної людини відкриваються лише окремим дотиком із причиною; фото й чати
в панелі не показуються взагалі.

---

## 0. The design in ten lines

1. One person has the role **owner**: Ivan. The server decides it from a Cloudflare secret holding his account id.
   Nothing on the phone, in a file or in a setting can make anyone else the owner.
2. Every admin route lives under `/api/admin/` and is checked on the server, on every request. Anyone who is not the
   owner — signed out included — gets a **404 that is byte-identical to a path that does not exist**.
3. The panel is **read-only**. Actions on a person are a later, separate step (section 5).
4. Lists show **aggregates**. A person's record opens on a tap; their **health data** opens only on a second,
   deliberate tap with a reason, and that is logged (Art. 9).
5. **Photos and chats are never shown** in the panel. The one existing exception stays: a reported message or comment,
   which the owner already reads in the reports queue to act on it.
6. Every read of a person's data writes a row to `admin_access` **before** the data is returned. No log row, no data.
7. Nothing from the panel is ever sent to an AI provider, as text or otherwise.
8. Small groups are hidden: a city (or any slice the panel counts) with fewer than **N = 5** people shows as "Other".
9. It lives at the top of **More**, one row and only there (Ivan, 22 Dec), drawn only when `/api/me` says `owner:true`. Phone first; a wide desktop layout later.
10. Built in small PRs, the gate and the log first, each with tests that a non-owner sees nothing.

---

## 1. Who: the owner role, and how the server knows

### 1.1 Today

- `isOwner(env, me)` in `worker/safety.js` compares `me.email` with `OWNER_EMAIL`. `OWNER_EMAIL` is a plain **var in
  `wrangler.toml`** (both deploys), i.e. in a file in the repository. It gates `GET /api/reports` and
  `POST /api/reports/resolve` (answers **403** `report.owner`) and adds the open-reports count to the friends list.
- `worker/garmin.js` has its own `isGarminAdmin` (first address of `GARMIN_PERSONAL_EMAILS`, also a var), which shows
  the Starter capacity.
- There is no admin route, no stats route, no role column, no KV namespace. `docs/redesign/location.md` (not yet
  merged) proposes `GET admin/locations`, 403 for a non-owner; this spec replaces that route and its 403 (section 2.1).

### 1.2 The rule

- **Secret `OWNER_USER_ID`** = Ivan's `users.id`, set with `npx wrangler secret put OWNER_USER_ID` in **both** deploys
  (default and `legacy`). An id, not an email: it does not change when the email does, it is not guessable from the
  public repository, and it cannot be claimed by signing up with an address. Never a var, never in `wrangler.toml`,
  never in a test fixture other than a made-up id. Several accounts (Ivan, 21 Dec: his main and a backup) go in the
  same secret separated by commas, `id1,id2`; blanks around each are ignored (`ownerIds` in `worker/admin.js`).
- **One function**, `roleOf(env, me)` in a new `worker/admin.js`: `'owner'` when `me` exists and
  `me.id` equals, whole and exactly, one of the ids in `env.OWNER_USER_ID` (split on commas, each trimmed, empty
  items dropped), otherwise `'user'`. **Fails closed**: secret unset, empty or only commas → nobody is the owner,
  every admin route answers 404. A prefix or a part of an id never matches.
- `isOwner` in `safety.js` is rewritten to call `roleOf` (body zone's file, one line, their ticket or agreed), and
  `OWNER_EMAIL` leaves `wrangler.toml`; `isGarminAdmin` follows later in ⌚'s ticket. Until then the email check keeps
  working for the reports queue only — it never opens an admin route.
- **Consistent with coach accounts** (`docs/redesign/coach.md` §1.2): roles are *athlete* (everyone), *coach* (a mode
  an ordinary account switches on, stored in `coach_*` tables) and *owner* (this secret). Owner is not a superuser:
  the panel never calls `/api/coach/*`, `coachGate` never accepts the owner, and coach data reaches the panel only as
  counts with opaque ids, exactly as coach.md says ("no admin bypass").
- `/api/me` adds `owner: true` **only** for the owner; for everyone else the field is absent (not `false`), so the
  answer of an ordinary account does not change shape. The flag only decides whether the Profile row is drawn; the
  server checks again on every admin request.

### 1.3 The gate in the router

`worker/router.js` gets a fourth `auth` level, `'owner'`, applied **right after the path matches and before the method
check**:

- no session, a session that is not the owner, or the owner secret unset → `refuse('not_found')`, the same response as
  an unknown path — same status, body and headers. A wrong method on an admin path is also that 404, not a 405 with
  `Allow` (a 405 would confirm the path exists);
- no `rate` bucket answers 429 before the gate (it would confirm the path); the owner's own requests are limited after
  the gate (`admin`, 120 a minute — far past a person tapping, short of a loop on a stolen session);
- every admin response carries `cache-control: no-store`. `public/sw.js` already never touches `/api/`.

`test/worker-routes-table.test.js` gets the rule: every path starting `admin/` declares `auth:'owner'`, and no other
path does.

### 1.4 Optional extra (A8)

A stolen, signed-in phone would open everyone's data. Option: an admin route also needs a session **created within the
last 12 hours** (`sessions.created_at`); an older one gets the same 404 and the panel asks Ivan to sign in again with
the emailed code. Reason for 12 h: one working day; long enough not to ask twice a day, short enough that a phone left
signed in for a week is not a key to everyone.

---

## 2. What the owner sees, section by section

Costs are given in **D1 rows read**, which is what D1 bills (the paid Workers plan includes 25 billion rows read a
month, the free one 5 million a day — check the pricing page when building). No KV namespace exists and none is
needed. "N" below is the number of accounts (212 in the location mock-up's sample numbers). At today's size every
section costs well under 0.01 % of the included reads; the numbers are there so the design still holds at 50 000.

### 2.1 People

| what | where it lives today | cost per open |
|---|---|---|
| Accounts, total | `users` | `COUNT(*)`: N rows |
| Sign-ups per week | `users.created_at` | one scan, N rows, grouped in SQL |
| Active today / 7 / 30 days | `users.last_seen` (written on every authenticated request, `worker/index.js`) | one scan, N rows |
| Active over time (a trend, not just "now") | **does not exist**: `last_seen` keeps only the latest | new `admin_daily(day, metric, n)`, one row per metric per day, written by the existing nightly cron; the chart reads ~365 × metrics rows, no user ids anywhere |
| Signed in with | `identities` (Google) vs email code | N rows |
| Kept a copy in the account (sync consent) / AI consent | `consents` | ≤ 2N rows |
| Country and city | **does not exist yet**: `user_location` from `docs/redesign/location.md` | N rows via `idx_loc_country`. This section **is** location.md's "owner view" (pictures `scratchpad/location/4-owner-view-*`): counts per country, cities only with n ≥ 5, the rest as "Other cities", "Not set". It moves into the panel and its route becomes `GET admin/locations` with `auth:'owner'` (404, not 403). |
| Invited by whom | `invite_attr` | counts per inviter |

Optional index `users(last_seen)` once N passes ~10 000 (then the active counts read only the recent rows).

### 2.2 One person, on a tap

**Account card** (not health data; logged as `account`):

| field | source |
|---|---|
| handle, name, email, created, last seen | `users` |
| sign-in method | `identities` |
| consents with their date and wording version | `consents` |
| synced copy: revision, size, last update | `user_state` (metadata only — the blob is not read) |
| AI: calls and spend, 7 / 30 days, which features | `ai_calls` via `idx_ai_calls_user` |
| Garmin: connected or not, since, last push, device name, errors | `garmin_connections`, `garmin_events` |
| push: devices subscribed, reminders on | `push_subs`, `reminders`, `plans`, `push_settings` |
| friends: count; reports by and about them | `friends`, `reports` |
| Claude connector: connected, last used | `mcp_grants` |
| location | `user_location` (when built) |
| coach links (when built): count only | `coach_links` |

Cost: about 15 indexed queries, each reading that one person's rows (tens to a few thousand).

**Health data** (Art. 9; logged as `health` with a reason, section 3.3): opened by a separate button on the card,
"Open training and health data", which asks for a reason first. It reads the person's synced copy (`user_state_parts`,
one to a few rows of up to 2 MB, gunzipped in the Worker) and shows a **summary**, not a raw dump:

- per list (sessions, food entries, weigh-ins, measurements, activities, water, soreness): how many records, first and
  newest date;
- the newest 10 sessions: date, name, number of sets — a further tap on one session shows its sets, as its own logged
  read (`health:session:<id>`);
- the person's sync journal (`ST.synclog`, the last 30 entries: what was held back or put back, how many, which days).

Never shown, whatever the reason: photo days (`profile.bp`) and any image, photo body-fat images, free-text notes beyond
a session's name, anything from the cycle or wellbeing store (it never reaches the server — `SECURITY.md`, "Цикл і
самопочуття" — so the panel could not show it if it wanted to). If the person has no sync consent there is no copy and
the button says so.

### 2.3 Sync health

| what | where | cost |
|---|---|---|
| Accounts with a synced copy, total size, biggest 10 | `user_state` (rev, bytes, updated_at) | N rows |
| **Stuck**: seen in the last 7 days, sync consent on, copy not updated for 7 days | `users.last_seen` × `user_state.updated_at` | 2N rows, one join |
| Conflicts (409), oversize (413), refused pushes, per day | **does not exist**: the server does not count them | new `sync_daily(day, kind, n)` incremented in the push route — counts only, no user id; reads ~30 × kinds rows |
| One person's journal | `ST.synclog` inside their blob | only on the person's page, as part of the health read above (the journal carries dates of records) |

Reading every person's `synclog` for an overview would gunzip every blob — N × up to 2 MB of Worker CPU on each open.
Not done: the overview uses the server's own counters, the journal is read one person at a time.

### 2.4 AI usage and limits

| what | where | cost |
|---|---|---|
| Spend today / 7 / 30 days, by provider, model, feature (`kind`), tier | `ai_calls` via `idx_ai_calls_at` | rows in the window (one per call) |
| Top 10 accounts by spend, 30 days (handle on a tap, logged) | `ai_calls` grouped by `user_id` | same rows |
| The limits in force: `AI_DAY_USD`, `AI_DAY_USD_MAX`, `AI_MONTH_USD`, bursts, `AI_STRONG_DAY` | env vars, read by `guardLimits` / `aiLimits` | none |
| Alerts sent (budget 50/80/100 %, breaker, one account's cap) | `owner_alerts` | ≤ a few rows a day |
| Cache hits | `ai_cache` count by `kind` | rows in the cache |

The limits are **shown, not edited**: changing one is a deploy, as `wrangler.toml` says today.

### 2.5 Garmin

| what | where | cost |
|---|---|---|
| Active connections vs the Starter cap | `garmin_connections` via `idx_garmin_conn_status`, `garminConfig().cap` | active rows |
| Waitlist length, invited | `garmin_waitlist` | its rows |
| Events waiting, failed (with the error text Garmin's push caused, not the payload) | `garmin_events` via `idx_garmin_events_todo` | unprocessed rows |
| Deregistrations and purges | `garmin_purges` | its rows |

The Garmin payloads themselves (sleep, HRV, workouts) are never shown in this section: Garmin's data is delivered to
the person's devices under its terms, not to the operator. On a person's page they count as health data (2.2).

### 2.6 Push

| what | where | cost |
|---|---|---|
| Accounts with push, devices | `push_subs` via `idx_push_user` | its rows |
| Reminders, plans, supplement plans switched on, by kind | `reminders`, `plans`, `supp_plans` | their rows |
| Weekly report pushes sent this week | `weekly_push` | this week's rows |
| Sent / gone (410) / failed per day | **does not exist**: `worker/push.js` drops a gone subscription without counting | new counters in `push_daily(day, kind, n)`, counts only — 🔔's file |

### 2.7 Feedback

**Does not exist.** The app has no feedback form; people write to hello@overhuman.app (the privacy page's address),
which reaches Ivan's mail, not the server. The panel shows nothing here until a feedback feature is decided (A7).
What does exist and belongs here: the **reports queue** (`reports`, already owner-only), moved into the panel as a
section with its existing actions (remove / dismiss), which stay exactly as they are today.

### 2.8 Crash and error reports

**Do not exist.** No `window.onerror` beacon, no error table, no Workers Logs/Logpush in `wrangler.toml`. The server
prints to `console.log` only. Options in A7.

### 2.9 The access log itself

`admin_access` (3.2), newest first: when, which section or which person, scope, reason. Ivan sees his own trail; it is
the record he can show if anyone asks who looked at what.

### 2.10 Routes

All `auth:'owner'`, all `GET` unless said, all in `worker/admin.js` (🛡):

| route | answer |
|---|---|
| `admin/overview` | counts of 2.1, 2.3, 2.4, 2.5, 2.6 for the top of the panel |
| `admin/people?cursor=&q=` | 50 rows: handle, name, created, last seen, flags (sync, Garmin, push, AI 30 d). `q` matches handle, name or email |
| `admin/people/:id` | the account card (2.2) |
| `POST admin/people/:id/health` `{reason, note}` | the health summary (2.2) |
| `POST admin/people/:id/health/session/:sid` `{reason}` | one session's sets |
| `admin/locations` | 2.1, as specified in location.md, cities with n ≥ 5 |
| `admin/sync`, `admin/ai`, `admin/garmin`, `admin/push` | the sections |
| `admin/reports`, `POST admin/reports/resolve` | the existing queue, moved; the old `reports` GET and `reports/resolve` stay until the panel ships, then answer through the same code |
| `admin/access?before=` | the log, 50 rows a page |
| `admin/pro/given`, `POST admin/pro/grant`, `POST admin/pro/revoke` | 2.11, in `worker/give.js` |

### 2.11 A plan given by the owner (Ivan, 28 Dec)

"Хочу мати можливість обрати період і надавати Pro або Max. Людям, яким я хочу. Або на якийсь обмежений період, або на
весь час." Admin › Give access, and the same page from a person's card. Pages `adminGive`, `adminGiveTo`
(`ui/screen-give.js`), server `worker/give.js`.

- A gift is one row of `billing_subs`, source `grant`, plan `pro` or `max`, `period_end` the last moment or NULL for good.
  A change keeps the row and the day it was first given; taking back closes it. Nothing of the person is deleted.
- A paid subscription is never touched: it is charged on until the person cancels. The better of the two holds.
- The list shows name, @handle, plan and time, no address: no more than the panel showed before.
- The log line says what was given (`max:2027-06-30`, `pro:good`), never the owner's note, because the person reads those
  lines. The note stays on the row and is part of a copy under Art. 15.
- An address with no account: the server can keep it as HMAC-SHA256 for 90 days, opened by the first sign-in and erased
  then. Off until the secret `PRO_WAIT_KEY` (32 characters or more) is set, which waits for a sentence in the privacy
  policy and Ivan's yes to it.
- The page: the plan's figure, the person, two plan cards, one slider of whole months 1–12 whose last stop is for good, and
  the day behind the date (Ivan, 28 Dec: "періоди маю вибирати слайдером"). Months count from today. One tap gives; the toast
  offers Undo, which puts back the gift of before or none. Taking back asks first.
- The search answers with each person's plan now (`admin/people?plan=1`, the first 12). Photos are only those the app
  already shows the owner as a friend; everybody else is drawn as their animal.
- No letter and no notification goes to the person. They see the gift on their plan page.

---

## 3. The legal frame

Context (`docs/legal-questions.md` §1, `public/privacy.html`): Ivan, a private person in Norway, is the controller;
GDPR applies through the EEA Agreement; Datatilsynet is the authority; nothing has been checked by a lawyer yet. The
controller may access the data it holds to run the service and give support — the panel does not create a new
purpose. What it changes is how easy that access is, which is why the safeguards below come with it.

### 3.1 Privacy policy (A1)

`public/privacy.html` (🧩's file) gets one paragraph, English and Ukrainian, **before the panel ships**: "The person who
runs OVERHUMAN can see account information (name, email, when you joined and were last active, which features you
use, sync and connection status) to run the service and help you. Your training, food and body data is opened only
when needed — to answer your request, fix a problem with your account, or act on a report — and each time it is
recorded. Photos and messages are never opened this way; a message or comment someone reports is the only exception."
The "No ads, no trackers, no analytics" line stays true (counts from our own database, no third party); the question
about the word "analytics" that location.md §4.2 already puts to the lawyer covers it.

### 3.2 Access is logged

```sql
-- Every time the owner opens someone's data in the admin panel (docs/team/specs/admin-panel.md).
-- Written before the data is returned; no row, no data. Kept 12 months.
CREATE TABLE IF NOT EXISTS admin_access (
  id         TEXT PRIMARY KEY,
  at         INTEGER NOT NULL,
  actor_id   TEXT NOT NULL,          -- the owner's users.id
  route      TEXT NOT NULL,          -- 'people/:id', 'people/:id/health', 'ai', …
  target_id  TEXT,                   -- the person opened, NULL for an aggregate section
  scope      TEXT NOT NULL,          -- 'aggregate' | 'account' | 'health' | 'health:session:<id>'
  reason     TEXT,                   -- required for health scopes: 'support' | 'sync' | 'report' | 'legal'
  note       TEXT,                   -- optional, 200 chars
  n          INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_admin_access_at ON admin_access(at);
CREATE INDEX IF NOT EXISTS idx_admin_access_target ON admin_access(target_id, at);
```

- Written in the same request, **before** the answer; if the write fails the answer is 500 with no data (the same
  rule as `coach_access`, coach.md §1.5).
- Aggregate sections are logged too (scope `aggregate`, no target), so the log shows when the panel was used at all.
- Repeats of the same route and target inside 15 minutes raise `n` instead of adding rows (coach.md's reason: one
  sitting reloads the same page many times).
- Kept **12 months**, removed by the nightly sweep — the same length as the coach log, one rule for the lawyer to check.
- When the person deletes their account, their rows stay with `target_id = 'erased'` (the `ai_calls` pattern): the
  fact that someone was looked at remains, who it was does not. `worker/account.js` `ERASE` gets the `UPDATE`;
  `test/account-erase.test.js` already fails on a table that is in neither `ERASE` nor `NOT_PERSONAL`.
- Whether the person also sees these rows is A2.

### 3.3 Health data only when needed (A3)

Lists and sections show **aggregates** and account data only. A person's training, food and body records (2.2) open
on a separate tap that requires a **reason** from a fixed list — *support request*, *sync problem*, *report*, *legal
request* — and an optional note. Art. 9 data processed by the controller is still subject to data minimisation
(Art. 5(1)(c)): the person's health records are not needed to see that they exist, only to fix something specific.

### 3.4 Photos and chats are not viewable (A4)

Recommendation: the panel has **no route** to any photo — `workout_photos`, `avatars`, progress photos inside the
synced copy — or to `messages`. Why, in one line: they are the most private things in the app,
no support task needs them, and a route that does not exist cannot leak. The one exception is what already exists:
the reports queue shows a copy of a reported comment or message, because acting on a report requires reading it.

### 3.5 Nothing goes to AI (A5)

No panel route calls `aiCall`, `ai-coach`, `body-ai` or any provider, and no panel text is summarised, translated or
explained by a model. Held by a test that loads `worker/admin.js` with every provider's `fetch` replaced by one that
fails the test.

### 3.6 Read-only (A6)

Section 5.

---

## 4. Where it lives in the app

- **Profile › Admin**: one row at the bottom of the Profile screen (`ui/screen-profile.js`, 🧩), drawn only when the
  last `/api/me` answer had `owner:true`. No row, no hint, nothing in the DOM for anyone else. Opens a screen with
  `go()` and Back (`uiScreen`), never a sheet.
- The panel screen: a short top (accounts, active 7 d, AI today, sync stuck, open reports) and below it one row per
  section (People, Where people are from, Sync, AI, Garmin, Push, Reports, Access log), each its own screen. People is
  a list with the shared full-screen search (handles, names, emails) and opens the account card.
- **Nothing of the panel is stored on the phone**: not in `ST`, not synced, not in a form draft. Answers are drawn and
  dropped. View choices (which section, a period) go through `viewOf` / `viewSet` like every screen.
- Text: a new string area `admin.*` (`data/strings/admin.js`, English first) — a shared file, one ticket.
- **Phone first.** A wide desktop layout (list beside detail) comes later, as coach.md does for the coach's workplace.
- This spec covers **content and sections only**. The visual concept is the next step: pictures on iPhone 13, dark and
  light, en and uk, through `test/probe.js`, shown to Ivan before any screen code ships. location.md's owner view
  pictures (`/tmp/claude-0/s/464797175958/scratchpad/location/4-owner-view-*.png`) are the first section's draft.

---

## 5. Actions on a person — later, not in this spec

Reset a sync copy, delete an account, block or ban, disconnect Garmin, revoke sessions: none is built now. Each one,
when Ivan asks for it, gets its own short spec, and all of them share these rules:

- its own `POST` route, `auth:'owner'`, logged in `admin_access` with scope `action:<name>` and a reason;
- a confirmation screen that names the person and what happens, typed or tapped twice;
- what the person is told (an email, or nothing) is decided per action;
- deleting an account reuses `worker/account.js`'s `ERASE` list, the same code as the person's own deletion — never a
  second list.

---

## 6. Build order — small PRs, each with tests

Zones from `docs/team/owners.md` / `areas.md`.

| # | PR | zone | tests (real `schema.sql`, the router as deployed) |
|---|---|---|---|
| 1 | `roleOf`, `OWNER_USER_ID` secret (both deploys), router `auth:'owner'`, `admin_access` + `adminLog()`, `ERASE` entry, `/api/me` `owner:true`, `GET admin/overview`; `SECURITY.md` section "Адмін-панель"; `OWNER_EMAIL` out of `wrangler.toml` | 🛡 tech (+ one line in `worker/safety.js`, 📸 body, agreed) | `test/worker-admin-gate.test.js`: for **every** `admin/` route in the table × {no session, ordinary account, an account whose email equals the old `OWNER_EMAIL` but whose id differs, the owner with the secret unset, a wrong method} the answer equals the unknown-path 404 byte for byte; the owner gets 200. `/api/me` has no `owner` key for others. Routes-table rule (1.3). A log row per read; log write made to fail → 500 and no data; repeats inside 15 min fold into `n`. Secret scan: no `OWNER_USER_ID` value in any tracked file. Checked by removing the gate: red. |
| 2 | People: list, search, account card, sign-ups, active, `admin_daily` snapshot in the nightly cron | 🛡 tech | hand-counted fixtures: 12 accounts with `created_at` across 3 weeks → weekly counts worked out by hand; `last_seen` at 1/6/8/29/31 days → active 1/7/30 by hand; the card carries no field from `user_state_parts`; every card read logged with `account` scope |
| 3 | Small-group rule `kHide(rows, 5)` used by locations and any per-city / per-slice count; `admin/locations` (after location.md PR 1) | 🛡 tech | 4 accounts in Bergen, 5 in Oslo → Oslo 5, Other cities 4 (location.md's hand count); a city at 4 never appears by name in the JSON; no user id in the answer |
| 4 | Sync: state metadata, "stuck", `sync_daily` counters in the push route, a person's journal | 🛡 tech | two devices pushing from the same revision → `sync_daily` 409 count 1; a 413 counted; stuck = seen 2 d ago + copy 9 d old + consent on, by hand; journal read from a real recorded state |
| 5 | AI section | 🛡 tech, 🤖 ai reviews | spend sums over recorded `ai_calls` rows by hand; limits equal `guardLimits(env)`; no provider `fetch` during any admin route (3.5) |
| 6 | Garmin section | 🛡 tech, ⌚ import reviews | counts from real `garmin_*` rows; no payload field in the answer |
| 7 | Push counters in `worker/push.js`, push section | 🔔 notify (push.js), 🛡 tech (admin.js) | a 410 from the recorded push-service reply increments `gone`; counts only |
| 8 | Health read with reason (2.2, 3.3) | 🛡 tech | no reason → 400 and **no log row, no data**; with a reason → one `health` row; the answer has no `bp`, no image, no cycle key (checked on a real state that has photo days); no sync consent → "no copy" |
| 9 | Privacy paragraph (3.1), shipped **before** 10 goes live | 🧩 interface (`public/privacy.html`), 🌐 languages reviews | — (text; `test/gender.test.js` on the Ukrainian) |
| 10 | Pictures for Ivan, then after his yes: Profile › Admin row, panel screens, `data/strings/admin.js`, location owner view moved in | 🧩 interface, 🎨 design (kit), strings shared one ticket | `state-persists` rows for the panel's view choices; `reads-dont-write` over the panel screens; `nav-back`; `layout-lint` and `a11y-lint` not worse; the row absent from the DOM for a non-owner (probe, signed in as an ordinary account); `ui-inventory --grow` |
| 11 | `docs/legal-questions.md`: the panel, the log, 12 months, Art. 9 access with reason | any | — |

PRs 1–8 are server only and change nothing anyone sees. Nothing reaches the screen before PR 9 and Ivan's yes on the
pictures in PR 10.

---

## 7. What this spec does not change

- The reports queue keeps its behaviour; it only moves into the panel.
- No person's data is copied anywhere new; the panel reads what the server already holds.
- No new tracker, no third party, no analytics service.
- Coach routes and `coachGate` are untouched by the owner role.

---

## 8. Choices for Ivan (each with the recommendation)

| | Question | Recommendation |
|---|---|---|
| A1 | Add a paragraph to the privacy policy that the operator can see account data to run the service and give support? | **Yes**, before the panel goes live (3.1). |
| A2 | Should a person be able to see that the owner opened their data? | **Yes, in their data export now** (the `admin_access` rows about them); an in-app line "OVERHUMAN support opened your account on 14 Dec — sync problem" later, together with coach.md's access log screen. |
| A3 | A person's training, food and body data: opened only by a separate tap with a reason, logged; lists show only counts? | **Yes** (3.3). |
| A4 | Photos and chats in the panel? | **No, never.** They are the most private things in the app, no support task needs them, and a route that does not exist cannot leak. Reported content stays readable in the reports queue, as today. |
| A5 | May the panel use AI to summarise or explain anything? | **No.** No panel data goes to any AI provider (3.5). |
| A6 | Actions on a person (reset, delete, ban) now? | **No.** Read-only first; each action later, logged, with confirmation (section 5). |
| A7 | Feedback and crash reports do not exist. Build them? | **Later, as separate features**: a "Send feedback" screen into a `feedback` table, and a small error beacon (message, app version, screen — no state, no text the person typed). Each needs its own line in the privacy policy. Not part of this panel. |
| A8 | Extra protection: the panel asks for a fresh sign-in code when the session is older than 12 hours? | **Yes** (1.4): a stolen signed-in phone should not open everyone's data. |

The small-group threshold N = 5 (2.1, 6 #3) follows location.md's `LOC_K` and is not asked again unless Ivan wants a
different number.
