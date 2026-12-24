/* OVERHUMAN — peaking for a one-rep-max test («Підготовка до рекорду»)
   Ivan approved it on 21 Dec 2026 («дуже офігенно»; the second picture «подобаються
   всі варіанти… ще професійніше»). Spec: docs/redesign/training-ideas-2026-12-21.md,
   section 5.

   No separate program. The person picks 1–3 lifts; for 3 or 4 weeks the plan that
   is on stays on, and only two things change in it:
     · each chosen lift's slot (the first day of the plan that trains it, or, for a
       lift the plan does not hold, the slot of the closest movement on the day that
       trains its main muscle) follows the peak: heavy triples, doubles, a single,
       then a light week and the test;
     · every other slot runs at half its sets, at its usual load.
   When the block ends — the test is done, or the person stops it — the plan is
   exactly what it was: nothing here writes into m.days.

   The block is stored on the plan that is on, as one decision with `at`:
     m.peak = {lifts:[exId], weeks, start, test, base:{exId: e1RM, full load kg},
               put:{exId:{di,si,was}}, moved:{from,why,at}|null, at}
     stopped: the same record with off:true; done: with done:{date,at}.
     waiting for a cut to end: {lifts:[], later:true, test, at}.
   syncMerge takes the newer `at` whole (data/sync.js).
   "Test anyway" on a poor night is ST.learn.dec['peak:ready:<date>'] with `at`
   (SYNC_DECISIONS learn.dec.*). The gate itself is computed, never stored.

   Layer rule: files under domain/ and core/ never touch the DOM. */

/* ---------- the numbers ---------- */
/* 1–3 lifts at once: more and the fatigue of the others keeps any from peaking. */
const PEAK_MAX=3;                                   // @source S150
/* 4 weeks by default, 3 possible; the test on the fifth day of the last week. */
const PEAK_WEEKS_DEF=4, PEAK_WEEKS_MIN=3, PEAK_TEST_DAY=4;   // @source S150
/* The chosen lift, week by week (the last one is the light week of the test).
   Loads are a share of today's estimated max. Epley (S15) puts the reserve of
   each at about 2, 1, 1 and 8 reps — the RIR column of peakRIR(). */
const PEAK_SCHEME=[                                 // @source S150
  {sets:4,reps:3,pct:0.85},
  {sets:3,reps:2,pct:0.90},
  {top:{reps:1,pct:0.93},sets:2,reps:2,pct:0.85},
  {sets:2,reps:2,pct:0.75}];
/* Every other slot: half its sets, its usual load (Travis 2020: cut volume, keep intensity). */
const PEAK_REST=0.5;                                // @source S150
/* A week's top set 2 or more reps of reserve away from the plan moves the next week by 2.5 %. */
const PEAK_ADJ=0.025, PEAK_ADJ_RIR=2;               // @source S150
/* Test day: three attempts at 92, 96 and 102 % of the estimate; 4–5 minutes between
   attempts. A hard warm-up or a little pain caps the day at the estimate (100 %).
   The warm-up is built from the planned opener (Ivan, 21 Dec): 50 % of it for 5,
   70 % for 3, 85 % for 1, the rest after each growing — 2, 2½, 3 minutes. */
const PEAK_ATT=[0.92,0.96,1.02], PEAK_CAP=1.0;      // @source S151
const PEAK_LADDER=[[0.5,5,120],[0.7,3,150],[0.85,1,180]];   // @source S151
const PEAK_REST_SEC=270;                            // @source S151
/* The test, the person's choice: a true single, or three reps — safer with no
   spotter, the max then worked out by Epley (S15). Under 18 it is always three. */
const PEAK_REPS=[1,3];                              // @source S151
/* A last warm-up that felt hard lowers all three attempts by 2.5 % (Ivan, 21 Dec);
   the person may keep the planned weights. */
const PEAK_HARD_DROP=0.025;                         // @source S151
/* The test day the person may pick: up to four weeks after the first possible one. */
const PEAK_PICK_DAYS=28;                            // @source S152
/* When not to: losing more than 1 % of bodyweight a week blocks; 0.5 % or more is
   allowed with "the aim is to match it"; a cut past 12 weeks blocks; the test goes
   2 weeks after the cut's planned end. A poor night suggests 3 days later; a test
   week that the plan has as its deload moves a week. */
const PEAK_LOSS=1.0, PEAK_MILD=0.5;                 // @source S152
const PEAK_LONG_CUT=84, PEAK_AFTER_CUT=14;          // @source S152
const PEAK_POSTPONE=3, PEAK_DELOAD_SHIFT=7;         // @source S152

/* The lifts a max can sensibly be tried on: a compound on a bar, a Smith machine,
   or a weighted dip or pull-up. Dumbbells, cables and machines change too much
   between gyms to make a single meaningful (D, S150). */
const PEAK_CLASSIC=['s_bench_press','s_back_squat','s_deadlift','s_overhead_press','s_weighted_dip',
  's_weighted_pull_up','s_barbell_row','s_front_squat','s_hip_thrust'];
function peakLiftable(exId){
  const e=exById(exId); if(!e||e.t!=='compound'||exAsst(exId))return false;
  if(e.eq==='barbell'||e.eq==='smith')return true;
  return e.eq==='bodyweight'&&/weighted/.test(exId);
}

/* ---------- arithmetic ---------- */
/* The reps left at `pct` of the max after `reps`, by Epley (S15): 30 × (1/pct − 1) − reps. */
const peakRIR=(pct,reps)=>Math.max(0,Math.round(EPLEY_REPS*(1/pct-1)-reps));
/* The scheme of a block of `weeks`: the last weeks of the four. */
const peakScheme=weeks=>PEAK_SCHEME.slice(PEAK_SCHEME.length-clamp(weeks||PEAK_WEEKS_DEF,PEAK_WEEKS_MIN,PEAK_SCHEME.length));
const peakTestDate=(start,weeks)=>addDays(start,7*(weeks-1)+PEAK_TEST_DAY);
/* The weeks laid out backwards from a chosen test day. */
const peakStartFor=(test,weeks)=>addDays(test,-(7*(weeks-1)+PEAK_TEST_DAY));
/* 1 or 3 reps: a person known to be under 18 always tests three (a true single
   needs a spotter the app cannot be; S26's floor is 16). */
const peakRepsLocked=()=>typeof ageMinorNow==='function'&&ageMinorNow();
const peakReps=p=>peakRepsLocked()?3:(p&&p.reps===3?3:1);
/* The max a set of `reps` at no reserve stands for, and back (Epley, S15). */
const peakRepLoad=(full,reps)=>reps>1?full/(1+reps/EPLEY_REPS):full;

/* Today's estimated max of a lift as a full load (the lifter included on a dip),
   with the logged part beside it: {full, ext, bw, rough, date} or null. One rule
   with the exercise page (liftBests, S16). */
function peakBase(exId,asOf){
  const day=asOf||today(), b=liftBests(exId,day), e=b&&b.est;
  if(!e||!(e.kg>=0))return null;
  const bw=bwPart(exId,day), full=loadOf({w:e.kg},exId,day);
  if(!(full>0))return null;
  return{full:full,ext:e.kg,bw:bw,rough:!!(e.rough||e.noRir),date:e.date};
}
/* A share of the max as a number to load: rounded to the plates on the logged
   part (the belt on a dip), never below nothing added. -> {w, L} */
/* A belt is loaded in 2.5 kg plates, light or heavy (load.js rounds a light load to 1 kg, a dumbbell's step). */
const PEAK_BELT_STEP=2.5;                           // @source S151
function peakLoad(exId,full,pct,date){
  const L=full*pct, w=Math.max(0,roundLoad(extFor(L,exId,date),bwPart(exId,date)>0?PEAK_BELT_STEP:0));
  return{w:w,L:loadOf({w:w},exId,date)};
}

/* ---------- which lifts ---------- */
/* Every lift the person could test, with why not when not:
   [{id, n, need, ok, why:''|'few'|'none'|'injury'|'hurts'|'back'|'noest', base}]
   Qualifies: LIFT_MIN counted sessions in the last LIFT_DAYS (S13, liftRowsAll)
   and a recent estimate. A lift with no data is listed only if it is a classic. */
function peakCands(asOf){
  const day=asOf||today(), from=addDays(day,-LIFT_DAYS), seen={};
  (ST.sessions||[]).forEach(s=>{if(!s||!s.date||s.date<from||s.date>day)return;
    (s.entries||[]).forEach(en=>{if(en&&workSets(en).length&&peakLiftable(en.exId))seen[en.exId]=1})});
  const ids=PEAK_CLASSIC.filter(id=>exById(id)).concat(Object.keys(seen).filter(id=>PEAK_CLASSIC.indexOf(id)<0));
  const rows=ids.map(id=>{
    const n=liftRowsAll(id,day).length, base=n?peakBase(id,day):null;
    const hurt=typeof exBlocked==='function'?exBlocked(id):null;
    let why='';
    if(hurt&&bodyPlace(hurt))why=hurt.why==='hurts'?'hurts':'injury';
    else if(typeof backAt==='function'&&backAt(id,day))why='back';
    else if(!n&&!seen[id])why='none';
    else if(n<LIFT_MIN)why='few';
    else if(!base)why='noest';
    return{id:id,n:n,need:LIFT_MIN,ok:!why,why:why,base:base,area:hurt&&hurt.area,limb:hurt&&hurt.limb};
  });
  const rank=r=>r.ok?0:(r.why==='few'||r.why==='noest'?1:(r.why==='none'?3:2));
  return rows.sort((a,b)=>rank(a)-rank(b)||b.n-a.n);
}

/* ---------- when not to ---------- */
/* {block, why:'loss'|'long'|'', loss, long (each on its own: both can hold at once), mild, pace (% a week, signed), cutEnd, after} — the
   weight trend of weightPace() (the one every screen shows) and the phase as it is
   stored. Read only: curPhase() would create a phase on a draw. */
function peakGate(asOf){
  const day=asOf||today(), p=weightPace(day), ph=ST.food&&ST.food.phase;
  const loss=p?-p.pct:0, cut=!!(ph&&ph.kind==='cut'&&ph.start);
  const cutEnd=cut&&ph.weeks>0?addDays(ph.start,ph.weeks*7):null;
  const long=cut&&dayGap(ph.start,day)>PEAK_LONG_CUT;
  const why=loss>PEAK_LOSS?'loss':(long?'long':'');
  const end=cutEnd&&cutEnd>day?cutEnd:day;
  return{block:!!why,why:why,loss:loss>PEAK_LOSS,long:long,mild:!why&&loss>=PEAK_MILD,pace:p?p.pct:null,cutEnd:cutEnd,
    after:addDays(end,PEAK_AFTER_CUT)};
}

/* ---------- the plan as it runs ---------- */
const peakOn=m=>!!(m&&m.peak&&!m.peak.off&&!m.peak.done&&!m.peak.later&&(m.peak.lifts||[]).length);
const peakOf=m=>peakOn(m)?m.peak:null;
/* The plan's week on a calendar day, read forward from this week (weeks in this
   engine are progress, not dates; the plan is assumed to keep one week a week, D). */
function peakPlanWeek(m,date,asOf){
  return mesoWeek(m)+Math.floor(Math.max(0,dayGap(asOf||today(),date))/7);
}
/* Where a chosen lift's peak sets go: its first slot in the plan, or the slot of
   the closest movement on the day that trains its main muscle. -> {di,si,was} */
function peakSlot(m,exId,taken){
  const used=(di,si)=>(taken||[]).some(x=>x&&x.di===di&&x.si===si);
  for(let di=0;di<m.days.length;di++){const si=m.days[di].slots.findIndex(sl=>sl.exId===exId);if(si>=0)return{di:di,si:si,was:null}}
  const e=exById(exId); if(!e||!e.pri||!e.pri.length)return null;
  const pri=e.pri.slice().sort().join('|'), main=e.pri[0], pat=typeof exPat==='function'?exPat(e):null;
  let best=null,bs=-1;
  m.days.forEach((d,di)=>d.slots.forEach((sl,si)=>{
    const x=exById(sl.exId); if(!x||!x.pri||x.pri.indexOf(main)<0||used(di,si))return;
    const sc=(x.pri.slice().sort().join('|')===pri?4:0)+(pat&&typeof exPat==='function'&&exPat(x)===pat?2:0)+(x.t==='compound'?1:0);
    if(sc>bs){bs=sc;best={di:di,si:si,was:sl.exId}}
  }));
  return best;
}
/* A new block, built and not stored: the caller decides (peakStart). The test date
   avoids the plan's deload week and says so (moved). */
function peakNew(m,lifts,weeks,start,o){
  o=o||{};
  let W=clamp(Math.round(weeks)||PEAK_WEEKS_DEF,PEAK_WEEKS_MIN,PEAK_SCHEME.length);
  /* a test day the person picked: the weeks are laid out backwards from it */
  const now=start||today();
  let st=now;
  if(o.test&&o.test>now){st=peakStartFor(o.test,W);if(st<now)st=now}
  const ids=(lifts||[]).filter((x,i,a)=>a.indexOf(x)===i).slice(0,PEAK_MAX);
  const base={}, put={};
  /* lifts the plan holds keep their own slots; the others then take the closest free one */
  const inPlan=id=>m.days.some(d=>d.slots.some(sl=>sl.exId===id));
  ids.filter(inPlan).concat(ids.filter(id=>!inPlan(id))).forEach(id=>{const b=peakBase(id,st);if(b)base[id]=Math.round(b.full*10)/10;
    const s=peakSlot(m,id,Object.keys(put).map(k=>put[k]));if(s)put[id]=s});
  let test=o.test&&o.test>now?o.test:peakTestDate(st,W), moved=null;
  const g=peakDateGuard(m,test,now);
  if(g){moved={from:test,why:g.why};test=g.to}
  return{lifts:ids.filter(id=>base[id]&&put[id]),weeks:W,start:st,test:test,base:base,put:put,moved:moved,
    reps:o.reps===3?3:1,at:Date.now()};
}
/* A test day in the plan's deload week, or in its hardest week (its last loading
   week, where fatigue peaks), moves a week later and says why. -> null | {to, why} */
function peakDateGuard(m,test,asOf){
  if(!m||m.plain)return null;
  let to=test,why='';
  for(let i=0;i<3;i++){
    const w=peakPlanWeek(m,to,asOf), r=w===m.weeks+1?'deload':(w===m.weeks?'hard':'');   // the deload week itself, not the weeks after the block
    if(!r)break;
    if(!why)why=r;to=addDays(to,PEAK_DELOAD_SHIFT);
  }
  return why?{to:to,why:why}:null;
}
/* The days a test may be put on: from the first the weeks allow (or `from`, once
   the block has started) to four weeks after it; the person's training days when
   they have said which. */
function peakDateOptions(m,weeks,asOf,from){
  const now=asOf||today(), W=clamp(Math.round(weeks)||PEAK_WEEKS_DEF,PEAK_WEEKS_MIN,PEAK_SCHEME.length);
  const first=from||peakTestDate(now,W), dd=ST.profile&&ST.profile.day&&ST.profile.day.train&&ST.profile.day.train.days;
  const out=[];
  for(let i=0;i<PEAK_PICK_DAYS;i++){
    const d=addDays(first,i), wd=(new Date(d+'T12:00:00').getDay()+6)%7;
    if(Array.isArray(dd)&&dd.length&&dd.indexOf(wd)<0)continue;
    const g=peakDateGuard(m,d,now);
    out.push({date:d,week:m.plain?0:peakPlanWeek(m,d,now),guard:g});
  }
  return out;
}
function peakStart(m,lifts,weeks,o){
  const p=peakNew(m,lifts,weeks,null,o); if(!p.lifts.length)return false;
  m.peak=p; return save();
}
/* The cut is still on: the date is kept, the lifts are chosen when it comes. */
function peakLater(m,test){m.peak={lifts:[],later:true,test:test,at:Date.now()};return save()}
function peakStop(m){if(!m||!m.peak)return false;m.peak=Object.assign({},m.peak,{off:true,at:Date.now()});return save()}
/* Postpone: the new date goes into the plan at once, with who moved it and why. */
function peakPostpone(m,why){
  const p=peakOf(m); if(!p)return false;
  m.peak=Object.assign({},p,{test:addDays(p.test,PEAK_POSTPONE),moved:{from:p.test,why:why||'ready',at:Date.now()},at:Date.now()});
  return save();
}
/* Changed after the start, until test day: the type, or the day (the weeks keep
   their start; a later day stretches the last week, as a postpone does). */
function peakSetReps(m,reps){
  const p=peakOf(m); if(!p||p.test<=today())return false;
  m.peak=Object.assign({},p,{reps:reps===3?3:1,at:Date.now()});return save();
}
function peakSetDate(m,date){
  const p=peakOf(m); if(!p||p.test<=today()||!(date>today()))return false;
  const g=peakDateGuard(m,date,today()), to=g?g.to:date;
  m.peak=Object.assign({},p,{test:to,moved:{from:date,why:g?g.why:'pick',at:Date.now()},at:Date.now()});
  if(!g)m.peak.moved=null;
  return save();
}
/* "Test anyway" on a poor night: a decision of its own, per day. */
const peakReadyKey=date=>'peak:ready:'+date;
function peakAnyway(date){learnState().dec[peakReadyKey(date)]={choice:'test',at:Date.now()};return save()}
const peakAnswered=date=>{const d=learnRead().dec[peakReadyKey(date)];return!!(d&&d.choice==='test')};

/* Week k (1…weeks) of the block on a day, 0 outside it. The test week stays the
   last one when the test is moved past it. */
function peakWeekOf(p,date){
  if(!p||date<p.start||date>p.test)return 0;
  return Math.min(p.weeks,Math.floor(dayGap(p.start,date)/7)+1);
}
/* The ±2.5 % a lift has earned by the end of week k − 1: each earlier week's top
   set against the reserve the plan asked of it. */
function peakAdj(p,exId,k){
  let f=1;
  const sch=peakScheme(p.weeks);
  for(let w=1;w<k&&w<p.weeks;w++){
    const want=peakRIR(sch[w-1].pct,sch[w-1].reps);
    const ss=(ST.sessions||[]).filter(s=>s.peak===w&&s.peakOf===p.start&&s.entries.some(e=>e.exId===exId&&workSets(e).length));
    if(!ss.length)continue;
    const got=[];ss.forEach(s=>s.entries.forEach(e=>{if(e.exId===exId)workSets(e).forEach(x=>{const r=setRIR(x);if(r!=null&&x.reps===sch[w-1].reps)got.push(r)})}));
    if(!got.length)continue;
    const r=Math.min.apply(null,got);
    if(r-want>=PEAK_ADJ_RIR)f*=1+PEAK_ADJ;else if(want-r>=PEAK_ADJ_RIR)f*=1-PEAK_ADJ;
  }
  return f;
}
/* What a chosen lift does in week k: {sets, reps, pct, w, L, rir, top:{reps,pct,w,L}|null}. */
function peakWork(p,exId,k,date){
  const sch=peakScheme(p.weeks)[clamp(k,1,p.weeks)-1], full=(p.base[exId]||0)*peakAdj(p,exId,k), d=date||today();
  const a=peakLoad(exId,full,sch.pct,d);
  const out={sets:sch.sets,reps:sch.reps,pct:sch.pct,w:a.w,L:a.L,rir:peakRIR(sch.pct,sch.reps),top:null};
  if(sch.top){const b=peakLoad(exId,full,sch.top.pct,d);out.top={reps:sch.top.reps,pct:sch.top.pct,w:b.w,L:b.L,rir:peakRIR(sch.top.pct,sch.top.reps)}}
  return out;
}
/* One day of the plan during week k, slot by slot: what the logger opens with and
   what "Your week" draws. [{si, exId, was, peak:bool, sets, from, work}] */
function peakDay(m,p,di,k,date){
  const d=m.days[di]; if(!d)return[];
  const w=mesoWeek(m);
  return d.slots.map((sl,si)=>{
    const lift=p.lifts.find(id=>p.put[id]&&p.put[id].di===di&&p.put[id].si===si);
    const from=plannedSets(m,di,si,w);
    if(lift){const wk=peakWork(p,lift,k,date);return{si:si,exId:lift,was:p.put[lift].was,peak:true,sets:wk.sets+(wk.top?1:0),from:from,work:wk}}
    return{si:si,exId:sl.exId,was:null,peak:false,sets:Math.max(1,Math.ceil(from*PEAK_REST)),from:from,work:null};
  });
}
/* The bars of the chart: each week's sets of a lift against its usual week —
   the plan's sets of it in the current week, all days together. */
function peakBars(m,p,exId){
  const w=mesoWeek(m);let usual=0;
  m.days.forEach((d,di)=>d.slots.forEach((sl,si)=>{if(sl.exId===exId||(p.put[exId]&&p.put[exId].di===di&&p.put[exId].si===si))usual+=plannedSets(m,di,si,w)}));
  usual=Math.max(usual,1);
  return peakScheme(p.weeks).map((s,i)=>{
    const last=i===p.weeks-1, n=last?PEAK_ATT.length:s.sets+(s.top?1:0);
    return{k:i+1,sets:n,share:Math.min(1,n/usual),pct:last?null:s.pct,test:last,sch:s};
  });
}

/* ---------- test day ---------- */
/* Last night against the person's own usual, by the same rules as every screen
   (domain/activities.js: sleepState, rhrState, hrvState; S02, S40). Suggests,
   never blocks. Only their far level counts here — a short night (under 6 h,
   or 90 min under the usual) or HRV / resting pulse 2 SD from the usual: on
   the owner's real Garmin years the near level (1 SD) marks 420 of 924 days,
   and a test asked off every other morning, over a pulse 1 beat up, is noise.
   -> {bad, sleep (min)|null, rhr (bpm above usual)|null, hrv} */
function peakReady(date){
  const d=date||today(), S=sleepState(d), R=rhrState(d), H=hrvState(d);
  const sleep=S&&S.lvl==='bad'?S.v:null;
  const rhr=R&&R.lvl==='bad'?Math.round(R.dev):null;
  const hrv=H&&H.lvl==='bad'?Math.round(H.v):null;
  return{bad:sleep!=null||rhr!=null||hrv!=null,sleep:sleep,rhr:rhr,hrv:hrv,hrvMean:H&&H.mean?Math.round(H.mean):null};
}
/* The warm-up ladder to the first attempt, built from the opener: [{w, L, reps, pct, rest}].
   `rest` is the pause after the step, in seconds; the last one leads into the opener. */
function peakLadder(p,exId,date,o){
  const at=peakAttempts(p,exId,date,o), open=at[0]?at[0].L:0, out=[];
  const pct=open/(p.base[exId]||1);
  PEAK_LADDER.forEach(r=>{const a=peakLoad(exId,p.base[exId]||0,pct*r[0],date);
    if(out.length&&out[out.length-1].L===a.L)return;
    out.push({w:a.w,L:a.L,reps:r[1],pct:r[0],rest:r[2]})});
  return out;
}
/* The three attempts, as the day has gone so far.
   o.feel  the last warm-up: 'easy' | 'ok' | 'hard'
   o.pain  'no' | 'some' | 'bad'
   o.done  [{how:'easy'|'hard'|'miss'}] the attempts logged, in order
   o.keep  the planned weights kept after a hard warm-up
   A hard warm-up lowers all three by PEAK_HARD_DROP unless the person keeps
   them; a little pain caps the day at the estimate and takes the third away;
   strong pain takes all three. A missed first is tried again at the
   same weight; a second that did not go easily leaves out the third.
   -> [{k, pct, w, L, reps, drop:bool, off:'' | 'cap' | 'pain' | 'second' | 'first', rec:bool}] */
function peakAttempts(p,exId,date,o){
  o=o||{};const done=o.done||[];
  /* a little pain turns a single into the three-rep test, and caps it (spec, pain rule) */
  const reps=o.pain==='some'?3:peakReps(p), max=peakRepLoad(p.base[exId]||0,reps);
  const drop=o.feel==='hard'&&!o.keep, full=drop?max*(1-PEAK_HARD_DROP):max;
  const capped=o.pain==='some';
  const pcts=PEAK_ATT.slice();
  if(capped)pcts[1]=PEAK_CAP;
  if(done[0]&&done[0].how==='miss')pcts[1]=pcts[0];
  return pcts.map((pct,i)=>{
    let off='';
    if(o.pain==='bad')off='pain';
    else if(i===2&&capped)off='cap';
    else if(i===2&&done[0]&&(done[0].how==='miss'||done[0].how==='hard'))off='first';
    else if(i===2&&done[1]&&done[1].how!=='easy')off='second';
    const a=peakLoad(exId,full,pct,date);
    return{k:i+1,pct:pct,w:a.w,L:a.L,reps:reps,drop:drop,off:off,rec:a.L>max+1e-9};
  });
}
/* The test as a workout of its own (off plan: it marks no day done and feeds no
   progression). Each lift: its warm-up ladder (warm-up sets) and three attempt
   rows (att 1–3). Built, not stored: the screen puts it in ST.draft. */
function peakTestDraft(m,p,date){
  const d=date||today();
  const entries=p.lifts.map(id=>{
    const sets=peakLadder(p,id,d).map(r=>({w:r.w,reps:r.reps,rir:'',done:false,warm:true,fail:false,gw:r.w,rest:r.rest,as:{w:true,reps:true}}))
      /* `gw`: a load the app chose (validate.js, judgeSet 7), so an attempt off the lifter's
         usual plate step is not taken for a typo and left out of the records */
      .concat(peakAttempts(p,id,d).map(a=>({w:a.w,reps:a.reps,rir:'',done:false,warm:false,fail:false,att:a.k,gw:a.w,as:{w:true,reps:true}})));
    const R=peakReps(p);
    return{exId:id,sets:sets,...exNoteStart(id,''),rest:PEAK_REST_SEC,hint:null,ss:null,rec:false,peak:1,tgt:{w:null,reps:R,rir:0,lo:R,hi:R}};
  });
  return{id:uid(),date:d,started:Date.now(),mesoId:null,week:0,dayIdx:0,fb:{},peak:'test',peakOf:p.start,peakMeso:m.id,
    dayName:t('peak.sessName'),title:{peak:true},entries:entries,plan:planSnapshot(entries),rest:null,restOwn:true,fin:{},
    pk:{}};
}
/* One attempt, logged: made easily, made hard, or missed. A miss is reps 0 and
   fail, which isWork already leaves out; a made single is its own max, a made
   triple at no reserve stands for a max by Epley (S15) — an estimate. `reps`:
   the reps the attempt asked for (1 or 3). */
function peakAttemptSet(d,exId,k,how,reps){
  const en=d&&d.entries.find(e=>e.exId===exId); if(!en)return null;
  const s=en.sets.find(x=>x.att===k); if(!s)return null;
  s.done=true;s.rir=0;s.feel=how;
  if(how==='miss'){s.reps=0;s.fail=true}else{s.reps=reps===3||(!reps&&s.reps===3)?3:1;s.fail=false}
  return s;
}
/* What the attempts logged so far say, for peakAttempts. */
function peakDone(d,exId){
  const en=d&&d.entries.find(e=>e.exId===exId); if(!en)return[];
  return en.sets.filter(x=>x.att&&x.done).sort((a,b)=>a.att-b.att).map(x=>({how:x.feel||(x.fail?'miss':'hard'),w:x.w}));
}
/* The test is finished (domain/meso.js commitSession): the block is over and the
   plan is whole again. The made singles are now the lifts' best sets, so the
   next working weights come from them (suggestLoad reads the last performance). */
function peakFinish(d){
  if(!d||d.peak!=='test')return false;
  const m=(ST.mesos||[]).find(x=>x.id===d.peakMeso), p=peakOf(m); if(!p)return false;
  m.peak=Object.assign({},p,{done:{date:d.date,at:Date.now()},at:Date.now()});
  return true;
}
/* The best made attempt of each lift in a test session. */
function peakResult(sess){
  const out={};
  ((sess&&sess.entries)||[]).forEach(en=>(en.sets||[]).forEach(x=>{
    if(x.att&&isWork(x)&&(!out[en.exId]||x.w>out[en.exId].w))out[en.exId]={w:x.w,att:x.att,L:loadOf(x,en.exId,sess.date)};
  }));
  return out;
}
/* What the test came to, lift by lift, for the result screen (Ivan, 21 Dec):
   [{exId, w, reps, L, max, est, base, gain}] — `max` the best made attempt as a max:
   a single is its own (est false), a triple stands for one by Epley at no reserve
   (S15, est true: an estimate, never a record); `base` the estimate the block was
   planned from; `gain` max − base. A lift with no attempt made: w 0, max 0. */
function peakOutcome(sess,p){
  const res=peakResult(sess), lifts=(p&&p.lifts)||Object.keys(res);
  return lifts.map(id=>{
    const en=((sess&&sess.entries)||[]).find(e=>e.exId===id);
    const best=en?(en.sets||[]).filter(x=>x.att&&isWork(x)).map(x=>({x:x,max:e1rm(loadOf(x,id,sess.date),x.reps,0)}))
      .sort((a,b)=>b.max-a.max)[0]:null;
    const base=(p&&p.base&&p.base[id])||0;
    if(!best)return{exId:id,w:0,reps:0,L:0,max:0,est:false,base:base,gain:0};
    const max=Math.round(best.max*100)/100;
    return{exId:id,w:best.x.w,reps:best.x.reps,L:loadOf(best.x,id,sess.date),max:max,est:best.x.reps>1,base:base,gain:Math.round((max-base)*100)/100};
  });
}
/* The day before the test, one reminder (Ivan, 21 Dec): «Tomorrow: bench press test.
   Warm-up and attempts are ready.» Sent with the training reminders (data/pulse.js),
   under their switch, at the same hour as they are: [{date, time, p:{peak}}] or []. */
function peakRemindItems(){
  const m=(ST.mesos||[]).find(x=>x.active), p=peakOf(m); if(!p||p.done)return[];
  const d=addDays(p.test,-1), t0=today();
  if(d<t0||d>addDays(t0,6))return[];
  const hh=String(dayMorningHour(d)).padStart(2,'0')+':00';
  const nm=p.lifts.map(id=>exNames(id));
  return[{date:d,time:hh,p:{peak:{en:nm.map(x=>x.en).join(', '),uk:nm.map(x=>x.uk).join(', ')}}}];
}
/* Why the first working weight after a peak drops (domain/meso.js suggestLoad,
   where `t` is the week's reserve). */
const peakLoadWhy=()=>t('peak.loadWhy');
