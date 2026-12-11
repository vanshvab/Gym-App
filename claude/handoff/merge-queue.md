# Handoff — 🛡2 GitHub gate / merge queue (2026-12-12)

## State
- `.github/workflows/ci.yml`: the suite ship.sh runs (`scripts/run-tests.js`, every test/*.test.js, layout-lint and
  a11y-lint included) in 6 parallel shards on GitHub runners (4 vCPU). Triggers: pull_request, merge_group, push to
  main (the alarm for two PRs green alone, red together), workflow_dispatch. One required status: `ci` (green only
  when every shard is). Read-only token, no secrets; deploys untouched (Workers Builds, both accounts).
- Same machine as the sessions: Chrome for Testing pinned to the sessions' 158.0.8127.107 (`CHROME_VERSION`; a test
  goes red when the session image moves on), their two fontconfig files (`.github/ci/fontconfig/`), TZ Europe/Oslo,
  Playwright 1.63.0 via NODE_PATH (no package.json). A failing file is re-run alone with its full output in the log.
- `scripts/ci-shard.js` splits by measured seconds (`scripts/ci-weights.json`, refresh:
  `node scripts/ci-shard.js --weights <job logs>`; each shard prints a `CI-DURATIONS {…}` line — sessions can read job
  logs, not artifacts). `test/ci-shard.test.js` holds: every test in exactly one shard, balance bound, workflow
  agrees with itself and with ship.sh.
- `scripts/ship-pr.sh "msg" [paths]`: branch `pr/<topic>-<time>` from the newest main (local commits and work carried,
  nothing lost — `test/ship-pr.test.js`), quick checks (markers, `node --check`), push, PR, auto-merge (squash), waits
  for the verdict. Settles list-line conflicts itself (merges main in with merge-lists.js); stops on a real one.
  REST only: GraphQL (`gh pr …`) is refused by the sessions' proxy; auto-merge goes through
  `PUT /repos/…/pulls/N/ccr/auto_merge`.
- Cache version: PRs no longer bump `overhuman-vN` (two PRs would conflict or repeat it). Each deploy stamps it:
  `wrangler.toml [build]` and `[env.legacy.build]` run `scripts/stamp-sw.js`, which on Workers Builds only
  (WORKERS_CI=1) writes `overhuman-v<N>-<commit7>`; Settings shows e.g. `v463-ab12cd3`. `test/stamp-sw.test.js`.

## Measured (PR #1, 11–12 Dec, wall time from push to status ci)
- Cold run (nothing cached): 5 m 13 s. Final config, warm cache: 6 m 12 s (23:27:18 → 23:33:30 UTC; 27 s queued,
  shards 3 m 26 s – 5 m 42 s, of which ~1 m 30 s setup: browser, fonts, apt). Target < 10 min: met.
- Was: ~25 min per push in ship.sh on 2 CPUs, one push at a time (~3/hour). Now every PR runs in parallel; the free
  plan runs 20 jobs at once = about 3 PRs testing simultaneously (7 jobs each), the rest wait minutes, not hours.
- Load-sensitive timing tests (tr-engine 4× CPU budget, net-safe service worker) missed once each among the others
  here and pass alone. No green-on-retry (Ivan / coordinator, 12 Dec): a failure stays red; the file is only re-run
  alone to print its full output. Making those tests load-proof is the tech lead's item 1 (merge-queue-resume.md).

## The blocker found
- GitHub merge queue exists only for repositories owned by an ORGANIZATION (public) or Enterprise Cloud.
  `vanshvab/gym-app` is owned by a user account, so "Require merge queue" will not appear for Ivan.
- Two ways (Ivan's call): A) now: ruleset "require PR + required status ci" (no "up to date"), Allow auto-merge,
  auto-delete branches — PRs merge in parallel as each turns green; push-to-main run is the alarm.
  B) later: transfer the repo to a free organization → real merge queue (needs Cloudflare Workers Builds
  reconnected in BOTH accounts, sessions re-attached to the new owner, GitHub Pages URL changes). Steps for both:
  the coordinator report (Ukrainian).

## Rollback / switch-over
- Until Ivan enables the ruleset nothing changes: ship.sh keeps pushing to main, ci.yml only reports.
- After he enables it: ship.sh's push is refused by the rule (it stops with "a rule" — GH013); every chat ships with
  `scripts/ship-pr.sh`. CLAUDE.md "Before pushing" must then say so (coordinator; text in the report).
- Undo: Settings → Rules → the ruleset → Disable. ship.sh works again at once.

## Open
- `test/net-safe.test.js` ("the service worker is in control") also missed once under load in CI — add it to the
  tech lead's load-proofing list next to tr-engine and logger-keyboard.
- `scripts/ship.sh` + `scripts/ship-queue.js` are the Tech Lead's (batch queue, b2986e8); not touched here. With the
  ruleset on, the queue's push to main is refused too — the queue then has to land its batch as a PR.
- Files of this zone: .github/**, scripts/ci-shard.js, scripts/ci-weights.json, scripts/ship-pr.sh,
  scripts/stamp-sw.js, test/ci-shard.test.js, test/ship-pr.test.js, test/stamp-sw.test.js; wrangler.toml [build] lines.
