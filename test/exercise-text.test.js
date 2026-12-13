/* OVERHUMAN — a movement's own technique and name from keyed strings (domain/exercise-text.js)

   The catalogue audit (11 Dec) moves every audited movement off the shared family
   template onto its own text, written as keys, English first (rule 0). This holds
   the adapter that puts those keys on the card:
     - a movement with exd.* keys is served by exDetail() as its own card, in both
       languages, steps and mistakes in key order, the safety note included;
     - a movement without keys keeps its legacy card, untouched;
     - exn.name.<id> replaces the Ukrainian name and the old name stays a search word;
       exn.find.<id> adds words in both alphabets;
     - with no strings loaded (a test that boots the domain alone) nothing changes.
   The keys below are this test's own, registered here; the real ones live in
   public/js/data/strings/exd-<range>.js. Mutation-checked by hand: dropping the
   safety, the old-name word or the key order turns the matching assertion red.

     node test/exercise-text.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const JS=path.join(__dirname,'..','public','js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

function boot(table){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,RegExp,Intl,isNaN,isFinite,Error,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const pre=['core/dates.js','core/store.js','core/drafts.js','core/lang.js'].map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
  vm.runInContext(pre,ctx);
  if(table)vm.runInContext('strings("exd",'+JSON.stringify(table.exd||{})+');strings("exn",'+JSON.stringify(table.exn||{})+');',ctx);
  vm.runInContext(['domain/muscles.js','domain/catalog.js','domain/exercise-names.js','domain/exercise-detail.js','domain/exercise-text.js']
    .map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n')+';globalThis.A={exDetail,EXN,EXD,exTextApply};',ctx);
  return ctx.A;
}
const ID='s_dip';
const KEYS={exd:{
  ['desc.'+ID]:['A dip on parallel bars.','Віджимання на брусах.'],
  ['s1.'+ID]:['Grip the bars.','Візьмись за бруси.'],
  ['s2.'+ID]:['Lower to parallel.','Опустись до паралелі.'],
  ['s3.'+ID]:['Press back up.','Вижмися вгору.'],
  ['m1.'+ID]:['Sinking too deep.','Надто глибоко.'],
  ['m2.'+ID]:['Swinging the legs.','Махи ногами.'],
  ['safe.'+ID]:['Stop at shoulder pain.','Зупинись при болю в плечі.']},
 exn:{['name.'+ID]:['Dip','Віджимання на паралельних брусах'],['find.'+ID]:['parallel bar dip','паралельні бруси']}};

const plain=boot(null), legacy=plain.exDetail(ID,'en'), oldName=plain.EXN[ID][0];
const A=boot(KEYS);
t('a keyed movement is served as its own card, in both languages',()=>{
  const en=A.exDetail(ID,'en'),uk=A.exDetail(ID,'uk');
  is(en.desc,'A dip on parallel bars.');is(uk.desc,'Віджимання на брусах.');
  is(en.steps,['Grip the bars.','Lower to parallel.','Press back up.'],'steps in key order:');
  is(uk.mistakes,['Надто глибоко.','Махи ногами.']);
  is(en.setup,[],'an own card carries no family setup line on top');
});
t('the safety note comes with it',()=>{is(A.exDetail(ID,'en').safety,'Stop at shoulder pain.');is(A.exDetail(ID,'uk').safety,'Зупинись при болю в плечі.')});
t('a movement without keys keeps its legacy card',()=>{is(A.exDetail('s_bench_press','en'),plain.exDetail('s_bench_press','en'))});
t('the corrected name replaces the old one, which stays findable, and exn.find adds words',()=>{
  is(A.EXN[ID][0],'Віджимання на паралельних брусах');
  const w=A.EXN[ID][1];
  if(w.indexOf(oldName)<0)throw new Error('the old name "'+oldName+'" is no longer a search word: '+w);
  if(w.indexOf('parallel bar dip')<0||w.indexOf('паралельні бруси')<0)throw new Error('exn.find words missing: '+w);
});
t('exn.drop takes a wrong word away, the old name included, in either alphabet',()=>{
  const was=plain.EXN[ID][1].split(',').map(w=>w.trim()).filter(Boolean);
  if(!was.length)throw new Error('the test movement has no search words to drop');
  const D=boot({exd:KEYS.exd,exn:Object.assign({},KEYS.exn,{['drop.'+ID]:[was[0].toUpperCase(),oldName]})});
  const w=D.EXN[ID][1].split(',').map(x=>x.trim());
  if(w.some(x=>x.toLowerCase()===was[0].toLowerCase()))throw new Error('"'+was[0]+'" still a search word: '+w);
  if(w.indexOf(oldName)>=0)throw new Error('the dropped old name is still a search word: '+w);
  if(w.indexOf('parallel bar dip')<0)throw new Error('a word that was not dropped went too: '+w);
});
t('no strings loaded: nothing changes',()=>{is(plain.exTextApply(),0);is(plain.exDetail(ID,'en'),legacy)});

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
