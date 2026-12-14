/* Which tests a push re-runs after it catches up with main (scripts/test-impact.js,
   scripts/trace/coverage.cjs, scripts/run-tests.js --changed).

   What went wrong (11 Dec): every browser test loads every script, so after a
   rebase any two pushes "touched" ~180 of the 254 tests and a catch-up took
   15-20 minutes under the push lock — about ten sessions queued behind it.
   Now a served script counts only by the functions the test ran. Checked here
   on a real git repository, the real parser and a real browser:
     - a change is cut into the top-level function it sits in; a table or a
       call at load is '*', the whole file;
     - a test that ran f is touched by a change to f, not by one to g; any '*'
       touches it; a file the test also read itself, or a test whose coverage
       is incomplete, counts whole as before;
     - their new code in h calling our changed k makes h ours too (bridge);
     - the trace in a real Chromium writes the functions that ran and not the
       ones that did not, and marks served files apart from read ones;
     - the timeout grows with the last duration and with the load.

     node test/test-impact.test.js */
const fs=require('fs'),os=require('os'),path=require('path'),{execFileSync,spawnSync}=require('child_process');
const ROOT=path.join(__dirname,'..');
const I=require('../scripts/test-impact.js');
let pass=0,fail=0;const queue=[];
function t(n,f){queue.push([n,f])}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'impact-'));
const GENV=Object.assign({},process.env,{GIT_AUTHOR_NAME:'t',GIT_AUTHOR_EMAIL:'t@t',GIT_COMMITTER_NAME:'t',GIT_COMMITTER_EMAIL:'t@t',
  GIT_CONFIG_COUNT:'1',GIT_CONFIG_KEY_0:'commit.gpgsign',GIT_CONFIG_VALUE_0:'false'});
const git=(...a)=>execFileSync('git',a,{cwd:dir,encoding:'utf8',env:GENV});
const write=(f,s)=>{fs.mkdirSync(path.dirname(path.join(dir,f)),{recursive:true});fs.writeFileSync(path.join(dir,f),s)};
const commit=m=>{git('add','-A');git('commit','-q','-m',m);return git('rev-parse','HEAD').trim()};
git('init','-q','-b','main');
const APP=`/* app */
const TABLE=[1,2,3];
function f(x){
  return x+1;
}
function g(x){
  return x*2;
}
const k=(x)=>{
  return x-1;
};
function h(){
  return f(1);
}
start();
`;
write('public/js/a.js',APP);write('README.md','x\n');
const base=commit('base');

t('a change is cut into the function it sits in; a table or a call at load is the whole file',()=>{
  is(I.unitsAt(APP,[4]),['f']);
  is(I.unitsAt(APP,[10]),['k'],'a const bound to an arrow is a unit by its name');
  is(I.unitsAt(APP,[2]),['*'],'a top-level table');
  is(I.unitsAt(APP,[15]),['*'],'a call made at load');
  is(I.unitsAt(APP,[1]),[],'a comment between statements runs nothing');
  is(I.unitsAt('function (',[1]),['*'],'a file that does not parse counts whole');
});

t('a NEW declaration that runs nothing counts by its name; a changed one, or one that runs something, is the whole file',()=>{
  const after=APP.replace('const TABLE=[1,2,3];','const TABLE=[1,2,3];\nconst LISTENERS={};\nconst NOW=Date.now();');
  is(I.unitsAt(after,[3],APP),['LISTENERS'],'a new inert table');
  is(I.unitsAt(after,[4],APP),['*'],'a new value computed at load');
  is(I.unitsAt(APP.replace('[1,2,3]','[1,2,4]'),[2],APP),['*'],'a changed table');
});

t('the units of a real diff: changed, removed, added files and non-script files',()=>{
  write('public/js/a.js',APP.replace('return x+1;','return x+2;').replace(/function g\(x\)\{\n  return x\*2;\n\}\n/,''));
  write('public/js/new.js','function n(){}\n');write('README.md','y\n');
  const b=commit('change');
  const u=I.unitsOfChange(git,base,b,['public/js/a.js','public/js/new.js','README.md']);
  is(u['public/js/a.js'].sort(),['f','g'],'a changed f and a removed g');
  is(u['public/js/new.js'],['*'],'a new file counts whole');
  is(u['README.md'],null,'a file that is not a script counts whole');
  git('reset','-q','--hard',base);
});

const deps={'test/x.test.js':['public/js/a.js','public/js/b.js','test/x.test.js']};
const cov={complete:true,served:['public/js/a.js','public/js/b.js'],fn:{'public/js/a.js':['f','h'],'public/js/b.js':['m']}};
t('a test is touched by a function it ran, not by one it did not; any whole-file change touches it',()=>{
  ok(I.affected('test/x.test.js',{'public/js/a.js':['f']},deps,cov),'a change to f, which ran, did not count');
  ok(!I.affected('test/x.test.js',{'public/js/a.js':['g']},deps,cov),'a change to g, which never ran, counted');
  ok(I.affected('test/x.test.js',{'public/js/a.js':['g','*']},deps,cov),'a change at load did not count');
  ok(I.affected('test/x.test.js',{'README.md':null,'public/js/a.js':['g']},deps,cov)===false,'a file the test never touched counted');
  ok(I.affected('test/x.test.js',['public/js/a.js'],deps,cov),'a list of whole files is still whole files');
});

t('a file the test also read itself, or a test with coverage missing a page, counts whole',()=>{
  const readToo=Object.assign({},cov,{served:['public/js/b.js']});
  ok(I.affected('test/x.test.js',{'public/js/a.js':['g']},deps,readToo),'a file read by the test counted only by functions');
  ok(I.affected('test/x.test.js',{'public/js/a.js':['g']},deps,Object.assign({},cov,{complete:false})),'incomplete coverage was trusted');
  ok(I.affected('test/x.test.js',{'public/js/a.js':['g']},deps,undefined),'no coverage was taken as "ran nothing"');
  ok(I.affected('test/new.test.js',{'public/js/a.js':['g']},deps,cov),'a test never traced was skipped');
});

t('their new code in h calling the k we changed makes h ours too',()=>{
  write('public/js/a.js',APP.replace('  return f(1);','  return f(1)+k(2);'));
  const theirs=commit('h calls k');
  const ours={'public/js/a.js':['k']};
  const b=I.bridge(git,base,theirs,['public/js/a.js'],ours);
  is(b['public/js/a.js'].sort(),['h','k']);
  is(ours['public/js/a.js'],['k'],'bridge changed the units it was given');
  /* So the test that ran h (and never k) runs again. */
  ok(I.affected('test/x.test.js',b,deps,cov),'the test that ran h was skipped');
  /* Their code that does not mention k changes nothing on our side. */
  git('reset','-q','--hard',base);
  write('public/js/a.js',APP.replace('return x*2;','return x*3;'));
  const other=commit('g only');
  is(I.bridge(git,base,other,['public/js/a.js'],ours)['public/js/a.js'],['k']);
  git('reset','-q','--hard',base);
});

t('the timeout grows with the last duration and with the load, at most three times',()=>{
  const {timeoutFor}=require('../scripts/run-tests.js');
  is(timeoutFor('test/never-run.test.js',0,2),240000);
  is(timeoutFor('test/never-run.test.js',6,2),720000,'three times on a machine three times busy');
  is(timeoutFor('test/never-run.test.js',20,2),720000,'no more than three times');
});

t('a real Chromium under the trace: the functions that ran, not the others; served apart from read',()=>{
  const site=path.join(dir,'site');fs.mkdirSync(site);
  fs.writeFileSync(path.join(site,'index.html'),'<script src="s.js"></script>');
  fs.writeFileSync(path.join(site,'s.js'),'function ran(){return 1}\nfunction idle(){return 2}\nran();\n');
  const runner=path.join(dir,'run.js');
  fs.writeFileSync(runner,`
const http=require('http'),fs=require('fs'),path=require('path');
const srv=http.createServer((q,r)=>fs.readFile(path.join(${JSON.stringify(site)},q.url.split('?')[0]),(e,d)=>{r.writeHead(e?404:200,{'content-type':q.url.endsWith('.js')?'text/javascript':'text/html'});r.end(d)}));
srv.listen(0,async()=>{const {chromium}=require('playwright');const b=await chromium.launch();const p=await b.newPage();
  await p.goto('http://localhost:'+srv.address().port+'/index.html');await b.close();srv.close();});`);
  const out=path.join(dir,'trace.txt');
  const T=path.join(ROOT,'scripts','trace');
  /* The trace keeps only files under the repo: point it at this site as if it were public/. */
  const pub=path.join(ROOT,'public','__impact_test__');fs.mkdirSync(pub,{recursive:true});
  fs.copyFileSync(path.join(site,'s.js'),path.join(pub,'s.js'));fs.copyFileSync(path.join(site,'index.html'),path.join(pub,'index.html'));
  fs.writeFileSync(runner,fs.readFileSync(runner,'utf8').split(JSON.stringify(site)).join(JSON.stringify(ROOT+'/public'))
    .replace("'/index.html'","'/__impact_test__/index.html'"));
  try{
    const r=spawnSync(process.execPath,[runner],{env:Object.assign({},process.env,{TRACE_OUT:out,
      NODE_OPTIONS:`--require ${T}/reads.cjs --require ${T}/coverage.cjs`}),encoding:'utf8',timeout:90000});
    ok(r.status===0,'the browser run failed: '+r.stderr);
    const lines=fs.readFileSync(out,'utf8').split('\n').filter(Boolean);
    const {parseTrace}=require('../scripts/run-tests.js');
    const tr=parseTrace(lines);
    ok(tr.fns.complete,'coverage was not complete: '+lines.filter(l=>/^cov/.test(l)));
    is(tr.fns.fn['public/__impact_test__/s.js'],['ran'],'the functions recorded as run');
    ok(tr.fns.served.includes('public/__impact_test__/s.js'),'the script was not marked as served');
    ok(!lines.includes('public/__impact_test__/s.js'),'the tracer\'s own look-up was recorded as a read of the test');
  }finally{fs.rmSync(pub,{recursive:true,force:true})}
});

/* perf-budget went red in the suite and green alone in the same job (main
   1b99ab58, PR #39, 14 Dec): the suite traced it, and V8 coverage slows the
   app's code but not the JSON copy it is measured against. A timing test
   (@serial) runs uncovered; its trace then counts whole files, so it is
   picked more often, never less. */
t('a timing test (@serial) runs without coverage, and then counts by whole files',()=>{
  const pub=path.join(ROOT,'public','__impact_serial__');fs.mkdirSync(pub,{recursive:true});
  fs.writeFileSync(path.join(pub,'index.html'),'<script src="s.js"></script>');
  fs.writeFileSync(path.join(pub,'s.js'),'function ran(){return 1}\nfunction idle(){return 2}\nran();\n');
  const body=`
const http=require('http'),fs=require('fs'),path=require('path');
const srv=http.createServer((q,r)=>fs.readFile(path.join(${JSON.stringify(ROOT+'/public')},q.url.split('?')[0]),(e,d)=>{r.writeHead(e?404:200,{'content-type':q.url.endsWith('.js')?'text/javascript':'text/html'});r.end(d)}));
srv.listen(0,async()=>{const {chromium}=require('playwright');const b=await chromium.launch();const p=await b.newPage();
  await p.goto('http://localhost:'+srv.address().port+'/__impact_serial__/index.html');
  console.log('covered:'+(typeof p.coverage.stopJSCoverage==='function'&&!!p.__ohCov));await b.close();srv.close();});`;
  const T=path.join(ROOT,'scripts','trace');
  const run=(name,head)=>{
    const f=path.join(dir,name);fs.writeFileSync(f,head+body);const out=path.join(dir,name+'.trace');
    const r=spawnSync(process.execPath,[f],{env:Object.assign({},process.env,{TRACE_OUT:out,
      NODE_OPTIONS:`--require ${T}/reads.cjs --require ${T}/coverage.cjs`}),encoding:'utf8',timeout:90000});
    ok(r.status===0,name+': the browser run failed: '+r.stderr);
    return{lines:fs.readFileSync(out,'utf8').split('\n').filter(Boolean),stdout:r.stdout};
  };
  try{
    const {parseTrace}=require('../scripts/run-tests.js');
    const timed=run('timed.js','/* a budget\n   @serial: it times a draw */\n');
    ok(/covered:false/.test(timed.stdout),'the timing test\'s page was covered: '+timed.stdout);
    ok(!timed.lines.some(l=>/^cov\t/.test(l)),'coverage lines in a timing test\'s trace: '+timed.lines.filter(l=>/^cov/.test(l)));
    const tt=parseTrace(timed.lines);
    ok(!tt.fns.complete,'a timing test must not claim complete coverage');
    ok(tt.files.includes('public/__impact_serial__/s.js'),'the served script is still in its trace');
    const deps={'test/timed.test.js':tt.files};
    ok(I.affected('test/timed.test.js',{'public/__impact_serial__/s.js':['idle']},deps,tt.fns),'a change to a function it never ran still picks it: whole files');
    const plain=run('plain.js','/* not timed */\n');
    ok(/covered:true/.test(plain.stdout),'an ordinary test lost its coverage: '+plain.stdout);
    is(parseTrace(plain.lines).fns.fn['public/__impact_serial__/s.js'],['ran'],'an ordinary test still records the functions that ran');
  }finally{fs.rmSync(pub,{recursive:true,force:true})}
});

(async()=>{
  for(const [n,f] of queue){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
  fs.rmSync(dir,{recursive:true,force:true});
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
