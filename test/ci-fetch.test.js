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
/* The script lines of the job, comments and blank lines left out. */
const lines=job.split('\n').map(l=>l.trim()).filter(l=>l&&!l.startsWith('#'));

t('the install steps have a deadline of their own, well under the job\'s',()=>{
  const jobMin=+(/^    timeout-minutes: (\d+)/m.exec(job)||[])[1];ok(jobMin>0,'job timeout missing');
  let sum=0;
  for(const n of ['Install Playwright','System packages','Fonts as in the sessions']){
    const s=step(n);ok(s,'step "'+n+'" missing');
    const m=+(/timeout-minutes: (\d+)/.exec(s)||[])[1];ok(m>0&&m<=10,'"'+n+'" has no timeout-minutes (or over 10): '+m);sum+=m;
  }
  ok(sum<jobMin,'install deadlines ('+sum+' min) leave no time for the tests ('+jobMin+' min job)');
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
  ok(!/install-deps chromium >\/dev\/null/.test(job)&&!/playwright"? install-deps chromium(?! *--dry-run)/.test(job),'playwright install-deps runs its own apt with no deadline: use --dry-run for the list');
  ok(/install-deps --dry-run chromium/.test(job),'the Chromium library list comes from install-deps --dry-run');
  ok(/apt\.conf\.d\/80ci-deadlines/.test(job)&&/Acquire::https?::Timeout/.test(job),'apt gives up on a dead connection');
});
t('the fetched packages are kept between runs, not fetched again from a slow mirror',()=>{
  /* Run 49409474756, shard 5 (main red, #60): 90.7 MB of .debs at 100-200 kB/s
     ran System packages into its 10-minute limit with nothing stalled. */
  const r=step('Restore the fetched packages'),sys=step('System packages'),k=step('Keep the fetched packages');
  ok(r&&sys&&k,'restore, System packages and keep steps must all exist');
  ok(job.indexOf('- name: Restore the fetched packages')<job.indexOf('- name: System packages')&&job.indexOf('- name: System packages')<job.indexOf('- name: Keep the fetched packages'),'restore before the download, keep after it');
  ok(/uses: actions\/cache\/restore@/.test(r)&&/uses: actions\/cache\/save@/.test(k),'restore and save are separate (saved at once, not only on a green job)');
  const pre=(/restore-keys: (\S+)/.exec(r)||[])[1];ok(pre,'restore takes the newest set by prefix');
  ok(new RegExp('echo "key='+pre.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).test(sys),'the saved key starts with the restored prefix');
  ok(/\/var\/cache\/apt\/archives\//.test(sys.split('--download-only')[0]),'the kept .debs go into apt\'s archive before the download');
  ok(/steps\.sys\.outputs\.key != steps\.debs\.outputs\.cache-matched-key/.test(k),'an unchanged set is not saved again');
  ok(/continue-on-error: true/.test(k),'a failed save never turns a shard red');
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
