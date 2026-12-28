#!/usr/bin/env bash
# Run one CI shard: the given test files through scripts/run-tests.js, as
# .github/workflows/ci.yml does on every shard.
#
#   scripts/ci-run-shard.sh test/a.test.js test/b.test.js …
#
# Green only when BOTH hold: run-tests.js itself exits 0, and its summary line
# says every file passed ("N test files, N passed, 0 failed"). The exit status
# is run-tests.js's own (PIPESTATUS), never tee's: on 14 Dec the shard step was
# `run-tests.js | tee log && exit 0` under GitHub's default `bash -e` (no
# pipefail), so a red test left the shard green (found by the Graphify review
# on PR #2). test/ci-run-shard.test.js and the workflow's selftest job hold it.
#
# Red stays red (rule D, Ivan / coordinator 12 Dec): no green-on-retry. A
# failing file only runs once more alone so the log carries its full output.
set -uo pipefail
cd "$(dirname "$0")/.."

[ "$#" -gt 0 ] || { echo "::error title=Empty shard::no test files given — refusing to call a shard with nothing in it green"; exit 1; }

# A fresh runner knows no durations, so run-tests.js would give every file the
# default 240 s limit: scrim-guard (≈8 min alone) was killed at 240 s under
# load and run again alone — 17 min for that shard (PR #2, 14 Dec). Seed the
# runner with the weights measured here: limits scale to 3× the known time and
# the longest files start first. KNOWN_TIMES ({"test/x.test.js": ms}) is what
# the run's plan knew of these files, main's last measured times included
# (scripts/ci-select.js, knownTimes), and goes over the committed weights: with
# those alone a11y-lint, weighed at 271 s and by then taking 470-750, was killed
# at 813 s and run again alone, past the job's 25 minutes (PR #701, 28 Dec).
durations=.git/test-durations.json
[ -f "$durations" ] || node -e 'const fs=require("fs");const read=f=>{try{return JSON.parse(f())||{}}catch(e){return{}}};
  fs.writeFileSync(process.argv[1],JSON.stringify(Object.assign(read(()=>fs.readFileSync("scripts/ci-weights.json","utf8")),read(()=>process.env.KNOWN_TIMES))))' "$durations" || true

log=$(mktemp)
node scripts/run-tests.js "$@" 2>&1 | tee "$log"
code=${PIPESTATUS[0]}

# This shard's own measured durations, one line in the job log, to refresh
# scripts/ci-weights.json (node scripts/ci-shard.js --weights <job logs>).
# Only the files run here: the seeded values of other shards' files stay out.
# The same goes into .git/test-durations-own.json: a full run on main hands it
# to the impact map with its traces, and the next pull requests are split
# across machines by it (scripts/ci-select.js) — no weights to refresh by hand.
node -e 'const fs=require("fs");let d={};try{d=JSON.parse(fs.readFileSync(process.argv[1],"utf8"))}catch(e){}
  const o={};for(const f of process.argv.slice(2))if(d[f]>0)o[f]=Math.round(d[f]);console.log("CI-DURATIONS "+JSON.stringify(o));
  try{fs.writeFileSync(".git/test-durations-own.json",JSON.stringify(o))}catch(e){}' "$durations" "$@" || true

summary=$(grep -E '^[0-9]+ test files, [0-9]+ passed, [0-9]+ failed' "$log" | tail -1)
files=$(sed -E 's/^([0-9]+) test files.*/\1/' <<<"$summary")
passed=$(sed -E 's/^[0-9]+ test files, ([0-9]+) passed.*/\1/' <<<"$summary")
failed=$(sed -E 's/^.* passed, ([0-9]+) failed.*/\1/' <<<"$summary")

if [ "$code" -eq 0 ] && [ -n "$summary" ] && [ "$failed" = 0 ] && [ "$passed" = "$files" ] && [ "$files" -eq "$#" ]; then
  exit 0
fi

echo "shard is RED: run-tests.js exit $code; summary: ${summary:-none}; files given: $#"
for f in $(sed -n 's/^FAILED \([^ ]*\) .*/\1/p' "$log"); do
  echo "::group::$f, run again alone for its full output"
  timeout 600 node "$f" || true
  echo "::endgroup::"
  echo "::error title=Test failed::$f"
done
exit 1
