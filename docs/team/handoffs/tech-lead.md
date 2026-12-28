# Tech Lead 🛡 — handoff (14 Dec 2026, last session before the move to Claude Code)

Area: architecture, worker/API, sync, CI, `scripts/ship.sh` and the merge queue (`docs/team/areas.md`).

## 28 Dec — tests: the scrim sweeps wait for the page, not for a clock (`test/quiet.js`)

- Why: after the selection (below) the wait for a verdict is machine time, and the heaviest sweeps spent two thirds of theirs in fixed sleeps (per case: reset 500 ms, open 450, leave 900).
- `quiet(page, most)`: animations, frame callbacks and requests are waited for in their own time; a timer due within `most` is run at once, earliest first, with what it sets in turn; a timer due later is left alone; a page that never rests gets the whole `most`. `hurry(page, 10)` plays the page's animations ten times as fast (the browser's own speed control) — only where a test judges where a screen ends up: the sheet sweep. The guard cases (they tap during a pull) and the screens sweep (theme and language changed 250 ms apart, on purpose over each other) are not hurried and keep those waits. `test/quiet.test.js` (11, real page; 6 defects put back, 6 red).
- Measured here, 4 at once: scrim-sweep-sheets ×3 581/592/581 s → 153 s each; scrim-sweep-screens 782 → 295; scrim-guard ×3 145/99/99 → 82/54/54. 48 machine-minutes → 16 (about 8 % of a full run).
- As strict: four defects put into `sheetState` on every third close, old sweep against new: a veil 600 ms after closing and a blur 300 ms after closing — the same 68 cases red in both; a veil 950 ms after closing — new 68 red, old none (the old sweep never saw it); a veil from the guard's own 900 ms timer — neither sees it (the timer is set when the pulled sheet lands, after the look).
- nav-back, the heaviest file (same day, next PR): its `settle` is `quiet(page, 450)`, not hurried; a step in the browser's history counts as in the air until its popstate. Alone on this machine 901 s → 290 s, 12 of 12. Three defects in `ui/nav.js`, old against new: Back no longer reopens the sheet, and reopens it 600 ms late — the same one case red in both; a sheet's scroll not put back — neither sees it (a gap of the test, not of the wait).
- Looked at, nothing to take: a11y-lint, typing-survives ×4 and layout-lint ×6 have one short fixed wait each; their time is the work itself. NOT the screen-stability and layout-stability families: they measure frames. 1,613 `waitForTimeout` in test/ in all.
- a11y-lint is `@serial` since 28 Dec: beside three other browsers it never ended inside its limit on CI (killed after ~14 min, then 470 s alone, on main's full runs too; two shards met the 25-minute job limit, PRs 692 and 696). Its limit is seeded from `scripts/ci-weights.json`, still 271 s from 24 Dec; refreshing that file is test machinery (every open PR runs the whole suite until main's next full run), so do it in a quiet hour. Splitting it by screens would let it share a machine again, but its baseline check ("fixed but still listed") needs all four passes of a screen in one part.

## 28 Dec — the copy's question names its whole list (Ivan said yes to it and its privacy text, 28 Dec)
- `domain/copy-list.js` says which field of the snapshot is in which group of the question; `test/copy-names-all.test.js` fails on a field in none.
  A new field: put it in a group, and if its words do not cover it, change them and the privacy page and raise `CONSENT_V.sync`
  (`data/consent.js`), which asks everyone again.
- The number in `worker/admin.js` `syncConsentV` is not the next version of this question: it belongs to a wording that says the owner can open the
  copy on request, and is set together with it (`test/worker-admin-gate.test.js`).
- Merge with `pr/store-consent-1224`: both change `CONSENT_V`, `consentRead` and the consent tests.
- The safety screen before the first workout (Ivan said yes, 28 Dec): `ui/safety.js` `safetyFirst(run)` stands at the head of every
  function that begins a workout; `test/safety-first.test.js` finds a new one without it, and a new writer of a draft or a running clock.
  Other words in substance: raise `SAFETY_V`, and everyone is asked again at their next workout.

## 28 Dec — ci: a pull request runs the tests of its own change, on as many machines as they need (Ivan: «Щось надто довго ці перевірки тривають … Покращ, оптимізуй. Зроби професійним», «під кожну фічу різні перевірки»)
- Measured first (242 runs, 25–27 Dec): 155 of 158 pull-request runs were the whole suite (834 files, ~164 machine-minutes, ten shards); the account runs 20 jobs at once (GitHub Free), so two pull requests filled it and the rest queued: median 30 min from push to verdict, 60–90 on the night of 27 Dec, the one-line job `ci` itself waited up to 24 min for a machine. 50 cancelled runs had burned 18 % of the machine time.
- Why everything ran: (a) the change was counted from the impact map's commit, so main's own merges counted as the pull request's; (b) `public/index.html` (136 of the last 250 merges), `data/strings/` (129), test helpers, app.js, core, kit, sync, worker and every `shared` file meant the whole suite by name; (c) a red main saved no map; (d) ten shards always, for one test too.
- Now (`scripts/ci-select.js`, `scripts/test-impact.js`): the change is base..head of the pull request (HEAD^1..HEAD of GitHub's merge). Only the test machinery means the whole suite (`.github/`, run-tests.js, test-impact.js, `scripts/trace/`, `scripts/ci-*`, `scripts/vendor/`). Everything else is followed: a function to the tests that ran it; a text key, a CSS rule (by the classes its selector needs) and a table to the functions that use them (`finder`: one `git grep` dump of the head, searched in memory); a script line in index.html to that script. What cannot be followed is "every test that loads it" and is said in the run's summary (`why`). `scripts/ci-always.txt` (the pre-flight list + ui-en + ui-uk, 31 files) runs on every pull request with code in it.
- The map is a few merges old: `bridge` runs to a fixpoint over map..base (a function main changed that now names what the PR changes), a test main changed or added since runs, and machinery changed on main since the map means the whole suite until main's next full run.
- The trace: `coverage.cjs` writes `fn <file> (loaded)` for every script the covered page ran. Before, a script where no named function ran had no entry and counted whole, so a test was picked for any change to any of ~230 files it had only loaded. `affected()` with `[]` units (a followed change) picks only the tests that read the file themselves.
- The workflow: one job `plan` (pick + gate self-test + the two caches) in place of plan, setup and selftest, each of which waited for a machine; the shard count comes from the plan (`TARGET_S` 480 s a shard, `MAX_SHARDS` 16; one test is one machine. Sixteen, not ten: a full shard had grown to 22 of its 25 minutes, 1,325 s on PR 676 against a plan of 753, and a shard with one red test ran past the limit and showed as cancelled); the lists travel as a job output, so shards do not pick again. The impact map is saved from a red full run too (a failed test keeps no trace: `keepTrace` in run-tests.js) and carries the durations of that run, which weigh the next plans over `ci-weights.json`.
- Not changed: main after every merge and nightly is the whole suite with the alarm; tracing stays on in pull requests (measured +3–14 % a browser test; the same conditions as main were worth more); red stays red.
- Tests: `test/ci-select.test.js` (47: own change vs drift, bridge, stale tests, machinery, none, always, texts / CSS / tables / script lines / at-load in a second repo), `test/test-impact.test.js` (17), `test/ci-shard.test.js` (dynamic shards, the workflow's shape), `test/ci-fetch.test.js` (the caches are plan's), `test/run-tests.test.js` (a failed test keeps no trace). Each new case was checked by putting the defect back (14 mutations, 14 red).
- What it is worth, measured and not hoped: a full traced run in the session (834 files, 2 h 40) gave a map, and the last 60 merges were replayed against it (each as a pull request on its parent). The sound pick — every test that could see the change — is a median of 602 of 834 tests and 83 % of the suite's machine time on average (150 machine-minutes against 180); 7 of 60 merges need under 30 minutes of one machine, 51 still take 13 shards or more. Why not less: booting the app runs about 1,700 functions and 535 tests boot it, so a change to the kit, the tabs, app.js or any statement that runs at load is seen by all of them (30 of 60 merges touch such code); and the 31 broadest tests (ui-inventory, a11y-lint, layout-lint 1-5, scrim-sweep, typing-survives, no-ovals, top-clear …) walk every screen, so nearly any UI change picks them, and they are 28 % of the suite's time. The replay found two faults, fixed here: tests were collected for every class of a selector (`.pp-read .d` took the 850 files that hold the word "d"), and a rule was followed by the class with the fewest writing functions, not by the one the fewest tests ran (`opt.reach`).
- The same replay, for the two changes that would cut deeper (not built; the first changes what the gate promises, so it is Ivan's): (1) a pull request runs the tests of its feature — tests that ran a changed function fewer than 200 tests run, tests that name a changed core function or its file, changed tests, the always list — and main's full run after the merge catches the rest: 55-59 % of the machine time; (2) the broad tests take a list of screens and walk only the changed ones in a pull request: 56 % alone, 34-40 % with (1).
- Open, in order of worth: (1) the sweep tests (scrim-sweep, nav-back, layout-lint, a11y-lint, screen-stability …, ~45 files, about half of the suite's time) load every screen, so most UI changes still pick them: let them take a list of screens and run only the changed ones in a pull request; (2) `@serial` tests run uncovered and count by whole files; (3) a change to a table is followed by the table's name, not by the key that changed; (4) GitHub Pro (40 jobs at once in place of 20) is Ivan's call.
- This session's Chrome is 159.0.8154.112, ci.yml pins 158.0.8127.107: `CI pins the browser this machine runs` is red HERE only.

## 24 Dec — store review points 10, 12, 13 (Ivan: «теж виправляй»)
- 10: deleting the account is `eraseStart` (one page, Stay and Delete equal) → `erase` (the code from the letter). `eraseStay` and the sentence typed by hand are gone; the server's rule is unchanged: no deletion without the emailed code.
- 12: `settings.suppNames` (off at first). `POST supps {names:true}` is the only thing that lets a name into `supp_plans` and into the push; anything else, an old phone or an old row included, gives the nameless text. The app has no reminder built on the phone; a native shell that adds one must follow the same setting.
- 13: `wordsRefused(text)` in `worker/moderation.js` is the one question for words others read: `text.sexual`, `text.abuse` or ''. A sentence judged wrongly goes first into a list of `test/moderation-threats.test.js`, then into the patterns.

## 24 Dec — store sign-in: Apple, the reviewer, the age range (Ivan: «виправляй все», «теж виправляй»)
- `worker/apple.js` + `ui/account.js` (`appleMay`, `googleMay`): in the App Store app Google shows only while Apple's button does (server secrets `APPLE_*` + the shell's sheet + Apple's logo file). `/api/auth/options` says what the server has. Refresh tokens in `apple_tokens`, revoked at deletion, retried by the cron.
- `worker/review.js`: `REVIEW_EMAIL` + `REVIEW_CODE`. Ids of that account start with `rv`.
- `account_age.store` ('under' | 'minor' | 'adult'): the phone's own answer, only ever closes. `domain/age-policy.js` `ageStoreRead`, `data/age.js` `ageStoreAsk`.
- What the native shell has to give: `docs/team/specs/store-shell.md`.
- Tests: worker-apple, signin-apple, worker-review, age-store.
- Open: Ivan's secrets and Apple key; the wording of Apple's own Ukrainian button title (their page was not reachable); what a deleted Apple Account with a relay address should mean for the data; Google Play's Age Signals (not read); PermissionKit flows are the shell's; use without an account: Ivan, 24 Dec, no — the account is required, a guest mode only if Apple refuses.
- `ui/screen-intro.js`: four introduction screens before the first sign-in, a sketch switched off (`INTRO_ON`) until Ivan's yes. Tests: `test/signin-intro.test.js`. Before it goes on: the swipe on a real phone. `SIGN_WAITS` (ui/screen-signin.js), also off: how many workouts wait on a phone of no account, and a button that saves them to a file.

## 21 Dec — pre-flight in ship-pr.sh (Ivan: «все постійно падає, і воно знову запускає ті перевірки довгі … Оптимізуй роботу»)
- `scripts/ship-pr.sh` runs `scripts/preflight.js --rev <work merged with newest main>` after committing, before the push: the 29 no-browser guards of `scripts/preflight-tests.txt` (docs-match-code, strings, science-sources, cyrillic-literals, globals, sync, sync-picks, owners, ia-map …), in parallel, ~6-8 s on 4 cores. Red → the failing lines, exit 1, nothing pushed. A missing listed file, a crash, a timeout (60 s each) or SKIP is red. No skip switch (CLAUDE.md allows none). The merge is made with `git merge-tree`; when it conflicts the pre-flight runs on the branch alone and says so.
- `main_ci` in ship-pr.sh warns (never stops) when main's newest completed full run (push/schedule; cancelled ignored) is red, naming the files from the shards' "Test failed" annotations; again at a red verdict.
- Tests: `test/ship-preflight.test.js` (list sane; a domain file missing from ARCHITECTURE.md stops it, by docs-match-code alone; missing/SKIP red), `test/ship-pr.test.js` (+5: red stops, green goes on, merged result, main red warning, green no warning).
- A new guard goes into the list only if it needs no browser; the whole list must stay under 60 s (asserted).

## 21 Dec — admin panel (Ivan, 14 Dec: «мені в профілі треба окрема адмін панель де я бачу все та всіх»; 21 Dec: «Так, окей, і подивись, що вона ніде не суперечить ніякому законодавству. Щоб не отримати штрафів.»; pictures «Все гарно, мені все подобається»)
- Part 1, server: #290 (300a7357f). `worker/admin.js`: `roleOf` reads the secret OWNER_USER_ID only (unset → nobody; the email fallback in safety.js is gone), router level `auth:'owner'` answers everyone else the unknown-path 404 byte for byte, session ≤ 12 h, `admin_access` row before any data (folded within 15 min, 12 months, erasure nulls person and note), health summary only with reason `request|legal` + note, `request` gated on sync consent v ≥ 3 (`ADMIN.syncConsentV`, not shipped yet; 2 went to the cycle's question) and a known adult, nothing from Garmin; Art. 15 export from `ERASE`; `GET me/admin-access`. Test: `test/worker-admin-gate.test.js`.
- Part 2, UI (this PR): `ui/screen-admin.js` + `data/strings/admin.js`; the Profile row appears only after `/api/me` said `owner:true`; answers live in page memory (`ADMC`, `ADMH`), nothing stored or synced; the people filter through `viewOf('admin.people')`. Server: `admin_daily` (counts only, cron, 400 days) gives the Active tile its week-over-week trend; overview carries the AI day budget; `admin/access?target=`. Tests: `test/admin-screens.test.js` (probe + real Worker), 13 `adm-*` screens in layout-lint (so a11y-lint and ui-inventory too), state-persists row.
- Ivan sets the secret himself: `npx wrangler secret put OWNER_USER_ID` and `… --env legacy` (his users.id). Until then the reports queue answers 403 to everyone, him included; afterwards OWNER_EMAIL can go.
- Open: the sync consent v3 and AI consent v2 wording + privacy section «Who at OVERHUMAN can see your data» (coordinator shows Ivan first); the 7-day support grant (until it exists `request` and minors are legal-only); owner passkey (designed in SECURITY.md, not built); client export does not yet merge `me/admin-access`; reports queue not moved under admin routes; the Art. 15 export withholds photos, messages and the synced copy — a lawyer should confirm.

## 21 Dec — a backup Claude model on a bad minute (Ivan: «як бекап, якщо один перестає працювати, його підхоплює інший», «роби те, що доступно і не перешкоджає, не ламає закон»)
- Tier 1 only, same provider: `AI_FALLBACK` in `worker/index.js` (Haiku 5.5 → Sonnet 5.5, Sonnet 5.5 → Haiku 5.5), once per call, in `aiAsk` and `aiAskImage`. Triggers: 529, any 5xx, Anthropic's 429, a network failure (`aiTransient`). Not: 4xx, key/credit faults, our ceilings, our own deadline (sent, usually billed, and a second wait overruns the phone's 30 s).
- Money: `aiRetake` re-reserves the call's ONE `ai_calls` row at the backup's price and tier and re-runs `aiRoom` + the abuse guard; refused → generic `down`, row restored. Settled at the model that answered.
- Body fat: `AI_NO_FALLBACK` = `bodyfat_photo`; body-ai.js (zone ai) keeps its own Sonnet, Sonnet, Opus plan; busy everywhere → `bodyai.down`.
- Anthropic's server-side `fallbacks` (refusals) not used: every aiAsk route is Haiku 5.5, which has none.
- Test: `test/worker-ai-fallback.test.js` (17); worker-ai / worker-label / age-16 assertions now expect the backup call (still Anthropic only).
- Open, other zones: `public/privacy.html` (interface) names "Claude Haiku" for the Haiku features — Sonnet may now answer on a bad minute (same recipient, Anthropic); `worker/moderation.js` (body) has its own direct Haiku call with no backup.

## 21 Dec — legal fixes (Ivan: «Так, запускай» to «Запустити юридичні виправлення? …»)
- #264 (724a57d3b): `worker/retention.js` on the existing 15-minute cron deletes rows past the periods privacy.html states — `ai_cache` 30 days (or the longer configured cache window), expired `sessions`, `login_codes` after a day (the daily limits read 24 h), `account_erase` a day after expiry, `ai_minor_log` 90 days, `compete_plan` past `COMPETE_BACK_DAYS`. Test: `test/worker-retention.test.js` (a row either side of each period through the real `scheduled()`). A new table with a stated period gets a line there and a pair of rows in the test.
- #270 (ae2925f30): `OWNER_EMAIL` and `GARMIN_PERSONAL_EMAILS` are Worker secrets, not vars (both deploys; unset → hello@overhuman.app). The date-of-birth letter goes to hello@overhuman.app.
- #276: privacy.html / terms.html, both languages — Anthropic's processor role and transfer basis with links to its terms, the weekly summary's health data named, periods listed, partner offers marked as not yet available.
- Open (with the coordinator): the AI consent wording v2 and its re-ask at the next AI use are drafted, not shipped (waits for Ivan's look); the fixture rename is prepared, not shipped.

## An account's data never goes into another account (20 Dec, Ivan: «Так» to «Дані акаунта ніколи не переходять в інший акаунт … Записи, зроблені без входу, ідуть у перший акаунт … Переносити дані можна тільки експортом»)
- Was: sign-out kept A's whole state on the phone; signing in as B set rev 0, so syncPull took the "fresh device" merge, joined A's records into B's copy and pushed them into B. syncKeepHistory / syncGuardPush defended A's history and decisions on B's behalf.
- Now (`data/sync.js`): `CL().owner` (account id, '' = nobody; undefined = pre-rule phone, owner = signed-in user) and `CL().ownerName`. `syncLeave()` before sign-out sends A's changes and refuses ('unsynced' offline, 'onlyHere' no account copy, 'workout' a workout running) with a toast; then `authForget` → `syncStartOver('')`: blank state, keeps lang/theme/onboard/invite/email, drops CL().hist/dec/synced/consent. `syncArrive(user)` in `authLanded`: nobody's state goes into the first account by the normal merge; another account's state is set aside only if `syncSettled()` (rev + hash match), else the sign-in is refused ('other', `authRefuse` logs the new token out). The 401 handler (api.js) writes the owner before dropping the user. Account deletion keeps the data on the phone, owner ''.
- Test: `test/sync-account-switch.test.js` (probe + real Worker, reloads; 30 checks; old behaviour put back = 20 fail).
- Phone-only data per owner (20 Dec, coordinator's decision under the same rule): the intimate store (core/private.js) is kept per owner — nobody's under `overhuman.private.v1`, an account's under `overhuman.private.v1@<id>`; photos in IndexedDB under `@<id>/<photo id>` (nobody's bare, as before). A save hook in data/sync.js calls `privOwner(syncOwner())` when the owner changes and `photoJoin()`; nobody's joins the account signed into (store and photos); account deletion gives the store and the photos to nobody (`privOwner('','give')`, `photoGive`, marker `overhuman.photos.give` so a closed page finishes the move next start), as the erase promise keeps phone data. Existing data: nobody's key/bare photos join the owner the phone has at first start. Nothing is deleted on a switch; "Clear everything" still wipes every owner's intimate store (privacy.html promise). Test: 6 more cases in test/sync-account-switch.test.js. A phone signed out BEFORE this rule has owner undefined and no user, so it still counts as nobody's and joins the next account.

## perf-budget flake (20 Dec)
- Cause: the old-design Progress draw got ~1.6× heavier with #72 (9dc5cc89, 14 Dec: Trend slider chart + Progress by exercise; bisected 1b99ab5..main on the median ratio, 1.8 → 3.0 locally). On a quiet CI runner it then read 2.8–3.1 copies (red on main 14 Dec under coverage, 16 Dec nightly, and on #173/#174 alone). The old measure (fastest of 5 draws ÷ median of 7 copies taken in a burst) mixed two statistics, so a loaded machine read the same code at 1.0–1.7 and hid it.
- Fixes: #184 fmtNum keeps one Intl.NumberFormat per language+pattern (core/lang.js, languages zone; CI diag run 50652452069: old prog en 2.70→2.31, uk 2.25→1.95). This PR: perf-budget reads the median of 9 paired rounds (copy, then draw) after 2 warm-up rounds; RATIO 3 unchanged. An injected extra deep copy in viewProg reads 3.7 → red.
- Open, other zones: the rest of the old prog draw is two forced layouts per render — `segSettle` (ui/kit.js, design) reads offsetLeft, then `renderTabs` writes and `vcReveal`/`vcHold` (ui/volchart.js, sport) read getBoundingClientRect again (~20% of the draw); and `coach()` → `nutritionCoach` on Progress (~12%). The "copies" yardstick also scales with runner hardware (copy 31 ms on one runner type, 55 ms on another; ratio 2.9 vs 2.6 for the same code).

## 20 Dec — AI spend counted, body-photo consent on the server, a pool for new accounts (Ivan: «Виправляй усе»)
- PR #173 (`pr/ai-spend-counted-1215`), built on #155; rebased onto main after #155 merged (dbfe560e), so it carries only its own commits.
- `worker/body-ai.js`: an attempt Claude answered (unusable answer, refusal with tokens) or that our deadline cut is settled with its tokens and cost; released only when nothing was billed (no answer, a 4xx, a key fault — #155's rule). Reserved at the whole plan's maximum (Sonnet, Sonnet, Opus) at the strong tier. A failed estimate is tier `failed`: money caps and abuse guards count it, the strong allowance (`AI_STRONG_DAY`) does not.
- Consent: the route checks the stored `ai` consent; `bodyai` is a stored consent kind (`worker/consent.js`, `consentNote` writes it on the first request carrying the app's consent; a withdrawal through `/api/consents` refuses). Client unchanged; GET `/api/consents` now also lists `bodyai`.
- Breaker (`worker/ai-guard.js` `aiSpentByAge`, `aiNewAccount`; `aiRoom` in index.js): accounts younger than `AI_NEW_DAYS` (7) share `AI_NEW_DAY_USD` ($5) a day and do not count toward `AI_DAY_USD_MAX`; a full pool refuses only new accounts (limit code `breaker`) and writes one `newpool` letter a day. Both values in wrangler.toml (both blocks) and SECURITY.md.
- Timeouts: aiAsk / aiAskImage settle a call cut at our deadline at its estimate. Provider text: the label route returns and logs only the status and an `[a-z_]` error type; Resend failures log status and error name.
- Tests: `test/worker-ai-spend.test.js` (9), plus worker-bodyai / worker-label / worker-consent moved to the new rule; 11 mutations each turn a test red.
- CI on #173 (run 50647174941): one red, `perf-budget` "old design, en: prog draws … 3.1 copies (budget 3)", twice alone. The PR changes no file the browser loads (worker/, worker tests, docs, wrangler.toml); locally the same test passes on main and on the branch (that line reads 1.6–3.0 on both), and the last finished main run on the PR's base (49661619457, 4d9b64d9) was green. A timing margin on the runner, not this diff; not re-run.
- Open: whether 7 days / $5 suit real sign-up traffic (no data yet).

## Batch programme (15 Dec, Ivan: "add a workflow_dispatch workflow ... opens a PR with the results, plus a cost line"; "Stop the whole programme at $90 spent.")
- `.github/workflows/batch.yml` (dispatch only: job, mode pilot|full, batch_id to resume) → `scripts/batch/run.js` → PR `batch/<job>-<mode>-<run_id>`, no auto-merge, `docs/batch/**` only (`publish.sh` refuses anything else; falls back to the compare link if GITHUB_TOKEN may not open PRs).
- Jobs (`scripts/batch/jobs/`): catalogue (alias muscles, Sonnet), strings (en+uk review, Sonnet; plus `mix-scan.js` and `mix-render.js` at $0), sources (Opus + web_search/web_fetch), stores (Sonnet per item + one Opus judgement, two batches), food (script + Haiku), formulas (Opus), texts (Sonnet on script-picked candidates). No security job: the repo is public.
- Money: `lib.js` (prices, ceiling, cap). Ledger `docs/batch/ledger.json`, also on branch `batch/ledger` (pushed at submit with the ceiling, at the end with the real cost) so an unmerged PR still counts. Refused when spent + ceiling > $90.
- The key: only the "Run the batch" step; SDK pinned in `scripts/batch/package-lock.json`, installed in an earlier step with scripts off; children get an env without it. Test: `test/ci-batch.test.js`.
- Open: never dispatched from a session (the proxy blocks Actions); the first pilot is Ivan's. A PR opened by GITHUB_TOKEN gets no `ci` run (GitHub does not trigger workflows from it): close and reopen it to run ci before merging, or leave it unmerged (the ledger branch holds the spend).

## Landed
- **Cycle consent on every sync** (22 Dec): the server applies the account's current answer to each state it stores or
  hands out (`worker/consent.js` `cycleCut`, `withoutCycle`, `consentSettle`; `readState` in `worker/index.js`), the reply
  says `left:['cycle']`; `403 consent.cycle` is gone, so the rest of the state always syncs. The app reads the answers
  again before it sends or takes a state (`consentFresh`, 10 s) and keeps the records on the phone. A new place in the
  state that says something of the cycle goes into `cycleCut` and `syncSnapshot`. Shared patterns: each phone deletes
  what it sent under its own id (`researchSettle`). Test: `test/cycle-consent-sync.test.js`.
- **Merge queue**, `scripts/ship-queue.js`:
  - Commits: b2986e8 (the queue), 75d114f (a test that a ticket adds no longer counts as "main itself fails").
  - First come, first served. The state lives on the `ship-queue` branch, in `queue.json`.
  - The holder runs the FULL suite once per batch.
  - A red batch is bisected; only the ticket that turned it red is dropped, and its author gets the log.
  - Test: `test/ship-queue.test.js` (9 checks).
  - Commands: `scripts/ship.sh status` and `node scripts/ship-queue.js cancel N`.
- **Push plumbing**:
  - Commits: 0bd021a, 72759fb, 56e0871, a86472c, 765d589.
  - `ship-push.sh` says why a push failed.
  - The old `ship-lock` lock has a heartbeat.
  - `.git/ship-green`: a commit that already passed the full suite is not tested whole again.
- **Test selection by function**: 107866e, 861539d (`scripts/test-impact.js`, `scripts/trace/coverage.cjs`).
- **D1, "data/ draws nothing"**:
  - 845a8de: `api.js` → `ui/account.js` and `ui/screen-crew.js`.
  - 312bcc5: `pulse.js` → `ui/pulse-ui.js`, with `emitData` / `onData` in `core/store.js`.
- **D3 step 1**: 966c5b7 (`saveHook`).
- **Timing tests run alone (`@serial`)**: `tr-engine` and `logger-keyboard` (9578224).
- **Queue that survives its holders** (P0, 13 Dec 20:29; commit in the queue after this doc). Main got nothing from a9cf4f8 for two hours:
  - Cause: holders are ship.sh runs inside chat sessions. They are stopped after a while: a background command after 30 min by default, a chat a few minutes after its turn ends. A batch of ten tickets (a full suite of about 28 min, a bisection, the full suite again) took more than an hour. vm:1797 held 18:53–20:05 and was stopped mid-batch; vm:14971 began the same batch from zero at 20:15. Nothing was kept between holders.
  - Fix: a batch is at most `queue_batch=4`. Each result is written the moment it is known, and the ticket leaves the queue then. Full-suite verdicts and bisection probes are kept on the queue branch by git tree hash, so a takeover reads them instead of running again. `status` prints what the holder is doing. CLAUDE.md: ship.sh runs with `timeout` 7200000.
  - Test: `test/ship-queue.test.js`, now 12 checks: five tickets → batches of 4 + 1; a holder killed after the red full suite → the next one does not run it again, drops the culprit and pushes the rest. Mutations (no cap; no verdict reuse) each turn it red.


## 15 Dec — ci faster: shards timed as they run, 10 shards, browser and apt fetched once (coordinator; Ivan: «Як де можна все пришвидшити без погіршення якості?»)
- Measured on main run 49631473053 (green, 6 shards): shards 273-623 s; Install Playwright ~60 s on most shards, System packages 23-55 s on every one.
- Why the Playwright cache never hit: `PLAYWRIGHT_BROWSERS_PATH` was `${{ github.workspace }}/../ms-playwright`; actions/cache refuses ".." ("Relative pathing '.' and '..' is not allowed"), so it was never saved. Now `/home/runner/ms-playwright`.
- New job `setup` (beside `plan`) restores or fetches Playwright + CfT and the apt .debs (key: package list + ImageOS/ImageVersion) and is the only job that saves either cache. Shards restore and only install (`scripts/ci-setup.sh`; a shard on another runner image, or with nothing restored, fetches its own, bounded by ci-fetch.sh).
- `scripts/ci-shard.js` times a shard as run-tests.js runs it: @serial files whole + max(rest / 4, longest). Raw sums had put desktop + week-build (both @serial) on one shard: 623 s. Weights refreshed from 6 green main runs (36 shard logs) + 2 PR runs for the 12 tests new today: 457 of 457 measured.
- SHARDS 6 -> 10. Floor now: `scrim-sweep-sheets` (~532 s) and `scrim-guard` (~513 s) each alone on a shard; the other 8 plan at ~387 s. Under 5 min needs those two files split (zone `any`, not done here).
- Then (coordinator, same goal) the two floor files were split for CI speed: `scrim-guard` into 3 parts (source+guard+settings sheets+reloads / pills en / pills uk), `scrim-sweep-sheets` into 3 (cases dealt round-robin). Case bodies live unchanged in `test/scrim-cases.js`; `node <part> --list` prints a part's cases; `test/scrim-split.test.js` enumerates the old files' 139 + 176 cases by hand and fails on a case in no part or in two. Weights of the parts are the CI-measured whole files divided by case count (refresh from the next main run). Plan: 10 shards at ~338 s each.
- Tests: `test/ci-shard.test.js` (bound proven for the new model, hand-worked shard times, the 623 s regression), `test/ci-fetch.test.js` (rules now over both jobs + ci-setup.sh; the ".." path and a saving shard are red).
- This session's Chrome is 158.0.8127.88, ci.yml pins .107: `CI pins the browser this machine runs` is red HERE only (green on CI); not changed.

## 15 Dec — the database brings itself up to schema.sql (P1, branch claude/schema-applies)
- Cause: #86 (ece76e02) added `comments` (+ `idx_comments_w`), `workout_photos`, `account_erase` to schema.sql; nothing applied them to the live D1. GET /api/feed threw on `comments`, answered 500, the feed said "No connection". The coordinator created the three tables by hand, with Ivan's yes, in D1 b5d4c7bb… — by wrangler.toml that is `[env.legacy]`, the old account that serves overhuman.app.
- Fix: `worker/schema.js` `schemaReady(env)` before the first request / cron of each isolate: one read of `schema_meta` (`schema:` + SHA-256 of schema.sql); if absent — CREATE TABLEs (one batch), PRAGMA table_info (one batch), ALTER TABLE ADD COLUMN for each missing column (definition from the file), CREATE INDEXes (one batch), the version row. Never drops or changes. Failure is logged and retried after a minute; the request goes on.
- The Worker reads `worker/schema-sql.js`, generated by `node scripts/schema-sql.js` (Node tests cannot import a .sql file; wrangler could).
- Chosen over `wrangler d1 execute` in the build: the deploy commands live in each account's dashboard, a D1-capable build token would be needed in both, and [build] also runs on `wrangler dev`.
- Test: `test/worker-schema.test.js` (12) + `test/worker-schema.fixed.json` (columns ALTER cannot add; `--grow` for new tables only). The old code fails "the feed answers 200 on the database of 15 Dec" (500) and "the cron brings the database up too".
- Open: the NEW account's D1 (3062fcac…, top-level in wrangler.toml) was never checked; the first request after this deploy fixes it either way. To check: `npx wrangler d1 execute overhuman --remote --command "SELECT name FROM sqlite_master WHERE name IN ('comments','workout_photos','account_erase','idx_comments_w')"` from that account.

## 14 Dec — landed
- **Fewer conflicts** (Ivan's decision `claude/decisions/2026-12-14-fewer-conflicts.md`):
  - 6313bd7 — ship.sh rebased onto the newest main right before the ticket; a base older than 30 min was refused.
  - da2b1ba — `docs/team/owners.md` + `scripts/owners.js`: one owner per file; a warning on another zone's files.
- **Old queue**: 0c91ca1 (#86, a waiter that lost the race no longer ran the queue beside the winner).
- **A2, offline logger (VoC backlog)** — cb25dcd (PR #4), 20f8839 (PR #19):
  - `test/logger-offline.test.js`: iPhone 13, two devices on one account, 10 checks.
  - It found coming back online synced nothing; fixed in `data/sync.js`: sync on `online`; after a network failure
    (api status 0) a retry at 15/30/60/120 s, then every 5 min.
- **Load-sensitive tests run alone (`@serial`)**: desktop, perf-budget, ship-queue — 0ef33cf (PR #5).
- **ship.sh and its queue retired for main** — 5e7b8e7 (PR #23):
  - `retired=` in `scripts/ship.conf`: ship.sh stops at once; ship-queue.js answers only `status`.
  - The `ship-queue` branch is cleared (holder none, #89 cancelled, `retired` in queue.json).
  - Test `test/ship-retired.test.js`.
  - Ship only with `scripts/ship-pr.sh`.

## 14 Dec evening — the ci gate (P0, coordinator) — e4eea2e (PR #39)
- **Shards hung in "Install Playwright"** (run 49354503130, shard 4 cancelled twice at 25 min): the browsers
  downloaded in seconds; the hidden apt work after them (`playwright install-deps`, `apt-get install ffmpeg`, both to
  /dev/null) took 7-25 min on 15 shards that day (median 55 s). Every old log also says "install-deps reported a
  problem": it never installed anything. Now: step "System packages" — apt-get update and `--download-only` through
  `scripts/ci-fetch.sh` (a deadline per attempt, a retry of the DOWNLOAD only), then `apt-get install --no-download`
  (never retried); the Chromium list from `install-deps --dry-run`; apt Acquire timeouts; timeout-minutes 8 / 10 / 3.
  First runs: install 14-19 s, packages 20-39 s. Test `test/ci-fetch.test.js`.
- **Docs PRs ran the whole suite**: ci-select measured from the impact map's commit, so with no green full run on main
  every PR inherited main's code drift. Now the plan passes `--base HEAD^1`; a PR whose own change is only notes
  (docs/, claude/, *.md, *.txt; never code, FULL or shared) runs only the tests that read them (trace, or the test's
  source names the file); none → mode none, `ci` green with no shard. Code PRs still count the drift.
  Tests: `test/ci-select.test.js` (+7), `test/ci-shard.test.js`.
- **perf-budget red in the suite, green alone** (main 1b99ab58, #36): run-tests.js covered every test with V8
  coverage, which slows the app's code ~2x but not the JSON copy the budget is measured against. A `@serial` test is
  now not covered (`scripts/trace/coverage.cjs`) and is picked by whole files. No regression found: prog 0.7-1.5
  copies at 565fba0, 19a77f1, 7925d88 and main. Test `test/test-impact.test.js` (+1).
- Open: `test/food-entry-edit.test.js` tapped into a 30 s timeout twice in a full shard (PR #27, passes alone) — a
  load flake of the food zone's test, not #27's code; watch it now that coverage is no longer the only load.
  `test/ci-shard.test.js` "CI pins the browser" is red in a session whose Chrome is 158.0.8127.88 (CI has .107).

## Open (not in main — local worktrees of a session that has stopped; redo from this list)
1. **Ivan's decision needed**: the open workout (`ST.draft`, in `SYNC_SKIP`) never syncs, so a phone lost mid-workout
   loses the sets. The logger's "saved on this device / synced" line (VoC A2) waits for this answer.
2. **T-A2 perf baseline**: `test/perf-cold.test.js` (@serial) + `docs/perf.md` + probe `serve:'cloudflare'` /
   `Probe.cold()`.
   - Measured locally: iPhone 13, slow 4G + 4× CPU, HTTP/2 + brotli; cold 236 requests, 1.89 MB, ready 10.8 s.
   - The limits must be re-measured on GitHub runners before it can gate `ci`.
   - Must land before T-A3 (esbuild).
3. **`strings/food.js` split** into food / food-plan / food-water (422 keys, unchanged): agree with the food zone
   first, then add owners.md rows for the new files.
4. **`scripts/merge-baseline.js`** (a git merge driver for the test baselines): GitHub's merge does not use it, so it
   only helps local rebases. Low value now.
5. **Old queue features not shipped** (P0 lane, batch memory, ship.sh in a git worktree): moot since PR #23.
6. **Architecture plan** (`claude/tasks/architecture-hardening.md`): T-A7 launch screen with tips (brief v3), then
   T-A3 esbuild, T-A4 data/ draws nothing, T-A5 @ts-check, T-A6 ES modules; update ARCHITECTURE.md with each.

## 14 Dec night — import reader thinks its budget away (Ivan: «Не розпізнає навіть звичайний текст з аі»)
- **Cause** (found by the import agent, b32abd2b, verified here against the docs): `aiCall` never switched thinking
  off. Claude Haiku 5.5 runs adaptive thinking by default; the thinking
  is paid out of `max_tokens`, so the 6000-token `IMP.maxTokens` came back with no JSON → `{off, reason:'shape'}`.
- **Fix** (`worker/index.js`): `AI_NO_THINK = ['import']` — every `aiAsk` of kind `import` (the program/workout
  reader and the CSV column mapper) sends `thinking:{type:'disabled'}`. Haiku 5.5 accepts it at
  effort high or below (we send none: default medium). Other kinds are unchanged. `IMP.maxTokens` unchanged.
- **Label reader, step 2**: `aiCallImage` sent `temperature: 0` to Claude; Haiku 5.5 refuses any non-default
  temperature with a 400 on every request, so it is gone.
- **Tests**: the stand-ins in `test/worker-import.test.js` and `test/worker-label.test.js` now behave like the models
  (think unless switched off and spend `max_tokens`; Claude 400s on sampling params). New: the pasted AI-chat program
  is read; a contract check in `test/worker-ai.test.js`. Both mutations (no `think`, `temperature` back) turn them red.
- **Open**: other kinds (coach, swap, weekly, supp, explain) still think on Haiku 5.5 with `AI_MAX_TOKENS` 600 —
  worth measuring; not changed (not asked).

## Next, in order (13 Dec)
0. Run the queue where nothing stops it: a GitHub Actions workflow (or one long-lived session) as the holder, with sessions only submitting. Needs a token that may push to `main` and a runner with Chrome; until then every holder is a chat.
1. Remove `lock_branch` from `scripts/ship.conf` once no session runs the pre-b2986e8 ship.sh. While the old lock is set, the queue holder also waits for it; that cost 25 minutes in the first live run.
2. D1: the remaining `data/` files that still draw (the list in ARCHITECTURE.md is kept honest by `docs-match-code`):
   - sync.js, avatars, hevy, i18n, import-ai, photos, program-import, research
   - The pattern: data → `emitData`, ui → `onData`.
3. D3: namespaces and a test of the lists.
4. D2: split `worker/index.js` and build a route table.
5. E: docs that match the code; the wrangler env blocks equal for both environments.

## Pitfalls
- Never wrap ship.sh in `timeout`. Run it with `run_in_background` and let it wait: it may be the session that runs the batch.
- The full run takes about 22 minutes on 2 cores. Hub files (index.html, i18n.js, top-level code in store.js / kit.js / app.js) make catch-ups large.
- A test that measures time or frames gets `@serial: <why>` in its first lines. Never "retry until green" (decision 12 Dec, 01:38).

## 15-20 Dec — server security fixes (Ivan: «Виправляй усе»)
- Landed: #159 (669b5c6f) a feed workout is updated only by its owner, report removals bound to the reported author;
  #160 (134c9111) the email link's sign-in form refuses a cross-site post (Sec-Fetch-Site / Origin);
  #161 (716e33d9) sign-in and erase codes claim a try atomically before comparing, rate limits count IPv6 by /64;
  #162 (dac34eaa) Garmin connect state pinned to the browser (cookie oh_gm); #166 (4d9b64d9) pulse preview follows
  the friend list, at most 2 new weekly reports in 7 days; this PR: WK_LIMITS and SOCIAL_LIMITS, feed posts need
  the sync consent, DELETE /api/workouts.
- Decisions: email-link sign-in is not cookie-bound (the link is often opened in another browser or the mail app's
  own); the Origin check covers the cross-site case. The weekly week stays the phone's (tz, report day); the
  server bounds the count instead.
- Open: the sign-in confirmation popup is on branch `claude/signin-merge-confirm` (not merged; a visual change
  waiting for Ivan). A UI button for deleting one published workout waits for Ivan. The Garmin webhook secret
  stays in the URL path (Garmin's push configuration takes a URL only). The "Send to feed" button in
  ui/account.js toasts success even when the post is refused (owner of ui/account.js).

## 25 Dec — My API (Ivan: «унікальний апі ключ теж відкривається з про»)
- A person's own read-only key to their own records: `worker/own-api.js`, table `api_keys`, screens `ui/screen-own-api.js`,
  item `api` of Pro (asked on every request), `docs/own-api.md`. On branch `pr/own-api-key-1225`, not published.
- `worker/own-data.js` is the one reader of a snapshot for the Claude connector and the key. The connector gave body measurements
  with no place and no number (it expected `{k, v}`, the app stores a field per place); fixed there.
- Before publishing: the sentence about the key goes into the privacy page in all three languages.

## 28 Dec — one mark on the body, one decision (`public/js/data/sync.js`, SYNC_MARKS)
- What hurts, a limb out of action and the changes in life are merged mark by mark: `profile.marks[key] = {at, v}`, `v: []`
  is a mark taken off. `save()` writes it, the three lists are drawn from it where a state arrives. A mark with no entry
  (made before this, or by an older version) still goes with its whole list. Tests: `test/sync-marks.test.js`.
- Two phones that both say ill hold one illness, from the earlier day.
- Known limits with an older version still open on another phone: a mark it took off the same day it was made comes back
  once (it leaves no `injBack`), and so does an illness deleted there ("I'm better" is heard); a new mark made there can still be lost to a
  later list, as before.

## 28 Dec — a first sign-in keeps the account's answers (`syncFillIn`, `syncApply`)
- The phone remembered its own decisions from before the sign-in (`CL().dec`) and the next push put them over the account's:
  every row of SYNC_DECISIONS, not the phase alone. A phone joining an account now forgets them as the account's copy lands.
- A decision the account keeps without a time is taken whole; a time (`stamps`) comes from the phone only with an answer the
  phone gave; a phone with nothing but a setting or a tick on it is merged, not overwritten.
- `test/sync-first.test.js` walks the three tables themselves. The phones it and `sync-marks` use: `test/sync-phones.js`.
