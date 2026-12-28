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
      if(wk){sl.wk=wk.slice();if(s.dlw>0)sl.dlw=sl.dl}   /* what the author wrote, kept beside what the block became: a program sent on carries it (program-share.js) */
      if(s.ss)sl.ss=s.ss;
      if(s.pa)sl.pa=1;                        /* added for a priority muscle (plan-prio.js) */
      /* a starting weight the person brought with the program (Hevy) */
      /* rounded to the plate step as it is stored: Hevy keeps kilograms to
         the gram, so a routine set up in pounds arrives as 61.235 (135 lb) */
      const sw=s.startW>0?roundLoad(+s.startW):0;
      if(sw>0)sl.startW=sw;
      /* the programme's finisher (myo-reps, a drop set): the logger's mini-sets take their type from it */
      if(s.tech&&s.tech.kind)sl.tech={kind:String(s.tech.kind),scope:s.tech.scope==='all'?'all':'last'};
      return sl;
    })}))};
  if(plain)m.plain=true;
  if(o.orig)m.orig=o.orig;                    /* whose work it is: domain/program-share.js */
  /* The priority muscles these days were built for (plan-prio.js): the same answer, on the new plan. */
  if(o.prio&&Array.isArray(o.prio.v)&&o.prio.at>0){
    m.prio={v:o.prio.v.slice(),at:o.prio.at,was:Object.assign({},o.prio.was),w:1};
    m.days.forEach(d=>{d.pr=o.prio.at});
  }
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
  /* A plan made and left for later (startPlan o.idle, a program Claude sent) kept the day it was made as its start.
     Started a week or more after, the block's period in the statistics (charts.js dzWindow) and the start Claude reads
     (worker/mcp-write.js) began on a day nobody trained (27 Dec: «так» to the fix). A plan
     with no workout yet starts the day it is switched on; one already trained keeps its start. Only a plan that was
     already standing in the list: one built and switched on in the same breath keeps the start it was built with
     (a block begun three weeks ago and written in now). */
  if(ST.mesos.indexOf(m)>=0&&!ST.sessions.some(s=>s.mesoId===m.id)&&!(m.start>=today()))m.start=today();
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
/* A muscle's sets in one planned day, counted the way the per-session research counts them: a set where the muscle is
   the target 1, where it assists IND_SET (Remmert et al. 2025, "fractional" sets). {k: sets}. */
function dayMuscleLoad(m,di,w){
  const out={};
  ((m.days[di]||{}).slots||[]).forEach((sl,si)=>{
    const ex=exById(sl.exId);if(!ex||!exCountsVolume(ex))return;
    const n=plannedSets(m,di,si,w);
    ex.pri.forEach(k=>out[k]=volR((out[k]||0)+n));
    (ex.sec||[]).forEach(k=>{if(ex.pri.indexOf(k)<0)out[k]=volR((out[k]||0)+n*slotWorth(sl)*IND_SET)});
  });
  return out;
}
/* The muscles one planned day loads past MUSCLE_DAY_MAX, most first: [{k, v}]. More sets than that for one muscle in one
   workout add little growth and the later ones are done tired (oddity 8, 27 Dec: «Upper Heavy» held 45 sets). */
function dayOverload(m,di,w){
  const v=dayMuscleLoad(m,di,w);
  return Object.keys(v).filter(k=>v[k]>MUSCLE_DAY_MAX).sort((a,b)=>v[b]-v[a]).map(k=>({k,v:v[k]}));
}
const dayTotal=(m,d,w)=>m.days[d].slots.reduce((a,_,si)=>a+plannedSets(m,d,si,w),0);
/* A day taken out of the plan leaves its workouts at -1 (plan-edit.js): such a day has no slots, and nothing to change. */
const muscleSlots=(m,d,k)=>((m.days[d]||{}).slots||[]).map((sl,si)=>({sl,si,ex:exById(sl.exId)})).filter(o=>o.ex&&exCountsVolume(o.ex)&&o.ex.pri.indexOf(k)>=0);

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

/* A starting weight brought with a program from another app (Hevy, import):
   used only while this app has no logged set of the movement at all. Ivan,
   21 Dec: «записуємо як стартову, і наша повинна зберігатися. Тобто, після
   того, як виконалася наша, от ми рухаємося від нашої.» Once one working set
   is logged here, this app's own history and progression decide, and the
   starting weight is never read again — a later import of the same routine
   cannot pull a lifter back to it. */
/* On the plate step, whatever was stored before that rule (a plan brought
   from Hevy in pounds kept 61.235), and halved in a recovery session like
   every other load there (suggestLoad's 'rec'). */
function slotStartW(sl,rec){
  if(!sl||!(sl.startW>0))return null;
  const done=ST.sessions.some(s=>(s.entries||[]).some(e=>e.exId===sl.exId&&workSets(e).length));
  if(done)return null;
  const w=roundLoad(rec?sl.startW/2:sl.startW);
  return w>0?w:null;
}
/* The last real performance of a movement. A deload week and a recovery
   session are deliberately easy, so neither is something to progress from.

   o = {mesoId, dayIdx}: the plan day being planned. [GUIDE] "add enough
   weight to get your target RIR with the same reps as last week" means the
   same movement in the same session of the week, so when this day of this
   block has done the movement, that session is the one read — not whichever
   day did it last. Ivan's Smith Machine Shrug goes 110 x 18 on the Weak
   Points day and 80 x 20 on Upper Light two days later: reading the newest
   day gave Weak Points a 75 kg target, and the scorer then measured those
   75 kg against the 110 (audit TL1). The scorer reads this same rule
   (perfBaseline). With no history on this day the newest session of any
   day stands in, as before; `sameDay` says which one was read. */
/* Made lighter that day on the app's own advice (day-ready.js markLite). */
const wasLite=(s,exId)=>s.entries.some(e=>e.exId===exId&&e.lite&&!e.rec);
/* Made lighter as the first after an illness (domain/ill.js): lite 2. */
const wasIll=(s,exId)=>s.entries.some(e=>e.exId===exId&&e.lite===2&&!e.rec);
/* What the next load is worked out from. A session the app itself made lighter may raise the target, never lower it:
   when the full session before it (DLS.REF days at most, read the same way) was stronger, that one is read. */
function loadPerf(exId,beforeId,o){
  const p=lastPerf(exId,beforeId,o); if(!p||!p.lite||!p.top)return p;
  const f=lastPerf(exId,beforeId,Object.assign({},o,{full:true}));
  /* After an illness the weights go on from before it, however long it was and whichever block it was in. */
  if(p.ill)return f&&f.top&&f.top.e1rm>p.top.e1rm?f:p;
  return f&&f.top&&f.sameDay===p.sameDay&&f.date>=addDays(p.date,-DLS.REF)&&f.top.e1rm>p.top.e1rm?f:p;
}
function lastPerf(exId,beforeId,o){
  const ss=ST.sessions.filter(s=>{
    if(s.id===beforeId||(o&&o.full&&wasLite(s,exId)))return false;
    const mm=s.mesoId&&ST.mesos.find(x=>x.id===s.mesoId);
    if(mm&&isDeload(mm,s.week))return false;
    return s.entries.some(e=>e.exId===exId&&!e.rec&&workSets(e).length);
  }).sort((a,b)=>a.date<b.date?1:(a.date>b.date?-1:(b.started||0)-(a.started||0)));
  if(!ss.length)return null;
  const day=o&&o.mesoId&&o.dayIdx!=null?ss.find(s=>s.mesoId===o.mesoId&&s.dayIdx===o.dayIdx):null;
  const s=day||ss[0],en=exEntryOf(s,exId,e=>!e.rec&&workSets(e).length);   /* every entry of it that session (audit T10) */
  return{date:s.date,week:s.week,entry:en,top:topSet(en,s.date),sameDay:!!day,peak:!!s.peak,lite:wasLite(s,exId),ill:wasIll(s,exId)};
}
/* ---------- "last time", set by set ----------
   Ivan, 20 Dec: «було б гарно щоб памʼятало і звичайні сети і warmup і інші
   типи. І коли ти замінюєш звичайний, до прикладу на розминочний, воно
   автоматично підставляло правильні числа.» The way Hevy does it: a row is
   lined up with last time's set of the same kind at the same place among
   that kind — the 1st warm-up with the 1st warm-up, the 2nd drop with the
   2nd drop. A set to failure stays among the working sets: in this engine
   "F" is a working set with a reserve of zero (setMark, ui/screen-train.js),
   and 144 of the rows of Ivan's Hevy history carry RPE 10, so splitting it
   off would leave a working row with no "last time" whenever the set at its
   place last time went to zero in reserve. Which set is shown is all this
   decides: no number is computed from it here. */
const setRun=s=>!s?'':s.warm?'w':(s.fail||s.rir===0||s.rir==='0')?'n':s.drop?'d':'n';
/* Where set si stands among the sets of its own kind. */
const setRunPos=(sets,si)=>{const k=setRun(sets[si]);return sets.slice(0,si).filter(x=>setRun(x)===k).length};
/* Last time's set for row si of `sets`: same kind, same place, and done. */
function prevSetAt(prevEntry,sets,si){
  if(!prevEntry||!prevEntry.sets||!sets||!sets[si])return null;
  const k=setRun(sets[si]), p=prevEntry.sets.filter(x=>setRun(x)===k)[setRunPos(sets,si)];
  return p&&p.done?p:null;
}
/* The numbers row si takes when its kind is changed: last time's set of that
   kind and place; else, for a warm-up, the step of the warm-up ramp at its
   place (warmupRamp, the same working weight beginDay ramps from); else, for
   a working set, the progression target. null when there is nothing to put. */
function setFillFor(en,si,prevEntry){
  const s=en&&en.sets&&en.sets[si]; if(!s)return null;
  const ps=prevSetAt(prevEntry,en.sets,si), k=setRun(s), tg=en.tgt||{};
  if(ps)return{w:ps.w,reps:ps.reps};
  if(k==='w'){
    const work=en.sets.find(x=>setRun(x)==='n'), W=+(tg.w||(work&&work.w)||0);
    const r=warmupRamp(W,exById(en.exId)); if(!r.length)return null;
    const x=r[Math.min(setRunPos(en.sets,si),r.length-1)];
    return{w:x.w,reps:x.reps,gw:x.w};
  }
  if(k==='n'&&(tg.w!=null||tg.reps!=null))return{w:tg.w,reps:tg.reps};
  return null;
}
function firstWeekTop(m,exId){
  const ss=ST.sessions.filter(s=>s.mesoId===m.id&&s.week>=1&&s.week<=m.weeks&&!wasIll(s,exId)&&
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
/* What the gym actually offers, in kilograms. 2.5 above 20 kg and 1 below is
   the default guess; `step` is this movement's own, taken from the log — the
   largest increment every load ever logged is a multiple of (validate.js).
   A lifter whose dumbbells go up in 2 kg, or whose stack moves in 5, gets
   suggestions on their own equipment instead of on an assumed rack. */
const loadStep=(w,step)=>step>0?step:(w<20?1:2.5);
/* To the hundredth: 0.1 x 146 is 14.600000000000001 in floating point, and
   that number reached the logger's placeholder (audit TL5). */
const kg2=x=>Math.round(x*100)/100;
const roundLoad=(w,step)=>{const q=loadStep(w,step);return kg2(Math.round(w/q)*q)};
const stepUp=(w,step)=>kg2(w+loadStep(w,step));
/* The step the PLAN moves this movement in. The log's own step is the
   largest number every load ever logged is a multiple of (validate.js), and
   one odd load breaks it: a single 4 kg set took Ivan's dumbbell bench from
   2.5 kg to 0.5 and the plan asked for 34, 35.5 and 36.5 kg dumbbells; Hevy's
   pound stacks (6.8, 11.3 kg) took cables to 0.1; and only ever loading tens
   took his Romanian deadlift to a 10 kg step, 9 % in one jump, and his belt
   squat 120 -> 140 in the last hard week (audit TL4). [GUIDE] "we recommend
   being conservative on nearly all weekly weight additions".
   So: the most common gap between the loads he has logged, next to each
   other — the jump his equipment actually makes — and never more than what
   the equipment offers: plates and dumbbells come in 2.5 kg, a stack or a
   plate-loaded machine in 5 (STEP_MAX). Two gaps as common as each other: the
   larger, since a step that does not exist is worse than one rep more. */
// @source S176
const STEP_MAX={barbell:2.5,smith:2.5,dumbbell:2.5,ez:2.5,other:5};
function planStep(exId,p){
  const ls=((p&&p.loads)||[]).slice().sort((a,b)=>a-b);
  if(ls.length<3)return p&&p.step>0?p.step:null;
  const n={};let best=0,c=0;
  for(let i=1;i<ls.length;i++){const d=ls[i]-ls[i-1];n[d]=(n[d]||0)+1}
  Object.keys(n).forEach(d=>{if(n[d]>c||(n[d]===c&&+d>best)){best=+d;c=n[d]}});
  const ex=exById(exId), eq=ex&&ex.eq, top=STEP_MAX[eq]||STEP_MAX.other;
  return Math.min(best/100,top);
}
/* A load the lifter has actually logged, when the plan's number is within
   half a step of it: a pound stack converted by Hevy goes 11.3, 14, 16.3 —
   steps of 2.3 land on 13.8, which is no pin on that stack. Plates are
   exact, so a barbell or a Smith machine keeps its own number. */
function snapLoad(w,exId,p,q){
  const ex=exById(exId), eq=ex&&ex.eq; if(!(w>0)||!q||eq==='barbell'||eq==='smith')return w;
  let b=w,dd=q/2;
  ((p&&p.loads)||[]).forEach(c=>{const x=c/100,d=Math.abs(x-w);if(d<dd-1e-9){dd=d;b=x}});
  return b;
}
/* Round DOWN to what the gym offers. The cap on a week's jump is five per
   cent, and rounding to the nearest plate can walk straight past it: at 25 kg
   the ceiling is 26.25 and the nearest 2.5 is 27.5, which is ten per cent.
   Below about 50 kg that happened on every single suggestion. So anywhere a
   cap has to hold, the rounding goes down and never up. */
const floorLoad=(w,step)=>{const q=loadStep(w,step);return kg2(Math.floor(w/q+1e-9)*q)};
/* And UP where the floor has to hold: ten per cent under 40 kg is 36, and the
   nearest 2.5 is 35. */
const ceilLoad=(w,step)=>{const q=loadStep(w,step);return kg2(Math.ceil(w/q-1e-9)*q)};
/* The step a load can move in on a gym's equipment, in hundredths of a kg:
   0.25 kg, the smallest change disc there is (IPF technical rules). A load off
   it was converted from pounds (Hevy keeps 135 lb as 61.23), and the common
   step of such loads is a few grams — which then rounded every suggestion to
   the gram (68.18). The step is learnt only from loads on this grid. */
// @source S175
const KG_GRID=25;
function gridStep(exId,beforeId){
  const p=typeof exProfile==='function'?exProfile(exId,beforeId):null;
  const ws=((p&&p.loads)||[]).filter(c=>c%KG_GRID===0);
  return ws.length>=3?ws.reduce(gcdInt)/100:null;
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
    if((mm&&isDeload(mm,s.week))||wasLite(s,exId))return false;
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
  get ill(){return t('ill.hint')},
  dl1:'Розвантаження: вага першого тижня, половина повторів',
  dl2:'Розвантаження, друга половина тижня: половина ваги першого тижня, половина повторів'
};
/* What the engine suggests, then what the body allows today (avoid.js bodyLoad). A question about a past session
   (o.beforeId, o.date) is answered as it stood, with no mark of today in it. */
function suggestLoad(exId,m,w,o){
  if(m&&!(o&&(o.beforeId||o.date||o.rec))&&typeof illLight==='function'&&illLight(m,w))o=Object.assign({},o,{ill:true});
  const sg=planLoad(exId,m,w,o);
  return sg&&!(o&&(o.beforeId||o.date))&&typeof bodyLoad==='function'?bodyLoad(exId,sg):sg;
}
function planLoad(exId,m,w,o){
  o=o||{};
  const p=loadPerf(exId,o.beforeId,m&&o.dayIdx!=null?{mesoId:m.id,dayIdx:o.dayIdx}:null); if(!p||!p.top)return null;
  const b=p.top, lo=o.lo||5, hi=Math.max(lo,o.hi||30);
  const R=(nw,reps,rir,k)=>({w:nw,reps,rir,k,why:LOADWHY[k],cap:lcOf()});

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
  /* The increment this movement has actually moved in, when the log shows one.
     o.step lets a caller pass it; otherwise it is read here. */
  const prof=typeof exProfile==='function'?exProfile(exId,o.beforeId):null;
  /* The plan's step (#322: the most common gap, never more than the equipment offers) read only
     from loads on the plates' grid (#277: a history in pounds must not set a step of grams). */
  const gridProf=prof?Object.assign({},prof,{loads:(prof.loads||[]).filter(c=>c%KG_GRID===0)}):null;
  const q=o.step!=null?o.step:(gridProf&&gridProf.loads.length>=3?planStep(exId,gridProf):gridStep(exId,o.beforeId));
  const W=L=>snapLoad(roundLoad(extFor(L,exId,day),q),exId,prof,q);
  const Lof=lw=>loadOf({w:lw},exId,day);
  /* One step UP in load, as a number to log. On an assisted machine that is
     one step DOWN the stack: less help is more load. */
  /* From a load off the plates (a history in pounds: 90 lb is 40.82) the step
     lands on the plates (42.5), not beside them (43.32). On the plates it is
     the same one step. */
  /* A logged pin near the step is taken only above where the lifter is: a pin at or under it would
     make the week repeat the one before (Seated Cable Row: 73 -> 75 snapped back to 73). */
  const upPin=(t,lw)=>{const s=snapLoad(t,exId,prof,q);return s>lw+1e-9?s:t};
  const stepUpW=lw=>asst?Math.max(0,kg2(ceilLoad(lw,q)-loadStep(lw,q))):upPin(kg2(floorLoad(lw,q)+loadStep(lw,q)),lw);

  /* [GUIDE] recovery session: half the planned sets, half the reps, half the
     load. On a movement that carries the lifter, half the load is below what
     bodyweight already is, so W() clamps to no added weight (or to full
     assistance). That is as light as the movement goes — the honest answer
     rather than a number that cannot be loaded. */
  /* The first workouts after an illness: a tenth less than last time, the same reps (domain/ill.js). */
  if(o.ill)return R(W(L0*ILL.W),b.reps,null,'ill');
  if(o.rec)return R(W(L0/2),Math.max(1,Math.round(b.reps/2)),null,'rec');

  /* [GUIDE] deload: week 1's load for the first half of the week and half of
     that load for the second half, at roughly half of week 1's reps. When the
     movement has no week-1 record in this block, 90 % of the last top set
     stands in for it. Sets: half of week 1's, which is what RP's own worked
     example does (12 sets in week 1, 6 in the deload). */
  if(m&&isDeload(m,w)){
    const f=firstWeekTop(m,exId), base=f?(f.L!=null?f.L:f.w):L0*0.9;
    const reps=Math.max(1,Math.round((f?f.reps:b.reps)/2));
    /* The half of the week is the session's place in it, not the day's
       number: days are trained in any order, and Day 4 done first is the
       first session of the deload. */
    const late=dlOrder(m,w,o)>=Math.ceil(m.days.length/2);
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
  /* After a peak (domain/plan-peak.js) the last top set is a heavy single or
     triple, far from the reps the plan works in: the way back down is all of
     Epley's, not ten per cent of it — 144 kg once is 118 kg for 6 with 2 in
     reserve, where the floor would have asked for 130. */
  const hi5=L0*(1+lc.cap), lo9=p.peak?0:L0*0.9;
  /* Out of the rep range at the top: last time's reps were more than the
     range holds, so the reps were clamped to its top. [GUIDE] "If you start
     to exit a range by adding reps, add weight to take yourself back into
     that range, even if the increments are big" — the five per cent ceiling
     does not hold here. Ivan's wrist curl went 16 x 40 to failure on a 10-20
     range; the ceiling made it 16.5 x 20, some 18 reps short of a hard set,
     and the next session was scored against the 40 (audit TL6). The load
     goes where the formula puts it, and the reps are worked out again for
     the load that can actually be put on, like any step at the top. */
  if(b.reps>hi){
    const s=W(Math.max(lo9,L0*(30+cap)/(30+reps+t)));
    if(Lof(s)>L0+0.01)return R(s,clamp(Math.round((30+cap)*L0/Math.max(0.1,Lof(s))-30-t),lo,hi),t,'top');
  }
  const raw=clamp(L0*(30+cap)/(30+reps+t),lo9,hi5);
  let nw=W(raw);
  /* The cap is five per cent of the LOAD, and it has to survive the rounding.
     Nearest-plate rounding can land above it — at 25 kg the ceiling is 26.25
     and the nearest 2.5 is 27.5 — so when it does, the next number down is
     taken instead. On an assisted machine "down in load" is up the stack,
     which is why this is written in load and not in the logged number. */
  if(Lof(nw)>hi5+1e-9){
    const fl=floorLoad(extFor(hi5,exId,day),q), sn=snapLoad(fl,exId,prof,q);
    const alt=asst?kg2(Math.ceil(extFor(hi5,exId,day)/loadStep(nw,q)-1e-9)*loadStep(nw,q))
                  :(sn<=fl?sn:fl);
    if(Lof(alt)<=hi5+1e-9)nw=alt;
  }
  /* The same for the floor: ten per cent down is the most, and the nearest
     plate can be under it (40 kg: 36, rounded to 35), so there the next
     number up is taken. */
  if(Lof(nw)<lo9-1e-9){
    const alt=asst?floorLoad(extFor(lo9,exId,day),loadStep(nw,q))
                  :ceilLoad(extFor(lo9,exId,day),q);
    if(Lof(alt)>=lo9-1e-9&&Lof(alt)<=hi5+1e-9)nw=alt;
  }
  /* Up and down are decided in load, never in the logged number: on an
     assisted machine a smaller number on the stack is a heavier set. */
  let Ln=Lof(nw);
  if(Ln>L0+0.01)return R(nw,reps,t,'up');
  if(Ln<L0-0.01&&p.lite)return R(b.w,reps,t,'hold');
  if(Ln<L0-0.01)return p.peak&&typeof peakLoadWhy==='function'?Object.assign(R(nw,reps,t,'peak'),{why:peakLoadWhy()}):R(nw,reps,t,'down');
  const want=Math.round(cap-t);                    // reps at the same load that leave t in reserve
  const atStep=()=>{const s=stepUpW(b.w);return R(s,clamp(Math.round((30+cap)*L0/Math.max(0.1,Lof(s))-30-t),lo,hi),t,'top')};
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
/* What a session is measured against: the same movement on the same day of
   the plan in an earlier accumulation week — the session the logger took
   its target from (lastPerf with the day). A different day is a different
   session: Ivan's Weak Points curls were scored against his Arms day and
   marked biceps "drop" (audit TL1, TL2). With no earlier session of this
   day there is nothing to compare, and null says so. */
function perfBaseline(m,sess,exId){
  const c=ST.sessions.filter(s=>s.id!==sess.id&&s.mesoId===m.id&&s.dayIdx===sess.dayIdx&&s.week>=1&&s.week<sess.week&&
    !isDeload(m,s.week)&&!wasIll(s,exId)&&s.entries.some(e=>e.exId===exId&&!e.rec&&workSets(e).length));
  if(!c.length)return null;
  /* A session the app made lighter is the baseline only when there is no other: matching it proves little. */
  c.sort((a,b)=>(wasLite(a,exId)-wasLite(b,exId))||(b.week-a.week)||(a.date<b.date?1:-1));
  return{sess:c[0],entry:exEntryOf(c[0],exId,e=>!e.rec&&workSets(e).length)};   /* every entry of it, in order (audit T10) */
}
/* A pair of sets the reps can compare. A hold or a block of time has seconds
   and no reps (deload-signal.js reads its pairs through this). */
const repsPair=(a,b)=>+a.reps>0&&+b.reps>0;
/* How many distinct days of this block's week `w` were trained before the
   one being planned (o.dayIdx), whatever their numbers. */
function dlOrder(m,w,o){
  const seen={};
  ST.sessions.forEach(s=>{
    if(!s||s.id===o.beforeId||s.mesoId!==m.id||s.week!==w||s.dayIdx==null||s.dayIdx===o.dayIdx)return;
    seen[s.dayIdx]=1;
  });
  return Object.keys(seen).length;
}
/* The movement is scored on its best set each side, by estimated 1RM with
   the reserve folded in (topSet) — the set the next target is worked from.
   Pairing set i with set i read a pyramid, a back-off set or a drop as a
   failure: Ivan's Overhead Cable Extension went 45 x 15, then 59 x 15 at
   RIR 4, and the light first set was paired with last week's 45 x 20 and
   scored "could not match" (audit TL2). [GUIDE] "cannot tie previous
   reps" is about the work the movement can do, which the best set says.
   The score counts once per set both sessions have, so a movement of five
   sets weighs in its muscle's verdict as five, as before.
   Only sets with reps take part. A hold or a block of time has seconds and
   no reps, and no 1RM can be worked out from it; read as reps it scored 0,
   "easy", and could add sets to a muscle whose plank had just got shorter.
   A side made only of holds gives no score. */
const repSets=en=>({exId:en.exId,sets:((en&&en.sets)||[]).filter(x=>+x.reps>0)});
function perfOfEntry(m,sess,en){
  const base=perfBaseline(m,sess,en.exId); if(!base)return null;
  const ra=repSets(base.entry), rb=repSets(en);
  const n=Math.min(workSets(ra).length,workSets(rb).length); if(!n)return null;
  const a=topSet(ra,base.sess.date), b=topSet(rb,sess.date); if(!a||!b)return null;
  const t=targetRIR(m,sess.week,en.exId), lite=wasLite(sess,en.exId);
  /* Lighter on the app's advice: a set with no RIR is taken to have kept the extra rep it asked for, and the
     fewer reps are never read as a drop. */
  let one=perfOfSet(a,lite&&setRIR(b)==null?Object.assign({},b,{rir:t+LEGS_STEP.RIR}):b,t,{exId:en.exId,date:base.sess.date},{exId:en.exId,date:sess.date});
  if(lite)one=Math.min(one,2);
  return{scores:Array.from({length:n},()=>one),week:base.sess.week};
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
   The amounts are for the WEEK, not the session. RP's "Training Volume
   Landmarks for Muscle Growth": "1s on both metrics: add 2-3 sets next week";
   "2s or mix of 1-2: add 1 set next week". Read per session, a muscle trained
   three times a week climbed three times as fast — Ivan's triceps 13 -> 16 in
   one week on answers that ask for +1 (audit TL3). So each muscle has a
   weekly budget, the largest any of its sessions that week asked for, and it
   is spread over the muscle's days still to come (weekAdd).
   Still sore AND struggling to hit the reps are two failing signals at once;
   that is the one case that takes a set away.

   sore/pump are asked. perf is measured (above). Without a soreness answer
   nothing is added: no reading, no change.

   The workload, asked beside them on the finish screen (Ivan, 21 Dec, variant
   B: pump, soreness since last time, load — each muscle its own card), is
   RP's third question. It can stop growth and it can let growth go to the top
   of the range; it never takes a set away — only a measured drop does that,
   the same line the diet keeps below (dietTraining):
     load 0 "too little"   the add goes to the top of the range, as a low pump does
     load 1 "just right"   nothing changes
     load 2 "too much"     no add this week (why 'heavy')                     */
// @source S73
const ADD={'00':[3,2,2],'01':[1,1,0],'10':[1,1,0],'11':[1,1,0]};   // [soreness][perf] -> by pump 0,1,2, sets a WEEK
// @source S200
const FB_LOAD={low:0,ok:1,heavy:2};
function setChange(sore,perf,pump,load){
  if(perf===3)return{d:0,why:'drop'};
  if(sore===3)return perf===2?{d:-1,why:'sorehard'}:{d:0,why:'sore'};
  if(perf===2)return{d:0,why:'hard'};
  if(sore===2)return{d:0,why:'intime'};
  if(load===FB_LOAD.heavy)return{d:0,why:'heavy'};
  if(sore==null||pump==null)return{d:0,why:'nodata'};
  const d=ADD[''+sore+(perf===0?0:1)][load===FB_LOAD.low?0:clamp(pump,0,2)];
  return{d,why:d?'add':'enough'};
}

/* This session's share of muscle k's weekly add. `want` is what its answers
   ask for the week; what earlier sessions of the same week already added is
   taken off (m.mus[k].wk), and the rest is split over this day and the days
   of the week that train k and are not done yet, this day taking its share
   rounded up. Twice a week at +2: one set now, one at the next session. */
function weekAdd(m,k,w,d,want){
  const st=m.mus[k], had=st.wk&&st.wk.w===w?st.wk.n:0, left=Math.max(0,want-had);
  if(!left)return 0;
  let rest=0;
  for(let dd=0;dd<m.days.length;dd++)if(dd!==d&&!dayDone(m,w,dd)&&muscleSlots(m,dd,k).length)rest++;
  return Math.ceil(left/(rest+1));
}
/* Move a muscle's sets on one training day, from one week to the end of
   accumulation. A set goes to the movement carrying the fewest (the one that
   loads the muscle at length wins a tie) and comes off the one carrying the
   most. Returns what was actually applied: the ceilings can refuse an add. */
function capFor(m,k){
  const L=lm(k), st=m.mus&&m.mus[k];
  return Math.min(L?L.mrv:99,st&&st.mrv?st.mrv-1:99);
}
/* `skip`: movements that hurt a joint in the session read (sess.jp) — an add
   never goes to them; it goes to another movement of the muscle, or not at all. */
function changeMuscleSets(m,d,k,fromWeek,delta,skip){
  const slots=muscleSlots(m,d,k); if(!slots.length||fromWeek>m.weeks)return 0;
  let done=0;
  for(let i=0;i<Math.abs(delta);i++){
    const cur=slots.map(o=>plannedSets(m,d,o.si,fromWeek));
    let pick=-1;
    if(delta>0){
      if(sum(cur)>=MUSCLE_DAY_MAX||dayTotal(m,d,fromWeek)>=DAY_MAX)break;
      if((plannedDirect(m,fromWeek)[k]||0)>=capFor(m,k))break;
      cur.forEach((n,j)=>{
        if(n>=SLOT_MAX||(skip&&skip.indexOf(slots[j].sl.exId)>=0))return;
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

/* The movements that hurt a joint in a session (sess.jp, asked after Save:
   {exId: 0 no · 1 a bit · 2 it hurt}), with the planned movement each one
   stood in for — the plan's slot is what an add would go to. */
function jpHurt(sess){
  const jp=sess&&sess.jp||{}, out=[];
  (sess&&sess.entries||[]).forEach(en=>{if(jp[en.exId]>=1){out.push(en.exId);if(en.was)out.push(en.was)}});
  return out;
}
/* Read one finished session and move next week's sets. Returns one row per
   muscle trained directly, saying what was read and what was done, so the UI
   can show its reasoning instead of changing numbers in silence.
     why: add · enough · intime · sore · sorehard · hard · nodata · first ·
          drop (first miss) · mrv (second miss) · recovered · deload · cap · last ·
          weekdone (this week's add already given on an earlier day) ·
          noslot (no day of the plan trains this muscle; `to` names the day an add went to) ·
          back (weaker, but in the first days after time off: training.js BACK) ·
          heavy (the load was too much) · joint (every movement of the muscle
          that day hurt a joint: the add has nowhere to go)
   What it changes is written down (m.fx, fxNote below), so deleting the
   workout later can take it back (feedbackForget, audit TRK-5).             */
function applyFeedback(m,sess){
  const out=[]; if(!m||!(sess.week>=1))return out;
  plainExtend(m,sess.week+1);                       // a plain plan always has the week these answers are for
  /* A week of a peak (domain/plan-peak.js) is deliberately light everywhere but
     the lifts being peaked: half the sets is not a muscle asking for fewer, and
     heavy triples are not a stimulus to add sets for. It moves no set count. */
  if(sess.peak)return out;
  /* The first workouts after an illness are light on purpose and say nothing about the sets to come (domain/ill.js). */
  if((sess.entries||[]).some(e=>e.lite===2))return out;
  const was=fxBefore(m);
  feedbackRows(m,sess,out);
  fxNote(m,sess.id,was);
  return out;
}
function feedbackRows(m,sess,out){
  m.mus=m.mus||{};
  const w=sess.week, d=sess.dayIdx, dl=isDeload(m,w);
  const fb=sess.fb||{}, perf=dl?{}:perfByMuscle(m,sess), hurt=jpHurt(sess);
  const ks=[], rec={};
  sess.entries.forEach(en=>{
    const ex=exById(en.exId); if(!ex||!workSets(en).length)return;
    ex.pri.forEach(k=>{if(MUS[k]&&ks.indexOf(k)<0)ks.push(k);if(en.rec)rec[k]=1});
  });
  ks.forEach(k=>{
    const st=m.mus[k]=m.mus[k]||{strikes:0}, f=fb[k]||{};
    const row={k,sore:f.sore==null?null:f.sore,pump:f.pump==null?null:f.pump,load:f.load==null?null:f.load,
      perf:perf[k]?perf[k].score:null,pn:perf[k]?perf[k].n:0,pd:perf[k]?perf[k].drops:0,d:0,why:'nodata'};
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
    /* The first days back after time off: fewer reps are the days off, not too much volume. No strike, no limit, no
       change; what was counted before the break starts over. */
    if(row.perf===3&&afterBreak(sess.date)){st.strikes=0;row.why='back';return}
    if(row.perf===3){
      st.strikes=(st.strikes||0)+1;
      if(st.strikes>=2){
        const vol=plannedDirect(m,w)[k]||0;
        st.mrv=vol;st.mrvWeek=w;st.rec='due';st.strikes=0;
        row.why='mrv';row.at=vol;row.mrv=mrvEstimate(k,vol);
      } else row.why='drop';
      return;
    }
    if(row.perf!=null)st.strikes=0;
    /* The last accumulation week has no next week to plan: the deload follows
       whatever the answers are, so none are asked for and none are used. */
    if(!plansNextWeek(m,w)){row.why='last';return}
    const c=setChange(row.sore,row.perf,row.pump,row.load);
    row.why=c.why;
    if(!c.d)return;
    /* A plan with priority muscles (plan-prio.js) grows those and holds the rest: no
       set is added to a held muscle that has its maintenance sets. Taking sets away is as ever. */
    const hs=c.d>0?holdSets(m,k):null;
    if(c.d>0&&typeof musMarked==='function'&&musMarked(k)){row.why='marked';return}   // a marked place never gets sets added (Ivan, 24 Dec)
    if(hs!=null&&(plannedDirect(m,w+1)[k]||0)>=hs){row.why='held';return}
    /* The diet has a say in adding sets (dietTraining, via trainingLimits):
       on a hard cut — a deficit past 500 kcal, a rate past 0.75 %/week, or a
       target on the energy floor — no sets are added at all; on any cut the
       weekly volume of a muscle does not climb past its MAV. Taking sets
       away is never the diet's call: that stays with measured MRV. */
    if(c.d>0&&typeof trainingLimits==='function'){
      const L=trainingLimits();
      if(L&&L.addSets===false){row.why='diethold';return}
      if(L&&L.ceiling==='mav'){
        const lk=typeof lm==='function'?lm(k):null, vol=plannedDirect(m,w+1)[k]||0;
        if(lk&&lk.mav&&vol>=lk.mav){row.why='dietcap';return}
      }
    }
    if(c.d>0){
      /* A movement added to a day that has no slot for this muscle in the plan
         (Ivan's neck work on Upper Heavy, 11 Nov) has no sets to move there:
         the add goes to the muscle's next planned day, and with no planned day
         at all the reason says so — it used to read "set ceiling" (audit TL9). */
      let dd=d;
      if(!muscleSlots(m,d,k).length){
        const nx=nextMuscleDay(m,k,w,d);
        if(!nx){row.why='noslot';return}
        dd=nx.day;row.to=dd;
      }
      const give=weekAdd(m,k,w,d,c.d);
      if(!give){row.why='weekdone';return}
      row.d=changeMuscleSets(m,dd,k,w+1,give,hurt);
      const had=st.wk&&st.wk.w===w?st.wk.n:0;
      st.wk={w,n:had+row.d};
      if(!row.d){const sl=muscleSlots(m,dd,k);row.why=hurt.length&&sl.length&&sl.every(o=>hurt.indexOf(o.sl.exId)>=0)?'joint':'cap'}
      return;
    }
    row.d=changeMuscleSets(m,d,k,w+1,c.d);
  });
}

/* ---------- a workout deleted (audit TRK-5) ----------
   A finished workout's answers move next week's sets and the muscles' state
   (strikes, MRV, recovery). Deleting the workout used to leave all of that in
   the plan. So applyFeedback writes down what it changed, in m.fx under the
   session's id: n, the order the workouts were read in; mus, each muscle's
   state before and after (JSON, only the ones that changed); cells, each
   planned set count it moved [day, slot, week index, before, after, exId].
   It is bookkeeping the app builds, not a decision: it travels inside its
   mesocycle record and carries no `at`. A forgotten entry is written `false`,
   never deleted, so the other device's copy cannot bring it back.       */
function fxBefore(m){
  return{mus:JSON.parse(JSON.stringify(m.mus||{})),
    ws:m.days.map(d=>d.slots.map(sl=>({ex:sl.exId,ws:(sl.ws||[]).slice()})))};
}
function fxNote(m,sid,was){
  if(!sid)return;
  const mus={}, now=m.mus||{};
  new Set(Object.keys(was.mus).concat(Object.keys(now))).forEach(k=>{
    const a=was.mus[k]===undefined?null:JSON.stringify(was.mus[k]), b=now[k]===undefined?null:JSON.stringify(now[k]);
    if(a!==b)mus[k]=[a,b];
  });
  const cells=[];
  m.days.forEach((day,di)=>day.slots.forEach((sl,si)=>{
    const o=was.ws[di]&&was.ws[di][si]; if(!o||o.ex!==sl.exId)return;
    sl.ws.forEach((v,i)=>{if(i<o.ws.length&&o.ws[i]!==v)cells.push([di,si,i,o.ws[i],v,sl.exId])});
  }));
  m.fx=m.fx||{}; m.fxN=(m.fxN||0)+1;
  m.fx[sid]={n:m.fxN,mus,cells};
}
/* Take one record back: a number or a muscle's state is put back only where
   it still reads what the workout left — one changed by hand since stays. */
function fxUndo(m,r){
  r.cells.slice().reverse().forEach(c=>{
    const sl=m.days[c[0]]&&m.days[c[0]].slots[c[1]];
    if(sl&&sl.exId===c[5]&&sl.ws[c[2]]===c[4])sl.ws[c[2]]=c[3];
  });
  m.mus=m.mus||{};
  Object.keys(r.mus).forEach(k=>{
    const [a,b]=r.mus[k], cur=m.mus[k]===undefined?null:JSON.stringify(m.mus[k]);
    if(cur!==b)return;
    if(a===null)m.mus[k]=null;else m.mus[k]=JSON.parse(a);
  });
}
/* Deleting workout `sid` takes back what its answers did to the plan. The
   workouts of the plan read after it are taken back too and read again, in
   their order, each seeing only the workouts that were there when it was
   first read — so what each decides is what it decided before, less what
   the deleted one had added. Call it after the session has left ST.sessions;
   the caller saves. A workout read before this record existed changes
   nothing, as before. Returns true when the plan was rolled back. */
function feedbackForget(sid){
  const m=(ST.mesos||[]).find(x=>x.fx&&x.fx[sid]); if(!m)return false;
  const me=m.fx[sid], live=k=>k===sid||ST.sessions.some(s=>s.id===k);
  const after=Object.keys(m.fx).filter(k=>m.fx[k]&&m.fx[k].n>=me.n&&live(k)).sort((a,b)=>m.fx[b].n-m.fx[a].n);
  after.forEach(k=>fxUndo(m,m.fx[k]));
  after.forEach(k=>{m.fx[k]=false});
  const redo=after.filter(k=>k!==sid).reverse(), all=ST.sessions;
  redo.forEach((k,i)=>{
    const later=new Set(redo.slice(i+1)), seen=all.filter(s=>!later.has(s.id));
    fxReadAsSeen(seen,()=>applyFeedback(m,all.find(s=>s.id===k)));
  });
  return true;
}
/* Run `read` against the history as it stood when a workout was first read
   (`seen`: today's list without the workouts read after it). Not a removal:
   the list is put back the moment the read ends, and nothing is saved in
   between — no record leaves the state, so there is nothing to tombstone. */
function fxReadAsSeen(seen,read){
  const keep=ST.sessions; ST.sessions=seen;
  try{return read()}finally{ST.sessions=keep}
}

/* Store a finished session. Everything the UI needs back is returned.
   o.updateRoutine  write the session's shape into the plan (session.js) —
                    only ever on the lifter's explicit answer; the default
                    leaves the plan exactly as it was.
   o.now            the moment of saving, for the duration.
   What was typed at the finish (d.fin: date, duration, note, place, photo)
   is folded into the session; what only the running workout needed — the
   rest timer, the notes and rests of the plan snapshot — is dropped; what the
   plan asked for stays as `rx`. A set still carrying a flag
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
  /* The plan as it stood at the start stays with the session (session.js planKept). */
  if(d.plan&&d.plan.length){
    d.rx=planKept(d.plan);
    d.entries.forEach(en=>{if(en.src!=null&&d.rx[en.src])en.rx=en.src});
  }
  if(typeof markLite==='function')markLite(d);
  d.entries.forEach(en=>{en.sets=en.sets.filter(s=>s.done);en.sets.forEach(s=>{delete s.ok});delete en.src;delete en.pain;delete en.own;delete en.pn;delete en.nb;delete en.nw});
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
  /* The record test of a peak ends the block, and the plan is whole again (domain/plan-peak.js). */
  if(d.peak==='test'&&typeof peakFinish==='function')peakFinish(d);
  const report=m?applyFeedback(m,d):[];
  ST.draft=null;
  return{report,saved:save(),meso:m||null,routine,changes};
}

/* ---------- when accumulation ends ----------
   [GUIDE] the accumulation phase runs until systemic MRV: once most muscles
   are hitting their local MRVs, accumulation ends and the deload begins.
   So the trigger is counted per muscle, not guessed for the whole body: once
   at least half of the muscles the plan trains directly (and no fewer than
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
     neither, so it is never raised there. [GUIDE] deloads early when "nearly
     all of your muscles start to hit local MRVs" — the muscles RP publishes
     landmarks for. A provisional muscle (MUS prov: neck, adductors,
     abductors, erectors — no RP guide, its numbers our own) is shown at its
     limit like any other but does not vote: with them, Ivan's 18-muscle week
     needed 9 limits where his 13 RP muscles need 7 (audit TL12). */
  const core=trained.filter(k=>!MUS[k].prov), coreAt=atMRV.filter(k=>!MUS[k].prov);
  return{week:w,live,trained,atMRV,watch,rec,endNow:!m.plain&&live&&coreAt.length>=2&&coreAt.length*2>=core.length};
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
   during the block, measured performance overrides it (mesoSignals).
   The weeks are worked out from the sets done (`sets`): that is what is added
   and what has to be recovered from. `start` and `st` are the same week as the
   landmarks read it, an easy set counting for less (slotWorth, S230).      */
function rampForecast(days){
  const start={}, rate={}, hard={};
  days.forEach(d=>{
    const seen={};
    d.slots.forEach(s=>{const ex=exById(s.exId);if(!ex)return;
      ex.pri.forEach(k=>{start[k]=(start[k]||0)+(s.sets||0);hard[k]=volR((hard[k]||0)+(s.sets||0)*slotWorth(s));seen[k]=1})});
    Object.keys(seen).forEach(k=>rate[k]=(rate[k]||0)+1);
  });
  const rows=Object.keys(start).filter(k=>MUS[k]&&start[k]>0).map(k=>{
    const L=lm(k), wk=to=>start[k]>=to?1:1+Math.ceil((to-start[k])/rate[k]);
    return{k,start:hard[k],sets:start[k],rate:rate[k],zone:wk(L.mav),mrv:wk(L.mrv),st:volStatus(k,hard[k])};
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
   its first real count is where it starts next time.
   A plan given priority muscles mid-block (plan-prio.js) starts from the week
   they were given in: the weeks before it are another plan's sets. */
function weekOneDays(m){
  const from=m.prio&&m.prio.w>1?m.prio.w-1:0;
  return m.days.map(d=>({name:d.name,slots:d.slots.map(sl=>({exId:sl.exId,sets:sl.ws.slice(from).find(n=>n>0)||sl.ws[from]||sl.ws[0],
    repLow:sl.repLow,repHigh:sl.repHigh,note:sl.note,rest:sl.rest,ss:sl.ss,tech:sl.tech,...(sl.pa?{pa:1}:{})}))}));
}
/* The same days again as a fresh block. */
function repeatMeso(m){
  const days=prioFresh(weekOneDays(m),m.prio);
  const mt=/^(.*) · (\d+)$/.exec(m.name);
  const name=mt?mt[1]+' · '+(+mt[2]+1):m.name+' · 2';
  const next=newMeso({name,days,weeks:rampForecast(days).weeks,startRIR:m.startRIR,endRIR:m.endRIR,
    kind:m.kind,tpl:m.tpl,focus:m.focus,prio:m.prio,plain:!!m.plain,orig:m.orig});
  if(!prioGrow(next).length)applyLearnedStarts(next);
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
/* A new block of a plan with priority muscles: a starting volume the lifter accepted after
   the choice was made moves that muscle's sets as the choice itself would have
   (plan-prio.js prioTarget, prioHold). Nothing learned since, or no choice: the same days. */
function prioFresh(days,prio){
  if(!prioGrow({prio}).length)return days;
  const dec=(ST.learn&&ST.learn.dec)||{}, g=ST.profile.goal==='cut'?'cut':'gain';
  const ks=Object.keys(MUS).filter(k=>{const d=dec['start:'+k+':'+g];return learnedStart(k)!=null&&d.at>prio.at});
  if(!ks.length)return days;
  const r=planPrio(days,prio.v,prio,{only:ks});
  return r.ok?r.days:days;
}
/* The muscles this plan grows, when it has priority muscles (plan-prio.js); [] when none
   were chosen, and then nothing here is any different. */
const prioGrow=m=>m&&m.prio&&Array.isArray(m.prio.v)?m.prio.v:[];
/* The one question every module asks about it — the feedback, the weekly report and what
   it hands the AI, the coach, the charts' advice, Analytics: is muscle k held in this plan,
   and at how many direct sets a week? null when it is not held (no choice, or k is one of
   the chosen). Held, it is its MV — or its MEV where that is lower — and under that a
   muscle is short of maintenance itself, so more sets may be offered. */
function holdSets(m,k){
  const v=prioGrow(m), L=lm(k);
  return !v.length||!L||L.prov||v.indexOf(musZone(k))>=0?null:Math.min(L.mv,L.mev);
}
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
  let days=((o&&o.days)||[]).filter(d=>d&&d.slots&&d.slots.length);
  if(!days.length)return{ok:false,why:'empty'};
  const plain=o.run==='plain';
  const written=days.some(d=>d.slots.some(s=>Array.isArray(s.wk)&&s.wk.length));
  if(!plain&&!written)days=prioFresh(days,o.prio);
  const m=newMeso({name:String(o.name||'').trim(),days,plain,
    weeks:o.weeks||rampForecast(days).weeks,
    startRIR:plain?null:o.startRIR,endRIR:plain?null:o.endRIR,
    kind:o.kind||(o.tpl?'library':'custom'),tpl:o.tpl,focus:o.focus,prio:o.prio,orig:o.orig});
  /* o.idle — saved for later: the plan is made and stands in the list, and
     whatever is on stays on. */
  /* A starting volume the lifter's own blocks showed and the lifter accepted
     (learn-obs.js) is where every block begins, however it was started — it
     was applied by "repeat the block" alone (algorithm audit A1, P1-5). A
     plan run without a block has no block start to learn. A program brought
     over with its weeks written out (T50: a slot carries wk) starts as its
     author wrote it: a learned start moves a slot's sets in every week and
     would flatten the author's ramp. */
  /* With priority muscles the learned start is already in the sets (prioFresh, above). */
  if(!plain&&!written&&!prioGrow(m).length)applyLearnedStarts(m);
  if(o.idle){m.active=false;m.run={s:'off',at:stampAt()};ST.mesos.push(m)}
  else activateMeso(m);
  onboard().done=true;
  return{ok:true,meso:m,saved:save()};
}
