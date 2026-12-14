# Handoff — catalogue audit L–R (🔎3), stopped 12 Dec 03:25 at the 98 % weekly stop

Range: the 134 movements of `domain/catalog.js` whose English name starts with L–R. Full findings: `claude/qa/catalogue-audit-LR.md`.

## In flight (left running on purpose, as the coordinator asked)
- Commit **e2474fb** "Catalogue audit L-R: data fixes for the range's own rows…" — local suite **289/289 green** on c944f10, queued in the merge queue as **ticket #13** (new ship.sh, b2986e8). `scripts/ship.sh status` shows it. If the session died before it landed: `git log origin/main | grep "Catalogue audit L-R"`; if absent, check out e2474fb in a fresh clone (it is not on origin — it lives in the queue branch `ship-queue` as a parent of the queue commit, or re-apply from the files below) and run `scripts/ship.sh` again.
- Content of e2474fb: catalog.js rows (muscles, type, rirMin 1 on 7 lifts, 13 bodyweight shares), 2 station rules, Garmin BYNAME for 32 movements + regenerated garmin-ex.js (FIT SDK 21.223, `npm pack @garmin/fitsdk@21.223.0` into a scratch folder), garmin-link.test.js 221→280 (59 real watch rows now resolve, listed in the comment), garmin-workout.test.js (+ropePressdown 19, plank 43), garmin-ex.test.js (Pallof → core), new test/catalogue-audit-lr.test.js (data only, mutation-checked).

## Ready, not shipped (files attached to the 🔎3 conversation and in that cloud workspace /home/claude/work, /mnt/user-data/outputs/lr)
1. **Photos (step 2)** — waits for D–K's photo-manifest commit. `apply-photos.py <repo>` applies the 41 decisions (34 removals, 4 replacements, 2 additions, 1 duplicate s_plank line) to whatever ex-images.js is current; verified 0 mismatches against `photo-audit-lr.json` (verdict per id: exact / near+reason / removed+reason / none, "both frames by eye, 2026-12-11"). Convert the manifest to D–K's per-range format when it exists, then add the photo checks from `catalogue-audit-lr-photos-technique.test.js` (section 3, with the in-test mutation).
2. **Technique (step 3)** — waits for the shared adapter (queue ticket **#12, 7446b33** "Catalogue audit, shared mechanism for all four ranges"). `exd-lr.js` = 134 movements in the coordinator's format: `exd.desc / s1..s5 (setup lines first, then the rep) / m1..m3 / safe.<id>`, `exn.<id>` for 10 corrected names. Check the adapter's exact key names after it lands and adjust `gen-exd.js` (sources b1/b1z/b2/b3.js in `b-sources.tgz`). Reviewed by an independent biomechanics agent (108/134 clean, the rest fixed) and an independent Ukrainian editor (85 fixes applied). Green on lang / gender / strings and on the no-shared-line / no-template-line checks. Then: script line in index.html (strings block, alphabetical), extend catalogue-audit-lr.test.js with the technique section (no line shared between two movements, none equal to a family template, TODO list empty), screenshot two cards en/uk dark/light (`/home/claude/qa/ext-card.js` pattern), ship.
3. Search words not yet changed: Lateral Lunge drop "cossack" (Latin literal, editable in place in exercise-names.js); Push Press drop "push jerk" (Cyrillic literal — needs the exn mechanism).

## Waiting for Ivan (recommendations in the qa doc)
Duplicates (L Sit = L-Sit Hold, Landmine 180 = Landmine Rotation, Pinwheel = Cross Body Hammer Curl, Overhead Cable Curl = High Cable Curl, Cable Pallof = Pallof); L Sit / Plate Pinch as holds (do not flip in place — logged sets would stop counting); catalogue-wide adductors on deep squats and no hamstrings on squats (Kubo 2019).

## Notes for the team
- Two flaky timing tests at the edge under a 3-browser run: `tr-engine` (walk 403 ms vs 400) and `perf-budget` (health 3.0 vs 3 copies); both pass alone (1.1 copies). Owner ⚡.
- Spelling: «лендмайн» (majority) — S–Z proposed «ландмайн»; pick one.
