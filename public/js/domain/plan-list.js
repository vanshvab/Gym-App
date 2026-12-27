/* OVERHUMAN — the lifter's plans as a list: which one is on, in what order the
   rest stand, and what can be done to one of them.
   Layer rule: files under domain/ never touch the DOM.

   A plan (a meso record) keeps its own progress: the week it is in and the
   days done are read off the sessions that carry its id (meso.js, mesoWeek).
   So switching to another plan and back needs nothing stored — the same record
   switched on again is exactly where it was left. Starting it over is the
   other, deliberate thing: a new copy from week one (repeatMeso).

   What a plan carries for the list, each stored as a value (CLAUDE.md, State):
     archived   true | false   out of the list, never deleted
     ord        number | null  the lifter's own order among the plans not on */

/* The day a plan was last trained, or the day it was made. */
function planLastUsed(m){
  let d=m.start||'';
  (ST.sessions||[]).forEach(s=>{if(s.mesoId===m.id&&s.date>d)d=s.date});
  return d;
}

/* {active, rest, archived}. The plan that is on comes first and apart. The
   rest: those never put in order by hand first, newest use first (a plan just
   made or just left is the one looked for), then the hand-ordered ones in the
   lifter's order. */
function planList(){
  const live=ST.mesos.filter(m=>!m.archived);
  const active=live.find(m=>m.active)||null;
  const hasOrd=m=>typeof m.ord==='number'&&isFinite(m.ord);
  const rest=live.filter(m=>m!==active).sort((a,b)=>{
    const oa=hasOrd(a), ob=hasOrd(b);
    if(oa!==ob)return oa?1:-1;
    if(oa&&a.ord!==b.ord)return a.ord-b.ord;
    const la=planLastUsed(a), lb=planLastUsed(b);
    if(la!==lb)return la<lb?1:-1;
    return ST.mesos.indexOf(b)-ST.mesos.indexOf(a);              // same day: the one made later first
  });
  const archived=ST.mesos.filter(m=>m.archived).sort((a,b)=>planLastUsed(a)<planLastUsed(b)?1:-1);
  return{active,rest,archived};
}

/* Where a plan stands, for the line under its name: the week it would go on
   from and how many of that week's days are done. */
function planProgress(m){
  const w=mesoWeek(m);
  return{week:w,weeks:m.plain?null:totalWeeks(m),done:m.days.filter((d,i)=>dayDone(m,w,i)).length,days:m.days.length,
    finished:mesoFinished(m)};
}

/* Switch a plan back on where it was left. The one that was on is simply off:
   its sessions keep its place for the day it comes back. */
function planResume(m){
  if(!m)return false;
  if(m.archived)m.archived=false;
  return activateMeso(m);
}

/* How many programs of one's own stand in the list. A finished block and one put away are history, not a place taken:
   the next block of the same program is never asked about. */
const planOwnCount=()=>ST.mesos.filter(m=>m&&!m.archived&&!mesoFinished(m)).length;
/* Whether one more program can be added: the free plan holds a number of them (core/pro.js proLimit; Ivan, 22 Dec:
   «якщо ти маєш… більше ніж 5 програм, ти теж маєш мати ПРО»). It is asked only before a NEW one is begun. What is
   already there, however many, is used, edited, repeated and brought back freely; a program from a file is never
   limited; and nothing is asked while a workout is on. */
function planRoom(){
  const n=proLimit('programmes');
  return n==null||!!ST.draft||planOwnCount()<n;
}

/* A copy of the plan's days from week one, standing next to it, not switched on. */
function planDuplicate(m,name){
  if(!m)return null;
  const c=newMeso({name:name||m.name,days:weekOneDays(m),weeks:m.weeks,startRIR:m.startRIR,endRIR:m.endRIR,
    kind:m.kind,tpl:m.tpl,focus:m.focus,prio:m.prio,plain:!!m.plain,orig:m.orig});
  c.active=false;
  ST.mesos.push(c);save();
  return c;
}

/* Out of the list or back into it. A plan put away is not the one on. */
function planArchive(m,on){
  if(!m)return false;
  m.archived=!!on;
  if(on&&m.active){m.active=false;m.run=runLeft(m)}
  return save();
}

/* Gone for good, after the lifter confirmed. Its sessions stay: they are the
   history of what was trained, and the records and charts read them. A plan
   with a workout open cannot go — the workout would lose its plan mid-set. */
function planDelete(m){
  if(!m)return false;
  if(ST.draft&&ST.draft.mesoId===m.id)return false;
  const i=ST.mesos.indexOf(m); if(i<0)return false;
  ST.mesos.splice(i,1);dropRec('meso',m.id);
  save();
  return true;
}

/* Undo of a delete. The tombstone stays (a delete of it would not travel); the
   programme carries `back`, later than the tombstone, and the merge lets it
   stand (data/sync.js, SYNC_GONE). Two programmes are never on at once. */
function planRestore(m,at){
  if(!m||ST.mesos.some(x=>x.id===m.id))return false;
  m.back=Math.max(Date.now(),(+goneAll()['meso:'+m.id]||0)+1);
  if(m.active&&ST.mesos.some(x=>x.active))m.active=false;
  ST.mesos.splice(at>=0&&at<=ST.mesos.length?at:ST.mesos.length,0,m);
  save();
  return true;
}

/* The lifter's own order of the plans not on: the whole list gets numbers, so
   the order holds when a new plan arrives above it. */
function planReorder(from,to){
  const r=planList().rest;
  if(from<0||from>=r.length||to<0||to>=r.length)return false;
  r.splice(to,0,r.splice(from,1)[0]);
  r.forEach((m,i)=>{m.ord=i});
  return save();
}

/* ---------- coming back after a pause ----------
   A plan switched away from keeps its exact place. Coming back after more
   than PAUSE_DAYS (illness, a holiday), the strength from the last week is
   not all there, so the lifter is asked whether to repeat the last week —
   recommended — or carry on. */
const PAUSE_DAYS=10;
/* Whole days since the plan was last trained; 0 when it never was. */
function planPauseDays(m,now){
  if(!m||!(ST.sessions||[]).some(s=>s.mesoId===m.id))return 0;
  const p=String(planLastUsed(m)).split('-'); if(p.length!==3)return 0;
  return Math.floor(((now||Date.now())-new Date(+p[0],+p[1]-1,+p[2]).getTime())/864e5);
}
/* Is there a last week to repeat? Not in week 1, not in the deload (it is
   easy already), not in a plain plan (it has no climb). */
function planCanRepeatWeek(m){
  if(!m||m.plain||mesoFinished(m))return false;
  const w=mesoWeek(m);
  return w>=2&&!isDeload(m,w);
}
/* Repeat the last week: a copy of week w−1's sets and reserve is put in as
   week w, and the rest of the block moves one week later — the block grows by
   one week, the climb is not skipped. Days already done in week w stay done. */
function planRepeatWeek(m){
  if(!planCanRepeatWeek(m))return false;
  const w=mesoWeek(m);
  plainExtend(m,w);
  planInsertWeek(m,w,w-1);
  return save();
}
/* A copy of week `from` put in as week w; week w and all after it move one week later. */
function planInsertWeek(m,w,from){
  if(!m.rirs||m.rirs.length<m.weeks)m.rirs=rirSchedule(m.weeks,m.startRIR,m.endRIR);
  m.days.forEach(d=>d.slots.forEach(sl=>{
    if(sl.dl===undefined)sl.dl=sl.ws.length>m.weeks?sl.ws[sl.ws.length-1]:sl.ws[m.weeks-1];
    sl.ws.splice(w-1,0,sl.ws[from-1]);
    sl.ws.length=m.weeks+1;
  }));
  m.rirs.splice(w-1,0,m.rirs[from-1]);
  m.rirs.length=m.weeks+1;
  Object.keys(m.mus||{}).forEach(k=>{const r=m.mus[k]&&m.mus[k].resume;if(r&&r.week>=w)r.week++});
  if(m.prio&&m.prio.w>=w)m.prio.w++;                 // the week the priority muscles were given in moved too (plan-prio.js)
  /* What each workout changed in the plan is kept by week (meso.js fxNote): it moves with its week, or deleting that
     workout later would find nothing to take back. */
  Object.keys(m.fx||{}).forEach(k=>{const r=m.fx[k];if(r&&r.cells)r.cells.forEach(c=>{if(c[2]>=w-1)c[2]++})});
  /* The self-learning reads a block lengthened by a pause as such, not as a
     block that climbed a week longer (learn-obs.js, lrnPauseWeeks). */
  m.pauseWeeks=(Array.isArray(m.pauseWeeks)?m.pauseWeeks:[]).concat([w]);
  m.weeks++;
}

/* ---------- the length of a block ----------
   How many weeks of accumulation before the deload: 3 to 8, chosen when the
   plan starts and changeable while it runs, never below the week the lifter
   is in (weeks trained keep their RIR; the rest is recomputed). RP runs 4–6
   weeks of accumulation for most; a newer lifter recovers between sessions
   faster and can climb longer, an advanced one meets fatigue sooner.
   (RP, "Mesocycle progression" help article and The Renaissance Diet / Scientific
   Principles of Hypertrophy Training: MEV to MRV over a mesocycle, usually
   4–6 weeks, then a deload.)

   The recommendation, strongest first:
     learned   the length the lifter's own blocks showed and the lifter
               accepted (meso.js learnedWeeks, from the self-learning)
     level     from the block draft's answer: new 6, intermediate 5, advanced 4
     forecast  when no level was given: how many weeks the plan's own sets
               take to reach MAV (meso.js rampForecast)
   The lifter's own choice always stands over all three; the deload can still
   come earlier when fatigue piles up (the engine's own signal). */
const BLOCK_MIN=3, BLOCK_MAX=8;
const LEVEL_WEEKS={new:6,mid:5,adv:4};
/* The level is the one given (a draft passes its own), else the lifter's
   answer on the draft screen (ST.draftIn.level), else the first run's
   (profile.level.strength). It read ST.planDraft.level, a field nothing
   writes, so the level never applied (algorithm audit A1, P1-4). */
function blockWeeksLevel(){
  const d=ST.draftIn&&ST.draftIn.level, p=ST.profile&&ST.profile.level&&ST.profile.level.strength;
  return LEVEL_WEEKS[d]?d:LEVEL_WEEKS[p]?p:null;
}
function blockWeeksRec(days,level){
  const own=learnedWeeks(); if(own)return{weeks:own,why:'learned'};
  const lv=LEVEL_WEEKS[level]?level:blockWeeksLevel();
  if(LEVEL_WEEKS[lv])return{weeks:LEVEL_WEEKS[lv],why:'level'};
  return{weeks:clamp(rampForecast(days||[]).weeks,BLOCK_MIN,BLOCK_MAX),why:'forecast'};
}
/* A running block's length can change until its deload starts. */
function blockCanResize(m){return !!m&&!m.plain&&!mesoFinished(m)&&!isDeload(m,mesoWeek(m))}
/* The week in progress counts as kept once a day of it is logged. */
function blockKept(m){
  const w=mesoWeek(m), started=ST.sessions.some(s=>s.mesoId===m.id&&s.week===w);
  return w-1+(started?1:0);
}
function blockWeeksMin(m){return Math.max(BLOCK_MIN,blockKept(m),1)}
/* The RIR of every accumulation week for a length of n: the weeks already
   kept as they were, the rest from the schedule for n weeks, never above the
   week before it (RIR only comes down inside a block). */
function blockRirsFor(m,n){
  const old=(m.rirs&&m.rirs.length>=m.weeks)?m.rirs:rirSchedule(m.weeks,m.startRIR,m.endRIR);
  const fresh=rirSchedule(n,m.startRIR,m.endRIR), keep=old.slice(0,Math.min(blockKept(m),n));
  const out=keep.slice(); let last=keep.length?keep[keep.length-1]:Infinity;
  for(let i=keep.length;i<n;i++){const v=Math.min(fresh[i],last);out.push(v);last=v}
  return out;
}
/* Change a running block to n accumulation weeks. A new week takes the sets
   of the week before it (the progression adds from there); a shortened block
   drops weeks not yet trained. The deload's sets stay. */
function blockSetWeeks(m,n){
  if(!blockCanResize(m))return false;
  n=clamp(Math.round(+n)||0,blockWeeksMin(m),BLOCK_MAX);
  if(n===m.weeks)return false;
  m.rirs=blockRirsFor(m,n);
  m.days.forEach(d=>d.slots.forEach(sl=>{
    if(sl.dl===undefined)sl.dl=sl.ws.length>m.weeks?sl.ws[sl.ws.length-1]:sl.ws[m.weeks-1];
    const ws=sl.ws.slice(0,m.weeks);
    while(ws.length<n)ws.push(ws[ws.length-1]);
    ws.length=n; sl.ws=ws;
  }));
  Object.keys(m.mus||{}).forEach(k=>{const r=m.mus[k]&&m.mus[k].resume;if(r&&r.week>n)r.week=n});
  m.weeks=n;
  return save();
}

/* ---------- workouts done without a plan ----------
   An empty workout, once done, was a line in History and nothing else (a tester, 21 Dec: «Порожнє тренування не
   зберігається в тренуваннях. Лише в історії»). It is a workout of the person's own, so it stands in "My programs"
   to be done again or made a programme. Read off the history itself: every one done before this is there too, and
   nothing is stored twice. The same movements done again are the same workout: its newest one stands for all.
   Deleting it in History takes it from here as well.
   -> [{s:<the newest session>, n:<times done>, ex:[ids]}], newest first */
function freeWorkouts(){
  const by={}, out=[];
  (ST.sessions||[]).filter(s=>s&&!s.mesoId&&s.title&&s.title.empty)
    .sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:(b.started||0)-(a.started||0))
    .forEach(s=>{
      const ex=(s.entries||[]).filter(e=>exById(e.exId)&&(e.sets||[]).length).map(e=>e.exId); if(!ex.length)return;
      const k=ex.slice().sort().join('|');
      if(by[k]){by[k].n++;return}
      out.push(by[k]={s:s,n:1,ex:ex});
    });
  return out;
}
/* Its movements as one day of a programme: the working sets that were done, the catalogue's repetition range. */
function freeWorkoutDay(s,name){
  return{name:name,slots:(s.entries||[]).filter(e=>exById(e.exId)&&(e.sets||[]).length).map(e=>{
    const rr=repRange(exById(e.exId));
    return{exId:e.exId,sets:clamp(workSets(e).length||1,1,SLOT_MAX),repLow:rr[0],repHigh:rr[1],note:e.note||'',rest:e.rest>0?e.rest:null};
  })};
}
/* The days of a block as they stand in the week it is in, for going on without the block: a deload week's halved
   sets are not where the person trains, so from it the last working week is taken. */
function planDaysNow(m){
  const w=clamp(mesoWeek(m),1,m.weeks);
  return m.days.map((d,di)=>({name:d.name,slots:d.slots.map((sl,si)=>({exId:sl.exId,sets:plannedSets(m,di,si,w),
    repLow:sl.repLow,repHigh:sl.repHigh,note:sl.note,rest:sl.rest,ss:sl.ss,startW:sl.startW,tech:sl.tech,...(sl.pa?{pa:1}:{})})).filter(s=>s.sets>0)}));
}
