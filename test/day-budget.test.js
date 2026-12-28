/* OVERHUMAN — the legs after cardio (B) and one budget for today (C)
   Spec docs/redesign/brain-ideas-2026-12-21.md; Ivan, 21 Dec: «Окей, тоді так і робимо»
   (B variant 1, C variant 2 with the short-night offer inside). Rules: S147 (B), S148 (C).

   The data: a Garmin history (test/fixtures/made/garmin.json, 942 days,
   580 activities). The expected values are worked out here by a separate reading of the raw
   file, by the rule as the spec states it, never read off what the app returns:

     HRV    low when ln(last night) < mean − 1 SD of ln of the 30 nights before (sample SD),
            with at least 14 of them carrying a reading;
     rest   high when last night's resting HR > mean + 1 SD of the 30 before (at least 14);
     sleep  a night of 3 h or more, read against the 30 before that were 3 h or more (at least
            14): low when under 6 h, or 90 min or more under their median, or under 7 h AND
            under their mean − 1 SD;
     points the number that are low; nothing is said with fewer than 2 inputs that have a base.

   Over the file (form left out, no activities): see the first test for the counts.

   A run, g320: 9 Feb 2025 10:17, 71.4 min, 12.64 km, Load 135 by the zones rule (test/train-load-real.test.js; > 100, a run):
   48 h (S43). It ended at 11:28:24, so the legs are ready on 11 Feb at 11:28.

   The cuts, on a plan written here with the catalogue's own muscles (bench → chest, row →
   back, overhead press → front delts, curl → biceps, pushdown → triceps; the first three
   compound), 4 + 4 + 3 + 3 + 3 = 17 sets, and the lifter's own MEV for chest set to 4 (the
   week's chest is the bench's 4 sets, so the bench may not lose one):
     2 points → row 4→3, press 3→2; bench held at MEV            → 15 of 17
     3 points → also curl 3→2 and pushdown 3→2                    → 13 of 17
     every slot at 1 set → nothing can go → the lighter reps instead.

     node test/day-budget.test.js                                                         */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..'), JS=path.join(ROOT,'public','js');
const IDX=fs.readFileSync(path.join(ROOT,'public','index.html'),'utf8');
const FILES=[...IDX.matchAll(/<script[^>]*src="js\/([^"]*)"/g)].map(m=>m[1]).filter(f=>!/^ui\//.test(f)&&f!=='app.js');
const SRC=FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n');
const NAMES=[...new Set([...SRC.matchAll(/^(?:const|let|(?:async\s+)?function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]))];
const mem={}, ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,Map,WeakMap,Set,isFinite,isNaN,parseFloat,parseInt,RegExp,Promise,
  Blob,Response,Uint8Array,btoa,atob,URL,TextEncoder,TextDecoder,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},
  navigator:{languages:['en-US'],onLine:true},localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
  document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){}}},
  window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
  render(){},renderBg(){},toast(){},tr:s=>s,$:()=>null,sheet(){},closeSheet(){},fetch:async()=>{throw new Error('offline')}};
vm.createContext(ctx);
vm.runInContext(SRC+'\n;globalThis.__x={'+NAMES.map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
const A=ctx.__x;
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),(m?m+': ':'')+JSON.stringify(a)+' ≠ '+JSON.stringify(b));

const G=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','made','garmin.json'),'utf8'));
const DAYS=JSON.stringify(G.days), ACTS=JSON.stringify(G.acts.map((a,i)=>Object.assign({id:'g'+(i+1)},a)));
const fresh=acts=>{A.ST.daily=JSON.parse(DAYS);A.ST.activities=acts?JSON.parse(ACTS):[];A.ST.sessions=[];A.ST.mesos=[];A.ST.learn={on:true,dec:{}};A.ST.profile.lmSet={}};

/* ---------- the independent reading of a night ---------- */
const addD=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const sd=a=>{const m=mean(a);return Math.sqrt(a.reduce((s,v)=>s+(v-m)*(v-m),0)/(a.length-1))};
const med=a=>{const s=a.slice().sort((x,y)=>x-y),h=s.length>>1;return s.length%2?s[h]:(s[h-1]+s[h])/2};
function handPoints(date){
  const D=G.days, x=D[date]; if(!x)return{base:0,low:0};
  const prev=get=>{const o=[];for(let i=1;i<=30;i++){const p=D[addD(date,-i)];const v=p?get(p):0;if(v>0)o.push(v)}return o};
  let base=0,low=0;
  if(+x.hrv>0){const b=prev(p=>+p.hrv>0?+p.hrv:0);if(b.length>=14){base++;const L=b.map(Math.log);if(Math.log(+x.hrv)<mean(L)-sd(L))low++}}
  if(+x.rhr>0){const b=prev(p=>+p.rhr>0?+p.rhr:0);if(b.length>=14){base++;if(+x.rhr>mean(b)+sd(b))low++}}
  const sl=x.sleep&&+x.sleep.total;
  if(sl>=180){const b=prev(p=>{const v=p.sleep&&+p.sleep.total;return v>=180?v:0});
    if(b.length>=14){base++;const short=sl<360||sl<=med(b)-90, under=sl<420&&sl<mean(b)-sd(b);if(short||under)low++}}
  return{base,low};
}

t('every morning: the inputs with a base and the points are those of the separate reading',()=>{
  fresh(false);
  const bad=[];let shown=0,two=0,three=0;
  Object.keys(G.days).sort().forEach(d=>{
    const h=handPoints(d), ins=A.budgetInputs(d), got={base:ins.length,low:ins.filter(x=>x.low).length};
    if(got.base!==h.base||got.low!==h.low)bad.push(d+' '+JSON.stringify([got,h]));
    if(h.base>=2&&h.low>=1)shown++; if(h.base>=2&&h.low===2)two++; if(h.base>=2&&h.low>=3)three++;
  });
  ok(!bad.length,bad.length+' days differ, first: '+bad.slice(0,3).join(' | '));
  console.log('      over '+Object.keys(G.days).length+' mornings: a row on '+shown+', 2 points on '+two+', 3 or more on '+three);
});
t('2025-08-20: HRV 37, resting HR 57, sleep 6 h 11 — three of three low by the separate reading',()=>{
  fresh(false);eq(handPoints('2025-08-20'),{base:3,low:3});
  const ins=A.budgetInputs('2025-08-20');
  eq(ins.map(x=>[x.k,x.v,x.low]),[['hrv',37,true],['sleep',371,true],['rhr',57,true]]);
});
t('with the activities, Form is a fourth input: low exactly on the mornings the Load model calls tired (5 of 7 under −30 %)',()=>{
  fresh(true);
  ['2024-09-29','2024-05-03','2024-01-01'].forEach(d=>{
    const f=A.budgetInputs(d).find(x=>x.k==='form'), w=A.loadWarnings(d).some(x=>x.code==='tired');
    ok(f&&f.low===w,d+' '+JSON.stringify(f)+' tired '+w);
  });
  ok(A.budgetInputs('2024-05-03').find(x=>x.k==='form').low,'3 May 2024 should read tired');
});

/* ---------- the plan the cuts are worked on ---------- */
function plan(sets){
  const s=sets||[4,4,3,3,3];
  const m=A.newMeso({name:'UL',weeks:4,start:'2025-06-30',goal:'bulk',startRIR:3,endRIR:0,kind:'rp',days:[
    {name:'Upper',slots:[['s_bench_press',s[0]],['s_barbell_row',s[1]],['s_overhead_press',s[2]],['s_barbell_curl',s[3]],['s_triceps_pushdown',s[4]]].map(([exId,n])=>({exId,sets:n,repLow:6,repHigh:10}))},
    {name:'Lower',slots:[['s_back_squat',4],['s_romanian_deadlift',3],['s_standing_calf_raise',3]].map(([exId,n])=>({exId,sets:n,repLow:6,repHigh:10}))}]});
  A.ST.mesos=[m];
  /* The lifter's own landmarks: chest at 4, every other muscle of the plan with room. */
  A.ST.profile.lmSet={chest:{mev:4,mav:10,mrv:16},back:{mev:2,mav:10,mrv:20},fdelt:{mev:0,mav:6,mrv:12},biceps:{mev:2,mav:10,mrv:20},triceps:{mev:2,mav:8,mrv:16}};
  return m;
}
const at=d=>new Date(d+'T09:00:00').getTime();

t('2 points: one set fewer on each compound, the bench held at the chest MEV — 15 of 17',()=>{
  fresh(false);const m=plan();
  const b=A.dayBudget(m,0,1,at('2024-01-01'));   // sleep and resting HR low, HRV no reading
  ok(b&&b.pts===2&&b.mode==='main',JSON.stringify(b&&[b.pts,b.mode]));
  eq(b.cut,{1:1,2:1});eq(b.sets,{before:17,after:15});
});
t('3 points: one set fewer on every movement, still not the bench — 13 of 17',()=>{
  fresh(false);const m=plan();
  const b=A.dayBudget(m,0,1,at('2025-08-20'));
  ok(b&&b.pts===3&&b.mode==='all',JSON.stringify(b&&[b.pts,b.mode]));
  eq(b.cut,{1:1,2:1,3:1,4:1});eq(b.sets,{before:17,after:13});
});
t('nothing can lose a set (every movement at one): the step is the lighter reps, never nothing',()=>{
  fresh(false);const m=plan([1,1,1,1,1]);
  const b=A.dayBudget(m,0,1,at('2025-08-20'));
  ok(b&&b.pts===3&&b.mode==='reps'&&b.sets.after===5,JSON.stringify(b&&[b.pts,b.mode,b.sets]));
});
t('1 point: sets as planned, the lighter reps',()=>{
  fresh(false);const m=plan();
  const d=Object.keys(G.days).sort().find(x=>{const h=handPoints(x);return h.base>=2&&h.low===1});
  const b=A.dayBudget(m,0,1,at(d));
  ok(b&&b.pts===1&&b.mode==='reps'&&b.sets.after===17,d+' '+JSON.stringify(b&&[b.pts,b.mode,b.sets]));
});
t('silence: one input with a base (22 Nov 2023), a deload week, a night not synced',()=>{
  fresh(false);const m=plan();
  eq(handPoints('2023-11-22').base,1);
  ok(A.dayBudget(m,0,1,at('2023-11-22'))===null,'one input');
  ok(A.dayBudget(m,0,5,at('2025-08-20'))===null,'a deload week (week 5, after 4)');
  ok(A.dayBudget(m,0,1,at('2026-05-01'))===null,'no night synced');
});

t('a morning with no night synced does not walk the Load history (the Sport tab drew 160 ms slower after a save)',()=>{
  /* 1 May 2026: no HRV, sleep or resting HR, so at most one input (the Form) — silence either way,
     and the Form is the one input that reads every watch activity's load. 20 Aug 2025 has all three. */
  fresh(true);const m=plan();
  const real=ctx.loadState; let n=0; ctx.loadState=function(){n++;return real.apply(this,arguments)};
  try{
    eq(handPoints('2026-05-01').base,0);
    ok(A.dayBudget(m,0,1,at('2026-05-01'))===null,'no night synced is silence');
    eq(n,0,'Load read on a morning that cannot reach 2 inputs');
    ok(A.dayBudget(m,0,1,at('2025-08-20'))!==null,'20 Aug 2025 speaks');
    ok(n>0,'the Form must still be read when it can count');
  }finally{ctx.loadState=real}
});

/* ---------- the answers, put into the workout ---------- */
function start(m,day,w,now){
  /* What beginDay does with the plan, by hand: the slot's sets, a target of 8 reps at RIR 2. */
  const entries=m.days[day].slots.map((sl,si)=>({exId:sl.exId,src:si,rec:false,
    sets:Array.from({length:A.plannedSets(m,day,si,w)},()=>({w:60,reps:'',rir:'',done:false,warm:false})),tgt:{w:60,reps:8,rir:2}}));
  return{id:'d1',date:A.iso(now),mesoId:m.id,week:w,dayIdx:day,entries,plan:A.planSnapshot(entries)};
}
t('"Take 15 sets": the workout starts with 15 working sets and the finish offers nothing back to the plan',()=>{
  fresh(false);const m=plan(), now=at('2024-01-01');
  A.budgetDecide('take',2,'2024-01-01');
  const d=start(m,0,1,now);
  const realNow=Date.now;ctx.Date.now=()=>now;
  try{A.dayBrainApply(d,m)}finally{ctx.Date.now=realNow}
  eq(d.entries.map(en=>en.sets.length),[4,3,2,3,3]);
  eq(A.routineChanges(d),[]);
  eq(d.budget&&[d.budget.choice,d.budget.pts],['take',2]);
});
t('"As planned": the workout is the plan, the answer kept with it',()=>{
  fresh(false);const m=plan(), now=at('2024-01-01');
  A.budgetDecide('plan',2,'2024-01-01');
  const d=start(m,0,1,now);
  const realNow=Date.now;ctx.Date.now=()=>now;
  try{A.dayBrainApply(d,m)}finally{ctx.Date.now=realNow}
  eq(d.entries.map(en=>en.sets.length),[4,4,3,3,3]);eq(d.budget.choice,'plan');
});
t('the short-night offer is answered in the same sheet: the workout carries it, so the logger does not ask again',()=>{
  fresh(false);const m=plan(), now=at('2025-08-20');
  /* nightOffer stood in for by its own shape (night.js): the history holds 5 flagged sessions of the 8 the proof needs. */
  const real=ctx.nightOffer;
  ctx.nightOffer=()=>({night:{sleep:{v:371},hrv:{v:37},rhr:{v:57}},proof:{drop:0.052,n:9,ok:true},soft:false,run:1});
  A.ST.daily['2025-08-20'].sleep.total=340;               // a short night, under 6 h
  A.budgetDecide('take',3,'2025-08-20');
  const d=start(m,0,1,now), realNow=Date.now;ctx.Date.now=()=>now;
  try{A.dayBrainApply(d,m)}finally{ctx.Date.now=realNow;ctx.nightOffer=real}
  ok(d.night&&d.night.k==='budget'&&d.night.sleep===371&&d.night.drop===0.052,JSON.stringify(d.night));
});
t('the decision is a value with its time, under learn.dec, which the sync carries (SYNC_DECISIONS)',()=>{
  fresh(false);
  A.budgetDecide('take',3,'2025-08-20');A.legsDecide('rir','2025-02-10');
  const B=A.ST.learn.dec['budget:2025-08-20'], L=A.ST.learn.dec['legs:2025-02-10'];
  ok(B.choice==='take'&&B.pts===3&&B.at>0&&L.choice==='rir'&&L.at>0,JSON.stringify([B,L]));
  ok(A.SYNC_DECISIONS.some(p=>p.join('.')==='learn.dec.*'),'learn.dec.* is not in SYNC_DECISIONS');
});

/* ---------- 2 signals or more: the lighter reps as well (Ivan, 24 Dec) ----------
   1 Jan 2024 is 2 points: a set off the row and the press, the bench held at the chest MEV. The three are compounds
   with a target of 8 at RIR 2 on a 6–10 range, so each goes to 7 at RIR 3 with the same 60 kg; curl and pushdown stay. */
function take2(lo,now){
  A.budgetDecide('take',2,'2024-01-01');
  const d=start(A.ST.mesos[0],0,1,now);d.entries.forEach(en=>{en.tgt.lo=lo;en.tgt.hi=10});
  const realNow=Date.now;ctx.Date.now=()=>now;
  try{A.dayBrainApply(d,A.ST.mesos[0])}finally{ctx.Date.now=realNow}
  return d;
}
t('2 points: the main lifts also go 1 rep down and 1 more in reserve at the same weight; the small ones stay',()=>{
  fresh(false);plan();const d=take2(6,at('2024-01-01'));
  eq(d.entries.map(en=>[en.tgt.w,en.tgt.reps,en.tgt.rir]),[[60,7,3],[60,7,3],[60,7,3],[60,8,2],[60,8,2]]);
  eq(d.entries.map(en=>en.sets.length),[4,3,2,3,3]);
});
t('a main lift already at the lowest reps of the program keeps them: 8 on an 8–10 range stays 8',()=>{
  fresh(false);plan();const d=take2(8,at('2024-01-01'));
  eq(d.entries.map(en=>[en.tgt.reps,en.tgt.rir]),[[8,2],[8,2],[8,2],[8,2],[8,2]]);
  eq(d.entries.map(en=>en.sets.length),[4,3,2,3,3],'the sets still come off');
});
t('one tap gives the reps back with the sets, and nothing is marked on a workout that was undone',()=>{
  fresh(false);plan();const d=take2(6,at('2024-01-01'));
  ok(A.budgetUndo(d));
  eq(d.entries.map(en=>[en.tgt.reps,en.tgt.rir,en.sets.length]),[[8,2,4],[8,2,4],[8,2,3],[8,2,3],[8,2,3]]);
  A.markLite(d);ok(!d.entries.some(en=>en.lite),'marked after an undo');
});

/* The same lift on the same plan day a week apart: 60 kg × 8, then the lighter 60 × 7 with no RIR written.
   Read bare, Epley gives 76 and then 74: a drop. The app asked for that rep, so nobody may read it as one. */
function weeks(list){
  A.ST.sessions=list.map(([date,week,w,reps,rir,lite],i)=>{const e={exId:'s_barbell_row',sets:[1,2,3].map(()=>({w,reps,rir,done:true,warm:false}))};
    if(lite)e.lite=true;return{id:'s'+i,date,started:at(date),mesoId:A.ST.mesos[0].id,week,dayIdx:0,entries:[e]}}).reverse();
}
const next=w=>{const m=A.ST.mesos[0], r=A.suggestLoad('s_barbell_row',m,w,{dayIdx:0,lo:6,hi:10,date:'2025-07-21',step:2.5});return[r.w,r.reps]};
t('the saved workout carries the mark on the lifts made lighter and on no other',()=>{
  fresh(false);plan();const d=take2(6,at('2024-01-01'));
  d.entries.forEach(en=>en.sets.forEach(s=>{s.reps=7;s.done=true}));
  A.commitSession(d,{now:at('2024-01-01')+36e5});
  eq(A.ST.sessions[0].entries.map(e=>[e.exId,!!e.lite]),[['s_bench_press',true],['s_barbell_row',true],['s_overhead_press',true],['s_barbell_curl',false],['s_triceps_pushdown',false]]);
});
t('the next target after a lighter day is the one the full workout before it earned, never a lower one',()=>{
  fresh(false);plan();
  weeks([['2025-07-07',1,60,8,2]]);const was=next(3);
  weeks([['2025-07-07',1,60,8,2],['2025-07-14',2,60,7,null,true]]);eq(next(3),was,'no RIR written');
  weeks([['2025-07-07',1,60,8,2],['2025-07-14',2,60,7,1,true]]);eq(next(3),was,'a hard one');
  weeks([['2025-07-14',2,60,6,0,true]]);ok(next(1)[0]===60,'nothing before it: the weight stays, got '+next(1));
  weeks([['2025-07-14',2,60,6,0]]);ok(next(1)[0]<60,'premise: the same sets on an ordinary day do lower it, got '+next(1));
  weeks([['2025-07-07',1,60,8,2],['2025-07-14',2,65,8,3,true]]);ok(next(3)[0]>=65,'a stronger lighter day still raises it, got '+next(3));
});
t('the volume verdict: far fewer reps on a lighter day are no drop, on an ordinary day they are',()=>{
  fresh(false);const m=plan();
  const v=lite=>{weeks([['2025-07-07',1,60,10,2],['2025-07-14',2,60,6,1,lite]]);return A.perfByMuscle(m,A.ST.sessions[0]).back};
  eq([v(false).score,v(true).score,v(true).drops],[3,2,0]);
  /* 60 × 10, then 60 × 9 as advised, no RIR: week 2 of 3→0 asks RIR 2, the advice made it 3: 9 + 3 − 10 = 2 = as planned. */
  weeks([['2025-07-07',1,60,10,2],['2025-07-14',2,60,9,null,true]]);eq(A.perfByMuscle(m,A.ST.sessions[0]).back.score,1);
});
t('the trend and the deload signal leave the lighter days out: two of them in a row are not strength held lower',()=>{
  fresh(false);plan();
  const L=lite=>{weeks([['2025-06-20',2,60,10,2],['2025-06-27',2,60,10,2],['2025-07-04',2,60,6,0,lite],['2025-07-11',2,60,6,0,lite]]);
    const by=A.dlsExposures('2025-07-12'), k=Object.keys(by)[0];return[by[k].list.filter(x=>x.down).length,A.liftRowsAll('s_barbell_row','2025-07-12').length]};
  eq(L(false),[2,4],'premise');eq(L(true),[0,2]);
});

/* ---------- B. a run and the legs ---------- */
const runEnd=new Date(2025,1,9,10,17).getTime()+71.4*60000;
/* the history as it stood on the morning of 10 Feb: the ride of that evening has not happened */
const morning=()=>{fresh(true);A.ST.activities=A.ST.activities.filter(a=>a.date<'2025-02-10')};
t('9 Feb 2025, a run of Load 135: the legs are held 48 h, to 11 Feb 11:28',()=>{
  morning();
  const L=A.legsCardio(new Date(2025,1,10,9,0).getTime());
  ok(L&&L.act.id==='g320'&&L.h===48,JSON.stringify(L&&[L.act.id,L.h,L.load]));
  ok(Math.round(L.load)===135,'Load '+L.load);
  eq(L.until,runEnd+48*3600e3);
  eq(L.muscles.slice().sort(),['calves','glutes','hams','quads']);
  ok(A.legsCardio(runEnd+48*3600e3+60000)===null,'a minute after the window the legs are free');
});
function legsPlan(){
  const m=A.newMeso({name:'LU',weeks:4,start:'2025-02-10',goal:'bulk',startRIR:3,endRIR:0,kind:'rp',days:[
    {name:'Lower',slots:[['s_back_squat',4],['s_romanian_deadlift',3],['s_standing_calf_raise',3]].map(([exId,n])=>({exId,sets:n,repLow:6,repHigh:10}))},
    {name:'Upper',slots:[['s_bench_press',4],['s_barbell_row',4]].map(([exId,n])=>({exId,sets:n,repLow:6,repHigh:10}))}]});
  A.ST.mesos=[m];
  return m;
}
t('the next day in order is Lower: Upper is recommended, and the card can say it was the run alone',()=>{
  morning();const m=legsPlan();
  const w=A.legsWhy(m,1,new Date(2025,1,10,9,0).getTime());
  ok(w&&w.moved&&w.only&&w.day===1&&w.passed===0&&w.act.id==='g320',JSON.stringify(w&&[w.moved,w.only,w.day,w.passed]));
});
t('Lower is the only day open: nothing to move, and the card says the legs are still in the window; free legs say nothing',()=>{
  morning();
  const m=A.newMeso({name:'L',weeks:4,start:'2025-02-10',goal:'bulk',kind:'rp',days:[
    {name:'Lower',slots:[{exId:'s_back_squat',sets:4,repLow:6,repHigh:10}]}]});
  A.ST.mesos=[m];
  const w=A.legsWhy(m,1,new Date(2025,1,10,9,0).getTime());
  ok(w&&w.on&&!w.moved&&w.day===0,JSON.stringify(w&&[w.on,w.moved,w.day]));
  ok(A.legsWhy(m,1,runEnd+49*3600e3)===null,'after the window');
});
t('starting Lower anyway: the two leg compounds, one rep fewer at the same weight, sets as planned; the calf raise untouched',()=>{
  morning();const m=legsPlan();
  /* One logged Lower a week before, so the engine has a target for each lift. */
  const s={id:'s1',date:'2025-02-03',started:new Date(2025,1,3,18,0).getTime(),mesoId:null,week:0,dayIdx:0,entries:[
    {exId:'s_back_squat',sets:[1,2,3,4].map(()=>({w:100,reps:8,rir:2,done:true,warm:false}))},
    {exId:'s_romanian_deadlift',sets:[1,2,3].map(()=>({w:90,reps:8,rir:2,done:true,warm:false}))},
    {exId:'s_standing_calf_raise',sets:[1,2,3].map(()=>({w:60,reps:12,rir:2,done:true,warm:false}))}]};
  A.ST.sessions=[s];
  const now=new Date(2025,1,10,9,0).getTime(), o=A.legsLighter(m,0,1,now);
  ok(o&&o.rows.length===2,JSON.stringify(o&&o.rows));
  eq(o.rows.map(r=>[r.exId,r.sets,r.after===r.reps-1]),[['s_back_squat',4,true],['s_romanian_deadlift',3,true]]);
  A.legsDecide('rir','2025-02-10');
  const d=start(m,0,1,now);
  const realNow=Date.now;ctx.Date.now=()=>now;
  try{A.dayBrainApply(d,m)}finally{ctx.Date.now=realNow}
  eq(d.entries.map(en=>[en.tgt.reps,en.tgt.rir,en.tgt.w,en.sets.length]),[[7,3,60,4],[7,3,60,3],[8,2,60,3]]);
  eq(d.entries[0].tgtPlan,{w:60,reps:8,rir:2});
  ok(A.legsLighter(m,0,5,now)===null,'never on a deload week');
});
t('the lighter legs are marked on the saved workout, the calf raise is not; "As planned" marks nothing; a workout saved before the mark stays without it',()=>{
  const now=new Date(2025,1,10,9,0).getTime();
  const old={id:'s1',date:'2025-02-03',started:new Date(2025,1,3,18,0).getTime(),mesoId:null,week:0,dayIdx:0,entries:[
    {exId:'s_back_squat',tgt:{w:100,reps:7,rir:3},tgtPlan:{w:100,reps:8,rir:2},sets:[1,2,3,4].map(()=>({w:100,reps:8,rir:2,done:true,warm:false}))},
    {exId:'s_romanian_deadlift',sets:[1,2,3].map(()=>({w:90,reps:8,rir:2,done:true,warm:false}))}]};
  const run=choice=>{
    morning();const m=legsPlan();A.ST.sessions=[JSON.parse(JSON.stringify(old))];A.legsDecide(choice,'2025-02-10');
    const d=start(m,0,1,now), realNow=Date.now;ctx.Date.now=()=>now;
    try{A.dayBrainApply(d,m)}finally{ctx.Date.now=realNow}
    d.entries.forEach(en=>en.sets.forEach(s=>{s.reps=7;s.done=true}));
    A.commitSession(d,{now:now+36e5});
    const by=id=>A.ST.sessions.find(s=>s.id===id).entries.map(e=>[e.exId,!!e.lite]);
    return[by('d1'),by('s1')]};
  const none=[['s_back_squat',false],['s_romanian_deadlift',false]];
  eq(run('rir'),[[['s_back_squat',true],['s_romanian_deadlift',true],['s_standing_calf_raise',false]],none]);
  eq(run('plan'),[none.concat([['s_standing_calf_raise',false]]),none]);
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
