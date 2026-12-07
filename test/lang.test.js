/* OVERHUMAN — the language rule
   Russian must be understood and never shown. See the "Мови" section of
   ARCHITECTURE.md.

   What this checks is what reaches the screen: exercise names, muscle names,
   equipment labels, the translation dictionary and the interface strings. The
   synonym field of EXN and the folding table in exercise-search.js are left
   out on purpose — they are input, and Russian belongs there.

     node test/lang.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');

/* Letters Russian has and Ukrainian does not. They catch most of it on their
   own; the word list below catches the spellings that share an alphabet. */
const RU_LETTERS=/[ыъэё]/;
/* Words that are Russian and are not also Ukrainian. Kept short and specific:
   a long list of near-misses would flag honest Ukrainian text and the check
   would stop being read. */
/* \b is an ASCII word edge and never fires between two Cyrillic letters or
   after a quote, so the boundary is spelled out with Unicode letters. */
const RU_WORDS=new RegExp('(?<!\\p{L})(?:'+
  /* stems: any ending is still Russian */
  '(?:приседани|становая|подъем|отжимани|разведени|сведени|ягодичн|мышц|упражнени|повторени|подход)\\p{L}*'+
  /* whole words only: "лежачи" and "вести" are Ukrainian */
  '|(?:жим лежа|тяга верхнего|бицепс бедра|вес|веса|весом)(?!\\p{L})'+
  ')','iu');

function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    LOC:()=>'uk-UA'};
  vm.createContext(ctx);
  const files=['core/dates.js','core/store.js','core/drafts.js','domain/muscles.js','domain/catalog.js',
    'domain/exercise-names.js','domain/exercise-detail.js'];
  const src=files.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+'\n;globalThis.__api={CAT,MUS,EXN,EXD,EQ_UK,EQ_EN};',ctx);
  return ctx.__api;
}

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}
  catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function clean(where,text){
  const s=String(text==null?'':text);
  if(RU_LETTERS.test(s))throw new Error(where+': Russian letter in "'+s.slice(0,70)+'"');
  const w=RU_WORDS.exec(s);
  if(w)throw new Error(where+': Russian word "'+w[0]+'" in "'+s.slice(0,70)+'"');
}

const A=boot();

t('every displayed exercise name is Ukrainian or English',()=>{
  A.CAT.forEach(e=>clean('catalogue '+e.id,e.name));
  Object.keys(A.EXN).forEach(id=>clean('EXN '+id,A.EXN[id][0]));
});

t('muscle and equipment labels are clean',()=>{
  Object.keys(A.MUS).forEach(k=>clean('muscle '+k,A.MUS[k].n));
  Object.keys(A.EQ_UK).forEach(k=>clean('equipment '+k,A.EQ_UK[k]));
  Object.keys(A.EQ_EN).forEach(k=>clean('equipment en '+k,A.EQ_EN[k]));
});

t('descriptions and technique in both languages are clean',()=>{
  Object.keys(A.EXD).forEach(id=>{
    const d=A.EXD[id];
    const walk=(x,where)=>{
      if(typeof x==='string')clean(where,x);
      else if(Array.isArray(x))x.forEach((y,i)=>walk(y,where+'['+i+']'));
      else if(x&&typeof x==='object')Object.keys(x).forEach(k=>walk(x[k],where+'.'+k));
    };
    walk(d.slice(1),'detail '+id);        // [0] is the family key, not text
  });
});

t('the translation dictionary and the interface are clean',()=>{
  const SD=path.join(ROOT,'data','strings');
  const files=['data/i18n.js'].concat(fs.readdirSync(path.join(ROOT,'ui')).map(f=>'ui/'+f))
    .concat(fs.existsSync(SD)?fs.readdirSync(SD).filter(f=>f.endsWith('.js')).map(f=>'data/strings/'+f):[]);
  files.forEach(f=>{
    const src=fs.readFileSync(path.join(ROOT,f),'utf8');
    src.split('\n').forEach((line,i)=>{
      if(RU_LETTERS.test(line))throw new Error(f+':'+(i+1)+' Russian letter: '+line.trim().slice(0,70));
      const w=RU_WORDS.exec(line);
      if(w)throw new Error(f+':'+(i+1)+' Russian word "'+w[0]+'": '+line.trim().slice(0,70));
    });
  });
});

t('the search still understands Russian — the other half of the rule',()=>{
  const ru=['ягодичный мост','приседания','жим лежа'];
  const any=Object.keys(A.EXN).some(id=>{
    const syn=A.EXN[id][1]||'';
    return ru.some(w=>syn.indexOf(w.split(' ')[0])>=0);
  });
  if(!any)throw new Error('no Russian search synonyms left at all — input matching was removed');
});


/* The attributes a search box needs on a phone. This is where a real bug
   was: the old rule skipped the whole <input> when it already declared an
   autocomplete of its own, so the exercise search — which sets
   autocomplete="off" itself — never received autocorrect="off", and iOS
   rewrote "Overhead" as "Overheard" before the query ever ran.

   noFill has no dependencies, so it is lifted out of i18n.js and run on its
   own rather than booting the whole app. */
t('every input leaves with autocorrect, spellcheck and autocapitalize off',()=>{
  const src=fs.readFileSync(path.join(ROOT,'data','i18n.js'),'utf8');
  const i=src.indexOf('const INTAG='), j=src.indexOf('\n}',src.indexOf('function noFill'));
  if(i<0||j<0)throw new Error('noFill is no longer where this test looks for it');
  const noFill=vm.runInNewContext(src.slice(i,j+2)+';noFill');
  [['<input type="text" id="exq" placeholder="x" autocomplete="off">','a field that sets its own autocomplete'],
   ['<input type="text" id="q">','a plain field'],
   ['<input type="number" inputmode="numeric" min="1">','a number field']
  ].forEach(function(c){
    const out=noFill(c[0]);
    ['autocorrect="off"','spellcheck="false"','autocapitalize="off"','autocomplete="off"'].forEach(function(at){
      if(out.indexOf(at)<0)throw new Error(c[1]+' is missing '+at);
    });
    if(/autocomplete="off"[\s\S]*autocomplete="off"/.test(out))throw new Error(c[1]+' got autocomplete twice');
    if(out.indexOf('<input type="number"')<0&&c[0].indexOf('number')>=0)throw new Error('the type moved');
  });
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
