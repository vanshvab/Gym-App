# Coach accounts — spec (step 1 of the build plan, 28 Dec 2026)

Roadmap stage 1 (`docs/roadmap.md`). The pause in `docs/team/queue.md` was lifted by the owner on 28 Dec
(«Зняти, звісно, паузу»). The three coach screens were approved as pictures the same day: project files
`coach-screens-2026-12-28/` (Athletes list, one athlete, workout feedback). This spec goes to the owner for a yes
before any code. Nothing here goes live before the points in `docs/ground-rules.md` 6.4 are met.

## 1. What only the owner decides (asked one at a time, in this order)

1. Company form and insurance (ground rules 6.4: «Ivan decides on the company form and insurance first»).
2. The coach agreement: a separate text a coach accepts before the first athlete (who is responsible for advice).
3. The athlete's consent text: the exact words, per category below, and what the coach may not do with the data.
4. Price: is being a coach part of Pro, of Max, or free while it is new.
5. Nutritionists: same account type with other categories, or later.

Until 1–3 are answered the feature is built behind a switch that only the owner's account (`OWNER_USER_ID`) sees.

## 2. Roles and the link

- Any adult account can become a coach (`AGE_ADULT_ONLY` already lists `coach` and `coachPhotos`; the server checks
  `account_age`, never the client). The coach accepts the coach agreement; its version and date are kept.
- The coach sends an invite (link or code, the existing `invites` flow). The athlete opens it, sees who it is and
  picks what to share. Nothing is shared by accepting an invite alone.
- Athletes under 18: no coach link for now (the roadmap asks for a separate consent rule; propose it later).
- An athlete may have more than one coach; each link has its own permissions.

## 3. What the coach can see — categories, each its own switch, all off at first

| Category | What it covers | Default |
|---|---|---|
| Training | sessions, sets, reps, weight, effort, the plan and its calendar | off |
| Volume and progress | weekly sets per muscle, estimated 1RM, PRs | off |
| Food | diary, targets, phase | off |
| Body | weight, measurements | off |
| Photos | body / progress photos (`coachPhotos`, 18+) | off |
| Recovery | sleep, HRV, readiness | off |

- Health data (GDPR Art. 9): an explicit consent per coach, naming every category it covers; text, version and date
  kept in `consents` as kind `coach:<link id>`. A new category later means asking again (ground rules 5.3).
- Never shared, whatever is switched on: notes, medicines and supplement reminders, cycle and wellbeing, injuries'
  free text, gear (ground rules 4.5), anything from Garmin / Wahoo / COROS until each partner's terms allow a third
  party (Wahoo: never).
- Taking a category back acts at once, on the server. The athlete sees a log: which coach opened what, and when.

## 4. Server

- New tables (idempotent, both databases, also created by the Worker on first use):
  `coach_links (id, coach_id, athlete_id, status, created_at, ended_at)`,
  `coach_perms (link_id, cat, granted, at, v)`,
  `coach_access_log (link_id, cat, at)` kept 12 months,
  `coach_feedback (id, link_id, workout_id, verdict, body, notes_json, at, sent_at)`.
- The coach never receives the athlete's state. Routes build a view server-side from `user_state` / `workouts`,
  filtered by the granted categories:
  `GET /api/coach/athletes` (the list with this week's counts and signals),
  `GET /api/coach/athlete/:id` (the one-athlete page), `GET /api/coach/workout/:id` (the feedback screen),
  `POST /api/coach/feedback`. Athlete side: `GET/POST /api/coach/links`, `POST /api/coach/perms`, `GET /api/coach/log`.
- Every route: who may call it, whose data it returns, a rate limit, and a test that a stranger, an ended link and a
  revoked category get 404 (ground rules 7.4). Revoking writes `ended_at` / `granted=0`; nothing is cached past it.
- Data goes to no AI (ground rules 4.3, 4.5).

## 5. Plans and feedback in the athlete's app

- A coach's plan change is a proposal: it counts only after the athlete accepts it. An assigned programme is a copy in
  the athlete's state, marked as from the coach (the existing `pdays.coachSub` text already says the app then does not
  change it).
- Feedback arrives as a record in the athlete's state (stamped `at`, in `SYNC_DECISIONS`; removed only by tombstone),
  shown on the workout: verdict, the coach's lines per exercise, the general comment. The athlete can reply in the chat.

## 6. Coach screens (the approved pictures)

- Athletes: a week card (done of planned, missed), a list split into "look now" and "on plan"; signals counted by rules
  only: a missed planned session, a new unreviewed report, nothing since a date. Too little data is silence.
- One athlete: new report on top with Review, the week as 7 day tiles (done = tick on see-through green), one lift's
  estimated 1RM with (i) and its 8-week line, sets per muscle against the plan.
- Feedback: summary of sets done of planned, each set a tile (under the plan's range = warn, missed = dashed bad),
  a coach note per exercise, a three-way verdict (On plan / Needs work / Off plan), a general comment, Send.
- Built from `ui/kit.js`, texts as `t()` keys (English first), on a computer as list + detail
  (roadmap: the coach's workplace is the wide screen). Lints and `ui-inventory` green; screenshots before publishing.

## 7. Order of work

1. This spec → owner's yes; the questions of section 1, one at a time.
2. Server tables and routes with the stranger / revoke tests (tech-lead zone).
3. Athlete side: invite, consent per category, "what my coach sees", the log, revoke (interface-state zone).
4. Feedback and proposals as stamped synced records (training zone).
5. Coach screens (new file `ui/screen-coach.js`), behind the owner-only switch.
6. Privacy page and store forms changed in the same PR that turns it on; on only after section 1 is answered.
