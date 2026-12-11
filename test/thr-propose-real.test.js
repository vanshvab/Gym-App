/* OVERHUMAN — a threshold proposal never comes from an easy session and never lowers what is in force

   What was wrong (A3 audit, D4), on the owner's real history (fixture
   garmin-ivan-anon.json, dates moved back 210 days), nothing typed:
   thrPropose('2026-05-07') proposed a threshold heart rate of 122 and a
   power threshold of 88 W, both from a 22-minute easy indoor ride on
   2026-03-29 (average 122 bpm, 93 W). The threshold heart rate in force that
   day is the app's estimate, 172.2 (rest 59.9 + 0.85 × (192 − 59.9),
   test/train-load-real.test.js). Accepting them moved that ride's Load from
   about 9 to 62 — a threshold set too low multiplies Load by its square.
   The comparison was made only against a TYPED value, so with none typed
   anything passed, and the "best average" of an easy ride was taken for a
   test.

   The rule (load-model.md 2.6, "the app never proposes a lower value"):
     - heart rate: only above the threshold in force, estimate included;
     - a first power or pace threshold (none in force): only from a session
       that was hard by heart rate — its average at least zone 4 of the
       threshold heart rate in force (≥ 94 %, thresholds.js ZONES.hr);
       a session with no heart rate proves nothing and proposes nothing.
   Expected values worked out by hand from the fixture records below.

     node test/thr-propose-real.test.js                                     */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js','domain/meso.js',
  'domain/activities.js','domain/endur-stats.js','domain/thresholds.js','domain/train-load.js'];
const FIX=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','garmin-ivan-anon.json'),'utf8'));
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['en-US']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
function near(got,want,label,tol){tol=tol==null?0.005:tol;if(typeof got!=='number'||!(Math.abs(got-want)<=tol))throw new Error((label||'')+' got '+got+', want '+want)}
const A=boot();
A.ST=A.blank(); A.ST.sessions=[]; A.ST.mesos=[]; A.ST.thr={};
A.ST.activities=JSON.parse(JSON.stringify(FIX.acts)).map((a,i)=>Object.assign({id:'r'+i},a));
A.ST.daily=JSON.parse(JSON.stringify(FIX.days));
const kinds=d=>A.thrPropose(d).map(p=>p.kind);

t('the fixture still holds the easy ride of 2026-03-29: 22.3 min, 122 bpm, 93 W',()=>{
  const a=A.ST.activities.find(x=>x.date==='2026-03-29'&&x.type==='spin');
  ok(a&&a.dur===22.3&&a.hr===122&&a.pw===93,JSON.stringify(a));
});
t('2026-05-07: no heart-rate threshold of 122 under the 172.2 in force, and no 88 W from an easy ride',()=>{
  const k=kinds('2026-05-07');
  ok(k.indexOf('hr')<0,'proposed heart rate '+JSON.stringify(A.thrPropose('2026-05-07').find(p=>p.kind==='hr')));
  ok(k.indexOf('power')<0,'proposed power '+JSON.stringify(A.thrPropose('2026-05-07').find(p=>p.kind==='power')));
});
t('2025-01-26: the hard 44.6-min run of 2025-01-25 (7.5 km, 170 bpm) still gives pace and heart rate',()=>{
  /* in force: rest 51.2, max 190 (third highest to that day), 51.2 + 0.85 × 138.8 = 169.18;
     170 / 169.18 = 1.005 → zone 5, hard. Pace 7500 m / 2676 s = 2.8027 m/s; heart rate 170 > 169.18 */
  const p=A.thrPropose('2025-01-26'), pace=p.find(x=>x.kind==='pace'), hr=p.find(x=>x.kind==='hr');
  ok(pace&&hr,'got '+JSON.stringify(p));
  near(pace.v,7500/(44.6*60)); ok(pace.date==='2025-01-25','from '+pace.date);
  ok(hr.v===170,'hr '+hr.v); near(hr.was,169.18,'was',0.01);
});
t('a first threshold needs a hard session: the same easy ride proposes nothing, the same ride at 165 bpm proposes 88 W',()=>{
  /* 165 / 172.2 = 0.958 → zone 4 (94–99 %): hard. 93 × 0.95 = 88.35 → 88 */
  const a=A.ST.activities.find(x=>x.date==='2026-03-29'&&x.type==='spin');
  a.hr=165; A.ST=Object.assign({},A.ST);
  const p=A.thrPropose('2026-05-07').find(x=>x.kind==='power');
  ok(p&&p.v===88,'got '+JSON.stringify(p));
  delete a.hr; A.ST=Object.assign({},A.ST);
  ok(!A.thrPropose('2026-05-07').some(x=>x.kind==='power'),'a ride with no heart rate proves nothing');
  a.hr=122; A.ST=Object.assign({},A.ST);
});
console.log('\n'+pass+' passed, '+fail+' failed');
if(fail)process.exit(1);
