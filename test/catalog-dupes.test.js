/* OVERHUMAN — no two catalogue entries for one movement (Ivan, 13 Dec: "no duplicates")

   Every movement in the catalogue, as the app sees it after load (corrected
   names and search words from data/strings/exd-*.js, duplicates folded by
   domain/exercise-merge.js), must be one entry under every name it goes by:

     - no two entries share a name: the English name, the Ukrainian name and
       every search word are one namespace (normalised: case, accents, spaces
       and punctuation do not count), because an import or a search that hits
       two entries has to guess;
     - no two entries share a Garmin exercise (category + name of the FIT SDK);
     - every Hevy table line points at a movement the catalogue holds;
     - the merge map is sound: no line onto itself, onto a movement that is not
       there, into a loop, and no folded movement left in the catalogue.

   What the catalogue held when this was written is test/catalog-dupes.baseline.json:
   each line a shared name and the entries sharing it. It may only get shorter —
   a letter range's audit settles its lines (fold a true duplicate into the
   better entry, EX_MERGED; or, for a real variant, make the shared word
   specific and note why in its audit file) and then runs
     node test/catalog-dupes.test.js --shrink
   which writes the baseline without the settled lines and refuses if anything
   new appeared. Mutation-checked: a shared word added to EXN, a Garmin code
   copied onto a second entry and a merge line onto a missing id each turn it red.

     node test/catalog-dupes.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const JS=path.join(__dirname,'..','public','js');
const BASE=path.join(__dirname,'catalog-dupes.baseline.json');
const STRINGS=fs.readdirSync(path.join(JS,'data','strings')).filter(f=>/^exd-.*\.js$/.test(f)).map(f=>'data/strings/'+f);
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js'].concat(STRINGS,
 ['domain/muscles.js','domain/catalog.js','domain/garmin-ex.js','domain/exercise-names.js','domain/exercise-search.js',
  'domain/exercise-detail.js','domain/exercise-text.js','domain/exercise-merge.js']);

function boot(extra){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,RegExp,Intl,isNaN,isFinite,Error,Map,Set,
    navigator:{languages:['en-US']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n')+'\n;'+(extra||'')+
    ';globalThis.A={CAT,EXN,GX_MAP,EX_MERGED,EX_MERGED_FROM,exMergedId,fold};',ctx);
  /* The Hevy table, read as text: data/hevy.js needs the import layer to load. */
  const hv=fs.readFileSync(path.join(JS,'data','hevy.js'),'utf8');
  const m=hv.match(/const HEVY_ALIAS=\{([\s\S]*?)\n\};/);
  ctx.A.HEVY=m?[...m[1].matchAll(/^\s*'([^']+)'\s*:\s*(?:\[\s*)?'([^']+)'/gm)].map(x=>[x[1],x[2]]):null;
  return ctx.A;
}
const nk=(A,s)=>A.fold(String(s||'')).replace(/[^a-z0-9а-яіїєґ]+/g,'');

/* name -> ids, over every name each live entry goes by */
function sharedNames(A){
  const by=new Map();
  A.CAT.forEach(e=>{
    const n=Object.prototype.hasOwnProperty.call(A.EXN,e.id)?A.EXN[e.id]:null;
    const all=[e.name].concat(n?[n[0]]:[]).concat(n&&n[1]?n[1].split(','):[]);
    new Set(all.map(x=>nk(A,x)).filter(Boolean)).forEach(k=>{if(!by.has(k))by.set(k,new Set());by.get(k).add(e.id)});
  });
  return [...by].filter(([k,s])=>s.size>1).map(([k,s])=>'name:'+k+' = '+[...s].sort().join(' '));
}
function sharedGarmin(A){
  const by=new Map();
  A.CAT.forEach(e=>{const g=A.GX_MAP[e.id];if(!g||g.length<2)return;const k=g.join(':');if(!by.has(k))by.set(k,[]);by.get(k).push(e.id)});
  return [...by].filter(([k,l])=>l.length>1).map(([k,l])=>'garmin:'+k+' = '+l.sort().join(' '));
}
function found(A){return sharedNames(A).concat(sharedGarmin(A)).sort()}

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const A=boot();
const now=found(A);
const base=fs.existsSync(BASE)?JSON.parse(fs.readFileSync(BASE,'utf8')).shared:[];

if(process.argv.includes('--shrink')){
  const grew=now.filter(x=>!base.includes(x));
  if(grew.length&&fs.existsSync(BASE)){console.log('REFUSED, new shared names:\n  '+grew.join('\n  '));process.exit(1)}
  fs.writeFileSync(BASE,JSON.stringify({about:'Names, search words and Garmin exercises shared by two or more catalogue entries when test/catalog-dupes.test.js was written (13 Dec). May only get shorter: each letter range settles its own lines.',shared:now},null,1)+'\n');
  console.log('baseline: '+base.length+' -> '+now.length);process.exit(0);
}

t('no two entries share a name, a search word or a Garmin exercise beyond the baseline',()=>{
  is(now.filter(x=>!base.includes(x)),[],'new: ');
});
t('the baseline only names what is still shared (settled lines leave it: --shrink)',()=>{
  is(base.filter(x=>!now.includes(x)),[],'settled but still listed: ');
});
t('every line of the merge map folds a real movement into another that is there',()=>{
  const ids=new Set(A.CAT.map(e=>e.id)), bad=[];
  Object.keys(A.EX_MERGED).forEach(o=>{
    const to=A.exMergedId(o);
    if(to===o)bad.push(o+': folds into itself or loops');
    else if(!ids.has(to))bad.push(o+' -> '+to+': not in the catalogue');
    if(ids.has(o))bad.push(o+': still in the catalogue after the fold');
  });
  is(bad,[],'merge map: ');
});
t('every line of the Hevy table names a movement the catalogue holds',()=>{
  if(!A.HEVY)throw new Error('HEVY_ALIAS not found in data/hevy.js');
  const names=new Set(A.CAT.map(e=>nk(A,e.name)));
  /* a name that was folded still counts: data/hevy.js indexes it to the kept movement */
  const folded=new Set(A.EX_MERGED_FROM.map(g=>nk(A,g.name)));
  is(A.HEVY.filter(([k,v])=>!names.has(nk(A,v))&&!folded.has(nk(A,v))).map(([k,v])=>k+' -> '+v),[],'Hevy lines to nothing: ');
});

/* self-check: the guard sees a shared word, a shared Garmin exercise and a bad merge line */
t('self-check: the guard sees what it is there to see',()=>{
  const id1=A.CAT[0].id,id2=A.CAT[1].id;
  const B=boot('EXN['+JSON.stringify(id2)+']=[EXN['+JSON.stringify(id2)+']?EXN['+JSON.stringify(id2)+'][0]:"x",'+JSON.stringify(A.CAT[0].name)+'];');
  if(!found(B).some(x=>x.includes(id1)&&x.includes(id2)&&!now.includes(x)))throw new Error('a shared name was not seen');
  const C=boot('GX_MAP['+JSON.stringify(id2)+']=GX_MAP['+JSON.stringify(id1)+'];');
  if(A.GX_MAP[id1]&&A.GX_MAP[id1].length>1&&!sharedGarmin(C).some(x=>x.includes(id2)))throw new Error('a shared Garmin exercise was not seen');
  const D=boot('EX_MERGED.s_no_such_thing="s_also_missing";');
  if(D.exMergedId('s_no_such_thing')!=='s_also_missing')throw new Error('merge map not read');
});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
