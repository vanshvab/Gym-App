# Coach accounts — Stage 1 specification (for Ivan's yes, before any code)

Ivan, 14 Dec: «Там мала бути екосистема для тренерів з доступами і можливістю створювати чи переглядати програми.»
Source: `docs/roadmap.md`, Stage 1. Status: **proposal — nothing here is built, nothing is built before Ivan's yes.**
Author: 🛡 Tech Lead (Fable). Visual concept and legal texts are later steps (Opus), not in this document.

Amended 14 Dec with Ivan's answers: «Для тренера треба можливість додати біо. Та один лінк. До прикладу на соц мережі.»;
on the coach as a separate (usually paid) account type, as in TrainingPeaks Coach and Hevy Coach: «Тоді так і робимо.
Покі 1 людина безкоштовно. Потім придумаємо ціни та систему.»; on location: «Треба про це одразу питати»; on switching:
«Треба свічитись між ними десь в іншому чи профілі»; on photos (Q3): «Фото, так, але користувач обирає сам»; then the answers to Q4–Q15 in section 7 (Q6 on 23 Dec).

Amended 28 Dec (the owner, by voice): the pause on coach accounts is lifted («Зняти, звісно, паузу»; nobody had recorded
who set it). The three coach screens were approved as pictures (project files `coach-screens-2026-12-28/`: athletes,
one athlete, workout feedback). Coaches and nutritionists are built **fully finished on a branch of their own and
released as their own update**, not merged into main behind a switch: «випустимо окремим оновленням, але вони мають бути
повністю готові» (store rules forbid hidden features; this replaces "behind the beta switch" in section 8). Before real
coaches come in the owner sets up an AS (ground rules 6.4); no money goes to insurance. The coach terms put on the coach
as much responsibility as the law allows: draft in project files `coach-terms-2026-12-28/draft.md`, for a lawyer to
read once. Being a coach stays 18+ (ground rules 6.4); coaching 16–17-year-olds still waits for the lawyer (1.4).

## Коротко для Івана (українською)

- Тренер — окремий тип акаунта: людина сама вмикає «Тренер» у своєму акаунті, сервер зберігає це як роль. Тренер
  тренується на своєму ж акаунті, як усі, і може сам мати тренера (вибір 14, закрито). Звʼязок «тренер ↔ атлет» окремий від дружби; запросити може будь-хто
  з двох, інший приймає.
- Поки що тренер веде **одного атлета безкоштовно**; другий звʼязок сервер відхиляє зі зрозумілим поясненням. Ціни й
  платні рівні — пізніше; ліміт читається з одного місця, тож змінити його — один рядок.
- Профіль тренера: імʼя, фото (наявний аватар), біо до 300 символів і **одне посилання** (лише https, домен видно,
  ніколи не вбудовується). Його бачать лише атлети, яких тренер запросив або веде. Біо й посилання можна поскаржитись.
- Перемикач «Атлет / Тренер» — лише в акаунтах із роллю «Тренер»: угорі Профілю, як перемикання акаунтів в Instagram,
  і той самий рядок в «Іншому» (вибір 15). Режим тренера — панель і атлети; режим атлета — застосунок як зараз.
  Обраний режим не губиться, коли iOS закриває застосунок.
- Згода — одним екраном при звʼязку: тренер просить категорії, кожна зі своєю галочкою, **жодна не відмічена
  заздалегідь**; атлет ставить потрібні й тисне «Дозволити вибране». На тому ж екрані — питання, чи бачить тренер
  твоє місто. Кожна відмічена категорія — окрема згода з текстом, датою й версією. Вимкнути пізніше — один тап, сервер
  перестає віддавати дані тієї ж миті.
- Тренер читає дані лише через сервер, по категоріях; на його пристрої вони не зберігаються. Кожне відкриття
  записується в журнал, який бачить атлет.
- Програма від тренера — пропозиція. Прийнята стає звичайною програмою атлета (копія). Зміна плану — теж пропозиція:
  «було → стане», «Застосувати» / «Лишити моє». Тренер ніколи не пише в дані атлета сам.
- Оцінка й коментар до тренування чи підходу; панель тренера з сигналами за правилами (не ШІ); мало даних — тиша.
- Модель не привʼязана до залу: план, заняття, коментар, дозвіл однакові для вело, бігу й плавання (етап 2).
- Фото тіла: **за замовчуванням тренер не бачить жодного**. Ти сам обираєш, якими поділитися — по одному або весь
  день, — і кожне прибираєш одним тапом. На сервер потрапляють лише ті, якими ти поділився, зашифровані; бачить їх лише
  твій тренер; прибрав або розірвав звʼязок — сервер їх видаляє. ШІ їх не бачить ніколи. Кожен перегляд — у журналі.
- Добавки й ліки — **окрема категорія за бажанням**: за замовчуванням вимкнена, своя галочка й своя згода, ніколи не
  разом із харчуванням.
- Атлет може мати до трьох тренерів, кожен зі своїми дозволами. Відповідати тренерові — у наявному чаті.
- На екрані людина — «Тренер» з іменем і фото; ШІ має власну назву.
- Чого тренер не бачить ніколи: цикл і самопочуття, фото, якими ти не поділився, добавки й ліки, якщо ти їх не
  відмітив, пошту.
- Веб-версія тренера — окреме робоче місце, не розтягнутий телефон: ліворуч атлети, посередині календар і план,
  праворуч деталі й коментарі; сітка «хто виконав / хто пропустив»; конструктор із перетягуванням, копіюванням тижня й
  клавішами (5.1). Атлет у браузері має сьогоднішній застосунок по центру.
- Майже всі вибори закрито твоїми відповідями (14 грудня). Відкритий лише вибір 6 (оцінка — пояснюємо окремо); вибір 1
  без відповіді, тож будується порада. Нумерація лишається:
  1. Дані Garmin тренерові: без відповіді — будується порада: **не показувати й написати в Garmin**.
  2. ~~Платно чи ні~~ — закрито: окремий акаунт тренера, 1 атлет безкоштовно, ціни потім.
  3. ~~Фото атлета для тренера~~ — закрито: так, але лише ті, що ти обираєш сам (1.8).
  4. ~~Неповнолітні~~ — закрито (15 грудня: «тренер може тренувати і 16-річних … зробити відповідно до європейської
     політики»): тренер — з 16 років (вік згоди GDPR за замовчуванням, ст. 8), молодше — ні. Перед запуском юрист.
  5. ~~Кілька тренерів~~ — закрито («Чому ні?»): так, до трьох, у кожного свої дозволи.
  6. Оцінка — **відкрито**: що це таке, пояснюємо окремо. Порада: **три рівні словами** / 1–5 / лише коментар.
  7. ~~Відповідь тренерові~~ — закрито («так»): наявний чат між тренером і атлетом.
  8. ~~Добавки й ліки~~ — закрито («За бажанням.»): окрема категорія, вимкнена за замовчуванням, своя згода.
  9. ~~Після розриву~~ — закрито («Так»): атлет лишає програми й коментарі, тренер втрачає все.
  10. ~~Журнал доступу~~ — закрито («Так»): 12 місяців.
  11. ~~Історія до звʼязку~~ — закрито («Так»): атлет обирає «все» або «від сьогодні».
  12. ~~Назва~~ — закрито («Так тренер та його імʼя з фото»): «Тренер» з іменем і фото; ШІ має власну назву.
  13. ~~Старт коду~~ — закрито («після дизайну»): код — після картинок екранів тренера й веб-версії і твого «так» на них.
  14. ~~Чи може тренер мати тренера~~ — закрито («Чому ні? На свій персональний акк…»): так.
  15. ~~Де перемикач~~ — закрито («Як радиш»): угорі Профілю, як перемикання акаунтів в Instagram, і рядок в «Іншому»;
      підтвердиш на картинках.

## 0. Decisions in one table

| # | Decision | Why |
|---|---|---|
| D1 | **Coach is a separate account type** (Ivan, 14 Dec: «Тоді так і робимо»), held as a server-side role the person turns on themselves. A coach trains on the same personal account like everyone else and can have a coach (Q14, answered). "Coach" and "athlete" stay the two ends of a **link**. | The usual practice (TrainingPeaks Coach, Hevy Coach) and the way to a paid coach tier later; one sign-in and one state model are kept. |
| D9 | The number of athletes a coach may have is read from **one place**, `coachAthleteLimit(env, coachId)`; today it returns 1 for every coach. | Pricing comes later (Ivan); a paid tier then changes one function, not the routes. No billing is designed here. |
| D2 | The link is its own model (`coach_links`), **not** the `friends` table. | Friendship is symmetric and opens the feed and chat; coaching is directional and opens health data by category. Mixing them makes one revocation mean two things. Reused from friends: the invite-token pattern (`worker/invite.js`), exact-nickname lookup, `blockBetween`, per-person limits (`social_hits`). |
| D3 | The link grants nothing. Each category is switched on by the athlete, and that act **is** the GDPR Art. 9 consent record. | One act, one record, one switch to undo it — "revoking is as easy as giving". |
| D4 | Links, grants, the log, proposals and notes live **only on the server**, never in `ST`. | Revocation must hold server-side at once; a synced copy on a phone could be stale or edited. |
| D5 | The coach reads a **projection** of the athlete's synced snapshot (`user_state`), built on the server from an allowlist per category — the way `worker/mcp.js` already reads a snapshot. | The coach's device never receives the whole state; a new field in the state is invisible until someone adds it to an allowlist. |
| D6 | The coach never writes the athlete's state. Everything the coach sends is a server row the athlete's own device turns into state through `save()` — or does not. | "Assigned program = a copy"; "a change is a proposal"; the sync rules stay exactly as they are. |
| D7 | Signals are computed by rules from the projection, in pure functions; AI sees nothing about another person. | Roadmap: "рахують правила, не ШІ"; `SECURITY.md` AI layer. |
| D8 | Entities are sport-neutral: permission (category), plan, session reference, note, proposal. Sport is a field, the sport's body is a versioned payload. | Stage 2 adds bike, run, swim without a schema change. |

Naming: the app already has an **AI coach** (`domain/coach.js`, `data/ai-coach.js`, `worker/ai-coach.js`). New code uses
`coaching` for files and state (`worker/coaching.js`, `data/coaching.js`, `domain/coaching-*.js`, `ST.coaching`) and
`coach_*` for tables, so no global collides (`test/globals.test.js`). On screen (Q12, answered): the human is "Coach" / «Тренер», always shown with their name and photo (avatar); the AI
coach keeps its own name and never the bare word "Coach".

## 1. Who and what

### 1.1 Roles

| Case | Rule |
|---|---|
| Athlete | Every account. Owner of their data. Only the athlete grants, revokes, accepts or declines. |
| Coach | An account whose **coach role** is on (1.1a). Sees what is granted, proposes, grades, comments. Owns their own program library (ordinary programs in their own state). Only a coach account can be the coach end of a link. |
| Coach with many athletes | Not yet: **1 athlete free for now** (Ivan, 14 Dec: «Покі 1 людина безкоштовно»). The server enforces it (1.5). |
| Athlete with several coaches | Yes, each link has its own grants (a strength coach and a dietitian see different things). Up to 3 (Q5, answered: «Чому ні?»), `ATHLETE_COACHES_MAX = 3`, an operational setting. |
| Coach who has a coach | **Yes** (Q14, Ivan: «Чому ні? На свій персональний акк, де він тренується як і всі інші.») — the coach trains on their own personal account like everyone else, and the athlete end of a link needs no role. A person cannot link to themselves. |
| Friends | Independent. Being friends is neither needed nor implied. |
| Blocked either way | No link possible; an existing link ends in the same batch as the block (`worker/safety.js`). |

### 1.1a The coach role

- The person turns on **Coach** in their account (account settings, a row with a short explanation). That is one
  request, `POST coach/role {on:true}`, which writes `coach_profiles.role_on = 1` and `role_at` on the server. The client
  never decides the role: every coach-side route reads it from the server row; a client flag that says "coach" opens
  nothing.
- Turning it off is allowed only with no live link as coach (`coach.role.links`: "End coaching with your athlete
  first"), so no athlete is left with a coach who cannot be reached. The profile text is kept, hidden, until it is on again.
- The role is a server field, not state: it is not in `ST`, it does not sync, there is no `SYNC_*` row for it. The
  phone learns it from `GET coach/me` and keeps it in memory only (the mode switch, 1.7, reads it from there).

### 1.1b The coach profile

Ivan, 14 Dec: «Для тренера треба можливість додати біо. Та один лінк. До прикладу на соц мережі.»

| Field | Rule |
|---|---|
| Name | The account's display name and nickname, as everywhere. |
| Photo | The existing avatar (`worker/avatar.js`). Its read rule today is "yourself or a friend"; it gains "a person linked to you as coach, or invited by you as coach" — the same rule as the profile below. No second photo store. |
| Bio | Plain text, up to **300 characters** (counted as code points after trimming), line breaks kept, nothing else. No HTML, no Markdown: stored as typed, rendered as text (`textContent`), never as markup. Control characters stripped on the server. |
| One link | **Exactly one**, optional. Server-validated: parses as a URL, scheme `https:` only (http, `javascript:`, `data:`, `mailto:` refused), a public host name (no IP literal, no `localhost`, no user:password part), length up to 200. Refused with `coach.link` and a clear message. |

How the link is shown: as its **domain in plain view** (`instagram.com/…`), tapped it opens outside the app with
`target="_blank" rel="noopener noreferrer"`; it is never fetched, previewed, unfurled or embedded — the server never
calls it and the client never loads it.

Who sees the profile: only an athlete the coach has **invited** (a live invite they opened through `invite/peek`, or a
pending request addressed to them) or **coaches** (an active link). Anyone else asking gets 404, the same as for a
nickname that does not exist. There is no public coach directory in Stage 1.

Moderation: bio and link are text the coach writes, so they go through the existing reports path (`worker/safety.js`):
a new report kind `coach_profile` (id = the coach's nickname; `content` = a snapshot of bio and link at the time of the
report). The moderator's `remove` clears bio and link (writes `''`, never deletes the row) and the owner alert says so.
Edits are rate-limited per person like other social writes.

### 1.2 Making and ending a link

States: `pending` → `active` → `ended`. One live link per (coach, athlete) pair.

| Step | Coach invites | Athlete invites |
|---|---|---|
| How | Reusable coach link (128 random bits, revocable, as `invite_links`) or the athlete's exact nickname | Single-use link, 7 days, or the coach's exact nickname |
| The other side | Athlete sees the coach's profile (1.1b) and accepts or declines | Coach sees who invites and accepts or declines |
| Requirement | The inviter must have the coach role on | The invited side must have the coach role on, else "@x is not a coach" |
| Limit | The coach's athlete limit (1.5) is checked when the link would become `active` | The same |
| On accept | Link `active`, **no grants** | Link `active`, **no grants** |
| Then | Athlete is taken to the one consent screen (section 3) | Athlete is told "X accepted" and taken to the one consent screen |

- What the coach **requests** is set on the coach side (which categories they need), but nothing is granted by an
  invitation: a leaked athlete link exposes nothing, and the athlete always sees who is on the other end before any
  category opens.
- A dead, revoked, own or blocked token answers the same 404 (as `invite/peek` does today).
- **Ending:** either side, any time, one tap plus the usual confirm. One D1 batch: link `ended`, every grant off (each
  logged), open proposals `withdrawn`. The coach's next request answers 404. Nothing is deleted from the athlete's state.
- After the end the athlete keeps accepted programs (their copies) and the notes they received; the coach sees nothing
  of the athlete any more (Q9).

### 1.3 Categories

The five categories are kinds of data, not sports, plus one optional category, `supps` (Q8). Each is one checkbox on the
consent screen at linking (section 3) and afterwards one switch under the coach's row. A further, smaller item, `city`,
is asked on the same screen (1.6).

| Key | Category | What the projection contains | Never in it |
|---|---|---|---|
| `training` | Training | Finished sessions (exercises, sets, weight, reps, RIR, duration, the lifter's session note), activities, the athlete's programs and their progress, planned sessions (`ST.cal`, Stage 2), thresholds (`ST.thr`, Stage 2) | Drafts, form drafts |
| `progress` | Volume and progress | Derived series only: weekly sets per muscle against MEV/MAV/MRV, estimated max and real best per lift, adherence; Stage 2: load, fitness, fatigue and form over time per sport | Raw sessions (that is `training`) |
| `nutrition` | Nutrition | Food diary by day (entries and totals), goals, the diet phase and its journal (`phlog`), water | Supplements and medicines (that is `supps`, never bundled here), food photos |
| `body` | Weight and measurements | Weigh-ins, the smoothed trend, measurements, body-fat readings as numbers | Body photos (only through 1.8, one by one), photo days (`profile.bp`), the photo body-fat inputs |
| `recovery` | Recovery | Sleep, HRV, resting HR, stress, soreness check-ins, the day's readiness verdict | Garmin Starter readings until Q1 is settled |
| `supps` | Supplements and medicines — **optional** (Q8, Ivan: «За бажанням.») | What the athlete takes (`ST.supps.stack`, own entries `custom`) and the taken log by day | Reported side effects (`ST.supps.fx`); anything when the box is unticked |

Outside every category, always: cycle and wellbeing (`core/private.js` — not on the server at all), body photos the
athlete has not shared one by one (1.8 — never as a category, never in bulk by default), supplements and medicines
unless `supps` is ticked, email, friends, messages, AI chats, settings, devices, the sync journal.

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

Ivan, 15 Dec (Q4): «Я думаю, що тренер може тренувати і шести на 16-річних, але зали приймають людей щось там 16 …
зробити відповідно до європейської політики». **Since 28 Dec 2026 the whole app is 18 and over (Ivan), so there is no athlete under 18; the rest of this point is from before.** **Coaching is open from 16.** GDPR Art. 8 sets 16 as the default age at
which a person consents alone to an online service; a member state may lower it to 13 (Norway chose 13), never raise
it, so 16 needs no parental consent anywhere in the EEA. Under 16 is refused: no parental-consent flow is built. The
grant route reads the birth year from the athlete's snapshot and refuses with `coach.age` when it says under 16; when it
is missing, the consent screen carries its own "I am 16 or over" confirmation, stored with the grant.
The app opens at 16 (Ivan, 15 Dec 2026: «переводь на 16+»; branch `claude/age-16`): the privacy policy and terms say
16+, the account answers "I am 16 or over" at sign-in and keeps it with the date of birth on the server
(`worker/age.js`), and the age decides on the server, never from a request. Stays 18+ in coaching: **being a coach**
(`ageAllows('coach')`, `domain/age-policy.js`; the coach terms carry obligations) and **sharing body or progress photos
with a coach** (`ageAllows('coachPhotos')`) — the coach routes, when built, read `accountAge()` and refuse both under 18.
The research and its sources: `docs/legal/age-16-research.md`.

**Health-data consent at 16 is unverified, and it is the first question for the lawyer** (`docs/legal-questions.md`,
section 11, A1): whether a 16–17-year-old's own explicit consent (Art. 9(2)(a)) to share health data with a coach is
valid without a parent in Norway and the EEA. The research reads it as very probably valid (pasient- og
brukerrettighetsloven § 4-3 puts health autonomy at 16; the GDPR sets no age for Art. 9), but no page saying so could be
opened, and nothing in coaching for 16–17-year-olds launches before a lawyer confirms it. Also before launch: the
app-store age rating; what the coach terms must say about coaching a minor (A4). Under 16 stays out of scope.

### 1.5 The athlete limit (1 free, more with Pro)

Ivan, 25 Dec, of coaches and nutritionists alike: «Тобто ти можеш мати лише одного клієнта без про.» One client without Pro,
more with it. The function below reads the plan (`proOf`), and the item enters the Pro list once coach accounts work.

Ivan, 14 Dec: «Тоді так і робимо. Покі 1 людина безкоштовно. Потім придумаємо ціни та систему.»

- One function, `coachAthleteLimit(env, coachId)` in `worker/coaching.js`, is the only place the number lives. Today it
  returns `COACH_FREE_ATHLETES = 1` for everyone (an operational setting, named as such, not a science constant).
  Later a paid tier changes what this function reads; no route, table or screen changes. **No billing is designed here.**
- What counts: links that are `pending` **or** `active` with this coach as coach. A pending one counts so a coach cannot
  send ten invitations and have them all accepted.
- Enforced on the server, inside the same D1 batch that makes the link `active` (and when a request or invitation would
  create a `pending` one): a conditional insert/update that only succeeds while the count is below the limit, so two
  athletes accepting at the same moment cannot both get in. A test runs the two accepts concurrently and expects one
  `active` and one refusal.
- The refusal is `409 coach.limit` with words on both sides. To the coach: "Coaching more than one athlete isn't
  available yet. End your current coaching link to start a new one." To the athlete accepting: "@x can't take on another
  athlete right now." The coach's reusable invite link stays valid; it simply answers the same until a place is free.
- Ending a link frees the place at once.

### 1.6 Location (asked at linking)

Per Ivan's location decision of 14 Dec («Треба про це одразу питати»), the one consent screen at linking (section 3)
also asks: **"Let your coach see your city?"** — its own checkbox, unticked by default, recorded as its own consent row
(`cat = 'city'`, with text, date, version), switched off later with one tap like any category. Only the city, never a
finer position. Where the city comes from is the location work's own field (not on main at the time of writing); the
projection reads it through that work's selector, and without a stored city the coach sees nothing either way.

### 1.7 Switching between athlete and coach

Ivan, 14 Dec: «Треба свічитись між ними десь в іншому чи профілі», and «Має бути зручно».

- Shown **only** to accounts with the coach role on (1.1a). An account without it sees no switch and the app as today.
- Two modes. **Athlete mode** is the app exactly as today (the coach's own training, food, health). **Coach mode** shows
  the coach dashboard and the athletes (section 5). Nothing from coach mode appears in athlete mode except one quiet
  badge count of things waiting.
- The mode is a **view choice**: `viewOf('coachMode', 'athlete')` / `viewSet('coachMode', 'athlete'|'coach')` (`core/view.js`),
  so it survives iOS stopping the app, and it gets its row in `test/state-persists.test.js`, read back through the
  switch's own getter. It is **not** a decision: it never goes into `SYNC_FIELDS` or `SYNC_DECISIONS` — two devices may
  sit in different modes.
- One implementation, the same in the old design and the beta (one shared component, one key in
  `test/ui-inventory.baseline.json`).

Measurable criteria for "convenient" (each a test, none a feeling):

| # | Criterion | How it is checked |
|---|---|---|
| C1 | The switch is reachable in **at most 2 taps from any screen** | probe walks every screen of the lint in both modes and counts taps to the switch |
| C2 | It sits **within thumb reach** on the phone: its tap target is in the lower two thirds of the viewport, or reached by a gesture on the tab bar | layout probe on SE / 13 / Pro Max measures the target's position |
| C3 | The **current mode is always visible**: every screen in coach mode carries a mode marker (the switcher's label or the tab bar's coach state) | probe asserts the marker on every screen in coach mode |
| C4 | **No confirmation** is asked: one tap switches, nothing else opens | probe: one tap, the other mode's home is drawn, no sheet in `#scrim` |
| C5 | The app **opens in the last mode used** | `state-persists`: switch, real reload, the mode is the one chosen |
| C6 | A 44 px tap target with an accessible name that says the mode it switches to | `layout-lint`, `a11y-lint` |

Placement — three candidates for the picture step. Ivan (Q15): «Як радиш» — **P1**, confirmed on the pictures:

| Candidate | What it is | Note |
|---|---|---|
| **P1 (recommended)** | An account-style switcher in the **Profile header** (as switching accounts in Instagram: name, small chevron, a two-row list "Athlete · Coach"), with a **mirror row in More** | Findable where Ivan looked for it (Profile, More); 2 taps from anywhere through the tab bar |
| P2 | A **long press on the Profile/More tab** opens the same two-row list, as Instagram does on its profile tab | 1 gesture from anywhere and in thumb reach, but hidden — only as an addition to P1, never alone |
| P3 | A **chip in the top bar** of coach-related screens | Always visible in coach mode (C3), but at the top of the screen (C2) and absent from athlete screens |

On desktop the same switcher sits at the top of the sidebar, above the tab list (6.7).

### 1.8 Body photos — the athlete chooses which (Q3, answered)

Ivan, 14 Dec: «Фото, так, але користувач обирає сам».

**Default: nothing.** No photo is shared by linking, by any category or by any checkbox on the consent screen at
linking. The athlete shares from the photo itself: **one photo**, or **a chosen day's set** (`profile.bp` day) — a
"Share with <coach>" action in the photo view and the day view. Each shared photo shows a mark and an **Unshare** that
works at once (one tap, no confirmation, like a category switch). A new photo added to a shared day is **not** shared
by itself; sharing a day shares the photos it holds at that moment.

**Consent — its own row, Art. 9.** Body photos are treated as special-category data (health, and they can reveal more).
- The first share with a coach shows its own consent text (version, language, hash in `coach_consent_texts`,
  `cat = 'photos'`): what the coach will see, that only the chosen photos go, that a seen photo cannot be unseen, that
  screenshots on the coach's device cannot be prevented. One tap "Share", nothing pre-ticked.
- That consent is recorded as its own `coach_grant_log` row (`cat = 'photos'`), separate from every category. Each share
  and each unshare is a further row with the photo id, so the log shows exactly which photo was shared when.
- Withdrawing the `photos` consent (one switch under the coach's row) unshares all of them at once.
- The 16+ rule of 1.4 applies unchanged.

**Storage — the minimal path.** Photos are not on the server today (`SECURITY.md`, «Фото»: IndexedDB on the phone,
`data/photos.js`, re-encoded to 1600 px, so EXIF and GPS are already gone). Only shared ones are uploaded:
- Upload on share: the device sends the already re-encoded JPEG (bytes checked as `avatarCheck` does: JPEG signature,
  frame, size and dimension caps) to `POST coach/links/:id/photos`. Nothing else ever uploads a body photo.
- **Encrypted at rest by us**, on top of the platform's own encryption: each photo gets a random AES-GCM key; the photo
  is stored encrypted in object storage (an R2 bucket `coach-photos`, new binding in `wrangler.toml`), its key is stored
  in D1 wrapped with a Worker secret (`COACH_PHOTO_KEY`, never in a file). Deleting the row and the object destroys
  the key with it.
- **Served only to the linked coach**, through `coachGate(env, me, athleteId, 'photos')` plus "this photo is shared on
  this link" — anyone else, an ended link or an unshared photo answers 404. Each view writes one `coach_access_log`
  row (`what = 'photo <id>'`).
- **Unshare or end the link = deleted on the server**, in the same request: the D1 row, its wrapped key and the R2
  object. An account erase does the same. A cron sweep removes any object with no row (a failed delete is retried, never
  left).
- **Never to AI**: the photo route and its storage do not import the AI layer (6.4); a test fails if they do.
- **The coach's device**: delivered with `Cache-Control: no-store`, as base64 inside JSON (as the avatar is), drawn from
  a `blob:` URL that is revoked when the view closes; never in `ST`, `localStorage`, IndexedDB or the service-worker
  cache. A 403/404 removes it from the screen.

**Unverified / needs a yes before PR 14:** the R2 bucket and the secret are new infrastructure (cost, the region the
bucket lives in, and that `SECURITY.md` «Фото» must be rewritten from "never on the server" to "only what you share
with a coach"). The privacy policy gains the same sentence (legal text 3).

### 1.9 Sports a coach leads (Ivan, 22 Dec) — proposal

«тренер має обирати спеціалізацію де він тренує, чи плавання, чи зал, чи вело» · «або кілька, треба все професійно і за наукою.
зроби зручно»

- `coach_profiles.sports`: one or several of `gym` `bike` `run` `swim` (the app's own sport modes). At least one is needed
  before a coach can invite. It is the coach's own description; the app does not check qualifications and says so.
- **One leading coach per sport.** When linking, the athlete picks what this coach leads (`coach_links.lead`, a subset of the
  coach's sports; nothing ticked beforehand). A sport another coach leads says so and offers "Change"; the change ends the
  old lead only after the athlete confirms. A coach can send offers only for a sport they lead; the server refuses the rest
  (`403 coach.sport`). A coach who leads nothing can still read what is granted, and write.
- Leading opens no data: consent (section 3) stays separate, and is the next screen.
- **Least data.** For `training`, a coach sees the sports they lead in full and any other sport as day, duration and load
  only, which is what planning around tired legs needs. The consent text says exactly this.
- Dropping a sport from the profile while leading an athlete in it is refused with the reason, as with the role (1.1a).
- The home, library, builder and signals follow the chosen sports. With one sport no sport switch is drawn.
- Swimming and running ship when their plan body has a validator (6.5). Until then the choice can be made, and offers in that
  sport say "not yet available". Bike needs `ST.cal` (`bike.md`, PR 4).

### 1.10 The athlete's gym (Ivan, 23 Dec) — approved

«кожен тренер може бачити що ти маєш в залі і на базі цього формує пропозицію тренування. тож він повинен мати змогу запросити
заповнення деталів залу в який ходиш»

- **What the coach sees:** each gym the athlete shares: its name and what is there and what is missing, read from the athlete's own
  record (`domain/gyms.js`). Never its place, its address, a photo or when the athlete is there. Read-only.
- **Its own grant, `gym`,** one more row on the consent screen (1.3, 3.1), unticked like the rest. A coach who may not see it
  reads "not shared", which is not the same as "not filled in": the coach is told which of the two it is only after the grant.
- **Asking.** «Ask to fill in the gym» sends one card into the chat. The athlete taps Fill in and gets the screen that is there
  already (`gymMiss`), no second form. After Done: «Show <coach> your gym?», Show or Not now. Filling in alone shares nothing.
  One open request at a time; asking again is possible once the last one is answered or after 7 days. The card stays in the chat.
- **Building.** In the coach's builder a movement the shared gym cannot do says what is missing, and the swaps the gym can do
  come first (`gymNeedMiss`). It is a hint, not a block: the coach may still send it. With several gyms the coach picks which one
  the program is for.
- **On the athlete's side** K10 stands: the program is checked once more against the gym as it is on that day.
- A gym changed after the grant is seen changed; the coach gets a line in the activity, not a notification.
- Only for a coach who leads `gym` (1.9). Whoever has no gym marks the household things on the same screen.
- Tests: no grant, no gym, also through the offers route; place and photo are never in the answer; the request twice; fill in and
  answer Not now, the coach still sees nothing; revoked, the next read is 403; a missing machine flagged and its swap doable.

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
- (`base` is narrowed by 2.6, K4.) If the program changed since `base`, the proposal is shown as out of date and is not applied; the coach is told
  (`stale`) and proposes again against the current plan. No three-way merge of training plans.
- A proposal nobody answered expires as `withdrawn` when the link ends or the coach withdraws it.

### 2.3a A suggestion is never lost (Ivan, 22 Dec)

«якщо тренер пропонує зміни до програм, то ти завжди повинен мати змогу їх знайти. десь в чаті, навіть якщо відхилить
випадково.» This rule wins over anything above that lets an offer disappear.

- Every offer, program or change, is a **card in the chat** with the coach, at the time it was sent, with its state:
  waiting, added / applied, declined, out of date, withdrawn. The same cards are listed under "Suggestions" in the chat
  header and in My coach. The card is a reference to the `coach_offers` row, never a copy of its text in a message.
- **Declining is not final.** Decline shows a toast with Undo, and later the card opens with "Apply now" (a program:
  "Add"). `decide` therefore accepts `declined` → `accepted`, for the athlete only. The answer in
  `ST.coaching.dec[offerId]` is written again with a new `at`, so the newer decision wins on every device. An accepted
  offer cannot become declined: the program is edited or deleted as any other.
- `base` is checked again at that moment. If the program has changed since, the card says so and offers to ask the
  coach for a new one; it is never applied over a different plan.
- An offer the coach withdrew stays readable but cannot be applied. No route deletes an offer; only account erase does.
- After the link ends the athlete still reads the chat and the list. A program can still be added from its card; offers
  that were open become `withdrawn` (1.2).
- Tests: decline, real reload, find it in the chat, apply; the same from a second device that held the old "no";
  declined with a changed program is not applied; the coach cannot reopen or decide an offer; the list after the link ends.

### 2.4 Where each record syncs

| Record | Where | Existing rule it joins |
|---|---|---|
| Accepted program (the copy) | `ST.mesos` | RECORD: `SYNC_GONE` `'meso'` (tombstone on delete), `SYNC_RECS` `'mesos'` (newer edit wins whole) — both already cover it |
| The athlete's answer to an offer | `ST.coaching.dec[offerId] = {id, at, v:'yes'\|'no', off:false}` | **New entry in `SYNC_DECISIONS`: `['coaching','dec','*']`** — STAMPED map, never removed, `syncKeepDecisions` and `syncGuardPush` hold it on every path; row in `test/sync-picks.test.js` |
| An applied change | the edited program in `ST.mesos` | `SYNC_RECS` `'mesos'`; the answer itself in `ST.coaching.dec` as above |
| A planned session from the coach (Stage 2) | `ST.cal[id]` with `by:{k:'coach',id}` | `SYNC_DECISIONS` `['cal','*']` (reserved in `docs/redesign/calendar.md` 8.5) |
| A threshold from the coach (Stage 2) | `ST.thr[k]` | `SYNC_DECISIONS` `['thr','*']` (exists) |
| The coach role (replaces the old `ST.settings.coachOn` idea) | server, `coach_profiles.role_on` | not in `ST`; set by the person through `POST coach/role` (1.1a) |
| Athlete / coach mode | `viewOf`/`viewSet('coachMode')` | a view choice, never synced (1.7) |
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
- Talking back: the existing chat (Q7, answered «так»).

### 2.6 Who decides: the athlete, the coach, the app, a paid plan (Ivan, 22 Dec) — order approved

«воно не має конфліктувати з апкою і всім що там є. Як працює коди є преміум і поради апки ? хто є приорітетом?»

**Order** (approved by Ivan, 22 Dec: «ок», «так»). 1. The athlete: nothing is changed without their yes, and pain, injury, illness and the age and energy floors come
before any plan. 2. The coach who leads that sport: the accepted plan stays as written. 3. The app: it counts, warns and
suggests; where no coach leads, it runs the plan exactly as today. A paid plan or a code opens features and is **never** a step
in this order. Without a coach nothing in the app changes.

**What this rests on.** The order itself is a product decision; no study ranks a coach above an app. Around it (abstracts read,
not full texts; each needs a row in `sources.md` before a number is taken from it):
[Fisher 2022](https://doaj.org/article/c04b9c0b940e4c7e8ea9674d75e929db), supervision helped strength moderately and body
composition hardly at all; [Hickmott 2022](https://pubmed.ncbi.nlm.nih.gov/35038063/), adjusting load by RIR gives strength
similar to other prescriptions, and [Zhang 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC7994759/) found it better than fixed
loads, so weights stay adjusted by the app inside the coach's rep window and RIR;
[Schumann 2022](https://pubmed.ncbi.nlm.nih.gov/34757594/), endurance and strength work together did not cost size or maximal
strength, only explosive strength, more so in one session, so two sports are a scheduling warning, never a block;
[IOC 2016](https://pubmed.ncbi.nlm.nih.gov/27535989/), poor load management is a major risk factor for injury, so the app adds
up all sports whoever leads them.

**`m.lead` on an accepted program:** `{k:'coach', id, auto:'coach'|'app', cap, at}`.
`auto:'coach'` (default): no automatic change of sets. `auto:'app'`: today's progression, inside the coach's weekly cap per
muscle (never above the athlete's own ceiling). The coach picks; the athlete sees which, and can take the lead back at any time.

**Run on the real code** (`9d43dfd3`, test data, 22 Dec: a 3-day program, 64 sets a week). "Today" is what would happen if an
accepted program were an ordinary one, as 2.2 had it.

| # | Case | Today | Rule |
|---|---|---|---|
| K1 | Good recovery, coach wrote 64 sets every week | the app makes it 64 → 72 → 80 → 88 | `auto:'coach'`: stays 64; the advice goes to both |
| K2 | Coach wrote each week himself (64, 64, 88, 88, 112) | overwritten: 64, 72, 91, 91, 104 | as K1 |
| K3 | Reps fall twice in a row | the app cuts week 4 from 64 to 48 and halves the next session | asks the athlete "Lighter today?"; that day only; the coach sees it and why |
| K4 | Coach sends a change after one normal week | the program differs from `base` though the athlete touched nothing: **every** change would be "out of date" | `base` covers only the slots the change touches, and only edits by people count |
| K5 | Change applied on the phone, a workout saved later on another device | the whole program is taken from the later device: **the coach's change is lost** | applied changes are kept on the program by offer id and applied again on arrival, once each |
| K6 | Coach writes 16 weeks or 10 sets | silently cut to 12 and 8 | builder and server refuse with the reason; never cut silently |
| K7 | Priority muscles on the coach's program | 64 → 52 sets | allowed: the athlete's act; says first that it changes the coach's plan; the coach sees it |
| K8 | Peak for a record | that day 30 → 16 sets, program intact | as K7 |
| K9 | Early deload, undo | shortens the block; undo works | the app suggests; the athlete decides; the coach sees it |
| K10 | Injured area or missing equipment | movements removed or replaced when a program is built | shown before accepting: what and why; safety wins; the coach is told only "not available", and the injury only under `recovery` |
| K11 | Poor night | hint: one rep fewer, one more in reserve | stays: today only, the plan is untouched |
| K12 | Accepting while another block runs | the old one is left unfinished, the app asks first | stays, with the existing sheet |

Cases below were worked through on the code and the rules, not run:

| # | Case | Rule |
|---|---|---|
| K13 | A change accepted during a workout | applies from the next one; the open workout keeps its plan |
| K14 | "Update the plan" after a workout | the athlete's act: allowed; the coach sees the difference |
| K15 | Two coaches, one sport | not possible: one leads (1.9) |
| K16 | Heavy legs beside a long ride, two coaches | the app compares both and offers a day; neither coach sees the other's plan |
| K17 | Coach and app both suggest a threshold | the coach's card is shown, the app's stays under it as a fact; one yes, newest `at` wins |
| K18 | App advice about sets, weekly report, AI chat | says "ask Marta" or "your plan has…", never tells to change a coach-led plan; the AI gets only "led by a coach", no name or note |
| K19 | Hard diet, coach adds sets | shown before accepting: "you are in a large deficit"; not blocked. Calorie targets stay the athlete's and the app's |
| K20 | Coaching ends | the program stays as it is; the athlete is asked once: keep it as written, or let the app run it |
| K21 | Coach silent, app sees a problem | the athlete gets the advice at once and never has to wait for the coach |
| K22 | Program already sent to a watch, then changed | the app says the watch has the old one and offers to send again |
| K23 | Friends, a block, an account erased | unchanged: 1.1, 6.3 |
| K24 | The athlete is 16–17 | can have a coach (after the lawyer); cannot be one, buy, or share photos with one |

**Codes and a paid plan.** Neither exists in the code today: there is only the invitation link between friends, and a planned
ledger of free days (`handoffs/design-f.md`, 4b). When they are built:

| # | Rule |
|---|---|
| P1 | One server function answers what is open and until when (`entitlement(env, userId)`), from a payment, a code, a referral or the owner. The client never decides. `coachAthleteLimit` (1.5) reads it. |
| P2 | Several sources: the later end wins; days from codes add up after a paid period, and are never lost. A code is used once per account. |
| P3 | An invitation (friend or coach) and a code are different things: different links and fields, and one does not replace the other while waiting. Today `ST.invite` holds one waiting invitation: it needs one per kind. |
| P4 | No code or payment opens an athlete's data, skips consent or age, or makes a suggestion apply. |
| P5 | A coach pays for places; the athlete never pays to have a coach see their data, to see suggestions, to decline or to leave. |
| P6 | When a coach's plan ends: links and programs stay, no new athlete or offer above the free limit. When the athlete's ends: accepted programs, history and export stay. |
| P7 | Pain, overload and energy warnings, consent, the log and export are never paid. |
| P8 | Paid features are 18+ (`AGE_ADULT_ONLY` has `paid`). |

Prices, and what is paid, are Ivan's to decide later; nothing here fixes them.

**Tests:** one per K1–K22 on combined data, K1–K6 first and red on today's code; a program without a coach gives the same sets
as before; K5 with two devices in both orders.

### 2.7 What people miss in other coach apps (research of 22 Dec) — proposal

Ivan approved adding these to the plan (22 Dec: «тестуй, покращуй, запускай»). On 23 Dec he turned down the redrawn editor
of `overhuman-reports/step5-2026-12-23/` («дивні кнопки юзаєш для конструктора… не зовсім як для звичайного користувача»):
**the editor that is there stays as it looks**, for the lifter and for a coach on a phone.

- **Built now for everyone** («давай, але не псуй дизайн, то критично, впроваджуй всі 3 пункти»), three additions inside
  the existing editor: the last result in an exercise's sheet (not in the row), «Copy day» in the day's menu, and Undo after
  an exercise is taken out. For a coach the last result needs the athlete's `training` grant; without it the line is absent.
- **Not in the editor: supersets, sections, tempo, a spare exercise.** A superset is made in the workout and kept in the
  program; a busy machine is answered by the swap list in the workout; tempo goes in the exercise's note. Whether a coach
  needs any of them on the desktop (5.1) is asked again with PR 8, with a mockup in the existing design.
- **Monthly summary** (`domain/coaching-month.js`, rules only, no AI): workouts and sets done of planned, missed ones by
  name, main lifts from → to, muscles under their minimum. Each part exists only for its granted category and only
  with enough data; a month with no plan shows the fact alone. The coach may send it to the chat with a note; the app
  never sends it by itself. Planned sets come from `sess.rx`, so a month before it existed shows done sets only.
- Tests: the summary against a month counted by hand, and silent for a category that is off; the last result absent without
  the grant.
- Build: the summary after PR 10.

## 3. Consent

### 3.1 One screen at linking (14 Dec)

The usual one-tap flow, built so that it is valid consent under GDPR. It **replaces** any flow where the athlete links
first and then has to find five switches.

The `supps` row is shown with its own line: it is **off by default like every row**, is its own Art. 9 consent row
(medicines can reveal a diagnosis), and is never folded into `nutrition` — ticking nutrition shares nothing from it.

1. The coach, when inviting, marks which categories they **request** (stored on the invite or request, never granted by it).
2. When the athlete accepts, one screen opens (a screen of its own, reached with `go()`, left with Back): the coach's
   name, photo and profile; then one row per **requested** category, each with its own checkbox and one plain line of what
   the coach will see, with an example; the city question (1.6); what is never shared; the link to the access log rule.
3. **Every checkbox is unticked by default** — a pre-ticked box is not consent (CJEU C-673/17, *Planet49*, 1 Oct 2019).
   There is no "select all".
4. The athlete ticks what they want and taps **Allow selected**. With nothing ticked the button reads "Continue without
   sharing" and the link is still made, with no grants.
5. The server records **each ticked category as its own consent**: one `coach_grants` row and one `coach_grant_log`
   row per category, each with the wording's `v`, `lang`, the text's hash and the time — one request, one D1 batch.
6. Categories the coach did not request are not shown on this screen; the athlete can still turn them on later.
7. Later, under the coach's row: one switch per category, **one tap, no confirmation, effective at once** (the very next
   coach read is 403). Turning one on later shows that category's consent text first and logs it the same way.

| Requirement | How it is met |
|---|---|
| Explicit, separate from the terms (Art. 9(2)(a)) | Its own screen (3.1), reached only from the link. One checkbox per category, each with what exactly the coach will see, in plain words with an example. Nothing pre-ticked; no "allow all". |
| Specific and granular | One consent row per category, never one row for the set; `city` is its own row. |
| Text, date, version stored (Art. 7(1)) | `coach_consent_texts(v, lang, body, hash)` holds every wording ever shown; `coach_grant_log` appends one row per decision: who, to whom, category, on or off, when, `v`, `lang`. `coach_grants` is the current answer. |
| Withdrawing as easy as giving (Art. 7(3)) | The same switch, one tap, no confirmation, no reason asked. "End coaching" turns all off at once. |
| A new wording asks again | A grant whose `v` is older than the current text for that category is treated as off until the athlete answers the new one. |
| Informed | The screen names the coach, says what is never shared (1.3), that already-seen data cannot be recalled, that the log exists, and how to end. |

Legal texts needed — written by 🛡 with Opus (legal), English first, Ukrainian beside, **not by this spec**:

1. The consent wording per category (five short texts, the `supps` text, the city question and the one screen's frame),
   versioned.
2. Coach terms: confidentiality, no onward sharing, no export or screenshots of athletes' data beyond coaching, what
   happens at the end, "not medical advice", athletes 16 and over and what coaching a minor asks of the coach.
3. Privacy policy: new section (coach sharing, the access log, retention), and the age line changed to 16+ (1.4).
4. Terms of use: the coach relationship, that the app is not a party to any arrangement between coach and athlete.
   Plus the photo consent text (1.8) and, in the coach terms, no saving or forwarding of an athlete's photos.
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
quick yes to nothing destructive. Same routes, same components; the layout only arranges them. The desktop is its own
designed workspace, not a stretched phone screen (5.1).

### 5.1 The coach's web version

Ivan, 14 Dec: «І має бути гарно продумана також веб версія». Content and structure only; the look is the Opus concept
with pictures for Ivan's yes.

**Same account, same data.** The web version is the same app (`public/`), the same sign-in, the same routes and the same
memory-only rule for athlete data (1.3). Nothing is desktop-only on the server.

**Breakpoints — the kit's own, nothing new** (`public/index.html`, the desktop block; `ui/desktop.js`):

| Width | Name | Coach mode | Athlete mode |
|---|---|---|---|
| < 768 | phone | one column, the screens of section 5 one at a time, Back between them | the app as today |
| ≥ 768 | tablet | athletes list as a screen, the athlete in the `--col` (720 px) column; sheets are centred dialogs (kit) | today's app, centred in `--col` |
| ≥ 1024 | desktop | sidebar (`--side-w`, 232 px) + **two panes**: athletes list · selected athlete | sidebar + today's app centred, as `test/desktop.test.js` holds it |
| ≥ 1280 | wide | sidebar + **three panes**: athletes list (left) · the athlete's calendar and plan (middle) · details and comments (right) | sidebar + today's two-column dashboards (`.dkcols`) |

Pane widths are set from the kit's spacing and column tokens (`--sp-*`, `--col`, `--side-w`), never one-off pixel
values; a new token, if needed, is added once in the kit block and named after its role (`--pane-list`, `--pane-side`).

**The wide workspace (≥ 1280).**
- *Left — athletes.* The list of section 5 with its sort (`viewOf`/`viewSet`), a search field (the shared search
  component, docked in the pane rather than full-screen, because it does not cover anything), signals as small marks.
  The selected athlete is a view choice, so a reload comes back to them.
- *Middle — calendar and plan.* The athlete's week (and month) as a grid Mon–Sun with planned against done, the
  programme's days below it; only granted categories draw anything (1.3).
- *Right — details and comments.* The selected session, set or day: its numbers, the coach's notes and grade, the
  athlete's answers (Q7), open proposals and their state. Empty: the athlete's summary.

**Many athletes at a glance — the compliance grid.** A screen of its own in coach mode (≥ 1024; on the phone a scrolling
list): rows = athletes, columns = the days of the chosen week, each cell planned / done / missed / no data (the
judging colours `ok` / `warn` / `bad` only; "no data" is neutral, never "missed" — section 5 signals). A row's end
shows the week's adherence as a number. Sort by "needs attention". Click a cell → that athlete and day in the workspace.
Only athletes who granted `training` appear with cells; others show "not shared".

**The program builder with keyboard and mouse.** The existing builder (`plan-edit.js`) in the middle pane, plus:
- drag a programme day or a single workout from the library onto a day of the athlete's calendar → it becomes an
  **offer** (2.2) — never a write into the athlete's data;
- **copy a week** (and paste it onto another week or another athlete) → one offer with the operations;
- keyboard shortcuts, listed in a "?" sheet: `j`/`k` next/previous athlete, `←`/`→` previous/next week, `n` a note on
  the selection, `c`/`v` copy/paste a week or day, `Enter` open, `Esc` close the right pane, `/` search athletes.
  Shortcuts never fire while a field has focus, and every one has a visible button that does the same (no
  keyboard-only function).
- Everything reachable by Tab in reading order, a visible focus ring, drag has a keyboard equivalent (a "Move to…"
  menu) — WCAG 2.1.1 and 2.5.7.

**The mode switch on desktop.** The same switcher as on the phone (1.7), at the top of the sidebar above the tab list;
the sidebar's tabs change with the mode. The current mode is always visible there (C3).

**The athlete's own web view.** Today's app as `test/desktop.test.js` holds it: centred column, sidebar ≥ 1024, two
columns ≥ 1280. The athlete gains only the coaching screens of build PR 6 (my coaches, consent, log), which use the
same breakpoints. No three-pane workspace for the athlete.

### 5.2 Mockups v2 (22 Dec)

Ivan, 22 Dec, of the first mockups and the review of them: «покращуй, виправляй». Of v4: «наче все ок, мені
подобається», on the condition that nothing conflicts with the app; that is 2.6, whose order he then approved.

- **Plan beside fact.** Every reviewed exercise shows what was prescribed (sets × rep window, RIR) and marks the set that
  differed, in words. Needed first: `commitSession` (`domain/meso.js`) runs `delete d.plan` when a workout is saved and
  keeps only the sets marked done, so the number of planned sets is lost. Finished sessions must keep a small
  prescription per exercise (planned sets, rep window, RIR), sync it and export it. Sessions saved before that show the
  fact alone, never a guessed plan. Goes in before PR 3; owner 🏋, the sync part 🛡. **Built first** (`sess.rx`,
  `test/session-keeps-plan.test.js`).
- **The athlete's page** carries three charts: a main lift over 8 weeks, sets per muscle done of planned, workouts done
  of planned over 6 weeks. The first two need `progress`, the plan ones `training`.
- **Review is the whole workout on one screen**: a note on any exercise, one grade and note for all of it, one Send.
- **Coach tabs** on the phone: Athletes, Programs, Chats, More. The sidebar has the same four.
- **Desktop** adds the whole block, week by week, under the calendar.
- **Where the athlete sees an offer**: a card at the top of Sport until answered, and a push with no health data in it.
- **States drawn**: invitation pending, nothing shared yet, no free place, offer out of date, switch not sent offline,
  end coaching.
- **A missed workout is `bad`** everywhere; `warn` is for "look at this".
- Recommended: build the compliance grid (5.1) only when a coach may have more than one athlete.

## 6. Data model

### 6.1 New D1 tables

All `CREATE TABLE IF NOT EXISTS`, in `schema.sql` **and** created on first use by `coachingTables(env)` through
`once()` — so both databases (the default and `env.legacy`) get them with no manual migration. Every table goes into
`ERASE` or `NOT_PERSONAL` in `worker/account.js` (`test/account-erase.test.js` fails otherwise).

| Table | Columns | Notes |
|---|---|---|
| `coach_links` | `id` PK, `coach_id`, `athlete_id`, `status`, `lead`, `invited_by`, `created_at`, `accepted_at`, `ended_at`, `ended_by` | Unique live pair: partial unique index on (`coach_id`,`athlete_id`) where `status <> 'ended'`. Indexes by coach and by athlete. |
| `coach_invites` | `token` PK, `user_id`, `as_role` (`coach`\|`athlete`), `req_cats`, `created_at`, `expires_at`, `revoked_at`, `used_at` | Coach token reusable until revoked; athlete token single use, 7 days. `req_cats`: the categories the coach requests (3.1), a list, grants nothing. |
| `coach_profiles` | `user_id` PK, `role_on`, `role_at`, `sports`, `bio`, `link`, `edited_at` | The coach role (1.1a) and the profile (1.1b). `bio` ≤ 300 code points, plain text; `link` `https:` only or `''`. Cleared by moderation with `''`, never deleted. Erased with the account. |
| `coach_grants` | `link_id`, `cat`, `granted`, `at`, `v`, PK (`link_id`,`cat`) | The current answer. Read on every coach request. `cat` includes `city` (1.6). |
| `coach_grant_log` | `id` PK, `link_id`, `athlete_id`, `coach_id`, `cat`, `granted`, `at`, `v`, `lang`, `adult` | Append-only proof of consent and withdrawal. |
| `coach_consent_texts` | `v`, `lang`, `cat`, `body`, `hash`, `created_at`, PK (`v`,`lang`,`cat`) | Every wording ever shown. `NOT_PERSONAL`. |
| `coach_offers` | `id` PK, `link_id`, `coach_id`, `athlete_id`, `kind`, `sport`, `schema`, `target`, `base`, `payload`, `note`, `status`, `created_at`, `seen_at`, `decided_at` | `kind`: `plan` `change` (Stage 2: `cal` `thr`). `status`: `open` `accepted` `declined` `withdrawn` `stale`. |
| `coach_notes` | `id` PK, `link_id`, `coach_id`, `athlete_id`, `target_k`, `target_id`, `target_sub`, `label`, `grade`, `body`, `created_at`, `edited_at`, `deleted_at`, `seen_at`, `hidden_at` | Index (`athlete_id`,`target_k`,`target_id`). |
| `coach_access_log` | `id` PK, `athlete_id`, `coach_id`, `link_id`, `cat`, `what`, `at` | Index (`athlete_id`,`at`). Swept by cron after the retention of Q10. |
| `coach_photos` | `id` PK, `link_id`, `athlete_id`, `coach_id`, `day`, `obj`, `wkey`, `bytes`, `shared_at` | One row per shared photo (1.8). `obj` = the R2 object name, `wkey` = its AES-GCM key wrapped with `COACH_PHOTO_KEY`. Deleted (row and object) on unshare, link end, consent withdrawn, account erase. |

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
| `GET coach/me` | both | session | My coach role and profile, my athlete count and limit (1.5) |
| `POST coach/role` | self | session, limit | `{on}` turns the coach role on or off (1.1a); off refused with `coach.role.links` while a link as coach is live |
| `POST coach/profile` | coach | session, role on, limit | `{bio, link}`: bio ≤ 300 code points plain text; link `https:` and a public host, else `coach.bio` / `coach.link` |
| `GET coach/profile/:nick` | athlete | invited by or linked to that coach, else 404 | Name, avatar version, bio, link (1.1b) |
| `GET coach/links` | both | session | My links in both roles; for my coaches, the grants; for my athletes, which categories are on |
| `GET`/`POST coach/invite` | both | session, per-person limit | My invite token as coach or as athlete; `{revoke:true}` replaces it |
| `GET coach/invite/peek?token=` | both | session; dead, own, blocked → 404 | Who invites, in which role |
| `POST coach/invite/accept` | both | session, limit; same 404s; coach role on; athlete limit (1.5) → `409 coach.limit` | Link `active`, no grants; opens the consent screen |
| `POST coach/links/request` | both | session, limit; exact nickname; blocked → as "no such nickname" | Link `pending` |
| `POST coach/links/:id/answer` | the invited side | link is mine and pending, else 404; athlete limit (1.5) | `active` or removed |
| `POST coach/links/:id/end` | either side | link is mine, else 404 | Ends it; grants off; offers withdrawn (one batch) |
| `GET coach/consent?lang=` | athlete | session | Current wording and `v` per category |
| `POST coach/links/:id/grants` | **athlete only** | `link.athlete_id = me`, else 404; 18+ rule; `v` is current | `{cats:{training:true,…,supps:false,city:false}}` from the one screen, or one category from a switch; one grant row and one log row **per category**, one batch |
| `GET coach/links/:id/log` | **athlete only** | `link.athlete_id = me`, else 404 | The access log, paged |
| `POST coach/links/:id/photos` | **athlete only** | `link.athlete_id = me`, else 404; `photos` consent current; bytes checked; size cap; limit | Shares one photo (or each of a day's set): upload, encrypt, row, log row |
| `DELETE coach/links/:id/photos/:pid` | **athlete only** | the photo is mine on this link, else 404 | Unshares: row, key and object deleted; log row |
| `GET coach/athletes/:id/photos` · `/photos/:pid` | coach | gate `photos` + the photo is shared on this link, else 404 | The list of shared photos by day; one photo, `no-store`, one access-log row per view |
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
| `GET coach/athletes/:id/supps` | coach | gate `supps` | What the athlete takes and the taken log by day; no side effects |
| `POST coach/athletes/:id/offers` | coach | gate `training`; payload validated per `sport` and `schema`; size cap; limit | A program or a change, as an offer |
| `POST coach/offers/:id/withdraw` | coach | I am the author, else 404 | `withdrawn` |
| `GET coach/athletes/:id/notes` | coach | gate `training` | My notes for this athlete, with seen marks |
| `POST coach/athletes/:id/notes` | coach | gate `training`; target exists in the projection, else 404; limit | A note |
| `POST`/`DELETE coach/notes/:id` | coach | I am the author **and** the link is active, else 404 | Edit; delete (stamped `deleted_at`) |

Existing routes that change: `blocks` (a block ends the link), `account/erase` (new tables), `avatar/<handle>`
(also readable by a linked or invited athlete, 1.1b), `reports` (new kind `coach_profile`), `consents` (withdrawing
`sync` leaves coaches with nothing — no extra work, the gate reads the same table), `pulse` (two more counts: offers
and notes waiting), `messages` (Q7, answered: the existing chat opens between a linked coach and athlete, and closes
when the link ends). **No route writes another person's `user_state`.**

### 6.4 What never goes to AI

- Nothing about another person: no athlete data, name, nickname or email, no shared photo, and no coach note, is ever passed to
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
| Permission | (link, category) | five categories + optional `supps` | the same; nothing per sport |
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
| `supps` consent and its projection | — (the athlete's own `ST.supps`, synced by the existing rules) | "Download my data" includes the `supps` grant rows | grant on the server; the data itself by `ST.supps`'s existing `SYNC_*` rows, unchanged | the coach's athlete view | a section in the coach's athlete view, only when ticked |
| Shared photos | the athlete's own photo (`data/photos.js`) | the athlete already holds the original; "Download my data" lists which were shared, when and with whom | server copy only while shared, deleted on unshare | the coach's athlete view | the photo's "Shared with <coach>" mark |
| Coach role and profile | — (written in the app) | "Download my data" includes role, bio, link | server (`coach_profiles`) | the gate (role), the limit | the coach's profile to invited and linked athletes |
| City consent | — | "Download my data" includes it with the other grants | server | the projection | the coach's athlete view, only when on |

## 7. Risks and open questions for Ivan

Each is a short choice. **Bold** is my recommendation; without an answer the recommendation is what gets built.
Ivan answered on 14 Dec; his words are in each row. Q1 has no answer, so its recommendation is built.

| # | Question | Options | Why the recommendation |
|---|---|---|---|
| Q1 | Garmin data shown to a coach | **A: not shown in Stage 1; write to Garmin and ask** · B: shown | See the note below. |
| Q2 | Paid or free | **Answered 14 Dec:** a separate coach account; **1 athlete free for now**, prices and the system later (Ivan: «Тоді так і робимо. Покі 1 людина безкоштовно. Потім придумаємо ціни та систему.») | Built as 1.5 and D9; no "free forever" promise; no billing designed. Money between coach and athlete stays outside the app. |
| Q3 | Can a coach see the athlete's photos | **Answered 14 Dec:** yes, but only the photos the athlete chooses (Ivan: «Фото, так, але користувач обирає сам») | Built as 1.8: off by default, shared one by one or a day at a time, unshared at once, its own Art. 9 consent, server copy only while shared, encrypted, never to AI. |
| Q4 | Minors | **Answered** (15 Dec, correcting the first reading of «Неповнолітні ок.»): «тренер може тренувати і … 16-річних … зробити відповідно до європейської політики» — **16+**, the GDPR Art. 8 default (1.4); under 16 refused | Legal check before launch (1.4). |
| Q5 | Several coaches per athlete | **Answered:** «Чому ні?» — **yes, up to 3, each with own grants** | A strength coach plus a dietitian is the common case. |
| Q6 | The grade | **Answered** (Ivan, 23 Dec, of the recommendation: «Роби так як було б правильніше і професійніше»): **A: three levels in words (on plan · needs work · off plan)** · B: 1–5 · C: comment only | Three levels fit the app's only judging colours (`ok` / `warn` / `bad`); a 5-point scale invites false precision. |
| Q7 | Talking back | **Answered:** «так» — **the existing chat opens between a linked coach and athlete** | One small server rule instead of a second chat. |
| Q8 | Supplements and medicines | **Answered:** «За бажанням.» — **a separate optional category `supps`**: off by default, its own Art. 9 consent row, never bundled with `nutrition` | Medicines can reveal diagnoses, so they get their own tick. |
| Q9 | After the link ends | **Answered:** «Так» — **the athlete keeps accepted programs and received notes; the coach loses all access at once, own notes included** | A note is about the athlete's data. |
| Q10 | How long the access log is kept | **Answered:** «Так» — **12 months** | Long enough to notice misuse, short enough to be defensible; legal confirms. |
| Q11 | History before the link | **Answered:** «Так» — **the athlete chooses per coach: "everything" (default) or "from today"** | A coach needs history to plan. |
| Q12 | The word on screen | **Answered:** «Так тренер та його імʼя з фото» — **human = "Coach" / «Тренер», shown with their name and photo (avatar); the AI keeps its own name and never the bare word "Coach"** | Final wording with 🌐. |
| Q14 | Can a coach account also have its own coach | **Answered:** «Чому ні? На свій персональний акк, де він тренується як і всі інші.» — **yes**; the coach trains on their own personal account like everyone else | The athlete end of a link needs no role (1.1). |
| Q15 | Where the athlete / coach switch lives | **Answered:** «Як радиш» — **P1: Profile header switcher (Instagram-style) with a mirror row in More**, confirmed on the pictures | Meets C1–C6 (1.7). |
| Q13 | Start | **Answered:** «після дизайну» — **code starts after the design step**: the pictures of the coach screens and the web workspace (5.1) and Ivan's yes on them, not merely after the current tasks close | The roadmap forbids starting a stage ahead. |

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
| 1 | `schema.sql` + `worker/coaching.js`: coach role and profile, links and invites, the athlete limit; block ends a link; account erase | 🛡 | `worker-coaching-links`: **another person's link, token, id → the same 404**; **the 2nd athlete is refused with `coach.limit`**, two concurrent accepts → one active; a client without the role cannot act as coach; bio > 300 and non-https / IP / `javascript:` links refused; profile 404 to anyone not invited or linked; `coach_profile` report clears bio and link; `account-erase` |
| 2 | Grants, consent texts, grant log, `coachGate`, the `coach:` route field | 🛡 | `worker-coaching-grants`: **revocation — off, and the very next read is 403**; the one-screen answer writes one grant and one log row per ticked category and none for an unticked one; `city` and `supps` are each their own row; **ticking `nutrition` alone grants nothing from `supps`**; only the athlete can grant; outdated `v` = off; under-16 refused; routes-table rule |
| 3 | Projections per category (`worker/coaching-view.js`), Garmin filter | 🛡, ⌚ reviews the Garmin part | allowlist test on a real de-identified state; Starter data, photo days, private store absent; **supplements and medicines absent from every projection unless `supps` is on, and side effects (`fx`) absent even then**; numbers equal the athlete's own screen for the same data |
| 4 | Access log + its athlete route + cron sweep | 🛡 | **the log**: every coach read route leaves exactly one row; none without a read; the coach cannot read or clear it |
| 5 | Client data layer `data/coaching.js`, strings `data/strings/coaching.js` (English first) | 🛡, 🌐 | contract tests against recorded replies; `cyrillic-literals` |
| 6 | Athlete screens: the coach's profile, the one consent screen at linking (with the city question), my coaches, the log, end coaching. Coach side: the role row, the profile form, the mode switch (1.7). **Pictures to Ivan first**, the switch placement with P1–P3 | 🎨 Design Lead assigns (🧩 files) | `ui-inventory --grow`, layout and a11y lint, `nav-back`, `typing-survives`, `form-draft` for the profile form; **consent screen: every box unticked on open, `supps` included, shown as its own row**; the coach shown with name and photo (Q12); the link renders as its domain with `rel="noopener noreferrer"` and no request to it; the switch: C1–C6 of 1.7, `state-persists` row for `coachMode`, absent without the role, the same key in old design and beta; e2e below |
| 7 | Offers: template, accept as a copy, `ST.coaching.dec`, `SYNC_DECISIONS` entry | 🏋 (`domain/coaching-offer.js`, plan screens), 🛡 (`data/sync.js`) | **sync on two devices**: accept on A, B does not ask and holds one program; decline travels; an old push cannot undo an answer; `sync-picks` row; `reads-dont-write` |
| 8 | Change proposals: operations, `base`, stale | 🏋, 🛡 | property test: applying the operations equals the builder doing the same edits by hand; a stale base is never applied |
| 9 | Notes and grades: server, then on the session and set | 🛡 (server), 🏋 (session screens) | author-only edit; target outside the projection → 404; push text carries no content; note survives a session edit |
| 10 | Signals as pure functions (`domain/coaching-signals.js`) + sources rows | 🧠 with 🏋, 💊 | real-data cases worked by hand; silence under the data floor; a signal never exists for an ungranted category |
| 11 | Coach dashboard, phone. **Pictures first** | 🎨 Design Lead (new `ui/screen-coaching*.js`) | lints, inventory, `state-persists` for sort and period |
| 12 | Desktop: the three-pane workspace, the compliance grid, builder drag / copy week / shortcuts, the sidebar mode switch (5.1). **Opus concept and Ivan's yes first** | 🎨 Design Lead (kit, CSS), 🏋 (builder) | **layout-lint at 1024, 1280 and 1440 wide**, both modes and both languages (no pane overflow, nothing past the edge, no sideways scroll); **keyboard navigation**: a probe does a whole task with the keyboard only (pick an athlete, open a day, write a note, copy a week as an offer), Tab order, visible focus, shortcuts silent in a field; **a11y-lint at desktop widths** in dark and light, the grid's cells named ("Mon, done"); `desktop.test.js` still holds the athlete view |
| 13 | **End-to-end through `test/probe.js`**: two real accounts — invite, accept, grant, coach reads, log shows it, offer, accept, sync to a second device, note, revoke, coach sees nothing after a real reload. Then `SECURITY.md`, `ARCHITECTURE.md`, privacy and terms pages | 🛡 | the e2e itself; `docs-match-code` |

| 14 | Shared photos (1.8): R2 bucket and secret (after Ivan's yes on the infrastructure), upload, encryption, `coach_photos`, routes, share and unshare on the photo and day views, the coach's view. `SECURITY.md` «Фото» rewritten. **Pictures first** | 🛡 (server, `SECURITY.md`), 🎨 Design Lead (screens) | **nothing shared by default**: a new link and every category on → zero photos reachable; **unshare → the very next coach read is 404 and the object is gone from storage**; link end, consent withdrawn and account erase delete every object; a stored object is not a readable JPEG (encrypted); one access-log row per view; no AI import; the coach's app after a real reload holds no photo bytes anywhere |

Code starts only after the design step (Q13, «після дизайну»): the pictures for PRs 6, 11, 12 and 14 and Ivan's yes on
them come before PR 1.

Order that cannot change: 0 before 6 (no consent screen without its legal text); 1 → 2 → 3 → 4 before any screen; 4 and 6 before 14;
7 before 8; pictures before 6, 11 and 12.

## 9. What this spec does not decide

The look of any screen; the legal wording; prices, paid tiers and billing (only that the limit is read from one place);
a public coach directory; coaching for under-16s; AI for coaches (photos included); the
Stage 2 bike toolkit itself (another audit covers that gap) — only that it fits these entities.
