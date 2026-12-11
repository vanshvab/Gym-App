/* OVERHUMAN — a history read from its first day is not "Tired" for three weeks

   What was wrong (A3 audit, D3): Fitness and Fatigue started at 0 on the
   first day with load. Fatigue (7 days) fills in a week, Fitness (42 days)
   in months, so ANY history read Form = Fitness − Fatigue far below zero
   when Form is first shown: at a steady load, day 42 was −60 % ("tired",
   with the "Fatigue high for long" warning, which the deload signal uses as
   its recovery evidence when there is no watch), "building" until day 101.
   Closed form at a constant load: Form % = 1 − (1 − e^(−n/7)) / (1 − e^(−n/42)).
   On the owner's real history (garmin-ivan-anon.json, which starts mid-season
   — the watch was new, the training was not) days 42–120 read "tired" on 36
   mornings and warned on 30.

   The fix is the standard correction of an exponential average that starts
   from nothing (Kingma & Ba 2015, "Adam", §3 bias correction): divide by the
   weight the history has had so far, 1 − (1 − k)^n after n days. It is then a
   weighted average of the loads actually seen; a constant load reads Form 0,
   and after a few months it is the plain model again (at n = 300 the two
   differ by under 0.1 %). Expected values here come from that formula
   written out in this file, never from the code.

     node test/train-load-start.test.js                                     */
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
function near(got,want,label,tol){tol=tol==null?1e-9:tol;if(typeof got!=='number'||!(Math.abs(got-want)<=tol))throw new Error((label||'')+' got '+got+', want '+want)}
const A=boot(), D0='2026-01-01';
const fresh=()=>{A.ST=A.blank();A.ST.sessions=[];A.ST.activities=[];A.ST.mesos=[];A.ST.daily={};A.ST.thr={};return A.ST};
/* a day's load L carried by an activity at RPE 7 (100 an hour): L/100 hours */
const act=(date,L)=>({id:'a'+date,type:'other',date,dur:L/100*60,rpe:7});

/* the corrected walk, written out: raw EWMA divided by the weight seen so far;
   morning values are yesterday's end of day (0 before the first day) */
function walk(loads){
  const kF=1-Math.exp(-1/42),kT=1-Math.exp(-1/7); let F=0,T=0; const out=[];
  loads.forEach((L,i)=>{
    const n=i+1, mF=i?F/(1-Math.pow(1-kF,i)):0, mT=i?T/(1-Math.pow(1-kT,i)):0;
    F+=(L-F)*kF; T+=(L-T)*kT;
    out.push({F:F/(1-Math.pow(1-kF,n)),T:T/(1-Math.pow(1-kT,n)),F0:mF,T0:mT,pct:(mF-mT)/Math.max(mF,20)});
  });
  return out;
}

t('a steady 50 a day reads Form 0 and "steady" from day 42 on, with no warning (was −60 %, "tired")',()=>{
  /* a weighted average of fifty after fifty is fifty: Fitness = Fatigue = 50 */
  fresh(); for(let i=0;i<120;i++)A.ST.activities.push(act(A.addDays(D0,i),50));
  [42,62,101,120].forEach(n=>{
    const d=A.addDays(D0,n-1), s=A.loadState(d);
    near(s.fitness,50,'day '+n+' fitness',1e-6); near(s.fatigue,50,'day '+n+' fatigue',1e-6);
    near(s.formPct,0,'day '+n+' form %',1e-9); ok(s.word==='steady','day '+n+' word '+s.word);
    ok(!A.loadWarnings(d).some(w=>w.code==='tired'),'day '+n+' warns tired');
  });
});
t('a real step up still reads as work: 42 days at 50, then 8 at 150 → "tired" or "building"',()=>{
  fresh(); for(let i=0;i<50;i++)A.ST.activities.push(act(A.addDays(D0,i),i<42?50:150));
  const d=A.addDays(D0,49), s=A.loadState(d), want=walk(Array.from({length:50},(_,i)=>i<42?50:150))[49];
  near(s.formPct,want.pct); ok(s.word==='tired'||s.word==='building','got '+s.word);
});
t('the owner\'s real history: every morning\'s Fitness, Fatigue and Form % match the corrected walk',()=>{
  fresh();
  A.ST.activities=JSON.parse(JSON.stringify(FIX.acts)).map((a,i)=>Object.assign({id:'r'+i},a));
  A.ST.daily=JSON.parse(JSON.stringify(FIX.days));
  /* the model starts on the first day with load (the first record, 2023-10-13, has none: no pulse, no effort) */
  const all=A.loadSeries(A.loadFirstDay(),FIX.to), s=all.slice(all.findIndex(r=>r.load>0)), w=walk(s.map(r=>r.load));
  s.forEach((r,i)=>{if(i>=41){near(r.fitness,w[i].F,r.date+' fitness');near(r.formPct,w[i].pct,r.date+' form %')}if(i>=13)near(r.fatigue,w[i].T,r.date+' fatigue')});
  /* days 42–120 by the corrected walk: count the mornings under −30 % */
  let tired=0; for(let i=41;i<120;i++)if(w[i].pct<-0.30)tired++;
  let said=0; for(let i=41;i<120;i++)if(A.loadState(s[i].date).word==='tired')said++;
  ok(said===tired,'tired mornings '+said+', the walk says '+tired);
  ok(tired<36,'still '+tired+' tired mornings in days 42–120 (36 before the fix)');
});
console.log('\n'+pass+' passed, '+fail+' failed');
if(fail)process.exit(1);
