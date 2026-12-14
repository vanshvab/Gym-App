# Architecture hardening (Ivan, 14 Dec 09:20: "постав задачі")

Owner: 🛡 Tech Lead (c553b5d7). One topic per ticket, rebase right before ship.sh, tests for each, no weakening, both Cloudflare envs. Order below. Report each landed hash to the coordinator.

## T-A1. Shared files split by zone (in progress, from claude/decisions/2026-12-14-fewer-conflicts.md)
- data/strings/*.js one file per zone/screen; keys unchanged, English first.
- CSS out of index.html: css/kit.css + one css file per screen/zone.
- Script list not edited by hand: each zone keeps its own manifest (e.g. public/js/zones/<zone>.json); a script generates the index.html list; test fails if the generated list and the file differ or a script is missing/duplicated.
- docs/team/owners.md + ship.sh warning when a ticket touches another zone's file; ship.sh refuses a base older than 30 min / auto-rebases.

## T-A2. Performance baseline test (before any build change)
- Playwright iPhone 13, throttled network (slow 4G) + 4x CPU: cold load to first interactive Today, tab switches, opening heavy screens (import, recipes, cycle, charts). Record numbers in docs/perf.md; budget asserted in tests (fails on regression). Use the existing plans claude/tasks/perf-lazy-load-plan.md and perf-budget-transitions.md.

## T-A3. Build step A — esbuild bundling without rewriting code
- esbuild concatenates the current scripts in load order into a few minified bundles per zone; heavy screens as lazy chunks loaded on first open; hashed file names; service worker reads the built manifest (no hand SHELL list).
- Source stays as is; tests run on source AND on the built output (smoke + e2e).
- Workers Builds: build command for both envs (top-level and env.legacy); wrangler [assets] points at the output dir; nothing in [vars] lost.
- Must beat T-A2 numbers; rollback = one commit.

## T-A4. data/ stops drawing
- One file per ticket: sync.js, avatars.js, hevy.js, i18n.js, import-ai.js, photos.js, program-import.js, research.js → UI parts move to ui/, data emits events (emitData/onData). After the last one, the "data/ does not touch DOM" test becomes strict like domain/.

## T-A5. Type checking for domain/
- // @ts-check + JSDoc types on domain/ files, `tsc --noEmit` as a test (no build impact). Start with the numbers that matter: training, stimulus, meso, nutrition, diet, cycle.

## T-A6 (background). domain/ to ES modules
- Gradual import/export conversion, enables the native port and lets the Worker import domain logic without copies. Only after T-A3 is stable.

## Done when
Each item: tests red-first where it fixes something, green suite, ARCHITECTURE.md updated (docs-match-code), live check on overhuman.app after deploy.
