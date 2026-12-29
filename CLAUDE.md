# OVERHUMAN — standing rules for anyone changing this repo

## English is the source language (Ivan, 11 Dec, P0 — the very first rule, above everything below)

- ENGLISH IS THE MAIN LANGUAGE. The English interface is not a translation of the Ukrainian one: every text a person
  reads is written in English first. Ukrainian is the translation, kept beside it.
- A new or changed text is a key and nothing else: `t('area.key')` (`core/lang.js`), its entry in
  `public/js/data/strings/<area>.js` with the English first and the Ukrainian beside it, `{placeholders}` for numbers and
  names, one key per sentence, plural forms where a number is counted. Never a Ukrainian or English literal in a screen.
- FORBIDDEN: adding a phrase to `DICT` (`data/i18n.js`); writing Cyrillic in a string in `public/js/` (screens, domain,
  core, app); gluing a sentence from pieces. The dictionary is run over the whole rendered page on every draw — it is the
  reason English is second-class and the app is slow — and it only ever gets shorter, by moving screens onto keys.
- `test/cyrillic-literals.test.js` blocks the push: a Cyrillic string literal under `public/js` (outside `data/`) or a
  DICT key that the baseline (`test/cyrillic-literals.baseline.json`, `test/dict-keys.baseline.json`) does not hold is a
  red test, and a reworded old line counts as new. The baseline can only fall: after moving a screen to keys run
  `node scripts/cyr-scan.js --shrink` (it refuses if anything grew) and commit the two files; on a merge conflict in them
  take either side and run `--shrink` again. Ukrainian that must stay in code (a letter range, a language detector) takes a
  `cyr-ok <why>` comment on its line. `node scripts/cyr-scan.js --report` lists the files by how much old text they carry.
- Moving a screen: take its Ukrainian phrases and their English from `DICT`, write them as keys (English first), replace the
  literals with `t()`, then delete those DICT lines. Plan and order: `claude/handoff/languages-2026-12-11.md` (project docs).

Short on purpose. Each line is a rule that has already been decided; do not reopen it in passing.

## Ground rules (Ivan, 24 Dec: «щоб кожен чат знав про це і спирався на це все»)

- Read `docs/ground-rules.md` whole before planning or changing anything: what the product is, health and safety in training,
  supplements and medicines, AI, personal data, stores and partners, security, who works on what. A later decision by Ivan is
  written there in the same PR.

## Team (13 Dec: the work moved to Claude Code)

- `docs/team/` is the source of truth for how the team works; the claude.ai project docs it came from are Ivan's archive.
  Start there: `README.md`, then `hierarchy.md` (rules 0, Q, D, E, 1–16), `areas.md` (who owns which files — one owner per
  file; shared data files one ticket at a time; `owners.md` is the same as a map: set `git config overhuman.zone <zone>`
  and ship.sh warns when a ticket touches another zone's files), `queue.md`, `p0/` (open P0 briefs with their Definition of Done).
  The product plan is `docs/roadmap.md` (Ivan's 5 stages, 10 Dec) with `docs/redesign/`: read it before planning any feature.
- Before any task: check `queue.md`, `handoffs/` and `git log` that it is not done or claimed (rule 9). Before a session
  stops, it writes `docs/team/handoffs/<area>.md` (state, decisions, open items, hashes) in its last PR (rule 15).
- Rule E, one ecosystem (Ivan, 13 Dec): a feature is not done until its data is (a) importable, (b) exportable,
  (c) synced, (d) used by every module where the evidence supports it and (e) shown where it changes a decision, each
  with a test on combined data. One import pipeline into one normalized store; modules read each other through shared
  selectors, never copies. Full text: `docs/team/hierarchy.md`.

## Nothing goes (Ivan, 10 Dec — first rule, above all others)

- Everything that is in the app stays: no visual and no function is removed. We improve, we do not make worse.
  WITHOUT permission: add new things, fix bugs, move elements and blocks between screens and reorder them, redo the
  look of what is plain text (no designed block).
  ONLY with Ivan's permission: remove anything; change the look, content or behaviour of any designed block, card,
  chart or screen (all of them, not just examples); change logic or calculations. Propose first, then wait.
- `test/ui-inventory.test.js` holds it: it walks every screen and sheet of the lint, keys each control by screen + role +
  accessible name (never class or position) and compares with `test/ui-inventory.baseline.json`. A control found on
  any screen counts as present (moving is allowed); one found nowhere is a red test and `ship.sh` stops. A rename
  Ivan confirmed goes in `test/ui-inventory.renames.json` with "дозвіл Івана, <date>". The test is
  mandatory and the baseline can only grow (`node test/ui-inventory.test.js --grow` adds new controls; the test fails
  if a committed key leaves the file). Every key also has its row in `test/ui-inventory.map.json` — where it lives
  after the redesign, checked against `docs/redesign/ia.md` by `test/ia-map.test.js` (`--write` adds rows for new keys).

## Integrations and rights (Ivan, 10 Dec)

- Integrations only through official APIs and within the service's terms: no unofficial libraries, no scraping, no
  getting round limits. Data, images and sounds are our own or under a licence that allows the use. The legal frame
  (trademarks, GDPR, app-store rules) is checked before the code is written.

## Design

- Apple / Hevy-like. Monochrome surfaces and text. Each area has one hue that says where you are — `--acc-health`,
  `--acc-train`, `--acc-food`, `--acc-stats` (More has none) — read through `--acc`, and used only on the active tab,
  the area's icons, its primary chart series and its key ring or progress (Ivan, 14 Dec: «Можна додати трошки
  кольорових фокусів у дизайн додатка, для спрощення навігації», then «Можна calm»). `ok` / `warn` / `bad` stay the
  only colours that judge; an area hue never marks a state, never colours body text and never fills a surface. Area hues
  live between sky and pink so they stay apart from `ok` / `warn` / `bad` for colour-blind eyes, except Health in Slate,
  which is cherry by Ivan's decision of 14 Dec («Можна вишневий», «K1 поки») though it sits close to `bad` for those eyes.
- The exceptions: the Water card on Food carries a faint `--water` tint on its surface, with its drop and figure in `--water` (Ivan, 15 Dec, of variant B: «Це ок»);
  the Caffeine card under it carries a faint `--caffeine` (plum; a quiet lavender in Sport) tint, with its cup, figure and
  dose bars in `--caffeine` (Ivan, 20 Dec, of variant C: «Мені подобається найбільший варіант… Оцей найбільше мені
  подобається візуально, дуже гарно»); and the due «Time to measure» card on Health
  carries a faint `--acc-health` tint on its surface while measurements are due (Ivan, 20 Dec, of variant A2: «Окей, A2,
  тоді лишаємо A2»). A ride, run or swim that stands still says so in one yellow `--pause` block over its figures (`.plt-pz`, `ui/play-tiles.js`):
  «Автопауза» or «Пауза» and the time it has stood, with the figures in that yellow while it lasts (Ivan, 29 Dec: «Так, тепер
  зрозуміло що це пауза. Топ»). In the comparison of two periods the first period is `--acc-stats` everywhere it stands — its bars, its
  line, its months and its button on the year map — and the second is grey (Ivan, 27 Dec, of the mock-up: «Виглядає гарно і
  професійно»); the colour says which period, never which is better. On that
  screen the first period always stands on the left and the second on the right, with the name and the change in the middle of
  every row (Ivan, 27 Dec, of the screen before it: «Якось все криво і не дуже зрозуміло»; of the before-and-after picture he
  chose «Так, публікуй»). No other surface takes a hue.
- The button that starts the workout (`.wkstart`) has a hue: `--acc-train` for the gym (Ivan, 22 Dec: «кнопку Start можна було б
  зробити фіолетовою … бо вона біла, вона зливається»), and on another sport's card (`.spt`) that sport's own `--sport` (Ivan,
  27 Dec: «У кожного спорту свій колір!»); cardio's start buttons (`.cd-go`, `ui/cardio.js`) take the sport's hue in the same way.
  So does the first button of somebody's profile, Message or Add friend: `--acc-train`,
  with that violet on the icons beside it and on the program's progress (Ivan, 27 Dec: «Ці написати непримітно», then «3 варіант
  ок»). No other primary button has a hue. On the profile a cover and a card in every sport's colour were refused: «Ти надто
  вдарився в крайність».
- One control height: 40px rows in tables, 44px tap targets. One corner radius per control family.
- No ovals and no circles (Ivan, 23 Dec: «ми не використовуємо овали та кола, лише прямокутиники з заокругленими кутами»): buttons, chips,
  badges, bars, dots, switches and pictures are rectangles with rounded corners, a corner under 45 % of the short side. Only the
  spinner and drawings inside an svg (rings, charts, icons) are round. `test/no-ovals.test.js` measures every screen and sheet.
- Icon buttons carry no text label where the icon is clear. Delete is the trash icon and always asks to confirm —
  except a set in the live workout: it goes at once and the island offers Undo (`delKey(…, undoText)`).
- Swipe actions are icon-only and the same height as the row's controls.
- A Save button appears only after something actually changed. Everywhere.
- Settings and secondary information sit behind a tap (summary row → sheet). No permanent captions such as "set forever".
- Every abbreviation (MEV, MAV, MRV, RIR, RPE, 1ПМ, HRV …) gets an (i) through `abbrInfo()`.
- A list of movements (exercise list, picker) shows each one as the mannequin with its target muscle lit in the body map's
  violet and its assisting muscles pale (`exPic(e, size, {fig:1})`) — Ivan's decision, 7 Dec: a photo per row did not
  say what a movement trains. For now every thumbnail everywhere is the mannequin (Ivan, 15 Dec: «Всюди поки має
  бути манекен»): `EX_THUMB_PHOTO` in `ui/muscle-icon.js` is off and comes on only on his word; the card's technique
  is not a thumbnail. With it on: elsewhere (logger, swap, a session) a thumbnail is a photo of a real person
  (free-exercise-db) OR the mannequin, never both: the photo once it has loaded (the mannequin is then taken out,
  class `in`), the mannequin while it loads, when it fails and where there is none. To show both, put them side by
  side (the card: the technique playing, then the body map) — never one over the other. A movement that names no
  muscle shows its equipment drawing. One shared sprite, `<use>` per row.
- Brand: the OH icon and the Unbounded wordmark. No "Built, not born".

## Text

- English is written first (rule at the top). The Ukrainian beside it is literary, ти-form, gender-neutral
  (`test/gender.test.js`), no Russian; the English is natural and short, the way Apple and Hevy write.
- Text lives in `public/js/data/strings/*.js` as keys, read with `t('area.key', {params})`. Nothing new goes into `DICT`
  (`data/i18n.js`, the legacy phrase dictionary): `test/cyrillic-literals.test.js` fails on it. A screen still written in
  Ukrainian is migrated whole, not patched phrase by phrase.
- Explanations in plain everyday language, with a number as the example. No term explained with another term.
- Analysis and advice only when the data backs it, with the numbers shown, most important first. Too little data is silence.

## State — every choice is kept

- Every change the lifter makes goes through `save()` in `core/store.js`. That is the one layer: it writes the whole
  state and `data/sync.js` hooks it to schedule the sync. Nothing writes storage or the network itself.
- A choice is stored as a VALUE, never as a missing field. `delete` cannot travel between devices: the merge reads the
  field straight back off whichever copy still has it, and the lifter is asked the same question again. Clearing
  something means writing `false`, `null`, `0` or `''` — all of which `syncMerge` can carry.
- A record that two devices could decide differently carries `at` — when the person decided it. `syncMerge` then takes
  the newer decision whole. Only a decision a person made is stamped; a record the app built itself never is.
- A setting that can be switched off or cleared is tracked per field: `data/sync.js` records when each one in
  `SYNC_FIELDS` was last changed, and the merge takes whichever side answered it later — off, empty and zero included.
  The list of tracked sections is the only thing to extend; the stamping happens in `save()`, never in a screen.
- Each revision on the server is claimed by a primary key before anything is written (`user_state_rev`), so two devices
  pushing from the same revision cannot both win and lose one of the two states silently.
- Removing a record from a synced list calls `dropRec(kind, id)` (`core/store.js`) in the same breath. States are merged
  by joining arrays on id, so a record this device no longer has is otherwise taken straight back off the one that
  still has it. `test/sync.test.js` scans for a removal with no tombstone nearby and fails on it.
- Every list in the state is one of five kinds, and `test/sync-picks.test.js` holds all of them and fails on a new list
  that is none: a RECORD of something that happened (tombstone, `SYNC_GONE`, usually also `SYNC_HISTORY`); a list of
  TICKS the person flips both ways (`SYNC_PICKS`); a STAMPED list whose records each carry `at` and are never removed,
  only switched off, which the test checks at the line that writes the record; or one the app only ever builds or adds
  to, which says why in a line.
  A tick is not a tombstone: a tombstone is forever, so it would make taking omega-3 again impossible. The whole list is
  one answer instead, stamped as it changes, and the side that answered later takes it entire — shorter included. A
  tombstoned kind that the merge never reads fails there too; `dropRec('bfai')` was written for months and read nowhere.
- A view choice — a tab, a period, a metric, a sort — goes through `viewOf` / `viewSet` (`core/view.js`), never a `let`
  at the top of a screen: iOS stops the app in the background and the chosen tab is gone. New ones get a row in
  `test/state-persists.test.js`, read back through the screen's own getter and asserted against the value chosen, not
  merely compared with itself — a getter that ignored storage would pass that.
- A reading does not write. State is cleaned up once where it ARRIVES — `normalizeFood()` at boot and after a sync —
  never on every read during a draw: a read that rewrites changes the state's hash and makes the sync carry news nobody
  made, and a `delete` done there cannot travel. Where a record is created lazily, the read returns the defaults
  (`mwState`, `suppState`, `gymState`, `injuries`) and the writer attaches it (`mwEdit`, `suppEdit`, `gymEdit`,
  `injuriesEdit`). `test/reads-dont-write.test.js` draws every screen and popup and fails if the stored state moves.
- A push REPLACES the account's copy; it does not merge. So the rules that protect a decision run on EVERY path, not
  only on a merge: `syncKeepDecisions` keeps a newer stamped record when an older one arrives, and `syncGuardPush`
  refuses to send a decision older than the newest this device has held. A record that two devices can decide
  differently goes in `SYNC_DECISIONS`.
- Every write to the diet phase calls `phaseNote()` (`domain/nutrition.js`), and the journal lives in `ST.phlog`. When
  the rate card asks again, `phaseStory()` says who set it and when — the same question was guessed at four times.
- A form or a sheet that takes typing keeps what is in it as it is typed, and again the moment the page is hidden
  (`visibilitychange`, `pagehide`): iOS stops a PWA in the background and the photo picker reloads the page, so the
  screen is not a place anything is kept. One layer — `uiFormDraft(id, root)` after the form is drawn,
  `uiFormDone(id)` when it is saved, `uiFormDef(id, …)` once where it is defined (`ui/form-draft.js`,
  `core/drafts.js`). A draft is kept only while something differs from what the form was drawn with, is named after
  what it edits (`ms:2026-12-07`) so two of the same form never fill each other in, and never syncs — an unfinished
  sentence is not a decision. `test/form-draft.test.js` types, hides the page, reloads for real and opens the form.
- A record of something that happened — a session, a check-in, a weigh-in, a day's photos, a meal — is removed by a
  tombstone and by nothing else. Not by a pull that takes the account's copy whole, not by a device pushing a state
  that no longer has it. `syncKeepHistory` puts back anything in `SYNC_HISTORY` that this device holds and the
  arriving state does not, and `syncPushShrinks` stops a push that would shorten a history: it fetches the account's
  copy, merges, and sends that. Both write to `ST.synclog`, the journal for this, as `phlog` is for the phase.
- A list of days arrives in order. Two copies merge by joining their lists, which appends the other side's records at
  the END, so `syncTidy` sorts every list in `SYNC_SORTED` where the state ARRIVES. Screens still never trust the
  order: "the latest check-in" is `msRows()[0]`, a sorted copy, because a read may not sort the state it is drawing.
  Ivan's 7 December measurements were in the state the whole time and the card drew November.
- `test/state-persists.test.js` is the standing claim: change a control the way its own screen changes it, reload, and
  the value is still there. A new control goes into its `CONTROLS` table. `test/sync.test.js` covers the other device.

## Search and sheets

- Search is a full screen of its own, never a sheet or a modal: field pinned at the top, results scrolling under it,
  Back returns where it came from, and the query and filters survive leaving and coming back. One shared component —
  food, exercises, friends and anything later all use it.
- A popup is for a short answer with no keyboard: a confirmation, a choice between a few things, an (i). Anything that
  takes typing is a screen of its own, reached with `go()` and left with Back. `test/no-popup-input.test.js` holds the
  list of popups that still take typing; it may only get shorter.
- One way back (Ivan, 11 Dec): Back, a sheet pulled down, its "‹ …" link and the browser's back return to exactly the
  previous place with its scroll — `ui/nav.js`. No close writes a tab or an empty stack by hand. A sheet that leads to
  a screen is in `SHEET_RETURN`, so the screen's Back reopens it; a section names its parent sheet in its backlink.
  `test/nav-back.test.js` opens every stacked screen from its parent, old design and beta, and closes it.
- A redraw nobody tapped for — the sync, a 409 merged in, Garmin, a list or a thread arriving, anything after an
  `await` or on a timer — calls `renderBg()` (`app.js`), never `render()`: while a field has the focus it waits for
  the typing to end and carries what was typed into the new drawing. `render()` is for a tap (P0, 11 Dec: the sync
  replaced the weight field under Ivan's finger). `test/typing-survives.test.js` types into every field of every
  screen, signed in, while another device saves and every timer runs.
- A popup never opens over another. `sheet()` replaces what is in the one `#scrim`, so the next step is either a screen
  of its own or new content in the same sheet — never a second one on top.
- A sheet that holds an input does not change height while the keyboard is open: it is pinned to the keyboard inset
  (`visualViewport`), never re-measured per keystroke. Its list scrolls inside it. "Searching…", "nothing found" and a
  list of results occupy the same place, and old results stay on screen until the new ones arrive.

## Layout — the kit (rule 12)

- Screens are built only from the primitives in `public/js/ui/kit.js`: `uiScreen` (page with header and Back),
  `uiBar` (the one BottomBar — bottom edge with the home-indicator inset, the keyboard's edge when it is up),
  `uiList` / `uiRow`, `uiChips`, `uiField`, `uiBtn`, `uiStack`. No one-off margins, no `position:absolute`, no inline
  spacing: spacing is the `--sp-*` tokens and the `gap` of a kit container. A primitive never has an outer margin.
- The keyboard has one implementation: `vvSync()` in kit.js keeps `--vvh` / `--vvt` / `html.kb` from `visualViewport`
  (the viewport asks for `interactive-widget=resizes-content`), plus `--kbh`, how much of the page the keyboard covers
  where iOS lays it over the page. It is the only `visualViewport` listener and refits the sheet and the chat itself.
  Every full-height layer sizes itself from those: a sheet is never taller than `--vvh`, the bottom bar stands on the
  keyboard (`bottom: --kbh`); with the keyboard up the tab bar steps aside and nothing keeps room for the home
  indicator. Tests raise the keyboard the iOS way — the window keeps its height, only `visualViewport` shrinks
  (`probe.keyboard(px, field)`); `test/keyboard-steady.test.js` types 30 characters into every field on three iPhones.
- Waiting, working, done and failed have one look, the kit's states: `uiWait` / `uiWaitIn` (spinner + what is
  happening, a live status), `uiSkel` (a list loading), `uiProgress` (a long job, `uiProgressSet` moves it),
  `uiBusy(button, work)` (spinner in the button at the same width, no second tap), `toast(msg,{kind})` for the
  result, and `haptic(kind)` — the only haptic. No still "Шукаю…" text: `test/no-static-wait.test.js` fails on a wait
  string that is not handed to the kit. With reduce-motion nothing turns or slides; a wait only breathes.
- Nothing moves sideways: screens, sheets, the search and the chat scroll only up and down (and a sheet is pulled down
  to close). A vertical scroller pins its x axis (`overflow-y:auto` alone makes `overflow-x` auto, and iOS then drags
  and bounces the whole layer sideways) — that is one rule in the kit block of `index.html`, extended there, never per
  screen. Nothing is wider than its layer. The only sideways scrollers are the deliberate strips listed in `HSCROLL` in
  the lint (cards, days, weeks, charts); they move their own content, never the screen. Swipe rows use a transform.
  The lint checks `x-scroll` / `x-axis` / `x-wide` on every screen and every sheet, three iPhones, both languages,
  with the keyboard up.
- `test/layout-lint.test.js` measures every screen on iPhone SE / 13 / Pro Max, Ukrainian and English, with and
  without the keyboard: sideways scroll, anything past the edge, text out of its box, taps under 44 px (40 in a
  logger set row), button content off-centre by more than 1.5 px, surfaces glued together, the page end under the tab
  bar, a bottom bar off the bottom edge, the old text back link. A new violation is a red test and blocks the push.
  `layout-lint.baseline.json` lists the ones not yet fixed; it may only get shorter. A screen moved onto the kit takes
  its lines out. `--report` prints them by screen.

- `test/a11y-lint.test.js` checks every screen and sheet in dark and light, both languages: text contrast WCAG AA
  (4.5:1, large text 3:1, composed through opacity and translucent backgrounds), placeholder contrast, text under
  11 px, a name for every button, link and field (a placeholder is not a name — VoiceOver gets `aria-label` from a
  key in `data/strings/a11y.js` or the area's own strings), and nothing tapped that is not a button. Its
  `a11y-lint.baseline.json` may only get shorter, like layout-lint's.

## Code

- Plain JS globals, no build step. Top-level names are unique across files (`test/globals.test.js`).
- `public/js/domain/` and `public/js/core/` never touch the DOM and never call UI helpers.
- A new script goes into `public/index.html` in load order — the one list of scripts. The service worker reads it off
  index.html when it installs (`scriptsOf` in `sw.js`); a domain file also goes into the `FILES` list of the tests that
  boot the domain. Lines every session appends to — a `<script>` line, an i18n phrase, the cache version — merge by
  themselves when two pushes add them at once (`scripts/merge-lists.js`, `.gitattributes`); any other conflict stops.
- Vendored assets only. No CDN, except the pinned exercise photo set.
- The Hevy API key is never stored.

## Tests

- Real data only. Fixtures are real Hevy/Garmin/nutrition exports and recorded, de-identified API replies; the real
  `schema.sql` and the real catalogue. No invented rows standing in for a file nobody has seen.
- The expected value is worked out independently — by hand, or from the published formula — never read off what the
  code currently returns. A test written from the output cannot fail.
- A mock behaves like the original: the same schema, the same errors, the same limits.
- Every number the logic decides with has a row in `docs/science/sources.md` (source, evidence level A–D, what it
  decides, its test) and its constant in `public/js/domain` carries `@source Snn`. `test/science-sources.test.js` fails
  on a new numeric constant with no row; its baseline (the ones not registered yet) may only get shorter (`--shrink`).
- A test that cannot fail is deleted or rewritten. Check a new one by putting the defect back: if it still passes, it
  tests nothing. Every bug gets its regression test, named after what the person saw.
- The methods, in the order they earn their keep: regression per bug; end-to-end through the running app with a real
  reload (`test/probe.js`); property-based checks of the arithmetic (volume, MEV/MRV, calories, progression) against an
  independent formula; mutation checks on the logic that decides training; contract tests against recorded API replies;
  screenshots on iPhone 13 in dark and light; and a layout-stability check.

## Working alongside other sessions

- One zone of files = one chat in a wave. Several sessions run at once, each in its own part of the code; a file
  outside your zone is touched only when the work cannot be done otherwise, minimally, and the commit says why.
  A task that fits nobody's zone goes to the coordinator, not to whichever chat is free.
- While the work is in progress, run only the tests of the files you changed. The gate on GitHub (`ci`) is what
  decides whether it is green — not a hundred runs on the way there.
- Every command that can take minutes is given a timeout, and a long one runs in the background rather than
  holding the session.

## Before pushing

1. All tests green: `node scripts/run-tests.js` (parallel; prints the failing files and "N passed, 0 failed").
   A test passes only on its "0 failed" summary — a crash, a timeout or a SKIP is a failure.
   A test that measures time or frames (a performance budget, an animation read frame by frame) writes `@serial: <why>`
   in its first lines: the runner gives it the machine alone after the parallel run. Never "try again until green".
   `node scripts/run-tests.js --weekdays` runs everything again as if today were Monday and as if it were Sunday
   (Node's clock and the page's both): a test that reads "this week" must pass on every day of it. It runs nightly.
2. UI changes are checked on a screenshot: Playwright scripts live in `/home/claude/qa` (Chrome at `/usr/bin/google-chrome`, iPhone 13, dark and light).
   Anything that drives the running app — a test or a throwaway probe — boots through `test/probe.js`. It refuses to
   measure until the language, the screen and the seeded state are each verified, and a broken assumption throws
   `ASSUMPTION BROKEN` instead of printing a line that looks like evidence. Never match a UI word without giving both
   spellings; identify a screen by selector, never by text.
3. Ship with `scripts/ship-pr.sh "English message" [paths…]` (since 14 Dec; ruleset `main-gate`: main takes only
   pull requests whose required status `ci` is green — a direct push, ship.sh's included, is refused with GH013).
   It cuts a branch from the newest main carrying your work, runs quick checks (markers, every changed .js parses),
   then the pre-flight — the no-browser tests of `scripts/preflight-tests.txt` (~10 s) on your work merged with main; red there pushes nothing, it has no skip — and warns when main's own last full run is red,
   pushes, opens the PR and turns on auto-merge (squash); it merges by itself once `ci` is green. A PR runs the tests
   its own change can reach (`scripts/ci-select.js` over the traces of main's last full run: a changed function picks the
   tests that ran it; a changed text, CSS rule or table is followed to the functions that use it; `scripts/ci-always.txt`
   runs every time), on as many machines as those tests need. Only a change to the test machinery itself (`.github/`,
   run-tests.js, the tracer, `scripts/ci-*`) means the whole suite. Main runs
   the whole suite after every merge and nightly; red there opens a `ci-red` issue. Red CI: fix on the same branch and
   run ship-pr.sh again. Red stays red — never re-run until green. Run it in the background with a long timeout; it
   waits for the verdict. `--status [PR]` says where a PR stands. The deploy stamps the cache version itself
   (`scripts/stamp-sw.js`): never bump `overhuman-vN` by hand. Never push by hand around it.
4. One PR per finished item, with a clear English message — the owner has given standing approval for this repo.
