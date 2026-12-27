/* OVERHUMAN — progress by exercise: which movements are moving
   Layer rule: files under domain/ never touch the DOM.

   The list used to hold every movement ever logged — years of an old Hevy
   history ahead of what is trained now — in no particular order. Now:
     current   the movements of the plan that is on, and anything trained in
               the last 4 weeks (the default);
     all       everything ever logged.
   Each is read by liftTrend() (domain/strength.js) — the one answer the
   strength screen, the Analysis card and the weekly report give, so a lift
   never reads up here and down there. A movement still trained is read as of
   today; one left behind for SF_RECENT days, as of its last session (what it
   was doing when it stopped). Sorted rising, no clear change, falling, then
   those with too little evidence to say. e1rm is the newest session's best;
   n the sessions it is read over, tr the reading, why the reason of none. */

const EXP_SESSIONS=6;     /* sessions counted for a movement too new to read */  // @source S76
const EXP_RECENT=28;      /* days that make a movement "current" */  // @source S76

function exProgressList(all,now){
  const day=now?iso(new Date(now)):today();          // the person's own calendar day, not UTC's
  const since=addDays(day,-EXP_RECENT);
  const m=ST.mesos.find(x=>x.active), inPlan={};
  if(m)m.days.forEach(d=>d.slots.forEach(sl=>{inPlan[sl.exId]=1}));
  const last={};
  ST.sessions.forEach(s=>s.entries.forEach(en=>{if(workSets(en).length&&(!last[en.exId]||s.date>last[en.exId]))last[en.exId]=s.date}));
  const rows=Object.keys(last).map(exById).filter(e=>e&&trackHasReps(exTrack(e)))
    .filter(e=>all||inPlan[e.id]||last[e.id]>=since)
    .map(e=>{
      const t=exTrend(e.id,EXP_SESSIONS).filter(x=>x.e1rm>0), lastE=t.length?t[t.length-1].e1rm:0;
      const asOf=last[e.id]>=addDays(day,-SF_RECENT)?day:last[e.id], tr=liftTrend(e.id,asOf);
      /* A movement with no answer says why in the words of the strength screen (r: sfLift, its state and reason):
         sessions or weeks missing, a break, a sore place, or the newest too old. */
      const r=sfLift(e.id,asOf), n=tr?tr.n:r.n, late=!tr&&r.state==='late';
      /* gear: the day the load stepped down as a whole — another stack or attachment
         (liftGear, audit T9) — so a screen can say why the lift is read from there. */
      return{id:e.id,e1rm:lastE,n,d:tr?tr.d:null,dir:tr?tr.state:'new',tr,why:tr?null:r,asOf,last:last[e.id],late,gear:liftGear(e.id,asOf)};
    });
  const rank={up:0,flat:1,down:2,new:3};
  return rows.sort((a,b)=>rank[a.dir]-rank[b.dir]||
    (a.dir==='up'?b.d-a.d:a.dir==='down'?a.d-b.d:(a.last<b.last?1:a.last>b.last?-1:0)));
}
