# Interface and state — handoff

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
