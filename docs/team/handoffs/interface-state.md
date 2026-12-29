# Interface and state — handoff

## Мій зал і Моє тіло (Іван, 25 грудня, v2)

Замість спільного вікна в «Інше» дві плитки, `gyms` і `myBody`. Обидві повертають на попередній екран через звичайну навігацію. Збереження, синхронізація, згоди й правила добору вправ без змін. Старі записи читаються напряму. Перевірку обміну зі старою версією додано в `test/gym-body.test.js`.

## Nothing opens without an account (22 Dec) — branch `pr/sign-in-first-1222`, committed, not shipped

- Ivan, 22 Dec: «щоб ти завжди мав бути залогінений». `ui/screen-signin.js` is the one screen of a phone with no session:
  picture, headline, email → code on the same screen, Google. `gated()` (`app.js`) decides it in `viewFor()`; `sheet()` opens
  nothing over it, the tab bar and the workout bar are off. Only the ABSENCE of a session gates: no connection, a failing
  server and a Wi-Fi portal's 401 page leave a signed-in person in the app.
- Order: an invitation not answered yet → under 16 → sign-in → first run → the app. A yes to the invitation leads here, Back
  returns to it. Signed in, the first run follows; the age, copy and AI questions come over it as after any sign-in.
- A session the server ended keeps the state, the place and the open workout; signing in returns there. Records made without
  an account go into the account signed into; `syncArrive` still refuses another account's data.
- The pictures: `SIGN_PICS`, one row each (id = the file in `public/img/signin/`, headline key, `wide`, `only` a language).
  Add a row, a string and a webp up to about 150 KB; nothing else. `signinOpen()` picks one that is not the last, at an
  opening, a sign-out or a refused session, never while drawing. The last one and the time the code was sent live in `ST.cloud`,
  not in `viewSet`: settings belong to the account, and writing them signed out would make its copy look unsent.
- `data/api.js`: only a JSON 401 from our own session check ends the session. A Hevy key Hevy refuses and a wrong admin code
  used to sign the person out.
- Tests: `test/signin-gate.test.js`; `test/probe.js` boots signed in, `session:false` is a phone with no session, `SIGNBACK`
  puts the seeded session back. The lints walk `signin`, `signin-wide`, `signin-code`, `signin-code-error`.
- Left in the code with nobody to see it: the first run's `auth` step, `fsauth` / `#fskeep`, `signInTop()`, the red dot,
  the signed-out friends card. Removing them is a ticket of its own.
- Open: an iOS build that offers Google sign-in must also offer an equivalent login (App Store Review Guideline 4.8): one that
  takes only name and email, lets the person hide the email and does not track for ads. Sign in with Apple is the known
  answer; not built. Whether our email code alone passes is to be checked before submitting.

## Admin panel flow and the way to sign in (21 Dec)

- Ivan, 21 Dec: «дуже заховане… пише sign in again. Я нажимаю sign in, воно пропонує sign out… Це та сама
  інформація, вона не працює»; then, signed out: «Ти повинен винести це іншою кнопкою, зробити це зрозуміліше і
  доступніше», «підсвічувати червоним… червоним маячком».
- `ui/screen-admin.js`: everything the panel knows (owner flag, hours, answers, health summary) is keyed by the session
  token (`admAccount()`): a sign-in, sign-out, a 401 or a fresh code drops it all and asks again. A refusal or failure
  is asked again after 5 s, not cached for a minute. The 12-hour rule (A8, `ADMIN.freshMs`) is untouched.
- A session past 12 h: the owner gets "Send code" to his own address (`/api/me` email) → `adminCode` screen → the code
  (`auth/verify`) swaps this session for a fresh one of the SAME account (another account's token is logged out unused),
  and the old session is logged out. No sign-out, no sync leave. A non-owner keeps the old answer.
- Ivan, 25 Dec: Admin only in Settings, between Profile and Training. `adminItem` keeps the owner check and hours. Back returns to Settings. Tested in `admin-screens`.
- Signed out: `signInTop()` (`ui/pulse-ui.js`) — one primary Sign in at the top of More and Settings → `authSheet()`;
  a red `--bad` dot (`.tdot`, "Not signed in") on the More tab (`signDot()` after `renderTabs()`) and the Profile row.
- Tests: `test/admin-screens.test.js` (the regression «after signing in again the admin panel opens…», the code flow
  against the real Worker with the letter read off the harness), `test/signin-visible.test.js`.
- Open: the beta of `uiField` sets `autocomplete=off`, so iOS does not offer the code from Mail on `adminCode`.

## One design (15 Dec) — branch `claude/one-design`, committed, not shipped

- Ivan, 15 Dec: «старого дизайну не повинно бути взагалі ні в кого»; «її взагалі не повинна бути. Тут повинен бути
  просто один дизайн… Він не повинен бути доступний, лише новий. Для всіх.» The 14 Dec state below is history.
- `ndOn()`, `ndMoveAll()`, `setNdS()` and the Settings › App switch are gone; `TABS` is the one table (Health · Sport ·
  Food · Analytics · More); a stored `newDesign:false` changes nothing; a saved `strat` tab opens cold (Health).
- Classic-only drawings went (crew's classic list and chat, the More tiles Body / Exercises / Activities / Import and data,
  the classic bar); each control is reachable in the one design — renames in `test/ui-inventory.renames.json`.
- Block fixtures of `cycleCard`, `historyStrip`, `meChart` are photographed where the one design draws them (Health,
  Sport › Gym, Analytics › Gym without the Weight mode).
- Open for Ivan: More and Health stay one column on a wide window (as on the new design since 14 Dec; desktop test
  says so); five layout-lint lines are the same old violations under the new screens' keys (12 classic lines out).

## State (14 Dec)

- The new design is everyone's design (Ivan, 14 Dec: «Він вже має бути у всіх»).
  - `ndOn()` (`ui/tabs.js`, design zone — one line, agreed with the coordinator) reads a missing
    `settings.newDesign` as ON; only a stored `false` is the classic app.
  - A `false` stored while the design was opt-in is moved once by `ndMoveAll()` (`app.js`):
    `newDesign=true`, `newDesignAll=1`, through `save()`. Both are plain settings, so `data/sync.js`
    stamps them per field and the move wins the merge over an account's older `false`. Nothing is deleted.
  - Where it runs: on window `load` when signed out (after the sync baseline, so the move is stamped),
    and at the end of `syncApply()` (`data/sync.js`, tech zone — one line beside the other arrival
    normalizers) when signed in, so a newer `false` chosen on another device arrives first and is kept.
  - `setNdS()` (Settings › App switch) writes `newDesignAll=1` with every tap: a person's answer after
    the move is never moved again.
- The switch stays (nothing goes). Label: "New design (beta)" → "New design" / «Новий дизайн»
  (Ivan, 14 Dec: «Це вже не бета»); rename in `test/ui-inventory.renames.json`.

## Decisions

- Old-design tests set `newDesign:false` at runtime after boot; the move only runs on load and on a
  sync arrival, so a test that reloads or syncs with the classic design also sets `newDesignAll:1`.
- Regression: `test/new-design-everyone.test.js` (fails with the old `ndOn()`, and without the move).

## Open

- An offline signed-in device with a legacy `false` stays classic until its first successful pull.

## Location in the profile (15 Dec)

Updated 15 Dec 2026 (session of the Location ticket).

### State

- **Location in the profile** — built on branch `loc-build` (worktree `/home/user/wt-location`), spec
  `docs/redesign/location.md` (Ivan's eight answers of 14 Dec, verbatim, in its section 8). Ivan said «Ок» on 15 Dec after seeing the
  built screens (the offers card, «Досі тут: Осло?», the Update… proposal included).
  - Model: `ST.profile.loc` and the switches `ST.profile.locShare` / `locOffers` / `locCoach`, all in
    `SYNC_DECISIONS`; readers and writers in `public/js/domain/geo.js`; the screen, its searches, "Use my location" and
    the 30-day check in `public/js/ui/screen-location.js`; `GET /api/location/guess` in `worker/index.js`.
  - City list: GeoNames cities15000 (CC BY 4.0) → `public/data/cities.json`, built by
    `docs/redesign/location-data.py`.

### Decisions

- A guess the app made is stored with `at:0`: it is not a decision and loses to any decision on any device.
- Removal is `source:'none'`, a value; a `none` is never guessed over.
- The switches sit directly on `ST.profile`, not under one parent: `syncKeepDecisions` guards a decision only where its
  parent object exists, so an old backup without the parent would have brought back none of them
  (`test/location-sync.test.js` restored-backup case).
- Ukrainian city names only where sure (UA cities by KMU-2010 transliteration, forty by hand); GeoNames' "uk" names
  are often Russian or historical and are not used.
- Ukrainian declines city names, so the question is «Досі тут: Осло?» and the body «…показує країну Швеція».

### Open

- Not built here, each its own ticket: the friend card line (reads `locShared()`), the offers (read
  `localOffersOn()`), the admin panel (reads `locSummary()`), the coach question (writes `locCoach`).
- The privacy text is unreviewed by a lawyer (L1, L3, L4 of the spec are in `docs/legal-questions.md`).
- The 1.56 MB city list is fetched on demand; whether the service worker should cache it was not decided.

## Tab badges: each tab counts what it shows (20 Dec, PR #202)

- Ivan, 20 Dec: «в More досі світиться одиничка… нічого не бачу»; «тільки в Health його можна робити»; «значок має
  світитися, якщо там щось є. І відноситься до того блоку».
- One source: `tabNeeds(tab)` / `tabNeedN(tab)` / `tabNeedAll()` (`ui/pulse-ui.js`). Health: the check-in due
  (`pulseMs()`, its `bodyDue` card). More: friend requests, new messages, workout invites (`pulseOf`), drawn as
  More · «Needs you» rows (`meNeeds`, variant A). Sport, Food, Analytics: nothing asks today — empty lists, nothing
  invented. Old design (no Health tab): the check-in stays with More, where its Body tile is.
- `renderTabs` (`ui/tabs.js`, design zone, one line) draws `badge(tabNeedN(x.id))` on every tab; `appBadge` is
  `tabNeedAll()`. `pulseTotal()` (`data/pulse.js`, tech zone) is the same sum built from the same selectors.
- More also counts the learned limits waiting for a yes (`learnProposals()`), drawn as the «Proposed limits /
  Запропоновані межі» row in «Needs you» that opens `learn`.
- Badges are rounded rectangles (`.badge` radius 5px); on the tab bar the ring around a badge is 1px (Ivan: thinner).
- Worker (tech zone, minimal): one rule for a message waiting to be read, `unreadSql` (`worker/index.js`), used by
  both `/api/pulse` (the badge) and each row of the list of chats (`/api/messages`), so the two cannot disagree
  (Rule E). It counts senders who are friends or whose chat was opened by a yes (`chat_perms` status `ok`, either
  side); not held for moderation, not across a block. A thread's ties on `created_at` are settled by `rowid`.
- Chat: `chatCarry` keeps a reply's quote when the 3-second tick takes the server's copy; a tick whose answer comes back after the thread changed on this phone (a report, a send) is dropped, so a reported message never comes back (report-everywhere, 1 in 24).
- Tests: `tab-badge-has-its-items`, `worker-unread-is-shown`, `worker-chat-list-unread` («chat list shows 1 unread
  while the badge shows none»), `worker-thread-order`, `reply-keeps-quote`, `report-stays-gone`.
- Open: `ui-inventory --grow` on main adds 1540 controls nobody committed and `ia-map --write` then fails on routes
  missing from ia.md — not committed (no new control in the unread fix).

## Settings is a screen (20 Dec)

Ivan, 20 Dec, of the Settings sheet: «Дивно працює. Попереднє меню тоді не має напевно бути попапом. Треба виправити.»
Of the pictures: «Це мене влаштовує, виглядає наче гарно, немає ніяких зауважень».

### State

- Settings is the screen `settings` (`viewSettings()`, `ui/screen-profile.js`), drawn with `uiScreen`. Its sections are the
  screens `setApp` (theme, language, units), `setNotif` and `setId` (Profile), pushed over it with `go()`. Back
  returns to Settings at the same scroll, and Settings' Back returns to More.
- `setSheet()`, `appSheet()`, `notifSheet()` and `idSheet()` keep their names, so every caller still works:
  - `setSheet()` closes any sheet. If Settings is already in the stack with only its sections above it, it cuts back
    to Settings; otherwise it calls `go('settings')`.
  - The other three call `if(setOpen(screen))go(screen)`: the go() is written out so `test/reachable.test.js` sees it.
  - None of them is in `SHEET_RETURN` any more (`ui/nav.js`, design zone, by the coordinator's ticket).
- The Profile form keeps its draft through `uiFormDef('pid')` / `uiFormDraft('pid','.k-screen')` / `uiFormDone('pid')`.
- Theme, Language and Units are the kit's `uiSeg`, drawn by the `.setpage` rules in `index.html` as they looked before
  (Ivan: «Да, мова тема одиниці підходять.»). `setSegRow()` draws one row.
- Sex, not set, is variant C (Ivan, 20 Dec: «Я б обрав би варіант… C, напевно»): the row `#p_sx` «Sex · Not set ›»
  opens a sheet (`sexAsk()`); the pick (`sexPick()`) waits on the row's `data-v` for Save, which asks to confirm
  (`saveProfile` → `sexSave`). Once set, the row is locked, as before.
- Settings · Private: the shared-patterns explanation sits under its row, with the separator under it. layout-lint
  rule `sep` holds this: a paragraph starting within --sp-2 of the line above it.
- Regression tests: `test/nav-back.test.js` › "settings is a screen and its sections open over it without jumping";
  `test/state-persists.test.js` › "sex picked on Profile…"; `test/tab-shortcuts.test.js` checks Back to the screen.

### Open

- Ivan wants Settings regrouped into folders like iPhone Settings, each opening its own screen. This is a separate
  task, with mockups first.
- Settings still carries `settings|seg` baseline lines for `#p_fmode` and the cycle row: two hand-drawn `.seg` that came
  over from the sheet. They can move to `uiSeg` the same way.

## Show / hide optional cards (21 Dec)

Ivan, 15 Dec: «ті блоки, які людям не потрібні, вони повинні мати змогу їх виключити і включити в налаштування»;
20 Dec: «Перемикачів налаштування, щоб вимикати кофеїн, вода тощо, він теж потрібен. В роботу його пустити.»
He approved the edit mode («Обидва окей») and, on 21 Dec, shipping it as it is now, with one gear per page later
(«Да, давай так, напевно.»).

### State

- `public/js/ui/card-edit.js`: `cardOn(k)` (read-only), `cardSet(k,on)` through `save()`, the edit flag through
  `viewOf`/`viewSet('cards.edit')` (value: the tab being edited, `''` when off). Water and caffeine keep their own
  stored switches (`waterOn()`, `ST.settings.cafCard`); the rest is `ST.settings.cards[k]=true/false`, synced per
  field (`['settings','cards']` in `SYNC_FIELDS`). Keys never contain a dot (`syncFlat` splits on dots):
  `ms`, `fat`, `bp`, `rec`, `water`, `caf`, `supp`, tiles `tmeasure`, `tsore`, `tpain`, `tsleep`, `tphotos`.
- Health and Food: a grey gear in the title row; tapping it shows an eye on every optional block and tile, a hidden
  one dims in place with «сховано», blocks with settings keep their gear beside the eye, «Готово» is the bottom bar
  (the tab bar steps aside). Core blocks get no control. Hidden blocks are not drawn outside edit mode.
- Tests: `test/card-hide.test.js` (a hidden card came back after reload; records untouched), rows in
  `test/state-persists.test.js`, `test/sync.test.js` (later answer wins, off included), sweep screens
  `nd-health-edit` and `nd-food-edit` for the lints.

### One way in per page (21 Dec, Варіант 3)

- Ivan, 21 Dec: «це мала бути одна шестерня на всю сторінку, а не на кожен блок»; of three pictures, «Я в кінці
  сторінки лишив би, мені здається», then «Да, роби.» No gear at the top or on any card: «Edit screen»
  (`cedFoot(tab)`) is the last button of Health and Food. In edit mode Water, Caffeine, Measurements and
  Supplements reach their settings by the word «Set up» (`cedSetBtn`, key `cards.setup`), which keeps the old
  accessible names, so ui-inventory needed no rename. Tests that opened those settings by the card gear now go
  through the edit mode; `test/card-hide.test.js` checks there is one way in and it is the page's last button.

### Open

- Not built: eyes for Sport's modes and Recipes; a Settings › «Картки» row.
- «Готово» has one `--sp-2` more bottom inset in edit mode so Food's day card line does not sit 7 px off it at
  664 px tall (layout-lint tight); it only holds for today's content.

## A sheet pulled down closes (21 Dec)

- Ivan, 21 Dec: «по свайпу даун не завжди закриває екран … Weekly Plans for Friends … swipe down не працює».
- Cause: on a build before #224 the «Weekly plan for friends» switch (`cpShareSheet`) was a section of the Settings
  *sheet*, so a pull down stepped up to Settings (ui/nav.js, «‹ Settings»), which looked like a pull that did
  nothing. On main Settings is a screen and the pull closes the switch onto it at its scroll. The phone that
  reported it was most likely still on the older cached build (the same day he wrote that the new design had not
  arrived yet). No gesture defect on main: 50 sheets pulled with a real touch, clean and with a 3 px wiggle.
- Regression: `test/sheet-pull-closes.test.js` + `-2` (real CDP touch; fails on 46408dd4f^, and with the close
  in `dragToClose` taken out).
- Open: a section whose «‹ …» link names another *sheet* still steps up on a pull (food When → Another time,
  the RIR of a set → the set before) — that is the 11 Dec «One way back» rule; if Ivan wants a pull to close
  everything, that is his call. The island (a toast) stands over the bottom of a short sheet and keeps a finger
  that lands on it (his 15 Dec decision), so a pull started on a toast does not move the sheet.

## Boot on Settings: «The app is updating» with «Cannot access 'APPVER' before initialization» (P0, 21 Dec)

- Cause: `app.js` drew the first screen (`render()`, boot) ~70 lines above `let APPVER=''`, and
  `viewSettings()` (`ui/screen-profile.js`) prints the version. A place restored onto Settings (Ivan was in
  Settings → Account) read it in the temporal dead zone. `APPVER`, `SWREG`, `SWRELOADED` now sit at the top
  of `app.js`; no other top-level `let`/`const` of `app.js` comes after the first `render()` (the other
  scripts run whole before `app.js`, so only its own lines can be in the dead zone).
- `brokenCode()` (`ui/shell.js`) no longer takes a dead-zone error ("before initialization",
  "uninitialized variable", "can't access lexical declaration") for two versions loaded: the plain
  "couldn't draw this screen" fallback with its way to the start shows instead of the update screen.
- Regression: `test/boot-every-tab.test.js` — every tab of both designs, Settings and each section over it,
  signed in and out, opened as the restored place after a real reload. Fails with the old order.
- Open: headless Chrome reported the old defect as "APPVER is not defined", which `brokenCode()` still
  counts as a version mismatch; only Safari's and Chrome's usual wording are recognised as our bug.

## P0 briefs re-checked and closed (21 Dec)

- `docs/team/p0/background-redraw.md` and `docs/team/p0/today-strip.md` were still listed as open; every point
  re-checked on main 3727e48dc and both are marked **Status: CLOSED** in place (the README says how a brief is closed).
  Root fix 54f48d2e0 (13 Dec: the sync loop, `syncShown`, `viewPut`/`viewMorph`); strip ff88e1475, 7b0db30e2, 87be45d24.
- `test/background-steady.test.js` now runs iPhone SE and 13 side by side and holds each of the six screens for 15 s
  of real time with the traced trigger armed and another device's revision merged in: no node new, no strip moved,
  no section closed, no redraw at all, at most two fetches. Mutations each red: morph off, count not lowered, pull
  redrawing with no change, a timer calling `render()`. It takes about 3 min (four browsers at once).
- New `test/today-strip-steady.test.js`: theme and language changed in Settings keep the strip on its tile; a finger
  swipe at 4× CPU costs 0 layouts and 0 style recalculations.
- Seen while tracing, not changed: a Hevy import is not run through `fixTimedRecords` until the next boot or sync,
  and a hand-built `ST.activities` is not sorted until a sync arrives; the first arrival then changes what is shown
  once (one background redraw, nodes kept). The test lets one copy come back before it measures.
- Open: the captures for Ivan (before a9cf4f8b2 / after 3727e48dc; Health, Food, Body) are with the coordinator.
  Headless Chrome loads the photos from memory at once, so the reload in the before clip is counted, not seen.

## Access and privacy (20–21 Dec)

Ivan, 20 Dec: «Треба зробити… всюди, де людина дає доступ, зручне місце, в налаштуваннях… Так само і AI»;
«От доступ і приватність, це все роби. Все як має бути.»; of the built screens «Я ж сказав, що да, підходить.»;
21 Dec: variant B, coloured tiles only on the area rows; Access and its rows grey.

### State

- #233 (e1ea10298): each AI feature on or off on its own — `ST.settings.aiFeat[k]={on,at}` (SYNC_DECISIONS
  `settings.aiFeat.*`), the phone gate `aiFeatGate` in `api()`, the account mirror `ai.<feature>` with the Worker's
  `aiFeatOff` in aiAsk / aiAskImage; the shared-patterns answer stamped `{v,at}`.
- #246 (e5f72d5f3): «Усі функції AI» is the account's `ai` consent; with a recorded no, nothing leaves for any AI
  route (`aiAllOff`, `AI_ANY_PATH`). An answer not read from the account yet is not a no.
- #236 (86b96bd84, taken over): DeepSeek removed; merged main into it.
- This PR: the screens `access` / `accAi` / `accDet` (`ui/screen-access.js`, `data/strings/access.js`), reached from
  Settings › Private (`#p_access`); the shared iOS-Settings helpers `stTile` / `stRow` / `stGroup` / `stPage` in
  `ui/shell.js` (grey tiles; `hue` only for rows that stand for an area) for the other Settings sections.
- Reading programs with AI is ONE record: `ST.settings.aiImport {v,at}`; `aiFeatRec/aiFeatWrite('import')` read and
  write it, mirrored as `ai.import` (coordinator, 21 Dec: «one decision, two places»). `test/import-switch-one.test.js`.

### Open

- The rest of Settings in the B look (Training, Food, Health & cycle sub-screens; agent a310 is mocking it).
- Decision history keeps only the latest answer per decision (no journal).
- Worktrees to remove when done: scratchpad `wt-acc`, `wt-acc2`, `wt-acc3`, `wt-acc4`, `wt-acc5`, `wt-gate`,
  `wt-m233`, `wt-nodeepseek`; refs `refs/scratch/pr224`, `refs/scratch/pr233`; a `ship-pr: work in progress`
  stash (a29d8b1c7) holding an older copy of this PR.

## Sport modes and Meditation (21 Dec)

Ivan, 21 Dec: «щоб щось можна ховати, щось можна додавати», «Да, налаштовуємо. Запускаємо.»; typed later, through the
coordinator: the eye, adding, hiding and reordering happen only inside «Редагувати екран», ending with «Готово».

### State

- `domain/sport-modes.js`: the catalogue (`SMO_CAT`), the person's list (`ST.settings.sportModes`, one plain string such
  as `run,swim,-bike,padel`; Gym is never in it and always first; `-` = hidden), its readers (`smoList`, `smoShown`,
  read-only, defaults when unwritten) and writers (`smoFlip`, `smoAdd`, `smoMove`, through `save()`; `settings` is
  per-field stamped in `SYNC_FIELDS`). A new person: Gym, Run, Swim, Bike. Someone with data: Gym, Bike, Run, Swim,
  Other plus every catalogue mode their activities belong to, in the order they first appear.
- Meditation lives in `ST.mind` (`mindAdd`, `mindRm` → `dropRec('mind')`), never in `ST.activities`: no load, no
  calories, no trained day. Synced: `SYNC_GONE`, `SYNC_HISTORY`, `SYNC_SORTED` (data/sync.js), `GONE_KINDS.mind`
  (core/store.js). It is in the backup file and comes back from it (test/meditation-backup.test.js).
- Start / Stop: `ST.settings.sportRun` = `k@t0` → `k@t0@t1` → `''`. Stop looks for a watch activity that overlaps
  the session and keeps that instead of a second record (`smoOverlap`).
- Ski seasons: `smoSeasons` (north July–June, south the calendar year; hemisphere from the place, else from the
  months); the shown season is the view choice `sport.season`.
- `ui/sport-modes.js`: the editor inside Sport's edit mode (`cedOn('sport')`, ui/card-edit.js), the picker (shared
  search `smode`), an added mode's page, Meditation's page, `srun`, `slog`, `smhist`. Connections lists Apple Health
  and Health Connect as «Скоро» and a file row (Soon); no brand in a mode's empty state.

### Open

- Meditation is not in the old Activities screen (`ui/screen-activities.js`, sport zone); it has its own page,
  history and Analytics mode.
- A hand-logged `other` session (padel…) has no MET, so the day's training kcal are unknown that day (as before).
- Apple Health Mindful minutes → `ST.mind`, and Garmin meditation/breathwork, are not imported yet.
- FIT/GPX/TCX file import is a separate ticket.
## Settings the iPhone way (21 Dec)

Updated 21 Dec 2026 (session of the iOS Settings ticket).

### State

- Settings is built like the iPhone's (Ivan, 20 Dec: variant B; 21 Dec: «Тема варіант 2… от це подобається»,
  B+ «Да, підходить тоді.»). The root has one row per section, with the value in grey. Coloured tiles are used
  only on Training, Nutrition, and Health & cycle (the area hues). The Theme row has an «Aa» tile on the three
  hues. Everything else is grey.
- Sections are screens in `SET_SCREENS`: `setTrain` (› `setEff`, `setRest`), `setFood` (› `setFoodMode`),
  `setHealth`, `setNotif` (› `setQuiet`), `setApp`, `setId`, plus a4ca's `access` / `accAi` / `accDet`. My day
  has `dayDays` (training days ticked).
- `setSheet()` no longer pops to the root. While Settings or a section is on top it redraws in place, so a switch
  on Training stays on Training and callers in other zones (`wcSheet`, `setCafCardS`, consent) did not change.
- Shared row helpers live in `ui/shell.js` after a4ca's `stTile` / `stRow` / `stGroup` / `stPage`:
  `stSwitch`, `stCheck` (a ticked choice; `o.dis` makes a disabled button), and `stAct` (a centred action, red
  when it ends something). Their CSS is in `index.html` after `.k-row.st-two`. Text is in
  `data/strings/set.js`.
- The old Privacy panel left the root (coordinator, 21 Dec): everything in it is in Access. Sign out and Delete
  account are only on Profile (#255).

### Open

- The MEV/MAV/MRV in the "count warm-ups" footer has no (i). It had none before either, because a footer is
  plain text.
- "Export & backup" from the B mock is not on the root, because of Ivan's 11 Dec rule that Settings keeps no
  second copy of More › Data (`test/new-design.test.js`). It is still a question for Ivan.

## The bar back to a running session, and its fold (22 Dec)

Ivan, 22 Dec: «коли ти виходиш з йоги в інше меню… повинна бути така ж логіка, як і на тренуваннях залом. Що ти можеш по
кліку повернутися»; «плашка повернення… мала б згортатися на сторону, де ця функція, чому вона не додана ще». Searched:
git log (all branches), `docs/`, `claude/` — no earlier request, decision or build of the fold is recorded. The docs only
say the bar is on every screen (`docs/redesign/decisions.md`, Q5). It was never written down, so it was never built.

- One bar, `#wkbar` (`ui/workout-bar.js`): `wkbKinds()` says what runs — `gym` (`ST.draft`), `run` (`ST.settings.sportRun`:
  yoga, breathing, any mode with Start / Stop). Both at once: the later start has the bar, its first key (`.wkalt`) opens the other.
  A session stopped or run out and not saved yet keeps the bar and says so; the bar never ends or writes one (`wkbRun` only reads).
- Folded: `viewOf('bar.fold')`, one choice for both kinds; key `.wkfoldb` or a sideways flick, a tap on `.wktab` opens it. The
  tab shows the rest, else a set timer, else the clock; a finished rest says «Rest is over» there for 5 s (`WKB_SAY`), the sound
  and haptic are `restCue`'s as before. `body.wkfold` keeps 46 px of room instead of 58.
- Open: mid-scroll the tab, like the bar, floats over the page; only the end of each page is kept clear of it.
- The tab is carried by the finger (Ivan, 22 Dec: «По правій стороні або по лівій стороні тягати вверх-вниз»): it lands on the
  nearer side edge at the height it was let go. `viewOf('bar.at')` = `l|r@share`, 0 over the tab bar, 1 under the app bar; the CSS
  (`.wkbar.fold`, `--wkup`, `--wktop`) turns the share into a place, so there is no JS on rotation. A quick flick inward (< 300 ms)
  opens it; the open bar thrown at an edge folds to that edge. Tab and bar are one object (`wkbMorph`): the tab is the bar pushed
  off the edge at 46/58, transform and opacity only, 380 ms on one spring curve (`wkbCurve`), interruptible (`test/bar-motion.test.js`). The open bar itself does not move up or down: it is as wide as the
  page and a vertical drag on it is the page's scroll. Not checked on a real iPhone: the system's swipe back from the left edge.
- Tests: `test/return-bar.test.js`; the fold's row in `test/state-persists.test.js`; `nd-runbar*` in `test/sweep.js`.

## OVERHUMAN Pro, the client (22 Dec)
- `core/pro.js` holds the last answer of `GET billing/me` in memory (never in ST), `proView()` turns it into the state of the screen;
  `ui/screen-pro.js` is the route `pro`, the "Plan" row on More and `proMark(feat)`, the PRO row at the AI places; texts in
  `data/strings/pro.js`, one sentence per key. `test/pro-seed.js` = the server's answers, one per state, shared by the lint walks.
- The Pro row stands only while the server says `enforced`, there is no Pro and AI is on; the app's own answer is never touched.
- "Payment received" is said only after `billing/me` answers `source:'paid'`; the address `/?pro=done` only starts the asking.
- Fields the screen reads beyond the first contract: `withdrawUntil` (the last moment to withdraw, null = over).
- What the free plan holds (Ivan, 22 Dec) comes from one map, `proFeatures` in `worker/billing.js`: `coach`, `coachSeats`, `programmes` (5),
  `statsMonths` (3). The page reads a number through `proLimit(k)`: null while nothing is enforced, with Pro, or not known.
  Programs: `planRoom()` (`domain/plan-list.js`), asked by `proDoor()` where a new one is begun; finished and archived ones take no place,
  a program from a file is never asked about, nothing is asked during a workout, whatever is over the limit stays and works.
  Statistics: `statsSince()` / `statsOpen(days)` (`domain/stats.js`), asked by the Statistics screen, the trend, the zones by year and
  the weeks stepped back; the stored choice of a period is kept; recaps, export and import never ask. `test/pro-limits.test.js`.
- Coach accounts have no screen yet: `features.coach` waits for them. The athlete never pays.
- Withdrawing is two calls: the first answers what it would be, the second carries `confirm`. Both send the language.
- The look (Ivan, 22 Dec: «треба всюди покращити візуал, бо поки погано»): the violet weight plate is the sign of Pro. One large
  picture for each state (`proHero`, `data-pic`: have, mine, fail, rack, steps, pair), pictures in `public/img/pro/`, rows in LICENSES.md.
  What Pro adds is a list in groups (`proList()`: Analysis, Food and body, Training, Other; Ivan, 25 Dec), each row only when `proAdds(k)`.
- One's own things (Ivan, 25 Dec): the free plan holds 5 own exercises, 5 own recipes, 5 own interval workouts, 2 gyms and 1 running
  mesocycle; the numbers are `PRO_ITEMS` in `worker/billing.js`. `domain/own-room.js` counts, `proDoor(why)` in `ui/screen-pro.js`
  is the door. Only one more is refused, never what is there; imports, drinks, the sync and a workout under way are never asked.
  Myo-reps, a folder's own photo and the whole Strategy stay free.
- The Pro label by a name (Ivan, 25 Dec; the violet frame came off the same day, «Рамку прибрати всім»): `proOf(h)` / `proName()` in `ui/crew-look.js`. Another
  person's is one yes or no from the server (`proAmong`), and only for a friend or someone who let you follow them.
- Connections (22 Dec: «обмежувати кількість інтеграцій не для про тарифу»): free holds 2 connected services at once, counted by the name
  of the service (`mcpServices`, `worker/mcp.js`); a third gets 402 `claude.plan` and the request is not spent. Garmin never counts.
  What is connected stays. The export has no gate in any state (`test/pro-limits.test.js`).
- The owner's list (22 Dec: «Я буду бачити весь список, що входить в Pro… я виключу звідти»): `PRO_ITEMS` in `worker/billing.js` is the one map.
  Admin › What Pro contains (`adminPro`) switches an item; tables `pro_switch` and its journal `pro_switch_log`; a missing row means Pro.
  Off = free for everybody: the AI gate, the limits, `billing/me` and the tiles (`proAdds(k)`, `core/pro.js`) read the same answer.
  A new Pro feature is a line in `PRO_ITEMS`, its words `admin.it*` and, if it has one, its tile. Never list what is not built.
- The split without payments (Ivan, 23 Dec: «Уже розподілення повинно бути»): `PRO_SPLIT` in `wrangler.toml`: `"1"` keeps the free plan's
  limits from `PRO_LAUNCH` on while nothing can be bought; shipped `"1"` since 29 Dec (Ivan), so the limits hold before the shop opens; `"0"`: they start with the shop. `billing/me` says `shop:false`, `proView()` says `soon`: no price, no button,
  no question about age. `PRO_LAUNCH` must be the day it goes live: accounts made before it have 3 months, later ones 14 days.
  The first 30 accounts are the testers (Ivan, 23 Dec): a year free, the owner's not counted; `BILL.testerSeats` / `testerMonths`, source `tester`,
  own place in `billing/me` as `seat:{n,of}`. Shown on More as a card (`proTesterCard()`), only while that year runs.
  The owner has Pro for good. Prices: `BILL.prices`, 89 kr a month, 649 kr a year.
  `PRO_LATER` names items that are not finished: free for everybody, in no list and in no tile.
- The small label is `uiPro()` (`ui/kit.js`), the one mark of Pro: a button of 44 px that always opens the Pro page (`proTap()`);
  `{in:true}` is the same shape inside a row that is itself the button. It stands beside the own name on Profile while there is Pro.
  Beside other people's names it is not built: the server does not say it per row.
- The page asks for the plan whenever it is drawn without an answer (`proNeed()`): after a sign-in onto it nothing else asked.
- Ivan's picks (23 Dec): the payment that failed (`proFail`: days left, what happened, what to do) and the payment that arrived (`proPaid`:
  the finish line, a tick, the slip; the reaction plays once, `PROUI.glad`). The order (`viewProOrder`, screen `proorder`) = variant 2
  with what the year saves, counted from the two prices (`proSaving`); it opens only while `canBuy`.
  The stay-with-Pro screen waits for his next round. The receipt is said to come by email (the seller's own docs), never to which address.
- `public/privacy.html` names Stripe and says that nothing can be bought yet: change that sentence the day the shop opens.
- Before the shop opens (listed 23 Dec, none of it built):
  - the deletion screen names a running subscription and its refund rule; an account with a paid subscription is asked about it, not deleted silently;
  - terms, version 2, with the withdrawal form;
  - the privacy page: how long payment rows are kept;
  - `PRO_YEARLY`, the seller's address and phone (`SELLER_ADDRESS`, `SELLER_PHONE`).
- Open: `/terms.html` needs the withdrawal form. Norwegian texts are not built. Not tried with the real Stripe or on a real iPhone.

## Four repeats gone (23 Dec)

Ivan, 23 Dec: «нічого зайвого бути не має. Дублікатів також», the cycle «Лише в слайдері», «Все інше публікуй».

- Analytics › Gym: the «12 weeks» card (`meChart`) is gone; Trend has its figures. All activities is the log alone: Recovery is on
  Health, This week and Triathlon on Analytics › Overall.
- `strategy` stays a route on the stack but draws Food's Strategy mode with Back (`TAB_PAGES`, ui/tabs.js); it writes no view choice.
- Health's one way to the cycle is the tile in Today; `cycleRow()` / `cycleCard()` are gone. The tile is not in `CARD_TILES`, so
  «Edit screen» cannot hide it. The date range of the next period does not fit its line (118 px): it is on the Cycle screen.
- Tests: `test/dup-*.test.js`. Block fixtures of `cycleCard` and `meChart` went with the blocks.
- Waiting for Ivan, only on the old branch `pr/no-duplicates-1223`: the measuring day (d43034d95), Sport with no plan (fda87ba6e),
  the Body links (3b0737b06).

## 26 Dec — All areas

Approved change ba8dece9 makes the All areas action above the body figures prominent. The shared index styles keep the action readable beside the hint. Local gym-body, layout and accessibility tests passed. Verify from the Health pain shortcut after #623 and deployment.

27 Dec — #629 cc5fd041 failed the timed pain Undo touch in both languages in parallel and passed alone. Run it serially and wait for the banner animation and restored record. Local test 14 passed, 0 failed. Verify the live shortcut after merge.
