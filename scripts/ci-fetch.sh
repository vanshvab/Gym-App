#!/usr/bin/env bash
# One DOWNLOAD on a CI runner, bounded in time and tried again if it stalls.
#
#   scripts/ci-fetch.sh <tries> <seconds> <command…>
#
# Runs the command; if it has not finished within <seconds> it is killed
# (TERM, then KILL 10 s later) and run again, up to <tries> times. Exit 0 on
# the first success; otherwise the last attempt's status (124 for a timeout).
# Every attempt's time and status is printed, so a slow mirror shows in the log.
#
# Why (14 Dec): test shards sat in "Install Playwright" until the 25-minute job
# limit cancelled them (run 49354503130, shard 4, twice). The browsers had
# downloaded in seconds; what hung was the apt work after them — `playwright
# install-deps` and `apt-get install ffmpeg`, both sent to /dev/null — which
# took 44 s on most shards and 7-25 min on others the same hour. An apt
# download from a stalled mirror has no deadline of its own.
#
# ONLY for fetching things (apt-get update, apt-get install --download-only,
# curl). Never for installing what was fetched (a killed dpkg leaves a broken
# system) and never for a test: red stays red (rule D). test/ci-fetch.test.js
# holds both.
set -uo pipefail
[ "$#" -ge 3 ] || { echo "usage: ci-fetch.sh <tries> <seconds> <command…>" >&2; exit 2; }
tries=$1; secs=$2; shift 2
[[ "$tries" =~ ^[1-9][0-9]*$ && "$secs" =~ ^[1-9][0-9]*$ ]] || { echo "ci-fetch.sh: tries and seconds are positive integers" >&2; exit 2; }
code=1
for ((i=1; i<=tries; i++)); do
  start=$SECONDS
  timeout -k 10 "$secs" "$@"; code=$?
  took=$((SECONDS-start))
  if [ "$code" -eq 0 ]; then echo "ci-fetch: ok in ${took}s (attempt $i/$tries): $*"; exit 0; fi
  if [ "$code" -eq 124 ] || [ "$code" -eq 137 ]; then why="stalled, killed after ${secs}s"; else why="exit $code after ${took}s"; fi
  echo "::warning title=Download retried::attempt $i/$tries $why: $*"
  [ "$i" -lt "$tries" ] && sleep $((${CI_FETCH_PAUSE:-5}*i))
done
echo "::error title=Download failed::$tries attempts, last $why: $*"
exit "$code"
