/* OVERHUMAN — P1 (B1 load) on the owner's real Garmin history

   Fixture: test/fixtures/real/garmin-ivan-anon.json — 770 activities and 938
   days exactly as an import writes them, dates moved back 210 days.
   Anchors as in the B1 check on this person's data: maximum heart rate 190 and
   threshold 169, both typed (so not estimates); the resting pulse is what the
   app reads itself — the mean of the 30 mornings up to the activity's date
   (dailyAvg, one decimal).

   Every expected number is worked out by hand in the comment beside it, from
   the formula in docs/redesign/load-model.md 2.1:
     rate at a heart rate  = w(hr) / w(threshold) × 100 per hour,
     w(hr) = x · 0.64 · e^(1.92·x),  x = (hr − rest) / (max − rest)
     zone mid-points 55 / 65 / 75 / 85 / 95 % of the WATCH's maximum — the
     median, over the 24 months to the date, of avgHR ÷ time-weighted zone
     mid-point on activities whose zones cover their duration (A3 audit D1;
     worked out in Python beside this file's figures, and as the walk below)
   The whole-history check compares with an independent walk written in this
   file from the same document, never with what the code returned.

     node test/train-load-real.test.js                                       */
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
function is(got,want,label){if(JSON.stringify(got)!==JSON.stringify(want))throw new Error((label||'')+' got '+JSON.stringify(got)+', want '+JSON.stringify(want))}
function near(got,want,label,tol){tol=tol==null?0.05:tol;if(typeof got!=='number'||!(Math.abs(got-want)<=tol))throw new Error((label||'')+' got '+got+', want '+want)}

const A=boot();
const clone=x=>JSON.parse(JSON.stringify(x));
const FROM='2023-01-01';
function load(typed){
  A.ST=A.blank();
  A.ST.sessions=[]; A.ST.mesos=[];
  A.ST.activities=clone(FIX.acts).map((a,i)=>Object.assign({id:'r'+i},a));
  A.ST.daily=clone(FIX.days);
  A.ST.thr={};
  /* The watch's owner is a man: the men's curve is his, by his answer, not by default (audit F22). */
  A.ST.profile.sex='m';
  if(typed){
    A.ST.thr.m={id:'m',kind:'max',sport:'all',v:190,from:FROM,at:1,src:'typed',off:false};
    A.ST.thr.h={id:'h',kind:'hr',sport:'all',v:169,from:FROM,at:1,src:'typed',off:false};
  }
  return A.ST;
}
const actOn=(date,type)=>{const l=A.ST.activities.filter(a=>a.date===date&&a.type===type);is(l.length,1,date+' '+type+' is one activity');return l[0]};

/* ---------- single sessions, by hand ---------- */
load(true);
t('a 22.7-min run (zones 87/478/774/23 s, rest 52.5) is 18.8',()=>{
  /* rest: 30 mornings to 2025-07-28 sum to 1574 → 52.5; reserve 137.5
     threshold x = 116.5/137.5 = 0.84727, w = 0.84727·0.64·e^1.62676 = 2.7584
     watch base 196.34 (169 covered activities); mid-points 108.0 / 127.6 / 147.3 / 166.9
     rates 20.32 / 36.18 / 60.03 / 95.33 per hour
     (87·20.32 + 478·36.18 + 774·60.03 + 23·95.33) / 3600 = 67 717 / 3600 = 18.81 */
  const r=A.loadOfAct(actOn('2025-07-28','run'));
  is(r.src,'zones'); is(r.est,false); near(r.load,18.81);
});
t('a 14.4-min ride (zones 92/377/159 s, rest 52.7) is 6.9',()=>{
  /* rest: 1582/30 = 52.7; base 196.33 (168); rates 20.25 / 36.11 / 59.97
     (92·20.25 + 377·36.11 + 159·59.97) / 3600 = 25 012 / 3600 = 6.95 */
  const r=A.loadOfAct(actOn('2025-04-25','bike'));
  is(r.src,'zones'); near(r.load,6.95);
});
t('a 75-min hard run (mostly zone 4, rest 50.8) is 108.9',()=>{
  /* rest: 1525/30 = 50.8; base 195.93 (126); rates 20.71 / 36.47 / 60.01 / 94.66 / 145.03
     (6·20.71 + 37·36.47 + 1085·60.01 + 3233·94.66 + 133·145.03) / 3600
     = 391 917 / 3600 = 108.87 */
  const r=A.loadOfAct(actOn('2025-01-05','run'));
  is(r.src,'zones'); near(r.load,108.87);
});
t('a 6 h 53 min hike (rest 52.9) is 203.6, and a long easy day outweighs the hard run',()=>{
  /* rest: 1588/30 = 52.9; base 195.84 (105); rates 20.01 / 35.73 / 59.38 / 94.40
     (7385·20.01 + 10749·35.73 + 3191·59.38 + 124·94.40) / 3600
     = 733 050 / 3600 = 203.62 */
  const r=A.loadOfAct(actOn('2024-08-24','hike'));
  is(r.src,'zones'); near(r.load,203.62);
  ok(r.load>A.loadOfAct(actOn('2025-01-05','run')).load,'hike above the 75-min run');
});

/* ---------- anchors read off the history itself ---------- */
t('nothing typed: max is the third highest of 24 months (two spikes left out), threshold 85 % of the reserve, marked an estimate',()=>{
  load(false);
  /* maxima within 730 days of 2026-05-07, highest first: 202 (2024-06-06),
     199 (2025-03-07), 192 (2025-01-25) → 192
     rest: 30 mornings to 2026-05-07 sum to 1797 → 59.9
     threshold: 59.9 + 0.85 · (192 − 59.9) = 172.185 */
  const P=A.hrOn('2026-05-07','all');
  is(P.max,192,'max'); is(P.rest,59.9,'rest'); near(P.thr,172.185,'thr',1e-9); is(P.est,true,'est');
  is(A.loadOfAct(actOn('2025-07-28','run')).est,true,'a load on an estimated threshold says so');
  load(true);
});

t('sex not answered: the same typed thresholds, but the Load from heart rate is marked an estimate (audit F22)',()=>{
  /* By hand, Banister: at half the reserve, threshold at 0.85 of it —
     men   0.5·0.64·e^(0.96)  / (0.85·0.64·e^(1.632))  = 0.8357/2.7820 → 30.0 an hour
     women 0.5·0.86·e^(0.835) / (0.85·0.86·e^(1.4195)) = 0.9911/3.0228 → 32.8 an hour
     so the default curve reads a woman about 8 % low: it must not pass as exact. */
  load(true); A.ST.profile.sex='';
  const P=A.hrOn('2025-07-28','all');
  is(P.est,true,'est'); is(P.sex,'m','the curve used');
  const mid=P.rest+0.5*(P.max-P.rest), Q={rest:P.rest,max:P.max,thr:P.rest+0.85*(P.max-P.rest),sex:'m'};
  near(A.loadHr(60,mid,Q),30.04,'men at half the reserve',0.05);
  near(A.loadHr(60,mid,Object.assign({},Q,{sex:'f'})),32.79,'women at half the reserve',0.05);
  is(A.loadOfAct(actOn('2025-07-28','run')).est,true,'a load from heart rate says it is an estimate');
  load(true);
  is(A.hrOn('2025-07-28','all').est,false,'answered and typed: not an estimate');
});

/* ---------- the whole history ---------- */
/* Independent walk, written from load-model.md alone: source order strength →
   zones → average heart rate → RPE, nothing else applies here (no power or
   pace threshold is set). */
const RPE_RATE=[0,15,25,35,45,60,80,100,115,130,140];
function ref(){
  const D=FIX.days, mean30=date=>{let s=0,n=0;for(let i=0;i<30;i++){const k=new Date(Date.parse(date+'T00:00:00Z')-i*864e5).toISOString().slice(0,10);
    const v=D[k]&&D[k].rhr;if(v!=null){s+=v;n++}}return n>=3?Math.round(s/n*10)/10:60};
  const w=(hr,rest)=>{const x=Math.max(0,(hr-rest)/(190-rest));return x*0.64*Math.exp(1.92*x)};
  /* the watch's base: avgHR ÷ time-weighted zone mid-point on activities whose
     zones cover their duration (±2 %, ≥ 10 min), median of the 24 months to the
     date, at least 5; else the typed maximum 190 */
  const MIDS=[0.55,0.65,0.75,0.85,0.95], gap=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5);
  const cov=FIX.acts.filter(a=>{if(!(a.hr>0)||!(a.dur>=10)||!Array.isArray(a.zones))return false;const s=a.zones.reduce((x,z)=>x+(z>0?z:0),0);return s>0&&Math.abs(s-a.dur*60)<=0.02*a.dur*60})
    .map(a=>{const s=a.zones.reduce((x,z)=>x+(z>0?z:0),0),m=a.zones.reduce((x,z,i)=>x+(z>0?z*MIDS[i]:0),0);return{date:a.date,v:a.hr/(m/s)}});
  const base=date=>{const v=cov.filter(x=>x.date<=date&&gap(x.date,date)<730).map(x=>x.v).sort((x,y)=>x-y),n=v.length;return n<5?190:n%2?v[(n-1)/2]:(v[n/2-1]+v[n/2])/2};
  const rate=(hr,rest)=>w(hr,rest)/w(169,rest)*100;
  const one=a=>{
    if(!(a.dur>0))return null;
    const h=a.dur/60, rpe=Math.round(+a.rpe), rest=mean30(a.date);
    if(a.type==='strength'){const k=!(rpe>0)?1:rpe<=5?0.7:rpe<=7?0.85:rpe<=8?1:1.15;return h*32*k}
    if(a.zones&&a.zones.some(z=>z>0)){let L=0;const B=base(a.date);[0.55,0.65,0.75,0.85,0.95].forEach((p,i)=>{if(a.zones[i]>0)L+=a.zones[i]/3600*rate(p*B,rest)});return L}
    if(a.hr>0)return h*rate(a.hr,rest);
    if(rpe>=1&&rpe<=10)return h*RPE_RATE[rpe];
    return null;
  };
  const day={};let nul=0;
  FIX.acts.forEach(a=>{const L=one(a);if(L==null){nul++;return}day[a.date]=(day[a.date]||0)+L});
  return{day,nul,one};
}
const R=ref();

t('every activity\'s load matches the independent walk; 6 are unknown (5 strength sessions of 0 min, 1 "other" with no pulse or effort)',()=>{
  let unknown=0;
  A.ST.activities.forEach(function(a){
    const got=A.loadOfAct(a).load, want=R.one(a);
    if(got==null){unknown++;ok(want==null,a.date+' '+a.type+' null');return}
    near(got,want,a.date+' '+a.type,1e-9);
  });
  is(unknown,6,'unknown'); is(R.nul,6,'reference unknown');
});
t('Fitness and Fatigue on every day of 31 months match the 42/7-day walk',()=>{
  /* F += (L − F)(1 − e^(−1/42)), T += (L − T)(1 − e^(−1/7)), from the first day with load,
     each divided by the weight seen so far, 1 − e^(−n/42) and 1 − e^(−n/7) (A3 audit D3) */
  const from=FIX.from,to=FIX.to, s=A.loadSeries(from,to);
  const kF=1-Math.exp(-1/42),kT=1-Math.exp(-1/7);
  let F=0,T=0,n=0,started=false;
  s.forEach(function(r){
    const L=R.day[r.date]||0;
    if(!started&&L>0)started=true;
    if(!started)return;
    n++; F+=(L-F)*kF; T+=(L-T)*kT;
    near(r.load,L,r.date+' load',1e-9);
    if(n>=42)near(r.fitness,F/(1-Math.exp(-n/42)),r.date+' fitness',1e-9); else is(r.fitness,null,r.date+' fitness before 42 days');
    if(n>=14)near(r.fatigue,T/(1-Math.exp(-n/7)),r.date+' fatigue',1e-9);
  });
  is(n,938,'days from the first load to the end');
});
t('the morning state at the end of the history is yesterday\'s Fitness − Fatigue, with a word',()=>{
  const st=A.loadState(FIX.to), y=A.loadSeries(A.addDays(FIX.to,-1),A.addDays(FIX.to,-1))[0];
  near(st.fitness,y.fitness,'fitness',1e-9); near(st.fatigue,y.fatigue,'fatigue',1e-9);
  near(st.form,y.fitness-y.fatigue,'form',1e-9);
  near(st.formPct,(y.fitness-y.fatigue)/Math.max(y.fitness,20),'form %',1e-9);
  ok(['fresh','steady','building','tired'].indexOf(st.word)>=0,'word '+st.word);
  is(st.ready,{days:938,need:42});
});
t('reading the whole history writes nothing',()=>{
  const before=JSON.stringify(A.ST);
  A.loadSeries(FIX.from,FIX.to); A.loadState(FIX.to); A.loadWarnings(FIX.to);
  is(JSON.stringify(A.ST)===before,true);
});

console.log('\n'+pass+' passed, '+fail+' failed');
if(fail)process.exit(1);
