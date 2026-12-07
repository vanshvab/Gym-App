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
const {execFileSync}=require('child_process');
const git=(...a)=>execFileSync('git',a,{cwd:ROOT,encoding:'utf8'}).trim();

let deps={};try{deps=JSON.parse(fs.readFileSync(DEPS,'utf8'))}catch(e){}
if(require.main!==module){module.exports={affected,verdict};return}
const ALL=fs.readdirSync(path.join(ROOT,'test')).filter(f=>f.endsWith('.test.js')).map(f=>'test/'+f);
let files=process.argv.slice(2);
if(files[0]==='--changed'){
  const [,from,to,from2,to2]=files;
  const changed=changedFiles(from,to), mine=from2?changedFiles(from2,to2):null;
  files=ALL.filter(t=>affected(t,changed,deps)&&(!mine||affected(t,mine,deps)));
  console.log(`${changed.length} file(s) changed in ${git('rev-parse','--short',from)}..${git('rev-parse','--short',to)}`+
    (mine?`, ${mine.length} in ${git('rev-parse','--short',from2)}..${git('rev-parse','--short',to2)}`:'')+
    ` → re-running ${files.length} of ${ALL.length} test files`);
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
/* Could this change alter what this test sees? */
function affected(test,changed,deps){
  const d=deps[test];
  if(!d)return true;                                   // never traced: run it
  const set=new Set(d), dirs=d.filter(x=>x.endsWith('/'));
  return changed.some(c=>c===test||set.has(c)||dirs.some(dir=>c.startsWith(dir)&&!c.slice(dir.length).includes('/')));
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

let known={};try{known=JSON.parse(fs.readFileSync(CACHE,'utf8'))}catch(e){}
const queue=files.slice().sort((a,b)=>(known[b]||5000)-(known[a]||5000));

function verdict(out){
  const lines=out.split('\n').filter(l=>/^SKIP|passed, \d+ failed/.test(l));
  const last=lines[lines.length-1]||'';
  return{ok:/ 0 failed\s*$/.test(last)&&!/^SKIP/.test(last),line:last||'(no summary line)'};
}

const results=[];
function runOne(file){
  return new Promise(res=>{
    const t0=Date.now();
    const trace=path.join(os.tmpdir(),'oh-trace-'+process.pid+'-'+file.replace(/\W/g,'_'));
    try{fs.unlinkSync(trace)}catch(e){}
    const T=path.join(ROOT,'scripts','trace');
    const env=Object.assign({},process.env,{TRACE_OUT:trace,
      NODE_OPTIONS:((process.env.NODE_OPTIONS||'')+` --require ${T}/reads.cjs --import ${T}/esm.mjs`+(process.env.FAKE_SHIFT_DAYS?` --require ${T}/fake-day.cjs`:'')).trim()});
    const p=spawn(process.execPath,[file],{cwd:ROOT,env,stdio:['ignore','pipe','pipe']});
    let out='';
    p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>out+=d);
    const timer=setTimeout(()=>{out+='\n(timed out after '+TIMEOUT_MS/1000+' s)';p.kill('SIGKILL')},TIMEOUT_MS);
    p.on('close',code=>{
      clearTimeout(timer);
      const ms=Date.now()-t0, v=verdict(out);
      known[file]=ms;
      let read=[];try{read=fs.readFileSync(trace,'utf8').split('\n').filter(Boolean);fs.unlinkSync(trace)}catch(e){}
      deps[file]=[...new Set(read.concat(literalDeps(file),[file]))].sort();
      results.push({file,ms,ok:v.ok,line:v.line,out});
      res();
    });
  });
}
(async()=>{
  const t0=Date.now();
  await Promise.all(Array.from({length:Math.min(JOBS,queue.length)},async()=>{
    while(queue.length)await runOne(queue.shift());
  }));
  /* A weekday run records nothing: its timings and traces are of a pretend day. */
  if(!process.env.SKIP_DEPS_WRITE)try{fs.writeFileSync(CACHE,JSON.stringify(known));fs.writeFileSync(DEPS,JSON.stringify(deps))}catch(e){}
  results.sort((a,b)=>a.file.localeCompare(b.file));
  const bad=results.filter(r=>!r.ok);
  for(const r of bad){
    console.log('FAILED '+r.file+' | '+r.line);
    console.log(r.out.split('\n').filter(l=>/^FAIL|Error|ASSUMPTION|timed out/.test(l)).slice(0,8).map(l=>'    '+l).join('\n'));
  }
  console.log(`${results.length} test files, ${results.length-bad.length} passed, ${bad.length} failed — ${Math.round((Date.now()-t0)/1000)} s with ${JOBS} at a time`);
  process.exit(bad.length?1:0);
})();
