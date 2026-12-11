/* The GitHub gate (.github/workflows/ci.yml) is only as good as its split:
   a test left out of every shard would never run before main moves, and a
   test in two shards would hide that one was dropped. scripts/ci-shard.js
   decides the split; this holds it to "every test exactly once", to a fair
   balance, and the workflow to the same shard count and the same runner
   ship.sh uses. */
const fs=require('fs'),path=require('path');
const {allTests,plan,weigher,median}=require('../scripts/ci-shard.js');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m)}

const TESTS=allTests(ROOT);
const W=JSON.parse(fs.readFileSync(path.join(ROOT,'scripts/ci-weights.json'),'utf8'));
const weightOf=weigher(ROOT,W,TESTS);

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
  plan(TESTS,6,weightOf).forEach((s,i)=>ok(s.files.length>0,'shard '+(i+1)+' is empty'));
});

/* Greedy list scheduling bound (Graham 1966): the longest shard is at most
   the average plus the single longest test. Checked on the real weights and
   on 300 generated sets, against that bound worked out here, not read off
   the plan. */
t('the longest shard stays within average + longest test',()=>{
  function check(tests,n,w){
    const total=tests.reduce((a,x)=>a+w(x),0), longest=Math.max(...tests.map(w));
    const worst=Math.max(...plan(tests,n,w).map(s=>s.ms));
    ok(worst<=total/n+longest+1e-6,`${n} shards: ${worst} > ${total/n}+${longest}`);
  }
  for(let n=2;n<=8;n++)check(TESTS,n,weightOf);
  let seed=7;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
  for(let k=0;k<300;k++){
    const m=1+Math.floor(rnd()*60), n=1+Math.floor(rnd()*9), w={};
    const ts=Array.from({length:m},(_,i)=>'test/g'+i+'.test.js');
    ts.forEach(x=>w[x]=1+Math.floor(rnd()*rnd()*300000));
    check(ts,n,x=>w[x]);
  }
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
  is(plan(TESTS,6,weightOf),plan(TESTS.slice().reverse(),6,weightOf));
});

t('weights name only tests that exist',()=>{
  Object.keys(W).forEach(k=>ok(TESTS.includes(k),k+' is in ci-weights.json but not in test/'));
});

/* The workflow: same shard count in env, matrix and job name; the same runner
   ship.sh uses; one required job "ci" that needs the shards and runs always. */
t('ci.yml agrees with itself and with ship.sh',()=>{
  const y=fs.readFileSync(path.join(ROOT,'.github/workflows/ci.yml'),'utf8');
  const n=+(/^\s*SHARDS:\s*(\d+)/m.exec(y)||[])[1];
  ok(n>=1,'SHARDS missing');
  const m=/shard:\s*\[([^\]]*)\]/.exec(y);ok(m,'matrix shard list missing');
  is(m[1].split(',').map(s=>+s.trim()),Array.from({length:n},(_,i)=>i+1),'matrix');
  ok(new RegExp('name: test \\$\\{\\{ matrix\\.shard \\}\\}/'+n+'\\b').test(y),'job name says /'+n);
  ok(/node scripts\/ci-shard\.js \$\{\{ matrix\.shard \}\} \$SHARDS/.test(y),'shard list comes from ci-shard.js');
  ok(/node scripts\/run-tests\.js "\$\{files\[@\]\}"/.test(y),'tests run through run-tests.js, as in ship.sh');
  ok(/node scripts\/run-tests\.js\b/.test(fs.readFileSync(path.join(ROOT,'scripts/ship.sh'),'utf8')),'ship.sh still runs run-tests.js');
  ok(/^\s*pull_request:/m.test(y)&&/^\s*merge_group:/m.test(y),'triggers pull_request and merge_group');
  const ci=/\n  ci:\n([\s\S]*?)(\n  \S|$)/.exec(y);ok(ci,'job ci missing');
  ok(/name: ci\n/.test(ci[1])&&/if: always\(\)/.test(ci[1])&&/needs: test/.test(ci[1])&&/needs\.test\.result \}\}" = "success"/.test(ci[1]),'job ci must run always, need test and pass only on success');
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

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
