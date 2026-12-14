/* ship.sh goes onto the newest main right before the commit takes its ticket (Ivan, 14 Dec: fewer conflicts).

   What went wrong: the full suite takes half an hour, and the commit took its ticket based on the main it was
   tested on. Meanwhile other sessions changed the same lines, the queue's holder found the ticket "does not
   apply" and dropped it — its author learnt it an hour later. Now, with the real ship.sh, ship-queue.js,
   ship-push.sh and merge-lists.js on a scratch repository (a stand-in for run-tests.js with the same
   arguments and exit codes, which moves main while the "full suite" runs):
     - main moved during the tests: ship.sh rebases onto it, re-runs only what both sides touched
       (run-tests --changed), and the ticket is based on the newest main; it lands;
     - main moved and changes the same lines: ship.sh stops with the file named, nothing is queued, the
       commit is unchanged and no rebase is left half done;
     - ship-queue.js submit refuses a commit whose main moved on more than SHIP_MAX_BASE_AGE ago, and takes
       one whose main moved on minutes ago.

     node test/ship-catchup.test.js */
const fs=require('fs'),os=require('os'),path=require('path'),{execFileSync,spawnSync}=require('child_process');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ship-catchup-'));
const ENV=Object.assign({},process.env,{GIT_AUTHOR_NAME:'t',GIT_AUTHOR_EMAIL:'t@t',GIT_COMMITTER_NAME:'t',GIT_COMMITTER_EMAIL:'t@t',
  GIT_TERMINAL_PROMPT:'0',GIT_CONFIG_COUNT:'2',GIT_CONFIG_KEY_0:'commit.gpgsign',GIT_CONFIG_VALUE_0:'false',GIT_CONFIG_KEY_1:'push.negotiate',GIT_CONFIG_VALUE_1:'false',
  SHIP_QUEUE_POLL:'1',SHIP_QUEUE_BEAT:'2',SHIP_QUEUE_STALE:'60',CLAUDE_SESSION_URL:'',SHIP_ROOT:''});
const git=(cwd,...a)=>execFileSync('git',a,{cwd,encoding:'utf8',env:ENV}).trim();
const write=(d,f,s)=>{fs.mkdirSync(path.dirname(path.join(d,f)),{recursive:true});fs.writeFileSync(path.join(d,f),s)};

const origin=path.join(dir,'origin.git');
execFileSync('git',['init','-q','--bare','-b','main',origin]);
const seed=path.join(dir,'seed');execFileSync('git',['init','-q','-b','main',seed]);
for(const f of ['ship.sh','ship-queue.js','ship-push.sh','merge-lists.js'])write(seed,'scripts/'+f,fs.readFileSync(path.join(ROOT,'scripts',f),'utf8'));
write(seed,'scripts/ship.conf','queue_branch=ship-queue\n');
/* run-tests.js stand-in: same arguments and exit codes. Every call is logged; the first full run (no
   arguments) in a clone pushes MOVE (a file in another clone) to main, as another session would. */
write(seed,'scripts/run-tests.js',`const fs=require('fs'),{execFileSync}=require('child_process');
const a=process.argv.slice(2);fs.appendFileSync(process.env.RUNS_LOG,(a.length?a.join(' '):'full')+'\\n');
if(!a.length&&process.env.MOVE&&!fs.existsSync(process.env.MOVE+'.done')){fs.writeFileSync(process.env.MOVE+'.done','');
  execFileSync('bash',['-c',fs.readFileSync(process.env.MOVE,'utf8')],{stdio:'inherit'})}
const bad=[];if(fs.existsSync('lib.js')&&!/=>a\\+b/.test(fs.readFileSync('lib.js','utf8')))bad.push({file:'test/add.test.js',line:'add broken',out:''});
if(process.env.FAILED_OUT)fs.writeFileSync(process.env.FAILED_OUT,JSON.stringify(bad));
console.log('1 test files, '+(1-bad.length)+' passed, '+bad.length+' failed');process.exit(bad.length?1:0);`);
write(seed,'lib.js','exports.add=(a,b)=>a+b;\n');
write(seed,'shared.txt','line one\nline two\n');
write(seed,'public/sw.js','const CACHE="overhuman-v1";\n');
git(seed,'add','-A');git(seed,'commit','-q','-m','base');git(seed,'push','-q',origin,'main');
const clone=name=>{const d=path.join(dir,name);execFileSync('git',['clone','-q','-b','main',origin,d],{env:ENV,stdio:'ignore'});return d};
/* A script that another session runs: commit a change in its own clone and push it to main. */
const mover=(name,file,content)=>{const d=clone(name),f=path.join(dir,name+'.sh');
  fs.writeFileSync(f,`cd ${JSON.stringify(d)} && printf %s ${JSON.stringify(content)} > ${file} && git add -A && git commit -q -m "${name}: ${file}" && git push -q origin main`);return f};
const ship=(d,msg,move,log,...paths)=>spawnSync('bash',['scripts/ship.sh',msg,...paths],{cwd:d,encoding:'utf8',timeout:120000,
  env:Object.assign({},ENV,{MOVE:move||'',RUNS_LOG:log})});

/* 1. main moves during the tests, in another file: rebased, only the shared tests again, lands on the newest main */
{
  const A=clone('a'),LOG=path.join(dir,'a.log');
  write(A,'note-a.txt','from A\n');
  const r=ship(A,'A: a note',mover('m1','other.txt','from another session\n'),LOG,'note-a.txt');
  const w=clone('check1'), runs=fs.readFileSync(LOG,'utf8').trim().split('\n');
  t('main moved while the tests ran: ship.sh rebases onto it before the ticket and it lands',()=>{
    is(r.status,0,'exit: '+r.stdout.slice(-600)+r.stderr.slice(-400));
    ok(/main moved while this was tested \(1 commit/.test(r.stdout),'no word of the catch-up: '+r.stdout.slice(-400));
    is(git(w,'log','--format=%s','-3').split('\n'),['A: a note','m1: other.txt','base']);
  });
  t('after the rebase only what both sides touched runs again; the full suite runs next on the batch, by the queue',()=>{
    is(runs.length,3,'runs: '+runs.join(' / '));
    is(runs[0],'full');ok(/^--changed [0-9a-f]{40} origin\/main origin\/main HEAD$/.test(runs[1]),'second run: '+runs[1]);
    is(runs[2],'full','the queue\'s run on the batch');
  });
}
/* 2. main moves and changes the same lines: stop here, nothing queued, commit untouched, no rebase left */
{
  const B=clone('b'),LOG=path.join(dir,'b.log');
  write(B,'shared.txt','line one\nline two, by B\n');git(B,'add','-A');git(B,'commit','-q','-m','B: shared');
  const head=git(B,'rev-parse','HEAD');
  const r=ship(B,'B: shared',mover('m2','shared.txt','line one\nline two, by another session\n'),LOG);
  let q={tickets:[],results:{}};
  try{git(B,'fetch','-q',origin,'+refs/heads/ship-queue:refs/q');q=JSON.parse(git(B,'show','refs/q:queue.json'))}catch(e){}
  t('main changed the same lines: ship.sh stops, names the file, queues nothing and leaves the commit as it was',()=>{
    is(r.status,1,'exit');
    ok(/STOP: main moved and changes the same lines as this commit in: shared\.txt/.test(r.stdout),'message: '+r.stdout.slice(-500));
    ok(!Object.values(q.results).some(x=>x.subject==='B: shared')&&!q.tickets.some(x=>x.subject==='B: shared'),'it was queued');
    is(git(B,'rev-parse','HEAD'),head,'the commit changed');
    ok(!fs.existsSync(path.join(B,'.git','rebase-merge'))&&!fs.existsSync(path.join(B,'.git','rebase-apply')),'a rebase was left half done');
  });
}
/* 3. ship-queue.js submit on its own: a base whose main moved on long ago is refused, a recent one is taken */
{
  const C=clone('c');
  write(C,'note-c.txt','c\n');git(C,'add','-A');git(C,'commit','-q','-m','C: a note');
  const old=clone('old');write(old,'old.txt','x\n');git(old,'add','-A');
  execFileSync('git',['commit','-q','-m','old: main moved 40 min ago'],{cwd:old,env:Object.assign({},ENV,{GIT_COMMITTER_DATE:new Date(Date.now()-40*60000).toISOString()})});
  git(old,'push','-q',origin,'main');
  const r=spawnSync(process.execPath,['scripts/ship-queue.js','submit'],{cwd:C,encoding:'utf8',env:ENV,timeout:60000});
  t('a commit whose main moved on 40 minutes ago is refused, with what to do',()=>{
    is(r.status,1,'exit: '+r.stdout+r.stderr);
    ok(/moved on 40 min ago/.test(r.stderr)&&/Run scripts\/ship\.sh again/.test(r.stderr),'message: '+r.stderr);
  });
  git(C,'pull','-q','--rebase','origin','main');
  const fresh=clone('fresh');write(fresh,'fresh.txt','y\n');git(fresh,'add','-A');
  execFileSync('git',['commit','-q','-m','fresh: main moved 5 min ago'],{cwd:fresh,env:Object.assign({},ENV,{GIT_COMMITTER_DATE:new Date(Date.now()-5*60000).toISOString()})});
  git(fresh,'push','-q',origin,'main');
  const r2=spawnSync(process.execPath,['scripts/ship-queue.js','submit'],{cwd:C,encoding:'utf8',env:Object.assign({},ENV,{RUNS_LOG:path.join(dir,'c.log')}),timeout:60000});
  t('one whose main moved on 5 minutes ago is taken and lands',()=>{
    is(r2.status,0,'exit: '+r2.stdout.slice(-500)+r2.stderr.slice(-300));
    ok(/is in main/.test(r2.stdout),'did not land: '+r2.stdout.slice(-300));
  });
}
if(!fail)fs.rmSync(dir,{recursive:true,force:true});else console.log('kept: '+dir);
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
