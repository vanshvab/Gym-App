/* scripts/ci-select.js — which tests a pull request runs on GitHub.

   What could go wrong for the person: a change that breaks a test lands
   because that test was not picked (the gate is only as safe as its pick),
   or every PR still waits for the whole suite — as 155 of 158 did in the
   three days to 28 Dec, because a text, a style or a line of index.html in
   the change, or anything of the kind on main since the map, meant all of it.

   Here against a real git repository with real commits and the real
   scripts/test-impact.js, and an impact map shaped as run-tests.js writes it
   (.git/test-deps.json: test → files read; .git/test-fns.json: test →
   {complete, served, fn:{file:[functions that ran]}}). Expected picks are
   worked out by hand from that map, case by case, below.

     node test/ci-select.test.js */
const {execFileSync}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const {select,knownTimes,mergeMaps,isNote,MOST,always}=require('../scripts/ci-select.js');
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
w('docs/guide.md','guide\n');
w('CLAUDE.md','rules\n');
w('docs/redesign/ia-check.js','// a script kept beside the notes\n');
w('docs/team/owners.md','```owners\nshared      public/js/domain/catalog.js\nany         docs/**\n```\n');
w('public/js/domain/catalog.js','var CAT=[];\n');
w('test/probe.js','module.exports={};\n');
for(const n of ['meso-weeks','meso-sets','food','unit','store'])w('test/'+n+'.test.js','// '+n+'\n');
const M0=commit('map taken here');

/* The map (by hand): meso-weeks ran weeks(), meso-sets ran sets() — both
   only served meso.js in a browser, coverage complete, and read index.html
   themselves; meso-weeks boots through test/probe.js; food read food.js
   whole (node require); unit reads nothing of the app; store read store.js.
   test/new.test.js does not exist yet, so it has no trace. Two tests read a
   note: unit reads docs/guide.md, store reads CLAUDE.md. */
const cov=fn=>({complete:true,served:['public/js/domain/meso.js'],fn:{'public/js/domain/meso.js':fn}});
const map={sha:M0,
  deps:{'test/meso-weeks.test.js':['public/js/domain/meso.js','public/index.html','test/meso-weeks.test.js','test/probe.js'],
        'test/meso-sets.test.js':['public/js/domain/meso.js','public/index.html','test/meso-sets.test.js'],
        'test/food.test.js':['public/js/domain/food.js','test/food.test.js'],
        'test/unit.test.js':['docs/guide.md','test/unit.test.js'],
        'test/store.test.js':['CLAUDE.md','public/js/core/store.js','test/store.test.js']},
  fns:{'test/meso-weeks.test.js':cov(['weeks']),'test/meso-sets.test.js':cov(['sets'])}};
const TESTS=()=>fs.readdirSync(path.join(dir,'test')).filter(f=>f.endsWith('.test.js')).map(f=>'test/'+f).sort();
const pick=(head,m,base)=>select({git,tests:TESTS(),map:m===undefined?map:m,head,base,root:dir});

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
/* The PR's own change (--base: the main it merges into). PRs #25 #28 #33 #35
   #37 (14 Dec) changed only docs and still ran the whole suite: main had no
   green full run, so the map stayed old and every PR inherited main's code
   changes since it. */
function onDrift(name,mainEdit,prEdit){
  git('checkout','-q','-B',name,M0);mainEdit();const base=commit('main, after the map');
  prEdit();return{base,head:commit('the PR')};
}
const foodOnMain=()=>w('public/js/domain/food.js','function kcal(g){return g*9}\n');
t('a docs-only PR on a main that moved since the map: no test, ci green with no shard',()=>{
  const {base,head}=onDrift('pr-docs',()=>{foodOnMain();w('public/js/core/store.js','function save(){2}\n')},()=>{w('docs/notes.md','pr\n');w('claude/handoff/x.md','new\n')});
  is(pick(head).files,['test/food.test.js','test/store.test.js'],'without --base everything since the map is the change');
  const r=pick(head,undefined,base);is(r.mode,'none',r.reason);is(r.files,[]);is(r.changed.sort(),['claude/handoff/x.md','docs/notes.md']);
});
t('a PR changing a note a test reads (its trace): that test runs, and only it',()=>{
  const {base,head}=onDrift('pr-guide',foodOnMain,()=>w('docs/guide.md','guide, edited\n'));
  const r=pick(head,undefined,base);is(r.mode,'some',r.reason);is(r.files,['test/unit.test.js']);
});
t('CLAUDE.md read by a test is not a free note: the test that read it runs',()=>{
  const {base,head}=onDrift('pr-claude',foodOnMain,()=>w('CLAUDE.md','rules, edited\n'));
  is(pick(head,undefined,base).files,['test/store.test.js']);
});
t('a test new on main since the map, naming the note in its source, runs',()=>{
  const {base,head}=onDrift('pr-newreader',()=>w('test/notes-reader.test.js',"const f=path.join(ROOT,'docs','notes.md')\n"),()=>w('docs/notes.md','pr\n'));
  is(pick(head,undefined,base).files,['test/notes-reader.test.js']);
  const quoted=onDrift('pr-newreader2',()=>w('test/notes-reader.test.js',"fs.readFileSync(path.join(R,'docs','team','x.md'))\n"),()=>w('docs/team/x.md','pr\n'));
  is(pick(quoted.head,undefined,quoted.base).files,['test/notes-reader.test.js'],'named by its quoted parts');
});
/* A pull request is tested for its own change (28 Dec). Until then main's
   commits since the map counted too, and with a merge every half hour that
   was always a text or a style: every PR ran everything. Main's commits are
   main's to test — its own full run after each merge. */
const weeksChanged='function weeks(n){return n*7+0}\nfunction sets(n){return n+1}\nconst TABLE=[1,2,3].map(x=>x*2);\n';
t('a PR with code in it runs what ITS change reaches, not what main changed since the map',()=>{
  const {base,head}=onDrift('pr-code',foodOnMain,()=>{w('docs/notes.md','pr\n');w('public/js/domain/meso.js',weeksChanged)});
  const r=pick(head,undefined,base);is(r.files,['test/meso-weeks.test.js'],r.reason);is(r.changed.sort(),['docs/notes.md','public/js/domain/meso.js']);
});
/* The map is older than main. meso-sets ran sets() and not weeks() when it was
   drawn; since then main made sets() call weeks(). A change to weeks() now
   reaches meso-sets, and its trace cannot say so — main's new line can. */
t('main made a function call what this PR changes: the tests that ran that function run too',()=>{
  const {base,head}=onDrift('pr-bridge',()=>w('public/js/domain/meso.js','function weeks(n){return n*7}\nfunction sets(n){return weeks(n)+1}\nconst TABLE=[1,2,3].map(x=>x*2);\n'),
    ()=>w('public/js/domain/meso.js','function weeks(n){return n*7+0}\nfunction sets(n){return weeks(n)+1}\nconst TABLE=[1,2,3].map(x=>x*2);\n'));
  is(pick(head,undefined,base).files,['test/meso-sets.test.js','test/meso-weeks.test.js']);
});
t('a test main changed since the map runs: its trace is of the test it was',()=>{
  const {base,head}=onDrift('pr-staletest',()=>w('test/food.test.js','// food, now about something else\n'),()=>w('public/js/domain/meso.js',weeksChanged));
  is(pick(head,undefined,base).files,['test/food.test.js','test/meso-weeks.test.js']);
});
t('the test machinery changed on main since the map: the whole suite until main draws a new one',()=>{
  const {base,head}=onDrift('pr-machinery',()=>w('scripts/run-tests.js','// runs them another way\n'),()=>w('public/js/domain/meso.js',weeksChanged));
  const r=pick(head,undefined,base);is(r.mode,'full',r.reason);ok(/since the impact map/.test(r.reason),r.reason);
});
t('code that no test reads or runs: no test, and it says so',()=>{
  const {base,head}=onDrift('pr-unread',foodOnMain,()=>w('public/js/domain/unused.js','function nobody(){}\n'));
  const r=pick(head,undefined,base);is(r.mode,'none',r.reason);is(r.files,[]);
});
/* The net under the pick (scripts/ci-always.txt): run by every PR with code in it, not by notes. */
t('the tests every pull request runs are in every pick of code, and in none of notes',()=>{
  git('checkout','-q','-B','with-always',M0);
  w('scripts/ci-always.txt','# the net\n@scripts/preflight-tests.txt\ntest/unit.test.js   # a sweep\ntest/gone.test.js\n');w('scripts/preflight-tests.txt','# guards\ntest/store.test.js\n');
  const base=commit('main with the list');
  is(always(dir),['test/store.test.js','test/unit.test.js','test/gone.test.js'],'the list, the file it points at opened');
  w('public/js/domain/meso.js',weeksChanged);const code=commit('code');
  const at=Object.assign({},map,{sha:base});            // the map drawn on that main
  const r=select({git,tests:TESTS(),map:at,head:code,base,root:dir});
  is(r.files,['test/meso-weeks.test.js','test/store.test.js','test/unit.test.js'],'a listed test that does not exist is not run');
  ok(/1 of 5 tests could see the change, and the 2 every pull request runs/.test(r.reason),r.reason);
  git('checkout','-q','-B','with-always-notes',base);w('docs/notes.md','pr\n');const notes=commit('notes');
  is(select({git,tests:TESTS(),map:at,head:notes,base,root:dir}).mode,'none');
});
t('a script kept under docs/ is code, not a note',()=>{
  ok(!isNote('docs/redesign/ia-check.js')&&!isNote('docs/x.json')&&isNote('docs/x.md')&&isNote('CLAUDE.md')&&isNote('claude/handoff/a.md'),'isNote');
  const {base,head}=onDrift('pr-docjs',foodOnMain,()=>w('docs/redesign/ia-check.js','// edited\n'));
  const notes=onDrift('pr-docmd',foodOnMain,()=>w('docs/redesign/ia.md','edited\n'));
  ok(/only notes changed/.test(pick(notes.head,undefined,notes.base).reason),'a note beside it goes the notes\' way');
  ok(!/only notes changed/.test(pick(head,undefined,base).reason),'the script goes the code\'s way: '+pick(head,undefined,base).reason);
});
t('a note in a folder every test leans on (.github/) runs the whole suite',()=>{
  const {base,head}=onDrift('pr-ghmd',foodOnMain,()=>w('.github/README.md','x\n'));
  is(pick(head,undefined,base).mode,'full');
});
/* The app's shared files are followed like any other (28 Dec). Each of these
   meant the whole suite until then; what each now picks is read off the map
   above by hand. */
for(const [what,f,s,want] of [
  ['shared core (public/js/core): the test that read it','public/js/core/store.js','function save(){1}\n',['test/store.test.js']],
  ['markup of the app page: every test that loads the page','public/index.html','<script src="js/domain/meso.js"></script>\n<!-- -->\n',['test/meso-sets.test.js','test/meso-weeks.test.js']],
  ['a test helper: the tests that boot through it','test/probe.js','module.exports={a:1};\n',['test/meso-weeks.test.js']],
  ['a table nothing reads: no test','public/js/domain/catalog.js','var CAT=[1];\n',[]],
  ['a new worker file no test loads: no test','worker/index.js','export default {}\n',[]],
]){
  t('changing '+what,()=>{
    const h=branch('was-full-'+f.replace(/\W/g,'_'),()=>w(f,s));
    const r=pick(h);is(r.files,want,r.reason);is(r.mode,want.length?'some':'none');
  });
}
for(const [what,f,s] of [
  ['the workflow itself','.github/workflows/ci.yml','name: ci\n'],
  ['the runner (scripts/run-tests.js)','scripts/run-tests.js','// runs them\n'],
  ['the pick itself (scripts/ci-select.js)','scripts/ci-select.js','// picks them\n'],
  ['the tracer (scripts/trace/)','scripts/trace/reads.cjs','// traces them\n'],
]){
  t('changing '+what+' runs the whole suite',()=>{
    const h=branch('full-'+f.replace(/\W/g,'_'),()=>w(f,s));
    const r=pick(h);is(r.mode,'full',r.reason);is(r.files,TESTS());ok(r.reason.includes(f),r.reason);
  });
}
t('when the pick is nearly the whole suite, it is called the whole suite',()=>{
  const h=branch('most',()=>{w('public/js/domain/meso.js','function weeks(n){return 1}\nfunction sets(n){return 2}\nconst TABLE=[1,2,3].map(x=>x*2);\n');
    w('public/js/domain/food.js','function kcal(){return 0}\n');w('public/js/core/store.js','function save(){3}\n');w('docs/guide.md','guide, edited\n')});
  const r=pick(h);ok(5/5>MOST&&4/5<=MOST,'case sized for MOST');is(r.mode,'full',r.reason);
});

/* A text, a style and a table — in four pull requests of five (27 Dec), and
   each used to mean the whole suite because every page loads all of them.
   A small app with two screens, in its own repository:
     the food screen  viewFood()  writes class fd-card, reads the text food.title and the table KCAL
     the plan screen  viewPlan()  writes class pl-card and pl-<kind>, reads the text plan.title and plan.kind.<kind>
   and four tests: food-screen ran viewFood(), plan-screen ran viewPlan() (both
   only loaded the page, the scripts and the strings), strings-check reads
   the strings files itself, and look-check (a test that only loaded the app
   and ran neither) asks the page for .pl-card in its own source. */
(()=>{
  const dir2=fs.mkdtempSync(path.join(os.tmpdir(),'ci-select-app-'));
  const g=(...a)=>execFileSync('git',a,{cwd:dir2,encoding:'utf8',env:ENV,stdio:['ignore','pipe','pipe']});
  const w2=(f,s)=>{fs.mkdirSync(path.dirname(path.join(dir2,f)),{recursive:true});fs.writeFileSync(path.join(dir2,f),s)};
  const commit2=m=>{g('add','-A');g('commit','-q','-m',m);return g('rev-parse','HEAD').trim()};
  g('init','-q','-b','main');
  const PAGE=css=>'<!doctype html>\n<style>\n'+css+'</style>\n<div id="view"></div>\n<script src="js/core/lang.js"></script>\n<script src="js/data/strings/food.js"></script>\n<script src="js/data/strings/plan.js"></script>\n<script src="js/ui/food.js"></script>\n<script src="js/ui/plan.js"></script>\n';
  const CSS=':root{--gap:8px}\n.fd-card{padding:var(--gap)}\n.pl-card{padding:4px}\n.pl-run{color:red}\n@media (min-width:900px){\n.fd-card{padding:12px}\n}\n';
  const FOOD_S="strings('food',{\n  title:['Food','Їжа'],\n  empty:['Nothing yet','Ще нічого'],\n});\n";
  const PLAN_S="strings('plan',{\n  title:['Plan','План'],\n  'kind.run':['Run','Біг'],\n  'kind.bike':['Ride','Вело'],\n});\n";
  const FOOD_J="const KCAL={p:4,c:4,f:9};\nfunction viewFood(){\n  return'<div class=\"fd-card\">'+t('food.title')+KCAL.p+'</div>';\n}\n";
  const PLAN_J="function viewPlan(kind){\n  return'<div class=\"pl-card pl-'+kind+'\">'+t('plan.title')+t('plan.kind.'+kind)+'</div>';\n}\n";
  w2('public/index.html',PAGE(CSS));w2('public/js/core/lang.js','const STR={};\nfunction strings(a,o){for(const k in o)STR[a+\'.\'+k]=o[k]}\nfunction t(k){return STR[k][0]}\n');
  w2('public/js/data/strings/food.js',FOOD_S);w2('public/js/data/strings/plan.js',PLAN_S);
  w2('public/js/ui/food.js',FOOD_J);w2('public/js/ui/plan.js',PLAN_J);
  w2('test/food-screen.test.js','// draws the food screen\n');w2('test/plan-screen.test.js','// draws the plan screen\n');
  w2('test/strings-check.test.js','// reads every strings file\n');w2('test/look-check.test.js',"// page.$('.pl-card')\n");
  const M=commit2('map taken here');
  const APP=['public/index.html','public/js/core/lang.js','public/js/data/strings/food.js','public/js/data/strings/plan.js','public/js/ui/food.js','public/js/ui/plan.js'];
  /* every script the page loaded is in the coverage, marked "(loaded)" (scripts/trace/coverage.cjs), with the functions that ran */
  const ran=fn=>{const all={};APP.filter(f=>/\.js$/.test(f)).forEach(f=>all[f]=['(loaded)'].concat(f.endsWith('lang.js')?['strings','t']:fn[f]||[]));return{complete:true,served:APP,fn:all}};
  const map2={sha:M,
    deps:{'test/food-screen.test.js':APP.concat('test/food-screen.test.js'),'test/plan-screen.test.js':APP.concat('test/plan-screen.test.js'),
          'test/look-check.test.js':APP.concat('test/look-check.test.js'),
          'test/strings-check.test.js':['public/js/data/strings/','public/js/data/strings/food.js','public/js/data/strings/plan.js','test/strings-check.test.js']},
    fns:{'test/food-screen.test.js':ran({'public/js/ui/food.js':['viewFood']}),'test/plan-screen.test.js':ran({'public/js/ui/plan.js':['viewPlan']}),
         'test/look-check.test.js':ran({})}};
  const T2=['test/food-screen.test.js','test/look-check.test.js','test/plan-screen.test.js','test/strings-check.test.js'];
  const on=(name,edits)=>{g('checkout','-q','-B',name,M);edits();const head=commit2(name);return select({git:g,tests:T2,map:map2,head,base:M,root:dir2})};
  const F='test/food-screen.test.js',P='test/plan-screen.test.js',S='test/strings-check.test.js',L='test/look-check.test.js';

  t('a text reworded: the screen that shows it and the test that reads the strings, not the other screen',()=>{
    const r=on('text',()=>w2('public/js/data/strings/food.js',FOOD_S.replace("'Food'","'Food diary'")));
    is(r.files,[F,S],r.reason+' '+r.why);
  });
  t('a text whose key is glued together (\'plan.kind.\'+kind): the function that glues it',()=>{
    const r=on('text-glued',()=>w2('public/js/data/strings/plan.js',PLAN_S.replace("'Ride'","'Bike ride'")));
    is(r.files,[P,S],r.reason+' '+r.why);
  });
  t('a text nothing shows yet: only the test that reads the strings',()=>{
    const r=on('text-new',()=>w2('public/js/data/strings/food.js',FOOD_S.replace("});","  later:['Later','Пізніше'],\n});")));
    is(r.files,[S],r.reason+' '+r.why);
  });
  t('a new text with the line that shows it: the screen it is shown on',()=>{
    const r=on('text-used',()=>{w2('public/js/data/strings/plan.js',PLAN_S.replace("});","  hint:['Tap a day','Торкнись дня'],\n});"));
      w2('public/js/ui/plan.js',PLAN_J.replace("+'</div>'","+t('plan.hint')+'</div>'"))});
    is(r.files,[P,S],r.reason+' '+r.why);
  });
  t('a style rule: the screen that writes its class, and the test that looks for it',()=>{
    const r=on('css',()=>w2('public/index.html',PAGE(CSS.replace('.pl-card{padding:4px}','.pl-card{padding:6px}'))));
    is(r.files,[L,P],r.reason+' '+r.why);
  });
  t('a rule for a class put together at run time (pl-run from \'pl-\'+kind): the function that glues it',()=>{
    const r=on('css-glued',()=>w2('public/index.html',PAGE(CSS.replace('.pl-run{color:red}','.pl-run{color:blue}'))));
    is(r.files,[P],r.reason+' '+r.why);
  });
  /* 28 Dec, the last 60 merges replayed: `.pp-read .d`, `.pp-per.b` and their
     like took every test, because the tests were collected for each class of
     the selector and the words "a", "b", "d" stand in 850 test files; and
     `.pp .k-headc` was followed by k-headc, which one function writes — the
     kit's header, run by 350 tests — and not by pp, written by ten functions
     that 100 tests ran. */
  t('a rule that needs two classes: the tests of the one it is followed by, not of both',()=>{
    const r=on('css-two',()=>w2('public/index.html',PAGE(CSS+'.fd-card .pl-card{margin:0}\n')));
    is(r.files,[F],'an element is under .fd-card only where viewFood drew it; look-check names pl-card but never ran viewFood: '+r.reason+' '+r.why);
  });
  t('of two classes the rule is followed by the one fewer tests ran the writers of',()=>{
    const busy=JSON.parse(JSON.stringify(map2));
    busy.fns[L].fn['public/js/ui/food.js'].push('viewFood');busy.fns[S]=ran({'public/js/ui/food.js':['viewFood']});
    busy.deps[S]=APP.concat(S);
    g('checkout','-q','-B','css-reach',M);w2('public/index.html',PAGE(CSS+'.fd-card .pl-card{margin:0}\n'));const head=commit2('css-reach');
    const r=select({git:g,tests:T2,map:busy,head,base:M,root:dir2});
    is(r.files,[L,P],'viewFood was run by three tests, viewPlan by one: followed by pl-card (and the test that names it): '+r.reason+' '+r.why);
  });
  t('a rule inside @media: still the screen that writes its class',()=>{
    const r=on('css-media',()=>w2('public/index.html',PAGE(CSS.replace('.fd-card{padding:12px}','.fd-card{padding:16px}'))));
    is(r.files,[F],r.reason+' '+r.why);
  });
  t('a rule for a class nothing writes: it is on no element, no test',()=>{
    const r=on('css-dead',()=>w2('public/index.html',PAGE(CSS+'.zz-later{margin:0}\n')));
    is(r.files,[],r.reason+' '+r.why);is(r.mode,'none');
  });
  t('a token every screen inherits (:root): every test that loads the page, and it says why',()=>{
    const r=on('css-root',()=>w2('public/index.html',PAGE(CSS.replace('--gap:8px','--gap:10px'))));
    is(r.files,[F,L,P],r.reason);ok(r.why.some(x=>/:root/.test(x)&&/no class or id/.test(x)),'why: '+r.why);
  });
  t('a line of the page\'s markup: every test that loads the page',()=>{
    const r=on('markup',()=>w2('public/index.html',PAGE(CSS).replace('<div id="view"></div>','<div id="view" class="x"></div>')));
    is(r.files,[F,L,P],r.reason);
  });
  t('a script added to the page: the new file\'s own business, no test by itself',()=>{
    const r=on('script-line',()=>{w2('public/index.html',PAGE(CSS)+'<script src="js/ui/new.js"></script>\n');w2('public/js/ui/new.js','function viewNew(){}\n')});
    is(r.files,[],r.reason+' '+r.why);
  });
  t('a script taken off the page: every test that loads the page',()=>{
    const r=on('script-gone',()=>w2('public/index.html',PAGE(CSS).replace('<script src="js/ui/plan.js"></script>\n','')));
    is(r.files,[F,L,P],r.reason);
  });
  t('a table: the function that reads it',()=>{
    const r=on('table',()=>w2('public/js/ui/food.js',FOOD_J.replace('f:9','f:9.3')));
    is(r.files,[F],r.reason+' '+r.why);
  });
  t('code that runs when the script loads: every test that loads it, and it says why',()=>{
    const r=on('at-load',()=>w2('public/js/ui/food.js',FOOD_J+"document.title=viewFood();\n"));
    is(r.files,[F,L,P],r.reason);ok(r.why.some(x=>/runs at load/.test(x)),'why: '+r.why);
  });
  fs.rmSync(dir2,{recursive:true,force:true});
})();

t('shards merge into one map: each traced only its own tests',()=>{
  is(mergeMaps([{deps:{a:[1]},fns:{a:{}}},{deps:{b:[2]},fns:{}}]),{deps:{a:[1],b:[2]},fns:{a:{}}});
  /* the timings travel with the traces: each shard's own tests only */
  is(mergeMaps([{deps:{a:[1]},fns:{},durations:{a:1200.4}},{deps:{b:[2]},fns:{},durations:{b:800,c:0}}]).durations,{a:1200,b:800});
});

/* PR #701, 28 Dec: the split knew from main that a11y-lint takes 470 s, its
   time limit still came from the 271 s committed weeks of growth before. */
t('a test\'s time limit is worked out from main\'s last measured time, never less than the committed weight',()=>{
  const A='test/a11y-lint.test.js',Q='test/quick.test.js',N='test/new.test.js';
  is(knownTimes([A,Q,N],{[A]:469902,[Q]:90,'test/other.test.js':5},{[A]:271095,[Q]:4000}),{[A]:469902,[Q]:4000},'the larger of the two; a test nobody timed has none');
  is(knownTimes([A],null,{[A]:271095}),{[A]:271095},'no map yet: the committed weights');
});
t('the workflow hands each shard the known times of its files',()=>{
  const y=fs.readFileSync(path.join(__dirname,'..','.github','workflows','ci.yml'),'utf8');
  ok(/^      known: \$\{\{ steps\.pick\.outputs\.known \}\}$/m.test(y),'the plan job passes them on');
  ok(/^          KNOWN: \$\{\{ needs\.plan\.outputs\.known \}\}$/m.test(y)&&/KNOWN_TIMES=\$\(jq [^\n]*<<<"\$KNOWN"\); export KNOWN_TIMES\n[\s\S]*scripts\/ci-run-shard\.sh "\$\{files/.test(y),'the shard step gives them to ci-run-shard.sh');
});

fs.rmSync(dir,{recursive:true,force:true});
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
