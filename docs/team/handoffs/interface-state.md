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

## More · «Needs you» (20 Dec)

- Ivan approved variant A (mockup `p1-A`): in the new design More draws «Needs you» / «Чекає на тебе»
  between the stats and the tiles, only when something waits — one `uiRow` per part of the tab's number:
  measurements due → `msSheet()`, friend requests / new messages / workout invites → `setCrew(k);go('crew')`.
- `pulseTotal()` (`data/pulse.js`) is now `pulseOf('friends')+pulseOf('chats')+pulseOf('invites')+pulseMs()`;
  `meNeeds()` (`ui/screen-profile.js`) reads the same four selectors, so the rows always add up to the badge.
  Old design and the badge are unchanged. Strings: `profile.needs/msDue/msSub/req/msg/inv` + plural
  `reqN/msgN/invN` (VoiceOver labels with the count).
- Regression: `test/more-badge-has-a-row.test.js` (each kind of count, en/uk; fails with the section removed).
- Open: `ui-inventory --grow` on main adds 1540 controls nobody committed and `ia-map --write` then fails on
  routes not in `docs/redesign/ia.md` — not committed here; the rows only appear when something waits, which
  the lint's seed does not have.
- Same PR: a reply lost its quote the moment the next message arrived — `chatTick` (`ui/pulse-ui.js`) took the
  server's copy whole and the server keeps no reply_to. `chatCarry(old,fresh)` now runs `clKeepReplies` and keeps
  each message's quote by id from the copy on screen. Regression: `test/reply-keeps-quote.test.js`. This was the
  race that turned `chat-reply-bubble.test.js` red on CI.
