/* OVERHUMAN — a calendar month, as a report rather than a rolling window.

   domain/stats.js already answers "the last 30 days"; this answers "October",
   which is the one a person tells somebody about and the only one a calendar
   can be drawn for. It reuses that file for everything it can — statsTotals
   for the numbers, volumeOf for the sets — and adds what only a month has:
   its days, how many weeks it spans, the run of weeks with training in them,
   the exercises that carried it, and the records set inside it.

   Layer rule: files under domain/ never touch the DOM. Nothing here writes.

     monthRange(ym)        {ym, from, to, days, weeks, prev:{ym,from,to}}
     monthSummary(ym)      {ym, from, to, cur, prev|null}  — the shape
                           statsSummaryTiles() already draws
     monthDays(ym)         a cell per day: date, sets, workout id
     monthStreak(ym)       weeks in a row with at least one training day
     monthTopEx(ym, n)     the exercises by working sets, most first
     monthPRs(ym)          the records set in the month
     monthWeeks(ym)        how many weeks the month's sets are averaged over */

/* '2026-12' for a date, and the month a date belongs to. */
const ymOf=d=>String(d).slice(0,7);
const ymPrev=ym=>{
  const y=+ym.slice(0,4), m=+ym.slice(5,7);
  return (m>1?y:y-1)+'-'+String(m>1?m-1:12).padStart(2,'0');
};
const ymNext=ym=>{
  const y=+ym.slice(0,4), m=+ym.slice(5,7);
  return (m<12?y:y+1)+'-'+String(m<12?m+1:1).padStart(2,'0');
};
const ymOk=ym=>/^\d{4}-(0[1-9]|1[0-2])$/.test(String(ym||''));

function monthRange(ym){
  ym=ymOk(ym)?ym:ymOf(today());
  const y=+ym.slice(0,4), m=+ym.slice(5,7);
  const last=new Date(y,m,0).getDate();                 // day 0 of the next month
  const from=ym+'-01', to=ym+'-'+String(last).padStart(2,'0');
  const p=ymPrev(ym), pl=new Date(+p.slice(0,4),+p.slice(5,7),0).getDate();
  return{ym:ym,from:from,to:to,days:last,
    weeks:Math.round(last/7*10)/10,
    prev:{ym:p,from:p+'-01',to:p+'-'+String(pl).padStart(2,'0')}};
}
/* A month is four and a bit weeks, and every landmark is a weekly number, so
   a month's sets are divided by this before they are held against one. */
const monthWeeks=ym=>monthRange(ym).days/7;

/* The same shape statsSummary returns, so the shared tiles draw it unchanged.
   The month before is left out when it holds no session at all: "+6 against
   nothing" is the start of the record, not a change. */
function monthSummary(ym){
  const r=monthRange(ym);
  const cur=statsTotals(r.from,r.to), prev=statsTotals(r.prev.from,r.prev.to);
  return{ym:r.ym,per:'month',from:r.from,to:r.to,cur:cur,prev:prev.sessions?prev:null};
}

/* One cell per day of the month, in order, for the calendar. `wd` is the
   weekday with Monday 0, so a screen can place the first cell. */
function monthDays(ym){
  const r=monthRange(ym), out=[];
  for(let i=1;i<=r.days;i++){
    const d=r.ym+'-'+String(i).padStart(2,'0');
    const ss=ST.sessions.filter(s=>s.date===d);
    const sets=countSets(ss), day=ss.filter(sessionCounted)[0]||ss[0]||null;
    out.push({date:d,n:i,wd:(new Date(d+'T12:00:00').getDay()+6)%7,
      sets:sets,trained:!!(sets>0||ss.some(sessionCounted)),id:day?day.id:null});
  }
  return out;
}
/* The longest run of weeks inside the month with at least one training day
   in each. Counting back from the last week instead would report 0 for a
   month that was trained for three weeks and then stopped — true, and
   useless: what a person wants to know is how long they kept it going. A
   week that has not finished yet cannot have been missed, so it is left
   out of the count. */
function monthStreak(ym){
  const r=monthRange(ym), end=r.to<today()?r.to:today();
  let run=0, best=0;
  for(let ws=weekStart(r.from);ws<=weekStart(end);ws=addDays(ws,7)){
    const to=addDays(ws,6);
    if(to>end&&to>today())break;
    run=weekTrained(ws,to<end?to:end)?run+1:0;   // the one rule for a trained week, domain/training.js
    if(run>best)best=run;
  }
  return best;
}

/* What the month was made of: the movements by working sets, with the
   kilograms they carried. Cardio and timed blocks are not hypertrophy
   volume, so they are not in this list (exCountsVolume). */
function monthTopEx(ym,n){
  const r=monthRange(ym), by={};
  statsSessions(r.from,r.to).forEach(function(s){
    (s.entries||[]).forEach(function(en){
      const ex=exById(en.exId);
      if(!ex||!exCountsVolume(ex))return;
      const sets=workSets(en);
      if(!sets.length)return;
      const row=by[en.exId]||(by[en.exId]={id:en.exId,sets:0,kg:0,days:{}});
      row.sets+=sets.length;
      row.days[s.date]=1;
      sets.forEach(function(x){const w=+x.w||0,rp=+x.reps||0;if(w>0&&rp>0)row.kg+=w*rp});
    });
  });
  return Object.keys(by).map(function(k){
    const x=by[k];
    return{id:x.id,sets:x.sets,kg:Math.round(x.kg),days:Object.keys(x.days).length};
  }).sort(function(a,b){return b.sets-a.sets||b.kg-a.kg}).slice(0,n||5);
}

/* The month's records, newest first: a set from this month that is still
   the heaviest ever done at its rep count (isPR, which compares against
   every other session). Said that way on purpose — a set beaten since is
   not a record any more, and a report that still called it one would be
   telling the person something that is no longer true. */
function monthPRs(ym){
  const r=monthRange(ym);
  /* The best the month did, per exercise and rep count… */
  const mine={};
  statsSessions(r.from,r.to).forEach(function(s){
    (s.entries||[]).forEach(function(en){
      workSets(en).forEach(function(x){
        const w=+x.w||0, reps=+x.reps||0;
        if(!(w>0&&reps>0))return;
        const k=en.exId+':'+reps, had=mine[k];
        if(!had||(exAsst(en.exId)?w<had.w:w>had.w)||(w===had.w&&s.date<had.date))
          mine[k]={date:s.date,id:en.exId,w:w,reps:reps};
      });
    });
  });
  /* …against the best anywhere outside it. isPR is per set and excludes
     only the set's own session, so two sets of the same weight in one
     session each reported the other's as a record; a month report wants one
     line per lift and rep count, and only when it really is new. */
  const best={};
  ST.sessions.forEach(function(s){
    const inside=s.date>=r.from&&s.date<=r.to;
    if(inside)return;
    (s.entries||[]).forEach(function(en){
      workSets(en).forEach(function(x){
        const w=+x.w||0, reps=+x.reps||0;
        if(!(w>0&&reps>0))return;
        const k=en.exId+':'+reps;
        if(exAsst(en.exId)?!(best[k]<=w):!(best[k]>=w))best[k]=w;
      });
    });
  });
  /* an assisted movement logs the help: there the record is less help than anywhere outside the month (audit T1) */
  return Object.keys(mine).filter(function(k){const m=mine[k];return exAsst(m.id)?(best[k]==null||m.w<best[k]):m.w>(best[k]||0)})
    .map(function(k){return mine[k]})
    .sort(function(a,b){return a.date<b.date?1:a.date>b.date?-1:(a.id<b.id?-1:1)});
}
