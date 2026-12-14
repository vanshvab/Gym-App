# Coach accounts — Stage 1 specification (for Ivan's yes, before any code)

Ivan, 14 Dec: «Там мала бути екосистема для тренерів з доступами і можливістю створювати чи переглядати програми.»
Source: `docs/roadmap.md`, Stage 1. Status: **proposal — nothing here is built, nothing is built before Ivan's yes.**
Author: 🛡 Tech Lead (Fable). Visual concept and legal texts are later steps (Opus), not in this document.

## Коротко для Івана (українською)

- Тренер — не окремий тип акаунта: будь-який акаунт може тренувати когось і сам мати тренера. Звʼязок «тренер ↔ атлет»
  окремий від дружби; запросити може будь-хто з двох, інший приймає.
- Сам звʼязок нічого не відкриває. Атлет окремо вмикає кожну з пʼяти категорій (тренування · обсяг і прогрес ·
  харчування · вага й заміри · відновлення). Кожне ввімкнення — це явна згода з текстом, датою й версією. Вимкнути —
  один тап; сервер перестає віддавати дані тієї ж миті.
- Тренер читає дані лише через сервер, по категоріях; на його пристрої вони не зберігаються. Кожне відкриття
  записується в журнал, який бачить атлет.
- Програма від тренера — пропозиція. Прийнята стає звичайною програмою атлета (копія). Зміна плану — теж пропозиція:
  «було → стане», «Застосувати» / «Лишити моє». Тренер ніколи не пише в дані атлета сам.
- Оцінка й коментар до тренування чи підходу; панель тренера з сигналами за правилами (не ШІ); мало даних — тиша.
- Модель не привʼязана до залу: план, заняття, коментар, дозвіл однакові для вело, бігу й плавання (етап 2).
- Чого тренер не бачить ніколи: цикл і самопочуття, фото тіла (їх немає на сервері), добавки й ліки, пошту.
- Від тебе потрібні рішення з розділу 7 (13 коротких виборів, до кожного є моя порада).

## 0. Decisions in one table

| # | Decision | Why |
|---|---|---|
| D1 | No account type. "Coach" and "athlete" are the two ends of a **link**; one account can be both. | One sign-in, one state model; a coach is usually also a lifter. |
| D2 | The link is its own model (`coach_links`), **not** the `friends` table. | Friendship is symmetric and opens the feed and chat; coaching is directional and opens health data by category. Mixing them makes one revocation mean two things. Reused from friends: the invite-token pattern (`worker/invite.js`), exact-nickname lookup, `blockBetween`, per-person limits (`social_hits`). |
| D3 | The link grants nothing. Each category is switched on by the athlete, and that act **is** the GDPR Art. 9 consent record. | One act, one record, one switch to undo it — "revoking is as easy as giving". |
| D4 | Links, grants, the log, proposals and notes live **only on the server**, never in `ST`. | Revocation must hold server-side at once; a synced copy on a phone could be stale or edited. |
| D5 | The coach reads a **projection** of the athlete's synced snapshot (`user_state`), built on the server from an allowlist per category — the way `worker/mcp.js` already reads a snapshot. | The coach's device never receives the whole state; a new field in the state is invisible until someone adds it to an allowlist. |
| D6 | The coach never writes the athlete's state. Everything the coach sends is a server row the athlete's own device turns into state through `save()` — or does not. | "Assigned program = a copy"; "a change is a proposal"; the sync rules stay exactly as they are. |
| D7 | Signals are computed by rules from the projection, in pure functions; AI sees nothing about another person. | Roadmap: "рахують правила, не ШІ"; `SECURITY.md` AI layer. |
| D8 | Entities are sport-neutral: permission (category), plan, session reference, note, proposal. Sport is a field, the sport's body is a versioned payload. | Stage 2 adds bike, run, swim without a schema change. |

Naming: the app already has an **AI coach** (`domain/coach.js`, `data/ai-coach.js`, `worker/ai-coach.js`). New code uses
`coaching` for files and state (`worker/coaching.js`, `data/coaching.js`, `domain/coaching-*.js`, `ST.coaching`) and
`coach_*` for tables, so no global collides (`test/globals.test.js`). What the two are called on screen is question Q12.

## 1. Who and what

### 1.1 Roles

| Case | Rule |
|---|---|
| Athlete | Owner of their data. Only the athlete grants, revokes, accepts or declines. |
| Coach | Sees what is granted, proposes, grades, comments. Owns their own program library (ordinary programs in their own state). |
| Coach with many athletes | Yes. Operational cap per coach, `COACH_ATHLETES_MAX` (value with Q2). |
| Athlete with several coaches | Yes, each link has its own grants (a strength coach and a dietitian see different things). Cap `ATHLETE_COACHES_MAX` (Q5). |
| Both at once | Yes (D1). A person cannot link to themselves. |
| Friends | Independent. Being friends is neither needed nor implied. |
| Blocked either way | No link possible; an existing link ends in the same batch as the block (`worker/safety.js`). |

### 1.2 Making and ending a link

States: `pending` → `active` → `ended`. One live link per (coach, athlete) pair.

| Step | Coach invites | Athlete invites |
|---|---|---|
| How | Reusable coach link (128 random bits, revocable, as `invite_links`) or the athlete's exact nickname | Single-use link, 7 days, or the coach's exact nickname |
| The other side | Athlete sees who invites and accepts or declines | Coach sees who invites and accepts or declines |
| On accept | Link `active`, **no grants** | Link `active`, **no grants** |
| Then | Athlete is taken to the grant screen | Athlete is told "X accepted" and taken to the grant screen |

- Grants are never pre-set in an invitation: a leaked athlete link then exposes nothing, and the athlete always sees
  who is on the other end before any category opens.
- A dead, revoked, own or blocked token answers the same 404 (as `invite/peek` does today).
- **Ending:** either side, any time, one tap plus the usual confirm. One D1 batch: link `ended`, every grant off (each
  logged), open proposals `withdrawn`. The coach's next request answers 404. Nothing is deleted from the athlete's state.
- After the end the athlete keeps accepted programs (their copies) and the notes they received; the coach sees nothing
  of the athlete any more (Q9).

### 1.3 Categories

The five categories are kinds of data, not sports. Each is one switch on the athlete's grant screen.

| Key | Category | What the projection contains | Never in it |
|---|---|---|---|
| `training` | Training | Finished sessions (exercises, sets, weight, reps, RIR, duration, the lifter's session note), activities, the athlete's programs and their progress, planned sessions (`ST.cal`, Stage 2), thresholds (`ST.thr`, Stage 2) | Drafts, form drafts |
| `progress` | Volume and progress | Derived series only: weekly sets per muscle against MEV/MAV/MRV, estimated max and real best per lift, adherence; Stage 2: load, fitness, fatigue and form over time per sport | Raw sessions (that is `training`) |
| `nutrition` | Nutrition | Food diary by day (entries and totals), goals, the diet phase and its journal (`phlog`), water | Supplements and medicines (Q8), food photos |
| `body` | Weight and measurements | Weigh-ins, the smoothed trend, measurements, body-fat readings as numbers | Body photos, photo days (`profile.bp`), the photo body-fat inputs |
| `recovery` | Recovery | Sleep, HRV, resting HR, stress, soreness check-ins, the day's readiness verdict | Garmin Starter readings until Q1 is settled |

Outside every category, always: cycle and wellbeing (`core/private.js` — not on the server at all), body photos (not on
the server at all), supplements and medicines, email, friends, messages, AI chats, settings, devices, the sync journal.

Rules:
- The athlete grants and revokes; the coach cannot ask the server for a category, only see which are on.
- **Revocation is immediate and server-side:** the grant row is checked on every request, there is no token or cache
  that carries a permission. The request after the switch answers 403 `coach.cat`.
- A grant needs the network. Offline, the switch says it could not be sent and stays as it was — it never shows "off"
  while the server still says "on".
- The projection is built from the athlete's last synced snapshot and says so ("as of 14 Dec 09:12"). Without the
  athlete's `sync` consent there is no server copy and nothing to show; withdrawing `sync` empties every coach view.
- The coach's client keeps athlete data in memory only: never in `ST`, `localStorage`, IndexedDB or the service-worker
  cache (API answers are already `no-store`). A 403/404 drops what is on screen.
- Honest limit, said in the consent text: what a coach has already seen cannot be unseen.

### 1.4 Minors

The app is for people 18 and over (`public/privacy.html`, "Age"; terms). Stage 1 keeps that: no parental-consent flow
is built. The grant route reads the birth year from the athlete's snapshot and refuses with `coach.age` when it says
under 18; when it is missing, the consent screen carries its own "I am 18 or over" confirmation, stored with the grant.
Coaching of under-18s is a separate decision with a separate legal text (Q4). **Unverified:** what Norwegian law
requires for a minor's consent to share health data with an adult who is not their parent — legal, before any change.

## 2. Programs

### 2.1 Create or view

- **Create.** A coach's library is their own programs: `ST.mesos` in the coach's own state, built with the existing
  library (`domain/programs.js`) and builder (`plan-edit.js`). No new store, no new editor for the gym.
- **View.** With `training` granted the coach sees the athlete's programs read-only (days, slots, week, progress).
- **Template.** What leaves the coach is a template cut from the program by one function, `coachingTemplate(m)`:
  days, slots (exercise id, sets, rep window, rest, note), block length, name. No history, no `run`, no personal
  landmarks, no folder. A custom exercise travels as its definition inside the template.

### 2.2 Assigning = a copy

1. Coach: `POST coach/athletes/:id/offers {kind:'plan', sport:'gym', payload: template, note}` → row in `coach_offers`.
2. Athlete: sees "Program from <coach>" with the whole program, and chooses **Add** or **Decline**. Add offers
   "Start now" or "Keep for later" — starting is the athlete's existing action (`activateMeso`), never automatic.
3. On Add the athlete's device builds an ordinary program in `ST.mesos` through `save()`:
   id `'co:' + offerId` (deterministic — two devices accepting the same offer converge on one record, as a pinned
   calendar day does), `by: {k:'coach', id: coachId, offer: offerId}`, `at` = the athlete's time of decision.
4. The device records the decision and tells the server (`POST coach/offers/:id/decide`).

It is a copy: the coach editing their own program later changes nothing for the athlete; the athlete may edit, rename,
archive or delete theirs like any other. A new version from the coach is a new offer.

### 2.3 Changing the plan = a proposal

`kind:'change'`: the target program id, `base` (a hash of the program as the coach saw it) and a list of operations in
the vocabulary the builder already has — swap a slot, set reps, set rest, add or drop a slot, move a slot, add, rename
or drop a day, change sets, change block length. Stage 2 adds `kind:'cal'` (add, move or skip a planned session) and
`kind:'thr'` (a threshold).

- The athlete sees it as "was → will be" per line, with the coach's reason, and chooses **Apply** or **Keep mine**.
- Apply runs the existing `plan*` functions on the athlete's device through `save()`. Nothing takes effect before that.
- If the program changed since `base`, the proposal is shown as out of date and is not applied; the coach is told
  (`stale`) and proposes again against the current plan. No three-way merge of training plans.
- A proposal nobody answered expires as `withdrawn` when the link ends or the coach withdraws it.

### 2.4 Where each record syncs

| Record | Where | Existing rule it joins |
|---|---|---|
| Accepted program (the copy) | `ST.mesos` | RECORD: `SYNC_GONE` `'meso'` (tombstone on delete), `SYNC_RECS` `'mesos'` (newer edit wins whole) — both already cover it |
| The athlete's answer to an offer | `ST.coaching.dec[offerId] = {id, at, v:'yes'\|'no', off:false}` | **New entry in `SYNC_DECISIONS`: `['coaching','dec','*']`** — STAMPED map, never removed, `syncKeepDecisions` and `syncGuardPush` hold it on every path; row in `test/sync-picks.test.js` |
| An applied change | the edited program in `ST.mesos` | `SYNC_RECS` `'mesos'`; the answer itself in `ST.coaching.dec` as above |
| A planned session from the coach (Stage 2) | `ST.cal[id]` with `by:{k:'coach',id}` | `SYNC_DECISIONS` `['cal','*']` (reserved in `docs/redesign/calendar.md` 8.5) |
| A threshold from the coach (Stage 2) | `ST.thr[k]` | `SYNC_DECISIONS` `['thr','*']` (exists) |
| "I coach" switch (shows the dashboard entry) | `ST.settings.coachOn` | `SYNC_FIELDS` `'settings'` (exists) |
| Links, grants, log, offers, notes | server only (D4) | not in `ST`; nothing to add to any `SYNC_*` list |

Why the answer is stored on the device as well as on the server: the second phone must not ask again, and an answer
given offline must survive until the network returns. Declining is a value (`v:'no'`), never a missing key.

### 2.5 Grade and comment

A **note** is the coach's word on something the athlete did or plans: `target = {k, id, sub}` with
`k` ∈ `sess` (a gym session), `act` (an activity), `plan`, `week`; `sub` addresses a part — exercise and set index in
a session; an interval, lap or step in Stage 2. It carries an optional grade (Q6) and text (plain, length-capped).

- Needs `training`. Written and edited only by its author; the athlete marks it seen, may hide it, may report it
  (`reports`, kind `note`).
- A note keeps a short label of what it was about (exercise id, weight × reps) so it still reads right after the
  athlete edits the session.
- Shown to the athlete on the session and the set it belongs to, and in one list "From your coach".
- Push text never carries the content: "New note from your coach", nothing about health.
- Talking back: Q7.

## 3. Consent

| Requirement | How it is met |
|---|---|
| Explicit, separate from the terms (Art. 9(2)(a)) | Its own screen, reached only from the link. One switch per category, each with what exactly the coach will see, in plain words with an example. Nothing pre-ticked; no "allow all". |
| Text, date, version stored (Art. 7(1)) | `coach_consent_texts(v, lang, body, hash)` holds every wording ever shown; `coach_grant_log` appends one row per decision: who, to whom, category, on or off, when, `v`, `lang`. `coach_grants` is the current answer. |
| Withdrawing as easy as giving (Art. 7(3)) | The same switch, one tap, no confirmation, no reason asked. "End coaching" turns all off at once. |
| A new wording asks again | A grant whose `v` is older than the current text for that category is treated as off until the athlete answers the new one. |
| Informed | The screen names the coach, says what is never shared (1.3), that already-seen data cannot be recalled, that the log exists, and how to end. |

Legal texts needed — written by 🛡 with Opus (legal), English first, Ukrainian beside, **not by this spec**:

1. The consent wording per category (five short texts and the screen's frame), versioned.
2. Coach terms: confidentiality, no onward sharing, no export or screenshots of athletes' data beyond coaching, what
   happens at the end, "not medical advice", adults only.
3. Privacy policy: new section (coach sharing, the access log, retention), and the 18+ line restated for coaching.
4. Terms of use: the coach relationship, that the app is not a party to any arrangement between coach and athlete.
5. The coach's legal role — own controller or acting for the athlete — and what that requires of us (a question for
   `docs/legal-questions.md`; **unverified**).
6. A DPIA screening note (Art. 35: health data shared between people, systematically).
7. Notification and email texts that reveal nothing about health.
8. The letter to Garmin (Q1).

## 4. Access log

- One row per read of an athlete's data by a coach: who, which category, what (`sessions 1–14 Dec`, `session <id>`,
  `nutrition week 50`, `dashboard summary`), when. Also every grant change and the link's start and end.
- Written by the same function that authorises the read (`coachGate`, 6.2), in the same request: there is no way to
  read without a row. A test walks every coach route and fails on a read that left none.
- The athlete sees it under the coach's row: grouped by day, newest first, plain sentences ("Olena opened your
  sessions of 8–14 Dec"). The coach does not see the athlete's copy of it and cannot change or clear it.
- Retention: Q10. Removed with the athlete's account; when the coach's account is erased the rows stay for the
  athlete with the coach as "deleted account" (as `ai_calls` keeps `'erased'`).

## 5. The coach dashboard — content only

The look (phone and desktop) is an Opus concept with pictures for Ivan's yes; nothing visual ships before that.

**Athlete list.** Per athlete: name, "data as of", which categories are on, this week planned / done / missed, last
session, open proposals, unread replies, signals. Sort by "needs attention", name or last session (`viewOf`/`viewSet`).

**One athlete.** Week plan against fact; sessions with sets and the coach's notes; programs and their progress; volume
and progress charts; and, only where granted, nutrition, body, recovery. A category that is off is simply absent, with
one quiet line "not shared" — never a blurred or locked teaser.

**Signals — rules, not AI.** Each shows its numbers, exists only for a granted category, and is silent on too little data.

| Signal | Needs | Rule (existing logic reused, no new number) |
|---|---|---|
| Missed a planned session | `training` + a plan | a planned day passed with no session (`plan-status.js`, later `ST.cal`) |
| Week adherence | `training` + a plan | done / planned this week |
| No fresh data | any grant | the snapshot is older than the athlete's usual rhythm — shown as "no data", never as "missed" |
| Volume out of range | `progress` | a muscle under MEV or over MRV (`volStatus`) |
| A lift stalled | `progress` | the existing progress verdict (`ex-progress.js`) |
| Deload due | `progress` | `deload-signal.js` |
| Weight off the phase's pace | `body` + `nutrition` | the rate card's own verdict |
| Poor recovery run | `recovery` | `day-ready.js` verdicts over the last days |
| Waiting on the athlete | — | a proposal unanswered; on the coach: a new session not yet looked at |

Any threshold that is new gets its row in `docs/science/sources.md` or is a plain operational setting named as such.
These rules read the global `ST` today; each one used here gets a pure form that takes the data as an argument
(owners: 🏋, 🧠, 💊) — one function per number, the coach sees the number the athlete sees.

**Desktop and phone.** Wide screen = the workplace: list and athlete side by side, the week grid, the program editor,
writing proposals and notes with a keyboard. Phone = looking and answering: the list, signals, a session, a note, a
quick yes to nothing destructive. Same routes, same components; the layout only arranges them.

## 6. Data model

### 6.1 New D1 tables

All `CREATE TABLE IF NOT EXISTS`, in `schema.sql` **and** created on first use by `coachingTables(env)` through
`once()` — so both databases (the default and `env.legacy`) get them with no manual migration. Every table goes into
`ERASE` or `NOT_PERSONAL` in `worker/account.js` (`test/account-erase.test.js` fails otherwise).

| Table | Columns | Notes |
|---|---|---|
| `coach_links` | `id` PK, `coach_id`, `athlete_id`, `status`, `invited_by`, `created_at`, `accepted_at`, `ended_at`, `ended_by` | Unique live pair: partial unique index on (`coach_id`,`athlete_id`) where `status <> 'ended'`. Indexes by coach and by athlete. |
| `coach_invites` | `token` PK, `user_id`, `as_role` (`coach`\|`athlete`), `created_at`, `expires_at`, `revoked_at`, `used_at` | Coach token reusable until revoked; athlete token single use, 7 days. |
| `coach_grants` | `link_id`, `cat`, `granted`, `at`, `v`, PK (`link_id`,`cat`) | The current answer. Read on every coach request. |
| `coach_grant_log` | `id` PK, `link_id`, `athlete_id`, `coach_id`, `cat`, `granted`, `at`, `v`, `lang`, `adult` | Append-only proof of consent and withdrawal. |
| `coach_consent_texts` | `v`, `lang`, `cat`, `body`, `hash`, `created_at`, PK (`v`,`lang`,`cat`) | Every wording ever shown. `NOT_PERSONAL`. |
| `coach_offers` | `id` PK, `link_id`, `coach_id`, `athlete_id`, `kind`, `sport`, `schema`, `target`, `base`, `payload`, `note`, `status`, `created_at`, `seen_at`, `decided_at` | `kind`: `plan` `change` (Stage 2: `cal` `thr`). `status`: `open` `accepted` `declined` `withdrawn` `stale`. |
| `coach_notes` | `id` PK, `link_id`, `coach_id`, `athlete_id`, `target_k`, `target_id`, `target_sub`, `label`, `grade`, `body`, `created_at`, `edited_at`, `deleted_at`, `seen_at`, `hidden_at` | Index (`athlete_id`,`target_k`,`target_id`). |
| `coach_access_log` | `id` PK, `athlete_id`, `coach_id`, `link_id`, `cat`, `what`, `at` | Index (`athlete_id`,`at`). Swept by cron after the retention of Q10. |

No table holds a copy of an athlete's data: the projection is computed per request from `user_state`.

### 6.2 The permission check

One function, `coachGate(env, me, athleteId, cat)`, and the route table says who needs it. `worker/router.js` gains an
optional route field `coach: '<cat>' | 'link'`; `dispatch()` runs the gate after the session and the rate limit, before
the body — exactly as it runs `auth` today. `test/worker-routes-table.test.js` fails on a route under
`coach/athletes/` that declares none.

| Situation | Answer |
|---|---|
| No session | 401 |
| No active link between me (as coach) and this athlete; unknown id; blocked; ended | **404** — the same as an id that never existed |
| Link active, category off, or its consent wording is outdated | **403** `coach.cat` |
| Athlete has no synced copy (`sync` consent off) | 200 with `{none:'sync'}` — nothing to show |
| Athlete-side route called for someone else's link, offer or note | 404 |
| Author-only route (edit a note, withdraw an offer) by anyone else | 404 |

Every query is narrowed by the id from the session, never by an id in the body (`SECURITY.md`, "Чужі дані").

### 6.3 Routes

All under `/api/`, all `auth:'user'`. "Athlete" / "Coach" = which end of the link the caller must be.

| Method, path | Who | Check | Does |
|---|---|---|---|
| `GET coach/links` | both | session | My links in both roles; for my coaches, the grants; for my athletes, which categories are on |
| `GET`/`POST coach/invite` | both | session, per-person limit | My invite token as coach or as athlete; `{revoke:true}` replaces it |
| `GET coach/invite/peek?token=` | both | session; dead, own, blocked → 404 | Who invites, in which role |
| `POST coach/invite/accept` | both | session, limit; same 404s; caps of 1.1 | Link `active`, no grants |
| `POST coach/links/request` | both | session, limit; exact nickname; blocked → as "no such nickname" | Link `pending` |
| `POST coach/links/:id/answer` | the invited side | link is mine and pending, else 404 | `active` or removed |
| `POST coach/links/:id/end` | either side | link is mine, else 404 | Ends it; grants off; offers withdrawn (one batch) |
| `GET coach/consent?lang=` | athlete | session | Current wording and `v` per category |
| `POST coach/links/:id/grants` | **athlete only** | `link.athlete_id = me`, else 404; 18+ rule; `v` is current | Sets one category on or off; appends to the grant log |
| `GET coach/links/:id/log` | **athlete only** | `link.athlete_id = me`, else 404 | The access log, paged |
| `GET coach/offers` | athlete | session | Offers addressed to me |
| `POST coach/offers/:id/decide` | athlete | `offer.athlete_id = me`, else 404; offer `open` | Records yes or no with the athlete's `at`; idempotent |
| `GET coach/notes` | athlete | session | Notes addressed to me (by target or since a time) |
| `POST coach/notes/:id/seen` · `/hide` | athlete | `note.athlete_id = me`, else 404 | Marks it |
| `GET coach/athletes` | coach | session | My athletes: name, categories on, "as of". No data, no log row |
| `GET coach/athletes/:id/summary` | coach | gate `link` | The dashboard row; only granted categories are computed, each logged |
| `GET coach/athletes/:id/training` | coach | gate `training` | Sessions and activities in a date range |
| `GET coach/athletes/:id/sessions/:sid` | coach | gate `training` | One session |
| `GET coach/athletes/:id/plans` | coach | gate `training` | Programs, read-only |
| `GET coach/athletes/:id/progress` | coach | gate `progress` | Derived series |
| `GET coach/athletes/:id/nutrition` | coach | gate `nutrition` | Days in a range |
| `GET coach/athletes/:id/body` | coach | gate `body` | Weigh-ins, measurements |
| `GET coach/athletes/:id/recovery` | coach | gate `recovery` | Sleep, HRV, soreness, readiness |
| `POST coach/athletes/:id/offers` | coach | gate `training`; payload validated per `sport` and `schema`; size cap; limit | A program or a change, as an offer |
| `POST coach/offers/:id/withdraw` | coach | I am the author, else 404 | `withdrawn` |
| `GET coach/athletes/:id/notes` | coach | gate `training` | My notes for this athlete, with seen marks |
| `POST coach/athletes/:id/notes` | coach | gate `training`; target exists in the projection, else 404; limit | A note |
| `POST`/`DELETE coach/notes/:id` | coach | I am the author **and** the link is active, else 404 | Edit; delete (stamped `deleted_at`) |

Existing routes that change: `blocks` (a block ends the link), `account/erase` (new tables), `consents` (withdrawing
`sync` leaves coaches with nothing — no extra work, the gate reads the same table), `pulse` (two more counts: offers
and notes waiting), `messages` if Q7 says yes. **No route writes another person's `user_state`.**

### 6.4 What never goes to AI

- Nothing about another person: no athlete data, name, nickname or email, and no coach note, is ever passed to
  `aiAsk` / `aiAskImage`. `worker/coaching.js` and the projection do not import the AI layer; a test fails if they do.
- The coach's AI features (explain, weekly, swap, draft) keep working on the coach's **own** data only; their request
  shapes are fixed templates that cannot carry an athlete's numbers.
- The Claude connector (`worker/mcp.js`) reads only the signed-in person's own snapshot; athletes' data is never in a
  coach's snapshot (D4, 1.3), so it cannot leak that way. A test asserts it.
- Signals are rules (D7). If AI ever explains a signal to a coach, that is a new decision with its own consent text
  from the athlete — not part of Stage 1.

### 6.5 Sport-neutral entities

| Entity | Shape | Gym today | Bike, run, swim (Stage 2) |
|---|---|---|---|
| Permission | (link, category) | five categories | the same five; nothing per sport |
| Plan | `{sport, schema, kind:'block'\|'workout', name, body}` | `body` = program template (days, slots) | `body` = structured workout: steps with duration or distance and a target |
| Session reference | `{k, id, sub}` | `sess` + exercise and set index | `act` or `cal` + interval, lap or step |
| Note | target reference + grade + text | on a session or a set | on a ride, an interval, a planned session |
| Proposal | `{kind, sport, schema, target, base, payload}` | `plan`, `change` | `cal` (add, move, skip), `thr` |

The server stores `payload` as versioned JSON and validates it with a validator registered per (`sport`, `schema`); a
new sport registers a validator and an allowlist for its fields in the projection — no table, route or permission changes.

**Structured bike work at TrainingPeaks level (Ivan, 14 Dec: «Арсенал training peaks для байка» — Stage 2 scope, must
not be blocked here).** A coach's structured workout is a *plan* of `kind:'workout'`, `sport:'bike'`, whose body is a
list of steps, each with a duration or distance and a target of type power, heart rate, zone or effort, written
**relative to the athlete's threshold** (the `stw` steps of `docs/redesign/calendar.md` 3.1). Assigning it is the same
offer; accepted, it becomes the athlete's own `ST.cal` entry with a copy of the steps and `by:{k:'coach'}`, and the
athlete's device resolves watts and beats from the athlete's own `ST.thr` on the day. A threshold the coach wants
changed is a `thr` proposal. Load and fitness over time are the Stage 2 content of the existing `progress` category —
derived series computed by the same functions the athlete's screen uses — so they need no new permission, and notes
attach to an interval through `sub`. Nothing in Stage 1 has to be reshaped for it.

### 6.6 Rule E for the new data

| Data | Import | Export | Sync | Used | Shown |
|---|---|---|---|---|---|
| Accepted program | it is the import (offer → program) | the athlete's backup, as any program | `ST.mesos` rules | the whole training engine | My programs, with "from <coach>" |
| Answers to offers | — | backup | `SYNC_DECISIONS` | the offer card does not ask twice | offer history |
| Notes and grades | — (written in the app) | "Download my data" includes notes received and written | server | signals ("not yet looked at") | on the session and set |
| Grants and log | — | "Download my data" includes both | server | the gate | the coach's row, the log screen |

## 7. Risks and open questions for Ivan

Each is a short choice. **Bold** is my recommendation; without an answer the recommendation is what gets built.

| # | Question | Options | Why the recommendation |
|---|---|---|---|
| Q1 | Garmin data shown to a coach | **A: not shown in Stage 1; write to Garmin and ask** · B: shown | See the note below. |
| Q2 | Paid or free | **A: free for both in Stage 1, with a cap on athletes per coach, no "free forever" promise** · B: paid coach seat from day one | Payments are not built (Pro charter, 14 Dec); a cap keeps the cost bounded; the charter forbids promising free forever. Money between coach and athlete stays outside the app. |
| Q3 | Can a coach see the athlete's photos | **A: no** · B: yes, per photo, sent by the athlete | Body photos are deliberately not on the server at all (`SECURITY.md`, "Фото"). B means storing the most sensitive data we have, for a third person. Your call; B is its own later spec. |
| Q4 | Minors | **A: 18+ only, as the app is today** · B: 16–17 with a parent's consent | B needs a legal text and an identity step we do not have. |
| Q5 | Several coaches per athlete | **A: yes, up to 3, each with own grants** · B: one | A strength coach plus a dietitian is the common case; the model costs nothing extra. |
| Q6 | The grade | **A: three levels in words (on plan · needs work · off plan)** · B: 1–5 · C: comment only | Three levels fit the app's only judging colours (`ok` / `warn` / `bad`); a 5-point scale invites false precision. |
| Q7 | Talking back | **A: the existing chat opens between a linked coach and athlete** · B: one reply under a note · C: nothing | The chat exists; today it is friends-only. One small server rule instead of a second chat. |
| Q8 | Supplements and medicines | **A: never shared in Stage 1** · B: part of `nutrition` · C: a sixth category | Medicines reveal diagnoses; you named five categories. |
| Q9 | After the link ends | **A: the athlete keeps accepted programs and received notes; the coach loses all access at once, own notes included** · B: the coach keeps their own notes | A note is about the athlete's data. |
| Q10 | How long the access log is kept | **A: 12 months** · B: for the life of the link · C: forever | Long enough to notice misuse, short enough to be defensible; legal confirms. |
| Q11 | History before the link | **A: the athlete chooses per coach — "everything" (default) or "from today"** · B: always everything · C: always from today | A coach needs history to plan; the athlete may not want to show an old cut. |
| Q12 | The word on screen | **A: human = "Coach" / «Тренер»; the AI one keeps its own name and never the bare word "Coach"** · B: rename the human role | Two things called coach on one screen will be misread. Final wording with 🌐. |
| Q13 | Start | **A: this spec now, code only after the current tasks close (roadmap rule) and you say "resume" (queue row 23 says paused by you)** · B: start building now | The roadmap forbids starting a stage ahead. |

**Q1, Garmin — what is and is not verified.** `docs/garmin-application.md` records the Developer Program Agreement as
read on 10 Dec 2026: §5.2(o) forbids passing End User Data to a third party's product without Garmin's written
approval; §4.1(b) limits use to display in the app; §6.6 asks 30 days' notice before a new display format of Garmin
data; §15.10 covers AI. Our own application told Garmin "no sharing of user data with third parties". **Unverified:**
whether a coach using our own app, with the athlete's explicit consent, is a "third party" under §5.2(o) — I could not
open the agreement from this session (the host is blocked), the copy that binds is the one Garmin sends with approval,
and no clause in our notes speaks of user-to-user sharing. So: Starter readings and activities are dropped from every
coach projection (the same filter `worker/mcp.js` already applies), the coach sees "from the watch: not shared", and
🛡 writes to Garmin. Data the athlete imported themselves (archive, files, Personal API) is the athlete's own and is
shown.

Other risks, with what holds them:

| Risk | Held by |
|---|---|
| A coach route forgets its check | the route field `coach:` and the table test (6.2); one gate function |
| A new state field leaks into a projection | allowlist per category; a test on a real state fixture fails on any key outside it |
| Revocation races a request already running | the grant is read inside the request; a test revokes between two calls and expects 403 on the second |
| Coach's device keeps data after revocation | memory only, `no-store`, drop on 403/404; a test reloads the coach's app after revocation and finds nothing |
| Double accept on two phones | deterministic program id + `SYNC_DECISIONS`; two-device test |
| Harassment through notes or invites | per-person limits, block ends everything, notes can be reported |
| Stale snapshot read as "missed" | "as of" on every view; "no data" is its own signal |
| The legal role of the coach is unclear | legal text 5 before the athlete UI ships |
| Signals need pure functions the domain does not have yet | counted in the build order (PR 9), owners named |

## 8. Build order

Small PRs, each shippable alone behind the beta switch, each with its tests. Zones per `docs/team/areas.md`; new files
get their rows in `docs/team/owners.md` (shared file, one ticket at a time) in the PR that creates them.

| PR | What | Zone | Tests (each checked by putting the defect back) |
|---|---|---|---|
| 0 | Legal: texts 1–8 of section 3, the Garmin letter, `docs/legal-questions.md`. No code | 🛡 + Opus legal | — (Ivan reads) |
| 1 | `schema.sql` + `worker/coaching.js`: links and invites; block ends a link; account erase | 🛡 | `worker-coaching-links`: **another person's link, token, id → the same 404**; caps; limits; `account-erase` |
| 2 | Grants, consent texts, grant log, `coachGate`, the `coach:` route field | 🛡 | `worker-coaching-grants`: **revocation — off, and the very next read is 403**; only the athlete can grant; outdated `v` = off; under-18 refused; routes-table rule |
| 3 | Projections per category (`worker/coaching-view.js`), Garmin filter | 🛡, ⌚ reviews the Garmin part | allowlist test on a real de-identified state; Starter data, supplements, photo days, private store absent; numbers equal the athlete's own screen for the same data |
| 4 | Access log + its athlete route + cron sweep | 🛡 | **the log**: every coach read route leaves exactly one row; none without a read; the coach cannot read or clear it |
| 5 | Client data layer `data/coaching.js`, strings `data/strings/coaching.js` (English first) | 🛡, 🌐 | contract tests against recorded replies; `cyrillic-literals` |
| 6 | Athlete screens: my coaches, the grant screen, the log, end coaching. **Pictures to Ivan first** | 🎨 Design Lead assigns (🧩 files) | `ui-inventory --grow`, layout and a11y lint, `nav-back`, `typing-survives`; e2e below |
| 7 | Offers: template, accept as a copy, `ST.coaching.dec`, `SYNC_DECISIONS` entry | 🏋 (`domain/coaching-offer.js`, plan screens), 🛡 (`data/sync.js`) | **sync on two devices**: accept on A, B does not ask and holds one program; decline travels; an old push cannot undo an answer; `sync-picks` row; `reads-dont-write` |
| 8 | Change proposals: operations, `base`, stale | 🏋, 🛡 | property test: applying the operations equals the builder doing the same edits by hand; a stale base is never applied |
| 9 | Notes and grades: server, then on the session and set | 🛡 (server), 🏋 (session screens) | author-only edit; target outside the projection → 404; push text carries no content; note survives a session edit |
| 10 | Signals as pure functions (`domain/coaching-signals.js`) + sources rows | 🧠 with 🏋, 💊 | real-data cases worked by hand; silence under the data floor; a signal never exists for an ungranted category |
| 11 | Coach dashboard, phone. **Pictures first** | 🎨 Design Lead (new `ui/screen-coaching*.js`) | lints, inventory, `state-persists` for sort and period |
| 12 | Desktop wide layout. **Opus concept and Ivan's yes first** | 🎨 Design Lead (kit, CSS) | layout lint gains a wide viewport |
| 13 | **End-to-end through `test/probe.js`**: two real accounts — invite, accept, grant, coach reads, log shows it, offer, accept, sync to a second device, note, revoke, coach sees nothing after a real reload. Then `SECURITY.md`, `ARCHITECTURE.md`, privacy and terms pages | 🛡 | the e2e itself; `docs-match-code` |

Order that cannot change: 0 before 6 (no consent screen without its legal text); 1 → 2 → 3 → 4 before any screen;
7 before 8; pictures before 6, 11 and 12.

## 9. What this spec does not decide

The look of any screen; the legal wording; prices; coaching for under-18s; photos for a coach; AI for coaches; the
Stage 2 bike toolkit itself (another audit covers that gap) — only that it fits these entities.
