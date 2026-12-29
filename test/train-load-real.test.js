/* OVERHUMAN — P1 (B1 load) on a Garmin history

   Fixture: test/fixtures/made/garmin.json — 580 activities and 942
   days as an import writes them, made by scripts/make-fixture-garmin.js.
   Anchors: maximum heart rate 190 and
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
const FIX=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','made','garmin.json'),'utf8'));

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
t('a 21.5-min run (zones 0/17/957/316 s, rest 53.4) is 23.9',()=>{
  /* rest: 30 mornings to 2025-05-27 sum to 1603 → 53.4; reserve 136.6
     threshold x = 115.6/136.6 = 0.84627, w = 0.84627·0.64·e^1.62483 = 2.7501
     watch base 195.18 (396 covered activities); mid-points 107.3 / 126.9 / 146.4 / 165.9
     rates 19.62 / 35.15 / 58.53 / 93.17 per hour
     (17·35.15 + 957·58.53 + 316·93.17) / 3600 = 86 052 / 3600 = 23.90 */
  const r=A.loadOfAct(actOn('2025-05-27','run'));
  is(r.src,'zones'); is(r.est,false); near(r.load,23.90);
});
t('a 18.8-min ride (zones 991/137 s, rest 53.9) is 6.7',()=>{
  /* rest: 1616/30 = 53.9; base 195.01 (433); rates 19.40 / 34.88
     (991·19.40 + 137·34.88) / 3600 = 24 004 / 3600 = 6.67 */
  const r=A.loadOfAct(actOn('2026-04-21','bike'));
  is(r.src,'zones'); near(r.load,6.67);
});
t('a 71-min hard run (zones 4 and 5, rest 55.0) is 131.6',()=>{
  /* rest: 1650/30 = 55.0; base 195.15 (306); rates 58.08 / 93.03 / 144.40
     (44·58.08 + 2747·93.03 + 1494·144.40) / 3600
     = 473 843 / 3600 = 131.62 */
  const r=A.loadOfAct(actOn('2025-02-09','run'));
  is(r.src,'zones'); near(r.load,131.62);
});
t('a 5 h 50 min hike (rest 56.8) is 121.3, and a long easy day outweighs a hard 42-min run',()=>{
  /* rest: 1705/30 = 56.8; base 195.32 (74); rates 18.57 / 34.11 / 57.79
     (17945·18.57 + 3027·34.11 + 4·57.79) / 3600
     = 436 721 / 3600 = 121.34 */
  const r=A.loadOfAct(actOn('2024-01-27','hike'));
  is(r.src,'zones'); near(r.load,121.34);
  ok(r.load>A.loadOfAct(actOn('2025-03-08','run')).load,'hike above the 41.7-min run');
});

/* ---------- anchors read off the history itself ---------- */
t('nothing typed: max is the third highest of 24 months (two spikes left out), threshold 85 % of the reserve, marked an estimate',()=>{
  load(false);
  /* maxima within 730 days of 2026-04-30, highest first: 203 (2024-07-13),
     200 (2025-04-06), 194 (2025-03-08) → 194
     rest: 30 mornings to 2026-04-30 sum to 1612 → 53.7
     threshold: 53.7 + 0.85 · (194 − 53.7) = 172.955 */
  const P=A.hrOn('2026-04-30','all');
  is(P.max,194,'max'); is(P.rest,53.7,'rest'); near(P.thr,172.955,'thr',1e-9); is(P.est,true,'est');
  is(A.loadOfAct(actOn('2025-05-27','run')).est,true,'a load on an estimated threshold says so');
  load(true);
});

t('sex not answered: the same typed thresholds, but the Load from heart rate is marked an estimate (audit F22)',()=>{
  /* By hand, Banister: at half the reserve, threshold at 0.85 of it —
     men   0.5·0.64·e^(0.96)  / (0.85·0.64·e^(1.632))  = 0.8357/2.7820 → 30.0 an hour
     women 0.5·0.86·e^(0.835) / (0.85·0.86·e^(1.4195)) = 0.9911/3.0228 → 32.8 an hour
     so the default curve reads a woman about 8 % low: it must not pass as exact. */
  load(true); A.ST.profile.sex='';
  const P=A.hrOn('2025-05-27','all');
  is(P.est,true,'est'); is(P.sex,'m','the curve used');
  const mid=P.rest+0.5*(P.max-P.rest), Q={rest:P.rest,max:P.max,thr:P.rest+0.85*(P.max-P.rest),sex:'m'};
  near(A.loadHr(60,mid,Q),30.04,'men at half the reserve',0.05);
  near(A.loadHr(60,mid,Object.assign({},Q,{sex:'f'})),32.79,'women at half the reserve',0.05);
  is(A.loadOfAct(actOn('2025-05-27','run')).est,true,'a load from heart rate says it is an estimate');
  load(true);
  is(A.hrOn('2025-05-27','all').est,false,'answered and typed: not an estimate');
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
  is(n,941,'days from the first load to the end');
});
t('the morning state at the end of the history is yesterday\'s Fitness − Fatigue, with a word',()=>{
  const st=A.loadState(FIX.to), y=A.loadSeries(A.addDays(FIX.to,-1),A.addDays(FIX.to,-1))[0];
  near(st.fitness,y.fitness,'fitness',1e-9); near(st.fatigue,y.fatigue,'fatigue',1e-9);
  near(st.form,y.fitness-y.fatigue,'form',1e-9);
  near(st.formPct,(y.fitness-y.fatigue)/Math.max(y.fitness,20),'form %',1e-9);
  ok(['fresh','steady','building','tired'].indexOf(st.word)>=0,'word '+st.word);
  is(st.ready,{days:941,need:42});
});
t('reading the whole history writes nothing',()=>{
  const before=JSON.stringify(A.ST);
  A.loadSeries(FIX.from,FIX.to); A.loadState(FIX.to); A.loadWarnings(FIX.to);
  is(JSON.stringify(A.ST)===before,true);
});

console.log('\n'+pass+' passed, '+fail+' failed');
if(fail)process.exit(1);
