/* scripts/ci-select.js — which tests a pull request runs on GitHub.

   What could go wrong for the person: a change that breaks a test lands
   because that test was not picked (the gate is only as safe as its pick),
   or every PR still waits for the whole suite.

   Here against a real git repository with real commits and the real
   scripts/test-impact.js, and an impact map shaped as run-tests.js writes it
   (.git/test-deps.json: test → files read; .git/test-fns.json: test →
   {complete, served, fn:{file:[functions that ran]}}). Expected picks are
   worked out by hand from that map, case by case, below.

     node test/ci-select.test.js */
const {execFileSync}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const {select,mergeMaps,MOST}=require('../scripts/ci-select.js');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ci-select-'));
const ENV=Object.assign({},process.env,{GIT_AUTHOR_NAME:'t',GIT_AUTHOR_EMAIL:'t@t',GIT_COMMITTER_NAME:'t',GIT_COMMITTER_EMAIL:'t@t'});
const git=(...a)=>execFileSync('git',a,{cwd:dir,encoding:'utf8',env:ENV,stdio:['ignore','pipe','pipe']});
const w=(f,s)=>{fs.mkdirSync(path.dirname(path.join(dir,f)),{recursive:true});fs.writeFileSync(path.join(dir,f),s)};
const commit=m=>{git('add','-A');git('commit','-q','-m',m);return git('rev-parse','HEAD').trim()};
git('init','-q','-b','main');

/* The app as the map saw it. */
w('public/js/domain/meso.js','function weeks(n){return n*7}\nfunction sets(n){return n+1}\nconst TABLE=[1,2,3].map(x=>x*2);\n');
w('public/js/domain/food.js','function kcal(g){return g*4}\n');
w('public/js/core/store.js','function save(){}\n');
w('public/index.html','<script src="js/domain/meso.js"></script>\n');
w('docs/notes.md','notes\n');
w('docs/team/owners.md','```owners\nshared      public/js/domain/catalog.js\nany         docs/**\n```\n');
w('public/js/domain/catalog.js','var CAT=[];\n');
w('test/probe.js','module.exports={};\n');
for(const n of ['meso-weeks','meso-sets','food','unit','store'])w('test/'+n+'.test.js','// '+n+'\n');
const M0=commit('map taken here');

/* The map (by hand): meso-weeks ran weeks(), meso-sets ran sets() — both
   only served meso.js in a browser, coverage complete; food read food.js
   whole (node require); unit reads nothing of the app; store read store.js.
   test/new.test.js does not exist yet, so it has no trace. */
const cov=fn=>({complete:true,served:['public/js/domain/meso.js'],fn:{'public/js/domain/meso.js':fn}});
const map={sha:M0,
  deps:{'test/meso-weeks.test.js':['public/js/domain/meso.js','public/index.html','test/meso-weeks.test.js'],
        'test/meso-sets.test.js':['public/js/domain/meso.js','public/index.html','test/meso-sets.test.js'],
        'test/food.test.js':['public/js/domain/food.js','test/food.test.js'],
        'test/unit.test.js':['test/unit.test.js'],
        'test/store.test.js':['public/js/core/store.js','test/store.test.js']},
  fns:{'test/meso-weeks.test.js':cov(['weeks']),'test/meso-sets.test.js':cov(['sets'])}};
const TESTS=()=>fs.readdirSync(path.join(dir,'test')).filter(f=>f.endsWith('.test.js')).map(f=>'test/'+f).sort();
const pick=(head,m)=>select({git,tests:TESTS(),map:m===undefined?map:m,head,root:dir});

/* Each case on its own branch from M0. */
function branch(name,edits){git('checkout','-q','-B',name,M0);edits();return commit(name)}

t('no impact map yet: the whole suite',()=>{
  const r=pick('HEAD',null);is(r.mode,'full');is(r.files,TESTS());
});
t('a map from a commit this one does not descend from: the whole suite',()=>{
  git('checkout','-q','--orphan','other');w('x','x');const o=commit('unrelated');
  git('checkout','-q','main');
  const r=pick(M0,Object.assign({},map,{sha:o}));is(r.mode,'full');ok(/not an ancestor/.test(r.reason),r.reason);
});
t('docs only: no test reads them, nothing runs',()=>{
  const h=branch('docs',()=>w('docs/notes.md','more notes\n'));
  const r=pick(h);is(r.mode,'none');is(r.files,[]);
});
t('one function changed: only the test that ran it',()=>{
  const h=branch('weeks',()=>w('public/js/domain/meso.js','function weeks(n){return n*7+0}\nfunction sets(n){return n+1}\nconst TABLE=[1,2,3].map(x=>x*2);\n'));
  is(pick(h).files,['test/meso-weeks.test.js']);
});
t('a top-level statement that runs at load: every test that served the file',()=>{
  const h=branch('table',()=>w('public/js/domain/meso.js','function weeks(n){return n*7}\nfunction sets(n){return n+1}\nconst TABLE=[1,2,3,4].map(x=>x*2);\n'));
  is(pick(h).files,['test/meso-sets.test.js','test/meso-weeks.test.js']);
});
t('a file read whole by node: the test that read it',()=>{
  const h=branch('food',()=>w('public/js/domain/food.js','function kcal(g){return g*4.0}\n'));
  is(pick(h).files,['test/food.test.js']);
});
t('a changed test runs, and a new test with no trace runs',()=>{
  const h=branch('tests',()=>{w('test/unit.test.js','// unit, changed\n');w('test/new.test.js','// new\n')});
  is(pick(h).files,['test/new.test.js','test/unit.test.js']);
});
t('main moved since the map: its commits count as change too, not only the PR',()=>{
  git('checkout','-q','-B','mainlater',M0);
  w('public/js/domain/food.js','function kcal(g){return g*9}\n');commit('main, after the map');
  w('docs/notes.md','pr\n');const h=commit('the PR: docs only');
  is(pick(h).files,['test/food.test.js'],'the food change on main since the map is still unproven at this commit');
});
for(const [what,f,s] of [
  ['shared core (public/js/core)','public/js/core/store.js','function save(){1}\n'],
  ['the app page (index.html)','public/index.html','<script src="js/domain/meso.js"></script>\n<!-- -->\n'],
  ['a file every zone edits (owners.md: shared)','public/js/domain/catalog.js','var CAT=[1];\n'],
  ['a test helper (test/probe.js)','test/probe.js','module.exports={a:1};\n'],
  ['the workflow itself','.github/workflows/ci.yml','name: ci\n'],
  ['the worker','worker/index.js','export default {}\n'],
]){
  t('changing '+what+' runs the whole suite',()=>{
    const h=branch('full-'+f.replace(/\W/g,'_'),()=>w(f,s));
    const r=pick(h);is(r.mode,'full',r.reason);is(r.files,TESTS());ok(r.reason.includes(f),r.reason);
  });
}
t('when most of the suite is picked anyway, all of it runs',()=>{
  const h=branch('most',()=>{w('public/js/domain/meso.js','function weeks(n){return 1}\nfunction sets(n){return 2}\nconst TABLE=[];\n');w('public/js/domain/food.js','function kcal(){return 0}\n')});
  const r=pick(h);ok(3/5>MOST,'case sized for MOST');is(r.mode,'full',r.reason);
});
t('shards merge into one map: each traced only its own tests',()=>{
  is(mergeMaps([{deps:{a:[1]},fns:{a:{}}},{deps:{b:[2]},fns:{}}]),{deps:{a:[1],b:[2]},fns:{a:{}}});
});

fs.rmSync(dir,{recursive:true,force:true});
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
