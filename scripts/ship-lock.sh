#!/usr/bin/env bash
# The push queue of scripts/ship.sh: one push at a time, across every session.
#
#   scripts/ship-lock.sh acquire BRANCH   waits for the lock, prints its sha
#   scripts/ship-lock.sh beat BRANCH SHA  still holding: a fresh "held" on top, prints its sha
#   scripts/ship-lock.sh release BRANCH SHA
#
# The lock is a branch on origin that only ever moves FORWARD: each state is an
# empty commit on top of the previous one, its subject saying "ship lock free"
# or "ship lock held by …". Taking the lock pushes a "held" commit on top of a
# "free" one; letting go pushes a "free" commit on top of our own "held" one.
# Both are plain fast-forward pushes — no delete, no force: the sessions' git
# proxy refuses to delete a branch (403, 11 Dec), and that left a lock nobody
# could release. A fast-forward is also the atomic part: two sessions that both
# saw "free" build on the same commit, origin takes the first and refuses the
# second as not a fast-forward. Letting go builds on OUR held commit, so a lock
# taken over from us is never released by us.
# A held lock older than SHIP_LOCK_STALE seconds (default 600) is taken over —
# a session that died while holding it must not stop everyone. A tip whose
# subject is not "ship lock free" (the old delete-style locks too) is held.
# The age is the tip's: a holder whose catch-up runs long (a shared file
# changed, 167 tests, 17 minutes on 11 Dec) beats every few minutes, so only a
# session that stopped beating is ever taken over. Beats every 2 minutes, taken
# over after 10 without one: a lock left by a dead session costs the queue 10
# minutes, not 20 (11 Dec, twice).
#
# Settings for the tests (test/ship-lock.test.js), real values otherwise:
#   SHIP_LOCK_POLL   seconds between tries (10)
#   SHIP_LOCK_STALE  age after which a lock is taken over (600: four missed beats)
#   SHIP_LOCK_WAIT   seconds to wait in all before giving up (5400: ten sessions
#                    queued at 10-25 minutes a turn outlasted 40 on 11 Dec)
#   SHIP_LOCK_REMOTE remote name (origin)
set -euo pipefail
cmd=${1:?acquire|release}; branch=${2:?lock branch}
remote=${SHIP_LOCK_REMOTE:-origin}
poll=${SHIP_LOCK_POLL:-10}; stale=${SHIP_LOCK_STALE:-600}; limit=${SHIP_LOCK_WAIT:-5400}
ref="refs/heads/$branch"
empty=$(git mktree </dev/null)
who="$(hostname) ${CLAUDE_SESSION_URL:-} $$"

tip() { git ls-remote "$remote" "$ref" | cut -f1; }
# Bring the lock's tip here (its history is a chain of empty commits: tiny).
fetch_tip() { git fetch -q "$remote" "+$ref:refs/ship-lock/tip" 2>/dev/null && git rev-parse refs/ship-lock/tip; }
on_top() {  # on_top PARENT SUBJECT -> a new empty commit; PARENT empty = the first one
  if [ -n "$1" ]; then git commit-tree "$empty" -p "$1" -m "$2"; else git commit-tree "$empty" -m "$2"; fi
}
push_ff() { git push -q "$remote" "$1:$ref" 2>&1; }   # never forced: a fast-forward or nothing

case "$cmd" in
acquire)
  waited=0; said=-1
  while :; do
    t=$(tip); state=free; age=0
    if [ -n "$t" ]; then
      t=$(fetch_tip) || t=""
      if [ -n "$t" ]; then
        subj=$(git log -1 --format=%s "$t"); age=$(( $(date +%s) - $(git log -1 --format=%ct "$t") ))
        case "$subj" in "ship lock free"*) state=free ;; *) state=held ;; esac
      fi
    fi
    if [ "$state" = free ] || [ "$age" -gt "$stale" ]; then
      new=$(on_top "$t" "ship lock held by $who $(date +%s%N)")
      if err=$(push_ff "$new"); then
        [ "$state" = held ] && echo "took over a lock left for ${age}s" >&2
        echo "$new"; exit 0
      fi
      # Refused although the lock was there for the taking and nobody moved it:
      # that is not a queue, it is no right to push — say so instead of waiting.
      if [ "$(tip)" = "$t" ]; then
        echo "STOP: the push queue cannot be taken, origin refuses the lock push:" >&2
        sed 's/^/  git: /' <<<"$err" | tail -6 >&2; exit 1
      fi
      continue   # someone else took it first: look again at once
    fi
    if [ $((waited / 60)) -ne "$said" ]; then said=$((waited / 60))
      echo "waiting for the push queue ($(git log -1 --format=%s "$t" | cut -c1-60), ${age}s)" >&2; fi
    sleep "$poll"; waited=$((waited + poll))
    [ "$waited" -ge "$limit" ] && { echo "STOP: waited ${limit}s for the push queue" >&2; exit 1; }
  done ;;
beat)
  sha=${3:?sha}
  new=$(on_top "$sha" "ship lock held by $who (alive) $(date +%s%N)")
  push_ff "$new" >/dev/null && { echo "$new"; exit 0; }
  echo "NOTE: the push queue was taken over from this session" >&2; exit 1 ;;
release)
  sha=${3:?sha}
  # Built on our own held commit: if the lock was taken over, this is not a
  # fast-forward and origin refuses it — which is exactly right.
  new=$(on_top "$sha" "ship lock free (released by $who)")
  if ! err=$(push_ff "$new") && [ "$(tip)" = "$sha" ]; then
    echo "NOTE: could not release the push queue; others take it over after ${stale}s:" >&2
    sed 's/^/  git: /' <<<"$err" | tail -4 >&2
  fi
  exit 0 ;;
*) echo "usage: $0 acquire|release BRANCH [SHA]" >&2; exit 2 ;;
esac
