#!/usr/bin/env bash
# Rebase, test, commit, push — and stop at the first thing that is wrong.
# Nothing is committed while a conflict, a marker or a failing test is in the tree.
#   scripts/ship.sh "Commit message" [path ...]
#   (default paths: public worker test scripts schema.sql CLAUDE.md .gitattributes docs)
#
# How it stays fast when ten sessions push at once:
#   1. The whole suite runs once, in parallel (scripts/run-tests.js), on this
#      work rebased onto the newest main. Each test is traced: which repo files
#      it read.
#   2. The commit carries no cache-version bump, so two commits never
#      conflict on that line.
#   3. Push loop: if main moved meanwhile, rebase onto it and re-run ONLY the
#      tests whose traced inputs changed in what arrived — then bump the cache
#      version past main's and push. A list conflict (a <script> line, an i18n
#      phrase, the version) resolves itself (scripts/merge-lists.js); anything
#      else stops for a person.
#   4. With lock_branch set in scripts/ship.conf, step 3 runs holding a lock
#      (that branch on origin, created atomically), so pushes queue instead of
#      overtaking each other. A lock older than 20 minutes is taken over.
set -euo pipefail
# Run from a copy: the stash and the rebase below rewrite scripts/ship.sh
# itself, and bash reads a script as it goes.
if [ -z "${SHIP_ROOT:-}" ]; then
  root=$(cd "$(dirname "$0")/.." && pwd); copy=$(mktemp)
  cp "$0" "$copy"; SHIP_ROOT="$root" exec bash "$copy" "$@"
fi
cd "$SHIP_ROOT"
msg="${1:?commit message}"; shift || true
paths=("$@"); [ ${#paths[@]} -eq 0 ] && paths=(public worker test scripts schema.sql CLAUDE.md .gitattributes docs)
existing=(); for p in "${paths[@]}"; do [ -e "$p" ] && existing+=("$p"); done

git config merge.ohlists.name "OVERHUMAN list lines (scripts/merge-lists.js)"
git config merge.ohlists.driver "node scripts/merge-lists.js %O %A %B %P"
lock_branch=""; [ -f scripts/ship.conf ] && lock_branch=$(sed -n 's/^lock_branch=//p' scripts/ship.conf | tr -d '[:space:]')

version() { grep -o "overhuman-v[0-9]*" "${1:-public/sw.js}" | head -1 | tr -dc 0-9; }
markers() { git diff --name-only HEAD -- "${existing[@]}" 2>/dev/null | xargs -r grep -lE '^(<<<<<<<|>>>>>>>) ' 2>/dev/null || true; }

# ---- 1. rebase the work in progress onto the newest main, then test it all
before=$(git stash list | wc -l)
git stash push -u -q || true
stashed=$(( $(git stash list | wc -l) - before ))
git pull -q --rebase
if [ "$stashed" -gt 0 ] && ! git stash pop -q; then
  echo "STOP: conflict after rebase in:"; git diff --name-only --diff-filter=U
  echo "Resolve it, then 'git stash drop' and run again."; exit 1
fi
if git diff --name-only --diff-filter=U | grep -q .; then echo "STOP: unresolved files"; git diff --name-only --diff-filter=U; exit 1; fi
m=$(markers); [ -n "$m" ] && { echo "STOP: conflict markers left in: $m"; exit 1; }

base=$(git rev-parse HEAD)
node scripts/run-tests.js || { echo "STOP: tests failing or skipped, nothing committed."; exit 1; }

git add -A "${existing[@]}"
if ! git diff --cached --quiet; then
  trailer="Co-Authored-By: Claude ${CLAUDE_MODEL:-Opus 5.5} <noreply@anthropic.com>"
  [ -n "${CLAUDE_SESSION_URL:-}" ] && trailer="$trailer
Claude-Session: $CLAUDE_SESSION_URL"
  git commit -q -m "$msg

$trailer"
elif [ "$(git rev-list --count origin/main..HEAD)" -eq 0 ]; then
  echo "nothing to commit"; exit 0
else
  echo "nothing new to commit — pushing the commit(s) already made here"
fi

# Work not in this commit (other paths) waits in a stash while the commit is
# rebased and pushed, and comes back whatever happens.
parked=0
if ! git diff --quiet || [ -n "$(git ls-files --others --exclude-standard)" ]; then
  git stash push -u -q -m "ship.sh: work not in this commit" && parked=1
fi
unpark() { [ "$parked" = 1 ] && { git stash pop -q || echo "NOTE: your other work is in 'git stash list' (ship.sh: work not in this commit)"; }; parked=0; }

# ---- optional lock: one push at a time
lock_sha=""
release() {
  unpark
  [ -n "$lock_sha" ] && git push -q origin --delete "refs/heads/$lock_branch" \
    --force-with-lease="refs/heads/$lock_branch:$lock_sha" 2>/dev/null || true
}
trap release EXIT
if [ -n "$lock_branch" ]; then
  empty=$(git mktree </dev/null)
  waited=0
  while :; do
    lock_sha=$(echo "ship lock $(hostname) ${CLAUDE_SESSION_URL:-} $(date +%s)" | git commit-tree "$empty")
    if git push -q origin "$lock_sha:refs/heads/$lock_branch" --force-with-lease="refs/heads/$lock_branch:" 2>/dev/null; then break; fi
    held=$(git ls-remote origin "refs/heads/$lock_branch" | cut -f1)
    if [ -n "$held" ]; then
      git fetch -q origin "refs/heads/$lock_branch" 2>/dev/null || true
      age=$(( $(date +%s) - $(git log -1 --format=%ct FETCH_HEAD 2>/dev/null || date +%s) ))
      if [ "$age" -gt 1200 ] && git push -q origin "$lock_sha:refs/heads/$lock_branch" --force-with-lease="refs/heads/$lock_branch:$held" 2>/dev/null; then
        echo "took over a lock left for ${age}s"; break
      fi
      [ $((waited % 60)) -eq 0 ] && echo "waiting for the push queue ($(git log -1 --format=%s FETCH_HEAD 2>/dev/null | cut -c1-60), ${age}s)"
    fi
    lock_sha=""; sleep 10; waited=$((waited+10))
    [ "$waited" -gt 2400 ] && { echo "STOP: waited 40 min for the push queue; commit stays local"; exit 1; }
  done
fi

# ---- 3. push: catch up with main, re-run only what that touched, bump, push
for try in $(seq 1 20); do
  git fetch -q origin main
  if [ "$(git rev-parse origin/main)" != "$base" ]; then
    git rebase -q origin/main || { echo "STOP: conflict while rebasing onto the newer main (not a list line). Resolve, git rebase --continue, run again."; exit 1; }
    # Only tests that read both what arrived and what this commit changes: the
    # rest already passed — here before the rebase, or on main as it stands.
    node scripts/run-tests.js --changed "$base" origin/main origin/main HEAD || { echo "STOP: tests failing after rebase, commit stays local."; exit 1; }
    base=$(git rev-parse origin/main)
  fi
  rem=$(git show origin/main:public/sw.js | grep -o "overhuman-v[0-9]*" | head -1 | tr -dc 0-9)
  cur=$(version)
  n=$(( (cur>rem?cur:rem) + 1 ))
  [ "$cur" -gt "$rem" ] && n=$cur
  sed -i "s/overhuman-v[0-9]*/overhuman-v$n/" public/sw.js
  git commit -q --amend --no-edit public/sw.js
  if git push -q origin HEAD:main 2>/dev/null; then
    git status -sb | head -1; git log --oneline -1; echo "shipped v$n"; exit 0
  fi
  echo "push overtaken — catching up with main (try $try)"
done
echo "STOP: push kept being overtaken; nothing lost, commit is local. Run again."; exit 1
