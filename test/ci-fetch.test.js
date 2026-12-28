/* scripts/ci-fetch.sh and the install steps of .github/workflows/ci.yml.

   What the person saw (14 Dec, run 49354503130, PR #25 — docs only): test
   shard 4/6 sat in "Install Playwright" until the 25-minute job limit
   cancelled it, twice, while the other five shards were green in 6-11 min.
   The log shows the browsers downloaded in seconds, then nothing for 25 min:
   the apt work after them (`playwright install-deps`, `apt-get install
   ffmpeg`, output sent to /dev/null) had no deadline. Across that day's runs
   the step took 55 s at the median and 7-25 min on 15 shards.

   Here the real script runs real commands: one that stalls is killed at its
   deadline and tried again; one that fails once then works is green; one that
   always fails keeps its own exit status. And the workflow: every download in
   the test job goes through ci-fetch.sh, the install steps have a deadline,
   nothing installed is retried, and no test is.

     node test/ci-fetch.test.js */
const {spawnSync}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const SCRIPT=path.join(ROOT,'scripts','ci-fetch.sh');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ci-fetch-'));
function run(args){
  const t0=Date.now();
  const r=spawnSync('bash',[SCRIPT].concat(args),{cwd:ROOT,encoding:'utf8',timeout:60000,env:Object.assign({},process.env,{CI_FETCH_PAUSE:'0'})});
  return{code:r.status,out:(r.stdout||'')+(r.stderr||''),ms:Date.now()-t0};
}

t('a download that stalls is killed at its deadline and tried again, then red',()=>{
  const log=path.join(tmp,'stall.log');
  const r=run(['2','1','bash','-c','echo try >> '+JSON.stringify(log)+'; sleep 30']);
  ok(r.code===124,'exit '+r.code+' (want 124, timeout)\n'+r.out);
  ok(fs.readFileSync(log,'utf8').split('\n').filter(Boolean).length===2,'two attempts, not one and not more');
  ok(r.ms<15000,'2 tries x 1 s took '+r.ms+' ms: the deadline did not hold');
  ok(/stalled, killed after 1s/.test(r.out)&&/::error title=Download failed::2 attempts/.test(r.out),'the log says it stalled and gave up\n'+r.out);
});
t('a download that fails once and then works is green',()=>{
  const n=path.join(tmp,'count');fs.writeFileSync(n,'0');
  const r=run(['3','10','bash','-c','c=$(cat '+n+'); echo $((c+1)) > '+n+'; [ "$c" -ge 1 ]']);
  ok(r.code===0,'exit '+r.code+'\n'+r.out);
  ok(fs.readFileSync(n,'utf8').trim()==='2','ran '+fs.readFileSync(n,'utf8').trim()+' times, want 2');
  ok(/ok in \d+s \(attempt 2\/3\)/.test(r.out),r.out);
});
t('a download that works at once runs once',()=>{
  const n=path.join(tmp,'once');fs.writeFileSync(n,'');
  const r=run(['3','10','bash','-c','echo x >> '+n]);
  ok(r.code===0&&fs.readFileSync(n,'utf8')==='x\n','exit '+r.code+', runs '+JSON.stringify(fs.readFileSync(n,'utf8')));
});
t('a download that always fails keeps its own exit status',()=>{
  const r=run(['2','10','bash','-c','exit 3']);
  ok(r.code===3,'exit '+r.code);
});
t('bad arguments are refused, not run',()=>{
  ok(run(['0','10','true']).code===2,'zero tries');
  ok(run(['2','x','true']).code===2,'seconds not a number');
  ok(run(['2','10']).code===2,'no command');
});

/* The workflow's test job. */
const y=fs.readFileSync(path.join(ROOT,'.github/workflows/ci.yml'),'utf8');
const job=(/\n  test:\n([\s\S]*?)\n  [a-z][\w-]*:\n/.exec(y)||[])[1]||'';
const step=name=>{const m=new RegExp('\\n      - name: '+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\n([\\s\\S]*?)(?=\\n      - |$)').exec(job);return m?m[1]:null};
/* Since 15 Dec the fetching lives in scripts/ci-setup.sh, run once by a job
   that saves the caches and by the test job (installing; fetching only on a
   cache miss). Since 28 Dec that one job is plan: a job of its own for the
   caches was one more wait for a machine in front of every run. The rules below hold over the script lines of both jobs and
   of that script, comments and blank lines left out. */
const setupJob=(/\n  plan:\n([\s\S]*?)\n  [a-z][\w-]*:\n/.exec(y)||[])[1]||'';
const SETUP=fs.readFileSync(path.join(ROOT,'scripts/ci-setup.sh'),'utf8');
const lines=[job,setupJob,SETUP].join('\n').split('\n').map(l=>l.trim()).filter(l=>l&&!l.startsWith('#'));

t('the install steps have a deadline of their own, well under the job\'s',()=>{
  const jobMin=+(/^    timeout-minutes: (\d+)/m.exec(job)||[])[1];ok(jobMin>0,'job timeout missing');
  let sum=0;
  for(const n of ['Install Playwright','System packages','Fonts as in the sessions']){
    const s=step(n);ok(s,'step "'+n+'" missing');
    const m=+(/timeout-minutes: (\d+)/.exec(s)||[])[1];ok(m>0&&m<=10,'"'+n+'" has no timeout-minutes (or over 10): '+m);sum+=m;
  }
  ok(sum<jobMin,'install deadlines ('+sum+' min) leave no time for the tests ('+jobMin+' min job)');
});
t('the jobs fetch and install through scripts/ci-setup.sh',()=>{
  ok(setupJob,'job plan missing');
  ok(/\n\s*needs: \[plan\]/.test(job),'the shards wait for the job that fills the caches');
  ok(!/\n  setup:\n/.test(y),'a job of its own for the caches is back: one more wait for a machine');
  for(const [j,txt] of [['plan',setupJob],['test',job]]){
    ok(/scripts\/ci-setup\.sh playwright "\$\{\{ steps\.pw-cache\.outputs\.cache-hit \}\}"/.test(txt),j+': Playwright through ci-setup.sh');
  }
  ok(/scripts\/ci-setup\.sh apt-fetch "\$RUNNER_TEMP\/apt"/.test(setupJob)&&/scripts\/ci-setup\.sh apt-install "\$RUNNER_TEMP\/apt"/.test(job),'plan fetches the .debs, the shards install them');
  ok(!/actions\/cache\/save|uses: actions\/cache@/.test(job),'a shard never saves a cache (shards raced to save one key)');
  ok(/PLAYWRIGHT_BROWSERS_PATH: \/[^\s.]*\s/.test(y)&&!/PLAYWRIGHT_BROWSERS_PATH:.*\.\./.test(y),'the browser cache path is absolute with no "..": actions/cache refuses to save it');
  const sm=/\n      - name: Fetch system packages\n([\s\S]*?)(?=\n      - |$)/.exec(setupJob);ok(sm&&/timeout-minutes: (\d+)/.test(sm[1]),'plan: fetching the system packages has a deadline');
  const im=/\n      - name: Install Playwright\n([\s\S]*?)(?=\n      - |$)/.exec(setupJob);ok(im&&/timeout-minutes: (\d+)/.test(im[1]),'plan: Install Playwright has a deadline');
});
t('every download in the test job goes through ci-fetch.sh',()=>{
  const fetches=lines.filter(l=>/\bcurl\b|\bnpm install\b|playwright"? install chromium|apt-get update|--download-only/.test(l));
  ok(fetches.length>=5,'expected the npm, playwright, two curl, apt update and apt download lines, found '+fetches.length);
  fetches.forEach(l=>ok(/^scripts\/ci-fetch\.sh \d+ \d+ /.test(l),'a download with no deadline: '+l));
});
t('installing is never retried, and installs only what was fetched',()=>{
  const inst=lines.filter(l=>/apt-get install/.test(l)&&!/--download-only/.test(l));
  ok(inst.length>=1,'no apt-get install line');
  inst.forEach(l=>{ok(!/ci-fetch/.test(l),'an install wrapped in a retry (a killed dpkg breaks the system): '+l);ok(/--no-download/.test(l),'an install that may still download, with no deadline: '+l)});
  ok(!/install-deps chromium >\/dev\/null/.test(lines.join('\n'))&&!/playwright"? install-deps chromium(?! *--dry-run)/.test(lines.join('\n')),'playwright install-deps runs its own apt with no deadline: use --dry-run for the list');
  const all=lines.join('\n');
  ok(/install-deps --dry-run chromium/.test(all),'the Chromium library list comes from install-deps --dry-run');
  ok(/apt\.conf\.d\/80ci-deadlines/.test(all)&&/Acquire::https?::Timeout/.test(all),'apt gives up on a dead connection');
  const branch=n=>(new RegExp('\\n'+n+'\\)\\n([\\s\\S]*?)\\n  ;;').exec(SETUP)||[])[1]||'';
  for(const n of ['apt-fetch','apt-install']){
    const b=branch(n);ok(b,'ci-setup.sh has no '+n+' branch');
    const d=b.search(/(^|[;\s])deadlines(;|\s|$)/m), a=b.search(/apt-get (update|install)/);
    ok(d>=0&&a>d,n+': the apt deadlines are set before apt runs');
  }
});
/* PR #700, 28 Dec: actions/checkout stood 24 of a shard's 25 minutes in git fetch; in run 52268149893 one stood 10
   minutes while the other 15 took 3 to 6 s. An action cannot run under ci-fetch.sh, so its tries are steps. */
t('a checkout that stands still is given up after a minute and tried again, the same checkout, and the last failure is red',()=>{
  const jobs=y.split(/\n(?=  [a-z][\w-]*:\n)/).filter(j=>j.includes('uses: actions/checkout@'));
  ok(jobs.length===3,'jobs with a checkout: '+jobs.length);
  for(const j of jobs){
    const name=/^\s*([\w-]+):/.exec(j)[1], st=j.split(/\n(?=      - )/).filter(s=>s.includes('uses: actions/checkout@'));
    ok(st.length===3,name+': '+st.length+' tries');
    const what=s=>/uses: actions\/checkout@\S+\n        with:\n((?:          .*\n?)+)/.exec(s+'\n')[1].trimEnd();
    ok(st.every(s=>what(s)===what(st[0])),name+': the tries check out different things');
    ok(/persist-credentials: false/.test(what(st[0])),name+': credentials are kept');
    const min=st.map(s=>+(/\n        timeout-minutes: (\d+)/.exec(s)||[])[1]);
    ok(min[0]===1&&min[1]===1&&min[2]>=2&&min[2]<=5,name+': deadlines '+min);
    ok(!/\n        if:/.test(st[0])&&/\n        if: steps\.checkout1\.outcome == 'failure'\n/.test(st[1])&&/\n        if: steps\.checkout2\.outcome == 'failure'\n/.test(st[2]),name+': a try runs only after the one before failed');
    ok(st[0].includes('id: checkout1')&&st[1].includes('id: checkout2'),name+': ids');
    ok(/continue-on-error: true/.test(st[0])&&/continue-on-error: true/.test(st[1])&&!/continue-on-error/.test(st[2]),name+': only the last failure ends the job');
  }
});
t('no test is ever retried: ci-fetch.sh wraps downloads only',()=>{
  const wrapped=lines.filter(l=>/ci-fetch\.sh/.test(l));
  wrapped.forEach(l=>ok(!/run-tests|ci-run-shard|\.test\.js|node test\//.test(l),'a test run under a retry: '+l));
  ['.github/workflows/ci.yml','scripts/ci-run-shard.sh','scripts/run-tests.js','scripts/ship-pr.sh','scripts/ship.sh'].forEach(f=>{
    if(!fs.existsSync(path.join(ROOT,f)))return;
    const src=fs.readFileSync(path.join(ROOT,f),'utf8');
    src.split('\n').filter(l=>/ci-fetch/.test(l)&&!/^\s*#/.test(l)).forEach(l=>ok(!/run-tests|ci-run-shard|\.test\.js/.test(l),f+': '+l.trim()));
  });
});

fs.rmSync(tmp,{recursive:true,force:true});
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
