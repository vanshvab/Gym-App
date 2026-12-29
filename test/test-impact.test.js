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
/* A page the trace must see has to be served from inside the repo, but never from public/: other tests on the same
   machine walk public/ and one met such a folder as it was deleted (location.test.js, ENOENT on
   public/__impact_serial__/index.html, PR 757, 29 Dec). .impact-tmp/ is ignored by git and walked by nobody; each run
   takes a folder of its own. */
const impactDir=n=>{const d=path.join(ROOT,'.impact-tmp');fs.mkdirSync(d,{recursive:true});return fs.mkdtempSync(path.join(d,n+'-'))};
const rel=f=>path.relative(ROOT,f).split(path.sep).join('/');
const GENV=Object.assign({},process.env,{GIT_AUTHOR_NAME:'t',GIT_AUTHOR_EMAIL:'t@t',GIT_COMMITTER_NAME:'t',GIT_COMMITTER_EMAIL:'t@t',
  GIT_CONFIG_COUNT:'1',GIT_CONFIG_KEY_0:'commit.gpgsign',GIT_CONFIG_VALUE_0:'false'});
const git=(...a)=>execFileSync('git',a,{cwd:dir,encoding:'utf8',env:GENV,stdio:['ignore','pipe','pipe']});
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

/* ---- a text, a style rule and a table, each followed to the code that uses it (28 Dec).
   What went wrong: every page loads every text, the whole stylesheet and every
   table, so a change to any of them was "every test that loads the app" — and
   four pull requests of five carry one. Expected answers below are read off the
   small sources by hand. */
t('several names in one const: a change to one is not a change to the others',()=>{
  const src='const a=x=>x+1,\n  b=x=>x+2,\n  T=[1,2];\nlet last=0;function play(){return last}\n';
  is(I.unitsAt(src,[1]),['a']);is(I.unitsAt(src,[2]),['b']);
  is(I.unitsAt(src,[3]),['*'],'the table among them, changed');
  const tables=new Set();is(I.unitsAt(src,[3],undefined,tables),[]);is([...tables],['T'],'followed instead when the caller asks');
  is(I.unitsAt(src,[4]).sort(),['*','play'],'two statements on one line: both');
});
t('a selector says which classes must be on the page for it to match',()=>{
  const n=I.selectorNeeds;
  is(n('.a .b'),[['a','b']],'both are needed');
  is(n('.a, #b'),[['a'],['b']],'either');
  is(n('.a:not(.b) > .c:hover::after'),[['a','c']],'what is inside :not() need not be there');
  is(n(':where(.dsp,.dsp-menu) button'),[['dsp'],['dsp-menu']],':where() is a choice');
  is(n('html.vvlag :is(.kpad,.scrim)'),[['vvlag','kpad'],['vvlag','scrim']]);
  is(n('body:has(#view :is(.bp-grid,.gy-overview))'),[['view','bp-grid'],['view','gy-overview']],'what :has() looks for must be there');
  is(n('a[href^=".x"] .q'),[['q']],'an attribute value is not a class');
  is(n(':root'),[[]]);is(n('button'),[[]]);is(n('*'),[[]]);is(n('html,body'),[[],[]],'nothing to go by: anything');
});
t('the rules of a stylesheet, by line: nested, inside @media, and braces in comments and strings ignored',()=>{
  const css=['.a{color:red}',                      // 1
    '/* } not a brace { */',                       // 2
    '.b::after{content:"}{";',                     // 3
    '  top:0}',                                    // 4
    '@media (min-width:900px){',                   // 5
    '  .c{',                                       // 6
    '    left:0;',                                 // 7
    '    .d{right:0}',                             // 8
    '  }',                                         // 9
    '}',                                           // 10
    '@keyframes spin{from{rotate:0}to{rotate:1turn}}', // 11
    '.e{x:1}.f{y:2}'].join('\n');                  // 12
  const r=I.cssRules(css), at=n=>r.filter(x=>n>=x.from&&n<=x.to).map(x=>x.sel||x.at);
  is(at(1),['.a']);is(at(2),[]);is(at(3),['.b::after']);is(at(4),['.b::after']);
  is(at(7),['@media (min-width:900px)','.c']);is(at(8),['@media (min-width:900px)','.c','.d']);
  ok(r.filter(x=>x.from===11).every(x=>x.opaque),'@keyframes and what is in it cannot be followed');
  is(at(12),['.e','.f'],'two rules on one line');
  is(I.cssRules('.a{'),null,'braces that do not pair');
});
t('a change to the page: style rules by their classes, a script line added, anything else',()=>{
  const page=css=>'<!doctype html>\n<style>\n'+css+'\n</style>\n<div id="view"></div>\n<script src="js/a.js"></script>\n';
  const A=page('.a{x:1}\n@media (min-width:900px){\n.b .c{x:2}\n}\n:root{--g:1}\n@keyframes k{from{x:0}}');
  const ch=(B,oldL,newL)=>I.pageChange(A,B,oldL,newL);
  is(ch(A,[3],[3]).tokens,[['a'],['a']],'line 3, old and new: .a');
  is(ch(A,[],[5]).tokens,[['b','c']],'a rule inside @media');
  is(ch(A,[],[4]).tokens,[['b','c']],'the @media line itself: every rule in it');
  ok(/:root/.test(ch(A,[],[7]).all),'a rule with no class');
  ok(/@keyframes/.test(ch(A,[],[8]).all),'an at-rule nothing can follow');
  ok(ch(A,[],[10]).all,'a line of markup');
  is(ch(A,[],[11]).tokens,[],'a script line added');
  ok(ch(A,[11],[]).all,'a script line taken out');
  is(I.pageParts(A).kind.slice(1,4),['other','other','style'],'the <style> line itself is not a rule');
});
t('the texts on changed lines of a strings file, by key',()=>{
  const src="/* c */\nconst PL={one:'x'};\nstrings('food',{\n  title:['Food','Їжа'],\n  /* a note */\n  'n.run':['Run','Біг'], empty:['None','Нема'],\n});\n";
  is(I.stringKeys(src,[4]),{keys:['food.title'],rest:[]});
  is(I.stringKeys(src,[6]),{keys:['food.n.run','food.empty'],rest:[]},'two entries on one line');
  is(I.stringKeys(src,[5,7]),{keys:[],rest:[]},'a comment between entries, and the closing line');
  is(I.stringKeys(src,[3]).keys,['food.title','food.n.run','food.empty'],'the line that names the area: every text of it');
  is(I.stringKeys(src,[1,2]),{keys:[],rest:[1,2]},'lines outside the call are ordinary code');
});
t('where a name is used: the function that writes a class, not the one that looks for it; tables through tables; tests by file',()=>{
  write('public/index.html','<style>\n.x-card{a:1}\n</style>\n<div id="shell" class="x-shell"></div>\n');
  write('public/js/ui/x.js',[
    "const X_ROWS=[['x.one','x-row']];",                                                     // a table of keys and classes
    "const X_ALL=X_ROWS.concat([]);",                                                        // built at load from it
    "const X_PICK={rows:X_ROWS};",                                                           // a table naming the table
    "function xDraw(){return'<div class=\"x-card\">'+t('x.title')+'</div>'}",
    "function xFind(){return document.querySelector('.x-card')||document.getElementById('x-card')}",
    "function xRows(){return X_PICK.rows.map(r=>t(r[0]))}",
    "function xKind(k){return'<i class=\"x-k-'+k+'\">'+t('x.kind.'+k)+'</i>'}",
    "let xn=0;function xCount(){return'<b class=\"x-n\">'+xn+'</b>'}",
    "addEventListener('click',()=>{document.body.className='x-open'});"].join('\n')+'\n');
  write('public/js/vendor/lib.min.js','!function(){var a="x-card x-only-lib"}();\n');
  write('public/js/data/strings/x.js',"strings('x',{title:['x-card title','x']});\n");
  write('test/x-look.test.js',"// page.$('.x-card'); t('x.title')\n");
  write('public/js/ui/x-broken.js',"function xHalf(){ el.className='x-torn'\n");   // no closing brace: it cannot be cut into functions
  const rev=commit('names');
  const f=I.finder(git,rev), U='public/js/ui/x.js';
  is(f.of('css','x-card'),{found:true,app:true,all:false,units:{[U]:['xDraw']},tests:['test/x-look.test.js']},
    'xDraw writes it; xFind only looks for it; the library\'s and the text\'s words are not ours');
  is(f.of('css','x-k-run').units,{[U]:['xKind']},'put together at run time: \'x-k-\'+k');
  is(f.of('css','x-n').units,{[U]:['xCount']},'on a line with another statement: the one it is in');
  ok(f.of('css','x-open').all,'written by code that runs at load');
  ok(f.of('css','x-shell').all,'in the page\'s own markup');
  ok(f.of('css','x-only-lib').all,'only a library has it: its words count then');
  is(f.of('css','x-nowhere'),{found:false,app:false,all:false,units:{},tests:[]});
  ok(f.of('css','x-torn').all,'named in a file that does not parse: nobody can say which function, so everything that loads it');
  is(f.of('key','x.title'),{found:true,app:true,all:false,units:{[U]:['xDraw']},tests:['test/x-look.test.js']});
  is(f.of('key','x.kind.run').units,{[U]:['xKind']},'a key glued to a literal it starts with');
  ok(f.of('key','x.one').all,'a key in a table that code at load reads (X_ALL): everything');
  is(f.of('id','X_PICK').units,{[U]:['xRows']},'a table: the function that names it');
  git('reset','-q','--hard',base);
});
t('a test whose page only loaded a file is not touched when nothing that runs in it changed',()=>{
  const d={'test/x.test.js':['public/index.html','public/js/a.js','test/x.test.js'],'test/reads.test.js':['public/index.html','test/reads.test.js']};
  const c={complete:true,served:['public/index.html','public/js/a.js'],fn:{'public/js/a.js':['(loaded)','f']}};
  ok(!I.affected('test/x.test.js',{'public/index.html':[]},d,c),'a followed change to the page picked a test that only loaded it');
  ok(I.affected('test/reads.test.js',{'public/index.html':[]},d,undefined),'the test that reads the page itself was not picked');
  ok(I.affected('test/x.test.js',{'public/index.html':null},d,c),'a change to the page that cannot be followed did not pick it');
  ok(!I.affected('test/x.test.js',{'public/js/a.js':['g']},d,c)&&I.affected('test/x.test.js',{'public/js/a.js':['f']},d,c),'by the functions that ran, as before');
});

t('the timeout grows with the last duration and with the load, at most three times',()=>{
  const {timeoutFor}=require('../scripts/run-tests.js');
  is(timeoutFor('test/never-run.test.js',0,2),240000);
  is(timeoutFor('test/never-run.test.js',6,2),720000,'three times on a machine three times busy');
  is(timeoutFor('test/never-run.test.js',20,2),720000,'no more than three times');
});

/* Also (28 Dec): a script the page loaded and ran no named function of is
   marked "(loaded)" — a narrow test loads about 430 scripts and runs something
   in fewer than half, and without the mark a change to one function of any of
   the others picked it. A worker's script is served too, but page coverage
   never watches it: no mark, and it goes on counting whole. */
t('a real Chromium under the trace: the functions that ran, not the others; served apart from read',()=>{
  const site=path.join(dir,'site');fs.mkdirSync(site);
  fs.writeFileSync(path.join(site,'index.html'),'<script src="s.js"></script><script src="quiet.js"></script><script>new Worker("w.js").onmessage=()=>{window.gotW=1}</script>');
  fs.writeFileSync(path.join(site,'s.js'),'function ran(){return 1}\nfunction idle(){return 2}\nran();\n');
  fs.writeFileSync(path.join(site,'quiet.js'),'function still(){return 3}\n');
  fs.writeFileSync(path.join(site,'w.js'),'function work(){return 4}\npostMessage(work());\n');
  const runner=path.join(dir,'run.js');
  fs.writeFileSync(runner,`
const http=require('http'),fs=require('fs'),path=require('path');
const srv=http.createServer((q,r)=>fs.readFile(path.join(${JSON.stringify(site)},q.url.split('?')[0]),(e,d)=>{r.writeHead(e?404:200,{'content-type':q.url.endsWith('.js')?'text/javascript':'text/html'});r.end(d)}));
srv.listen(0,async()=>{const {chromium}=require('playwright');const b=await chromium.launch();const p=await b.newPage();
  await p.goto('http://localhost:'+srv.address().port+'/index.html');await p.waitForFunction('window.gotW===1');await b.close();srv.close();});`);
  const out=path.join(dir,'trace.txt');
  const T=path.join(ROOT,'scripts','trace');
  /* The trace keeps only files under the repo: serve this site from a folder of the repo's own (impactDir). */
  const pub=impactDir('test'), S=rel(pub)+'/s.js';
  for(const f of ['s.js','quiet.js','w.js','index.html'])fs.copyFileSync(path.join(site,f),path.join(pub,f));
  fs.writeFileSync(runner,fs.readFileSync(runner,'utf8').split(JSON.stringify(site)).join(JSON.stringify(ROOT))
    .replace("'/index.html'",JSON.stringify('/'+rel(pub)+'/index.html')));
  try{
    const r=spawnSync(process.execPath,[runner],{env:Object.assign({},process.env,{TRACE_OUT:out,
      NODE_OPTIONS:`--require ${T}/reads.cjs --require ${T}/coverage.cjs`}),encoding:'utf8',timeout:90000});
    ok(r.status===0,'the browser run failed: '+r.stderr);
    const lines=fs.readFileSync(out,'utf8').split('\n').filter(Boolean);
    const {parseTrace}=require('../scripts/run-tests.js');
    const tr=parseTrace(lines);
    ok(tr.fns.complete,'coverage was not complete: '+lines.filter(l=>/^cov/.test(l)));
    is(tr.fns.fn[S],['(loaded)','ran'],'the functions recorded as run');
    ok(tr.fns.served.includes(S),'the script was not marked as served');
    const Q=rel(pub)+'/quiet.js', W=rel(pub)+'/w.js', d={'test/x.test.js':tr.files};
    is(tr.fns.fn[Q],['(loaded)'],'a script that was loaded and ran no function of its own');
    ok(!I.affected('test/x.test.js',{[Q]:['still']},d,tr.fns),'a change to a function of a script the page only loaded picked the test');
    ok(I.affected('test/x.test.js',{[Q]:['*']},d,tr.fns),'a change to what that script does at load did not pick the test');
    ok(tr.fns.served.includes(W)&&!tr.fns.fn[W],'the worker\'s script: served, and not watched by page coverage');
    ok(I.affected('test/x.test.js',{[W]:['work']},d,tr.fns),'a change to a function of the worker\'s script did not pick the test: nothing says it did not run');
    ok(!lines.includes(S),'the tracer\'s own look-up was recorded as a read of the test');
  }finally{fs.rmSync(pub,{recursive:true,force:true})}
});

/* perf-budget went red in the suite and green alone in the same job (main
   1b99ab58, PR #39, 14 Dec): the suite traced it, and V8 coverage slows the
   app's code but not the JSON copy it is measured against. A timing test
   (@serial) runs uncovered; its trace then counts whole files, so it is
   picked more often, never less. */
t('a timing test (@serial) runs without coverage, and then counts by whole files',()=>{
  const pub=impactDir('serial'), S=rel(pub)+'/s.js';
  fs.writeFileSync(path.join(pub,'index.html'),'<script src="s.js"></script>');
  fs.writeFileSync(path.join(pub,'s.js'),'function ran(){return 1}\nfunction idle(){return 2}\nran();\n');
  const body=`
const http=require('http'),fs=require('fs'),path=require('path');
const srv=http.createServer((q,r)=>fs.readFile(path.join(${JSON.stringify(ROOT)},q.url.split('?')[0]),(e,d)=>{r.writeHead(e?404:200,{'content-type':q.url.endsWith('.js')?'text/javascript':'text/html'});r.end(d)}));
srv.listen(0,async()=>{const {chromium}=require('playwright');const b=await chromium.launch();const p=await b.newPage();
  await p.goto('http://localhost:'+srv.address().port+${JSON.stringify('/'+rel(pub)+'/index.html')});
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
    ok(tt.files.includes(S),'the served script is still in its trace');
    const deps={'test/timed.test.js':tt.files};
    ok(I.affected('test/timed.test.js',{[S]:['idle']},deps,tt.fns),'a change to a function it never ran still picks it: whole files');
    const plain=run('plain.js','/* not timed */\n');
    ok(/covered:true/.test(plain.stdout),'an ordinary test lost its coverage: '+plain.stdout);
    is(parseTrace(plain.lines).fns.fn[S],['(loaded)','ran'],'an ordinary test still records the functions that ran');
  }finally{fs.rmSync(pub,{recursive:true,force:true})}
});

(async()=>{
  for(const [n,f] of queue){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
  fs.rmSync(dir,{recursive:true,force:true});
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
