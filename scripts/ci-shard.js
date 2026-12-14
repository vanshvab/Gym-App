#!/usr/bin/env node
/* Split the whole test suite into N shards of about equal running time, for
   .github/workflows/ci.yml (the GitHub gate). Every test/*.test.js lands in
   exactly one shard, so the shards together are the same suite ship.sh runs.

     node scripts/ci-shard.js INDEX TOTAL       test files of shard INDEX (1-based), one per line
     … INDEX TOTAL --from FILE                  the same over the tests listed in FILE (a PR's selection)
     node scripts/ci-shard.js --plan TOTAL      every shard with its files and expected seconds
     node scripts/ci-shard.js --weights FILE …  merge measured durations into scripts/ci-weights.json. A FILE
                                                is run-tests.js's .git/test-durations.json, or a CI job's log:
                                                each shard prints its own as one "CI-DURATIONS {…}" line
                                                (sessions can read job logs; artifacts they cannot download).
                                                Logs: gh api repos/vanshvab/gym-app/actions/jobs/<id>/logs

   Balance: longest-processing-time first — the longest test goes to the shard
   with the least work so far. Durations come from scripts/ci-weights.json,
   measured on GitHub's runners. A test that file does not know yet (new since
   the last refresh) counts as the median browser test when it drives a
   browser, else as the median of the rest: guessing low would pile new browser
   tests onto one shard. The split is a pure function of the file list and the
   weights, so every shard of one run computes the same plan. */
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..');
const WEIGHTS=path.join(ROOT,'scripts','ci-weights.json');

function allTests(root){
  return fs.readdirSync(path.join(root,'test')).filter(f=>f.endsWith('.test.js')).sort().map(f=>'test/'+f);
}
function isBrowser(root,file){
  try{return /require\(['"](playwright|\.\/probe(\.js)?|\.\/sweep(\.js)?)['"]\)/.test(fs.readFileSync(path.join(root,file),'utf8'))}
  catch(e){return false}
}
function median(xs){if(!xs.length)return 0;const s=xs.slice().sort((a,b)=>a-b);return s[Math.floor(s.length/2)]}

/* weightOf(file) in ms: measured, else the median of its kind. */
function weigher(root,known,tests){
  const br=[],plain=[];
  for(const t of tests)if(known[t]>0)(isBrowser(root,t)?br:plain).push(known[t]);
  const mb=median(br)||60000, mp=median(plain)||3000;
  return t=>known[t]>0?known[t]:(isBrowser(root,t)?mb:mp);
}

function plan(tests,total,weightOf){
  if(!(total>=1))throw new Error('TOTAL must be 1 or more');
  const shards=Array.from({length:total},()=>({ms:0,files:[]}));
  const order=tests.slice().sort((a,b)=>weightOf(b)-weightOf(a)||a.localeCompare(b));
  for(const t of order){
    let k=0;for(let i=1;i<total;i++)if(shards[i].ms<shards[k].ms)k=i;
    shards[k].files.push(t);shards[k].ms+=weightOf(t);
  }
  shards.forEach(s=>s.files.sort());
  return shards;
}

function readWeights(){try{return JSON.parse(fs.readFileSync(WEIGHTS,'utf8'))}catch(e){return {}}}

/* The weights after reading some logs: what was known stays (one shard's log
   must not wipe the other shards' tests), every CI-DURATIONS line of every
   log counts (a file may hold several jobs' logs), the newest reading of a
   test wins, and tests that no longer exist drop out. A text with no
   CI-DURATIONS line is taken as run-tests.js's own JSON. */
function mergeWeights(known,tests,texts){
  const out={};
  for(const k in known)if(tests.has(k)&&known[k]>0)out[k]=known[k];
  for(const txt of texts){
    const lines=[...txt.matchAll(/CI-DURATIONS (\{.*\})\s*$/gm)].map(m=>m[1]);
    for(const raw of lines.length?lines:[txt]){
      const d=JSON.parse(raw);
      for(const k in d)if(tests.has(k)&&d[k]>0)out[k]=Math.round(d[k]);
    }
  }
  const sorted={};Object.keys(out).sort().forEach(k=>sorted[k]=out[k]);
  return sorted;
}

module.exports={allTests,plan,weigher,median,isBrowser,mergeWeights};
if(require.main!==module)return;

const a=process.argv.slice(2);
if(a[0]==='--weights'){
  const out=mergeWeights(readWeights(),new Set(allTests(ROOT)),a.slice(1).map(f=>fs.readFileSync(f,'utf8')));
  fs.writeFileSync(WEIGHTS,JSON.stringify(out,null,0).replace(/,"/g,',\n"')+'\n');
  console.log(`scripts/ci-weights.json: ${Object.keys(out).length} of ${allTests(ROOT).length} tests measured`);
  return;
}
/* --from FILE: split only these tests (one per line; the PR's selection, scripts/ci-select.js). */
const fi=a.indexOf('--from'), from=fi<0?null:fs.readFileSync(a[fi+1],'utf8').split('\n').map(s=>s.trim()).filter(Boolean);
if(fi>=0)a.splice(fi,2);
const tests=from?from.slice().sort():allTests(ROOT), w=weigher(ROOT,readWeights(),allTests(ROOT));
if(a[0]==='--plan'){
  plan(tests,+a[1],w).forEach((s,i)=>console.log(`shard ${i+1}: ${s.files.length} files, ~${Math.round(s.ms/1000)} s`));
  return;
}
const idx=+a[0], total=+a[1];
if(!(idx>=1&&idx<=total)){console.error('usage: node scripts/ci-shard.js INDEX TOTAL (1 <= INDEX <= TOTAL)');process.exit(2)}
console.log(plan(tests,total,w)[idx-1].files.join('\n'));
