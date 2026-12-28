/* The GitHub gate (.github/workflows/ci.yml) is only as good as its split:
   a test left out of every shard would never run before main moves, and a
   test in two shards would hide that one was dropped. scripts/ci-shard.js
   decides the split; this holds it to "every test exactly once", to a fair
   balance, and the workflow to one split per run — made by the job plan
   (scripts/ci-select.js: as many shards as the work needs, MAX_SHARDS at
   most) and handed to every shard — and to the same runner ship.sh uses. */
const fs=require('fs'),path=require('path');
const {allTests,plan,ciPlan,shardMs,JOBS,isSerial,weigher,median}=require('../scripts/ci-shard.js');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m)}

const TESTS=allTests(ROOT);
const W=JSON.parse(fs.readFileSync(path.join(ROOT,'scripts/ci-weights.json'),'utf8'));
const weightOf=weigher(ROOT,W,TESTS);
const YML=fs.readFileSync(path.join(ROOT,'.github/workflows/ci.yml'),'utf8');
const {shards:cut,MAX_SHARDS:SHARDS,TARGET_S}=require('../scripts/ci-select.js');

t('the suite is every test/*.test.js, as run-tests.js runs it',()=>{
  const want=fs.readdirSync(path.join(ROOT,'test')).filter(f=>f.endsWith('.test.js')).map(f=>'test/'+f).sort();
  is(TESTS,want);
  ok(TESTS.includes('test/layout-lint.test.js')&&TESTS.includes('test/a11y-lint.test.js'),'the lints are part of the suite');
});

t('every test lands in exactly one shard, for 1 to 12 shards',()=>{
  for(let n=1;n<=12;n++){
    const seen={};
    plan(TESTS,n,weightOf).forEach((s,i)=>s.files.forEach(f=>{ok(!(f in seen),`${f} in shards ${seen[f]} and ${i+1} of ${n}`);seen[f]=i+1}));
    is(Object.keys(seen).sort(),TESTS,`${n} shards`);
  }
});

t('no shard is empty while there are more tests than shards',()=>{
  ok(SHARDS>=1,'MAX_SHARDS missing in ci-select.js');
  ciPlan(ROOT,TESTS,SHARDS,weightOf).forEach((s,i)=>ok(s.files.length>0,'shard '+(i+1)+' of '+SHARDS+' is empty'));
});

/* Greedy list scheduling bound (Graham 1966): the longest shard is at most
   the average plus the single longest test. A shard runs JOBS files at a time
   and its @serial files alone after them, so "the average" is of the work as
   the machine sees it — a @serial file whole, any other one JOBS-th of it —
   and the bound still holds: the shard a file goes to ends no later than the
   least loaded one would, which is at most its load (<= the average) plus that
   file or the longest file already in it. Checked on the real weights (the
   whole suite and PR-sized picks of it) and on 300 generated sets, against
   that bound worked out here, not read off the plan. */
t('the longest shard stays within average + longest test',()=>{
  function check(tests,n,w,jobs,ser){
    const eff=tests.reduce((a,x)=>a+(ser(x)?w(x):w(x)/jobs),0), longest=Math.max(...tests.map(w));
    const p=plan(tests,n,w,{jobs,serial:ser}), worst=Math.max(...p.map(s=>s.ms));
    ok(worst<=eff/n+longest+1e-6,`${n} shards, ${jobs} at a time: ${worst} > ${eff/n}+${longest}`);
    is(p.reduce((a,s)=>a+s.files.length,0),tests.length,'every test placed');
  }
  const ser=x=>isSerial(ROOT,x);
  for(let n=2;n<=SHARDS+2;n++){check(TESTS,n,weightOf,1,()=>false);check(TESTS,n,weightOf,JOBS,ser)}
  let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
  for(let k=0;k<40;k++){   // a PR's pick: a few dozen of the real tests
    const pick=TESTS.filter(()=>rnd()<0.1);if(pick.length)check(pick,SHARDS,weightOf,JOBS,ser);
  }
  for(let k=0;k<300;k++){
    const m=1+Math.floor(rnd()*60), n=1+Math.floor(rnd()*12), jobs=1+Math.floor(rnd()*5), w={}, s={};
    const ts=Array.from({length:m},(_,i)=>'test/g'+i+'.test.js');
    ts.forEach(x=>{w[x]=1+Math.floor(rnd()*rnd()*300000);s[x]=rnd()<0.2});
    check(ts,n,x=>w[x],jobs,x=>s[x]);
  }
});

/* How a shard is timed, worked out by hand: four 100 s files four at a time
   take 100 s; a 400 s file with three 10 s ones takes 400 s, not 430/4; a
   @serial file adds its whole time after them. */
t('a shard is timed as run-tests.js runs it: JOBS at a time, then @serial alone',()=>{
  is(shardMs({ser:0,par:400,top:100},4),100);
  is(shardMs({ser:0,par:430,top:400},4),400);
  is(shardMs({ser:150,par:400,top:100},4),250);
  is(shardMs({ser:0,par:300,top:100},1),300,'one at a time: the plain sum');
});

/* What was seen (15 Dec, run 49631473053, all green): shard 3 held desktop and
   week-build, both @serial, and took 623 s; shard 4 took 273 s. Raw seconds
   were summed as if a @serial file shared the machine. Four 100 s files and a
   100 s @serial one, two shards, four at a time: the four fit in one shard in
   100 s, the @serial file takes the other — not 200 s for a shard holding it. */
t('a @serial file is not counted as shared: the shards of one run end together',()=>{
  const w={'test/a.test.js':100,'test/b.test.js':100,'test/c.test.js':100,'test/d.test.js':100,'test/s.test.js':100};
  const p=plan(Object.keys(w),2,x=>w[x],{jobs:4,serial:x=>x==='test/s.test.js'});
  is(p.map(s=>s.files),[['test/a.test.js','test/b.test.js','test/c.test.js','test/d.test.js'],['test/s.test.js']]);
  is(p.map(s=>s.ms),[100,100]);
});

/* The split ci.yml runs is the one its shards run: JOBS here is the JOBS the
   shard step gives run-tests.js, and @serial is read as run-tests.js reads it. */
t('ci-shard.js times a shard as ci.yml and run-tests.js run it',()=>{
  ok(new RegExp('JOBS='+JOBS+' scripts/ci-run-shard\\.sh "\\$\\{files\\[@\\]\\}"').test(YML),'ci.yml runs '+JOBS+' at a time in a shard');
  const rt=fs.readFileSync(path.join(ROOT,'scripts/run-tests.js'),'utf8');
  ok(rt.includes("/^\\s*@serial:/m.test(fs.readFileSync(path.join(ROOT,file),'utf8').split('\\n').slice(0,40).join('\\n'))"),'run-tests.js reads @serial from the first 40 lines, as ci-shard.js does');
  ok(TESTS.some(f=>isSerial(ROOT,f))&&TESTS.some(f=>!isSerial(ROOT,f)),'the suite has both kinds');
  ok(isSerial(ROOT,'test/perf-budget.test.js'),'perf-budget is @serial');
});

t('the heaviest test opens a shard of its own when there is room',()=>{
  const w={'test/a.test.js':100,'test/b.test.js':10,'test/c.test.js':10,'test/d.test.js':10};
  const p=plan(Object.keys(w),2,x=>w[x]);
  is(p.map(s=>s.files),[['test/a.test.js'],['test/b.test.js','test/c.test.js','test/d.test.js']]);
});

t('an unmeasured test weighs the median of its kind, not zero',()=>{
  is(median([5,1,3]),3);
  const fake={};TESTS.slice(0,40).forEach((x,i)=>fake[x]=1000*(i+1));
  const w=weigher(ROOT,fake,TESTS);
  TESTS.slice(40).forEach(x=>ok(w(x)>0,x+' weighs '+w(x)));
});

t('the same inputs give the same plan (every shard computes it alone)',()=>{
  is(ciPlan(ROOT,TESTS,SHARDS,weightOf),ciPlan(ROOT,TESTS.slice().reverse(),SHARDS,weightOf));
});

t('weights name only tests that exist',()=>{
  Object.keys(W).forEach(k=>ok(TESTS.includes(k),k+' is in ci-weights.json but not in test/'));
});

/* The workflow: the shards, their count and their files all come from the
   plan; the same runner ship.sh uses; one required job "ci" that needs the
   plan (the gate's self-test is a step of it) and the shards, and runs always. */
t('ci.yml agrees with itself and with ship.sh',()=>{
  const y=fs.readFileSync(path.join(ROOT,'.github/workflows/ci.yml'),'utf8');
  ok(!/^\s*SHARDS:/m.test(y)&&!/shard:\s*\[\d/.test(y),'no shard count written into the workflow: the plan decides it');
  ok(/shard: \$\{\{ fromJSON\(needs\.plan\.outputs\.matrix\) \}\}/.test(y),'the matrix is the plan\'s');
  ok(/name: test \$\{\{ matrix\.shard \}\}\/\$\{\{ needs\.plan\.outputs\.count \}\}/.test(y),'job name says shard/count');
  ok(/LISTS: \$\{\{ needs\.plan\.outputs\.lists \}\}/.test(y)&&/jq -r --arg k "\$SHARD" '\.\[\$k\]\[\]' <<<"\$LISTS"/.test(y),'a shard runs the files the plan gave it');
  ok(!/node scripts\/ci-shard\.js \$\{\{/.test(y),'no shard works out a split of its own');
  ok(/\[1\]\)\+"\\n"/.test(y)&&/if: needs\.plan\.outputs\.mode != 'none'/.test(y),'no test picked: the shards are skipped, the matrix is still not empty');
  ok(/scripts\/ci-run-shard\.sh "\$\{files\[@\]\}"/.test(y),'the shard runs through ci-run-shard.sh');
  ok(/node scripts\/run-tests\.js "\$@"/.test(fs.readFileSync(path.join(ROOT,'scripts/ci-run-shard.sh'),'utf8')),'ci-run-shard.sh runs run-tests.js, as ship.sh does');
  ok(/^defaults:\s*\n\s*run:\s*\n\s*shell: bash\s*$/m.test(y),'every step runs as bash -eo pipefail (shell: bash), never bare bash -e');
  ok(/node scripts\/run-tests\.js\b/.test(fs.readFileSync(path.join(ROOT,'scripts/ship.sh'),'utf8')),'ship.sh still runs run-tests.js');
  ok(/^\s*pull_request:/m.test(y)&&/^\s*merge_group:/m.test(y),'triggers pull_request and merge_group');
  const ci=/\n  ci:\n([\s\S]*?)(\n  \S|$)/.exec(y);ok(ci,'job ci missing');
  ok(/name: ci\n/.test(ci[1])&&/if: always\(\)/.test(ci[1])&&/needs: \[plan, test\]/.test(ci[1])&&/needs\.test\.result \}\}" = "success"/.test(ci[1])&&/needs\.plan\.result \}\}" = "success"/.test(ci[1]),'job ci must run always, need the plan and the shards and pass only when both succeed');
  /* the self-test is a step of the plan: red there is a red plan, and a red plan is a red ci */
  const pl=/\n  plan:\n([\s\S]*?)\n  test:\n/.exec(y);ok(pl,'job plan missing');
  ok(/expect red "a failing test"/.test(pl[1])&&/expect red "an empty shard"/.test(pl[1])&&/expect 0   "a passing test"/.test(pl[1]),'the plan tests the gate itself');
  /* one wait for a machine before the shards: no job beside the plan that they need */
  ok(/\n  test:\n[\s\S]*?needs: \[plan\]\n/.test(y),'the shards need the plan and nothing else');
  ok((pl[1].match(/lookup-only: true/g)||[]).length===2,'the plan only looks the two caches up (a hit is not downloaded)');
  ok(!/secrets\./.test(y),'no secrets in the gate');
  ok(/permissions:\s*\n\s*contents: read/.test(y),'read-only token');
});

/* The picture tests' references were taken with the sessions' browser; CI
   must run the same one. Here (a session, or CI after its install step) the
   browser Playwright launches is asked its version. */
t('CI pins the browser this machine runs',()=>{
  const y=fs.readFileSync(path.join(ROOT,'.github/workflows/ci.yml'),'utf8');
  const pin=(/^\s*CHROME_VERSION:\s*([\d.]+)/m.exec(y)||[])[1];ok(pin,'CHROME_VERSION missing');
  const base=process.env.PLAYWRIGHT_BROWSERS_PATH;if(!base||!fs.existsSync(base))return;   // no Playwright browsers here
  const slot=fs.readdirSync(base).find(d=>/^chromium-\d+$/.test(d));
  const exe=slot&&path.join(base,slot,'chrome-linux64','chrome');if(!exe||!fs.existsSync(exe))return;
  const v=(/(\d+\.\d+\.\d+\.\d+)/.exec(require('child_process').execFileSync(exe,['--version'],{encoding:'utf8'}))||[])[1];
  ok(v===pin,'this machine runs Chrome '+v+', ci.yml pins '+pin+': set CHROME_VERSION to '+v+' (the block references were taken with it)');
});

/* --weights (Graphify on PR #2, 14 Dec): reading one shard's log must not
   wipe what is known of the other shards' tests, and a file holding several
   jobs' logs gives every CI-DURATIONS line, not only the first. */
t('weights: one shard log keeps the rest, every CI-DURATIONS line counts',()=>{
  const {mergeWeights}=require('../scripts/ci-shard.js');
  const tests=new Set(['test/a.test.js','test/b.test.js','test/c.test.js']);
  const known={'test/a.test.js':1000,'test/b.test.js':2000,'test/gone.test.js':5};
  const one=mergeWeights(known,tests,['x\n2026Z CI-DURATIONS {"test/c.test.js":3000.4}\n']);
  is(one,{'test/a.test.js':1000,'test/b.test.js':2000,'test/c.test.js':3000},'one log');
  const two=mergeWeights({},tests,['CI-DURATIONS {"test/a.test.js":7}\nmore\nCI-DURATIONS {"test/b.test.js":8}\n']);
  is(two,{'test/a.test.js':7,'test/b.test.js':8},'two lines in one file');
  is(mergeWeights(known,tests,['{"test/a.test.js":9}']),{'test/a.test.js':9,'test/b.test.js':2000},'plain run-tests.js JSON; newest wins; gone drops');
});

/* A PR's selection (scripts/ci-select.js) split over the shards: every picked
   test in exactly one shard, nothing added; only a pull_request is ever
   anything but the whole suite; "ci" accepts skipped shards only when the
   plan picked no test at all. */
t('the PR selection is split whole, and only a PR runs less than everything',()=>{
  const {execFileSync}=require('child_process'),os=require('os');
  const picked=['test/body.test.js','test/scan.test.js','test/plans.test.js','test/ci-select.test.js'];
  const f=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'cis-')),'p.txt');fs.writeFileSync(f,picked.join('\n')+'\n');
  const got=[];for(let i=1;i<=SHARDS;i++)got.push(...execFileSync('node',['scripts/ci-shard.js',String(i),String(SHARDS),'--from',f],{cwd:ROOT,encoding:'utf8'}).split('\n').filter(Boolean));
  is(got.slice().sort(),picked.slice().sort(),'every picked test once');
  const y=fs.readFileSync(path.join(ROOT,'.github/workflows/ci.yml'),'utf8');
  ok(/if \[ "\$\{\{ github\.event_name \}\}" = "pull_request" \]; then\n(\s*(#.*|base=.*)\n)*\s*node scripts\/ci-select\.js/.test(y),'only pull_request goes through ci-select');
  /* A docs-only PR is judged by its own change (14 Dec, #25 #28 #33 #35 #37):
     the base is the main the merge commit sits on, and only for a merge. */
  ok(/base=\(\); git rev-parse -q --verify HEAD\^2 >\/dev\/null && base=\(--base HEAD\^1\)\n\s*node scripts\/ci-select\.js --map \.ci-impact --head HEAD "\$\{base\[@\]\}"/.test(y),'ci-select gets --base HEAD^1, the main of the PR merge commit');
  ok(/else\n\s*node scripts\/ci-select\.js --map \.ci-impact --full "\$\{\{ github\.event_name \}\}: always the whole suite"/.test(y),'every other event is full');
  ok(/plan\.outputs\.mode \}\}" = "none" \]; then\n\s*test "\$\{\{ needs\.test\.result \}\}" = "skipped"/.test(y),'skipped shards pass only when the plan picked nothing');
  ok(/schedule:\s*\n\s*- cron:/.test(y),'a nightly full run');
});

/* Main is never cut short (its run is the alarm and the impact map), and a
   cancelled run raises no alarm (false #17, 14 Dec). */
t('main runs are never cancelled, and a cancelled run raises no alarm',()=>{
  const y=fs.readFileSync(path.join(ROOT,'.github/workflows/ci.yml'),'utf8');
  ok(/cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}/.test(y),'only PR runs are cancelled by a newer push');
  const al=/\n  alarm:\n([\s\S]*?)(\n  \S|$)/.exec(y);ok(al,'job alarm missing');
  for(const j of ['plan','test','ci'])ok(new RegExp('needs\\.'+j+"\\.result != 'cancelled'").test(al[1]),'alarm ignores a cancelled '+j);
});

/* As many machines as the work needs (28 Dec): PR #673 changed notes one test
   reads and started ten shards, nine of them to say "no picked test falls in
   this shard" — each waiting for one of the account's 20 machines. Worked out
   by hand from the weights: a shard is TARGET_S seconds of tests as the shard
   runs them (JOBS at a time), so N files of w seconds each need
   ceil(N*w/JOBS/TARGET_S) machines. */
t('one test is one machine; the whole suite is MAX_SHARDS; in between, by the time the tests take',()=>{
  is(cut(ROOT,[],{}),[],'nothing picked: no shard');
  const one=cut(ROOT,['test/ci-shard.test.js'],{});
  is(one.map(s=>s.files),[['test/ci-shard.test.js']],'one test, one shard');
  const all=cut(ROOT,TESTS,{});
  is(all.length,SHARDS,'the whole suite');
  is(all.flatMap(s=>s.files).sort(),TESTS,'every test once');
  /* 40 plain files said to take 100 s each: 4000 s, four at a time 1000 s → ceil(1000/480) = 3 machines */
  ok(TARGET_S===480&&JOBS===4,'case sized for TARGET_S 480 and JOBS 4');
  const some=TESTS.filter(f=>!isSerial(ROOT,f)).slice(0,40), d={};some.forEach(f=>d[f]=100000);
  const got=cut(ROOT,some,d);
  is(got.length,3,'40 files of 100 s');
  is(got.flatMap(s=>s.files).sort(),some.slice().sort(),'each of them once');
  got.forEach(s=>ok(s.s>=300&&s.s<=400,'a shard of about a third of 1000 s, got '+s.s));
  /* the durations of main's last full run win over ci-weights.json */
  const slow=cut(ROOT,some,Object.fromEntries(some.map(f=>[f,400000])));
  is(slow.length,9,'the same 40 files at 400 s each: 4000 s four at a time → ceil(4000/480) = 9');
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
