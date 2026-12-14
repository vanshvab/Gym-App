# 🎨A «Sport & Analytics» — handoff (12 Dec, 02:50, stopped at the usage line)

File: `public/js/ui/screen-sport.js`. One item = one push via ship.sh (now the merge queue, `scripts/ship.sh status`).

## Done (in main)
№3 `c8ef22d`, №4 `ef1d58a`, №5 + A1 `03afe43`.

## №7 — line icons for workout kinds (surfing included): GREEN, waiting for the queue
Local commit `6f2559a` (rebased on main b2986e8+; before the rebase it was `d7fe8e8`, full suite 283/283 green). Ship was started 02:46 on the NEW ship.sh (log `/tmp/w/ship7b.log`). If the environment is gone and `git branch -r --contains 6f2559a` shows nothing: in `/home/claude/gym-app` run
`env -u TEST_TIMEOUT_MS JOBS=2 bash scripts/ship.sh "Sport: line icons for every workout kind (surfing included, unknown kinds get the activity icon) instead of emoji; an odd last figure tile spans the row" public/index.html public/js/ui/icons.js public/js/ui/screen-sport.js test/sport-screens.test.js` (background, timeout 7200000).
Files: icons.js (new block owned by 🎨A: surf, snowboard, boat, yoga, cardio, hiit, ball, combat, dance, climb, ice, activity), screen-sport.js (`SPORT_ICON`, `SPORT_GROUPS`, `sportActIconName`, `sportActRow`), index.html (`.k-tile:last-child:nth-child(odd)`), test/sport-screens.test.js (№7, №7b over all 770 real Garmin acts). Director: review the surf drawing.

## Exercise rows without muscles (Assault Bike etc.): DONE, NOT pushed — ship AFTER №7
Worktree `/home/claude/wt`; diff `/tmp/w/exkind.diff`, test `/tmp/w/ex-kind.test.js` (copies, may vanish). Re-make from this description if lost:
- `data/strings/nd.js`: `exkCardio/exkWarm/exkCool/exkMobility` (English first, Ukrainian second).
- `ui/muscle-icon.js`: `EX_KIND` table for the 16 muscle-less catalogue ids (s_warm_up, s_cool_down, s_stretching, s_mobility, s_foam_rolling, s_treadmill, s_stationary_bike, s_elliptical, s_rowing_machine, s_stair_climber, s_ski_erg, s_assault_bike, s_walk, s_running, s_swimming, s_jump_rope → [activity icon, caption key]); `exKind(e)`; `exPic` draws `<i class="exart exact">` with the icon instead of the machine drawing.
- `ui/screen-exercise.js` `musLine`: kind caption instead of "—".
- `index.html`: `.exthumb i.exact svg{width:62%;color:var(--fg-2)}`.
- `test/ex-kind.test.js`: 4 tests (both languages; no "—"; picture = table icon; lift rows untouched; real `go('exList')`); mutation (`exKind`→null) red.
- IMPORTANT: wt's `icons.js` has a temporary copy of the №7 icon block — do not ship that hunk; apply on top of main once №7 landed.
Commit message: "Exercise list: cardio, warm-up and mobility movements read by their kind (Cardio · Machine) with their activity line icon instead of a dash and the machine drawing". Screens (SE/13/Pro Max, dark/light, uk/en) were sent to the coordinator.

## №8 — switcher: WAITING for the shared kit component (Design Lead 2)
My version is in git stash `n8-wip-21-59` (`/home/claude/gym-app`) and `/tmp/w/n8-local-vs-old.diff`. I do NOT push my own slider. When his component is in main: switch Analytics, Sport (and Food) to it, drop `sportScope`/`scopeFit`/`.k-scope-strip` CSS, keep the tests' intent (equal stops, snap, chosen stop in view with peek, fades, position kept, pinned at --abh + --sp-2, glass), rule-16 screenshots, one ship. `layout-lint` HSCROLL exception is his file.

## Next exact step after the reset (Sun 16:00)
1. `git fetch`; check №7 in main (`git branch -r --contains 6f2559a`), else re-run ship (above).
2. Ship the exercise-kind change.
3. №8 when the shared component is in main.

## Environment
Never set `TEST_TIMEOUT_MS`. One ship at a time, `run_in_background` with timeout 7200000; background jobs die when the environment exits. Don't edit files in the repo while ship runs.

## Report format to Ivan
done → hash → what's next.
