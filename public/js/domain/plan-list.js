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

/* A copy of the plan's days from week one, standing next to it, not switched on. */
function planDuplicate(m,name){
  if(!m)return null;
  const c=newMeso({name:name||m.name,days:weekOneDays(m),weeks:m.weeks,startRIR:m.startRIR,endRIR:m.endRIR,
    kind:m.kind,tpl:m.tpl,focus:m.focus,plain:!!m.plain});
  c.active=false;
  ST.mesos.push(c);save();
  return c;
}

/* Out of the list or back into it. A plan put away is not the one on. */
function planArchive(m,on){
  if(!m)return false;
  m.archived=!!on;
  if(on&&m.active)m.active=false;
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
  if(!m.rirs||m.rirs.length<m.weeks)m.rirs=rirSchedule(m.weeks,m.startRIR,m.endRIR);
  m.days.forEach(d=>d.slots.forEach(sl=>{
    if(sl.dl===undefined)sl.dl=sl.ws.length>m.weeks?sl.ws[sl.ws.length-1]:sl.ws[m.weeks-1];
    sl.ws.splice(w-1,0,sl.ws[w-2]);
    sl.ws.length=m.weeks+1;
  }));
  m.rirs.splice(w-1,0,m.rirs[w-2]);
  m.rirs.length=m.weeks+1;
  Object.keys(m.mus||{}).forEach(k=>{const r=m.mus[k]&&m.mus[k].resume;if(r&&r.week>=w)r.week++});
  /* The self-learning reads a block lengthened by a pause as such, not as a
     block that climbed a week longer (learn-obs.js, lrnPauseWeeks). */
  m.pauseWeeks=(Array.isArray(m.pauseWeeks)?m.pauseWeeks:[]).concat([w]);
  m.weeks++;
  return save();
}
