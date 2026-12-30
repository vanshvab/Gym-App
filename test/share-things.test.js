/* OVERHUMAN — the fun-fact card says true arithmetic, has an object for every
   size of workout, and every object is drawn, worded and sourced.

   Ivan, 15 Dec: «вони не повинні бути оскаржені… доволі правдивими»;
   «під кожну вагу, чи діапазон ваги, повинна бути своя заготовка».

   The data: a Hevy export (test/fixtures/made), imported through
   the real adapter. The expected numbers are worked out here by hand from the
   published masses (docs/science/sources.md S77–S110, S260–S267), never read off the code.

     1. hand-worked counts: 12,450 kg is 2.075 elephants, said "≈ 2"; 41,000 kg
        is exactly one 737, said "1" with no "≈"; the halves below ten;
     2. coverage: every total from 100 kg to 50,000 t, on a log scale, has at
        least three objects that fit 1–20 times;
     3. the same workout tells the same fact; two workouts in a row of the real
        history do not tell the same object when another fits;
     4. an object is offered only when its picture is in the app
        (data/body-things-art.js, public/img/things/), and the list and the
        folder agree; every object has both languages and a source row;
     5. the record card's numbers are the real sets: the heaviest set of the
        workout against the heaviest before it.

     node test/share-things.test.js                                          */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','core/lang.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js',
  'domain/stimulus.js','domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js',
  'domain/training.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js',
  'domain/endur-stats.js','domain/import-formats.js','domain/imports.js','data/import.js','data/hevy.js',
  'data/body-things-art.js','domain/share-things.js','data/strings/share.js','data/strings/lift.js'];
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Set,Map,RegExp,Intl,isNaN,isFinite,Error,parseFloat,parseInt,
    render:()=>{},openLog:()=>{},toast:()=>{},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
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
const csv=fs.readFileSync(path.join(__dirname,'fixtures','made','hevy-full.csv'),'utf8');
ok(A.importCommit([A.importInspect('workouts.csv',csv)],{}),'the Hevy adapter refused the file');
const SS=A.ST.sessions.slice().sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(String(a.id)<String(b.id)?-1:1));
ok(SS.length>=20,'the fixture carried only '+SS.length+' sessions');
/* The list of pictures as it is in the app (data/body-things-art.js). The
   arithmetic below is about the objects themselves, so for it every object is
   given a picture; the tests of what is OFFERED set the list they mean. */
const SHIPPED=Object.assign({},A.THINGS_ART);
function artOnly(ids){Object.keys(A.THINGS_ART).forEach(k=>delete A.THINGS_ART[k]);ids.forEach(id=>{A.THINGS_ART[id]='png'})}
const ALL=A.SHARE_THINGS.map(x=>x.id);
artOnly(ALL);

/* The published masses, typed again here from the register (kg). */
const MASS={barbell:20,plate:25,labrador:33,fridge:69,washer:74,komodo:80,gorilla:180,grizzly:187,lion:190,
  moose:480,piano:483,camel:500,polarbear:500,cow:680,helicopter:683,cessna:762,curiosity:899,
  libertybell:940,horse:950,giraffe:1192,caravan:1429,hippo:1546,car:1540,shark:2000,van:2155,rhino:2300,
  yacht:3515,anchor:4000,tractor:4057,foodtruck:5670,elephant:6000,groomer:6030,trex:8200,orca:10000,roller:11555,
  hubble:12200,bus:14000,tram:17000,stonehenge:20000,excavator:21300,firetruck:29257,humpback:36000,lorry:40000,b737:41000,
  locomotive:85000,bluewhale:150000,b747:223850,liberty:254000,a380:277000,iss:420000,mriya:640000,vasa:1210000,
  shuttle:2041166,londoneye:2100000,saturnv:2800000,eiffel:10100000,pisa:14500000,titanic:53150000,carrier:101605000};

t('the masses are the published ones, one for one',function(){
  is(A.SHARE_THINGS.map(x=>[x.id,x.kg]),Object.keys(MASS).map(k=>[k,MASS[k]]));
  /* 100,000 long tons × 1016.047 kg = 101,604,700 kg; 52,310 long tons = 53,149,400 kg */
  ok(Math.abs(MASS.carrier-100000*1016.0469)<1000,'the carrier is 100,000 long tons');
  /* 4,500,000 lb × 0.45359237 kg/lb = 2,041,166 kg */
  ok(Math.abs(MASS.shuttle-4500000*0.45359237)<1,'the shuttle is 4.5 million lb');
  ok(Math.abs(MASS.titanic-52310*1016.0469)<1000,'the Titanic is 52,310 long tons');
  /* 173,500 lb × 0.45359237 = 78,698 kg */
});

t('12,450 kg is 2.075 African elephants, said "≈ 2"',function(){
  const e=A.shareFits(12450).find(x=>x.id==='elephant');
  ok(e,'the elephant does not fit 12,450 kg');
  ok(Math.abs(e.n-12450/6000)<1e-12&&Math.abs(e.n-2.075)<1e-12,'n='+e.n);
  is(A.shareCount(e.n),{v:2,exact:false});
});
t('below ten the count is in halves, from ten up in whole numbers',function(){
  /* 12,450 / 2,300 = 5.413 → 5.5; 12,450 / 1,750 = 7.114 → 7; 12,450 / 762 = 16.34 → 16 */
  is(A.shareCount(12450/2300),{v:5.5,exact:false});
  is(A.shareCount(12450/1750),{v:7,exact:false});
  is(A.shareCount(12450/762),{v:16,exact:false});
  is(A.shareCount(41000/41000),{v:1,exact:true});
  is(A.shareCount(3),{v:3,exact:true});
});
t('from a hundred up the count is in tens',function(){
  /* 2,105,000 / 1,540 = 1,366.9 → 1,370; 2,105,000 / 14,000 = 150.4 → 150; 99.4 stays 99 */
  is(A.shareCount(2105000/1540),{v:1370,exact:false});is(A.shareCount(2105000/14000),{v:150,exact:false});is(A.shareCount(99.4),{v:99,exact:false});
  is(A.shareCount(200),{v:200,exact:true});is(A.shareCount(205),{v:210,exact:false});
});
t('a weight stands beside several things at once, the one picked for it among the four shown (Ivan, 30 Dec: «кілька прикладів … а не один»)',function(){
  /* By hand for 2,105 t: 52.6 lorries of 40 t, 98.8 excavators of 21.3 t, 105.3 stones of 20 t (110), 350.8 elephants of 6 t; a 480 kg moose 4,385 times is past 2,000 */
  const pick=A.sharePick(2105000,'recap:2026'), L=A.shareMany(2105000,'recap:2026',pick,4), by=id=>(L.find(x=>x.id===id)||{}).shown;
  is([by('car'),by('lorry'),by('elephant'),by('excavator'),by('stonehenge')],[1370,53,350,99,110]);is(L.length,9);
  ok(L.findIndex(x=>x.id===pick.id)<4,'the pick is not among the four');
  for(let kg=100;kg<5e7;kg*=1.07){const p=A.sharePick(kg,'k'), l=A.shareMany(kg,'k',p,4), ids=l.map(x=>x.id);
    is(new Set(ids).size,ids.length,'twice at '+kg);ok(ids.length>=3&&ids.length<=9,ids.length+' things at '+kg);ok(ids.slice(0,4).indexOf(p.id)>=0,'the pick at '+kg);
    l.forEach(x=>{ok(x.n>=1&&x.n<=2000,x.id+' '+x.n);ok(Math.abs(x.n-kg/MASS[x.id])<1e-6*x.n,x.id)})}
  is(A.shareMany(19,'k',null,4),[]);
});
t('nothing is said of a total smaller than the lightest object, or larger than twenty of the heaviest',function(){
  is(A.shareFits(19).length,0);
  is(A.shareFits(0).length,0);
  is(A.sharePick(19,'x',null),null);
  is(A.shareFits(20*101605000+1).length,0);
});
t('every count fits 1 to 20 times: an object 21 times over is not offered',function(){
  /* 21 × 1,750 kg = 36,750 kg: the car no longer fits, the elephant (6.1) does */
  const f=A.shareFits(36750).map(x=>x.id);
  ok(f.indexOf('car')<0,'21 cars offered');
  ok(f.indexOf('elephant')>=0,'6 elephants not offered');
});

t('coverage, once every picture is in: every total from 100 kg to 50,000 t has at least three objects that fit',function(){
  const thin=[];
  for(let e=2;e<=7.7;e+=0.01){            // 10^2 kg … 10^7.7 kg ≈ 50,100 t
    const kg=Math.pow(10,e), n=A.shareFits(kg).length;
    if(n<3)thin.push(Math.round(kg)+' kg: '+n);
  }
  const top=A.shareFits(5e7).length;
  ok(top>=3,'50,000 t has '+top);
  is(thin,[],'totals with fewer than three objects');
});

t('the same workout tells the same fact',function(){
  const s=SS[SS.length-1];
  is(A.shareFact(s),A.shareFact(s));
  is(A.shareFact(JSON.parse(JSON.stringify(s))).day,A.shareFact(s).day);
});
t('two workouts in a row of the history never tell the same object when another fits',function(){
  let pairs=0;
  for(let i=1;i<SS.length;i++){
    const a=A.shareFact(SS[i-1]), b=A.shareFact(SS[i]);
    if(!a||!b)continue;
    const before=A.sharePick(A.sessionStats(SS[i-1]).vol,SS[i-1].id,null);
    if(A.shareFits(A.sessionStats(SS[i]).vol).length>1){
      ok(b.day.id!==before.id,SS[i].date+' repeats '+before.id);pairs++;
    }
  }
  ok(pairs>=10,'only '+pairs+' pairs checked');
});
t('the fact is the session tonnage divided by the mass, and the year adds this year only',function(){
  const s=SS[SS.length-1], f=A.shareFact(s);
  let vol=0;(s.entries||[]).forEach(en=>(en.sets||[]).forEach(x=>{if(x.done&&!x.warm&&!x.odd&&x.reps>0)vol+=(x.w||0)*x.reps}));
  is(f.day.total,Math.round(A.sessionStats(s).vol));
  ok(Math.abs(f.day.n-A.sessionStats(s).vol/MASS[f.day.id])<1e-9,'n is not total ÷ mass');
  const y=s.date.slice(0,4);
  const year=SS.filter(x=>x.date.slice(0,4)===y&&x.date<=s.date).reduce((m,x)=>m+A.sessionStats(x).vol,0);
  is(f.yearKg,Math.round(year));
});

t('an object without its picture is never offered (Ivan will upload them; until then a gap, never a broken card)',function(){
  artOnly(['elephant']);
  try{
    /* 12,450 kg: elephant 2.075 fits; rhino, car, hippo would too, but have no picture */
    const f=A.shareFits(12450).map(x=>x.id);
    is(f,['elephant']);
    is(A.sharePick(12450,'s1',null).id,'elephant');
    is(A.shareFits(150).length,0);
    is(A.sharePick(150,'s1',null),null);
    /* the catalogue still knows them all: what the card can say once the pictures are in */
    ok(A.shareFits(12450,true).length>=4,'the catalogue lost objects');
    artOnly([]);
    const facts=SS.slice(-30).map(x=>A.shareFact(x));
    ok(facts.every(x=>x===null),'with no picture a fact was still told');
  }finally{artOnly(ALL)}
});
t('the drawn scenes (22 Dec): a scene is drawn only when its picture is in the app, three times as often as the plain one, and the words stay the object\'s',function(){
  artOnly(['elephant','elephantpress']);
  try{
    let press=0;const N=400;
    for(let i=0;i<N;i++){
      const p=A.sharePick(12450,'w'+i,null);
      is(p.id,'elephant');
      ok(p.scene==='elephant'||p.scene==='elephantpress','scene '+p.scene);
      if(p.scene==='elephantpress')press++;
    }
    /* one plain slot and three of the scene: 3/4 of 400 = 300 */
    ok(press>260&&press<340,'the bench scene came '+press+' times of '+N);
    is(A.sharePick(12450,'w1',null),A.sharePick(12450,'w1',null),'the same workout draws the same scene');
    artOnly(['elephant']);
    for(let i=0;i<50;i++)is(A.sharePick(12450,'w'+i,null).scene,'elephant');
    /* the fridge has no plain picture: it is told only through the raccoons; 480 kg is 7 fridges (69 kg) */
    artOnly(['raccoonfridge']);
    const c=A.sharePick(480,'s',null);
    is([c.id,c.scene],['fridge','raccoonfridge']);
    /* the scenes in motion are kept for distance and speed (Ivan, 28 Dec) */
    const all=[].concat(...Object.values(A.SHARE_SCENES));
    ['tortoise','giraffebike','elephantrun','rabbit','pelican'].forEach(x=>ok(all.indexOf(x)<0,x+' is a scene of the lifted weight'));
  }finally{artOnly(ALL)}
});
t('with the pictures in the app now, every fact of the history draws a picture that is there',function(){
  artOnly(Object.keys(SHIPPED));
  try{
    const f=SS.map(x=>A.shareFact(x)).filter(Boolean);
    ok(f.length>=30,'only '+f.length+' facts');
    is(f.filter(x=>!SHIPPED[x.day.scene]||(x.year&&!SHIPPED[x.year.scene])).length,0);
    ok(f.some(x=>x.day.scene!==x.day.id),'no workout of the history draws a scene');
  }finally{artOnly(ALL)}
});
t('every picture has its true fact in both languages, short enough for two lines on the card (Ivan, 28 Dec: variant C)',function(){
  const bad=[];
  Object.keys(SHIPPED).forEach(id=>{const e=A.STR['share.fact.'+id];
    if(!e||!e.en||!e.uk)bad.push(id+': no fact');else if(e.en.length>70||e.uk.length>70)bad.push(id+': '+Math.max(e.en.length,e.uk.length)+' characters')});
  is(bad,[]);
});
t('the list of pictures and the folder agree: every listed picture is there, every picture there is listed',function(){
  const dir=path.join(__dirname,'..','public','img','things');
  const files=fs.existsSync(dir)?fs.readdirSync(dir).filter(f=>!f.startsWith('.')):[];
  const listed=Object.keys(SHIPPED).map(id=>id+'.'+SHIPPED[id]).sort();
  is(files.sort(),listed,'public/img/things against data/body-things-art.js');
  const scenes=[].concat(...Object.values(A.SHARE_SCENES));
  Object.keys(SHIPPED).forEach(id=>ok(ALL.indexOf(id)>=0||scenes.indexOf(id)>=0,id+' is neither an object of the card nor a scene of one'));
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
    const c='THING_'+x.id.toUpperCase(), tag=(new RegExp('const '+c+'=[\\d.]+;\\s*// @source (S\\d+)').exec(dom)||[])[1];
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
  ok(found,'no workout of the history set a new heaviest set');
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
