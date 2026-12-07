/* OVERHUMAN — progress by exercise: which movements are moving
   Layer rule: files under domain/ never touch the DOM.

   The list used to hold every movement ever logged — years of an old Hevy
   history ahead of what is trained now — in no particular order. Now:
     current   the movements of the plan that is on, and anything trained in
               the last 4 weeks (the default);
     all       everything ever logged.
   Each is read over its last 6 sessions as the change of its best estimated
   1RM (Epley, meso.js e1rm) from the first to the last of them, and sorted:
   rising, holding, falling, then those with too few sessions to say. */

const EXP_SESSIONS=6;     /* sessions a trend is read over */
const EXP_RECENT=28;      /* days that make a movement "current" */
const EXP_FLAT=1;         /* ±% that still counts as holding */

function exProgressList(all,now){
  const day=now?new Date(now).toISOString().slice(0,10):today();
  const since=addDays(day,-EXP_RECENT);
  const m=ST.mesos.find(x=>x.active), inPlan={};
  if(m)m.days.forEach(d=>d.slots.forEach(sl=>{inPlan[sl.exId]=1}));
  const last={};
  ST.sessions.forEach(s=>s.entries.forEach(en=>{if(workSets(en).length&&(!last[en.exId]||s.date>last[en.exId]))last[en.exId]=s.date}));
  const rows=Object.keys(last).map(exById).filter(e=>e&&trackHasReps(exTrack(e)))
    .filter(e=>all||inPlan[e.id]||last[e.id]>=since)
    .map(e=>{
      const t=exTrend(e.id,EXP_SESSIONS).filter(x=>x.e1rm>0);
      const first=t[0]?t[0].e1rm:0, lastE=t.length?t[t.length-1].e1rm:0;
      const d=t.length>=2&&first>0?(lastE-first)/first*100:null;
      const dir=d==null?'new':d>EXP_FLAT?'up':d<-EXP_FLAT?'down':'flat';
      return{id:e.id,e1rm:lastE,n:t.length,d,dir,last:last[e.id]};
    });
  const rank={up:0,flat:1,down:2,new:3};
  return rows.sort((a,b)=>rank[a.dir]-rank[b.dir]||
    (a.dir==='up'?b.d-a.d:a.dir==='down'?a.d-b.d:(a.last<b.last?1:a.last>b.last?-1:0)));
}
