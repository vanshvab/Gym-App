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
   where it ends soonest. A shard is timed the way scripts/run-tests.js runs it
   (JOBS files at a time, then every @serial file alone):
       serial seconds  +  max(parallel seconds / JOBS, its longest parallel file)
   Summing raw seconds (until 15 Dec) treated a @serial file as if it shared the
   machine and a 9-minute file as if it could be split: the shards of one green
   run on main took 273 to 623 s. Durations come from scripts/ci-weights.json,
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

/* How many files ci.yml runs at once in a shard (JOBS=4 scripts/ci-run-shard.sh;
   test/ci-shard.test.js holds the two together). */
const JOBS=4;
/* The rule scripts/run-tests.js uses: "@serial: <why>" in a file's first 40 lines. */
function isSerial(root,file){
  try{return /^\s*@serial:/m.test(fs.readFileSync(path.join(root,file),'utf8').split('\n').slice(0,40).join('\n'))}
  catch(e){return false}
}
/* Expected seconds (ms) of a shard: its @serial files one after another, after
   the rest JOBS at a time — which take at least their longest file. */
function shardMs(s,jobs){return s.ser+Math.max(s.par/jobs,s.top)}

/* opt.jobs: files at once (default 1); opt.serial(file): runs alone. With the
   defaults a shard's time is the plain sum of its files. */
function plan(tests,total,weightOf,opt){
  if(!(total>=1))throw new Error('TOTAL must be 1 or more');
  const jobs=(opt&&opt.jobs)||1, serial=(opt&&opt.serial)||(()=>false);
  const shards=Array.from({length:total},()=>({ms:0,files:[],ser:0,par:0,top:0}));
  const order=tests.slice().sort((a,b)=>weightOf(b)-weightOf(a)||a.localeCompare(b));
  const add=(s,t)=>{const w=weightOf(t);return serial(t)?{ser:s.ser+w,par:s.par,top:s.top}:{ser:s.ser,par:s.par+w,top:Math.max(s.top,w)}};
  for(const t of order){
    let k=0,best=Infinity;
    for(let i=0;i<total;i++){const ms=shardMs(add(shards[i],t),jobs);if(ms<best){best=ms;k=i}}
    Object.assign(shards[k],add(shards[k],t));shards[k].files.push(t);shards[k].ms=best;
  }
  return shards.map(s=>({ms:s.ms,files:s.files.sort()}));
}

/* The plan ci.yml runs: JOBS at a time, @serial files alone. */
function ciPlan(root,tests,total,weightOf){return plan(tests,total,weightOf,{jobs:JOBS,serial:t=>isSerial(root,t)})}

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

module.exports={allTests,plan,ciPlan,shardMs,JOBS,isSerial,weigher,median,isBrowser,mergeWeights,readWeights};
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
  ciPlan(ROOT,tests,+a[1],w).forEach((s,i)=>console.log(`shard ${i+1}: ${s.files.length} files, ~${Math.round(s.ms/1000)} s`));
  return;
}
const idx=+a[0], total=+a[1];
if(!(idx>=1&&idx<=total)){console.error('usage: node scripts/ci-shard.js INDEX TOTAL (1 <= INDEX <= TOTAL)');process.exit(2)}
console.log(ciPlan(ROOT,tests,total,w)[idx-1].files.join('\n'));
