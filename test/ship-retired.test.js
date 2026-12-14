/* ship.sh and its merge queue are retired for main (14 Dec, Ivan's ruleset main-gate: main takes only pull requests
   whose required status `ci` is green; ship with scripts/ship-pr.sh). A holder kept running after that tested a batch
   that could never land (vm:29239, 'full suite on #89 #90', dead from 17:43 with the queue still naming it).

   With the repository's real scripts/ship.conf, ship.sh, ship-queue.js and ship-push.sh on a scratch repository:
     - ship.sh stops at once with the reason and the command to use, commits nothing and pushes nothing;
     - ship-queue.js submit stops the same way and takes no ticket;
     - `ship.sh status` still reads the queue's history.

     node test/ship-retired.test.js */
const fs=require('fs'),os=require('os'),path=require('path'),{execFileSync,spawnSync}=require('child_process');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ship-retired-'));
const ENV=Object.assign({},process.env,{GIT_AUTHOR_NAME:'t',GIT_AUTHOR_EMAIL:'t@t',GIT_COMMITTER_NAME:'t',GIT_COMMITTER_EMAIL:'t@t',
  GIT_TERMINAL_PROMPT:'0',GIT_CONFIG_COUNT:'1',GIT_CONFIG_KEY_0:'commit.gpgsign',GIT_CONFIG_VALUE_0:'false',
  SHIP_ROOT:'',SHIP_STARTED:'',CLAUDE_SESSION_URL:''});
const git=(cwd,...a)=>execFileSync('git',a,{cwd,encoding:'utf8',env:ENV}).trim();
const write=(d,f,s)=>{fs.mkdirSync(path.dirname(path.join(d,f)),{recursive:true});fs.writeFileSync(path.join(d,f),s)};

const conf=fs.readFileSync(path.join(ROOT,'scripts','ship.conf'),'utf8');
t('the repository\'s ship.conf marks ship.sh retired and names ship-pr.sh',()=>{
  ok(/^retired=.*scripts\/ship-pr\.sh/m.test(conf),'no retired= line naming scripts/ship-pr.sh');
});

const origin=path.join(dir,'origin.git');
execFileSync('git',['init','-q','--bare','-b','main',origin]);
const W=path.join(dir,'w');execFileSync('git',['init','-q','-b','main',W]);
for(const f of ['ship.sh','ship-queue.js','ship-push.sh','ship.conf'])write(W,'scripts/'+f,fs.readFileSync(path.join(ROOT,'scripts',f),'utf8'));
/* run-tests.js stand-in: if ship.sh ever got as far as testing, the log says so. */
const RUNS=path.join(dir,'runs.log');
write(W,'scripts/run-tests.js',`require('fs').appendFileSync(${JSON.stringify(RUNS)},'ran\\n');console.log('1 test files, 1 passed, 0 failed')`);
write(W,'public/sw.js','const CACHE="overhuman-v1";\n');
git(W,'add','-A');git(W,'commit','-q','-m','base');git(W,'remote','add','origin',origin);git(W,'push','-q','origin','main');
git(W,'branch','-q','--set-upstream-to','origin/main');
const before=git(W,'ls-remote',origin);
write(W,'note.txt','work\n');

const r=spawnSync('bash',['scripts/ship.sh','A note','note.txt'],{cwd:W,encoding:'utf8',env:ENV,timeout:60000});
t('ship.sh stops at once, saying why and what to use instead',()=>{
  is(r.status,1,'exit: '+r.stdout+r.stderr);
  ok(/STOP: ship\.sh is retired/.test(r.stdout)&&/ship-pr\.sh/.test(r.stdout),r.stdout);
});
t('it tested nothing, committed nothing and pushed nothing; the work is left as it was',()=>{
  ok(!fs.existsSync(RUNS),'the suite ran');
  is(git(W,'log','--format=%s'),'base','commits');
  is(git(W,'ls-remote',origin),before,'origin moved');
  is(fs.readFileSync(path.join(W,'note.txt'),'utf8'),'work\n');
});
const q=spawnSync(process.execPath,['scripts/ship-queue.js','submit'],{cwd:W,encoding:'utf8',env:ENV,timeout:60000});
t('ship-queue.js submit stops the same way and takes no ticket',()=>{
  is(q.status,1,'exit: '+q.stdout+q.stderr);ok(/STOP: the queue is retired/.test(q.stdout),q.stdout);
  is(git(W,'ls-remote',origin),before,'origin moved (a ticket was written)');
});
const s=spawnSync('bash',['scripts/ship.sh','status'],{cwd:W,encoding:'utf8',env:ENV,timeout:60000});
t('ship.sh status still answers',()=>{is(s.status,0,'exit: '+s.stdout+s.stderr)});

if(!fail)fs.rmSync(dir,{recursive:true,force:true});else console.log('kept: '+dir);
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
