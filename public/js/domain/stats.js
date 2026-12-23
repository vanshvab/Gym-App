/* OVERHUMAN — statistics: a period's totals, the body by day, sets per
   muscle over time. Plain numbers for the Statistics screen and for anything
   else that reports on a stretch of time (the monthly report, a radar).

   Layer rule: files under domain/ and core/ never touch the DOM.

   Shared API (other screens build on these — keep the shapes):
     STATS_PER                      the periods, in the order they are offered
     statsRange(per, asOf?)         {per, from, to, prev:{from,to}|null}
     statsTotals(from, to)          {workouts, minutes, volume, sets, sessions}
     statsSummary(per, asOf?)       {per, from, to, cur, prev|null}
     statsDelta(cur, prev, key)     {d, dir:'up'|'down'|'same'} or null
     statsDayVol(date)              {dir, ind} for one day
     statsWeekView(ws, day?)        the body for a week, or one day of it
     statsSeries(muscles, per, step, asOf?)   buckets of direct sets per muscle

   What counts, and why:
     workouts  sessions that are training days (sessionCounted: an imported
               fragment of one or two sets is not a day)
     minutes   the recorded duration of those sessions
     volume    kilograms lifted in working sets: weight × reps, warm-ups out
               (the number Hevy calls volume, so an imported history matches)
     sets      working sets (countSets) — every one, fragments included,
               because they were really done                                */

const STATS_PER=['d30','m3','y1','all'];
const STATS_DAYS={d30:30,m3:91,y1:365};
const STATS_STEP=['w','m'];
const STATS_MAX_MUS=4;

const statsPerOk=p=>STATS_PER.indexOf(p)>=0;

/* How far back the statistics may be looked at, as the first day shown, or null: all of it. The free plan sees the last
   3 months (core/pro.js proLimit; Ivan, 22 Dec: «до 3 місяців в тебе може бути, статистика без нього. Але річні і
   місячні зводки повинні бути»). A limit of the view alone: recaps, the weekly report, export and import never ask it. */
function statsSince(){
  const n=proLimit('statsMonths');
  return n==null?null:addDays(today(),-31*n);   // a month at its longest, so three months are never a day short
}
/* Whether a view that begins `days` days ago (counted with today) is open; days null = from the first session. */
function statsOpen(days){
  const s=statsSince();
  return s==null||(days!=null&&addDays(today(),-(days-1))>=s);
}

/* The period ending on asOf (today by default), and the same length before
   it. "All time" starts at the first session and has nothing before it. */
function statsRange(per,asOf){
  per=statsPerOk(per)?per:'d30';
  const to=asOf||today();
  if(per==='all'){
    const first=ST.sessions.reduce((a,s)=>s.date&&s.date<a?s.date:a,to);
    return{per:per,from:first,to:to,prev:null};
  }
  const n=STATS_DAYS[per], from=addDays(to,-(n-1));
  return{per:per,from:from,to:to,prev:{from:addDays(from,-n),to:addDays(from,-1)}};
}

const statsSessions=(from,to)=>ST.sessions.filter(s=>s.date>=from&&s.date<=to);

function statsTotals(from,to){
  const ss=statsSessions(from,to), days=ss.filter(sessionCounted);
  let volume=0;
  ss.forEach(s=>(s.entries||[]).forEach(en=>workSets(en).forEach(x=>{
    const w=+x.w||0, r=+x.reps||0; if(w>0&&r>0)volume+=w*r;
  })));
  return{workouts:days.length,
    minutes:sum(days.map(s=>+s.durationMin>0?+s.durationMin:0)),
    volume:Math.round(volume),sets:countSets(ss),sessions:ss.length};
}

/* The totals of the period and of the one before. The one before is null
   when it holds no session at all: "+6 against nothing" is not a change,
   it is the start of the record. */
function statsSummary(per,asOf){
  const r=statsRange(per,asOf), cur=statsTotals(r.from,r.to);
  const prev=r.prev?statsTotals(r.prev.from,r.prev.to):null;
  return{per:r.per,from:r.from,to:r.to,cur:cur,prev:prev&&prev.sessions?prev:null};
}

function statsDelta(cur,prev,key){
  if(!cur||!prev||!isFinite(cur[key])||!isFinite(prev[key]))return null;
  const d=cur[key]-prev[key];
  return{d:d,dir:d>0?'up':(d<0?'down':'same')};
}

/* ---------- the body, by day ---------- */
function statsDayVol(date){
  return volumeOf(ST.sessions.filter(s=>s.date===date));
}
/* A week (Monday ws) as the body map draws it, or one day of it. The
   colour is always the WEEK's: a muscle is toned by where its week stands
   against its own MEV/MAV/MRV, because a landmark is a weekly number — a
   single day's 4 sets of biceps are neither under MEV nor in the zone.
   With a day picked, only the muscles trained that day are lit; the table
   gives that day's sets beside the week's.
   Returns {ws, day, days:[{date, sets}], rows:[{m, day, week, ind, st}],
            zero:[m…], tone:{m: band}} */
function statsWeekView(ws,day){
  const end=addDays(ws,6), wk=volumeOf(statsSessions(ws,end));
  /* The week's status is volZone, as on the zones card (the volume review,
     Ivan 14-15 Dec): `hip` decides the glutes' MEV for that week. */
  const hip=hipDriveIn(statsSessions(ws,end));
  const dv=day?statsDayVol(day):null;
  const days=[];
  for(let i=0;i<7;i++){const d=addDays(ws,i);days.push({date:d,sets:countSets(ST.sessions.filter(s=>s.date===d))})}
  const keys=Object.keys(MUS).filter(k=>!MUS[k].opt||wk.dir[k]||wk.ind[k]);
  const rows=[], zero=[], tone={};
  keys.forEach(k=>{
    const w=wk.dir[k]||0, i=wk.ind[k]||0, dd=dv?(dv.dir[k]||0):null;
    const lit=dv?(dd>0||(dv.ind[k]||0)>0):(w>0||i>0);
    if(lit){
      const b=w>0?bodyBand(k,w):null;
      tone[k]=b?b.k:'sec';
    }
    const shown=dv?dd:w;
    if(shown>0||(!dv&&i>0))rows.push({m:k,day:dd,week:w,ind:i,st:volZone(k,w,i,hip)});
    else zero.push(k);
  });
  rows.sort((a,b)=>(b.day||0)-(a.day||0)||b.week-a.week||a.m.localeCompare(b.m));
  return{ws:ws,day:day||null,days:days,rows:rows,zero:zero,tone:tone};
}

/* ---------- sets per muscle over time ---------- */
/* Buckets of the period, a week (Monday) or a calendar month each. A bucket
   that is over and holds no training day is a GAP (null), not a zero: the
   lifter did not train, nothing was measured. A bucket with training but
   none for the muscle is a real 0. The bucket that holds asOf is `partial`
   — its number is still growing; with no training in it yet it is a gap
   too, not a fall to zero. */
function statsBuckets(per,step,asOf){
  const r=statsRange(per,asOf), out=[];
  if(step==='m'){
    let d=new Date(r.from+'T00:00:00'); d=new Date(d.getFullYear(),d.getMonth(),1);
    while(iso(d)<=r.to){
      const a=iso(d), nx=new Date(d.getFullYear(),d.getMonth()+1,1), b=addDays(iso(nx),-1);
      out.push({from:a,to:b,partial:b>=r.to});
      d=nx;
    }
  }else{
    for(let ws=weekStart(r.from);ws<=r.to;ws=addDays(ws,7))out.push({from:ws,to:addDays(ws,6),partial:addDays(ws,6)>=r.to});
  }
  return{range:r,buckets:out};
}
function statsSeries(muscles,per,step,asOf){
  step=STATS_STEP.indexOf(step)>=0?step:'w';
  const B=statsBuckets(per,step,asOf), ms=(muscles||[]).filter(k=>MUS[k]).slice(0,STATS_MAX_MUS);
  const buckets=B.buckets.map(b=>{
    const ss=statsSessions(b.from,b.to), trained=ss.some(sessionCounted)||countSets(ss)>0;
    const v=volumeOf(ss).dir, val={};
    ms.forEach(k=>val[k]=trained?(v[k]||0):null);
    return{from:b.from,to:b.to,partial:b.partial,val:val};
  });
  return{per:B.range.per,step:step,from:B.range.from,to:B.range.to,muscles:ms,buckets:buckets};
}

/* ---------- one line of conclusion each, only when the data backs it ---------- */
/* The period against the one before: what moved most, in workouts first —
   a session missed costs more growth than a set. null when there is
   nothing before to compare with. */
function statsSummaryNote(s){
  if(!s||!s.prev||!s.cur.workouts)return null;
  const dw=s.cur.workouts-s.prev.workouts, ds=s.cur.sets-s.prev.sets;
  if(dw<0)return{k:'stats.noteFewer',p:{n:-dw}};
  if(dw>0)return{k:'stats.noteMore',p:{n:dw}};
  if(ds<0)return{k:'stats.noteFewerSets',p:{n:-ds}};
  if(ds>0)return{k:'stats.noteMoreSets',p:{n:ds}};
  return{k:'stats.noteSame'};
}
/* The week on the body: how many trained muscles sit in the growth zone
   (MEV to MRV), how many under it. Silent with nothing trained.
   A week still going is said as "so far": over MRV is true the moment it
   happens, but under MEV is only true of a week that is over — on a Tuesday
   with half the plan still to train it is not a finding (the screen opens on
   this week; audit A4, 11 Dec). The coach's no-plan rule says the same. */
function statsWeekNote(v){
  const hit=v.rows.filter(r=>r.week>0);
  if(!hit.length)return null;
  const zone=hit.filter(r=>r.st==='prod'||r.st==='over').length, low=hit.filter(r=>r.st==='below'||r.st==='low'||r.st==='slow').length,
    hi=hit.filter(r=>r.st==='above').length;
  if(addDays(v.ws,6)>=today())return{k:'stats.noteWeekSoFar',p:{n:zone,of:hit.length,hi:hi}};
  return{k:'stats.noteWeek',p:{n:zone,of:hit.length,low:low,hi:hi}};
}
/* One muscle over time: the mean of its last four FINISHED weeks against
   MEV–MRV. Needs those four weeks all trained; less is silence. */
function statsSeriesNote(s){
  if(!s||s.step!=='w'||s.muscles.length!==1)return null;
  const k=s.muscles[0], L=lm(k); if(!L)return null;
  /* The four weeks just finished, every one of them trained: a gap among
     them means the mean would describe weeks months apart. */
  const done=s.buckets.filter(b=>!b.partial).slice(-4);
  if(done.length<4||done.some(b=>b.val[k]==null))return null;
  const mean=Math.round(sum(done.map(b=>b.val[k]))/4*10)/10;
  const h=holdSets(ST.mesos.find(x=>x.active),k);   // held while the priority muscles grow: not "add sets"
  if(h!=null&&mean>=h&&mean<L.mev)return{k:'prio.advHeld',p:{}};
  /* under MEV because the sets were easy (S230): harder ones, not more, as the volume card says */
  const all=mean<L.mev?Math.round(sum(done.map(b=>volumeOf(statsSessions(b.from,b.to),true).dir[k]||0))/4*10)/10:0;
  if(all-mean>=1)return{k:'stats.noteEasy',p:{v:mean,all:all,mev:L.mev}};
  const key=mean<L.mev?'stats.noteUnder':(mean>L.mrv?'stats.noteOver':'stats.noteIn');
  return{k:key,p:{v:mean,mev:L.mev,mrv:L.mrv}};
}
