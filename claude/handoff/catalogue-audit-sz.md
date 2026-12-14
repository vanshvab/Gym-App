# Handoff — 🔎4 catalogue audit S–Z (stopped 12 Dec ~03:15 on the weekly limit)

Full findings: `claude/qa/catalogue-audit-SZ.md`.

## State
| Step | State |
|---|---|
| (1) Data: muscles, type, bodyweight share, stations, Garmin codes (171 rows) | commit **3f1d217**, full suite 288/288 green, **ticket #4 in the merge queue** (submitted 02:25). Not in main yet. |
| (2) Photos + manifest | ready, not pushed — D–K's shared mechanism is ticket **#12 (7446b33)** in the same queue |
| (3) Technique (167 cards en+uk) + 11 corrected uk names | ready as a strings file, not pushed — waits for #12 |

Nothing half-done is in main.

## BLOCKER for every push (coordinator)
The merge queue cannot push: its holder must also take the OLD `ship-lock`, and that lock has been held without a break since **00:46** by some session on an old ship.sh (beats every 2 min from host `vm`, changing pids; not this chat — checked with ps). 12 tickets wait (#3 food base … #12 shared catalogue mechanism). Whoever runs that old ship.sh must be stopped, or its lock released by its owner; then the queue moves on its own. (`scripts/ship.sh status`; `git log origin/ship-lock`.)
My own `ship-queue.js submit` (pid 10595) is still waiting; if it dies with the session, the ticket stays queued and the next holder pushes it.

## Where the prepared work is
Cloud workspace of this chat only: `/home/claude/audit/` (~30 days). A side branch for it was refused by the auto-mode check.
- `exd-sz.js` — 1374 keys `exd.desc/s1..s6/m1..m4/safe.<id>` + `exn.<id>`, English first. Built by `mkstrings.js` from `tech/b1..b4.js`.
- `photos-sz.json` — verdict for all 171: keep 85, replace 8, add 9, remove 39, none 30 (lists also in the QA doc).
- `data.js` (decisions + reasons), `apply.js` (applier), `load.js`, `report.js` (per-movement table for the QA doc).
- Text already passed on a scratch copy: lang, gender, no line shared with any other card, 2–3 mistakes, equal steps en/uk.

## Exact next steps
1. Confirm 3f1d217 and 7446b33 are in main (`git log origin/main`).
2. Read 7446b33: adapter shape and the per-range photo manifest format.
3. Photos: apply `photos-sz.json` to `public/js/data/ex-images.js` (S–Z ids only) + write the range manifest in D–K's format.
4. Text: copy `exd-sz.js` to `public/js/data/strings/exd-sz.js`, match the adapter's `strings()` shape, add the `<script>` line; drop `test/gender.test.js` allow-list entries whose text is replaced (the test names them).
5. Extend `test/catalogue-audit-sz.test.js`: manifest = EXIMG, no shared line, safety kept; mutation-check. ship.sh in the background; update the QA doc with `report.js`.
