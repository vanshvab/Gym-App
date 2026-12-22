#!/usr/bin/env node
/* Pre-flight: the fast tests that need no browser, run before a PR leaves.

     node scripts/preflight.js              in this checkout, as it is on disk
     node scripts/preflight.js --rev REV    in a throwaway worktree at REV (ship-pr.sh
                                            passes the merge of the work and the newest main)

   Why (Ivan, 21 Dec: «все постійно падає, і воно знову запускає ті перевірки
   довгі. Оптимізуй роботу»): most red PRs that day were static — a new domain/
   file missing from ARCHITECTURE.md (#286, #294, #299), a string key nobody
   reads (#304), science-sources and the Cyrillic baselines — each found by a
   20–40 minute CI run that a 20-second check here would have stopped.

   The list is scripts/preflight-tests.txt, read from the tree being checked.
   Every file listed runs; one that is missing, crashes, times out, says SKIP
   or ends without "N passed, 0 failed" is a failure (scripts/run-tests.js's
   own verdict) — nothing is skipped quietly, and there is no switch to skip it.
   On a failure it prints the failing lines and exits 1; ship-pr.sh then pushes
   nothing. */
const {spawn,execFileSync}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const {verdict,failReport}=require('./run-tests.js');
const LIST='scripts/preflight-tests.txt';
const PER_TEST_MS=+(process.env.PREFLIGHT_TIMEOUT_MS||60000);
const JOBS=Math.max(2,os.cpus().length);

function listOf(root){
  const f=path.join(root,LIST);
  if(!fs.existsSync(f))return null;
  return fs.readFileSync(f,'utf8').split('\n').map(l=>l.replace(/#.*/,'').trim()).filter(Boolean);
}

function runOne(root,file){
  return new Promise(res=>{
    const t0=Date.now();
    if(!fs.existsSync(path.join(root,file)))return res({file,ok:false,line:'(listed in '+LIST+' but not in the tree)',out:'',ms:0});
    const p=spawn(process.execPath,[file],{cwd:root,env:Object.assign({},process.env,{FORCE_COLOR:'0'})});
    let out='',killed=false;
    const timer=setTimeout(()=>{killed=true;p.kill('SIGKILL')},PER_TEST_MS);
    p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>out+=d);
    p.on('close',code=>{
      clearTimeout(timer);
      const v=verdict(out);
      const ok=!killed&&code===0&&v.ok;
      res({file,ok,out,ms:Date.now()-t0,line:killed?'(timed out after '+PER_TEST_MS/1000+' s)':code!==0&&v.ok?'(exit '+code+') '+v.line:v.line});
    });
  });
}

async function run(root){
  const files=listOf(root);
  if(!files){console.log('pre-flight: FAILED — '+LIST+' is missing in the tree being checked');return 1}
  if(!files.length){console.log('pre-flight: FAILED — '+LIST+' lists no test');return 1}
  const t0=Date.now(),queue=files.slice(),done=[];
  await Promise.all(Array.from({length:Math.min(JOBS,files.length)},async()=>{
    while(queue.length)done.push(await runOne(root,queue.shift()));
  }));
  const bad=done.filter(r=>!r.ok);
  for(const r of bad)console.log(failReport(r,false));
  const secs=((Date.now()-t0)/1000).toFixed(1);
  console.log(`pre-flight: ${files.length} test files, ${files.length-bad.length} passed, ${bad.length} failed (${secs} s)`);
  if(process.env.PREFLIGHT_TIMES)done.sort((a,b)=>b.ms-a.ms).forEach(r=>console.log('  '+String(r.ms).padStart(6)+' ms  '+r.file));
  return bad.length?1:0;
}

async function main(){
  const a=process.argv.slice(2);
  const here=path.join(__dirname,'..');
  if(a[0]!=='--rev')return run(here);
  const rev=a[1]; if(!rev){console.log('pre-flight: --rev needs a commit');return 1}
  const git=(...x)=>execFileSync('git',x,{cwd:here,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  const sha=git('rev-parse','--verify',rev+'^{commit}');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'preflight-'));
  try{
    git('worktree','add','-q','--detach',dir,sha);
    return await run(dir);
  }finally{
    try{git('worktree','remove','--force',dir)}catch(e){fs.rmSync(dir,{recursive:true,force:true});try{git('worktree','prune')}catch(e2){}}
  }
}
main().then(c=>process.exit(c),e=>{console.log('pre-flight: FAILED — '+(e&&e.message||e));process.exit(1)});
