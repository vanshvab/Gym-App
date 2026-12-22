---
name: overhuman-ship
description: Use when an OVERHUMAN change is committed and must become a pull request, or when an open PR must be merged into main. Covers ship-pr.sh, waiting for ci by SHA, the pinned squash merge and the green-main check, including the expected 404 on auto-merge on a Mac.
---

# Ship and merge an OVERHUMAN pull request

`main` takes only pull requests whose required status `ci` is green. Never push to main, never force-push,
never `--admin`, never re-run red CI without a fix.

## Send
1. Commit the work in your worktree first (otherwise the script adds its own co-author line).
2. `scripts/ship-pr.sh "English message" [paths…]` — run in the background, it can take minutes.
   It cuts `pr/<topic>-<time>` from the newest main, checks markers and syntax, runs the pre-flight
   (`scripts/preflight-tests.txt` on your work merged with main; red pushes nothing), pushes and opens the PR.
3. On a Mac it ends with a 404 and "GitHub refused auto-merge": expected, the PR is open. Do not change the
   script and do not run it again for that.
4. To update an open PR: check out its `pr/…` branch, commit, run `ship-pr.sh` from there.
   `scripts/ship-pr.sh --status <PR>` says where a PR stands.

## Merge, one PR at a time
A check that is running, missing or belongs to an older commit is not green. Compare SHAs every time.
1. `ci` of main's newest commit is `success`:
   `gh run list --workflow ci --commit "$(gh api repos/{owner}/{repo}/commits/main --jq .sha)"`
2. `gh pr update-branch <PR>`
3. `ci` of the PR's new head SHA (`gh pr view <PR> --json headRefOid`) is `success`.
4. `gh pr merge <PR> --squash --match-head-commit <full SHA>`
5. `ci` of the new main SHA is `success`. Only then the next PR.

Cloudflare deploys the live site right after the merge, without waiting for main's full run.

## Red
- Red PR: find the cause in the failing job's log (`gh run view <id> --log-failed`). Fix a technical error or a
  simple conflict on the PR's own branch; at most two tries, then skip it and write down why.
- Red main after your merge and two failed fixes: stop merging, prepare a revert as its own PR, tell the owner.
  Do not merge the revert without a yes.
