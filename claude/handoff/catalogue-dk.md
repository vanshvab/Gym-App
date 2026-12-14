# 🔎2 Catalogue audit D–K: handoff (13 Dec 20:55)

## In main
- `9f63ad3`: the shared mechanism. Technique and names as keys (exercise-text.js), and the photo manifest check.
- `37fdb1a`: duplicates folded (exercise-merge.js: the EX_MERGED map, the state moves over at boot and sync, exById/Hevy/findExByName follow), plus the guard test/catalog-dupes.test.js with a baseline of 17.

## Ready, NOT in main (waits its turn: after A–C, L–R, S–Z)
Branch `audit-dk-wip2`, three commits on 37fdb1a, the D–K tests green:
- 555ecc6 B1: muscles/type (10), stations (7), Garmin (40).
- d246776 B2: technique for 166 movements, 78 names, 11 find entries, test/catalogue-audit-dk.test.js.
- c0ee446 B3:
  - `exn.drop` in exercise-text.js.
  - Folds s_overhead_cable_curl → s_high_cable_curl.
  - Variants told apart: Hip Thrust / Barbell Glute Bridge, Full Can / Scaption; Dumbbell Lunge without "static lunge".
  - Baseline 17 → 14.

## Next step
1. When S–Z is in main:
   - `git fetch; git checkout -B main origin/audit-dk-wip2; git branch -u origin/main; git rebase origin/main`.
   - On a conflict in catalog-dupes.baseline.json, take either side and run `node test/catalog-dupes.test.js --shrink`.
2. Run the D–K tests: catalogue-audit-dk, catalog-dupes, exercise-merge, exercise-text, strings, domain, stations, garmin-link, screen-gym, gender, i18n-coverage.
3. Run `JOBS=2 scripts/ship.sh "<B3 message>"` in the background. JOBS=2 because tr-engine is red with 3 at a time on 2 cores.
4. The +71 Garmin movements go after D–K.
5. Update claude/qa/catalogue-audit-DK.md with the hashes and the B3 decisions.

The order and the rules for the other ranges are in claude/handoff/catalogue-order.md.
