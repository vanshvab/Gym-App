/* OVERHUMAN — a lifted total is told as one thing: true arithmetic, one scene, a line for every size of total.

   Ivan, 15 Dec: «вони не повинні бути оскаржені… доволі правдивими»;
   «під кожну вагу, чи діапазон ваги, повинна бути своя заготовка».
   Ivan, 22 Dec: «не малювати 5 ведмедів… намалювати лише одного… по одному, але якісно і з цікавинкою»;
   «приблизно 3 касатки»; «Вони всі мають бути додані».

   Real data: the owner's Hevy export (test/fixtures/real), imported through
   the real adapter. The expected numbers are worked out here by hand from the
   published masses (docs/science/sources.md S77–S110, S260–S267, S288–S305), never read off the code.

     1. the choice by hand: exactly one first, two or three next, then a part, then a handful, and a rough one said so;
     2. the walk: every total from 20 kg to 2,000,000 t has a line, true to its own number;
     3. every scene is told, the odd ones more often than the plain;
     4. the same workout tells the same; two in a row never tell the same object;
     5. a scene is told only when its picture is in the app, and the list and the folder agree;
     6. the lines: both languages, every scene its own, no construction worn out;
     7. the record card's numbers are the real sets.

     node test/share-things.test.js                                          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','core/lang.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js',
  'domain/stimulus.js','domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js',
  'domain/training.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js',
  'domain/endur-stats.js','domain/import-formats.js','domain/imports.js','data/import.js','data/hevy.js',
  'data/body-things-art.js','domain/share-things.js','data/strings/share.js','data/strings/things.js','data/strings/recap.js','data/strings/lift.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,Map,RegExp,Intl,isNaN,isFinite,Error,parseFloat,parseInt,
    render:()=>{},openLog:()=>{},toast:()=>{},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const card=fs.readFileSync(path.join(ROOT,'ui','share-card.js'),'utf8'), nf="\nif(typeof fmtNum==='undefined')globalThis.fmtNum=(x,o)=>new Intl.NumberFormat('en-GB',o).format(x);\n";
  /* the words: ui/share-words.js, and the two tables of nouns it reads (ui/share-card.js) */
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n')+nf+card.slice(card.indexOf('const SHARE_THING_KEY={'),card.indexOf('function shareText('))+fs.readFileSync(path.join(ROOT,'ui','share-words.js'),'utf8');
  const names=[...src.matchAll(/^(?:const|let|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},get STR(){return STR},get THINGS_ART(){return THINGS_ART}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const A=boot();
const csv=fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-ivan-full-anon.csv'),'utf8');
ok(A.importCommit([A.importInspect('workouts.csv',csv)],{}),'the real Hevy adapter refused the real file');
const SS=A.ST.sessions.slice().sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(String(a.id)<String(b.id)?-1:1));
ok(SS.length>=20,'the fixture carried only '+SS.length+' sessions');
/* The list of pictures as it is in the app (data/body-things-art.js). The
   arithmetic below is about the objects themselves, so for it every object is
   given a picture; the tests of what is OFFERED set the list they mean. */
const SHIPPED=Object.assign({},A.THINGS_ART);
function artOnly(ids){Object.keys(A.THINGS_ART).forEach(k=>delete A.THINGS_ART[k]);ids.forEach(id=>{A.THINGS_ART[id]='png'})}
const SCENES={};A.SHARE_THINGS.forEach(x=>{SCENES[x.id]=A.SHARE_SCENES[x.id]||[x.id]});
const ALL=[].concat(...Object.values(SCENES));
artOnly(ALL);

/* The published masses, typed again here from the register (kg). */
const MASS={egg:.0567,carrot:10.17,pouch:10.9,plate:25,labrador:33,fridge:69,washer:74,barbell:120,gorilla:180,grizzly:187,
  lion:190,motorbike:201,moose:480,piano:483,camel:500,polarbear:500,cow:680,helicopter:683,cessna:762,curiosity:899,
  libertybell:940,horse:950,giraffe:1192,caravan:1429,car:1540,hippo:1546,shark:2000,van:2155,rhino:2300,yacht:3515,
  anchor:4000,tractor:4057,foodtruck:5670,elephant:6000,groomer:6030,trex:8200,orca:10000,roller:11555,hubble:12200,
  bus:14000,tram:17000,firetruck:29257,humpback:36000,b737:41000,locomotive:85000,bluewhale:150000,b747:223850,
  liberty:254000,a380:277000,iss:420000,mriya:640000,shuttle:2041166,londoneye:2100000,saturnv:2800000,eiffel:10100000,
  pisa:14500000,titanic:53150000,carrier:101605000,pyramid:6e9};
/* Everything a total can be told as: the picks of 60 seeds. */
const told=(kg,avoid)=>{const o={};for(let i=0;i<60;i++){const p=A.thingPick(kg,'s'+i,avoid);if(p)o[p.id+' '+p.how+' '+(p.part||p.n)]=p}return Object.keys(o).sort()};

t('the masses are the published ones, one for one',function(){
  const got={};A.SHARE_THINGS.forEach(x=>{got[x.id]=x.kg});
  is(Object.keys(got).sort(),Object.keys(MASS).sort());
  Object.keys(MASS).forEach(k=>is(got[k],MASS[k],k));
  /* 100,000 long tons × 1016.047 kg = 101,604,700 kg; 52,310 long tons = 53,149,400 kg */
  ok(Math.abs(MASS.carrier-100000*1016.0469)<1000,'the carrier is 100,000 long tons');
  /* pounds × 0.45359237 */
  [['shuttle',4500000],['caravan',3150],['yacht',7750],['tractor',8945],['foodtruck',12500],['firetruck',64500]].forEach(x=>
    ok(Math.abs(MASS[x[0]]-x[1]*0.45359237)<1,x[0]+' is '+x[1]+' lb'));
  ok(Math.abs(MASS.pouch-24*0.45359237)<.05,'the pouch is 24 lb');
  ok(Math.abs(MASS.egg-24*.0283495/12)<1e-4,'a large egg is a twelfth of 24 oz');
  is(MASS.barbell,20+4*25,'the bar with the four discs of its picture');
  ok(Math.abs(MASS.titanic-52310*1016.0469)<1000,'the Titanic is 52,310 long tons');
});

t('one object is told whenever one fits: 85 t is the locomotive and nothing else',function(){
  /* within 5 % of 85 t: only the locomotive; 6 × the bus and 7 × the Hubble would fit too and are not told */
  is(told(85000),['locomotive one 1']);
  /* 2,300 is the rhino; the van, 2,155, is 6.3 % away */
  is(told(2300),['rhino one 1']);
});
t('two or three come next: 30 t is three orcas, and no part of a bigger thing',function(){
  /* 30,000: a fire engine is 29,257, 2.5 % away — so that one comes first */
  is(told(30000),['firetruck one 1']);
  /* without it: 3 × 10,000; 2 × 14,000 is 6.7 % away; 5 % is 1,500: 2 × 17,000, 3 × 8,200 are not in it */
  is(told(30000,['firetruck']),['orca many 3']);
});
t('a part of something bigger before a handful: 75 t is half a blue whale, never seven orcas',function(){
  /* 75,000: one — none (85,000 is 13 % away); 2–3: 2 × 36,000 = 72,000, 4 %. */
  is(told(75000),['humpback many 2']);
  /* without the whale: 150,000 / 2 = 75,000; 277,000 / 4 = 69,250 is 7.7 % away; 223,850 / 3 = 74,617 has no picture
     in the app but has one here, 0.5 %; 420,000 / 5 is not a part we say */
  is(told(75000,['humpback']),['b747 part third','bluewhale part half']);
  is(told(75000,['humpback','b747','bluewhale']).every(x=>/many/.test(x)),true,'then a handful');
});
t('what is more than five per cent away is marked as rough, and never more than an eighth away',function(){
  let rough=0;
  for(let kg=20;kg<=2e9;kg*=1.013){const p=A.thingPick(kg,'r'+Math.round(kg)), off=Math.abs(p.n*MASS[p.id]-kg)/kg;
    is(p.rough,off>.05,Math.round(kg)+' as '+p.id);ok(off<=.125,Math.round(kg)+' as '+p.n+' '+p.id+': '+off);if(p.rough){rough++;ok(/rough/.test(A.shareWeighs(p)),'not said')}}
  ok(rough>0&&rough<60,rough+' rough ones');
});
t('nothing is said of nothing, or of a total under the lightest object',function(){
  is([A.thingPick(0,'x'),A.thingPick(-5,'x'),A.thingPick(null,'x'),A.thingPick(NaN,'x')],[null,null,null,null]);
  is(told(7,['egg']),[]);     // the lightest is the carrot, 10.17 kg: 45 % away
});
t('from 20 kg to 2,000,000 t every total has a line, with only the pictures in the app, even past the objects already told',function(){
  artOnly(Object.keys(SHIPPED));
  try{
    const bad=[];let n=0;
    for(let kg=20;kg<=2e9;kg*=1.01){
      const no=[];
      for(let k=0;k<4;k++){
        const p=A.thingPick(kg,'w'+n+k,no);n++;
        /* past 5,000 t, more than a lifetime of lifting, two told before are enough */
        if(!p){if(k<(kg<5e6?3:2))bad.push(Math.round(kg)+': nothing after '+no.join());break}
        const l=A.shareTold(p), w=A.shareWeighs(p);
        if(!SHIPPED[p.scene]||SCENES[p.id].indexOf(p.scene)<0)bad.push(Math.round(kg)+': the scene '+p.scene);
        if(/[{}]|things\.|undefined|NaN/.test(l+w)||l.length<15)bad.push(Math.round(kg)+': '+l+' / '+w);
        if(p.how==='many'&&l.indexOf(A.fmtNum?A.fmtNum(p.n):String(p.n))<0&&l.replace(/\D/g,'').indexOf(String(p.n))<0)bad.push(l+' without '+p.n);
        if(p.n!==Math.round(p.n)&&p.how!=='part')bad.push('a cut object: '+p.n+' '+p.id);
        if(p.id!=='egg'&&p.n>(MASS[p.id]>5e7&&MASS[p.id]<1e9?20:12))bad.push('a crowd: '+p.n+' '+p.id);
        no.push(p.id);
      }
    }
    is(bad.slice(0,8),[]);ok(n>6000,'walked '+n);
  }finally{artOnly(ALL)}
});
t('every scene in the app is told by some total, and the odd scene of a cow more often than the plain one',function(){
  artOnly(Object.keys(SHIPPED));
  try{
    const seen={};
    for(let kg=20;kg<=7e9;kg*=1.004)for(let i=0;i<4;i++){const p=A.thingPick(kg,'v'+i+Math.round(kg));if(p)seen[p.scene]=1}
    is(Object.keys(SHIPPED).filter(s=>!seen[s]),[],'never told');
    const n={cow:0,cowmoon:0};for(let i=0;i<800;i++)n[A.thingPick(680,'c'+i,['helicopter']).scene]++;
    /* three to one: 600 of 800, within 60 */
    ok(Math.abs(n.cowmoon-600)<60,JSON.stringify(n));
  }finally{artOnly(ALL)}
});

t('the same workout tells the same fact',function(){
  const s=SS[SS.length-1];
  is(A.shareFact(s),A.shareFact(s));
  is(A.shareFact(JSON.parse(JSON.stringify(s))).day,A.shareFact(s).day);
});
t('two workouts in a row of the real history never tell the same object',function(){
  let pairs=0;
  for(let i=1;i<SS.length;i++){
    const a=A.shareFact(SS[i-1]), b=A.shareFact(SS[i]);
    if(!a||!b)continue;
    const before=A.thingPick(A.sessionStats(SS[i-1]).vol,SS[i-1].id);
    ok(b.day.id!==before.id,SS[i].date+' repeats '+before.id);pairs++;
  }
  ok(pairs>=10,'only '+pairs+' pairs checked');
});
t('the fact is the session tonnage, its count true to it, and the year adds this year only',function(){
  const s=SS[SS.length-1], f=A.shareFact(s);
  let vol=0;(s.entries||[]).forEach(en=>(en.sets||[]).forEach(x=>{if(x.done&&!x.warm&&!x.odd&&x.reps>0)vol+=(x.w||0)*x.reps}));
  is(f.day.total,Math.round(A.sessionStats(s).vol));
  ok(Math.abs(f.day.n*MASS[f.day.id]-A.sessionStats(s).vol)<=(f.day.rough?.125:.05)*A.sessionStats(s).vol,'n is not total ÷ mass');
  ok(!f.year||f.year.how!=='part','the year row holds a count, not a part');
  const y=s.date.slice(0,4);
  const year=SS.filter(x=>x.date.slice(0,4)===y&&x.date<=s.date).reduce((m,x)=>m+A.sessionStats(x).vol,0);
  is(f.yearKg,Math.round(year));
});

t('an object without its picture is never offered (Ivan will upload them; until then a gap, never a broken card)',function(){
  artOnly(['elephantrun']);
  try{
    /* 12,450 kg is 2.075 elephants, 3.7 % from two; the plain elephant and the leg press have no picture */
    const p=A.thingPick(12450,'s1');
    is([p.id,p.scene,p.how,p.n],['elephant','elephantrun','many',2]);
    is(A.thingPick(150,'s1'),null);
    artOnly([]);
    const facts=SS.slice(-30).map(x=>A.shareFact(x));
    ok(facts.every(x=>x===null),'with no picture a fact was still told');
  }finally{artOnly(ALL)}
});
t('with the pictures in the app now, every fact of the real history names an object that has one',function(){
  artOnly(Object.keys(SHIPPED));
  try{
    const bad=SS.map(x=>A.shareFact(x)).filter(f=>f&&(!SHIPPED[f.day.scene]||(f.year&&!SHIPPED[f.year.scene])));
    is(bad.length,0,'facts naming an object without a picture');
  }finally{artOnly(ALL)}
});
t('the list of pictures and the folder agree: every listed picture is there, every picture there is listed',function(){
  const dir=path.join(__dirname,'..','public','img','things');
  const files=fs.existsSync(dir)?fs.readdirSync(dir).filter(f=>!f.startsWith('.')):[];
  const listed=Object.keys(SHIPPED).map(id=>id+'.'+SHIPPED[id]).sort();
  is(files.sort(),listed,'public/img/things against data/body-things-art.js');
  Object.keys(SHIPPED).forEach(id=>ok(ALL.indexOf(id)>=0,id+' is not a scene of the card'));
  is(new Set(ALL).size,ALL.length,'one scene of two objects');
  /* 38 that were there and 48 more; b747 and mriya stay out (Ivan, 22 Dec: «просто видали») */
  is([Object.keys(SHIPPED).length,ALL.filter(x=>!SHIPPED[x]).sort()],[86,['b747','mriya']]);
});
t('every scene has its own line in both languages, none told twice, no construction worn out',function(){
  const bad=[], by={en:{},uk:{}}, open={};
  Object.keys(SHIPPED).forEach(id=>{
    const big=MASS[Object.keys(SCENES).find(k=>SCENES[k].indexOf(id)>=0)]>=36000;
    ['one','many','part'].forEach(k=>{
      const e=A.STR['things.'+k+'.'+id];
      if(!e){if((k==='one'&&id!=='hen')||k==='many'||(k==='part'&&big))bad.push(id+': no '+k);return}
      ['en','uk'].forEach(l=>{const s=e[l];
        if(by[l][s])bad.push(id+' says what '+by[l][s]+' says: '+s);by[l][s]=id;
        if(/[—–]/.test(s))bad.push(id+': a dash');
        if(s.length>(k==='one'?72:70))bad.push(id+' '+l+' '+k+' is long, '+s.length+': '+s);
        if(k==='one'){const w=l+' '+s.toLowerCase().split(/[\s,.]+/).slice(0,2).join(' ');open[w]=(open[w]||0)+1}});
    });
  });
  Object.keys(open).forEach(w=>{if(open[w]>3)bad.push(open[w]+' lines open with "'+w+'"')});
  is(bad,[]);
});

t('every object has both languages and a source row',function(){
  const reg=fs.readFileSync(path.join(__dirname,'..','docs','science','sources.md'),'utf8');
  const dom=fs.readFileSync(path.join(ROOT,'domain','share-things.js'),'utf8');
  const card=fs.readFileSync(path.join(ROOT,'ui','share-card.js'),'utf8');
  const miss=[];
  A.SHARE_THINGS.forEach(x=>{
    /* The card names each key in full (SHARE_THING_KEY, SHARE_WHAT_KEY): an
       object missing there would draw no noun. */
    ['thing','what'].forEach(k=>{if(card.indexOf(x.id+":'share."+k+'.'+x.id+"'")<0)miss.push(x.id+': not in the card\'s '+k+' table')});
    ['thing.','what.'].forEach(k=>{
      const e=A.STR['share.'+k+x.id];
      if(!e||!e.en||!e.uk)miss.push(x.id+': no '+k+' in both languages');
      else if(k==='thing.'){
        if(!(e.en.one&&e.en.other))miss.push(x.id+': English noun lacks one/other');
        if(!(e.uk.one&&e.uk.few&&e.uk.many&&e.uk.other))miss.push(x.id+': Ukrainian noun lacks a form');
      }
    });
    const w=A.STR['things.w.'+x.id];if(!w||!w.en||!w.uk)miss.push(x.id+': no line for what one weighs');
    const c='THING_'+x.id.toUpperCase(), tag=(new RegExp('const '+c+'=[\\d.e]+;\\s*// @source (S\\d+)').exec(dom)||[])[1];
    if(!tag)miss.push(x.id+': no tagged constant');
    else if(!new RegExp('\\| '+tag+' \\| `'+c+'`').test(reg))miss.push(x.id+': no row '+tag+' naming '+c);
  });
  is(miss,[]);
});

t('the record card: the heaviest set of the workout against the heaviest before it',function(){
  /* Find a real workout that set a new heaviest set on some lift. */
  let found=null;
  for(let i=SS.length-1;i>=0&&!found;i--){
    const w=A.shareWorkout(SS[i],60); if(w&&w.hero)found={s:SS[i],w:w};
  }
  ok(found,'no workout of the real history set a new heaviest set');
  const h=found.w.hero, id=h.exId, s=found.s;
  let now=0,was=0,wasDate='';
  (s.entries||[]).forEach(en=>{if(en.exId===id)(en.sets||[]).forEach(x=>{if(x.done!==false&&!x.warm&&!x.odd&&x.reps>0&&x.w>now)now=x.w})});
  SS.filter(x=>x.id!==s.id&&x.date<=s.date).forEach(x=>(x.entries||[]).forEach(en=>{if(en.exId===id)(en.sets||[]).forEach(y=>{
    if(y.done!==false&&!y.warm&&!y.odd&&y.reps>0&&(y.w>was||(y.w===was&&x.date<wasDate)))was=y.w,wasDate=x.date})}));
  is(h.w,now,'the hero weight');
  is(h.was.w,was,'what it beat');
  is(h.gain,now-was,'the gain');
  ok(h.line.length>=2&&h.line[h.line.length-1].w===now,'the line does not end on today');
});
t('a workout of 60 minutes and 12,450 kg moves 208 kg a minute',function(){
  /* 12,450 / 60 = 207.5 → 208 */
  const s={id:'x1',date:'2026-12-15',entries:[{exId:SS[0].entries[0].exId,sets:[{w:100,reps:124.5,done:true}]}]};
  const w=A.shareWorkout(s,60);
  is(w.vol,12450);is(w.perMin,208);
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
