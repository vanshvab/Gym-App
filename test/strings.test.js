/* OVERHUMAN — the keyed strings are complete, used, and load
   English is the source language: every key in public/js/data/strings/ has its
   English first and its Ukrainian beside it (core/lang.js). This reads every
   string file and every source file and fails when:

     - a key has no English, or no Ukrainian;
     - the two languages do not carry the same {placeholders} — a sentence that
       loses its number in one language reads as broken;
     - a plural entry lacks a form its language needs (English one/other,
       Ukrainian one/few/many), or does not carry its {n};
     - English holds Cyrillic, or Ukrainian holds none (an untranslated copy);
     - a key is defined and never used, or used and never defined;
     - a string file is not loaded by index.html or cached by the service worker.

   Then it renders every plural key at 0, 1, 2, 5, 11, 21, 22, 25 in both
   languages, which is where a hand-made rule breaks first.

     node test/strings.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const PUB=path.join(__dirname,'..','public');
const ROOT=path.join(PUB,'js');
const SDIR=path.join(ROOT,'data','strings');
const CYR=/[\u0400-\u04FF]/;

let pass=0,fail=0;
function test(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+':\n  '+e.message);fail++}}
function none(list,what){if(list.length)throw new Error(list.length+' '+what+':\n  '+list.slice(0,40).join('\n  ')+(list.length>40?'\n  … and '+(list.length-40)+' more':''))}

const html=fs.readFileSync(path.join(PUB,'index.html'),'utf8');
const files=fs.existsSync(SDIR)?fs.readdirSync(SDIR).filter(f=>f.endsWith('.js')).sort():[];

/* Boot the engine and every string file the way the page does, in the order
   index.html loads them, in a context whose language can be switched. */
function boot(lang){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,RegExp,Intl,isNaN,isFinite,Error,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const order=files.slice().sort((a,b)=>html.indexOf('js/data/strings/'+a)-html.indexOf('js/data/strings/'+b));
  const src=['core/dates.js','core/store.js','core/drafts.js','core/lang.js'].concat(order.map(f=>'data/strings/'+f))
    .map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  vm.runInContext(src+';ST.settings.lang='+JSON.stringify(lang)+';globalThis.A={t,STR};',ctx);
  return ctx.A;
}

let A=null;
test('every string file loads, and no key is defined twice',()=>{ A=boot('en') });
const STR=A?A.STR:{};
const keys=Object.keys(STR);
const holes=(v)=>typeof v==='string'?(v.match(/\{\w+\}/g)||[]).sort():
  Array.from(new Set([].concat.apply([],Object.keys(v||{}).map(k=>holes(v[k]))))).sort();
const texts=(v)=>typeof v==='string'?[v]:Object.keys(v||{}).map(k=>v[k]);

test('every string file is loaded by index.html, after core/lang.js (the worker caches what index.html loads)',()=>{
  const bad=[];
  const lang=html.indexOf('js/core/lang.js');
  files.forEach(f=>{
    const at=html.indexOf('<script src="js/data/strings/'+f+'"></script>');
    if(at<0)bad.push(f+' is not in index.html');
    else if(html.indexOf('js/data/strings/'+f,at+40)>=0)bad.push(f+' is loaded twice by index.html — the second load throws "defined twice" and the app stops');
    else if(lang<0||at<lang)bad.push(f+' loads before core/lang.js, where strings() is defined');
  });
  /* One block, in alphabetical order: every chat adds its file at its own
     place instead of all at the same line, so two new files on the same day
     do not collide in a merge. (sw.js keeps no copy: it reads index.html.) */
  const order=re=>Array.from((re.src).matchAll(re.re),m=>m[1]);
  const inHtml=order({src:html,re:/js\/data\/strings\/([\w-]+)\.js/g});
  [['index.html',inHtml]].forEach(([f,list])=>{
    if(list.join()!==list.slice().sort().join())bad.push(f+' lists the string files out of alphabetical order: '+list.join(', '));
  });
  none(bad,'string file(s) the app would not have');
});

test('every key has English and Ukrainian',()=>{
  none(keys.filter(k=>STR[k].en==null||STR[k].en===''||STR[k].uk==null||STR[k].uk==='')
    .map(k=>k+(STR[k].uk?'':' — no Ukrainian')+(STR[k].en?'':' — no English')),'key(s) missing a language');
});

test('English holds no Cyrillic, and Ukrainian is a translation rather than a copy of the English',()=>{
  const bad=[];
  keys.forEach(k=>{
    texts(STR[k].en).forEach(s=>{if(CYR.test(s))bad.push(k+' en: '+s)});
    /* A Ukrainian with no Cyrillic at all is the English pasted twice — unless
       it is only a number, a unit or a symbol, which reads the same in both. */
    texts(STR[k].uk).forEach(s=>{const x=s.replace(/\{\w+\}/g,'');
      /* An acronym (ZMA, TUDCA) is written the same in both languages. */
      if(!CYR.test(x)&&/[A-Za-z]{3,}/.test(x)&&!/^[A-Z0-9\s.,:·+-]+$/.test(x))bad.push(k+' uk: '+s)});
  });
  none(bad,'value(s) in the wrong language');
});

test('both languages carry the same {placeholders}',()=>{
  none(keys.filter(k=>STR[k].uk&&holes(STR[k].en).join()!==holes(STR[k].uk).join())
    .map(k=>k+': en '+holes(STR[k].en).join(' ')+' / uk '+holes(STR[k].uk).join(' ')),'key(s) whose languages disagree');
});

const PLURAL={en:['one','other'],uk:['one','few','many']};
test('a plural entry has every form its language needs, and each form carries {n}',()=>{
  const bad=[];
  keys.forEach(k=>['en','uk'].forEach(l=>{
    const v=STR[k][l];
    if(!v||typeof v!=='object')return;
    PLURAL[l].forEach(f=>{
      if(v[f]==null)bad.push(k+' '+l+' has no "'+f+'" form');
      else if(v[f].indexOf('{n}')<0)bad.push(k+' '+l+'.'+f+' does not print the number');
    });
  }));
  none(bad,'incomplete plural(s)');
});

/* Key families named by a catalogue's ids: prefix → the ids, read from the
   real catalogue. Every id has its key and every key has its id. */
const FAMILIES={
  'supp.name.':()=>{const c={console,Math,Date,JSON,Object,Array,String,Number,RegExp,localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
    vm.createContext(c);
    vm.runInContext(['core/dates.js','core/store.js','domain/supplements.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+
      ';globalThis.IDS=SUPPS.concat(SUPPS_OLD).map(x=>x.id)',c);
    return c.IDS;},
  'mus.name.':()=>{const c={console,Math,Object,Array,String,Number};vm.createContext(c);
    vm.runInContext(fs.readFileSync(path.join(ROOT,'domain/muscles.js'),'utf8')+';globalThis.IDS=Object.keys(MUS)',c);
    return c.IDS;},
  'mus.group.':()=>{const c={console,Math,Object,Array,String,Number};vm.createContext(c);
    vm.runInContext(fs.readFileSync(path.join(ROOT,'domain/muscles.js'),'utf8')+';globalThis.IDS=MUS_GROUPS.map(g=>g.k)',c);
    return c.IDS;},
};
/* my gyms (domain/gyms.js): the categories, their subheadings, the pictures, and the things no station names */
[['cat','GYM_CATS.map(c=>c.id)'],['sub','[].concat(...GYM_CATS.filter(c=>c.subs).map(c=>c.subs.map(s=>s.id)))'],['pic','GYM_PICS'],
  ['item','GYM_GEAR.concat(GYM_HOME).filter(i=>STATION_ALL.indexOf(i)<0||GYM_RENAMED.has(i))']].forEach(([k,js])=>{FAMILIES['gyms.'+k+'.']=()=>{
    const c={console,Math,Object,Array,String,Number,Set};vm.createContext(c);
    vm.runInContext(['domain/stations.js','domain/gyms.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+';globalThis.IDS='+js,c);
    return c.IDS;}});
/* the pictures of a folder of programs (domain/plan-folders.js) */
FAMILIES['plans.pic.']=()=>{const c={console,Math,Object,Array,String,Number};vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(ROOT,'domain/plan-folders.js'),'utf8')+';globalThis.IDS=PLAN_PICS.concat(PLAN_PICS_CALM,PLAN_THINGS)',c);
  return c.IDS;};
/* the recipe catalogue (data/recipes.js, domain/recipe-rules.js, ui/screen-recipes.js) */
const RCP=(()=>{const c={console,Math,Object,Array,String,Number};vm.createContext(c);
  vm.runInContext(['data/recipes.js','domain/recipe-rules.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+
    ';globalThis.O={R:RECIPES,meal:RECIPE_MEALS,lv:RECIPE_LEVELS,lb:RECIPE_TAGS,u:Object.values(RECIPE_COUNT).map(x=>x[1])}',c);
  return c.O})();
const rcpUniq=a=>Array.from(new Set(a));
FAMILIES['recipes.r.']=()=>[].concat(...RCP.R.map(r=>['name','sub'].concat(Array.from({length:r.steps},(_,i)=>'s'+(i+1))).map(k=>r.id+'.'+k)));
FAMILIES['recipes.meal.']=()=>RCP.meal;
FAMILIES['recipes.lv.']=FAMILIES['recipes.lm.']=FAMILIES['recipes.lvSub.']=()=>RCP.lv;
FAMILIES['recipes.lb.']=FAMILIES['recipes.lbWhy.']=()=>RCP.lb;
FAMILIES['recipes.diff.']=()=>['easy','medium','hard'];
FAMILIES['recipes.of.']=()=>rcpUniq([].concat(...RCP.R.map(r=>r.items.map(x=>x[0]))));
FAMILIES['recipes.u.']=()=>rcpUniq(RCP.u);
FAMILIES['recipes.tr.']=()=>rcpUniq([].concat(...RCP.R.map(r=>r.trace)));
FAMILIES['wipe.kind.']=()=>['work','plans','food','water','body','photos','cycle','supps','watch','rides','pain','gyms','me'];   // "Erase data" (domain/wipe.js WIPE_KINDS)
FAMILIES['wipe.n.']=()=>['work','act','prog','cal','ex','food','own','days','kg','tape','pic','per','cyc','supp','ride','pain','sore','gym','gear'];   // what there is of each (data/wipe.js wipeCounts)
FAMILIES['account.stay.']=()=>['title','lead','workouts','sets','days','or','quiet','quietSub','out','outSub','keep','go'];   // the page before deleting (ui/screen-erase.js)
FAMILIES['account.gone.']=()=>['data','dataSub','people','peopleSub','me','meSub'];
FAMILIES['bring.h.']=()=>[...fs.readFileSync('public/js/ui/screen-bring.js','utf8').matchAll(/\['(\w+)',\d+,\d+\]/g)].map(m=>m[1]);   // the poster of the day
FAMILIES['recap.on.']=FAMILIES['mus.name.'];   // the muscle after "sets for …" (ui/screen-recap.js)
/* Key families keyed by a catalogue id that cover only SOME ids: a movement's own technique and corrected
   name (domain/exercise-text.js), written range by range as the catalogue audit goes. A key must name a
   movement that exists; a movement need not have one. */
const catIds=()=>{const c={console,Math,Object,Array,String,Number};vm.createContext(c);
  vm.runInContext(['domain/muscles.js','domain/catalog.js'].map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+';globalThis.IDS=CAT.map(e=>e.id)',c);
  return c.IDS;};
const PARTIAL={};
['exd.desc.','exd.safe.','exd.s1.','exd.s2.','exd.s3.','exd.s4.','exd.s5.','exd.s6.','exd.m1.','exd.m2.','exd.m3.','exd.m4.','exn.name.','exn.find.','exn.drop.']
  .forEach(p=>{PARTIAL[p]=catIds});
['t.','l.','s1.','s2.','s3.','s4.'].forEach(p=>{FAMILIES['ptip.'+p]=()=>{const c={Object,Array};vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(ROOT,'data/partner-tips.js'),'utf8')+';globalThis.IDS=[...new Set([].concat(...Object.values(PT_IDEAS)))]',c);return c.IDS}});
/* What is not there yet for each kind of partner (ui/screen-forwork.js), and the short names of an idea's steps. */
FAMILIES['ptip.h.']=()=>{const c={Object,Array};vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(ROOT,'data/partner-tips.js'),'utf8')+';globalThis.IDS=[...new Set([].concat(...Object.values(PT_HEAD)))]',c);return c.IDS};
/* the weather: a hazard in full, on the line and explained; the same workout indoors (domain/weather.js) */
{const wx=js=>()=>{const c={Math,Object,Array};vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(ROOT,'domain/weather.js'),'utf8')+';globalThis.IDS='+js,c);return c.IDS;};
['h.','s.','d.'].forEach(p=>{FAMILIES['wx.'+p]=wx('WX_ORDER')});FAMILIES['wx.in.']=wx('WX_SPORTS');}
['no.'].forEach(p=>{FAMILIES['forwork.'+p]=()=>['coach','food','gym','shop','club','blog']});
/* The figures of a running workout: a name for a measure and the time it is over, or its own name and line (ui/play-tiles.js). */
(()=>{
  const c={Object,Array,Number,String,Math};vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(ROOT,'domain/play-fields.js'),'utf8')+';globalThis.L=PLF_LIST;globalThis.S=Object.keys(PLF_SETS)',c);
  const two=f=>/^(spd|pace|hr|w|rpm)(3|5|10|30|Avg|Max|Step|Lap|Prev|LapMax)?$/.exec(f.id), own=()=>c.L.filter(f=>!two(f)).map(f=>f.id), uniq=l=>[...new Set(l)];
  Object.assign(FAMILIES,{'ptile.n.':own,'ptile.s.':own,'ptile.m.':()=>uniq(c.L.filter(two).map(f=>two(f)[1])),'ptile.h.':()=>uniq(c.L.filter(two).map(f=>String(f.how))),
    'ptile.g.':()=>uniq(c.L.map(f=>f.g)),'ptile.set.':()=>c.S,'ptile.p.':()=>['main','laps','hr','big','map']});
})();
/* Every source file except the string tables and the engine itself. */
function sources(){
  const out=[];
  (function walk(d){fs.readdirSync(d).forEach(f=>{const p=path.join(d,f);
    if(fs.statSync(p).isDirectory()){if(f!=='vendor'&&p!==SDIR)walk(p)}
    else if(f.endsWith('.js')&&p!==path.join(ROOT,'core','lang.js'))out.push(p)})})(ROOT);
  return out;
}
/* Comments are not code: a key mentioned in one is neither a use nor a call. */
const uncomment=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:'"\\])\/\/[^\n]*/g,'$1');
const SRC=sources().map(p=>({rel:path.relative(ROOT,p),src:uncomment(fs.readFileSync(p,'utf8'))}));

test('every t(\'…\') in the code names a key that exists',()=>{
  const bad=[];
  SRC.forEach(f=>{
    const re=/(?:^|[^\w$.])t\(\s*(['"])([a-z][\w-]*\.[\w.-]+)\1/g; let m;
    while((m=re.exec(f.src)))if(!STR[m[2]])bad.push(f.rel+': t(\''+m[2]+'\')');
  });
  none(bad,'call(s) to a key nobody defined — the screen would print the key itself');
});

test('every key is used somewhere in the code',()=>{
  /* A use is the key as a whole string literal anywhere — t('food.add') or a
     table of keys handed to t() later. Built from pieces it cannot be seen,
     so it does not count: write the key out. */
  const used=new Set();
  SRC.forEach(f=>{const re=/(['"])([a-z][\w-]*\.[\w.-]+)\1/g; let m; while((m=re.exec(f.src)))used.add(m[2])});
  /* A family keyed by a catalogue id — 'supp.name.'+x.id — is used as a whole
     where the code builds its key from that prefix. Each such family must be
     listed in FAMILIES below, where its keys are checked against the ids. */
  const fam=new Set();
  SRC.forEach(f=>{const re=/(['"])([a-z][\w-]*\.[\w-]+\.)\1\s*\+/g; let m; while((m=re.exec(f.src)))fam.add(m[2])});
  none(keys.filter(k=>!used.has(k)&&!Array.from(fam).some(p=>k.indexOf(p)===0&&(FAMILIES[p]||PARTIAL[p]))),'key(s) defined and never used');
});

Object.keys(PARTIAL).forEach(prefix=>test('every '+prefix+'<id> key names a movement of the catalogue',()=>{
  const ids=PARTIAL[prefix]();
  none(keys.filter(k=>k.indexOf(prefix)===0&&ids.indexOf(k.slice(prefix.length))<0).map(k=>k+' has no catalogue entry'),'key(s) for a movement that does not exist');
}));

Object.keys(FAMILIES).forEach(prefix=>test('every catalogue id has its '+prefix+'<id> key, and no key outlives its id',()=>{
  const ids=FAMILIES[prefix](), have=keys.filter(k=>k.indexOf(prefix)===0).map(k=>k.slice(prefix.length));
  none(ids.filter(i=>have.indexOf(i)<0).map(i=>prefix+i+' is missing')
    .concat(have.filter(i=>ids.indexOf(i)<0).map(i=>prefix+i+' has no catalogue entry')),'gap(s) between the catalogue and its keys');
}));

const COUNTS=[0,1,2,5,11,21,22,25];
test('every plural key renders at 0, 1, 2, 5, 11, 21, 22, 25 in both languages, number and all',()=>{
  const bad=[], plural=keys.filter(k=>typeof STR[k].en==='object'||typeof STR[k].uk==='object');
  ['en','uk'].forEach(lang=>{
    const B=boot(lang);
    plural.forEach(k=>COUNTS.forEach(n=>{
      const ps={n}; holes(STR[k].en).forEach(h=>{const x=h.slice(1,-1);if(x!=='n')ps[x]='X'});
      const s=B.t(k,ps);
      if(/\{\w+\}/.test(s)||s.indexOf(String(n))<0)bad.push(lang+' '+k+' n='+n+': '+s);
      if(lang==='en'&&CYR.test(s))bad.push(lang+' '+k+' n='+n+' is not English: '+s);
      if(lang==='uk'&&!CYR.test(s))bad.push(lang+' '+k+' n='+n+' is not Ukrainian: '+s);
    }));
  });
  none(bad,'plural rendering(s) that came out wrong');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
