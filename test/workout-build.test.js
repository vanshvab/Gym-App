/* OVERHUMAN — structured endurance workouts: the model (🚴 builder, step 1)

   A workout is a list of steps (warm-up / work / rest / cool-down), each
   lasting a time or a distance, aimed at a percent of a threshold (power,
   heart rate, run pace, swim critical speed) as one value or a range,
   with repeat blocks that can nest. Targets are stored as percent of the
   threshold, so a workout stays right when the threshold moves; watts and
   paces are worked out on the date it is done.

   Planned load is B1's formula (docs/redesign/load-model.md 2.1) applied to
   each step's target mid-point: power and run pace (t·f²·100), swim (t·f³·100),
   heart rate (Banister). Expected values are worked by hand in the comment
   beside each one; the property check rebuilds the totals with its own
   recursive walk, not the code's.

     node test/workout-build.test.js                                       */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'domain/activities.js','domain/endur-stats.js','domain/thresholds.js','domain/train-load.js','domain/workout-build.js'];

function boot(mem){
  mem=mem||{};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['en-US']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return {A:ctx.__api,mem};
}

let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
function is(got,want,label){if(JSON.stringify(got)!==JSON.stringify(want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
function near(got,want,label,tol){tol=tol==null?0.05:tol;if(typeof got!=='number'||!(Math.abs(got-want)<=tol))throw new Error((label||'')+' got '+got+', want '+want)}

const {A,mem}=boot();
const fresh=()=>{A.ST=A.blank();A.ST.activities=[];A.ST.daily={};return A.ST};
const D='2026-12-10';
const step=(k,sec,m,lo,hi,o)=>Object.assign({k,dur:{t:'time',v:sec},tgt:m?{m,lo,hi:hi==null?lo:hi}:null},o||{});
const rep=(n,steps)=>({k:'rep',n,steps});
const W=(sport,steps)=>({id:'w',name:'x',sport,steps});

/* ---------- totals ---------- */
t('a bike workout: time, planned load and time in zones',()=>{
  fresh();
  /* 10 min at 60 %, 3 × (10 min at 95–105 % + 5 min at 50 %), 5 min at 50 %
     load: weighted power, as for the ride itself: 73.427, worked out apart from the app second by second in Python
     (added up step by step it was 64.33, so the same hour ridden to the letter read as 14 % over plan)
     time 10 + 45 + 5 = 60 min
     zones (power: <56 · 56–75 · 76–90 · 91–105 · >105): 60 % → 2, 100 % → 4, 50 % → 1 */
  const r=A.stwTotals(W('bike',[step('warm',600,'power',60),rep(3,[step('work',600,'power',95,105),step('rest',300,'power',50)]),step('cool',300,'power',50)]),D);
  is(r.sec,3600); near(r.load,73.427,'load',0.001); is(r.zones,[1200,600,0,1800,0]); is(r.open,0); is(r.steps,8);
});
t('a run with a distance step takes its time from the target pace and the threshold',()=>{
  const st=fresh(); A.thrSet('pace','run',4.0,'2026-01-01');
  /* 2 km at 80 % of 4.0 m/s = 3.2 m/s → 625 s; load 625/3600·0.8²·100 = 11.11 */
  const r=A.stwTotals(W('run',[{k:'work',dur:{t:'dist',v:2000},tgt:{m:'pace',lo:80,hi:80}}]),D);
  is(r.sec,625); near(r.load,11.11,'',0.01); is(r.m,2000);
  /* the same step with no threshold: its time is unknown, said so, never guessed */
  fresh();
  const u=A.stwTotals(W('run',[{k:'work',dur:{t:'dist',v:2000},tgt:{m:'pace',lo:80,hi:80}}]),D);
  is(u.sec,0); is(u.unknown,1); is(u.load,null,'no load without the time');
});
t('a swim counts the cube of its speed',()=>{
  fresh();
  /* 10 min at 90 % of critical speed: 10/60·0.9³·100 = 12.15 */
  near(A.stwTotals(W('swim',[step('work',600,'css',90)]),D).load,12.15,'',0.01);
});
t('a heart-rate target uses the B1 heart-rate formula at that heart rate',()=>{
  const st=fresh(); A.thrSet('max','all',190,'2026-01-01'); A.thrSet('rest','all',50,'2026-01-01'); A.thrSet('hr','all',169,'2026-01-01');
  /* 45 min at 140/169 = 82.84 %: loadHr(45, 140) = 38.1 (worked in test/train-load.test.js) */
  near(A.stwTotals(W('run',[step('work',2700,'hr',140/169*100)]),D).load,38.1);
});
t('a step with no target counts its time, not a load',()=>{
  fresh();
  const r=A.stwTotals(W('bike',[step('work',600,'power',100),step('rest',300,null)]),D);
  is(r.sec,900); near(r.load,16.67,'',0.01); is(r.open,1,'one step without a target');
});
t('every bike template: the plan is the load of the ride ridden to the letter; one steady step stays as it was',()=>{
  fresh(); A.thrSet('power','bike',250,'2026-01-01');
  Object.keys(A.STW_TPL).filter(k=>A.STW_TPL[k].sports.indexOf('bike')>=0).forEach(function(k){
    const w=A.stwFromTpl(k,'bike'), r=A.stwTotals(w,D); if(r.open||r.unknown)return;
    const np=250*Math.sqrt(rideLoad(w.steps)/(r.sec/36));
    near(r.load,A.loadOfAct({type:'bike',date:D,dur:r.sec/60,np:np}).load,k,0.01);
  });
  near(A.stwTotals(W('bike',[step('work',3600,'power',100)]),D).load,100,'an hour at the threshold',1e-6);
  near(A.stwTotals(W('bike',[step('work',20,'power',120)]),D).load,0.8,'under 30 seconds: the plain average',1e-6);
});
t('a ride with a power part and a heart-rate part adds the two; a run keeps its own rule',()=>{
  fresh(); A.thrSet('max','all',190,'2026-01-01'); A.thrSet('rest','all',50,'2026-01-01'); A.thrSet('hr','all',169,'2026-01-01');
  near(A.stwTotals(W('bike',[step('work',3600,'power',100),step('work',2700,'hr',140/169*100)]),D).load,138.1);
  /* 10 min at 60 % and 10 at 100 % of the threshold pace: 6 + 16.67 */
  near(A.stwTotals(W('run',[step('work',600,'pace',60),step('work',600,'pace',100)]),D).load,22.67,'',0.01);
});
t('nested repeats multiply',()=>{
  fresh();
  /* 2 × (3 × 1 min + 1 min) = 8 leaf steps, 8 min */
  const r=A.stwTotals(W('bike',[rep(2,[rep(3,[step('work',60,'power',110)]),step('rest',60,'power',50)])]),D);
  is(r.steps,8); is(r.sec,480); near(r.load,13.914,'load',0.001);   // worked out in Python the same way
});
t('the flat list expands repeats in order, each leaf marked with its round',()=>{
  const f=A.stwFlat(W('bike',[step('warm',60,'power',50),rep(2,[step('work',60,'power',100),step('rest',30,'power',50)])]).steps);
  is(f.map(x=>x.k+x.dur.v),['warm60','work60','rest30','work60','rest30']);
  is(f.map(x=>x.round||0),[0,1,1,2,2]);
});
t('watts and paces for the date: from the threshold in force then',()=>{
  const st=fresh(); A.thrSet('power','bike',250,'2026-01-01'); A.thrSet('power','bike',300,'2026-12-01');
  /* 88–94 % of 250 = 220–235 W on 2026-11-01; of 300 = 264–282 W on 2026-12-10 */
  is(A.stwAbs({m:'power',lo:88,hi:94},'bike','2026-11-01'),{lo:220,hi:235,unit:'W'});
  is(A.stwAbs({m:'power',lo:88,hi:94},'bike',D),{lo:264,hi:282,unit:'W'});
  fresh(); is(A.stwAbs({m:'power',lo:88,hi:94},'bike',D),null,'no FTP: no watts');
});
t('a zone picked as a target becomes its range of percent',()=>{
  /* power zone 3 is 76–90 %, heart-rate zone 2 is 81–89 % (thresholds.js ZONES) */
  is(A.stwZoneTgt('power',3),{m:'power',lo:76,hi:90}); is(A.stwZoneTgt('hr',2),{m:'hr',lo:81,hi:89});
  is(A.stwZoneTgt('power',1),{m:'power',lo:40,hi:55}); is(A.stwZoneTgt('power',5),{m:'power',lo:106,hi:150});
});

/* ---------- property ---------- */
let seed=777; const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
function gen(depth){
  const n=1+Math.floor(rnd()*4), out=[];
  for(let i=0;i<n;i++){
    if(depth<3&&rnd()<0.3)out.push(rep(1+Math.floor(rnd()*4),gen(depth+1)));
    else{const lo=40+Math.round(rnd()*80),hi=lo+Math.round(rnd()*15);out.push(step(['warm','work','rest','cool'][Math.floor(rnd()*4)],30+Math.round(rnd()*900),rnd()<0.1?null:'power',lo,hi))}
  }
  return out;
}
/* totals written again: a recursive walk, multiplying by each repeat */
function walk(nodes,mult,acc){
  nodes.forEach(function(x){
    if(x.k==='rep'){walk(x.steps,mult*x.n,acc);return}
    acc.sec+=mult*x.dur.v; acc.steps+=mult;
    if(!x.tgt)acc.open+=mult;
  });
  return acc;
}
/* the load written again: every second of the ride in a list, 30-second windows by running totals */
function rideLoad(nodes){
  const f=[]; (function go(l){l.forEach(x=>{if(x.k==='rep')for(let i=0;i<x.n;i++)go(x.steps);else if(x.tgt)for(let i=0;i<x.dur.v;i++)f.push((x.tgt.lo+x.tgt.hi)/200)})})(nodes);
  if(!f.length)return 0;
  const p=[0]; f.forEach(x=>p.push(p[p.length-1]+x));
  let s=0; for(let i=30;i<p.length;i++)s+=((p[i]-p[i-30])/30)**4;
  return f.length/36*Math.sqrt(s/(p.length-30));
}
t('property: totals equal an independent walk of 300 random nested workouts',()=>{
  fresh();
  for(let i=0;i<300;i++){
    const steps=gen(1), w=W('bike',steps), r=A.stwTotals(w,D), e=walk(steps,1,{sec:0,steps:0,open:0}); e.load=rideLoad(steps);
    ok(r.sec===e.sec&&r.steps===e.steps&&r.open===e.open,'counts '+JSON.stringify([r.sec,r.steps,r.open])+' vs '+JSON.stringify([e.sec,e.steps,e.open]));
    ok(Math.abs(r.load-e.load)<1e-6,'load '+r.load+' vs '+e.load);
    ok(Math.abs(r.zones.reduce((a,b)=>a+b,0)+r.openSec-r.sec)<1e-9,'zones + open time = time');
  }
});

/* ---------- validation (negatives) ---------- */
t('an empty workout, a bad repeat, a bad duration or target are named, not built',()=>{
  is(A.stwCheck(W('bike',[])),['empty']);
  is(A.stwCheck(W('bike',[rep(0,[step('work',60,'power',100)])])),['repeat']);
  is(A.stwCheck(W('bike',[step('work',0,'power',100)])),['dur']);
  is(A.stwCheck(W('bike',[step('work',60,'power',110,90)])),['target']);
  is(A.stwCheck(W('bike',[step('work',60,'power',0)])),['target']);
  is(A.stwCheck(W('kayak',[step('work',60,null)])),['sport']);
  is(A.stwCheck(W('bike',[step('work',60,'css',90)])),['target'],'a swim target on a bike');
  is(A.stwCheck(W('bike',[step('work',60,'power',100)])),[]);
});
t('very long repeats and too deep nesting are refused',()=>{
  is(A.stwCheck(W('bike',[rep(100,[step('work',60,'power',100)])])),['repeat'],'at most 99 rounds');
  is(A.stwCheck(W('bike',[rep(2,[rep(2,[rep(2,[rep(2,[step('work',60,'power',100)])])])])])),['depth']);
  /* 99 × 99 × 1 min = 9 801 steps, 163 h */
  is(A.stwCheck(W('bike',[rep(99,[rep(99,[step('work',60,'power',100)])])])),['long']);
});

/* ---------- templates ---------- */
t('every template is a valid workout for each sport it offers',()=>{
  fresh(); A.thrSet('css','swim',1.25,'2026-01-01');               // a swim by metres lasts as long as it is swum
  const keys=Object.keys(A.STW_TPL); ok(keys.length>=5,'five templates at least');
  keys.forEach(function(k){
    A.STW_TPL[k].sports.forEach(function(sp){
      const w=A.stwFromTpl(k,sp);
      is(A.stwCheck(w),[],k+' '+sp); is(w.sport,sp); ok(w.tpl===k,'remembers its template');
      ok(A.stwTotals(w,D).sec>=20*60,k+' lasts at least 20 min');
    });
  });
  /* sweet spot is 88–93 % of threshold power in its work steps */
  const ss=A.stwFlat(A.stwFromTpl('sweetspot','bike').steps).filter(s=>s.k==='work');
  ok(ss.length&&ss.every(s=>s.tgt.lo===88&&s.tgt.hi===93),'sweet spot targets');
});
t('two workouts from one template share no step objects',()=>{
  const a=A.stwFromTpl('vo2','bike'), b=A.stwFromTpl('vo2','bike');
  a.steps[0].dur.v=1; ok(b.steps[0].dur.v!==1,'a template must be copied'); ok(a.id!==b.id);
});

/* ---------- state: saved, survives a reload, the newer decision wins a sync ---------- */
t('saved through save(), stamped, and back after a reload',()=>{
  fresh();
  const w=A.stwSave(A.stwFromTpl('threshold','bike'));
  ok(w.at>0&&w.off===false,'stamped and on');
  const B=boot(mem).A; B.load();
  const back=B.ST.stw.find(x=>x.id===w.id); ok(back,'not in the stored state');
  is(back.steps,w.steps);
});
t('editing keeps the id and stamps again; switching off keeps the record',()=>{
  fresh();
  const w=A.stwSave(A.stwFromTpl('endurance','bike')), at=w.at;
  const e=JSON.parse(JSON.stringify(w)); e.name='Long Sunday';
  const w2=A.stwSave(e);
  is(w2.id,w.id); is(A.ST.stw.length,1,'no copy'); ok(w2.at>at,'stamped later'); is(A.ST.stw[0].name,'Long Sunday');
  A.stwOff(w.id); is(A.ST.stw.length,1); is(A.ST.stw[0].off,true);
  is(A.stwList().length,0,'an off workout is not listed');
});
t('an invalid workout is not saved',()=>{
  fresh();
  is(A.stwSave(W('bike',[])),null); is((A.ST.stw||[]).length,0);
});

/* ---------- what is typed (Ivan, 24 Dec: «Я хочу ще прописувати») ---------- */
t('a time or a pace is read the way a person types it',()=>{
  is([['3:20',200],['3:5',185],['1:05:00',3900],['5',300],['45',2700],['59',3540],['60',60],['90',90],['99',99],['300',180],['320',200],['420',260],['1030',630],['10500',3900],['180',180],['190',190],['3,5',210],['3.5',210],[' 4:20 ',260],['0:45',45],[4,240]].map(x=>[x[0],A.stwClock(x[0])]),
    [['3:20',200],['3:5',185],['1:05:00',3900],['5',300],['45',2700],['59',3540],['60',60],['90',90],['99',99],['300',180],['320',200],['420',260],['1030',630],['10500',3900],['180',180],['190',190],['3,5',210],['3.5',210],[' 4:20 ',260],['0:45',45],[4,240]]);
  is(['','0','0:00','3:75','abc','::','-5','1:2:3:4',null].map(A.stwClock),[null,null,null,null,null,null,null,null,null],'and what is no time is nothing');
});
t('a distance: kilometres on a run or a ride, metres in the pool; the other one is understood',()=>{
  is([['5','run'],['1,5','run'],['0.4','run'],['400','run'],['42','bike'],['100','swim'],['1,5','swim'],['50','swim']].map(x=>A.stwMetres(x[0],x[1])),[5000,1500,400,400,42000,100,1500,50]);
  is(['','0','x','1:20'].map(v=>A.stwMetres(v,'run')),[null,null,null,null]);
});
t('a typed number is read back as it was typed: every pace, every watt and every beat, whatever the threshold',()=>{
  const bad=[];
  for(const thr of [2.71,3.333,4,4.76])for(let p=120;p<=900;p++){const f=A.stwPct(1000/p,thr);if(f<20||f>300)continue;if(A.stwMS(1000/(thr*f/100))!==A.stwMS(p))bad.push(['pace',thr,p])}
  for(const thr of [0.71,1.05,1.4])for(let p=50;p<=300;p++){if(A.stwMS(100/(thr*A.stwPct(100/p,thr)/100))!==A.stwMS(p))bad.push(['css',thr,p])}
  for(const thr of [148,163.5,172,233,251,317])for(let v=60;v<=450;v++)if(Math.round(thr*A.stwPct(v,thr)/100)!==v)bad.push([thr,v]);
  is(bad,[]);
});
t('a zone is told from typed numbers, and an edge a zone does not have is no edge',()=>{
  is(['power','hr','pace','css'].map(m=>[1,2,3,4,5].map(z=>A.stwZoneOf(A.stwZoneTgt(m,z)))),[1,1,1,1].map(()=>[1,2,3,4,5]));
  is([A.stwZoneOf({m:'pace',lo:78,hi:87.001}),A.stwZoneOf(null)],[0,0]);
  is([1,3,5].map(z=>[A.stwOpenLo(A.stwZoneTgt('power',z)),A.stwOpenHi(A.stwZoneTgt('power',z))]),[[true,false],[false,false],[false,true]]);
});
t('every other sport is built by heart rate',()=>{is(A.STW_METRICS.other,['hr']);is(A.stwCheck(W('other',[step('work',1800,'hr',80,89)])),[]);is(A.stwCheck(W('other',[step('work',1800,'power',80)])).length>0,true)});

console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
