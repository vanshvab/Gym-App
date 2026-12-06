/* OVERHUMAN — how a week of a plan is lived through
   Layer rule: files under domain/ never touch the DOM.

   Decided with the owner (2026-12-06):
   · Weeks only go forward. RIR and volume climb one week after the other, so
     there is no picking a week by hand and no moving a day into the next week.
   · Inside a week the days go in any order. The app recommends one and the
     lifter may take another.
   · A week ends in one of two ways: every day is done, or the lifter ends it
     with a summary of what was skipped.

   A day is "done" when a session of this plan, this week and this day index
   exists (meso.js, dayDone) — the order they were trained in does not matter. */

const REC_HOURS=48;   /* a muscle trained this recently is still recovering */

/* The moment a session was trained: when it was finished, else its date. */
function sessMs(s){
  if(s&&typeof s.ended==='number'&&isFinite(s.ended))return s.ended;
  const p=String((s&&s.date)||'').split('-');
  return p.length===3?new Date(+p[0],+p[1]-1,+p[2],12).getTime():0;
}
/* The muscles a session trained directly, with at least one work set. */
function sessMuscles(s){
  const out={};
  ((s&&s.entries)||[]).forEach(en=>{
    const ex=exById(en.exId); if(!ex||!workSets(en).length)return;
    ex.pri.forEach(k=>{if(MUS[k])out[k]=1});
  });
  return out;
}
/* Muscles trained directly in the last REC_HOURS, from any plan: a tired
   muscle is tired whichever plan tired it. */
function recentMuscles(now){
  const from=(now||Date.now())-REC_HOURS*3600e3, out={};
  (ST.sessions||[]).forEach(s=>{if(sessMs(s)>=from)Object.assign(out,sessMuscles(s))});
  return out;
}
/* The muscles a plan day trains directly. */
function dayMuscles(m,d){
  const out={};
  ((m.days[d]&&m.days[d].slots)||[]).forEach(sl=>{const ex=exById(sl.exId);if(ex&&exCountsVolume(ex))ex.pri.forEach(k=>{if(MUS[k])out[k]=1})});
  return Object.keys(out);
}
/* The days of week w not done yet, in plan order. */
function openDays(m,w){return m.days.map((d,i)=>i).filter(i=>!dayDone(m,w,i))}

/* The day to train next: among the days still open this week, the one with
   the smallest SHARE of its muscles trained in the last 48 hours; on a tie,
   the first in plan order. A share, not a count: counted, a short day always
   looks the most rested, and with everything tired the app recommended the
   shortest day instead of the next one. -1 when the week has nothing open.
   Returns {day, tired:[muscles of that day still recovering]}. */
function weekRecDay(m,w,now){
  const open=openDays(m,w); if(!open.length)return{day:-1,tired:[]};
  const rec=recentMuscles(now);
  let best=open[0], bestN=Infinity, bestT=[];
  open.forEach(i=>{
    const all=dayMuscles(m,i), tired=all.filter(k=>rec[k]), share=all.length?tired.length/all.length:0;
    if(share<bestN){best=i;bestN=share;bestT=tired}
  });
  return{day:best,tired:bestT};
}
