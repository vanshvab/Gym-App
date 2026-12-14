# Catalogue: the order of tickets and how to fold duplicates (🔎2, 13 Dec)

## The order (hierarchy rule 1)
domain/catalog.js, ex-images.js, garmin-ex.js and the index.html script block go into main ONE ticket at a time:
1. Shared mechanism + fold (🔎2): `ec10c63` + `903cc18`, one ticket, **#47** in the queue (19:35). The hash in main is announced by the coordinator.
2. A–C.
3. L–R.
4. S–Z.
5. D–K: B1 + B2 + B3, ready on branch `audit-dk-wip2`. B3 folds Overhead Cable Curl into High Cable Curl and adds `exn.drop`.
6. +71 Garmin movements.

Each one: `git fetch`, rebase onto origin/main only after the previous one has landed, run your own tests, then run `scripts/ship.sh` in the background and let it wait.

## What the mechanism gives you
- **Technique and names as keys:** `public/js/data/strings/exd-<range>.js` with `exd.desc/s1..s6/m1..m4/safe.<id>` (English first).
  - `exn.name.<id>` corrects the Ukrainian name.
  - `exn.find.<id>` adds search words.
  - The adapter is `domain/exercise-text.js`.
- **`exn.drop.<id>`** (comes with D–K B3) takes a wrong search word away, in either alphabet, the old name included. Until D–K lands, keep a wrong word in your audit file's list instead of rewriting the EXN line: a reworded EXN line is red in cyrillic-literals.
- **Photos:** `test/fixtures/photo-check-<range>.json`, one verdict per movement (ok / replaced / added / removed / none). The photo map must equal it.
- **Duplicates:** `domain/exercise-merge.js`, `EX_MERGED = { 'old id': 'kept id' }`, sorted, with a one-line comment giving the reason.
  - Add one line per true duplicate: same movement, equipment, body position and prime mover.
  - Keep the entry with the better data (technique, photo, muscles, Garmin/Hevy).
  - At load, the old entry leaves the catalogue and its names become search words of the kept one.
  - `exById(old)` → kept.
  - A Hevy title with the old name → kept.
  - The whole state (sets, programs, mesocycles, notes, overrides, aliases) moves over at boot and after sync.
  - **Do not delete** the old rows in catalog.js / EXD / EXN / EXIMG / GX_MAP. The cleanup comes at the end, in one commit.
  - If the kept entry lacks a photo or Garmin code that the old one had, move it into the kept entry's row yourself and record that in your manifest.
- **Real variants** (incline vs flat, dumbbell vs barbell, seated vs standing with a different stimulus) stay separate. Make the shared search word specific, and write why in your `claude/qa/catalogue-audit-<range>.md`.
- **Guard:** `test/catalog-dupes.test.js`. No two entries share a name, Ukrainian name or search word, or a Garmin exercise.
  - The baseline `test/catalog-dupes.baseline.json` may only shrink: 17 lines with #47, 16 after D–K.
  - Settle the lines of your range, then run `node test/catalog-dupes.test.js --shrink` and commit the baseline.
  - A new shared name is red.
- **Test of the fold:** `test/exercise-merge.test.js` runs on the real Hevy export.

## Already decided
- **L–R:** do NOT write technique for `s_overhead_cable_curl`. D–K folds it into `s_high_cable_curl`: the same high-pulley double-biceps curl. Any keys you add for it would be dead.

## The shared names (13 Dec), by range
- A–C: `bстійка` (s_b_stance_hip_thrust / s_b_stance_romanian_deadlift), `cablecrossover` (s_cable_fly / s_high_to_low_cable_fly), `cableneck`, `calfjumps` and `стрибкинаносках` (s_dumbbell_calf_jump / s_leg_press_calf_jump), `cossack` (s_cossack_squat / s_lateral_lunge), `почерзі` (four s_alternating_*).
- D–K: `scaption` (s_dumbbell_scaption_raise / s_full_can_raise) and `glutebridgebarbell` (s_barbell_glute_bridge / s_hip_thrust). `kneepushup` is already settled in B1.
- L–R: `landminerow` (s_landmine_row / s_t_bar_row), `manualneck`, `neckband`, `neckmachine`, `4wayneck` (neck_*), `однанога` (single-leg …).
- S–Z: `слайдер` (s_adductor_slide / s_sliding_reverse_lunge).

A shared line is settled by the range that owns the first id of the pair. Either side may fix its own search words.
