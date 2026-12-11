#!/usr/bin/env bash
# One push of HEAD to main, for scripts/ship.sh — and a verdict on why it failed.
#
#   scripts/ship-push.sh [REMOTE]     (default origin)
#     exit 0   pushed
#     exit 10  overtaken: main moved on origin — catch up and try again
#     exit 1   refused for any other reason: the reason is printed, with what to
#              do. Trying again cannot help, so ship.sh stops at once.
#   scripts/ship-push.sh --check [REMOTE]
#     a dry run, before the tests: no access to the repository at all is said
#     in seconds instead of after the whole suite.
#
# Why (11 Dec): ship.sh threw git's message away and called every refusal
# "overtaken". A session whose access was read-only retried 20 times, each try
# re-running tests, for hours — while a dry run passed, because a dry run only
# reads the list of branches and never sends anything.
set -uo pipefail
check=0; [ "${1:-}" = "--check" ] && { check=1; shift; }
remote=${1:-origin}

hint() {  # what a person or the session should do about this refusal
  local out=$1 url; url=$(git remote get-url "$remote" 2>/dev/null)
  if grep -qiE '\b403\b|permission|denied|not authori[sz]ed|forbidden|write access|read.only|not allowed' <<<"$out"; then
    echo "  This session may not push to $url."
    echo "  Session: attach the repository with push access (owner vanshvab, repo gym-app, access push),"
    echo "  then: git remote set-url $remote https://github.com/vanshvab/gym-app  and run ship.sh again."
    echo "  If it still says 403, it is the session's push permission — Ivan has to allow pushes for it."
  elif grep -qiE '\b413\b|too large|body exceeded|pack exceeds' <<<"$out"; then
    echo "  The push is too large — usually a shallow clone sending the whole tree."
    echo "  git config push.negotiate true; git fetch --depth=50 origin main; then run ship.sh again."
  elif grep -qiE 'GH013|GH009|push protection|secret' <<<"$out"; then
    echo "  GitHub refused a secret or a rule in the commit. Take it out of the commit; never bypass the rule."
  elif grep -qiE 'could not resolve|timed out|connection|\b429\b|\b50[234]\b' <<<"$out"; then
    echo "  The network or the proxy failed. Run ship.sh again in a few minutes; nothing is lost."
  else
    echo "  Not recognised. The commit stays local; read git's message above."
  fi
}

if [ "$check" = 1 ]; then
  out=$(git push --dry-run "$remote" HEAD:main 2>&1); code=$?
  # A dry run that is only behind main is fine here: the tests run first, the catch-up comes later.
  if [ $code -ne 0 ] && ! grep -qE '\[rejected\].*(fetch first|non-fast-forward)' <<<"$out"; then
    echo "STOP: no push access to $remote, checked before the tests:"; sed 's/^/  git: /' <<<"$out" | tail -8; hint "$out"; exit 1
  fi
  exit 0
fi

out=$(git push -q "$remote" HEAD:main 2>&1); code=$?
[ $code -eq 0 ] && exit 0
if grep -qE '\[rejected\].*(fetch first|non-fast-forward)|Updates were rejected because the (remote contains|tip of)' <<<"$out"; then
  exit 10
fi
echo "STOP: the push was refused (not overtaken):"; sed 's/^/  git: /' <<<"$out" | tail -12; hint "$out"
exit 1
