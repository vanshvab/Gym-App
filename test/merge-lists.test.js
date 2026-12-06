/* The merge driver for the lists every session appends to (scripts/merge-lists.js).

   What it was written for: two sessions adding a <script> line at the end of
   the same group, or a phrase before "Закрити" in i18n.js, or both bumping the
   cache version, stopped each other's push with a conflict whose answer was
   always "keep both". It is run here the way ship.sh meets it: a real git
   repository, the real files, two real branches, a real rebase and a real
   stash pop. And it must NOT decide anything else.                        */
const fs=require('fs'),path=require('path'),os=require('os'),{execFileSync}=require('child_process');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}

function repo(){
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'oh-merge-'));
  const g=(...a)=>execFileSync('git',a,{cwd:d,encoding:'utf8',stdio:['ignore','pipe','pipe']});
  g('init','-q','-b','main');g('config','user.email','t@t');g('config','user.name','t');
  g('config','merge.ohlists.driver','node '+path.join(ROOT,'scripts','merge-lists.js')+' %O %A %B %P');
  fs.mkdirSync(path.join(d,'public/js/data'),{recursive:true});
  fs.copyFileSync(path.join(ROOT,'.gitattributes'),path.join(d,'.gitattributes'));
  for(const f of ['public/index.html','public/sw.js','public/js/data/i18n.js'])fs.copyFileSync(path.join(ROOT,f),path.join(d,f));
  g('add','-A');g('commit','-qm','base');
  const rd=f=>fs.readFileSync(path.join(d,f),'utf8'), wr=(f,s)=>fs.writeFileSync(path.join(d,f),s);
  return{d,g,rd,wr};
}
/* The same edit point both sides use: right after the last script line. */
function addScript(html,src){const i=html.lastIndexOf('</script>')+'</script>'.length;return html.slice(0,i)+'\n<script src="'+src+'"></script>'+html.slice(i)}
const CLOSE='  "Закрити": "Close",\n';
const addPhrase=(s,k,v)=>s.replace(CLOSE,'  "'+k+'": "'+v+'",\n'+CLOSE);
const bump=(s,n)=>s.replace(/overhuman-v\d+/,'overhuman-v'+n);

/* A session's commit on a branch, and another session's on main. */
function race(mine,theirs){
  const R=repo();
  R.g('checkout','-qb','mine');mine(R);R.g('commit','-qam','mine');
  R.g('checkout','-q','main');theirs(R);R.g('commit','-qam','theirs');
  R.g('checkout','-q','mine');
  let clean=true;try{R.g('rebase','-q','main')}catch(e){clean=false}
  return Object.assign(R,{clean});
}

t('two sessions adding a script at the same place: both kept, rebase clean',()=>{
  const R=race(r=>r.wr('public/index.html',addScript(r.rd('public/index.html'),'js/ui/a.js')),
               r=>r.wr('public/index.html',addScript(r.rd('public/index.html'),'js/ui/b.js')));
  ok(R.clean,'the rebase stopped');
  const h=R.rd('public/index.html');
  ok(h.includes('<script src="js/ui/a.js"></script>')&&h.includes('<script src="js/ui/b.js"></script>'),'both scripts are loaded');
  ok(!/^(<<<<<<<|=======|>>>>>>>)/m.test(h),'no markers left');
  ok((h.match(/js\/ui\/a\.js/g)||[]).length===1,'no repeats');
});

t('two sessions adding a phrase before "Закрити": both kept',()=>{
  const R=race(r=>r.wr('public/js/data/i18n.js',addPhrase(r.rd('public/js/data/i18n.js'),'Перша фраза','First phrase')),
               r=>r.wr('public/js/data/i18n.js',addPhrase(r.rd('public/js/data/i18n.js'),'Друга фраза','Second phrase')));
  ok(R.clean,'the rebase stopped');
  const s=R.rd('public/js/data/i18n.js');
  ok(s.includes('"Перша фраза": "First phrase",')&&s.includes('"Друга фраза": "Second phrase",'));
  ok(s.includes(CLOSE),'the anchor line is intact');
});

t('the same phrase added by both with the same translation: kept once',()=>{
  const R=race(r=>r.wr('public/js/data/i18n.js',addPhrase(r.rd('public/js/data/i18n.js'),'Спільна','Shared')),
               r=>r.wr('public/js/data/i18n.js',addPhrase(r.rd('public/js/data/i18n.js'),'Спільна','Shared')));
  ok(R.clean);
  ok((R.rd('public/js/data/i18n.js').match(/"Спільна"/g)||[]).length===1,'not duplicated');
});

t('the same phrase with two different translations stays a conflict for a person',()=>{
  const R=race(r=>r.wr('public/js/data/i18n.js',addPhrase(r.rd('public/js/data/i18n.js'),'Спірна','Disputed')),
               r=>r.wr('public/js/data/i18n.js',addPhrase(r.rd('public/js/data/i18n.js'),'Спірна','Contested')));
  ok(!R.clean,'it was resolved by guessing');
  ok(/^<<<<<<< /m.test(R.rd('public/js/data/i18n.js')),'the conflict is shown');
});

t('both bumping the cache version: the larger one wins',()=>{
  const R=race(r=>r.wr('public/sw.js',bump(r.rd('public/sw.js'),901)),r=>r.wr('public/sw.js',bump(r.rd('public/sw.js'),900)));
  ok(R.clean);
  ok(R.rd('public/sw.js').includes("const CACHE = 'overhuman-v901';"),'v901');
});

t('a conflict with one ordinary line in it is left to a person',()=>{
  const R=race(r=>r.wr('public/index.html',r.rd('public/index.html').replace('<title>','<title>Mine ')),
               r=>r.wr('public/index.html',r.rd('public/index.html').replace('<title>','<title>Theirs ')));
  ok(!R.clean,'an ordinary line was decided by the driver');
});

t('the stash pop ship.sh does resolves the same way',()=>{
  const R=repo();
  R.wr('public/index.html',addScript(R.rd('public/index.html'),'js/ui/a.js'));R.g('stash','-q');
  R.wr('public/index.html',addScript(R.rd('public/index.html'),'js/ui/b.js'));R.g('commit','-qam','theirs');
  R.g('stash','pop','-q');
  const h=R.rd('public/index.html');
  ok(h.includes('js/ui/a.js')&&h.includes('js/ui/b.js')&&!/^<<<<<<< /m.test(h));
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
