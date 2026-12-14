# Bulk start volume as a choice: A1 handoff (14 Dec, WAVE 2: not shipped)

Brief: `claude/tasks/bulk-start-volume-choice.md`. Owner of the rule: A1. Screens: with 🏋2 (0b09c01e).
Coordinator 08:05: do the analysis and the rule locally, **do not ship until woken** (the training/meso files are busy).

## State
- The rule and its tests are done and committed **locally only**: branch `a1-bulk-start`, commit `71c7bf5` on main `59c6558`. Nothing was pushed.
- The full patch is in the project as `claude/handoff/bulk-start-offer.patch`, so it survives an environment restart. To get it back: `git am` it on a fresh main.
- Files:
  - new: `public/js/domain/start-offer.js`, `test/bulk-start-offer.test.js`;
  - one line each: `index.html` (script after learn-obs.js), `app.js` and `data/sync.js` (`normalizeStartOffer()` beside `normalizeDeload()`; these are outside the area and the commit says why);
  - one register row: S14 in `docs/science/sources.md`.
- Tests:
  - `bulk-start-offer` 12/12; every clause mutation-checked (13 mutations, all red).
  - Neighbours green: learn 67, learn-start-applied 5, domain 184, deload-signal 30, sync 24, sync-picks 7, reads-dont-write 3, science-sources 6, globals 1, cyrillic-literals 10.

## The rule (domain only, no UI yet)
- **Default unchanged:** a block starts as written, plus any learned start that was accepted. A cut never raises; maintenance offers nothing.
- **Offer conditions:** the phase is a bulk (read, never created), and the block has nothing logged yet.
- **Where the evidence comes from:** the latest earlier block that reached its end, meaning the deload is done and the accumulation was not cut short by the signal.
- **Per-muscle tests:**
  - 3 or more accumulation weeks;
  - a logged reserve on 70 % or more of the sets with reps (a timed hold carries no RIR);
  - no local MRV;
  - lifts held or rose: best e1RM (Epley with the reserve) of the last week against the first, ±2.5 % (S13). "Held" means fewer than half of the lifts went down; "rose" means more than half went up.
- **Step:** +1 set if held, +2 if rose. Never past the table MAV, and never closer than 4 sets to the MRV in force (S14: RP practice, level C; the 3 weeks and 4-set room are conventions, level D).
- **Answer:** `m.startOffer = {choice:'yes'|'keep', at, block, mus:{k:{from,to,why}}}`. It is stamped, so the newer answer wins on every device. Undo means 'keep' with `undone:true`.
- **Sets moved:** recorded inside the days list (`days[i].so`), which the merge carries together with the days. The real `syncMerge` showed why it can't sit beside the days: a note there got separated from them.
- **Idempotent:** a yes moves only the gap to its target, so applying it twice adds nothing.
- **Reconcile:** `normalizeStartOffer()` runs where state arrives.

## On Ivan's real history (full Hevy export, his RP block MESO1, 13 Oct – 15 Nov 2025, 17 sessions)
- **As it happened:** he stopped in week 3 (4 of 6 days) and restarted W1, so the block never reached its end. **Nothing is offered.**
- **Had it reached its end:** the offer list equals an independent count from the raw CSV.
  - Rose, +2: quads, triceps, side delts, traps, calves, forearms.
  - Held, +1: chest, hamstrings, front delts.
  - Always within the cap (min(MAV, MRV − 4)).
  - **Back** (3 of 5 lifts down, e.g. single-arm row −10 %) and **biceps** (hammer curl −24 %) went down: **never offered**.
  - Abductors, adductors, neck and abs: too little RIR logged, so no evidence.

## Next (when woken)
1. Rebase `a1-bulk-start` on main and check `git log` on index.html, app.js and sync.js.
2. UI, with 🏋2 (keys English first, area strings):
   - a card on the Training tab at the start of a new block: "You can start this block 2 sets higher for quads and triceps. Faster growth, more fatigue.", a per-muscle before → after list, and Yes / Keep as is (`startOffer`, `startOfferDecide`);
   - a line on the meso screen: "Block started +N sets … by your choice", with Undo (`startOfferLine`, `startOfferUndo`);
   - a line in the weekly summary (`startOfferLine`);
   - a `state-persists` row for the answer.
3. Rule 16 screenshots (SE / 13 / Pro Max, dark and light, uk and en) go to Ivan through the coordinator **before** shipping. Then `scripts/ship.sh` in the background.
4. Open question for Ivan (optional): the step and room numbers (S14) are level C/D. He may want +1 everywhere as a first version.
