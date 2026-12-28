#!/usr/bin/env node
/* Run test files in parallel and say plainly which ones did not pass.

     node scripts/run-tests.js                 every test/*.test.js
     node scripts/run-tests.js a.test.js ...   just these
     JOBS=3 node scripts/run-tests.js          how many at once (default: CPUs + 1)
     node scripts/run-tests.js --changed A B   only the tests whose inputs differ between commits A and B
     LIST=1 node scripts/run-tests.js --changed …   print the chosen tests, run nothing
     node scripts/run-tests.js --changed A B C D
                                               only the tests whose inputs changed in BOTH A..B and C..D.
                                               ship.sh passes (what arrived on main) and (this commit): a test
                                               untouched by what arrived gives the result this checkout already
                                               saw; one untouched by this commit gives the result main already
                                               passed with. Only a test that reads both changes is new ground.
     node scripts/run-tests.js --weekdays      every test twice more, with "today" moved to the coming
                                               Monday and the coming Sunday (same time of day): a test
                                               that only passes on some days of the week fails here

   Which tests a change can affect is not guessed from file names. Every run
   traces each test (scripts/trace/): every file of the repo it read, streamed,
   checked for, listed or imported — the browser tests included, since their
   pages are served from disk by the test itself. A test is re-run when a file
   it touched changed, a directory it listed gained or lost a file, the test
   itself changed, or nothing is known about it yet. Names of repo files that
   appear literally in a test's source are added too (a fixture handed to
   ffmpeg is read outside Node).

   For an app script a browser test only had served, the file is too coarse:
   every such test loads every script. There the trace keeps which functions
   ran (scripts/trace/coverage.cjs), and a change counts only when it touched
   one of them or code that runs at load (scripts/test-impact.js) — so a
   catch-up after a rebase re-runs the tests that ran code of BOTH sides, not
   every test that loads the app.

   Timeouts: a test gets 240 s or three times its last duration, whichever is
   longer, more when the machine is busier than its cores (load average). A
   test that timed out is run once more alone at the end: a timeout from the
   load of three browsers at once is not a failing test, and a real hang times
   out again. Only a run that passed in time is remembered as a test's
   duration: remembering the time of a kill would let a hang triple its own
   limit on every run.

   A test passes only when its last summary line says "N passed, 0 failed".
   No summary (a crash, a missing browser, a timeout) and "SKIP" are failures:
   a test that did not run is not a test that passed.

   The longest tests start first, so the run ends when the longest one does
   instead of when the unlucky last one starts. Durations are remembered in
   .git/ (per checkout, never committed — a committed file would be one more
   thing every push conflicts on). */
const {spawn}=require('child_process'),fs=require('fs'),path=require('path'),os=require('os');
const ROOT=path.join(__dirname,'..');
const TIMEOUT_MS=+(process.env.TEST_TIMEOUT_MS||240000);
const JOBS=Math.max(1,+(process.env.JOBS||os.cpus().length+1));
const CACHE=path.join(ROOT,'.git','test-durations.json');
const DEPS=path.join(ROOT,'.git','test-deps.json');
const FNS=path.join(ROOT,'.git','test-fns.json');
const impact=require('./test-impact.js');
const {execFileSync}=require('child_process');
const gitRaw=(...a)=>execFileSync('git',a,{cwd:ROOT,encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:1e8});
const git=(...a)=>gitRaw(...a).trim();   // file contents go through gitRaw: a trim would move their line numbers

let deps={};try{deps=JSON.parse(fs.readFileSync(DEPS,'utf8'))}catch(e){}
let fns={};try{fns=JSON.parse(fs.readFileSync(FNS,'utf8'))}catch(e){}
let known={};try{known=JSON.parse(fs.readFileSync(CACHE,'utf8'))}catch(e){}
const affected=(t,changed,d)=>impact.affected(t,changed,d,fns[t]);
/* What a failed file prints: its own output, the last FAIL_TAIL lines of it
   whole. A filter on "FAIL|Error" kept "page.tap: Timeout 30000ms exceeded"
   and dropped Playwright's call log under it, the lines that name the element
   it waited for (PR #71, shard 5/6), so no red run said why. Indented, so no
   line of a test's output can pass for this runner's own FAILED or summary
   line (scripts/ci-run-shard.sh reads both). On GitHub it is a fold under the
   FAILED line. */
const FAIL_TAIL=200;
function failReport(r,gh){
  const all=String(r.out||'').replace(/\s+$/,'').split('\n');
  const tail=all.slice(-FAIL_TAIL), cut=all.length-tail.length;
  const body=(cut>0?['('+cut+' earlier lines not shown)']:[]).concat(tail).map(l=>'    '+l);
  const head='FAILED '+r.file+' | '+r.line;
  return(gh?[head,'::group::output of '+r.file,...body,'::endgroup::']:[head,...body]).join('\n');
}
if(require.main!==module){module.exports={affected,verdict,parseTrace,keepTrace,keepTime,timeoutFor,failReport,FAIL_TAIL};return}
const ALL=fs.readdirSync(path.join(ROOT,'test')).filter(f=>f.endsWith('.test.js')).map(f=>'test/'+f);
let files=process.argv.slice(2);
if(files[0]==='--changed'){
  const [,from,to,from2,to2]=files;
  let changed=changedFiles(from,to), mine=from2?changedFiles(from2,to2):null;
  const n1=changed.length, n2=mine?mine.length:0;
  /* Function by function (scripts/test-impact.js); WHOLE_FILES=1 for the old way. */
  let how='whole files';
  if(mine&&!process.env.WHOLE_FILES){
    const ua=impact.unitsOfChange(gitRaw,from,to,changed);
    const ub=impact.bridge(gitRaw,from,to,changed,impact.unitsOfChange(gitRaw,from2,to2,mine));
    changed=ua;mine=ub;how='by function';
  }
  files=ALL.filter(t=>affected(t,changed,deps)&&(!mine||affected(t,mine,deps)));
  console.log(`${n1} file(s) changed in ${git('rev-parse','--short',from)}..${git('rev-parse','--short',to)}`+
    (mine?`, ${n2} in ${git('rev-parse','--short',from2)}..${git('rev-parse','--short',to2)}`:'')+
    ` → re-running ${files.length} of ${ALL.length} test files (${how})`);
  if(process.env.LIST){files.forEach(f=>console.log('  '+f));process.exit(0)}
  if(!files.length){console.log('0 test files, 0 passed, 0 failed — nothing they read changed');process.exit(0)}
}else if(files[0]==='--weekdays'){
  /* Each day is its own full run, so one day's failures are reported as that day's. */
  const now=new Date(), dow=now.getDay();
  const days=[['Monday',(8-dow)%7||7],['Sunday',(7-dow)%7||7]];
  let bad=0;
  for(const [name,shift] of days){
    console.log('--- as if today were '+name+' ('+new Date(Date.now()+shift*864e5).toDateString()+')');
    const r=require('child_process').spawnSync(process.execPath,[__filename],{cwd:ROOT,stdio:'inherit',
      env:Object.assign({},process.env,{FAKE_SHIFT_DAYS:String(shift),SKIP_DEPS_WRITE:'1'})});
    if(r.status!==0)bad++;
  }
  process.exit(bad?1:0);
}else if(!files.length)files=ALL;
files=files.map(f=>path.relative(ROOT,path.resolve(ROOT,f))).sort();

/* Files that differ between two commits. A cache-version bump alone does not
   count as a change to sw.js: every push makes one, and every browser test
   reads sw.js, so it would re-run them all for a number. */
function changedFiles(a,b){
  return git('diff','--name-only',a,b).split('\n').filter(Boolean).filter(f=>{
    if(f!=='public/sw.js')return true;
    const d=git('diff','-U0',a,b,'--','public/sw.js').split('\n').filter(l=>/^[-+](?![-+])/.test(l));
    return d.some(l=>!/overhuman-v\d+/.test(l));
  });
}
/* Repo files named literally in a test's source (read outside Node, e.g. by ffmpeg). */
let TRACKED=null;
function literalDeps(test){
  if(!TRACKED)TRACKED=git('ls-files').split('\n');
  const src=fs.readFileSync(path.join(ROOT,test),'utf8'), out=[];
  for(const m of src.matchAll(/['"`]([\w@./-]+\.[a-z0-9]{1,6})['"`]/gi)){
    const name=m[1].replace(/^\.?\/?/,'');
    TRACKED.forEach(f=>{if(f===name||f.endsWith('/'+name))out.push(f)});
  }
  return out;
}

/* A test that measures time or frames (a performance budget, an animation
   frame by frame) says in its first lines  @serial: <why>  and runs after
   the parallel ones, alone: measured next to two other browsers it measures
   the load, not the app (12 Dec: tr-engine's 400 ms budget and
   logger-keyboard's glide check went red in batches and green alone). */
function isSerial(file){
  try{return /^\s*@serial:/m.test(fs.readFileSync(path.join(ROOT,file),'utf8').split('\n').slice(0,40).join('\n'))}catch(e){return false}
}
const serial=files.filter(isSerial);
const queue=files.filter(f=>!serial.includes(f)).sort((a,b)=>(known[b]||5000)-(known[a]||5000));

function verdict(out){
  const lines=out.split('\n').filter(l=>/^SKIP|passed, \d+ failed/.test(l));
  const last=lines[lines.length-1]||'';
  return{ok:/ 0 failed\s*$/.test(last)&&!/^SKIP/.test(last),line:last||'(no summary line)'};
}

/* What one test's trace says: every repo file it depends on, and — when every
   page it opened was collected — the functions that ran in the scripts it only
   served. A served file the test also read itself counts whole. */
/* A trace is kept only of a test that passed. One that failed stopped
   somewhere short of its end: what it read and ran is not what the test reads
   and runs, and a map drawn from it would leave the test out of changes it
   does see. With no trace it is picked for every change (scripts/
   test-impact.js), which is right for a test that is red. */
function keepTrace(deps,fns,file,ok,tr,literal){
  if(ok){deps[file]=[...new Set(tr.files.concat(literal||[],[file]))].sort();fns[file]=tr.fns}
  else{delete deps[file];delete fns[file]}
}
function parseTrace(lines){
  const files=new Set(), served=new Set(), read=new Set(), fn={};let open=0,done=0;
  for(const l of lines){
    const p=l.split('\t');
    if(p[0]==='cov'){if(p[1]==='open')open++;else if(p[1]==='done')done++;continue}
    if(p[0]==='fn'&&p.length===3){(fn[p[1]]=fn[p[1]]||[]).push(p[2]);continue}
    if(p[0]==='served'&&p.length===2){files.add(p[1]);served.add(p[1]);continue}
    files.add(l);read.add(l);
  }
  const only=[...served].filter(f=>!read.has(f)).sort();
  for(const k in fn)fn[k].sort();
  return{files:[...files],fns:open>0&&open===done?{complete:true,served:only,fn}:{complete:false,served:[],fn:{}}};
}
/* A duration is how long the test takes to pass. One that failed stopped short,
   and one that was killed measured its limit, not itself. */
function keepTime(known,file,ok,timedOut,ms){if(ok&&!timedOut)known[file]=ms}
/* 240 s, or three times the last duration if longer; stretched by how much
   busier the machine is than its cores. */
function timeoutFor(file,load,cpus){
  load=load==null?os.loadavg()[0]:load;cpus=cpus||os.cpus().length;
  const base=Math.max(TIMEOUT_MS,3*(known[file]||0));
  return Math.round(base*Math.min(3,Math.max(1,load/cpus)));
}

const results=[];
function runOne(file){
  return new Promise(res=>{
    const t0=Date.now();
    const trace=path.join(os.tmpdir(),'oh-trace-'+process.pid+'-'+file.replace(/\W/g,'_'));
    try{fs.unlinkSync(trace)}catch(e){}
    const T=path.join(ROOT,'scripts','trace');
    const env=Object.assign({},process.env,{TRACE_OUT:trace,
      NODE_OPTIONS:((process.env.NODE_OPTIONS||'')+` --require ${T}/reads.cjs --require ${T}/coverage.cjs --import ${T}/esm.mjs`+(process.env.FAKE_SHIFT_DAYS?` --require ${T}/fake-day.cjs`:'')).trim()});
    const p=spawn(process.execPath,[file],{cwd:ROOT,env,stdio:['ignore','pipe','pipe']});
    let out='';
    p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>out+=d);
    const limit=timeoutFor(file);
    const timer=setTimeout(()=>{out+='\n(timed out after '+Math.round(limit/1000)+' s)';p.kill('SIGKILL')},limit);
    p.on('close',code=>{
      clearTimeout(timer);
      const ms=Date.now()-t0, v=verdict(out);
      const timedOut=/\(timed out after/.test(out);
      keepTime(known,file,v.ok,timedOut,ms);
      let read=[];try{read=fs.readFileSync(trace,'utf8').split('\n').filter(Boolean);fs.unlinkSync(trace)}catch(e){}
      const tr=parseTrace(read);
      keepTrace(deps,fns,file,v.ok,tr,literalDeps(file));
      results.push({file,ms,ok:v.ok,line:v.line,out,timedOut});
      res();
    });
  });
}
(async()=>{
  const t0=Date.now();
  await Promise.all(Array.from({length:Math.min(JOBS,queue.length)},async()=>{
    while(queue.length)await runOne(queue.shift());
  }));
  for(const f of serial){console.log('alone (@serial): '+f);await runOne(f)}
  /* A timeout with three at a time is run once more, alone. */
  const slow=results.filter(r=>!r.ok&&r.timedOut);
  for(const r of slow){
    results.splice(results.indexOf(r),1);
    console.log('re-running alone after a timeout: '+r.file);
    await runOne(r.file);
  }
  /* A weekday run records nothing: its timings and traces are of a pretend day. */
  if(!process.env.SKIP_DEPS_WRITE)try{fs.writeFileSync(CACHE,JSON.stringify(known));fs.writeFileSync(DEPS,JSON.stringify(deps));fs.writeFileSync(FNS,JSON.stringify(fns))}catch(e){}
  results.sort((a,b)=>a.file.localeCompare(b.file));
  const bad=results.filter(r=>!r.ok);
  /* For the merge queue (scripts/ship-queue.js): which files failed, and how. */
  if(process.env.FAILED_OUT)try{fs.writeFileSync(process.env.FAILED_OUT,JSON.stringify(bad.map(r=>({file:r.file,line:r.line,out:r.out.split('\n').slice(-40).join('\n')}))))}catch(e){}
  for(const r of bad)console.log(failReport(r,!!process.env.GITHUB_ACTIONS));
  console.log(`${results.length} test files, ${results.length-bad.length} passed, ${bad.length} failed — ${Math.round((Date.now()-t0)/1000)} s with ${JOBS} at a time`);
  process.exit(bad.length?1:0);
})();
