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
#   2. Before anything leaves: no conflict markers, every changed .js parses.
#   3. No cache-version bump: the deploy stamps sw.js (scripts/stamp-sw.js).
#   4. The branch is pushed, a PR opened (gh), and auto-merge asked for. With the
#      merge queue on (Ivan's ruleset), "merge when ready" puts it in the queue;
#      the queue tests it with whatever lands before it and merges only green.
#   5. It waits (default 60 min, SHIP_PR_DEADLINE seconds) and says how it ended:
#      merged (then this checkout returns to main, up to date), red (which job,
#      and the command for its log), or out of the queue for a conflict (merge
#      origin/main into the branch, run again).
# Until the ruleset is on (no "require PR", no auto-merge in the repo) this
# stops after opening the PR and says so: then ship with scripts/ship.sh.
set -euo pipefail
repo_slug=vanshvab/gym-app
root=$(cd "$(dirname "$0")/.." && pwd); cd "$root"
say() { printf '%s\n' "$*"; }
die() { say "STOP: $*"; exit 1; }
command -v gh >/dev/null || die "gh (GitHub CLI) is not installed in this session"

pr_of_branch() { gh pr list -R "$repo_slug" --head "$1" --state open --json number --jq '.[0].number // empty' 2>/dev/null; }

# ---- the verdict on one PR: merged / failed / dirty / pending
status() {
  local n=$1 j
  j=$(gh pr view "$n" -R "$repo_slug" --json state,mergeStateStatus,autoMergeRequest,statusCheckRollup,url)
  # in the merge queue? (not among gh's --json fields)
  q=$(gh api graphql -f query='query($o:String!,$r:String!,$n:Int!){repository(owner:$o,name:$r){pullRequest(number:$n){mergeQueueEntry{state position}}}}' \
      -F o="${repo_slug%/*}" -F r="${repo_slug#*/}" -F n="$n" --jq '.data.repository.pullRequest.mergeQueueEntry // {} | tojson' 2>/dev/null || echo '{}')
  node -e '
    const p=JSON.parse(process.argv[1]), q=JSON.parse(process.argv[2]||"{}"), checks=p.statusCheckRollup||[];
    const bad=checks.filter(c=>["FAILURE","CANCELLED","TIMED_OUT","ACTION_REQUIRED","ERROR"].includes(c.conclusion||c.state));
    const run=checks.filter(c=>c.status&&c.status!=="COMPLETED"||c.state==="PENDING");
    let v="pending";
    if(p.state==="MERGED")v="merged";
    else if(p.state==="CLOSED")v="closed";
    else if(bad.length)v="failed";
    else if(p.mergeStateStatus==="DIRTY")v="dirty";
    else if(!q.state&&!p.autoMergeRequest)v="dropped";   /* the queue took it out: its merge-group run failed */
    console.log(v);
    console.error(`${p.url}  state=${p.state} merge=${p.mergeStateStatus} auto=${p.autoMergeRequest?"on":"off"} queue=${q.state?q.state+" #"+q.position:"-"} checks: ${checks.length-run.length-bad.length} ok, ${run.length} running, ${bad.length} failed`);
    bad.forEach(c=>console.error("  failed: "+(c.name||c.context)+"  "+(c.detailsUrl||c.targetUrl||"")));
  ' "$j" "$q"
}

if [ "${1:-}" = "--status" ]; then
  n=${2:-$(pr_of_branch "$(git branch --show-current)")}
  [ -n "$n" ] || die "no open PR for this branch; give its number"
  status "$n"; exit 0
fi

wait=1; [ "${1:-}" = "--no-wait" ] && { wait=0; shift; }
msg="${1:?commit message}"; shift || true
paths=("$@"); [ ${#paths[@]} -eq 0 ] && paths=(public worker test scripts schema.sql CLAUDE.md .gitattributes docs .github wrangler.toml)
existing=(); for p in "${paths[@]}"; do [ -e "$p" ] && existing+=("$p"); done

git config merge.ohlists.name "OVERHUMAN list lines (scripts/merge-lists.js)"
git config merge.ohlists.driver "node scripts/merge-lists.js %O %A %B %P"
git config push.negotiate true
gh api "repos/$repo_slug" --jq .full_name >/dev/null 2>&1 || die "gh cannot reach $repo_slug from this session (attach the repo with push access)"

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
    start=$(git rev-parse HEAD~"$ahead")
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
  node --check "$f" 2>/dev/null || { node --check "$f"; die "$f does not parse"; }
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

# ---- 4. push, PR, queue
out=$(git push -q origin "HEAD:refs/heads/$branch" 2>&1) || true
# A shallow clone fetches main only, so no origin/<branch> ref appears: ask origin itself.
[ "$(git ls-remote origin "refs/heads/$branch" | cut -f1)" = "$(git rev-parse HEAD)" ] \
  || { say "$out" | grep -v -iE 'negotiat|moved|new location|^remote: *$'; die "the push of $branch did not land"; }
n=$(pr_of_branch "$branch")
if [ -z "$n" ]; then
  body="$(git log --format='%b' -1 | sed '/^Co-Authored-By:/d;/^Claude-Session:/d')

Shipped with scripts/ship-pr.sh. The merge queue lands it once the required status \`ci\` is green."
  url=$(gh pr create -R "$repo_slug" --base main --head "$branch" --title "$(git log --format=%s -1)" --body "$body")
  n=${url##*/}
  say "PR #$n opened: $url"
else
  say "PR #$n updated"
fi
if ! out=$(gh pr merge "$n" -R "$repo_slug" --auto --squash 2>&1); then
  if grep -qiE 'merge queue|merge strategy|not allowed' <<<"$out" && out2=$(gh pr merge "$n" -R "$repo_slug" --auto 2>&1); then :; else
    say "$out"
    say "The PR is open, but GitHub would not queue it: the ruleset for main (require PR + status ci + merge queue)"
    say "and auto-merge are not switched on yet. Until Ivan switches them on, ship with scripts/ship.sh as before."
    exit 3
  fi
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
      git fetch -q --depth=50 origin main && git reset -q --keep origin/main || true
      say "merged: $(git log --oneline -1 origin/main)"
      say "Both Cloudflare accounts deploy main by themselves; check the live app."
      exit 0 ;;
    failed)
      cat /tmp/ship-pr-$$.log
      say "CI is red. The log:  gh run view -R $repo_slug --log-failed \$(gh run list -R $repo_slug --branch $branch -L1 --json databaseId --jq '.[0].databaseId')"
      say "Fix it here (you are on $branch) and run scripts/ship-pr.sh again with a message for the fix."
      exit 1 ;;
    dirty)
      cat /tmp/ship-pr-$$.log
      say "Main moved and now conflicts with this PR. On $branch: git fetch --depth=50 origin main && git merge origin/main,"
      say "resolve, then run scripts/ship-pr.sh again."
      exit 1 ;;
    dropped)
      cat /tmp/ship-pr-$$.log
      say "The merge queue took PR #$n out: tested together with what landed before it, ci was red (or it was dequeued)."
      say "The run: gh run list -R $repo_slug --event merge_group -L5. Fix on $branch and run scripts/ship-pr.sh again."
      exit 1 ;;
    closed) cat /tmp/ship-pr-$$.log; die "PR #$n was closed without merging" ;;
  esac
  [ "$(date +%s)" -gt "$deadline" ] && { cat /tmp/ship-pr-$$.log; say "still not merged after the deadline; nothing lost. Check: scripts/ship-pr.sh --status $n"; exit 2; }
  sleep 30
done
