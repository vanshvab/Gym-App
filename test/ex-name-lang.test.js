/* OVERHUMAN — a movement's name in the reader's language: exNameIn / exNames
   For text that does not pass through the translation layer — a push sent
   later, a message built for the server, a screen on keys. What Ivan saw was
   a push with the exercise in the wrong language, so the claim here is: for
   EVERY movement in the real catalogue, the English is the catalogue name and
   the Ukrainian is its Ukrainian name, never a mix, and a movement the lifter
   made keeps the name they typed.

   The expected names are read out of the source text of catalog.js and
   exercise-names.js with a regular expression, not through the functions
   under test, so a wrong lookup cannot agree with itself.

     node test/ex-name-lang.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');

function boot(lang){
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,RegExp,Intl,isNaN,isFinite,Error,Map,Set,
    localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
  vm.createContext(ctx);
  const files=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js',
    'domain/exercise-names.js','domain/exercise-search.js'];
  vm.runInContext(files.map(rd).join('\n;\n')+(lang?';ST.settings.lang='+JSON.stringify(lang):'')+
    ';globalThis.A={exNameIn,exNames,CAT,ST};',ctx);
  return ctx.A;
}

let pass=0,fail=0;
function test(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(a!==b)throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* The source, read as text. X('Bench Press',…) makes id s_bench_press. */
const EN={};
for(const m of rd('domain/catalog.js').matchAll(/\bX\('((?:[^'\\]|\\.)*)'/g)){
  const name=m[1].replace(/\\'/g,"'");
  EN['s_'+name.toLowerCase().replace(/[^a-z0-9]+/g,'_')]=name;
}
const UK={};
for(const m of rd('domain/exercise-names.js').matchAll(/^\s*(s_[a-z0-9_]+):\['((?:[^'\\]|\\.)*)'/gm))UK[m[1]]=m[2];

const A=boot('en');
test('the source reading found the catalogue (a reading that finds nothing would pass everything)',()=>{
  const ids=A.CAT.map(e=>e.id).filter(id=>EN[id]);
  if(ids.length<300)throw new Error('only '+ids.length+' catalogue names read from catalog.js');
  if(Object.keys(UK).length<300)throw new Error('only '+Object.keys(UK).length+' Ukrainian names read');
});
test('every catalogue movement: English is the catalogue name',()=>{
  const bad=A.CAT.filter(e=>EN[e.id]&&A.exNameIn(e.id,'en')!==EN[e.id]).map(e=>e.id);
  if(bad.length)throw new Error(bad.length+' wrong, e.g. '+bad.slice(0,5).join(', '));
});
test('every catalogue movement: Ukrainian is its Ukrainian name, or the English whole where it has none',()=>{
  const bad=A.CAT.filter(e=>EN[e.id]).filter(e=>A.exNameIn(e.id,'uk')!==(UK[e.id]!=null?UK[e.id]:EN[e.id])).map(e=>e.id);
  if(bad.length)throw new Error(bad.length+' wrong, e.g. '+bad.slice(0,5).join(', '));
});
test('the bench press, by hand',()=>{
  is(A.exNameIn('s_bench_press','en'),'Bench Press');
  is(A.exNameIn('s_bench_press','uk'),'Жим штанги лежачи');
  const both=A.exNames('s_bench_press'); is(both.en,'Bench Press'); is(both.uk,'Жим штанги лежачи');
});
test('a catalogue object works as well as its id',()=>{
  is(A.exNameIn(A.CAT.find(e=>e.id==='s_bench_press'),'uk'),'Жим штанги лежачи');
});
test('without a language it follows the interface: the stored choice, then the device',()=>{
  is(boot('uk').exNameIn('s_bench_press'),'Жим штанги лежачи');
  is(boot('en').exNameIn('s_bench_press'),'Bench Press');
  is(boot().exNameIn('s_bench_press'),'Bench Press','no navigator in this context → English');
});
test('a movement the lifter made keeps the name they typed in both languages',()=>{
  const B=boot('uk');
  B.ST.customEx=[{id:'c_1',name:'Тяга Івана на блоці',pri:['lats'],sec:[],eq:'cable',t:'compound',custom:true}];
  is(B.exNameIn('c_1','uk'),'Тяга Івана на блоці'); is(B.exNameIn('c_1','en'),'Тяга Івана на блоці');
});
test('an unknown id or nothing at all is a dash, not "undefined"',()=>{
  is(A.exNameIn('s_no_such_lift','en'),'—'); is(A.exNameIn(null,'uk'),'—'); is(A.exNames('').en,'—');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
