/* OVERHUMAN — a ramp, a cadence, sets and a step until the Lap button (Ivan, 25 Dec: «Додавай звісно. Працюй.»): the model,
   the files, the watch, the trainer, the advice and the calendar.
   Every expected number is worked out beside its check, from the integral or by hand, never read off the app.
     node test/workout-more.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/activities.js','domain/endur-stats.js','domain/thresholds.js','domain/train-load.js','domain/endur-records.js','domain/fuel.js','domain/fit.js','domain/garmin-ex.js','domain/garmin-workout.js','domain/workout-build.js','domain/swim-drills.js',
  'domain/workout-verdict.js','domain/imports.js','domain/snow-runs.js','domain/import-tracks.js','domain/workout-file.js','domain/workout-read.js','domain/calendar.js','domain/ble.js','domain/ble-session.js'];
const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,TextEncoder,TextDecoder,Uint8Array,DataView,navigator:{languages:['en-US']},localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
vm.createContext(ctx);
const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n'), names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
vm.runInContext(src+'\n;globalThis.A={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST},set ST(v){ST=v}};',ctx);
const A=ctx.A;
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+'\n got '+x+'\n want '+y)};
const near=(g,w,tol,m)=>{if(typeof g!=='number'||!(Math.abs(g-w)<=tol))throw new Error((m||'')+' got '+g+' want '+w)};
const D=A.today(), ago=n=>A.addDays(D,-n);
const fresh=()=>{A.ST=A.blank();A.ST.activities=[];A.ST.daily={};A.thrSet('power','bike',200,ago(300));A.thrSet('pace','run',4,ago(300));A.thrSet('css','swim',1.2,ago(300));A.save()};
const S=(k,sec,m,lo,hi,ramp,o)=>Object.assign({id:'s'+Math.random(),k,dur:sec==='lap'?{t:'lap',v:0}:{t:'time',v:sec},tgt:m?Object.assign({m,lo,hi},ramp?{ramp}:{}):null},o||{});
const W=(sport,...steps)=>({id:'w',name:'x',sport,steps}), R=(n,...steps)=>({id:'r'+Math.random(),k:'rep',n,steps});

/* ---------- a ramp ---------- */
t('150 to 250 W over 10 min at 200 W threshold is its integral, not its middle: load 17.59 and not 16.67',()=>{
  /* 30-second averages run evenly from 0.7625 to 1.2375 of the threshold; the mean of x⁴ over that is (b⁵−a⁵)/5(b−a) = 1.1135;
     10 min × √1.1135 × 100 = 17.587. The app's seconds give 17.590. The middle would say 10/60 × 1² × 100 = 16.667. */
  fresh();['up','down'].forEach(r=>{const T=A.stwTotals(W('bike',S('work',600,'power',75,125,r)),D);near(T.load,17.587,.01,r);is(T.sec,600)});
  near(A.stwTotals(W('bike',S('work',600,'power',75,125)),D).load,16.667,.001,'the same two numbers as a range mean what they meant');
});
t('a ramp in pace and in the pool: the squared and the cubed speed, each integrated',()=>{
  fresh();
  /* 80 → 100 %: (0.8²+0.8·1+1²)/3 = 0.81333, × 10/60 × 100 = 13.556 (the middle: 13.5); metres 600 s × 4 m/s × 0.9 = 2160 */
  const T=A.stwTotals(W('run',S('work',600,'pace',80,100,'up')),D);near(T.load,13.556,.002);near(T.m,2160,.001);
  /* (1⁴−0.8⁴)/(4·0.2) = 0.738, × 16.667 = 12.3 */
  near(A.stwTotals(W('swim',S('work',600,'css',80,100,'down')),D).load,12.3,.002);
  near(A.stwSec({k:'work',dur:{t:'dist',v:2160},tgt:{m:'pace',lo:80,hi:100,ramp:'up'}},'run',D),600,.001,'and back: 2160 m take 10 min');
});
t('a ramp goes through the zones it crosses, 40 to 120 % in 400 s',()=>{
  fresh();
  /* 0.2 % a second; a percent is rounded, so the zones end at 55.5, 75.5, 90.5 and 105.5 %: 77.5 · 100 · 75 · 75 · 72.5 s */
  A.stwTotals(W('bike',S('work',400,'power',40,120,'up')),D).zones.forEach((z,i)=>near(z,[77.5,100,75,75,72.5][i],1,'zone '+(i+1)));
});
t('a long ramp keeps its length: 25 min 1 s inside 3 repeats is 75 min 3 s',()=>{fresh();const T=A.stwTotals(W('bike',R(3,S('work',1501,'power',60,90,'up'))),D);is([T.sec,Math.round(T.zones.reduce((a,b)=>a+b))],[4503,4503])});
t('a phone that knows no ramps reads a range with the same middle, and what is not a ramp is refused',()=>{
  fresh();const s=S('work',600,'power',75,125,'down');is([s.tgt.lo<=s.tgt.hi,A.stwEnds(s.tgt),A.stwCheck(W('bike',s))],[true,[125,75],[]]);
  is(A.stwCheck(W('bike',S('work',600,'power',75,125,'sideways'))),['target']);is(A.stwCheck(W('bike',S('work','lap','power',75,125,'up'))),['target'],'no length, no ramp');
  is(A.stwRamp('pace',90,70),{m:'pace',lo:70,hi:90,ramp:'down'});is(A.stwIds([s])[0].tgt,s.tgt);
});
t('aimed by heart rate instead, a ramp still goes from its first zone to its last',()=>{fresh();const g=A.stwAim([S('work',600,'power',60,100,'down')],'hr')[0].tgt;is(g,{m:'hr',lo:81,hi:99,ramp:'down'})});   // zone 2 begins at 81 %, zone 4 ends at 99 %
t('stairs for a watch: ten of a minute, from 75–80 to 120–125 %, and a run\u2019s kilometres are not cut in even metres',()=>{
  fresh();const l=A.stwStairs(S('work',600,'power',75,125,'up'),'bike',D);is([l.length,l[0].tgt.lo,l[0].tgt.hi,l[9].tgt.hi,l.reduce((a,x)=>a+x.dur.v,0)],[10,75,80,125,600]);
  const m=A.stwStairs({k:'work',dur:{t:'dist',v:2160},tgt:{m:'pace',lo:80,hi:100,ramp:'up'}},'run',D);is([m.length,m.reduce((a,x)=>a+x.dur.v,0)],[10,2160]);
  near(m[0].dur.v,60*4*.81,1,'the first minute at 80–82 %');near(m[9].dur.v,60*4*.99,1,'the last at 98–100 %');
});
/* ---------- until the Lap button ---------- */
t('a step until Lap: the total is what is known, said to be more, and the load is not guessed',()=>{
  fresh();const T=A.stwTotals(W('run',S('warm','lap','pace',70,80),S('work',2520,'pace',90,90)),D);is([T.sec,T.unknown,T.laps,T.load],[2520,1,1,null]);
  const U=A.stwTotals(W('run',S('work',3600,'pace',90,90),S('rest','lap',null)),D);near(U.load,81,.001,'a rest with no target leaves the load of the rest: 0.9² × 100');is([U.unknown,U.laps],[1,1]);
  is(A.stwTotals(W('run',R(4,S('work',600,'pace',90,90),S('rest','lap',null))),D).laps,4);is(A.stwCheck(W('bike',S('work','lap','power',90,90))),[]);
});
t('in the calendar it is "from 42 min", never "42 min", with no distance and no load; hard work until Lap is a hard day',()=>{
  fresh();const x=A.calEntry({date:D,sport:'run'},W('run',S('warm','lap','pace',70,80),S('work',2520,'pace',98,98)));is(A.calPlan(x),{min:null,load:null,dist:null,from:42});is(A.calHard(x),'hard');
  is(A.calHard(A.calEntry({date:D,sport:'run'},W('run',S('warm','lap','pace',70,80),S('work',1200,'pace',70,80)))),'easy');
});
/* ---------- cadence and sets ---------- */
t('the cadence of a sprinting runner fits, a slip of the finger does not',()=>{const c=(lo,hi)=>A.stwCheck(W('run',S('work',60,'pace',100,100,'',{cad:{lo,hi}})));is([c(205,220),c(170,180),c(17,90),c(170,1800)],[[],[],['cad'],['cad']])});
t('3 × (5 × 1 min hard, 1 min easy, then 4 min): 42 min, 15 hard minutes, 33 steps',()=>{
  fresh();const w=W('bike',R(3,R(5,S('work',60,'power',110,110),S('rest',60,'power',50,50)),S('rest',240,'power',50,50))), T=A.stwTotals(w,D);is([T.sec,T.zones[4],T.steps,A.stwCheck(w)],[2520,900,33,[]]);
});
/* ---------- files ---------- */
const z=w=>A.wofZwo(w).text||A.wofZwo(w);
t('.ZWO: a ramp is a Ramp from where it starts to where it ends, with its cadence; read back it is the same workout',()=>{
  fresh();const w=W('bike',S('warm',600,'power',45,75,'up'),S('work',600,'power',64,106,'up',{cad:{lo:90,hi:90}}),S('work',300,'power',60,95,'down'),S('cool',300,'power',40,65,'down')), x=z(w);
  ['<Warmup Duration="600" PowerLow="0.45" PowerHigh="0.75"/>','<Ramp Duration="600" PowerLow="0.64" PowerHigh="1.06" Cadence="90"/>','<Ramp Duration="300" PowerLow="0.95" PowerHigh="0.6"/>','<Cooldown Duration="300" PowerLow="0.65" PowerHigh="0.4"/>'].forEach(s=>{if(!x.includes(s))throw new Error('no '+s+' in '+x)});
  const r=A.wrdZwo(x);is(r.w.steps.map(s=>[s.k,s.tgt.lo,s.tgt.hi,s.tgt.ramp]),[['warm',45,75,'up'],['work',64,106,'up'],['work',60,95,'down'],['cool',40,65,'down']]);is(A.wrdKey(r.w),A.wrdKey(w));
});
t('.ZWO: a ramp inside work and rest is not flattened into an interval, and sets are written out',()=>{
  fresh();const x=z(W('bike',R(3,S('work',60,'power',90,120,'up'),S('rest',60,'power',50,50))));is([(x.match(/<Ramp /g)||[]).length,/IntervalsT/.test(x)],[3,false]);
  const y=z(W('bike',R(3,R(5,S('work',60,'power',110,110),S('rest',60,'power',50,50)),S('rest',240,'power',50,50))));is([(y.match(/<IntervalsT Repeat="5"/g)||[]).length,(y.match(/Duration="240"/g)||[]).length],[3,3]);
});
t('.ZWO has no "until Lap": the step is named, not given a time',()=>{fresh();const s=S('work','lap','power',90,90);is(A.wofZwo(W('bike',s)),{err:'unfit',steps:[{id:s.id,why:'lap'}]})});
t('.FIT: open length, stairs said to be stairs, a runner\u2019s 180 steps as 90 turns; read back 180 again',()=>{
  fresh();const w=W('run',S('warm','lap','pace',70,80),S('work',300,'pace',90,90,'',{cad:{lo:170,hi:180}}),S('work',300,'pace',80,100,'up')), f=A.wofFit(w,D);is(f.stairs,true);is(A.wofFit(W('run',S('work',300,'pace',80,100)),D).stairs,undefined);
  const m=A.gwFitSteps(A.gwCardio(w,D).model);is([m[0].durationType,m[0].durationValue,m[1].secondaryCustomTargetValueLow,m[1].secondaryCustomTargetValueHigh,m.length],[5,0,85,90,7]);
  const r=A.wrdFit(f.bytes,()=>({speed:4}));is([r.w.steps[0].dur,r.w.steps[1].cad,r.w.steps.length],[{t:'lap',v:0},{lo:170,hi:180},7]);
  is(A.gwFitSteps(A.gwCardio(W('bike',S('work',60,'power',90,90,'',{cad:{lo:90,hi:95}})),D).model)[0].secondaryCustomTargetValueLow,90,'a rider\u2019s stay as they are');
});
/* ---------- a trainer ---------- */
t('a trainer follows a ramp watt by watt and waits for the Lap button',()=>{
  fresh();const p=A.bleCtlPlan(W('bike',S('work',100,'power',75,125,'up'),S('rest','lap','power',50,50),S('work',60,'power',100,100)),D), c=A.bleCtlNew(p,0), w=s=>{const b=A.bleCtlTick(c,s*1000);return b?b[1]+b[2]*256:null};
  is([w(0),w(50),w(50.2),w(99.9)],[150,200,null,250]);is([w(100),w(5000)],[100,null],'held until it is pressed');A.bleCtlLap(c,5000e3);is([w(5000),A.bleCtlAt(p,5010,c.ends).left],[200,50]);w(5061);is(c.done,true);
});
/* ---------- advice ---------- */
t('a ramp is measured by what it holds, not by its last second, and is brought down to the best',()=>{
  fresh();A.thrSet('power','bike',250,ago(200));for(let i=1;i<=20;i++)A.ST.activities.push({id:'a'+i,type:'bike',date:ago(i*3),dur:60,dist:30,pw:170,np:175,best:i===7?{60:420,300:300,1200:260}:{60:240,300:200,1200:180}});A.save();
  const v=(lo,hi,sec)=>A.verStep(S('work',sec,'power',lo/2.5,hi/2.5,'up'),'bike',D,1);
  /* 150→310 W in 10 min: its last 5 min average 270, under the best 300; the end alone passes 300 */
  is(v(150,310,600),null);
  /* 250→400 W in 20 min: the last 5 min average 381 against 300. The end that averages 300 there: (120−100·0.125)/0.875 = 122.857 % */
  const h=v(250,400,1200);is([h.v,h.best,h.s,h.tgt],[400,300,300,{m:'power',lo:100,hi:122.857,ramp:'up'}]);is(A.verStep(Object.assign(S('work',1200),{tgt:h.tgt}),'bike',D,1),null,'one tap is enough');
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
