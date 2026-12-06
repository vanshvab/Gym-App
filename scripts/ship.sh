#!/usr/bin/env bash
# Rebase, bump the cache, test, commit, push — and stop at the first thing
# that is wrong. Nothing is committed while a conflict, a marker or a failing
# test is in the tree.
#   scripts/ship.sh "Commit message" [path ...]   (default paths: public worker test scripts CLAUDE.md)
set -euo pipefail
cd "$(dirname "$0")/.."
msg="${1:?commit message}"; shift || true
paths=("$@"); [ ${#paths[@]} -eq 0 ] && paths=(public worker test scripts CLAUDE.md)

cur=$(grep -o "overhuman-v[0-9]*" public/sw.js | head -1 | tr -dc 0-9)
before=$(git stash list | wc -l)
git stash push -u -q || true
stashed=$(( $(git stash list | wc -l) - before ))
git pull -q --rebase
if [ "$stashed" -gt 0 ] && ! git stash pop -q; then
  echo "STOP: conflict after rebase in:"; git diff --name-only --diff-filter=U
  echo "Resolve (keep both sides, dedupe i18n keys), then 'git stash drop' and run again."; exit 1
fi
if git diff --name-only --diff-filter=U | grep -q .; then echo "STOP: unresolved files"; git diff --name-only --diff-filter=U; exit 1; fi

rem=$(git show HEAD:public/sw.js | grep -o "overhuman-v[0-9]*" | head -1 | tr -dc 0-9)
n=$(( (cur>rem?cur:rem)+1 ))
sed -i "s/overhuman-v[0-9]*/overhuman-v$n/" public/sw.js

# A test that did not run is not a test that passed. Eleven files drive the
# real app through Playwright and exit 0 when it is missing, so a broken
# install would turn the whole browser half of the suite green and silent.
out=$(for t in test/*.test.js; do echo "$t | $(timeout 180 node "$t" 2>&1 | grep -E "^SKIP|passed, " | tail -1)"; done)
fails=$(echo "$out" | grep -v " 0 failed" || true)
if [ -n "$fails" ]; then echo "STOP: tests failing or skipped, nothing committed:"; echo "$fails"; exit 1; fi

git add -A "${paths[@]}" public/sw.js
trailer="Co-Authored-By: Claude ${CLAUDE_MODEL:-Opus 5.5} <noreply@anthropic.com>"
[ -n "${CLAUDE_SESSION_URL:-}" ] && trailer="$trailer
Claude-Session: $CLAUDE_SESSION_URL"
git commit -q -m "$msg

$trailer"
# Another session can push between our rebase and our push. Then rebase
# again, re-bump past theirs, re-run the tests, and try once more.
for try in 1 2 3 4 5 6 7 8; do
  if git push -q 2>/dev/null; then break; fi
  [ "$try" = 8 ] && { echo "STOP: push kept being overtaken; nothing lost, commit is local"; exit 1; }
  echo "push overtaken — rebasing on the newer main (try $try)"
  git pull -q --rebase || { echo "STOP: conflict while rebasing the commit; resolve, then git rebase --continue and run again"; exit 1; }
  rem=$(git show origin/main:public/sw.js | grep -o "overhuman-v[0-9]*" | head -1 | tr -dc 0-9)
  mine=$(grep -o "overhuman-v[0-9]*" public/sw.js | head -1 | tr -dc 0-9)
  if [ "$mine" -le "$rem" ]; then n=$((rem+1)); sed -i "s/overhuman-v[0-9]*/overhuman-v$n/" public/sw.js; git commit -q --amend --no-edit public/sw.js; fi
  fails=$(for t in test/*.test.js; do echo "$t $(timeout 180 node "$t" 2>&1 | tail -1)"; done | grep -v " 0 failed" || true)
  if [ -n "$fails" ]; then echo "STOP: tests failing after rebase, commit stays local:"; echo "$fails"; exit 1; fi
done
git status -sb | head -1
git log --oneline -1
echo "shipped v$n"
