#!/usr/bin/env bash
# Publish what scripts/batch/run.js left (its state file): a branch
# batch/<job>-<mode>-<run_id> with the report, the proposals and the ledger,
# and a pull request WITHOUT auto-merge. Runs in a step that has no Anthropic
# key. If GITHUB_TOKEN may not open pull requests (the repository setting
# "Allow GitHub Actions to create and approve pull requests" is off), the
# branch is still pushed and the job summary carries the compare link.
#   scripts/batch/publish.sh <state.json>
set -uo pipefail
state=${1:?state file}
repo=${GITHUB_REPOSITORY:-vanshvab/gym-app}
summary=${GITHUB_STEP_SUMMARY:-/dev/stdout}
j() { node -e 'const s=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));const v=process.argv[2].split(".").reduce((o,k)=>o==null?o:o[k],s);console.log(v==null?"":Array.isArray(v)?v.join("\n"):v)' "$state" "$1"; }

if [ ! -s "$state" ]; then
  { echo "## Batch: no result"; echo; echo "The runner stopped before it wrote its state (see the step above). If a batch was created, its id is in the log and in the ledger on branch batch/ledger; dispatch again with that batch_id to resume it."; } >> "$summary"
  exit 1
fi
status=$(j status); job=$(j job); mode=$(j mode); run=$(j run_id)
case "$status" in
  refused)
    { echo "## Batch $job $mode: refused"; echo; echo "$(j why)"; echo; echo "Ivan's stop: \$90 for the whole programme."; } >> "$summary"; exit 1 ;;
  error)
    { echo "## Batch $job $mode: API error"; echo; echo "$(j why)"; b=$(j batch_id); [ -n "$b" ] && echo "Batch $b: dispatch again with batch_id=$b to resume it."; } >> "$summary"; exit 1 ;;
  timeout)
    b=$(j batch_id)
    { echo "## Batch $job $mode: still running"; echo; echo "Batch \`$b\` (stage $(j stage)) has not ended within this job's time. Nothing is lost and nothing is sent twice: run the workflow again with job=$job, mode=$mode and **batch_id=$b**. It is counted in the ledger at its ceiling until it ends."; } >> "$summary"
    exit 0 ;;
  done) ;;
  *) echo "## Batch: unknown state $status" >> "$summary"; exit 1 ;;
esac

branch="batch/$job-$mode-$run"
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git checkout -q -b "$branch"
mapfile -t files < <(j files)
git add -- "${files[@]}"
# proposals only: anything else staged is a bug, stop before it leaves
if git diff --cached --name-only | grep -v '^docs/batch/' | grep -q .; then
  echo "## Batch: refused to publish files outside docs/batch/" >> "$summary"; exit 1
fi
git commit -q -m "Batch $job $mode: proposals (run $run)" -m "$(j cost_line)" -m "Proposals only; nothing in the app changes. Ivan approves each one."
git push -q origin "$branch" || { echo "## Batch: push of $branch failed" >> "$summary"; exit 1; }

body=$(j body)
payload=$(node -e 'const fs=require("fs");console.log(JSON.stringify({title:process.argv[1],head:process.argv[2],base:"main",body:fs.readFileSync(process.argv[3],"utf8"),maintainer_can_modify:true}))' "$(j title)" "$branch" "$body")
if url=$(printf '%s' "$payload" | gh api "repos/$repo/pulls" --input - --jq .html_url 2>/tmp/pr-err); then
  { echo "## Batch $job $mode: proposals"; echo; echo "Pull request: $url (no auto-merge; Ivan decides)."; echo; echo "**Cost:** $(j cost_line)"; } >> "$summary"
else
  { echo "## Batch $job $mode: proposals (branch only)"; echo
    echo "GITHUB_TOKEN could not open the pull request ($(head -c 200 /tmp/pr-err | tr '\n' ' '))."
    echo "The branch is pushed. Open the PR here: https://github.com/$repo/compare/main...$branch?expand=1"
    echo; echo "**Cost:** $(j cost_line)"; } >> "$summary"
fi
[ "$(j over_cap)" = "true" ] && echo "**STOP: the programme total is over \$90.**" >> "$summary"
exit 0
