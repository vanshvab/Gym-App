# Coordinator (Codex brief, carried on by Claude Code) — handoff, 22 Dec 2026

The coordinator's brief of 21 Dec (stages 1–5: fix main, merge the waiting PRs one by one, AGENTS.md and skills,
#280, this handoff, then questions to Ivan). Codex ran out of its limit after stage 1's fix was ready; from 22 Dec
00:50 Claude Code took all code and PRs, Codex only the visual report of what is deployed.

## State
- `main` green after every merge below (ci of each new main SHA checked before the next PR).
- Stages 1, 2, 2b done. Stage 3 (#280) ready and green, NOT merged: it waits for Ivan's yes.
- Merge procedure used for every PR: main's newest SHA green → `gh pr update-branch` → ci of the PR's new head
  SHA green (and the head contains main) → `gh pr merge --squash --match-head-commit <sha>` → ci of the new main
  SHA green. Other sessions' PRs merged by auto-merge in between; each check was against main's newest SHA.

## Merged (in order)
| PR | merge | what |
|---|---|---|
| #326 | 9afe8356 | stage 1: day-fill test scenes after the last meal (main was red) |
| #327 | 8f9e70fb | worker-admin-gate red at 23:59 UTC: "a minute later" was tomorrow; the second cron run now lands on the same UTC day (red with the clock at 23:59:30, green after) |
| #218 | f40b9934 | Food day card: a gap between the text and its buttons |
| #309 | b700ff32 | Cycle consent: turning it off in Settings is an answer |
| #320 | f2bb2063 | Admin panel: a code to your own address reopens it (squash title came out as "wip squashed") |
| #335 | df0d122e | main red after #320: the panel drawn signed out offered a Sign out as "Sign in again"; now it opens the sign-in. Root cause traced by trapping `CL().token`: the lint walk drops its session on the next tick (`CREW_SIGN`), and since #320 the panel's cache follows the session. 4 of 6 runs red under load before, 0 of 6 after; regression test in admin-screens |
| #277 | b5fa69d9 | Plan loads: Hevy starting weight on the plates, swaps, holds, −10 % floor, deload |
| #323 | c7100ed5 | Mini-sets follow-up |
| #324 | f5c8cd02 | Peak for a record, part 3 |
| #314 | 289976f0 | Strength on a cut |
| #301 | 4732b19b | Post-workout feedback (two merges with main: ia.md rows; cyrillic baselines by `--shrink`) |
| #286 | cfe4722f | Sport modes and meditation (merge with main: both privacy.html lines kept) |
| #322 | 45b85402 | Training: loads the gym has — merged with #277 by hand, see below |
| #336 | 2f43cfba | stage 2b: `AGENTS.md` and `.agents/skills/` overhuman-ship, overhuman-zone, overhuman-screen-check |

## Decisions
- #322 × #277 (both change `suggestLoad`, `domain/meso.js`): the plan's step is #322's `planStep` (most common gap,
  capped by `STEP_MAX`) read only from loads on #277's 0.25 kg grid (`KG_GRID`); with fewer than three such loads,
  #277's `gridStep`. A step up lands on the plates first (#277), then on a logged pin only if that pin is above the
  current load (#322's `snapLoad`; without that rule Seated Cable Row repeated 73 → 73, load-repeat-rir). Both S175
  and S176 rows kept. plan-load-audit draws 2500 cases instead of 1500, because #322's 'top' step (past the cap,
  Ivan's yes) is skipped there; its >1000 threshold and every bound are unchanged. 71 tests reaching `suggestLoad`
  passed locally before the push; ci green.
- Codex skills live in `.agents/skills/<name>/SKILL.md` (OpenAI's Codex docs: repo scope); the two superpowers
  skills (systematic-debugging, verification-before-completion, from obra/superpowers 522986d, read in full, no
  script run) are in the user-level `~/.agents/skills/` on the Mac, outside the repo.

## Open
- #280 (Settings B+): updated with main twice and green; fixes on its branch: well-stop-asking walks Settings ›
  Training › the switch; #320's Sign in and the Profile-row dot carried into the B+ root; signin-visible reads the dot
  on `#p_me`. Before/after screenshots (iPhone 13, dark and light, English and Ukrainian) are kept outside the repo.
  Waits for Ivan's yes; update the branch again before merging.
- #320 asks Ivan to sign in once from the backup address (the owner role for both accounts, #317).
- Not verified: that Codex lists the three repo skills in a new session (no Codex CLI on the Mac); check with a new
  Codex session in the repo.
- `docs/team/queue.md` P0 and the open questions to Ivan (stage 5) are next.

## Next
Stage 5: questions to Ivan one at a time — #280 with screenshots; "at home more effective than the gym"; priority
muscles mock-ups; monthly and yearly summary; #31 and #26; the two Cloudflare secrets (Garmin, shared food fixes).
