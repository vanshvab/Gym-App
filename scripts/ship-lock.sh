#!/usr/bin/env bash
# The push queue of scripts/ship.sh: one push at a time, across every session.
#
#   scripts/ship-lock.sh acquire BRANCH   waits for the lock, prints its sha
#   scripts/ship-lock.sh release BRANCH SHA
#
# The lock is a branch on origin holding an empty commit. Taking it is one
# atomic push that succeeds only while the branch does not exist
# (--force-with-lease=ref: with nothing expected), so two sessions can never
# both hold it. Releasing deletes it only if it is still the commit we made
# (lease on our sha): a lock taken over from us is never deleted by us.
# A lock older than SHIP_LOCK_STALE seconds (default 1200) is taken over —
# a session that died while holding it must not stop everyone.
#
# Settings for the tests (test/ship-lock.test.js), real values otherwise:
#   SHIP_LOCK_POLL   seconds between tries (10)
#   SHIP_LOCK_STALE  age after which a lock is taken over (1200)
#   SHIP_LOCK_WAIT   seconds to wait in all before giving up (2400)
#   SHIP_LOCK_REMOTE remote name (origin)
set -euo pipefail
cmd=${1:?acquire|release}; branch=${2:?lock branch}
remote=${SHIP_LOCK_REMOTE:-origin}
poll=${SHIP_LOCK_POLL:-10}; stale=${SHIP_LOCK_STALE:-1200}; limit=${SHIP_LOCK_WAIT:-2400}
ref="refs/heads/$branch"

case "$cmd" in
acquire)
  empty=$(git mktree </dev/null)
  waited=0; said=-1
  while :; do
    sha=$(echo "ship lock $(hostname) ${CLAUDE_SESSION_URL:-} $$ $(date +%s%N)" | git commit-tree "$empty")
    if git push -q "$remote" "$sha:$ref" --force-with-lease="$ref:" 2>/dev/null; then echo "$sha"; exit 0; fi
    held=$(git ls-remote "$remote" "$ref" | cut -f1)
    if [ -n "$held" ]; then
      git fetch -q "$remote" "$ref" 2>/dev/null || true
      age=$(( $(date +%s) - $(git log -1 --format=%ct FETCH_HEAD 2>/dev/null || date +%s) ))
      if [ "$age" -gt "$stale" ] && git push -q "$remote" "$sha:$ref" --force-with-lease="$ref:$held" 2>/dev/null; then
        echo "took over a lock left for ${age}s" >&2; echo "$sha"; exit 0
      fi
      if [ $((waited / 60)) -ne "$said" ]; then said=$((waited / 60))
        echo "waiting for the push queue ($(git log -1 --format=%s FETCH_HEAD 2>/dev/null | cut -c1-60), ${age}s)" >&2; fi
    fi
    sleep "$poll"; waited=$((waited + poll))
    [ "$waited" -ge "$limit" ] && { echo "STOP: waited ${limit}s for the push queue" >&2; exit 1; }
  done ;;
release)
  sha=${3:?sha}
  git push -q "$remote" --delete "$ref" --force-with-lease="$ref:$sha" 2>/dev/null || true ;;
*) echo "usage: $0 acquire|release BRANCH [SHA]" >&2; exit 2 ;;
esac
