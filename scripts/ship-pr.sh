#!/usr/bin/env bash
# Ship through a pull request: GitHub runs the whole suite in parallel shards
# (.github/workflows/ci.yml) and the merge queue lands it on main. This
# session's machine runs no suite and holds no lock, so twenty sessions no
# longer wait for each other's 25-minute runs.
#
#   scripts/ship-pr.sh "English message" [path ...]   commit, push a branch, open a PR, queue it, wait
#   scripts/ship-pr.sh --no-wait "message" [path ...] the same, return once it is queued
#   scripts/ship-pr.sh --status [PR]                   where a PR stands (default: this branch's)
#   (default paths: those of ship.sh, plus .github and wrangler.toml)
#
# How:
#   1. Work not yet committed (those paths) and commits this checkout has made on
#      main go onto a branch pr/<topic>-<time> cut from the newest main. Run it
#      again on that branch after a red CI: the fix is committed on the same PR.
#   2. Before anything leaves: no conflict markers, every changed .js parses, and
#      the pre-flight (scripts/preflight.js): the fast tests that need no browser
#      (scripts/preflight-tests.txt, about 10 s) on the work merged with the newest
#      main. One red there pushes nothing — it would be a red CI run 20-40 min later.
#      There is no switch to skip it. Every commit's author, committer and
#      Co-authored-by must be an address of ours (scripts/commit-authors.js). It also warns, without stopping, when main's
#      latest full CI run is red, naming the failing tests: that red is main's.
#   3. No cache-version bump: the deploy stamps sw.js (scripts/stamp-sw.js).
#   4. The branch is pushed, a PR opened (gh), and auto-merge asked for. With the
#      merge queue on (Ivan's ruleset), "merge when ready" puts it in the queue;
#      the queue tests it with whatever lands before it and merges only green.
#   5. It waits (default 60 min, SHIP_PR_DEADLINE seconds) and says how it ended:
#      merged (then this checkout returns to main, up to date), red (which job,
#      with its link), taken out of the queue, or a conflict with main — which it
#      first tries to settle itself by merging main in here, where list lines
#      merge by themselves (scripts/merge-lists.js); only a real conflict stops.
# Until the ruleset is on (no "require PR", no auto-merge in the repo) this
# stops after opening the PR and says so: then ship with scripts/ship.sh.
set -euo pipefail
repo_slug=vanshvab/gym-app
root=$(cd "$(dirname "$0")/.." && pwd); cd "$root"
say() { printf '%s\n' "$*"; }
die() { say "STOP: $*"; exit 1; }
command -v gh >/dev/null || die "gh (GitHub CLI) is not installed in this session"

# REST only: GraphQL is closed to the sessions' proxy (403), so no `gh pr …`.
api() { gh api "$@"; }
pr_of_branch() { api "repos/$repo_slug/pulls?state=open&head=${repo_slug%/*}:$1" --jq '.[0].number // empty' 2>/dev/null || true; }

# ---- the verdict on one PR: merged / failed / dirty / pending
status() {
  local n=$1 p c
  p=$(api "repos/$repo_slug/pulls/$n")
  # Every page (Graphify, PR #2): one item per line, so a failure past the
  # first 100 check runs, or a queue run past the newest 30, is still seen.
  c=$(api --paginate "repos/$repo_slug/commits/$(node -e 'console.log(JSON.parse(process.argv[1]).head.sha)' "$p")/check-runs?per_page=100" --jq '.check_runs[]' 2>/dev/null || true)
  # the merge queue's runs for this PR (branch gh-readonly-queue/main/pr-<n>-<sha>), only since the PR was opened
  since=$(node -e 'console.log((JSON.parse(process.argv[1]).created_at||"").slice(0,10))' "$p")
  g=$(api --paginate "repos/$repo_slug/actions/runs?event=merge_group&per_page=100${since:+&created=%3E%3D$since}" --jq '.workflow_runs[]' 2>/dev/null || true)
  node -e '
    /* items one JSON per line; a page object (a stand-in without --jq) is opened up too */
    const items=(txt,key)=>txt.split("\n").filter(l=>l.trim()).flatMap(l=>{try{const o=JSON.parse(l);return Array.isArray(o[key])?o[key]:(o&&o.id!==undefined||o.status?[o]:[])}catch(e){return[]}});
    const p=JSON.parse(process.argv[1]), runs=items(process.argv[2],"check_runs");
    const mine=items(process.argv[3],"workflow_runs").filter(r=>new RegExp("/pr-"+p.number+"-").test(r.head_branch||"")).sort((a,b)=>(b.created_at||"").localeCompare(a.created_at||""));
    const last=mine[0];   /* newest first */
    const bad=runs.filter(r=>["failure","cancelled","timed_out","action_required","startup_failure"].includes(r.conclusion));
    const going=runs.filter(r=>r.status!=="completed");
    let v="pending";
    if(p.merged)v="merged";
    else if(p.state==="closed")v="closed";
    else if(bad.length)v="failed";
    else if(p.mergeable_state==="dirty")v="dirty";
    else if(last&&last.status==="completed"&&last.conclusion!=="success"&&!p.auto_merge)v="dropped";   /* its queue run failed and it is out */
    console.log(v);
    console.error(`${p.html_url}  state=${p.merged?"merged":p.state} mergeable=${p.mergeable_state} auto-merge=${p.auto_merge?"on":"off"}  checks: ${runs.length-going.length-bad.length} ok, ${going.length} running, ${bad.length} failed`);
    bad.forEach(r=>console.error("  failed: "+r.name+"  "+r.html_url));
    if(last)console.error("  merge queue run: "+last.status+(last.conclusion?" "+last.conclusion:"")+"  "+last.html_url);
  ' "$p" "$c" "$g"
}

if [ "${1:-}" = "--status" ]; then
  n=${2:-$(pr_of_branch "$(git branch --show-current)")}
  [ -n "$n" ] || die "no open PR for this branch; give its number"
  status "$n"; exit 0
fi

wait=1; [ "${1:-}" = "--no-wait" ] && { wait=0; shift; }
msg="${1:?commit message}"; shift || true
paths=("$@"); [ ${#paths[@]} -eq 0 ] && paths=(public worker test scripts schema.sql CLAUDE.md .gitattributes docs .github wrangler.toml)
# A path counts when it exists OR git tracks it (a deletion is a change too).
existing=(); for p in "${paths[@]}"; do { [ -e "$p" ] || [ -n "$(git ls-files -- "$p" 2>/dev/null)" ]; } && existing+=("$p"); done
# None of them: stop — `git add -A` with no path would stage the whole checkout.
[ ${#existing[@]} -gt 0 ] || die "none of these paths exist or are tracked: ${paths[*]}"

git config merge.ohlists.name "OVERHUMAN list lines (scripts/merge-lists.js)"
git config merge.ohlists.driver "node scripts/merge-lists.js %O %A %B %P"
git config push.negotiate true
gh api "repos/$repo_slug" --jq .full_name >/dev/null 2>&1 || die "gh cannot reach $repo_slug from this session (attach the repo with push access)"

# ---- main's own CI: a red that is main's, said before it looks like yours (Ivan, 21 Dec)
# The newest completed full run of ci on main (a push or the nightly; a cancelled one
# proves nothing). Red: the failing test files, from the shards' "Test failed"
# annotations (scripts/ci-run-shard.sh). Never stops the ship.
main_ci() {
  local runs id jobs ids files
  runs=$(api "repos/$repo_slug/actions/workflows/ci.yml/runs?branch=main&status=completed&per_page=50" 2>/dev/null) \
    || { say "(could not read main's CI runs; carrying on)"; return 0; }
  read -r id concl url < <(node -e '
    const r=(JSON.parse(process.argv[1]).workflow_runs||[]).filter(r=>["push","schedule"].includes(r.event)&&["success","failure"].includes(r.conclusion))
      .sort((a,b)=>(b.created_at||"").localeCompare(a.created_at||""))[0];
    console.log(r?[r.id,r.conclusion,r.html_url].join(" "):"- none -")' "$runs" 2>/dev/null || echo "- none -") || true
  [ "${concl:-none}" = failure ] || return 0
  jobs=$(api --paginate "repos/$repo_slug/actions/runs/$id/jobs?per_page=100" --jq '.jobs[]' 2>/dev/null || true)
  ids=$(node -e 'process.argv[1].split("\n").forEach(l=>{try{const j=JSON.parse(l);if(j.conclusion==="failure"&&/^test /.test(j.name||""))console.log(j.id)}catch(e){}})' "$jobs" 2>/dev/null || true)
  files=$(for j in $ids; do
    node -e 'try{JSON.parse(process.argv[1]).forEach(a=>{if(a.title==="Test failed")console.log(a.message)})}catch(e){}' \
      "$(api "repos/$repo_slug/check-runs/$j/annotations" 2>/dev/null || true)" || true
  done | sort -u)
  say "WARNING: main itself is RED on its latest full CI run ($url)."
  if [ -n "$files" ]; then say "  failing on main:"; while IFS= read -r f; do say "    $f"; done <<<"$files"
  else say "  (the failing test could not be read; see the run)"; fi
  say "  A red in these on your PR is main's, not yours. This does not stop the ship."
}
main_ci

# ---- 1. a branch from the newest main, carrying this work
git fetch -q --depth=50 origin main
cur=$(git branch --show-current)
if [[ "$cur" == pr/* ]]; then
  branch=$cur
  say "on $branch — the fix goes onto the same PR"
else
  topic=$(printf '%s' "$msg" | tr 'A-Z' 'a-z' | tr -cs 'a-z0-9' '-' | cut -c1-40 | sed 's/^-*//;s/-*$//')
  branch="pr/${topic:-change}-$(date -u +%m%d-%H%M%S)"
  ahead=$(git rev-list --count origin/main..HEAD 2>/dev/null || echo 0)
  before=$(git stash list | wc -l)
  git stash push -u -q -m "ship-pr: work in progress" 2>/dev/null || true   # everything: the branch is cut from a clean tree
  stashed=$(( $(git stash list | wc -l) - before ))
  git checkout -q -B "$branch" HEAD
  if [ "$ahead" -gt 0 ]; then
    # where this checkout left origin/main (HEAD~N is wrong once a merge is in the range)
    start=$(git merge-base HEAD origin/main)
    git rebase -q --onto origin/main "$start" || die "your local commits conflict with the newest main — resolve, git rebase --continue, run again"
  else
    git reset -q --hard origin/main
  fi
  # this checkout's main follows origin again; the work lives on the branch now
  [ -n "$cur" ] && [ "$cur" != "$branch" ] && git branch -f "$cur" origin/main 2>/dev/null || true
  if [ "$stashed" -gt 0 ] && ! git stash pop -q; then
    say "STOP: your changes conflict with the newest main in:"; git diff --name-only --diff-filter=U
    die "resolve them on $branch, 'git stash drop', run again"
  fi
fi

# ---- 2. checks that cost seconds, before anything leaves
m=$(git diff --name-only HEAD -- "${existing[@]}" | xargs -r grep -lE '^(<<<<<<<|>>>>>>>) ' 2>/dev/null || true)
[ -n "$m" ] && die "conflict markers left in: $m"
while IFS= read -r f; do
  [[ "$f" == *.js && -f "$f" ]] || continue
  node --check "$f" 2>/dev/null || { node --check "$f" || true; die "$f does not parse"; }
done < <( { git diff --name-only origin/main -- "${existing[@]}"; git ls-files --others --exclude-standard -- "${existing[@]}"; } | sort -u)

git add -A "${existing[@]}"
if ! git diff --cached --quiet; then
  trailer="Co-Authored-By: Claude ${CLAUDE_MODEL:-Opus 5.5} <noreply@anthropic.com>"
  [ -n "${CLAUDE_SESSION_URL:-}" ] && trailer="$trailer
Claude-Session: $CLAUDE_SESSION_URL"
  git commit -q -m "$msg

$trailer"
fi
[ "$(git rev-list --count origin/main..HEAD)" -gt 0 ] || die "nothing to ship: $branch has no change against main"
# Whose names the commits carry: a foreign address becomes a stranger under Contributors, for good.
node scripts/commit-authors.js origin/main..HEAD || die "nothing was pushed; your work is committed on $branch"

# ---- 3. pre-flight: the fast tests, on this work merged with the newest main
# A branch cut above already sits on the newest main; a pr/ branch run again may
# not, so the merge is made here without touching the checkout (merge-tree).
rev=HEAD
if ! git merge-base --is-ancestor origin/main HEAD 2>/dev/null; then
  if tree=$(git merge-tree --write-tree HEAD origin/main 2>/dev/null); then
    rev=$(git commit-tree "$tree" -p HEAD -p origin/main -m "pre-flight: $branch merged with main")
  else
    say "pre-flight: $branch does not merge cleanly with the newest main here; it runs on $branch alone"
  fi
fi
say "pre-flight: the fast tests on $(git rev-parse --short "$rev") (scripts/preflight-tests.txt)"
if ! node scripts/preflight.js --rev "$rev"; then
  say "STOP: pre-flight is red — nothing was pushed. Each of these would have been a red CI run."
  say "Your work is committed on $branch: fix it here and run scripts/ship-pr.sh again with a message for the fix."
  exit 1
fi

# ---- 4. push, PR, queue
out=$(git push -q origin "HEAD:refs/heads/$branch" 2>&1) || true
# A shallow clone fetches main only, so no origin/<branch> ref appears: ask origin itself.
[ "$(git ls-remote origin "refs/heads/$branch" | cut -f1)" = "$(git rev-parse HEAD)" ] \
  || { say "$out" | grep -v -iE 'negotiat|moved|new location|^remote: *$'; die "the push of $branch did not land"; }
n=$(pr_of_branch "$branch")
if [ -z "$n" ]; then
  body="$(git log --format='%b' "$(git rev-list origin/main..HEAD | tail -1)" -1 | sed '/^Co-Authored-By:/d;/^Claude-Session:/d')

Shipped with scripts/ship-pr.sh. The merge queue lands it once the required status \`ci\` is green."
  n=$(api "repos/$repo_slug/pulls" -f title="$(git log --format=%s origin/main..HEAD | tail -1 | cut -c1-250)" -f head="$branch" -f base=main -f body="$body" --jq .number) \
    || die "GitHub would not open the PR"
  say "PR #$n opened: https://github.com/$repo_slug/pull/$n"
else
  say "PR #$n updated"
fi
# Auto-merge (the sessions' route for it). With the merge queue required on
# main, auto-merge is how a PR enters the queue once its own checks pass.
if ! out=$(api -X PUT "repos/$repo_slug/pulls/$n/ccr/auto_merge" -f merge_method=squash 2>&1); then
  say "  GitHub: $out"
  # Only GitHub's own answers about the repository's settings mean "not switched on yet";
  # anything else (network, access, a server error) is said as it is.
  if ! grep -qiE 'auto.?merge is not allowed|clean status|protected branch rules not configured|not allowed for this repository' <<<"$out"; then
    say "GitHub refused auto-merge for PR #$n for another reason than the repository settings (above)."
    die "the PR is open; run scripts/ship-pr.sh again once it is cleared, or check: scripts/ship-pr.sh --status $n"
  fi
  say "The PR is open, but GitHub would not turn on auto-merge for it: the ruleset for main (require PR +"
  say "required status ci) and \"Allow auto-merge\" are not switched on yet. Until Ivan switches them on,"
  say "ship with scripts/ship.sh as before (this PR can be closed)."
  exit 3
fi
say "PR #$n is queued: it merges by itself once ci is green."
[ "$wait" = 1 ] || { git checkout -q "${cur:-main}" 2>/dev/null || true; exit 0; }

# ---- 5. wait for the verdict
deadline=$(( $(date +%s) + ${SHIP_PR_DEADLINE:-3600} ))
while :; do
  v=$(status "$n" 2>/tmp/ship-pr-$$.log) || v=pending
  case "$v" in
    merged)
      cat /tmp/ship-pr-$$.log
      git checkout -q main 2>/dev/null || git checkout -q -B main origin/main
      if ! err=$( { git fetch -q --depth=50 origin main && git reset -q --keep origin/main; } 2>&1 ); then
        say "merged: PR #$n is on main, but this checkout could not move to the new main:"
        say "$err"
        say "Nothing is lost: see git status, put your local changes aside, then git reset --keep origin/main."
        exit 5
      fi
      say "merged: $(git log --oneline -1 origin/main)"
      say "Both Cloudflare accounts deploy main by themselves; check the live app."
      exit 0 ;;
    failed)
      cat /tmp/ship-pr-$$.log
      say "CI is red — the failing job's log is behind the link above (or: gh api repos/$repo_slug/actions/jobs/<job id>/logs)."
      main_ci
      say "Fix it here (you are on $branch) and run scripts/ship-pr.sh again with a message for the fix."
      exit 1 ;;
    dirty)
      # Main moved and GitHub cannot merge. Most often two PRs added a list
      # line at the same place (a <script>, an i18n phrase) — GitHub's merge
      # has no merge-lists.js; ours does. Merge main in here: if that is clean,
      # push and keep waiting; a real conflict stops for a person.
      say "main moved and conflicts with PR #$n — merging main into $branch here"
      git fetch -q --depth=50 origin main
      if git merge -q --no-edit origin/main 2>/dev/null && [ -z "$(git diff --name-only --diff-filter=U)" ]; then
        node scripts/commit-authors.js origin/main..HEAD || die "the merge of main into $branch was not pushed"
        git push -q origin "HEAD:refs/heads/$branch" 2>/dev/null || die "could not push the merge of main into $branch"
        say "merged main in without a conflict (list lines resolve themselves); CI runs again"
        sleep 30; continue
      fi
      cat /tmp/ship-pr-$$.log
      say "A real conflict with main in:"; git diff --name-only --diff-filter=U
      say "Resolve on $branch, git commit, then run scripts/ship-pr.sh again with a message."
      exit 1 ;;
    dropped)
      cat /tmp/ship-pr-$$.log
      say "The merge queue took PR #$n out: tested together with what landed before it, ci was red (or it was dequeued)."
      say "Its run is linked above. Fix on $branch and run scripts/ship-pr.sh again."
      exit 1 ;;
    closed) cat /tmp/ship-pr-$$.log; die "PR #$n was closed without merging" ;;
  esac
  [ "$(date +%s)" -gt "$deadline" ] && { cat /tmp/ship-pr-$$.log; say "still not merged after the deadline; nothing lost. Check: scripts/ship-pr.sh --status $n"; exit 2; }
  sleep 30
done
