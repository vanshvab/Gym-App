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
#      (that branch on origin, moved only forward), so pushes queue instead of
#      overtaking each other. A lock older than 20 minutes is taken over.
#   6. With queue_branch set in scripts/ship.conf (11 Dec, P0), steps 3-5 are
#      the merge queue instead (scripts/ship-queue.js): the commit takes a
#      ticket, first come first served; whoever holds the queue puts every
#      queued commit on main together, runs the FULL suite once for the batch,
#      drops only a commit that turns it red (its author gets the log) and
#      pushes the rest after another full run.  scripts/ship.sh status  prints it.
#   7. Right before the commit takes its ticket, ship.sh fetches main again and,
#      if main moved during the tests, rebases onto it and re-runs only what both
#      sides touched (14 Dec, Ivan: fewer conflicts — a ticket based on a main
#      half an hour old was dropped by the queue as "does not apply"). A conflict
#      is found here, by its author, and nothing is queued. The queue itself
#      refuses a commit whose main moved on more than 30 minutes ago
#      (SHIP_MAX_BASE_AGE in scripts/ship-queue.js).
#   5. A push is retried only when it was really overtaken (main moved). Any
#      other refusal (no access, too large, a rule) stops at once with git's
#      own message and what to do (scripts/ship-push.sh); access is checked
#      before the tests. Step 3 has a deadline, so it never turns for hours.
set -euo pipefail
# Run from a copy: the stash and the rebase below rewrite scripts/ship.sh
# itself, and bash reads a script as it goes.
if [ -z "${SHIP_ROOT:-}" ]; then
  root=$(cd "$(dirname "$0")/.." && pwd); copy=$(mktemp)
  cp "$0" "$copy"; SHIP_ROOT="$root" exec bash "$copy" "$@"
fi
cd "$SHIP_ROOT"
[ "${1:-}" = "status" ] && exec node scripts/ship-queue.js status
# Retired for main (14 Dec): with `retired=` in scripts/ship.conf it ships nothing — a push to
# main is refused by GitHub anyway (GH013), and a holder would only test what can never land.
retired=$( [ -f scripts/ship.conf ] && sed -n 's/^retired=//p' scripts/ship.conf | head -1 )
if [ -n "$retired" ]; then echo "STOP: ship.sh is retired — $retired"; exit 1; fi
msg="${1:?commit message}"; shift || true
paths=("$@"); [ ${#paths[@]} -eq 0 ] && paths=(public worker test scripts schema.sql CLAUDE.md .gitattributes docs)
existing=(); for p in "${paths[@]}"; do [ -e "$p" ] && existing+=("$p"); done

git config merge.ohlists.name "OVERHUMAN list lines (scripts/merge-lists.js)"
git config merge.ohlists.driver "node scripts/merge-lists.js %O %A %B %P"
git config push.negotiate true   # a shallow clone sends only what origin lacks
lock_branch=""; [ -f scripts/ship.conf ] && lock_branch=$(sed -n 's/^lock_branch=//p' scripts/ship.conf | tr -d '[:space:]')
queue_branch=""; [ -f scripts/ship.conf ] && queue_branch=$(sed -n 's/^queue_branch=//p' scripts/ship.conf | tr -d '[:space:]')

version() { grep -o "overhuman-v[0-9]*" "${1:-public/sw.js}" | head -1 | tr -dc 0-9; }
markers() { git diff --name-only HEAD -- "${existing[@]}" 2>/dev/null | xargs -r grep -lE '^(<<<<<<<|>>>>>>>) ' 2>/dev/null || true; }

# A commit that already passed the whole suite here, on main as it was then
# (.git/ship-green: "<commit> <main it was tested on>"), is not tested whole
# again: the push loop below catches it up with main and re-runs only what both
# sides touched. A push stopped in the queue (11 Dec: 40 minutes behind ten
# sessions) then costs minutes, not another full run.
tested=0
if [ -f .git/ship-green ] && read -r g_head g_base < .git/ship-green && [ "$g_head" = "$(git rev-parse HEAD)" ] \
   && git diff --quiet HEAD -- "${existing[@]}" && [ -z "$(git ls-files --others --exclude-standard -- "${existing[@]}")" ] \
   && git cat-file -e "$g_base^{commit}" 2>/dev/null; then
  tested=1; base=$g_base
  echo "$(git rev-parse --short HEAD) already passed every test on $(git rev-parse --short "$g_base") — catching up only"
fi
if [ "$tested" = 0 ]; then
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
# No right to push is found out now, in seconds — not after the whole suite.
bash scripts/ship-push.sh --check || exit 1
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
echo "$(git rev-parse HEAD) $base" > .git/ship-green
fi
# Whose files this ticket touches (docs/team/owners.md): a warning for another zone's files, a note
# for a shared hot file. Never a stop — the edit may have been agreed with the owner.
node scripts/owners.js ship "$base" || true

# Work not in this commit (other paths) waits in a stash while the commit is
# rebased and pushed, and comes back whatever happens.
parked=0
if ! git diff --quiet || [ -n "$(git ls-files --others --exclude-standard)" ]; then
  git stash push -u -q -m "ship.sh: work not in this commit" && parked=1
fi
unpark() { [ "$parked" = 1 ] && { git stash pop -q || echo "NOTE: your other work is in 'git stash list' (ship.sh: work not in this commit)"; }; parked=0; }

# ---- the merge queue (scripts/ship-queue.js), when it is switched on
if [ -n "$queue_branch" ]; then
  trap unpark EXIT
  # Main moved while the tests ran (they take half an hour): go onto it now.
  git fetch -q origin main
  if [ "$(git rev-parse origin/main)" != "$base" ]; then
    echo "main moved while this was tested ($(git rev-list --count "$base..origin/main") commit(s)) — rebasing onto it and re-running what both sides touched"
    if ! git rebase -q origin/main; then
      clash=$(git diff --name-only --diff-filter=U | tr '\n' ' ')
      git rebase --abort
      echo "STOP: main moved and changes the same lines as this commit in: $clash"
      echo "Nothing is queued and the commit is unchanged ($(git rev-parse --short HEAD)). Rebase it by hand (git rebase origin/main), then run ship.sh again."
      exit 1
    fi
    node scripts/run-tests.js --changed "$base" origin/main origin/main HEAD || { echo "STOP: tests failing after the rebase onto the newer main; nothing queued, commit stays local."; exit 1; }
    base=$(git rev-parse origin/main)
    echo "$(git rev-parse HEAD) $base" > .git/ship-green
  fi
  if node scripts/ship-queue.js submit; then
    # The commit is in main (rebased by the queue): this checkout follows main.
    git fetch -q origin main && git reset -q --keep origin/main
    git log --oneline -1; echo "shipped v$(version)"; exit 0
  fi
  echo "Nothing lost: the commit is local ($(git rev-parse --short HEAD))."; exit 1
fi

# ---- optional lock: one push at a time
lock_sha=""; lock_file=""; beat_pid=""
release() {
  # Nothing here may end the script early: under set -e, wait on the killed
  # beat loop returned 143 and the lock was never let go (11 Dec, v433).
  set +e
  unpark
  [ -n "$beat_pid" ] && { kill "$beat_pid" 2>/dev/null; wait "$beat_pid" 2>/dev/null; }
  [ -n "$lock_file" ] && lock_sha=$(cat "$lock_file")
  [ -n "$lock_sha" ] && bash scripts/ship-lock.sh release "$lock_branch" "$lock_sha"
  return 0
}
trap release EXIT
if [ -n "$lock_branch" ]; then
  # scripts/ship-lock.sh: an atomic branch on origin; it waits its turn.
  lock_sha=$(bash scripts/ship-lock.sh acquire "$lock_branch") || { echo "STOP: no turn in the push queue; commit stays local"; exit 1; }
  # While held, the lock beats every few minutes, so a long catch-up is never
  # taken for a dead session. The file holds the newest held sha for release.
  lock_file=$(mktemp); echo "$lock_sha" > "$lock_file"
  ( while sleep "${SHIP_LOCK_BEAT:-120}"; do
      n=$(bash scripts/ship-lock.sh beat "$lock_branch" "$(cat "$lock_file")") && echo "$n" > "$lock_file" || exit 0
    done ) &
  beat_pid=$!
fi

# ---- 3. push: catch up with main, re-run only what that touched, bump, push
# The deadline stops a push that cannot land from turning for hours; the held
# lock stays alive by its beat meanwhile.
deadline=$(( $(date +%s) + ${SHIP_PUSH_DEADLINE:-2700} ))
for try in $(seq 1 20); do
  [ "$(date +%s)" -gt "$deadline" ] && { echo "STOP: the push did not land before its deadline; nothing lost, commit is local. Run again."; exit 1; }
  git fetch -q origin main
  if [ "$(git rev-parse origin/main)" != "$base" ]; then
    git rebase -q origin/main || { echo "STOP: conflict while rebasing onto the newer main (not a list line). Resolve, git rebase --continue, run again."; exit 1; }
    # Only tests that read both what arrived and what this commit changes: the
    # rest already passed — here before the rebase, or on main as it stands.
    node scripts/run-tests.js --changed "$base" origin/main origin/main HEAD || { echo "STOP: tests failing after rebase, commit stays local."; exit 1; }
    base=$(git rev-parse origin/main)
    echo "$(git rev-parse HEAD) $base" > .git/ship-green
  fi
  rem=$(git show origin/main:public/sw.js | grep -o "overhuman-v[0-9]*" | head -1 | tr -dc 0-9)
  cur=$(version)
  n=$(( (cur>rem?cur:rem) + 1 ))
  [ "$cur" -gt "$rem" ] && n=$cur
  sed -i "s/overhuman-v[0-9]*/overhuman-v$n/" public/sw.js
  git commit -q --amend --no-edit public/sw.js
  pushed=0; bash scripts/ship-push.sh || pushed=$?
  if [ "$pushed" = 0 ]; then
    git status -sb | head -1; git log --oneline -1; echo "shipped v$n"; exit 0
  fi
  [ "$pushed" = 10 ] || { echo "Nothing lost: the commit is local ($(git rev-parse --short HEAD))."; exit 1; }
  echo "push overtaken — catching up with main (try $try)"
done
echo "STOP: push kept being overtaken; nothing lost, commit is local. Run again."; exit 1
