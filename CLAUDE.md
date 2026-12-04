# OVERHUMAN — standing rules for anyone changing this repo

Short on purpose. Each line is a rule that has already been decided; do not reopen it in passing.

## Design

- Apple / Hevy-like. Monochrome, with `ok` / `warn` / `bad` as the only accent colours.
- One control height: 40px rows in tables, 44px tap targets. One corner radius per control family.
- Icon buttons carry no text label where the icon is clear. Delete is the trash icon and always asks to confirm.
- Swipe actions are icon-only and the same height as the row's controls.
- A Save button appears only after something actually changed. Everywhere.
- Settings and secondary information sit behind a tap (summary row → sheet). No permanent captions such as "set forever".
- Every abbreviation (MEV, MAV, MRV, RIR, RPE, 1ПМ, HRV …) gets an (i) through `abbrInfo()`.
- Exercises show photos of real people (free-exercise-db). There is no drawn stand-in: a movement the photo set has nothing for shows its equipment icon in lists and no picture on its card.
- Brand: the OH icon and the Unbounded wordmark. No "Built, not born".

## Text

- Ukrainian, ти-form, gender-neutral (`test/gender.test.js`), no Russian.
- Every string has its English in `DICT` in `public/js/data/i18n.js`. New entries go before the line `  "Закрити": "Close",`.
  `tr()` replaces whole phrases, so a sentence built around a number needs each literal piece as its own key (`test/i18n-coverage.test.js`).
- Explanations in plain everyday language, with a number as the example. No term explained with another term.
- Analysis and advice only when the data backs it, with the numbers shown, most important first. Too little data is silence.

## Code

- Plain JS globals, no build step. Top-level names are unique across files (`test/globals.test.js`).
- `public/js/domain/` and `public/js/core/` never touch the DOM and never call UI helpers.
- A new script goes into `public/index.html` in load order, into `SHELL` in `public/sw.js`, and into the `FILES` list of the tests that boot the domain.
- Vendored assets only. No CDN, except the pinned exercise photo set.
- The Hevy API key is never stored.

## Before pushing

1. All tests green — this must print nothing:
   `for t in test/*.test.js; do echo "$t $(timeout 180 node $t 2>&1 | tail -1)"; done | grep -v " 0 failed"`
2. UI changes are checked on a screenshot: Playwright scripts live in `/home/claude/qa` (Chrome at `/usr/bin/google-chrome`, iPhone 13, dark and light).
   Anything that drives the running app — a test or a throwaway probe — boots through `test/probe.js`. It refuses to
   measure until the language, the screen and the seeded state are each verified, and a broken assumption throws
   `ASSUMPTION BROKEN` instead of printing a line that looks like evidence. Never match a UI word without giving both
   spellings; identify a screen by selector, never by text.
3. Other sessions push to this repo. Rebase first and move the cache version past both sides:
   ```
   cur=$(grep -o "overhuman-v[0-9]*" public/sw.js | head -1 | tr -dc 0-9); git stash -q; git pull -q --rebase; git stash pop -q
   rem=$(grep -o "overhuman-v[0-9]*" public/sw.js | head -1 | tr -dc 0-9); n=$(( (cur>rem?cur:rem)+1 ))
   sed -i "s/overhuman-v[0-9]*/overhuman-v$n/" public/sw.js
   ```
   On a conflict in `i18n.js`, keep both sides and remove duplicate keys.
4. One commit per finished item, with a clear English message, pushed straight to `main` — the owner has given standing approval for this repo.
