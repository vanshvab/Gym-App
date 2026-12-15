/* OVERHUMAN — mesocycle engine
   Renaissance Periodization's method: RIR ramp, per-muscle set progression
   from soreness, pump and measured performance, local MRV detection, recovery
   sessions, deload, load and rep targets.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* Sources, all Renaissance Periodization unless marked. Text in double quotes
   below is copied from the page; everything else is a restatement.
   [SPA]  Set Progression Algorithm — Israetel, Hoffmann, Davis, Feather,
          "Scientific Principles of Hypertrophy Training" (2021), restated on
          rpstrength.com, "Training Volume Landmarks for Muscle Growth".
   [GUIDE] the per-muscle hypertrophy guides, their sections on progression
          (help.rpstrength.com and rpstrength.com/blogs/articles/…-hypertrophy-training-tips).
   [PROG] rpstrength.com, "Progressing for Hypertrophy".
   [APP]  RP Hypertrophy app help, "How does the app determine when to add
          weight, reps and sets?".                                            */

const MESO_MIN=4, MESO_MAX=6;   // accumulation weeks RP runs before a deload
const SLOT_MAX=8;               // sets of one exercise in one session
const MUSCLE_DAY_MAX=12;        // [GUIDE] "8-12 set per muscle per session maximum"  @source S09
const DAY_MAX=30;               // second-hand: a published summary of RP's book puts the usual  @source S09
                                // session ceiling near 25 sets and calls 30+ suspect. No add past it.
const DELOAD_RIR=5;             // a deload set is nowhere near failure  @source S09
const PLAIN_RIR=2;              // the reserve of a plan run without a block (see "a plan run without a block")  @source S73

/* ---------- RIR across the accumulation phase ----------
   [GUIDE] "keep reps stable from week to week while letting your RIR decline
   from a 3 or 4 RIR start until it gets down to 0" — or to 1 on lifts where
   the bar can come down on the lifter.
   [PROG] over four weeks: 4 RIR, then "3 RIR, 2 RIR, and finally 1 RIR in the
   last week before deloading"; in a longer block "you can milk out 3 and 2
   RIRs for a couple of weeks each", and "not to hang out at 4 RIR too long".
   So the schedule is whole numbers, one step down per week, and any spare
   weeks are spent at 2 first, then 3, then 1 — never by repeating the final
   week, which is the one at or next to failure.                              */
function rirSchedule(weeks,start,end){
  weeks=Math.max(1,Math.round(weeks)||1); start=Math.round(start); end=Math.round(end);
  if(start<end)start=end;
  if(weeks===1)return[end];
  const levels=[];for(let r=start;r>=end;r--)levels.push(r);
  if(weeks<=levels.length){                       // fewer weeks than steps: keep both ends
    const out=[];for(let w=0;w<weeks;w++)out.push(Math.round(start-(start-end)*w/(weeks-1)));
    return out;
  }
  const cnt={};levels.forEach(r=>cnt[r]=1);
  let pool=[2,3,1].filter(r=>r<=start&&r>end);
  if(!pool.length)pool=levels.filter(r=>r!==end);
  if(!pool.length)pool=[end];
  for(let extra=weeks-levels.length,i=0;extra>0;extra--,i++)cnt[pool[i%pool.length]]++;
  const out=[];levels.forEach(r=>{for(let j=0;j<cnt[r];j++)out.push(r)});
  return out;
}
/* ---------- a plan run without a block ----------
   A mesocycle is a way of running a plan, and so is its absence: the same
   object with one flag, `plain`. It is not a second kind of plan. The days,
   the slots, the feedback after a session, the measured performance and the
   load targets are the block's own, and the same functions work them.

   What the flag takes away is the block around the weeks:
     no RIR ramp  the schedule is flat. That part needs no flag, it is the
                  existing fields saying so: startRIR === endRIR (PLAIN_RIR
                  unless another is given), and `rirs` repeats it.
     no deload    there is no week after `weeks`, so isDeload is never true
                  and nothing is halved on a schedule.
     no end       `weeks` is not a length chosen in advance. It is how far
                  the plan has been trained, plus the week ahead: it grows by
                  one each time a week is trained in or closed (plainExtend).
                  There is always a next week for the feedback to write its
                  sets into, and the plan never reports itself finished.

   What stays, because it is the engine and not the block: sets move per
   muscle from soreness, pump and measured performance (applyFeedback); two
   missed sessions in a row are that muscle's local MRV, answered with one
   recovery session and a resume at fewer sets. That recovery session is the
   only rest such a plan takes by itself — the interface says so before the
   lifter chooses it.

   Why a flag, and only one. "The week after the last one is a deload" is
   what `weeks` means in this object; a plan with no deload cannot be spelled
   with the fields that were there. Everything else about it can.          */
const isDeload=(m,w)=>!m.plain&&w>m.weeks;
const totalWeeks=m=>m.plain?m.weeks:m.weeks+1;
/* Is there a week after `w` for this session's answers to move? In a block,
   not after the last accumulation week; in a plain plan, always. */
const plansNextWeek=(m,w)=>!!m&&(!!m.plain||w<m.weeks);
/* Give a plain plan its weeks up to `to`: every slot carries its last count
   forward and the reserve stays where it was. A block is left alone. The
   reach is bounded so that one bad week number cannot grow a plan without
   end. Returns the weeks added; the caller saves. */
function plainExtend(m,to){
  if(!m||!m.plain)return 0;
  to=Math.min(Math.round(to)||0,m.weeks+52);
  if(!m.rirs||m.rirs.length<m.weeks)m.rirs=rirSchedule(m.weeks,m.startRIR,m.endRIR);
  let n=0;
  while(m.weeks<to){
    m.weeks++;n++;
    m.rirs.push(m.rirs[m.rirs.length-1]);
    m.days.forEach(d=>d.slots.forEach(sl=>{while(sl.ws.length<m.weeks)sl.ws.push(sl.ws[sl.ws.length-1])}));
  }
  return n;
}
/* Deload week = weeks+1. The schedule is stored on the plan so that ending a
   block early does not rewrite the targets of weeks already trained. */
function rirFor(m,w){
  if(isDeload(m,w))return DELOAD_RIR;
  const s=(m.rirs&&m.rirs.length>=m.weeks)?m.rirs:rirSchedule(m.weeks,m.startRIR,m.endRIR);
  return s[clamp(w,1,s.length)-1];
}
/* The week's RIR for one movement: never below that movement's own floor. */
function targetRIR(m,w,exId){
  const ex=exById(exId), base=m?rirFor(m,w):2;
  return Math.max(base,(ex&&ex.rirMin)||0);
}

/* ---------- the plan ----------
   A slot carries one set count per accumulation week (ws) and its deload count
   (dl). RP adds sets only when recovery warrants it, so a new plan is flat:
   week 1's count carried forward, and feedback moves it from there. The old
   built-in "+1 set every second week" guess is gone.                         */
/* A day's name without a number the app already shows. A routine imported
   as "D1 - Upper Heavy" was drawn as "D1 · D1 - Upper Heavy" everywhere the
   app puts its own D1 in front, and after a reorder the copied number is
   wrong anyway. So a leading day number — D1, Д1, Day 1, День 1, Dag 1,
   followed by a dash, dot, colon, bar or space — is dropped; a name that is
   nothing but the number keeps it. Applied where a plan is made (newMeso) and
   where a name is drawn, so plans stored before this read clean too. */
const DAY_NUM_PREFIX=/^\s*(?:d|д|day|день|dag)\s*\d{1,2}(?:\s*[-–—·:.|/)]+\s*|\s+)(?=\S)/iu;
function dayBare(name){
  const s=String(name==null?'':name), b=s.replace(DAY_NUM_PREFIX,'').trim();
  return b||s.trim();
}

function newMeso(o){
  /* A plain plan starts with the one week it is in and a flat reserve; the
     length and the two ends of a ramp are a block's to choose. */
  const plain=!!o.plain;
  const weeks=plain?1:clamp(Math.round(o.weeks)||MESO_MIN,1,12);
  const flat=plain?clamp(o.startRIR==null?PLAIN_RIR:Math.round(o.startRIR),0,4):0;
  const sR=plain?flat:(o.startRIR==null?3:o.startRIR), eR=plain?flat:(o.endRIR==null?0:o.endRIR);
  const m={id:uid(),name:o.name,weeks,start:o.start||today(),goal:o.goal||ST.profile.goal,
    startRIR:sR,endRIR:eR,rirs:rirSchedule(weeks,sR,eR),active:true,restOwn:true,
    kind:o.kind||'rp',tpl:o.tpl||null,focus:o.focus||null,mus:{},closed:{},
    days:o.days.filter(d=>d.slots.length).map(d=>({name:dayBare(d.name),slots:d.slots.map(s=>{
      const rr=repRange(exById(s.exId)), n=clamp(Math.round(s.sets)||3,1,SLOT_MAX);
      /* A program brought over with its weeks written out (data/program-import.js,
         PROGF.blockPlan) carries the author's sets for every working week (wk)
         and for the deload (dlw). They are kept while week 1 still reads as the
         author wrote it; a slot whose sets the lifter changed ramps from there. */
      const wk=Array.isArray(s.wk)&&s.wk.length&&s.wk[0]===n?s.wk:null;
      const sl={exId:s.exId,repLow:s.repLow||rr[0],repHigh:s.repHigh||rr[1],note:s.note||'',
        rest:s.rest>0?s.rest:null,              /* null: the rest in Settings, read live (restFor) */
        ws:wk?Array.from({length:weeks},(_,i)=>clamp(Math.round(wk[Math.min(i,wk.length-1)])||n,1,SLOT_MAX)):Array(weeks).fill(n),
        dl:wk&&s.dlw>0?clamp(Math.round(s.dlw),1,SLOT_MAX):Math.max(1,Math.floor(n/2))};   /* the deload is half the sets, never more: 3 sets were rounded up to 2 (audit T18) */
      if(s.ss)sl.ss=s.ss;
      return sl;
    })}))};
  if(plain)m.plain=true;
  return m;
}
/* ---------- which plan is on, and how the one before it was left ----------
   One plan is on at a time. Switching another one on is a decision, and so is
   what it does to the plan that was on, so both are written down with the
   moment they were made:

     m.run = {s:'on', at}
     m.run = {s:'stopped', at, week, day, date}   a block left before its end:
                                                  the week it stood in, the days
                                                  of that week already trained,
                                                  the calendar day it was left
     m.run = {s:'done', at, week, day, date}      a block closed by hand with
                                                  only its last week or deload
                                                  left (plan-status.js)
     m.run = {s:'off', at}                        nothing to keep a place in: a
                                                  plain plan, a finished block,
                                                  a block never trained

   A record carrying `at` is taken whole from whichever device decided later
   (data/sync.js, syncMerge), and `active` follows the records where a state
   arrives (plan-status.js, normalizePlans). A plan made before this was
   written has no record and is read off its sessions instead (planStatus).
   The sessions are never touched: a stopped block keeps its exact place. */
function runLeft(m,now){
  const at=now||Date.now();
  if(m.plain||mesoFinished(m)||!ST.sessions.some(s=>s.mesoId===m.id))return{s:'off',at};
  const w=mesoWeek(m);
  return{s:'stopped',at,week:w,day:m.days.filter((d,i)=>dayDone(m,w,i)).length,date:today()};
}
function activateMeso(m){
  const at=Date.now();
  ST.mesos.forEach(x=>{if(x!==m&&x.active){x.active=false;x.run=runLeft(x,at)}});
  m.active=true;m.run={s:'on',at};
  if(ST.mesos.indexOf(m)<0)ST.mesos.push(m);
  return save();
}

/* Plans made before the deload count had its own field keep it at the end of ws. */
function plannedSets(m,d,s,w){
  const sl=m.days[d].slots[s];
  if(isDeload(m,w))return sl.dl!==undefined?sl.dl:sl.ws[sl.ws.length-1];
  return sl.ws[clamp(w,1,Math.min(m.weeks,sl.ws.length))-1];
}
function setPlanned(m,d,s,w,n){
  const sl=m.days[d].slots[s]; n=clamp(n,0,SLOT_MAX);
  if(isDeload(m,w)){if(sl.dl!==undefined)sl.dl=n;else sl.ws[sl.ws.length-1]=n}
  else sl.ws[clamp(w,1,Math.min(m.weeks,sl.ws.length))-1]=n;
  return save();
}
/* A hand edit carries forward the same way feedback does. */
function setPlannedFrom(m,d,s,w,n){
  const sl=m.days[d].slots[s]; n=clamp(n,0,SLOT_MAX);
  if(isDeload(m,w))return setPlanned(m,d,s,w,n);
  for(let i=w;i<=m.weeks&&i<=sl.ws.length;i++)sl.ws[i-1]=n;
  return save();
}
/* Direct sets per muscle the plan holds for one week — RP's way of counting. */
function plannedDirect(m,w){
  const out={};
  m.days.forEach((d,di)=>d.slots.forEach((sl,si)=>{
    const ex=exById(sl.exId);if(!ex||!exCountsVolume(ex))return;
    const n=plannedSets(m,di,si,w);
    ex.pri.forEach(k=>out[k]=(out[k]||0)+n);
  }));
  return out;
}
const dayTotal=(m,d,w)=>m.days[d].slots.reduce((a,_,si)=>a+plannedSets(m,d,si,w),0);
const muscleSlots=(m,d,k)=>m.days[d].slots.map((sl,si)=>({sl,si,ex:exById(sl.exId)})).filter(o=>o.ex&&exCountsVolume(o.ex)&&o.ex.pri.indexOf(k)>=0);

/* ---------- which week it is ----------
   Progress, not the calendar. A week is over when every day in it has been
   trained or the lifter has moved past it; RP's own app advances the same
   way. Counting days from a start date put anyone who missed a week into
   loads and RIR they had not earned, and "two sessions in a row" for the MRV
   rule means sessions, not dates.                                            */
const dayDone=(m,w,i)=>ST.sessions.some(s=>s.mesoId===m.id&&s.week===w&&s.dayIdx===i);
/* The latest week with a session in it. Training in a later week is itself the
   decision to leave the earlier ones, so no flag has to have been stored —
   which also makes plans written by older versions of the app read correctly. */
const lastTrained=m=>ST.sessions.reduce((a,s)=>(s.mesoId===m.id&&s.week>a)?s.week:a,0);
const weekDone=(m,w)=>!!(m.closed&&m.closed[w])||w<lastTrained(m)||m.days.every((d,i)=>dayDone(m,w,i));
function mesoWeek(m){
  for(let w=1;w<=totalWeeks(m);w++)if(!weekDone(m,w))return w;
  return totalWeeks(m);
}
/* A block is over when its deload is. A plain plan has no last week. */
const mesoFinished=m=>!m.plain&&weekDone(m,totalWeeks(m));
function closeWeek(m,w){m.closed=m.closed||{};m.closed[w]=1;plainExtend(m,w+1);return save()}

/* ---------- performance of a set ---------- */
/* e1rm(load, reps, rir) lives in domain/stimulus.js beside setRIR and isWork,
   so the Claude connector (worker/mcp.js) estimates a 1RM by the same rule. */
/* The best set of one exercise in one session, by estimated 1RM. `date` lets
   load.js add the lifter's own weight where the movement carries it: without
   it a weighted pull-up is judged on the belt alone (see load.js). The
   returned set carries `L`, the load it actually put on the body, so that
   whatever compares two sessions does not have to work it out again. */
const topSet=(en,date)=>{
  let b=null,v=-1;
  const ctx=en&&en.exId?{exId:en.exId,date:date}:null;
  ((en&&en.sets)||[]).forEach(s=>{
    const L=loadIn(s,ctx);
    if(!isWork(s))return;
    const e=e1rm(L,s.reps,setRIR(s));
    if(e>v){v=e;b=Object.assign({},s,{e1rm:e,L:L})}
  });
  return b;
};
/* Tonnage of one exercise in one session. Kept for the exercise screen only:
   within a single movement it tracks work capacity; across movements, or as a
   measure of stimulus, it means little (see stimulus.js). */
const volOf=en=>sum(workSets(en).map(s=>setTon(en.exId,s)));   /* an assisted movement's help is not tonnage (audit TRK-4) */

/* The last real performance of a movement. A deload week and a recovery
   session are deliberately easy, so neither is something to progress from.

   The same day of the same plan first (audit TL1, P0). A movement trained on
   two days of a plan is two different jobs: Ivan's Smith shrug is 110 x 18 on
   the weak-points day and 80 x 20 on the light upper day. Reading the newest
   session of the movement on any day, the logger asked for 75 kg x 20 on the
   weak-points day — and the score, which compares with that same day of the
   week before, then read the session as "could not match 110 x 18", three
   times over, which is half of a local MRV. RP's rule is the same exercise in
   the same session slot: "add enough weight to get your target RIR with the
   same reps as last week". So o = {mesoId, dayIdx} picks that day's own last
   session; only a day with no history of the movement falls back to the
   newest session anywhere. Called without o, the newest anywhere, as before. */
function lastPerf(exId,beforeId,o){
  const ss=ST.sessions.filter(s=>{
    if(s.id===beforeId)return false;
    const mm=s.mesoId&&ST.mesos.find(x=>x.id===s.mesoId);
    if(mm&&isDeload(mm,s.week))return false;
    return s.entries.some(e=>e.exId===exId&&!e.rec&&workSets(e).length);
  }).sort((a,b)=>a.date<b.date?1:(a.date>b.date?-1:(b.started||0)-(a.started||0)));
  if(!ss.length)return null;
  const same=o&&o.mesoId&&o.dayIdx!=null?ss.filter(s=>s.mesoId===o.mesoId&&s.dayIdx===o.dayIdx&&s.week>=1):[];
  const s=same.length?same[0]:ss[0],en=exEntryOf(s,exId,e=>!e.rec&&workSets(e).length);   /* every entry of it that session (audit T10) */
  return{date:s.date,week:s.week,entry:en,top:topSet(en,s.date),sameDay:!!same.length};
}
function firstWeekTop(m,exId){
  const ss=ST.sessions.filter(s=>s.mesoId===m.id&&s.week>=1&&s.week<=m.weeks&&
      s.entries.some(e=>e.exId===exId&&!e.rec&&workSets(e).length))
    .sort((a,b)=>(a.week-b.week)||(a.date<b.date?-1:1));
  return ss.length?topSet(exEntryOf(ss[0],exId,e=>!e.rec&&workSets(e).length),ss[0].date):null;   /* every entry (audit T10) */
}

/* ---------- load and rep target for the next session ----------
   [GUIDE] "The way you keep the reps stable as RIR falls is by adding weight";
   "If you can't realistically add weight, you can add reps"; leave the rep
   range and weight is added to get back into it; and jumps stay conservative,
   "Since getting to failure too soon is MUCH WORSE than getting there a bit
   slower". [APP] the weight rises "by a few percentage points each week", and
   where the next plate is too big a jump a rep is added to each set instead.

   Worked from the last top set (load, reps, RIR). reps + RIR is how many reps
   that load allowed; Epley's 1RM = w(1 + reps/30) then gives the load that
   allows last week's reps plus this week's reserve:

       next = last x (30 + reps + RIR) / (30 + reps + targetRIR)

   capped at +5 % and -10 %, then rounded to what can be loaded (2.5 kg, or
   1 kg under 20 kg). If rounding lands on the same load, reps move instead.  */
/* What the gym actually offers, in kilograms (audit TL4, TL5).
   The step used to be the largest increment every load ever logged is a
   multiple of. One stray number broke it: a single 4 kg set among 2.5 kg
   dumbbells made the step 0.5 and the app prescribed 34 and 36.5 kg dumbbells
   that no rack holds; a lifter who only ever loaded 10 kg plates got 10 kg
   jumps on a Romanian deadlift (9 %); Hevy's pound stacks (6.8, 11.3 kg) made
   it 0.1 and the app asked for 8.6 kg on a cable. So the step now comes from
   the equipment, and the log is read only where the equipment says nothing:

     barbell, smith   a pair of the gym's smallest plates (plates.js, 2 x 1.25)
     plate            one smallest plate (a plate held, a belt)
     dumbbell         a rack: 1 kg up to 10 kg, 2.5 kg from there
     anything else    a stack or a machine whose positions only the log knows:
                      every load logged, filled in and extended by the step
                      the loads used in at least two sessions are most often
                      apart by (a load seen once cannot set the step)

   A ladder is {step} for a fixed increment, {db:1} for the rack, {grid, step}
   for a stack; a plain number still works as a fixed step and nothing at all
   as the old guess (2.5 above 20 kg, 1 below). Everything returned is rounded
   to the gram, so 0.1 x 146 is 14.6 and never 14.600000000000001 (TL5). */
const DB_RACK={lo:1,hi:2.5,at:10};      // @source S112 — dumbbell rack steps and where they change
const LADDER_SEEN=2;                    // @source S112 — sessions a load needs before it can set a stack's step
const LADDER_MIN=3;                     // @source S112 — positions before the log's ladder is trusted
const r3=x=>Math.round(x*1000)/1000;
const loadStep=(w,step)=>{
  if(step&&typeof step==='object'){
    if(step.db)return w<DB_RACK.at-1e-9?DB_RACK.lo:DB_RACK.hi;
    if(step.step>0)return step.step;
    step=0;
  }
  return step>0?step:(w<20?1:2.5);
};
/* The loads a stack ladder can give around w: its own positions, and between
   and past them every step from the lightest — a position the lifter has not
   used twice is still one the stack has, unless a real one sits within a
   third of a step of it (Hevy's 11.3 kg is the pin a 2.3 kg grid would call
   11.4). */
function ladderPts(q,w){
  const g=q.grid, s=q.step>0?q.step:1, top=Math.max(g[g.length-1],w)+2*s, out=g.slice();
  for(let x=g[0],i=0;x<top&&i<2000;i++){x=r3(x+s);if(!g.some(y=>Math.abs(y-x)<s/3))out.push(x)}
  for(let x=g[0],i=0;x-s>-1e-9&&x>w-2*s&&i<2000;i++){x=r3(x-s);out.push(x)}
  return out.sort((a,b)=>a-b);
}
const onGrid=q=>!!(q&&typeof q==='object'&&q.grid&&q.grid.length);
const roundLoad=(w,step)=>{
  if(onGrid(step)){const p=ladderPts(step,w);let b=p[0];p.forEach(x=>{if(Math.abs(x-w)<Math.abs(b-w)-1e-9)b=x});return b}
  const q=loadStep(w,step);return r3(Math.round(w/q)*q);
};
/* The next load up the ladder, and the next one down. */
const stepUp=(w,step)=>{
  if(onGrid(step)){const p=ladderPts(step,w).filter(x=>x>w+1e-9);return p.length?p[0]:r3(w+step.step)}
  const q=loadStep(w+1e-6,step);return r3((Math.floor(w/q+1e-6)+1)*q);
};
const stepDown=(w,step)=>{
  if(onGrid(step)){const p=ladderPts(step,w).filter(x=>x<w-1e-9);return p.length?p[p.length-1]:0}
  const q=loadStep(Math.max(0,w-1e-6),step);return Math.max(0,r3((Math.ceil(w/q-1e-6)-1)*q));
};
/* Round DOWN to what the gym offers. The cap on a week's jump is five per
   cent, and rounding to the nearest plate can walk straight past it: at 25 kg
   the ceiling is 26.25 and the nearest 2.5 is 27.5, which is ten per cent.
   Below about 50 kg that happened on every single suggestion. So anywhere a
   cap has to hold, the rounding goes down and never up. */
const floorLoad=(w,step)=>{
  if(onGrid(step)){const p=ladderPts(step,w).filter(x=>x<=w+1e-9);return p.length?p[p.length-1]:0}
  const q=loadStep(w,step);return r3(Math.floor(w/q+1e-9)*q);
};
/* The ladder of one movement. beforeId leaves a session out (the one being
   logged). */
function loadLadder(exId,beforeId){
  const ex=exById(exId), eq=ex&&ex.eq;
  const G=typeof plateGym==='function'?plateGym():null, small=G&&G.plates.length?Math.min.apply(null,G.plates):1.25;
  if(eq==='barbell'||eq==='smith')return{step:r3(2*small),eq};
  if(eq==='plate')return{step:small,eq};
  if(eq==='dumbbell')return{db:1,eq};
  const seen={};
  (ST.sessions||[]).forEach(s=>{
    if(s.id===beforeId)return;
    const here={};
    (s.entries||[]).forEach(en=>{if(en.exId!==exId)return;
      workSets(en).forEach(x=>{if(x.odd||x.drop)return;const w=r3(+x.w||0);if(w>0)here[w]=1})});
    Object.keys(here).forEach(w=>{seen[w]=(seen[w]||0)+1});
  });
  /* Every load logged is a position the machine has; the step between them is
     read from the loads used in at least two sessions, so that one odd number
     cannot set it (it can only add a position). */
  const grid=Object.keys(seen).map(Number).sort((a,b)=>a-b);
  if(grid.length<LADDER_MIN)return{eq:eq||null};
  const firm=grid.filter(w=>seen[w]>=LADDER_SEEN), by=firm.length>=LADDER_MIN?firm:grid;
  const gaps={};for(let i=1;i<by.length;i++){const g=Math.round((by[i]-by[i-1])*10)/10;if(g>0)gaps[g]=(gaps[g]||0)+1}
  const step=Object.keys(gaps).map(Number).sort((a,b)=>(gaps[b]-gaps[a])||(a-b))[0]||1;
  return{grid,step,eq:eq||null};
}
/* ---------- how fast THIS lift is allowed to climb ----------
   The ceiling on a week's jump was five per cent for everyone and for every
   movement. A lifter who has added 2.5 kg to a bench every week for three
   months has demonstrated that their ceiling is somewhere else, and the
   engine was ignoring the demonstration. [GUIDE] asked for this twice.

   It follows the shape the expenditure loop already uses, because that shape
   is what keeps a learned number from becoming a guess that moves faster
   than the evidence: a floor on how many observations are needed before it
   moves at all, a share of the gap taken per update rather than the whole
   gap, and hard bounds either side.

   WHAT COUNTS AS EVIDENCE. Every week-on-week step in the top set's real
   load (load.js, so a weighted pull-up counts the lifter), paired with what
   happened at the new load: a step that was followed by a session scoring a
   drop is evidence the step was too big; one that was not is evidence it was
   not. Only sessions that can be compared count — no deloads, no recovery
   sessions, nothing where the reserve was never logged.

   IT CAN GO DOWN. Someone who fails after every five per cent step has a
   lower ceiling, and that is exactly as personal a fact as a higher one.
   Learning only upward would be flattery with arithmetic attached.

   Computed from the log rather than stored as a running number. The history
   is small enough, it is reproducible, and a log corrected later corrects
   the rate — a stored EWMA would carry the mistake forever. */
// @source S73
const LIFT={
  obs:6,          // week-on-week steps before the ceiling moves from the default at all
  cap0:0.05,      // where everyone starts: RP's five per cent
  capMin:0.025,   // and the lowest it can be driven to by repeated failure
  capMax:0.10,    // a ceiling that keeps rising is not a ceiling
  gain:1/6,       // the share of the gap taken per observation past the floor
  move:0.02       // and the most it may differ from the default in either direction per lift
};
/* Every comparable week-on-week change of the top set for one movement.
   [{pct, dropped}] oldest first. */
function liftSteps(exId){
  const ss=ST.sessions.filter(s=>{
    const mm=s.mesoId&&ST.mesos.find(x=>x.id===s.mesoId);
    if(mm&&isDeload(mm,s.week))return false;
    return s.entries.some(e=>e.exId===exId&&!e.rec&&workSets(e).length);
  }).sort((a,b)=>a.date<b.date?1:(a.date>b.date?-1:0)).reverse();
  const out=[];
  for(let i=1;i<ss.length;i++){
    const a=topSet(exEntryOf(ss[i-1],exId,e=>!e.rec&&workSets(e).length),ss[i-1].date);   /* every entry (audit T10) */
    const b=topSet(exEntryOf(ss[i],exId,e=>!e.rec&&workSets(e).length),ss[i].date);
    if(!a||!b||!(a.L>0)||!(b.L>0))continue;
    const pct=(b.L-a.L)/a.L;
    if(pct<=0.001)continue;                       // only steps up say anything about a ceiling
    /* Did the new load hold? Scored by the same rule as the week-on-week
       performance, but read against a different question, so the bar is
       different. The volume rule asks "did this muscle go backwards" and
       rightly counts only a 3. This asks "was that step bigger than this
       lifter absorbs", and a 2 — matched, but only by going to failure —
       already answers yes: the reserve the plan asked for was spent paying
       for the jump. Counting only 3 here made a six per cent step that cost
       three reps look like a step that held. */
    const dropped=perfOfSet(a,b,2,{exId,date:ss[i-1].date},{exId,date:ss[i].date})>=2;
    out.push({pct,dropped,date:ss[i].date});
  }
  return out;
}
/* The ceiling for this movement, and how sure of it. */
function liftCap(exId){
  const st=liftSteps(exId), n=st.length;
  if(n<LIFT.obs)return{cap:LIFT.cap0,n,learned:false};
  const ok=st.filter(x=>!x.dropped).map(x=>x.pct);
  const bad=st.filter(x=>x.dropped).map(x=>x.pct);
  const hiOk=ok.length?Math.max.apply(null,ok):0;
  const loBad=bad.length?Math.min.apply(null,bad):0;
  /* Where the evidence points. Between the biggest step that held and the
     smallest that did not, when there is both; otherwise a little past the
     one side that exists. */
  let want;
  if(hiOk&&loBad)want=(hiOk+loBad)/2;
  else if(hiOk)want=hiOk*1.1;
  else if(loBad)want=loBad*0.8;
  else return{cap:LIFT.cap0,n,learned:false};
  /* The ceiling only comes DOWN on evidence of failure. Someone who has been
     adding three per cent a week because that is what the plan asked for has
     demonstrated nothing about their limit — and lowering the ceiling to
     match would lock them out of ever finding it. Absence of a big step is
     not evidence that a big step would fail. */
  if(!bad.length)want=Math.max(want,LIFT.cap0);
  /* A share of the gap, not the gap, and never far from the default. */
  const gain=Math.min(1,LIFT.gain*(n-LIFT.obs+1));
  let cap=LIFT.cap0+(want-LIFT.cap0)*gain;
  cap=clamp(cap,LIFT.cap0-LIFT.move,LIFT.cap0+LIFT.move);
  cap=clamp(cap,LIFT.capMin,LIFT.capMax);
  return{cap:Math.round(cap*1000)/1000,n,learned:true,ok:ok.length,bad:bad.length};
}

const LOADWHY={
  up:'Запас був більший за ціль тижня — додай вагу, повтори ті самі',
  down:'Минулого разу запас був менший за ціль — трохи менше ваги, щоб його повернути',
  reps:'Крок ваги завеликий — та сама вага, більше повторів',
  top:'Верх діапазону повторів — додай вагу',
  hold:'Минулого разу було важче за ціль — та сама вага і повтори',
  steady:'Запас збігся з ціллю — та сама вага, на повтор більше',
  norir:'Запас минулого разу не записаний — та сама вага, на повтор більше',
  bw:'Без обтяження — додавай повтори',
  rec:'Відновлювальна сесія: половина сетів, повторів і ваги',
  dl1:'Розвантаження: вага першого тижня, половина повторів',
  dl2:'Розвантаження, друга половина тижня: половина ваги першого тижня, половина повторів'
};
/* Read outside suggestLoad, whose own `t` is the target reserve. */
const loadWhyRange=()=>t('train.whyRange');
function suggestLoad(exId,m,w,o){
  o=o||{};
  const p=lastPerf(exId,o.beforeId,m&&o.dayIdx!=null?{mesoId:m.id,dayIdx:o.dayIdx}:null); if(!p||!p.top)return null;
  const b=p.top, lo=o.lo||5, hi=Math.max(lo,o.hi||30);
  const R=(nw,reps,rir,k)=>({w:nw,reps,rir,k,why:k==='range'?loadWhyRange():LOADWHY[k],cap:lcOf()});

  /* The arithmetic below works in LOAD and answers in the number to log, and
     on a weighted pull-up those are not the same thing. The engine's step is
     five per cent of the load; five per cent of an 85 kg lifter is 4 kg of
     belt, where five per cent of 10 kg of belt is half a kilo. Working in the
     logged number would hand back a step the body cannot feel. load.js has
     both directions; here L0 is what the last top set really weighed and W()
     turns a wanted load back into a number to put on the belt or the stack.

     The day is the day being planned, not the day of the last performance:
     it is today's bodyweight that will be lifted. Rounding goes on the logged
     number, because that is what comes in plates — nobody rounds a 97.3 kg
     pull-up. */
  /* Worked out once, up here, so that every answer this function can give
     carries the ceiling it was judged against — including the recovery and
     deload branches, which return before the arithmetic below. */
  const lc=liftCap(exId); const lcOf=()=>lc;
  const day=o.date||today();
  const L0=(b.L!=null?b.L:loadOf(b,exId,p.date)) , asst=exAsst(exId);
  /* What this movement can be loaded in (loadLadder, audit TL4). o.step lets
     a caller pass a ladder or a plain step; otherwise it is read here. */
  const q=o.step!=null?o.step:loadLadder(exId,o.beforeId);
  const W=L=>roundLoad(extFor(L,exId,day),q);
  const Lof=lw=>loadOf({w:lw},exId,day);
  /* One step UP in load, as a number to log. On an assisted machine that is
     one step DOWN the stack: less help is more load. */
  const stepUpW=lw=>asst?stepDown(lw,q):stepUp(lw,q);

  /* [GUIDE] recovery session: half the planned sets, half the reps, half the
     load. On a movement that carries the lifter, half the load is below what
     bodyweight already is, so W() clamps to no added weight (or to full
     assistance). That is as light as the movement goes — the honest answer
     rather than a number that cannot be loaded. */
  if(o.rec)return R(W(L0/2),Math.max(1,Math.round(b.reps/2)),null,'rec');

  /* [GUIDE] deload: week 1's load for the first half of the week and half of
     that load for the second half, at roughly half of week 1's reps. When the
     movement has no week-1 record in this block, 90 % of the last top set
     stands in for it. Sets: half of week 1's, which is what RP's own worked
     example does (12 sets in week 1, 6 in the deload). */
  if(m&&isDeload(m,w)){
    const f=firstWeekTop(m,exId), base=f?(f.L!=null?f.L:f.w):L0*0.9;
    const reps=Math.max(1,Math.round((f?f.reps:b.reps)/2));
    const late=(o.dayIdx||0)>=Math.ceil(m.days.length/2);
    return R(W(late?base/2:base),reps,null,late?'dl2':'dl1');
  }

  const t=Math.max(m?targetRIR(m,w,exId):2,o.minRIR||0), rir=setRIR(b);
  /* Landed exactly on the target, and this week's target is that same
     reserve. Where the target falls, the arithmetic below turns the
     difference into load. Where it does not — a plain plan, and every block
     of five weeks or more, whose schedule holds a level for two weeks
     (rirSchedule: 3,3,2,2,1,0) — the same arithmetic hands back the same bar
     and the same reps, which in a block also wore the reason "harder than the
     target" (algorithm audit A1, P0-2). There the step is asked for outright,
     the way [GUIDE] orders it when weight cannot simply go up — "you can add
     reps": one more rep at the same load, and from the top of the rep range
     the next plate. */
  const steady=rir!=null&&rir===t;
  /* No load at all to compute from. Note this is L0, not the logged weight: a
     pull-up with an empty belt used to land here and could only ever be given
     another rep, when adding the first 2.5 kg to the belt is a real option.
     With a weigh-in it now takes the arithmetic below like any other
     movement. Without one there is still nothing to divide by. */
  if(!(L0>0)){
    const reps=rir==null||steady?b.reps+1:Math.round(b.reps+rir-t);
    return R(b.w,clamp(reps,1,hi),t,'bw');
  }
  if(rir==null){                                   // distance from failure unknown: nothing to compute from
    if(b.reps>=hi)return R(stepUpW(b.w),clamp(b.reps-2,lo,hi),t,'top');
    return R(b.w,clamp(b.reps+1,lo,hi),t,'norir');
  }
  const cap=b.reps+rir;                            // reps to failure at the last load
  let reps=clamp(b.reps,lo,hi);
  /* The ceiling is this movement's own once the log has enough to say so. */
  const hi5=L0*(1+lc.cap), lo9=L0*0.9;
  const rawU=L0*(30+cap)/(30+reps+t), raw=clamp(rawU,lo9,hi5);
  /* The largest load the ladder gives inside the cap, in load; on an assisted
     machine "down in load" is up the stack. null when even one step is over it. */
  const capped=()=>{
    let alt=asst?Math.ceil(extFor(hi5,exId,day)/loadStep(b.w,q)-1e-9)*loadStep(b.w,q)
                :floorLoad(extFor(hi5,exId,day),q);
    /* Never below last time's own load: a 16 kg dumbbell that is not on the
       rack's ladder is still the one in the lifter's hand. */
    if(Lof(alt)<L0-0.01)alt=b.w;
    return Lof(alt)<=hi5+1e-9?r3(alt):null;
  };
  let nw=W(raw);
  /* The cap is five per cent of the LOAD, and it has to survive the rounding.
     Nearest-plate rounding can land above it — at 25 kg the ceiling is 26.25
     and the nearest 2.5 is 27.5 — so when it does, the next number down is
     taken instead. On an assisted machine "down in load" is up the stack,
     which is why this is written in load and not in the logged number. */
  if(Lof(nw)>hi5+1e-9){const alt=capped();if(alt!=null)nw=alt}
  /* Reps that leave t in reserve at a load, by the same Epley arithmetic. */
  const repsFor=Ln=>Math.round((30+cap)*L0/Math.max(0.1,Ln)-30-t);
  /* Up and down are decided in load, never in the logged number: on an
     assisted machine a smaller number on the stack is a heavier set. */
  let Ln=Lof(nw);
  /* The rep range moved the reps (audit TL6). Last time was past the top of
     the range — the wrist curl at 16 x 40 with a range of up to 20 — so the
     reps come down to the range and the load goes up by the 1RM to match. But
     the load may climb only by the cap: 16 kg allows 16.5, not the 21 kg that
     20 reps would need, and 16.5 x 20 at "RIR 2" was a set some eighteen reps
     short of the reserve it claimed, which the next score then read as a
     failure. So where the cap holds the load back, the reps are what that
     load allows at this week's reserve: 16.5 x 36, then down week by week as
     the load catches up. The same the other way, below the range. */
  if(reps!==b.reps&&(rawU>hi5+1e-9||rawU<lo9-1e-9)){
    const r=repsFor(Ln);
    reps=b.reps>hi?clamp(r,hi,b.reps):clamp(r,b.reps,lo);
  }
  if(Ln>L0+0.01)return R(nw,reps,t,reps!==b.reps&&(reps>hi||reps<lo)?'range':'up');
  if(Ln<L0-0.01)return R(nw,reps,t,'down');
  const want=Math.round(cap-t);                    // reps at the same load that leave t in reserve
  /* The top of the range: the next load, inside the cap (audit TL4). The
     largest the ladder gives within the cap; where even one step is over it
     (a 10 kg dumbbell going to 12.5) that one step, the smallest the
     equipment allows, and never two. It used to be one step of whatever the
     log's common divisor was: 10 kg on a 120 kg belt squat in the week at
     failure. The reps follow the new load by the same arithmetic. */
  const atStep=()=>{
    const c=capped(), one=stepUpW(b.w), s=c!=null&&(asst?Lof(c)>L0+0.01:c>b.w+1e-9)?c:one;
    return R(s,clamp(repsFor(Lof(s)),lo,Math.max(hi,b.reps)),t,'top');
  };
  if(want>hi)return atStep();
  if(want>b.reps)return R(nw,clamp(want,lo,hi),t,'reps');
  if(steady){
    if(b.reps>=hi)return atStep();
    return R(nw,clamp(b.reps+1,lo,hi),t,'steady');
  }
  return R(nw,reps,t,'hold');
}

/* ---------- performance, read from the log ----------
   [SPA] scores performance per muscle group; the app asked the lifter nothing
   about it and ignored it. It is measured here instead.

   Each working set is compared with the same set of the same movement on the
   same day of the previous accumulation week. RP's four levels:
     0  hit the target with 2 or more reps to spare beyond the planned reserve
     1  hit the target as planned
     2  hit the target only by going past the target RIR
     3  could not match last week's reps at any RIR

   `repsAt` carries last week's reps to this week's load (Epley, inverted), so
   a heavier bar is not mistaken for a worse day: 100 x 10 predicts 9.0 reps at
   102.5. `margin` is how many reps the lifter had in hand over matching that,
   counting the reserve they reported:

       margin = reps + RIR - repsAt(last, load now)

       margin <= -1          3   a full rep short even at failure
       margin <  target      2   matched it, but only inside the planned reserve
       margin <  target + 2  1   as planned
       otherwise             0

   A set with no RIR logged is given the week's target RIR, i.e. the lifter is
   assumed to have followed the plan. That makes a missing RIR count as a drop
   only when the reps fell by more than the whole planned reserve.            */
const repsAt=(wPrev,rPrev,wNow)=>(wPrev>0&&wNow>0)?(30+rPrev)*wPrev/wNow-30:rPrev;
/* `pc` and `cc` are {exId,date} for the two sets being compared, and they
   matter: on a weighted pull-up the logged belt is a small part of the load,
   so comparing 10 kg with 15 kg as though those were the whole thing reads a
   five-per-cent step as fifty, scores it "easy, add sets", and scores the step
   back down as a failed session. load.js turns each set into the load it put
   on the body first. Called without them the logged weight stands. */
function perfOfSet(prev,cur,t,pc,cc){
  const lp=loadIn(prev,pc), lc=loadIn(cur,cc);
  const rir=setRIR(cur), margin=cur.reps+(rir==null?t:rir)-repsAt(lp,prev.reps,lc);
  if(margin<=-1)return 3;
  if(margin<t)return 2;
  if(margin<t+2)return 1;
  return 0;
}
/* The session the score compares with: the same day of the same plan, the
   last time it was trained before this week (audit TL1, TL2). Another day of
   the plan is another job — Ivan's hammer curls on the weak-points day were
   compared with the arms day's heavier sets, because the weak-points day had
   none the week before, and read as a failure. With no earlier session of the
   same day there is nothing to compare with, and the score is null, as it is
   in week 1. The load target reads the same day first too (lastPerf), so the
   target and its score look at the same sets. */
function perfBaseline(m,sess,exId){
  const c=ST.sessions.filter(s=>s.id!==sess.id&&s.mesoId===m.id&&s.week>=1&&s.week<sess.week&&
    s.dayIdx===sess.dayIdx&&!isDeload(m,s.week)&&s.entries.some(e=>e.exId===exId&&!e.rec&&workSets(e).length));
  if(!c.length)return null;
  c.sort((a,b)=>(b.week-a.week)||(a.date<b.date?1:-1));
  return{sess:c[0],entry:exEntryOf(c[0],exId,e=>!e.rec&&workSets(e).length)};   /* every entry of it, in order (audit T10) */
}
/* A movement's sets sorted by what they are (audit TL2). The score used to
   pair set 1 with set 1, set 2 with set 2: a lighter first set against last
   week's top set, a back-off set lowered on purpose against a heavier one,
   both read as failures. Now
     top    the best set by estimated 1RM, against last time's top set;
     ramp   a lighter set before it, against last time's ramp sets in order;
     back   every other set, against last time's other sets in order;
     drop   a drop set (s.drop) is never compared: it is done to failure on
            a lighter load right after a set, by design never "a match".
   A set with no partner of its own kind is not scored. RP's sets are straight
   sets at one load, where this is the same as before: top with top, then the
   rest in order. */
function setKinds(en,date){
  const ws=workSets(en).filter(x=>!x.drop), top=topSet({exId:en.exId,sets:ws},date);
  const out={top:[],ramp:[],back:[]}; if(!top)return out;
  const ti=ws.findIndex(x=>x.w===top.w&&x.reps===top.reps&&setRIR(x)===setRIR(top));
  ws.forEach((x,i)=>{
    if(i===ti)out.top.push(x);
    else if(i<ti&&(+x.w||0)<(+top.w||0))out.ramp.push(x);
    else out.back.push(x);
  });
  return out;
}
function perfOfEntry(m,sess,en){
  const base=perfBaseline(m,sess,en.exId); if(!base)return null;
  const A=setKinds(base.entry,base.sess.date), B=setKinds(en,sess.date);
  const t=targetRIR(m,sess.week,en.exId), scores=[];
  const pc={exId:en.exId,date:base.sess.date}, cc={exId:en.exId,date:sess.date};
  ['top','ramp','back'].forEach(k=>{
    for(let i=0;i<Math.min(A[k].length,B[k].length);i++)scores.push(perfOfSet(A[k][i],B[k][i],t,pc,cc));
  });
  if(!scores.length)return null;
  return{scores,week:base.sess.week};
}
/* One score per muscle: 3 when at least half of its comparable sets fell
   short, otherwise the mean of the rest. null when there is nothing to compare
   with — week 1, or a movement new to the plan. */
function perfByMuscle(m,sess){
  const acc={}, seen={};
  /* A movement logged under two titles in one session (Seated Cable Row V Grip and
     Bar Wide Grip) is one entry here, as in the baseline: each half used to be
     paired with the baseline's first entry and its sets scored twice (audit T10). */
  sess.entries.forEach(e0=>{
    if(e0.rec||seen[e0.exId])return; seen[e0.exId]=1;
    const en=exEntryOf(sess,e0.exId,e=>!e.rec);
    const ex=exById(en.exId), p=ex&&perfOfEntry(m,sess,en); if(!p)return;
    ex.pri.forEach(k=>{acc[k]=(acc[k]||[]).concat(p.scores)});
  });
  const out={};
  Object.keys(acc).forEach(k=>{
    const s=acc[k], drops=s.filter(x=>x===3).length;
    out[k]={n:s.length,drops,score:drops*2>=s.length?3:Math.round(avg(s.map(x=>Math.min(x,2))))};
  });
  return out;
}

/* ---------- set progression, per muscle group ----------
   [SPA] decides sets from two readings per muscle, soreness and performance:

                     perf 0        perf 1        perf 2     perf 3
     soreness 0      add 1-3       add 0-2       no add     recovery
     soreness 1      add 1-2       add 0-1       no add     recovery
     soreness 2      no add        no add        no add     recovery
     soreness 3      no add        no add        no add     recovery

     soreness  0 never sore · 1 healed well before this session ·
               2 healed just in time · 3 still sore now
   The table gives ranges. RP settles them with the pump ([APP]: low pump,
   barely sore, easy -> more sets; good pump, healing on time -> no change;
   maximal pump, not healing -> fewer), so pump picks the point in the range:
   low takes the top, good the middle, maximal the bottom.

   PER WEEK, NOT PER SESSION (audit TL3). RP's own weekly rule, read on
   rpstrength.com ("Training Volume Landmarks for Muscle Growth", 15 Dec 2026):
   "1s on both metrics: Add 2-3 sets next week"; "2s or mix of 1-2: Add 1 set
   next week"; "Any 3s plus 3-4 soreness: Maintain current volume"; "4 on
   performance: Take recovery session or deload". Its sample ramp is 12, 14,
   16, 18, 20. The table used to be read on every session, so a muscle trained
   three times a week took up to three adds: triceps went 13 to 16 in a week,
   calves 11 to 15, chest reached its MRV in week 4 of 5. Now each value is a
   muscle's change for the WEEK: +2 only for the best case (never sore,
   reps beaten easily, little pump), +1 for healed well and on plan, 0 while
   it is still sore or the reps cost the reserve. Every session of the muscle
   in the week is an answer to the same question (weekVote below): the
   week's change is the most careful of them, and a later session can take
   back an add an earlier one made.
   Still sore AND struggling to hit the reps are two failing signals at once;
   that is the one case that takes a set away.

   sore/pump are asked. perf is measured (above). Without a soreness answer
   nothing is added: no reading, no change.                                   */
// @source S113
const ADD={'00':[2,2,1],'01':[1,1,0],'10':[1,1,1],'11':[1,1,0]};   // [soreness][perf] -> by pump 0,1,2, sets for the WEEK
function setChange(sore,perf,pump){
  if(perf===3)return{d:0,why:'drop'};
  if(sore===3)return perf===2?{d:-1,why:'sorehard'}:{d:0,why:'sore'};
  if(perf===2)return{d:0,why:'hard'};
  if(sore===2)return{d:0,why:'intime'};
  if(sore==null||pump==null)return{d:0,why:'nodata'};
  const d=ADD[''+sore+(perf===0?0:1)][clamp(pump,0,2)];
  return{d,why:d?'add':'enough'};
}

/* Move a muscle's sets on one training day, from one week to the end of
   accumulation. A set goes to the movement carrying the fewest (the one that
   loads the muscle at length wins a tie) and comes off the one carrying the
   most. Returns what was actually applied: the ceilings can refuse an add. */
function capFor(m,k){
  const L=lm(k), st=m.mus&&m.mus[k];
  return Math.min(L?L.mrv:99,st&&st.mrv?st.mrv-1:99);
}
function changeMuscleSets(m,d,k,fromWeek,delta){
  const slots=muscleSlots(m,d,k); if(!slots.length||fromWeek>m.weeks)return 0;
  let done=0;
  for(let i=0;i<Math.abs(delta);i++){
    const cur=slots.map(o=>plannedSets(m,d,o.si,fromWeek));
    let pick=-1;
    if(delta>0){
      if(sum(cur)>=MUSCLE_DAY_MAX||dayTotal(m,d,fromWeek)>=DAY_MAX)break;
      if((plannedDirect(m,fromWeek)[k]||0)>=capFor(m,k))break;
      cur.forEach((n,j)=>{
        if(n>=SLOT_MAX)return;
        if(pick<0||n<cur[pick]||(n===cur[pick]&&(slots[j].ex.len||0)>(slots[pick].ex.len||0)))pick=j;
      });
    } else cur.forEach((n,j)=>{if(n>1&&(pick<0||n>cur[pick]))pick=j});
    if(pick<0)break;
    const sl=slots[pick].sl, n=cur[pick]+(delta>0?1:-1);
    for(let w=fromWeek;w<=m.weeks&&w<=sl.ws.length;w++)sl.ws[w-1]=n;
    done+=delta>0?1:-1;
  }
  return done;
}
/* The session that will really train muscle k next after day d of week w.
   Days go in any order inside a week (domain/week-flow.js), so "next" is not
   the next index: it is a day of this week not done yet, else the same day
   next week. Looking by index sent the change to a day already trained when
   the lifter had done D4 before D1. */
function nextMuscleDay(m,k,w,d){
  for(let dd=0;dd<m.days.length;dd++)
    if(dd!==d&&!dayDone(m,w,dd)&&muscleSlots(m,dd,k).length)return{week:w,day:dd};
  for(let ww=w+1;ww<=m.weeks;ww++){
    if(muscleSlots(m,d,k).length)return{week:ww,day:d};
    for(let dd=0;dd<m.days.length;dd++)if(muscleSlots(m,dd,k).length)return{week:ww,day:dd};
  }
  return null;
}

/* ---------- local MRV ----------
   [GUIDE] "Once you cannot tie previous reps in at least two consecutive
   sessions" for a muscle group, it has likely reached its local MRV. The next
   session for that muscle is a recovery session — half the sets, reps and
   load — and the one after resumes at a set count halfway between the
   starting sets and the sets at which it broke, at about 2 RIR.
   A single miss is not acted on: RP's advice when sleep or stress may be the
   cause is to repeat the volume and see. So one miss holds the sets and is
   shown as a warning; the second in a row is the MRV.

   The volume that broke performance is one set past what was recoverable, so
   the lifter's own MRV is recorded as that week's direct sets minus one, and
   never below the table's MEV: an MRV under the MEV says recovery is being
   lost somewhere outside the gym, which is not a number to plan around.
   It caps the rest of this block (capFor). Whether it should govern the
   next one is a separate question with more evidence behind it: the block
   itself is what domain/learn-obs.js reads, and the lifter decides.       */
const mrvEstimate=(k,vol)=>Math.max(vol-1,(MUS[k]&&MUS[k].mev)||1);
function resumeAfterRecovery(m,k,at,mrvWeek){
  m.days.forEach((day,dd)=>muscleSlots(m,dd,k).forEach(o=>{
    const sl=o.sl, mid=Math.max(1,Math.round((sl.ws[0]+sl.ws[clamp(mrvWeek,1,sl.ws.length)-1])/2));
    for(let w=at.week;w<=m.weeks&&w<=sl.ws.length;w++)if(w>at.week||dd>=at.day)sl.ws[w-1]=mid;
  }));
}

/* ---------- one change a week per muscle ----------
   Each session of a muscle in week w votes on the change for week w+1 (the
   value setChange gives); the week's change is the most careful vote: any
   vote to take a set away takes one, else any vote of no change holds, else
   the smallest add. "2s or a mix of 1-2: add 1 set" is exactly that. A session
   with no reading (no soreness answer, the muscle's first session) does not
   vote. Kept on the muscle as m.mus[k].wk = {w, by:{session id: vote}, put}:
   `put` is every set actually moved for the week, [day, slot, +1 or -1], so a
   later vote moves the same sets back rather than some other ones. */
function weekVote(by){
  const v=Object.keys(by||{}).map(k=>by[k]).filter(x=>typeof x==='number');
  if(!v.length)return 0;
  if(v.some(x=>x<0))return -1;
  return Math.min.apply(null,v);
}
/* Where one more set of muscle k goes in week w (and every week after it):
   among the plan's days that train k directly, the one carrying the fewest of
   its sets, the session's own day on a tie — so a muscle trained on three
   days grows on all three in turn, and an add asked for on a day with no slot
   for k (neck curls added to the upper day by hand) goes to the day that has
   one (audit TL9). Within the day, the movement carrying the fewest sets (the
   one that loads the muscle at length on a tie). Every ceiling holds: a slot,
   a muscle per session, a session, the muscle's MRV (capFor).
   Returns [day, slot], or 'noslot' (no day trains k) or 'cap'. */
function weekAddOne(m,k,w,pref){
  const days=m.days.map((_,dd)=>dd).filter(dd=>muscleSlots(m,dd,k).length);
  if(!days.length)return'noslot';
  if((plannedDirect(m,w)[k]||0)>=capFor(m,k))return'cap';
  const on=dd=>sum(muscleSlots(m,dd,k).map(o=>plannedSets(m,dd,o.si,w)));
  const ok=days.filter(dd=>on(dd)<MUSCLE_DAY_MAX&&dayTotal(m,dd,w)<DAY_MAX&&
    muscleSlots(m,dd,k).some(o=>plannedSets(m,dd,o.si,w)<SLOT_MAX));
  if(!ok.length)return'cap';
  ok.sort((a,b)=>(on(a)-on(b))||((a===pref?0:1)-(b===pref?0:1))||(a-b));
  const dd=ok[0], slots=muscleSlots(m,dd,k);
  let pick=-1;
  slots.forEach((o,j)=>{const n=plannedSets(m,dd,o.si,w);if(n>=SLOT_MAX)return;
    const pn=pick<0?0:plannedSets(m,dd,slots[pick].si,w);
    if(pick<0||n<pn||(n===pn&&(o.ex.len||0)>(slots[pick].ex.len||0)))pick=j});
  const si=slots[pick].si;
  slotFrom(m,dd,si,w,plannedSets(m,dd,si,w)+1);
  return[dd,si];
}
/* One set of k off week w: from the session's own day when it has a set to
   spare, else from the day carrying the most; the movement carrying the most. */
function weekDropOne(m,k,w,pref){
  const days=m.days.map((_,dd)=>dd).filter(dd=>muscleSlots(m,dd,k).some(o=>plannedSets(m,dd,o.si,w)>1));
  if(!days.length)return null;
  const on=dd=>sum(muscleSlots(m,dd,k).map(o=>plannedSets(m,dd,o.si,w)));
  const dd=days.indexOf(pref)>=0?pref:days.sort((a,b)=>(on(b)-on(a))||(a-b))[0];
  let best=null;
  muscleSlots(m,dd,k).forEach(o=>{const n=plannedSets(m,dd,o.si,w);if(n>1&&(!best||n>best.n))best={si:o.si,n}});
  slotFrom(m,dd,best.si,w,best.n-1);
  return[dd,best.si];
}
/* A slot's sets from week w to the end of accumulation. */
function slotFrom(m,d,si,w,n){
  const sl=m.days[d].slots[si]; n=clamp(n,1,SLOT_MAX);
  for(let i=w;i<=m.weeks&&i<=sl.ws.length;i++)sl.ws[i-1]=n;
}
/* Move muscle k's week-(w+1) sets to the week's vote. Returns {d, why}:
   the sets moved now, and why fewer than asked when that happened. */
function weekSettle(m,k,w,pref,want){
  const wk=m.mus[k].wk, nw=w+1;
  let d=0, why=null;
  for(let guard=0;guard<4*SLOT_MAX;guard++){
    const have=sum(wk.put.map(x=>x[2])); if(want===have)break;
    const up=want>have;
    /* First move back a set this week moved the other way. `put` is the
       week's own working list inside the plan, not a synced record. */
    const back=wk.put.map((x,i)=>i).reverse().find(i=>(wk.put[i][2]>0)!==up);
    if(back!=null){
      const x=wk.put[back], n=m.days[x[0]]&&m.days[x[0]].slots[x[1]]?plannedSets(m,x[0],x[1],nw):0;
      wk.put.splice(back,1);
      if(n<1||(!up&&n<=1))continue;               // gone, or already at one set: nothing to move back
      slotFrom(m,x[0],x[1],nw,n+(up?1:-1)); d+=up?1:-1;
      continue;
    }
    if(up){
      if(typeof trainingLimits==='function'){
        const L=trainingLimits();
        if(L&&L.addSets===false){why='diethold';break}
        if(L&&L.ceiling==='mav'){const lk=lm(k), vol=plannedDirect(m,nw)[k]||0;if(lk&&lk.mav&&vol>=lk.mav){why='dietcap';break}}
      }
      const got=weekAddOne(m,k,nw,pref);
      if(!Array.isArray(got)){why=got;break}
      wk.put.push([got[0],got[1],1]); d++;
    } else {
      const got=weekDropOne(m,k,nw,pref); if(!got)break;
      wk.put.push([got[0],got[1],-1]); d--;
    }
  }
  return{d,why};
}

/* Read one finished session and move next week's sets. Returns one row per
   muscle trained directly, saying what was read and what was done, so the UI
   can show its reasoning instead of changing numbers in silence.
     why: add · enough · intime · sore · sorehard · hard · nodata · first ·
          drop (first miss) · mrv (second miss) · recovered · deload · cap ·
          last · week (this week's change is already in the plan) ·
          noslot (no day of the plan trains the muscle directly)

   Everything it changes is written down first (m.fx, feedbackForget below):
   the muscles' state as it was, and every planned set it moved, so deleting
   the workout later can put the plan back (audit TRK-5). */
function applyFeedback(m,sess){
  const out=[]; if(!m||!(sess.week>=1))return out;
  plainExtend(m,sess.week+1);                       // a plain plan always has the week these answers are for
  m.mus=m.mus||{};
  const was={mus:JSON.stringify(m.mus),ws:m.days.map(d=>d.slots.map(sl=>({ws:sl.ws.slice(),dl:sl.dl})))};
  const w=sess.week, d=sess.dayIdx, dl=isDeload(m,w);
  const fb=sess.fb||{}, perf=dl?{}:perfByMuscle(m,sess);
  const ks=[], rec={};
  sess.entries.forEach(en=>{
    const ex=exById(en.exId); if(!ex||!workSets(en).length)return;
    ex.pri.forEach(k=>{if(MUS[k]&&ks.indexOf(k)<0)ks.push(k);if(en.rec)rec[k]=1});
  });
  /* The session's vote on the week, and the sets moved to match it. */
  const vote=(k,st,v)=>{
    if(!st.wk||st.wk.w!==w)st.wk={w,by:{},put:[]};
    st.wk.by[sess.id]=v;
    return plansNextWeek(m,w)?weekSettle(m,k,w,d,weekVote(st.wk.by)):{d:0,why:null};
  };
  ks.forEach(k=>{
    const st=m.mus[k]=m.mus[k]||{strikes:0}, f=fb[k]||{};
    const row={k,sore:f.sore==null?null:f.sore,pump:f.pump==null?null:f.pump,
      perf:perf[k]?perf[k].score:null,d:0,why:'nodata'};
    out.push(row);
    if(dl){row.why='deload';return}
    /* First time this muscle is trained in the plan: there is no earlier
       session to have been sore from and none to compare reps with. */
    const before=ST.sessions.some(s=>s.id!==sess.id&&s.mesoId===m.id&&s.week>=1&&
      s.entries.some(e=>{const x=exById(e.exId);return x&&x.pri.indexOf(k)>=0&&workSets(e).length}));
    if(!before){row.why='first';return}
    if(st.resume&&st.resume.week===w&&st.resume.day===d)st.resume=null;
    if(rec[k]){
      st.rec='done';st.strikes=0;row.why='recovered';
      const nx=nextMuscleDay(m,k,w,d);
      if(nx){st.resume=nx;resumeAfterRecovery(m,k,nx,st.mrvWeek||w)}
      return;
    }
    if(row.perf===3){
      st.strikes=(st.strikes||0)+1;
      if(st.strikes>=2){
        const vol=plannedDirect(m,w)[k]||0;
        st.mrv=vol;st.mrvWeek=w;st.rec='due';st.strikes=0;
        row.why='mrv';row.at=vol;row.mrv=mrvEstimate(k,vol);
      } else row.why='drop';
      /* A miss is a vote of no add for the week: it takes back an add an
         earlier session of the week made. */
      row.d=vote(k,st,0).d;
      return;
    }
    if(row.perf!=null)st.strikes=0;
    /* The last accumulation week has no next week to plan: the deload follows
       whatever the answers are, so none are asked for and none are used. */
    if(!plansNextWeek(m,w)){row.why='last';return}
    const c=setChange(row.sore,row.perf,row.pump);
    row.why=c.why;
    if(c.why==='nodata')return;                    // no reading, no vote
    /* The diet has a say in adding sets (dietTraining, via trainingLimits):
       on a hard cut — a deficit past 500 kcal, a rate past 0.75 %/week, or a
       target on the energy floor — no sets are added at all; on any cut the
       weekly volume of a muscle does not climb past its MAV (weekSettle).
       Taking sets away is never the diet's call: that stays with measured MRV. */
    const r=vote(k,st,c.d);
    row.d=r.d;
    if(r.why&&c.d>0&&r.d<=0)row.why=r.why;
    else if(c.d!==0&&r.d===0&&!r.why)row.why='week';
  });
  /* The record of what this session did to the plan. */
  const cells=[];
  m.days.forEach((day,di)=>day.slots.forEach((sl,si)=>{
    const o=was.ws[di]&&was.ws[di][si]; if(!o)return;
    sl.ws.forEach((v,i)=>{if(i<o.ws.length&&o.ws[i]!==v)cells.push([di,si,i,o.ws[i],v])});
    if(o.dl!==undefined&&o.dl!==sl.dl)cells.push([di,si,-1,o.dl,sl.dl]);
  }));
  m.fx=m.fx||{}; m.fxN=(m.fxN||0)+1;
  m.fx[sess.id]={n:m.fxN,mus:was.mus,cells};
  return out;
}

/* ---------- a workout deleted ----------
   Deleting a workout takes back what its answers did to the plan (audit
   TRK-5): the sets it added or removed, and the strikes, MRV and recovery it
   set off. Call it after the session has left ST.sessions. The workouts of
   the plan finished after it are read again in their order, on the plan as it
   was before it — the score of each compares with the sessions still there,
   and a second miss that was a second only because of the deleted one is a
   first again. A planned number someone changed by hand since is left as it
   is. Returns true when the plan was rolled back; a workout logged before
   this record was kept changes nothing, as it always did. The caller saves. */
function feedbackForget(sid){
  const m=(ST.mesos||[]).find(x=>x.fx&&x.fx[sid]); if(!m)return false;
  const me=m.fx[sid];
  const after=Object.keys(m.fx).filter(k=>m.fx[k]&&m.fx[k].n>=me.n).sort((a,b)=>m.fx[b].n-m.fx[a].n);
  const redo=after.filter(k=>k!==sid).reverse().map(k=>ST.sessions.find(s=>s.id===k));
  if(redo.some(s=>!s))return false;               // a later workout is gone too: no order to read them in
  after.forEach(k=>m.fx[k].cells.slice().reverse().forEach(c=>{
    const sl=m.days[c[0]]&&m.days[c[0]].slots[c[1]]; if(!sl)return;
    if(c[2]<0){if(sl.dl===c[4])sl.dl=c[3]}
    else if(sl.ws[c[2]]===c[4])sl.ws[c[2]]=c[3];
  }));
  m.mus=JSON.parse(me.mus);
  after.forEach(k=>{m.fx[k]=null});
  redo.forEach(s=>applyFeedback(m,s));
  return true;
}

/* Store a finished session. Everything the UI needs back is returned.
   o.updateRoutine  write the session's shape into the plan (session.js) —
                    only ever on the lifter's explicit answer; the default
                    leaves the plan exactly as it was.
   o.now            the moment of saving, for the duration.
   What was typed at the finish (d.fin: date, duration, note, place, photo)
   is folded into the session; what only the running workout needed — the
   plan snapshot, the rest timer — is dropped. A set still carrying a flag
   nobody answered keeps it (`odd`), so it is not later read as normal.      */
function commitSession(d,o){
  o=o||{};
  /* A session with nothing marked off is not a session. The logger already
     refuses to open the finish screen in that state, but the invariant
     belongs here, next to the write: the filter below empties such a draft
     anyway, and what used to reach history was a workout with no exercises
     in it that the profile still counted — one more workout done, one more
     week in the streak, on nothing. Refuse before anything is mutated, so a
     caller that is not the logger cannot write it either. */
  if(!d||!(d.entries||[]).some(en=>(en.sets||[]).some(s=>s.done)))return null;
  const m=ST.mesos.find(x=>x.id===d.mesoId), now=o.now||Date.now(), f=d.fin||{};
  /* Before anything is written into the plan: both the routine changes and
     the feedback write "from this week on", and need the week to exist. */
  if(m&&d.week>=1)plainExtend(m,d.week+1);
  const changes=m?routineChanges(d):[];
  const routine=(o.updateRoutine&&m)?applyRoutineChanges(m,d):0;
  const odd=draftOdd(d,true);
  d.entries.forEach(en=>en.sets.forEach(s=>{delete s.odd}));
  odd.forEach(x=>{d.entries[x.ei].sets[x.si].odd=x.v.flags.map(fl=>fl.code)});
  d.entries.forEach(en=>{en.sets=en.sets.filter(s=>s.done);en.sets.forEach(s=>{delete s.ok});delete en.src});
  d.entries=d.entries.filter(en=>en.sets.length);
  d.durationMin=sessionMinutes(d,now);
  if(f.date&&/^\d{4}-\d{2}-\d{2}$/.test(f.date))d.date=f.date;
  if(f.note)d.note=f.note;
  if(f.place)d.place=f.place;
  if(f.photo)d.photo=f.photo;
  d.ended=now;
  delete d.plan;delete d.rest;delete d.fin;
  /* Newest first, also when the date was moved back. */
  let at=ST.sessions.findIndex(s=>s.date<=d.date); if(at<0)at=ST.sessions.length;
  ST.sessions.splice(at,0,d);
  const report=m?applyFeedback(m,d):[];
  ST.draft=null;
  return{report,saved:save(),meso:m||null,routine,changes};
}

/* ---------- when accumulation ends ----------
   [GUIDE] the accumulation phase runs until systemic MRV: once most muscles
   are hitting their local MRVs, accumulation ends and the deload begins.
   So the trigger is counted per muscle, not guessed for the whole body: once
   at least half of the RP muscles the plan trains directly (and no fewer than
   two) have reached their local MRV, the block should stop climbing. The
   engine reports it; the lifter confirms it.                                 */
function mesoSignals(m){
  const w=mesoWeek(m), st=m.mus||{};
  const trained=Object.keys(plannedDirect(m,Math.min(w,m.weeks))).filter(k=>MUS[k]);
  const live=!isDeload(m,w)&&!mesoFinished(m);
  /* In a block a limit that was found stays in view until the block is over.
     A plain plan is never over, so there it is shown while the recovery
     session it calls for is still owed, and no longer; the number itself is
     kept either way (m.mus, capFor; learn-obs.js reads it). */
  const atMRV=trained.filter(k=>st[k]&&st[k].mrv&&(!m.plain||st[k].rec==='due'));
  const watch=live?trained.filter(k=>st[k]&&st[k].strikes===1&&!st[k].mrv):[];
  const rec=live?trained.filter(k=>st[k]&&st[k].rec==='due'):[];
  /* endNow is the call to cut accumulation short and deload. A plain plan has
     neither, so it is never raised there. */
  /* The vote counts RP's muscles only (audit TL12): "nearly all of your
     muscles start to hit local MRVs". The neck twice over, the adductors,
     abductors and erectors have no RP landmark (prov) and made a plan of 18
     muscles need 9 to break; they are still shown when they do. */
  const main=trained.filter(k=>!MUS[k].prov), mainAt=atMRV.filter(k=>!MUS[k].prov);
  return{week:w,live,trained,atMRV,watch,rec,endNow:!m.plain&&live&&mainAt.length>=2&&mainAt.length*2>=main.length};
}
/* Cut the remaining accumulation weeks; the deload becomes the next week. */
function endAccumulation(m){
  if(m.plain)return false;                          // nothing to end and no deload to move to
  const w=mesoWeek(m); if(isDeload(m,w))return false;
  const last=ST.sessions.some(s=>s.mesoId===m.id&&s.week===w)?w:w-1;
  if(last<1)return false;
  if(!m.rirs)m.rirs=rirSchedule(m.weeks,m.startRIR,m.endRIR);
  m.days.forEach(d=>d.slots.forEach(sl=>{if(sl.dl===undefined)sl.dl=sl.ws[sl.ws.length-1]}));
  m.ended={planned:m.weeks,at:last,date:today()};
  m.closed=m.closed||{};for(let i=1;i<=last;i++)m.closed[i]=1;
  m.weeks=last;
  return save();
}

/* ---------- how long the block should be ----------
   The length is not a number to pick blind. [PROG] start at "a volume you can
   grow from but isn't very hard (MEV)" and "add sets over the weeks until your
   performance drops (MRV)". How long that takes follows from where the plan
   starts and how fast it climbs.

   For each muscle trained directly: week-1 sets, and a ramp of one set per
   training day per week (what the progression above adds when recovery is
   plainly good). `zone` is the week its sets reach RP's MRV range, `mrv` the
   week they reach the top of it. Accumulation should stop about when half the
   muscles are in their MRV range, so the suggested length is the median
   `zone`, kept inside the 4-6 weeks RP runs — shorter leaves no room for the
   RIR ramp, and past six it is systemic fatigue, not local volume, that ends
   the block. This is a forecast under a stated assumption, not a measurement;
   during the block, measured performance overrides it (mesoSignals).         */
function rampForecast(days){
  const start={}, rate={};
  days.forEach(d=>{
    const seen={};
    d.slots.forEach(s=>{const ex=exById(s.exId);if(!ex)return;
      ex.pri.forEach(k=>{start[k]=(start[k]||0)+(s.sets||0);seen[k]=1})});
    Object.keys(seen).forEach(k=>rate[k]=(rate[k]||0)+1);
  });
  const rows=Object.keys(start).filter(k=>MUS[k]&&start[k]>0).map(k=>{
    const L=lm(k), wk=to=>start[k]>=to?1:1+Math.ceil((to-start[k])/rate[k]);
    return{k,start:start[k],rate:rate[k],zone:wk(L.mav),mrv:wk(L.mrv),st:volStatus(k,start[k])};
  });
  const z=rows.map(r=>r.zone).sort((a,b)=>a-b);
  const raw=z.length?z[Math.floor((z.length-1)/2)]:MESO_MIN;
  /* A length the lifter's own blocks have shown, and the lifter accepted
     (domain/learn-obs.js), outranks a forecast made under an assumption. */
  const own=learnedWeeks();
  return{weeks:own||clamp(raw,MESO_MIN,MESO_MAX),raw,rows,learned:!!own};
}
/* The accepted block length for the current goal group, or null. Read here
   rather than in learn-obs.js because this file loads first and every plan
   starts through rampForecast. Held to 4–6 whatever the store says. */
function learnedWeeks(){
  const L=typeof ST!=='undefined'&&ST.learn; if(!L||!L.dec)return null;
  const d=L.dec['weeks:'+(ST.profile.goal==='cut'?'cut':'gain')];
  return d&&d.choice==='accept'&&d.v>0?clamp(Math.round(d.v),MESO_MIN,MESO_MAX):null;
}
/* The same forecast for a running plan, from the sets it holds now and the
   pace it has actually climbed at. */
function mesoForecast(m){
  const w=Math.min(mesoWeek(m),m.weeks), first=plannedDirect(m,1), now=plannedDirect(m,w);
  const days={};m.days.forEach(d=>{const seen={};d.slots.forEach(sl=>{const ex=exById(sl.exId);if(ex)ex.pri.forEach(k=>seen[k]=1)});
    Object.keys(seen).forEach(k=>days[k]=(days[k]||0)+1)});
  return Object.keys(now).filter(k=>MUS[k]&&now[k]>0).map(k=>{
    const L=lm(k), seen=w>1?(now[k]-(first[k]||0))/(w-1):0, rate=seen>0?seen:days[k];
    const st=m.mus&&m.mus[k];
    return{k,start:first[k]||0,now:now[k],rate:Math.round(rate*10)/10,measured:seen>0,
      zone:now[k]>=L.mav?w:w+Math.ceil((L.mav-now[k])/rate),st:volStatus(k,now[k]),
      mrv:st&&st.mrv?mrvEstimate(k,st.mrv):null,strikes:st?st.strikes||0:0};
  });
}

/* A running plan's days as a new block starts from them: back to week-1
   sets, as RP restarts near MEV after a deload.
   A movement added mid-block counts zero sets in the weeks before it came:
   its first real count is where it starts next time. */
function weekOneDays(m){
  return m.days.map(d=>({name:d.name,slots:d.slots.map(sl=>({exId:sl.exId,sets:sl.ws.find(n=>n>0)||sl.ws[0],
    repLow:sl.repLow,repHigh:sl.repHigh,note:sl.note,rest:sl.rest,ss:sl.ss}))}));
}
/* The same days again as a fresh block. */
function repeatMeso(m){
  const days=weekOneDays(m);
  const mt=/^(.*) · (\d+)$/.exec(m.name);
  const name=mt?mt[1]+' · '+(+mt[2]+1):m.name+' · 2';
  const next=newMeso({name,days,weeks:rampForecast(days).weeks,startRIR:m.startRIR,endRIR:m.endRIR,
    kind:m.kind,tpl:m.tpl,focus:m.focus,plain:!!m.plain});
  applyLearnedStarts(next);
  return next;
}
/* The accepted starting volume for one muscle under the current goal group,
   or null — held to [table MEV, table MAV] whatever the store says. Read
   here, not in learn-obs.js, because this file loads first. */
function learnedStart(k){
  const L=typeof ST!=='undefined'&&ST.learn, T=MUS[k];
  if(!T||!L||!L.dec)return null;
  const d=L.dec['start:'+k+':'+(ST.profile.goal==='cut'?'cut':'gain')];
  return d&&d.choice==='accept'&&d.v>=0&&isFinite(d.v)?clamp(Math.round(d.v),T.mev,T.mav):null;
}
/* Move a new block's week 1 to the starting volumes the lifter accepted, one
   set at a time across the days that train the muscle, through the same
   changeMuscleSets the feedback uses — so every ceiling it respects (a slot,
   a muscle per session, a session, the MRV) still holds. Returns the sets
   moved per muscle, {} when nothing was accepted. */
function applyLearnedStarts(m){
  const out={};
  Object.keys(plannedDirect(m,1)).forEach(k=>{
    const want=learnedStart(k); if(want==null)return;
    let gap=want-(plannedDirect(m,1)[k]||0), moved=0, stuck=0;
    const days=m.days.map((_,d)=>d).filter(d=>muscleSlots(m,d,k).length);
    for(let i=0;gap!==0&&stuck<days.length;i++){
      const d=days[i%days.length], got=changeMuscleSets(m,d,k,1,gap>0?1:-1);
      if(got){gap-=got;moved+=got;stuck=0}else stuck++;
    }
    if(moved)out[k]=moved;
  });
  return out;
}

/* ---------- starting a plan ----------
   Every way a plan begins comes through here: a library program, a plan
   built by hand, a new start of a plan already there — each of them run as a
   mesocycle or plainly. `o` is what the lifter chose:
     name, days            what is trained
     run                   'meso' (the default) or 'plain'
     weeks, startRIR, endRIR   a mesocycle's own; when weeks is not given the
                           length is the ramp forecast for these days
     kind, tpl, focus      where the days came from
   Nothing is written unless there is something to train. Starting a plan is
   also what ends the first run. Returns {ok:false, why:'empty'} or
   {ok:true, meso, saved}; saying so is the caller's business.               */
function startPlan(o){
  const days=((o&&o.days)||[]).filter(d=>d&&d.slots&&d.slots.length);
  if(!days.length)return{ok:false,why:'empty'};
  const plain=o.run==='plain';
  const m=newMeso({name:String(o.name||'').trim(),days,plain,
    weeks:o.weeks||rampForecast(days).weeks,
    startRIR:plain?null:o.startRIR,endRIR:plain?null:o.endRIR,
    kind:o.kind||(o.tpl?'library':'custom'),tpl:o.tpl,focus:o.focus});
  /* o.idle — saved for later: the plan is made and stands in the list, and
     whatever is on stays on. */
  /* A starting volume the lifter's own blocks showed and the lifter accepted
     (learn-obs.js) is where every block begins, however it was started — it
     was applied by "repeat the block" alone (algorithm audit A1, P1-5). A
     plan run without a block has no block start to learn. A program brought
     over with its weeks written out (T50: a slot carries wk) starts as its
     author wrote it: a learned start moves a slot's sets in every week and
     would flatten the author's ramp. */
  const written=days.some(d=>d.slots.some(s=>Array.isArray(s.wk)&&s.wk.length));
  if(!plain&&!written)applyLearnedStarts(m);
  if(o.idle){m.active=false;m.run={s:'off',at:Date.now()};ST.mesos.push(m)}
  else activateMeso(m);
  onboard().done=true;
  return{ok:true,meso:m,saved:save()};
}
