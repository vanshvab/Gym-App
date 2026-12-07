/* scripts/run-tests.js decides two things a push relies on: whether a test
   passed, and — after another session's push arrives — which tests could see
   a difference and must run again. A wrong "skip" ships an untested tree;
   a wrong "passed" ships a broken one. */
const {affected,verdict}=require('../scripts/run-tests.js');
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

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
