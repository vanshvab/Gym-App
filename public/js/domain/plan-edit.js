/* OVERHUMAN — editing a plan that is already running
   A plan grows the way it is used: one day written before the gym, the next
   one at home after it, a movement swapped when a machine is taken. Every
   change here is made to the plan in place. The week the lifter is in, the
   reserve ramp, the per-muscle state and the history all stay; nothing is
   rebuilt and no second plan appears beside the first.

   Days are referenced by position: a session stores `dayIdx`, and so does a
   muscle's `resume` (meso.js). Moving or removing a day therefore renumbers
   both, and a session of a day that is removed keeps its record (its name is
   in `dayName`) with no day of the plan behind it (dayIdx -1).

   A movement added to a running plan counts from the week the lifter is in:
   weeks already behind them show none of it, because it was not there — the
   same rule applyRoutineChanges (session.js) uses for a movement added in the
   gym.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/
const PLAN_DAY_MAX=7;

/* Sessions, muscle state and a live workout follow the days. `map[i]` is the
   new index of old day i, or -1 when that day is gone. */
function planRemap(m,map){
  (ST.sessions||[]).forEach(s=>{
    if(s.mesoId!==m.id||!(s.dayIdx>=0))return;
    const n=map[s.dayIdx]; s.dayIdx=n==null?s.dayIdx:n;
  });
  const d=ST.draft;
  if(d&&d.mesoId===m.id&&d.dayIdx>=0&&map[d.dayIdx]!=null)d.dayIdx=map[d.dayIdx];
  /* A week ended by hand remembers its skipped days and the sets it held
     back by day (domain/week-flow.js): those follow the days too. */
  Object.keys(m.skip||{}).forEach(w=>{
    const S=m.skip[w]; if(!S)return;
    S.days=(S.days||[]).map(d=>map[d]==null?d:map[d]).filter(d=>d>=0);
    const prev={};
    Object.keys(S.prev||{}).forEach(k=>{const p=k.split('.'),n=map[+p[0]]==null?+p[0]:map[+p[0]];if(n>=0)prev[n+'.'+p[1]]=S.prev[k]});
    S.prev=prev;
  });
  Object.keys(m.mus||{}).forEach(k=>{
    const r=m.mus[k]&&m.mus[k].resume;
    if(!r||r.day==null)return;
    const n=map[r.day];
    if(n===-1)m.mus[k].resume=null;else if(n!=null)r.day=n;
  });
}

/* The sets a week ended by hand held back are kept by day and place in the day (week-flow.js): they follow the movement,
   or opening that week again would give them to its neighbour. to(d,s): the new [day, place], null when it is gone. */
function planSlotRemap(m,to){
  Object.keys(m.skip||{}).forEach(w=>{
    const S=m.skip[w]; if(!S||!S.prev)return;
    const p={}; Object.keys(S.prev).forEach(k=>{const a=k.split('.'),n=to(+a[0],+a[1]);if(n)p[n.join('.')]=S.prev[k]});
    S.prev=p;
  });
}

/* The sets a new movement starts with: three, as everywhere else, from the
   week the lifter is in. A block keeps a value per week; earlier weeks get
   none. */
function planNewSlot(m,exId,o){
  o=o||{};
  const tk=exTrack(exById(exId)), rr=repRange(exById(exId)), ts=trackSlot(tk);
  /* One block of time is one block, every week, deload included: a warm-up
     cannot be progressed by adding a set to it or halved on a deload. */
  const n=trackHasSets(tk)?clamp(Math.round(o.sets)||(ts?ts.sets:3),1,SLOT_MAX):1;
  const w=Math.min(mesoWeek(m),m.weeks);
  return{exId,repLow:o.repLow||rr[0],repHigh:o.repHigh||rr[1],note:o.note||'',
    rest:o.rest>0?o.rest:null,
    ws:Array.from({length:m.weeks},(_,j)=>trackHasSets(tk)?(j+1>=w?n:0):1),
    dl:trackHasSets(tk)?Math.max(1,Math.round(n/2)):1,...(ts?{sec:o.sec||ts.sec}:{})};
}

function planRename(m,name){name=String(name||'').trim();if(!name)return false;m.name=name.slice(0,60);return save()}

/* A new, empty day at the end. It is a day of the plan from now on: the week
   it lands in waits for it, and the training screen offers to fill it or to
   start it and write it as it is trained. */
/* Which week the day joins. Weeks that are behind the lifter stay behind:
   a day added now does not drag the plan back into a week finished a while
   ago. The one exception is the week trained in the last few days — the
   case of writing day two the evening after day one — which opens again so
   the new day is trained in it. */
function planAddDay(m,name){
  if(!m||m.days.length>=PLAN_DAY_MAX)return -1;
  const cur=mesoWeek(m), lt=lastTrained(m);
  const last=(ST.sessions||[]).filter(s=>s.mesoId===m.id).reduce((a,s)=>s.date>a?s.date:a,'');
  const fresh=!!last&&last>=addDays(today(),-6);
  m.closed=m.closed||{};
  for(let w=1;w<cur;w++)if(!(fresh&&w===lt))m.closed[w]=1;
  m.days.push({name:String(name||'').trim()||('День '+(m.days.length+1)),slots:[]});
  save();
  return m.days.length-1;
}
function planRenameDay(m,di,name){
  const d=m&&m.days[di]; name=String(name||'').trim(); if(!d||!name)return false;
  d.name=name.slice(0,40);return save();
}
function planMoveDay(m,di,to){
  const n=m.days.length; if(di<0||di>=n||to<0||to>=n||di===to)return false;
  const order=m.days.map((_,i)=>i);
  order.splice(to,0,order.splice(di,1)[0]);           // order[new] = old
  const map={}; order.forEach((old,nw)=>{map[old]=nw});
  m.days=order.map(i=>m.days[i]);
  planRemap(m,map);
  return save();
}
/* The last day cannot go: a plan with no days is not a plan. */
function planDropDay(m,di){
  const n=m.days.length; if(n<=1||di<0||di>=n)return false;
  const map={}; for(let i=0;i<n;i++)map[i]=i<di?i:i===di?-1:i-1;
  m.days.splice(di,1);
  planRemap(m,map);
  return save();
}

function planAddSlot(m,di,exId,o){
  const d=m&&m.days[di]; if(!d||!exById(exId))return -1;
  d.slots.push(planNewSlot(m,exId,o));save();
  return d.slots.length-1;
}
function planDropSlot(m,di,si){
  const d=m&&m.days[di]; if(!d||!d.slots[si])return false;
  d.slots.splice(si,1);planSlotRemap(m,(d,s)=>d!==di||s<si?[d,s]:s===si?null:[d,s-1]);return save();
}
function planMoveSlot(m,di,si,to){
  const d=m&&m.days[di]; if(!d)return false;
  const n=d.slots.length; if(si<0||si>=n||to<0||to>=n||si===to)return false;
  d.slots.splice(to,0,d.slots.splice(si,1)[0]);
  planSlotRemap(m,(d,s)=>d!==di?[d,s]:s===si?[d,to]:[d,s-(s>si?1:0)+(s-(s>si?1:0)>=to?1:0)]);
  return save();
}
/* A movement goes to another day whole: its sets of every week, reps, rest and note. The superset it stood in stays
   behind with its day, and one added for a priority muscle (plan-prio.js) belongs to its own day: here it is an
   ordinary movement, as in a copied day. */
function planSlotToDay(m,di,si,to){
  const a=m&&m.days[di], b=m&&m.days[to]; if(!a||!b||di===to||!a.slots[si])return -1;
  const sl=a.slots.splice(si,1)[0], at=b.slots.length; delete sl.ss; delete sl.pa;
  b.slots.push(sl);
  planSlotRemap(m,(d,s)=>d!==di||s<si?[d,s]:s===si?[to,at]:[d,s-1]);
  save();return at;
}
/* The day's movements put back as they were before one was taken out: `was` is a copy made before (planSlotsCopy). */
const planSlotsCopy=(m,di)=>JSON.parse(JSON.stringify(m.days[di].slots));
function planSlotsBack(m,di,was){
  const d=m&&m.days[di]; if(!d||!Array.isArray(was))return false;
  d.slots=was;return save();
}
/* The same movements and settings as a new last day (Ivan, 23 Dec). Weeks behind the lifter get no sets, as for any
   day added now; a movement added for a priority muscle belongs to its own day and is an ordinary one here. */
function planCopyDay(m,di,name){
  const src=m&&m.days[di]; if(!src)return -1;
  const slots=JSON.parse(JSON.stringify(src.slots)), w=Math.min(mesoWeek(m),m.weeks);
  const at=planAddDay(m,name); if(at<0)return -1;
  slots.forEach(s=>{s.ws=(s.ws||[]).map((n,j)=>j+1>=w?n:0);delete s.pa});
  m.days[at].slots=slots;save();
  return at;
}
/* What was done last time on this day, by the workout's own rule (lastPerf): {date, sets}, or null. A workout that is
   going on now is not it. */
function planLast(m,di,si){
  const sl=m.days[di].slots[si], p=sl&&lastPerf(sl.exId,ST.draft&&ST.draft.id,{mesoId:m.id,dayIdx:di});
  const sets=p?workSets(p.entry):[];
  return sets.length?{date:p.date,sets:sets}:null;
}
/* A swap keeps the sets and their ramp: the slot is the same place in the
   day with another movement in it. The rep range follows the new movement
   unless the lifter had set their own. */
function planSwapSlot(m,di,si,exId){
  const sl=m&&m.days[di]&&m.days[di].slots[si]; if(!sl||!exById(exId))return false;
  const old=repRange(exById(sl.exId)), mine=!(sl.repLow===old[0]&&sl.repHigh===old[1]);
  /* the starting weight brought with the old movement is not this one's:
     written as a value, so the other device takes it too */
  if(sl.exId!==exId&&sl.startW)sl.startW=0;
  if(sl.exId!==exId){sl.exId=exId;finisherSwapped(sl)}
  if(!mine){const rr=repRange(exById(exId));sl.repLow=rr[0];sl.repHigh=rr[1]}
  return save();
}
function planSetReps(m,di,si,lo,hi){
  const sl=m&&m.days[di]&&m.days[di].slots[si]; if(!sl)return false;
  lo=clamp(Math.round(lo)||1,1,50);hi=clamp(Math.round(hi)||lo,1,50);
  if(hi<lo){const t=hi;hi=lo;lo=t}
  sl.repLow=lo;sl.repHigh=hi;return save();
}
/* How long one set of a hold or a cardio slot lasts, in seconds. */
function planSetDur(m,di,si,sec){
  const sl=m&&m.days[di]&&m.days[di].slots[si]; if(!sl)return false;
  sl.sec=clamp(Math.round(sec)||0,5,6*3600);return save();
}
function planSetRest(m,di,si,sec){
  const sl=m&&m.days[di]&&m.days[di].slots[si]; if(!sl)return false;
  sl.rest=clamp(Math.round(sec/15)*15,0,600);return save();
}
function planSetNote(m,di,si,note){
  const sl=m&&m.days[di]&&m.days[di].slots[si]; if(!sl)return false;
  sl.note=String(note||'').slice(0,300);return save();
}

/* ---------- a movement's set types in the plan (Ivan, 28 Dec: «налаштування суперсетів, розминочних … має бути повне
   налаштування») ----------
   Warm-up sets: sl.wu is how many the lifter asked for, 0 included; while it has never been set (null) the app decides
   by its own rule (domain/warmup.js: the first heavy lift of a muscle, when Settings has them on). The ramp's weights
   are always the app's: a plan has no working weight to take percentages of. */
/* The warm-up rows this slot will get, as reps: what the lifter set, else what the app's rule would add. */
function planWarmReps(m,di,si){
  const d=m&&m.days[di], sl=d&&d.slots[si]; if(!sl)return[];
  const ex=exById(sl.exId), last=planLast(m,di,si), W=+(sl.startW||(last&&last.sets[0]&&last.sets[0].w)||0);
  const steps=(W>=WARM_HEAVY_KG?WARM_STEPS_HEAVY:WARM_STEPS_LIGHT).map(s=>s[1]);
  if(typeof sl.wu==='number')return warmRepsFor(sl.wu,steps);
  if(!autoWarmOn()||!warmupTargets(d.slots).includes(si))return[];
  return W>0?warmupRamp(W,ex).map(r=>r.reps):steps;
}
/* n warm-up rows from the ramp's steps: the last ones when fewer (the heaviest are the ones that prepare), the first
   repeated when more. */
function warmRepsFor(n,steps){
  const out=steps.slice(Math.max(0,steps.length-n));
  while(out.length<n)out.unshift(steps[0]);
  return out;
}
const planWarmOwn=(m,di,si)=>{const sl=m&&m.days[di]&&m.days[di].slots[si];return!!sl&&typeof sl.wu==='number'};
function planSetWarm(m,di,si,n){
  const sl=m&&m.days[di]&&m.days[di].slots[si]; if(!sl)return false;
  sl.wu=n==null?null:clamp(Math.round(n),0,SLOT_MAX);
  return save();
}
/* The finisher of a movement: to failure, drop set or myo-reps on its last set or on every set, or none (null, never deleted). */
function planSetTech(m,di,si,kind,scope){
  const sl=m&&m.days[di]&&m.days[di].slots[si]; if(!sl)return false;
  sl.tech=kind&&(MINI_TECH[kind]||kind==='fail')&&finisherFits(kind,sl.exId)?{kind:kind,scope:scope==='all'?'all':'last'}:null;
  return save();
}
/* Supersets: movements of one day that share sl.ss go one after another without rest. A pair is brought next to each
   other, since a superset is only read from neighbours (ssPattern, session.js). Leaving writes null. */
function planSsPair(m,di,si,sj){
  const d=m&&m.days[di]; if(!d||!d.slots[si]||!d.slots[sj]||si===sj)return false;
  const g=d.slots[sj].ss||d.slots[si].ss||('s'+uid().slice(0,6));
  d.slots[si].ss=g;d.slots[sj].ss=g;
  /* the group stands together: every member after the first one moved up behind it */
  let at=d.slots.findIndex(s=>s.ss===g);
  for(let i=at+1;i<d.slots.length;i++)if(d.slots[i].ss===g){if(i!==at+1)planMoveSlot(m,di,i,at+1);at++}
  return save();
}
function planSsLeave(m,di,si){
  const d=m&&m.days[di], sl=d&&d.slots[si]; if(!sl||!sl.ss)return false;
  const g=sl.ss; sl.ss=null;
  const left=d.slots.filter(s=>s.ss===g);
  if(left.length===1)left[0].ss=null;   // a superset of one is no superset
  return save();
}
