/* OVERHUMAN — every phrase a screen can print has its English
   The interface is written in Ukrainian and the English is made by the
   dictionary in data/i18n.js. A phrase with no line there does not fail
   loudly: it shows up in Ukrainian, or worse, half-translated, when a short
   key such as "з" or "Скасувати" matches inside it — "Cancel імпорт",
   "Днів of замірами". The English build must be all English and the
   Ukrainian build all Ukrainian, nothing in between.

   test/ui-en.test.js draws screens in a browser and catches what it can
   reach. This one reads the source, so it also covers the sheets that need
   real data to open — the import's preview and result, an undo, a refused
   file — which no sweep of empty screens ever draws.

   How: every string literal with Cyrillic in it, joined to its neighbours
   where the source glues literals together with "+", goes through the real
   tr() in English. If Cyrillic is left over, that string has no English.
   Comments are skipped — they are not printed.

     node test/i18n-coverage.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');

/* What is read here is what can reach the screen. Left out, each for a reason:
     data/i18n.js            the dictionary itself
     domain/exercise-names   names go through the catalogue; the second field
                             is search input, and Russian belongs there
     domain/exercise-search  input folding, never printed
     domain/exercise-detail  holds its own English beside each text
     data/foods.js           the base foods' rows (domain/food-base.js builds
                             FOOD_BASE from them): every food carries its own
                             `en` beside the Ukrainian name, every category its
                             English in FOOD_CAT_NAMES; the `k` words are search
                             input. The unit names are in the dictionary.
     data/foods-more.js      the longer list, the same kind of rows (FOOD_MORE):
                             test/foods-more.test.js holds that every one has
                             its English and its Ukrainian name
     domain/nutrients        each row holds its own English (nutName)
     domain/food-label       words a label may be printed in — input only
     data/food-say           stems of the words people say about a meal
     data/voice-words        the words of a spoken set or command, read as input only (domain/voice-cmd.js)
                             (FOOD_SAY) — input only, matched and never printed:
                             a food is shown by its own name from the base
     domain/set-spec         words a set count, reps and rest may be written
                             in — input only, nothing it holds is printed
     domain/import-structure words a warm-up or a weekday may be written in
                             — input only, nothing it holds is printed
     domain/stations         every station, hint, group and place carries its own
                             English beside the Ukrainian (test/stations.test.js
                             holds that none is missing); the rules read names
                             of the catalogue, which are English
   Inside a file, a block that is input only is cut out by name below. */
const SKIP_FILES=['data/i18n.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js',
  'data/foods.js','data/foods-more.js','domain/food-base.js','domain/nutrients.js','domain/food-label.js','data/food-say.js','data/voice-words.js','domain/set-spec.js','domain/import-structure.js','domain/stations.js'];
const INPUT_ONLY=[
  /const IMPORT_WORDS=\{[\s\S]*?\n\};/,        // words a column may be called by
  /const AXES=\{[\s\S]*?\n\};/,                // each label carries its own `en`
  /\bfrom:'[^'\n]*'/g,                           // where a format row came from, for the source reader
  /const SUPP_KNOWN_UK=\{[^}]*\};/,          // Ukrainian spellings people type for a known compound — input only
  /const TOAST_KIND=\[[\s\S]*?\n\];/               // message prefixes matched to a kind, never shown
];

function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,RegExp,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    navigator:{languages:['en']},LOC:()=>'en-GB'};
  vm.createContext(ctx);
  const files=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','domain/muscles.js','domain/catalog.js','domain/exercise-names.js',
    'domain/training.js','data/i18n.js'];
  const src=files.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+'\n;ST.settings.lang="en";globalThis.__tr=tr;',ctx);
  return ctx.__tr;
}

/* String literals of a source file, in order, with comments and regular
   expressions stepped over. Not a parser — enough of one for this code. */
function literals(src){
  const out=[]; let i=0, prev='';               // prev: last significant char, to tell a regex from a division
  while(i<src.length){
    const c=src[i], d=src[i+1];
    if(c==='/'&&d==='*'){const e=src.indexOf('*/',i+2);i=e<0?src.length:e+2;continue}
    if(c==='/'&&d==='/'){const e=src.indexOf('\n',i);i=e<0?src.length:e;continue}
    if(c==="'"||c==='"'||c==='`'){
      let j=i+1, s='';
      while(j<src.length&&src[j]!==c){
        if(src[j]==='\\'){s+=src[j+1]==='n'?'\n':src[j+1];j+=2;continue}
        s+=src[j++];
      }
      out.push({s,start:i,end:j+1}); i=j+1; prev=c; continue;
    }
    if(c==='/'&&(prev===''||/[(,=:[!&|?{};+\-*%<>~^]/.test(prev)||/\breturn\s*$/.test(src.slice(Math.max(0,i-8),i)))){
      let j=i+1, cls=false;
      while(j<src.length&&src[j]!=='\n'){
        if(src[j]==='\\'){j+=2;continue}
        if(src[j]==='[')cls=true; else if(src[j]===']')cls=false;
        else if(src[j]==='/'&&!cls)break;
        j++;
      }
      i=j+1; while(/[a-z]/.test(src[i]||''))i++; prev='/'; continue;
    }
    if(!/\s/.test(c))prev=c;
    i++;
  }
  return out;
}
/* Literals glued with "+" and nothing else between them reach the screen as one
   string, so they are judged as one. */
function runs(src){
  const lit=literals(src), out=[];
  lit.forEach(l=>{
    const last=out[out.length-1];
    if(last&&/^\s*\+\s*$/.test(src.slice(last.end,l.start))){last.s+=l.s;last.end=l.end}
    else out.push({s:l.s,start:l.start,end:l.end});
  });
  return out;
}

const tr=boot();
const UK_BRANCH=/\b(?:en|enUI\(\))\s*\?\s*(['"])[^'"\n\u0400-\u04FF]*\1\s*:\s*$/;
const CYR=/[\u0400-\u04FF]/;
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}
  catch(e){fail++;console.log('FAIL '+name+':\n'+e.message)}}

const files=[];
['ui','data','domain'].forEach(dir=>fs.readdirSync(path.join(ROOT,dir)).filter(f=>f.endsWith('.js'))
  .forEach(f=>{const rel=dir+'/'+f; if(SKIP_FILES.indexOf(rel)<0)files.push(rel)}));
files.push('app.js');

files.forEach(rel=>{
  t('every printed phrase in '+rel+' has its English',()=>{
    let src=fs.readFileSync(path.join(ROOT,rel),'utf8');
    INPUT_ONLY.forEach(re=>{src=src.replace(re,m=>m.replace(/[^\n]/g,' '))});   // keep line numbers
    const bad=[];
    runs(src).forEach(r=>{
      if(!CYR.test(r.s))return;
      /* A word too short to be a key is said in the language directly:
         `en?' to ':' по '`. The Ukrainian half of such a pair is right as it is. */
      if(UK_BRANCH.test(src.slice(Math.max(0,r.start-80),r.start)))return;
      /* No dictionary key holds a tag, so the text between tags and the
         attribute values a person reads (title, aria-label, placeholder) are
         translated piece by piece. Same result as the whole string, and the
         markup — long, and never Cyrillic — is not scanned for nothing. */
      const pieces=[];
      r.s.replace(/<[^>]*>/g,tag=>{tag.replace(/="([^"]*)"/g,(m,v)=>{if(CYR.test(v))pieces.push(v)});return'\u0001'})
        .split('\u0001').forEach(x=>{if(CYR.test(x))pieces.push(x)});
      const left=pieces.map(x=>tr(x)).filter(x=>CYR.test(x));
      if(left.length){
        const line=src.slice(0,r.start).split('\n').length;
        bad.push('  '+rel+':'+line+'  '+left.join(' … ').trim().slice(0,110));
      }
    });
    if(bad.length)throw new Error(bad.length+' string(s) with Ukrainian left in the English build\n'+bad.slice(0,40).join('\n')+
      (bad.length>40?'\n  … and '+(bad.length-40)+' more':''));
  });
});

/* The reverse is the other half of "all one language": a dictionary value with
   Cyrillic in it would put Ukrainian on the English screen by design. */
t('no English value in the dictionary holds Cyrillic',()=>{
  const src=fs.readFileSync(path.join(ROOT,'data/i18n.js'),'utf8');
  const bad=[];
  const re=/"([^"\n]*)":\s*"([^"\n]*)"/g; let m;
  while((m=re.exec(src)))if(CYR.test(m[2]))bad.push('  '+m[1].slice(0,40)+' → '+m[2].slice(0,60));
  if(bad.length)throw new Error(bad.join('\n'));
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
