/* scripts/run-tests.js decides two things a push relies on: whether a test
   passed, and — after another session's push arrives — which tests could see
   a difference and must run again. A wrong "skip" ships an untested tree;
   a wrong "passed" ships a broken one. */
const {affected,verdict,failReport,FAIL_TAIL,keepTrace}=require('../scripts/run-tests.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* Shaped like a real trace (test/worker-security.test.js and a browser test). */
const DEPS={
  'test/worker-security.test.js':['schema.sql','test/worker-harness.js','test/worker-security.test.js','worker/index.js','worker/input.js'],
  'test/swipe-row.test.js':['public/index.html','public/js/ui/kit.js','public/sw.js','test/swipe-row.test.js'],
  'test/globals.test.js':['public/js/core/','public/js/core/store.js','test/globals.test.js'],
};

t('a test re-runs when a file it read changed',()=>{
  is(affected('test/worker-security.test.js',['worker/index.js'],DEPS),true);
  is(affected('test/swipe-row.test.js',['public/js/ui/kit.js','README.md'],DEPS),true);
});
t('and not when nothing it read changed',()=>{
  is(affected('test/worker-security.test.js',['public/js/ui/kit.js','docs/legal-questions.md'],DEPS),false);
  is(affected('test/swipe-row.test.js',['worker/index.js','schema.sql'],DEPS),false);
});
t('a new or removed file in a directory it listed counts as a change',()=>{
  is(affected('test/globals.test.js',['public/js/core/new-thing.js'],DEPS),true);
  is(affected('test/globals.test.js',['public/js/core/deeper/x.js'],DEPS),false,'a listing is one level deep; a walk records each level');
});
t('the test itself changing, or a test never traced, always runs',()=>{
  is(affected('test/swipe-row.test.js',['test/swipe-row.test.js'],DEPS),true);
  is(affected('test/brand-new.test.js',['README.md'],DEPS),true);
});
/* 28 Dec: the impact map is drawn from red runs on main too (a red main used
   to leave every pull request with no map, so with the whole suite). A test
   that failed there stopped early: here one that died on its second line had
   read only its harness. Keeping that as its trace would leave it out of a
   change to worker/index.js, which it does read when it runs to the end. */
t('a test that failed keeps no trace, so it is picked for every change until it is green',()=>{
  const deps={'test/worker-security.test.js':DEPS['test/worker-security.test.js'].slice()},fns={'test/worker-security.test.js':{fn:{}}};
  keepTrace(deps,fns,'test/worker-security.test.js',false,{files:['test/worker-harness.js'],fns:{fn:{}}},[]);
  is(deps,{},'the short trace of a failed run was kept');is(fns,{});
  is(affected('test/worker-security.test.js',['README.md'],deps),true,'a red test with no trace is run');
  keepTrace(deps,fns,'test/worker-security.test.js',true,{files:['worker/index.js','test/worker-harness.js'],fns:{fn:{'worker/index.js':['route']}}},['schema.sql']);
  is(deps['test/worker-security.test.js'],['schema.sql','test/worker-harness.js','test/worker-security.test.js','worker/index.js'],'a passing run: what it read, what its source names, and itself');
  is(fns['test/worker-security.test.js'].fn['worker/index.js'],['route']);
});
t('a test passes only on a "0 failed" summary',()=>{
  is(verdict('PASS a\nPASS b\n\n2 passed, 0 failed\n').ok,true);
  is(verdict('PASS a\nFAIL b: x\n\n1 passed, 1 failed\n').ok,false);
  is(verdict('TypeError: boom\n    at x.js:1\n').ok,false,'a crash with no summary');
  is(verdict('SKIP playwright is not installed\n').ok,false,'a skipped browser test is not a pass');
  is(verdict('3 passed, 0 failed\n(timed out after 240 s)\n').ok,true,'the summary is what counts, the timeout kill comes after it');
});

t('after a rebase only a test reading BOTH changes runs again',()=>{
  /* What arrived touched the Worker; this commit touched the kit. The Worker
     test does not read the kit, so main already passed it as it is; the
     browser test does not read the Worker, so this checkout already passed it. */
  const both=(t,a,m)=>affected(t,a,DEPS)&&affected(t,m,DEPS);
  is(both('test/worker-security.test.js',['worker/index.js'],['public/js/ui/kit.js']),false);
  is(both('test/swipe-row.test.js',['worker/index.js'],['public/js/ui/kit.js']),false);
  is(both('test/swipe-row.test.js',['public/index.html'],['public/js/ui/kit.js']),true,'a test that reads both runs');
});

/* The red on PR #71 (test/food-entry-edit.test.js, shard 5/6) printed only
   "page.tap: Timeout 30000ms exceeded": the call log under it, which names the
   element Playwright waited for, was filtered away. The lines here are the
   shape Playwright prints for such a timeout. */
const PW_TIMEOUT=['PASS opens the day','FAIL edits an entry: page.tap: Timeout 30000ms exceeded.','Call log:',
  "  - waiting for locator('#fdEdit .save')",
  '    - locator resolved to <button class="save">Save</button>',
  '  - attempting tap action',
  '    - <div id="scrim">…</div> intercepts pointer events',
  '','1 passed, 1 failed',''].join('\n');
t('a red test shows the call log Playwright printed under its timeout',()=>{
  const rep=failReport({file:'test/food-entry-edit.test.js',line:'1 passed, 1 failed',out:PW_TIMEOUT});
  for(const l of ["waiting for locator('#fdEdit .save')",'<div id="scrim">…</div> intercepts pointer events','attempting tap action','Call log:'])
    is(rep.includes(l),true,'missing from the report: '+l);
  is(rep.split('\n')[0],'FAILED test/food-entry-edit.test.js | 1 passed, 1 failed','the FAILED line ci-run-shard.sh reads is first and unchanged');
});
t('no line of a test\'s output can pass for the runner\'s own FAILED or summary line',()=>{
  const out='FAILED something else\n3 test files, 3 passed, 0 failed\n1 passed, 1 failed';
  const rep=failReport({file:'test/x.test.js',line:'1 passed, 1 failed',out}).split('\n');
  is(rep.filter(l=>/^FAILED /.test(l)).length,1);
  is(rep.filter(l=>/^[0-9]+ test files, [0-9]+ passed, [0-9]+ failed/.test(l)).length,0);
});
t('a long output keeps its last lines whole and says how many came before',()=>{
  const out=Array.from({length:FAIL_TAIL+50},(_,i)=>'line '+(i+1)).join('\n');
  const rep=failReport({file:'test/x.test.js',line:'(no summary line)',out}).split('\n');
  is(rep.length,1+1+FAIL_TAIL,'FAILED line, the note, then the tail');
  is(rep[1],'    (50 earlier lines not shown)');
  is(rep[2],'    line 51');is(rep[rep.length-1],'    line '+(FAIL_TAIL+50));
});
t('on GitHub the output folds under the FAILED line',()=>{
  const rep=failReport({file:'test/x.test.js',line:'0 passed, 1 failed',out:'FAIL a: b\n0 passed, 1 failed'},true).split('\n');
  is([rep[0],rep[1],rep[rep.length-1]],['FAILED test/x.test.js | 0 passed, 1 failed','::group::output of test/x.test.js','::endgroup::']);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
