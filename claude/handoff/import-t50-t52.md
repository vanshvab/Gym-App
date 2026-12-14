# Handoff: ⌚ multi-week guides + scans + job guard, T50 → (2,3) → T51 → T52 (12 Dec 2026, ~03:50, stopped: weekly usage 98 %)

## Ivan's decisions (12 Dec 00:02)
- **One import job = one AI request against the per-minute guard**; the hour, day, month and USD limits still count every call.
- **Scanned PDFs are read as pictures, page by page, through vision** — limits and cache as usual, honest progress, a cost cap per job that asks the person first, same output as the text path, clear errors.

## State at the stop — NOTHING of this is in main yet
- **T50 — green on its own (289/289), commit `ef99051` (rebased on b2986e8), LOCAL ONLY, ticket #6 BLOCKED.** This session took over the silent merge queue and ran round 1 (14 tickets; #5 #9 #13 #15 dropped "does not apply"; batch of 10, v469): 303/304, the one red `test/sync-integrity.test.js` (7 failed, `FOOD_BASE=FOOD_ROWS.map` crashes at boot). The queue's verdict: **"main itself fails test/sync-integrity.test.js — nothing in this batch is to blame"**, so the whole batch was blocked (T50, Food base, Catalogue audit S–Z, Page transitions, GitHub gate, …). For 🛡/coordinator: main (d47dec9…) is red on sync-integrity; fix that first, then everyone re-ships.
- **Steps 2 (job guard) + 3 (scans) — done and green, NOT shipped** (they stand on T50). One commit `4ae5e3e "wip steps 2-3"` in worktree `/home/claude/wt2` (parent `ef99051`), patch `/tmp/steps23-final.patch` (format-patch, binary) — container only. Tests green on that tree: pdf-scan-import 16, pdf-long-import 22, program-weeks-import 12, program-format 13, worker-ai 40, worker-import 17, ai-guard 14, cyrillic-literals, strings, gender, globals. Full suite not run yet.
- **T51, T52: not started.** Coordinator fixtures (O16) not delivered.

## How to resume (in order)
1. `git -C /home/claude/gym-app log -1` should be `ef99051`. If the container is gone, redo T50 from "What T50 is" below.
2. Once main is green again: `scripts/ship.sh "<T50 message>"` from gym-app (the commit already exists: "nothing new to commit — pushing the commit(s) already made here"). Watch `scripts/ship.sh status` to the end.
3. Then steps 2+3: in gym-app after T50 landed, `git am /tmp/steps23-final.patch` (or redo from below), amend the message to the real one, ship. Say in it that ai-guard.js / index.js / schema.sql are 🛡 Tech Lead's and the change is minimal, for review.
4. Then T51, then T52 (below).

## What steps 2 + 3 are
**Step 2 — one import job = one request for the per-minute guard** (🛡 zone, minimal):
- `schema.sql` + `worker/index.js` aiMake: `ai_calls.job TEXT`. `aiReserve(env, me, kind, est, model, job)` stores `kind:job` when the id matches `/^[A-Za-z0-9-]{8,40}$/`; `aiAsk` passes `opt.job`; `aiGuardRoom` passes `job`.
- `worker/ai-guard.js` aiGuard: the minute counts REQUESTS (rows grouped by `job || id`); a part of a job already in the minute adds nothing; a job capped at `AI_BURST_JOB` (default 30) calls a minute; the hour counts every call; waits exact.
- `worker/import-ai.js` passes `body.job`; client `piJobId()`, `piStructure(kind,text,images,job)`, `piPartReader(kind, job)`.
- Tests in `test/worker-ai.test.js` (20 parts no refusal; other job still guarded; 31st waits; breaker counts every part; bad id ignored); `pdf-long-import` runs with the real AI_BURST_MIN 10 and asserts >10 requests without a wait. Mutations red.
**Step 3 — scanned PDFs:**
- `data/program-import.js`: `piPdfOpen` / `piPdfText` / `piPdfImage`; no text layer anywhere → `piReadScan`: one page per request, one job, server cache per page picture; ≤ `PI_SCAN_ASK` (12) pages free, more → ask (all / first 12 / cancel); pages not read named; progress per page.
- `ui/screen-progimport.js`: the question in the reading card (`piScanAsk` / `piScanPick`, no sheet), "Reading page n of N"; skipped pages on the check screen. Strings `data/strings/imp.js`.
- Test `test/pdf-scan-import.test.js` (16, en/uk); fixtures `test/fixtures/scan-page{,-b,-c}.jpg`; `test/pdf-make.js` `{scan: Buffer}` pages. **The vision reply is a HAND transcription of scan-page.jpg, not a live recording — record a real one and replace `SCAN_READING`.** The old "scan → refused" case in pdf-long-import removed (behaviour changed by Ivan). Screens clean (iPhone 13, en/uk, dark/light).

## What T50 is
- `domain/program-format.js` (`PROGF`: prototype format.js unchanged + `fromDays`, `summary`, `blockPlan`, `link`); AI schema/prompt carry block/week/deload/restAfter, rpeLast/technique (cache key `structure:v3`); `data/program-import.js` keeps them; `draftToPlan` → one mesocycle per block (wk/dlw, weeks, start/end RIR) + queue of later blocks; check screen "In the document" card; minimal 🏋 edits (`meso.js` wk/dlw, `screen-meso.js` planState, `screen-onboard.js` queue filing). Tests program-format (13), program-weeks-import (12), pdf-long-import block carry-over.

## T51 / T52 (not started)
- **T51:** `m.script={p, block}` on the mesocycle; engine reads week w via `PROGF.weekView` (slots, sets, rep window, reserve; written deload = deload; ramp off); switch "as written / by the app's rules"; sync of the field (🛡 data/sync.js); tests per row of program-import.md §4, reads-dont-write, mutation "ramp on for a script → red". Logger/swaps/draft.js are 🏋2.
- **T52:** pure `domain/pdf-tables.js` (pdf.js items → read-pdf.py raw); `PROGF.normalize`; keep the PROGF row on the draft (`it.pf`); rule first, AI only for unread pages; coverage on the check screen; Excel/CSV via the same mapping. Done = coordinator fixtures `claude/fixtures/program-b.json` / `program-c.json` give 320/320, 425/425, 0 unread, mode script.

## Pitfalls
- `PF` is taken — namespace `PROGF`. Tests booting `data/program-import.js` need `domain/program-format.js` in FILES.
- Sync in an e2e needs `CL().consent={sync:{granted:true}}`.
- strings.test fails on dynamic keys; gender.test rejects «обрав»-type forms.
- NEW ship.sh (merge queue): a session can end up HOLDING the queue (takes over a silent one) and running the batch — keep it alive until it finishes. One ship.sh at a time; work in a worktree while it runs.
- Identical scan pages = one picture = one model call (cache).
