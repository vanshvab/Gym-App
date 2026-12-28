/* OVERHUMAN — my strength: what a lift stands at today, how it has moved, and the next round weight
   The screen: ui/screen-strength.js. Nothing here looks ahead (25 Dec 2026): on a real year of training a guess of the
   weight weeks later was too often wrong, so the figures say only what the sessions already show.

   Nothing here measures strength a second time. "Now" is the estimate the exercise page shows (liftBests, S16); the
   points are the exercise chart's own (exE1, exE1Pick); the sessions that count are liftStep's (liftRows: no deload
   week, no first days back after a pause, no lighter day, no first week of a block, no change of machine).

   Through those points goes a robust line (the median of the slopes between every two of them, Theil–Sen) over the
   logarithm of time, because strength gains slow down (S371). The pace is what that line rose in the last SF_MONTH
   days, the gain what it rose over the counted weeks. A rise or a fall is named only when it is larger than its own
   error (S377) and the last three sessions do not say the opposite (liftStep); otherwise the answer is the plain reason.
   liftTrend, at the end of that part, is the one verdict every other screen and rule reads.

   Layer rule: files under domain/ never touch the DOM. Every function reads; none writes. */

const SF_DAYS=112, SF_SPAN=42, SF_RECENT=21;       // @source S370
const SF_LAG=30;                                   // @source S371
const SF_NOISE=0.02, SF_MAD=1.4826, SF_WILD=3;                // @source S372
const SF_MONTH=30;                                 // @source S373
const SF_SURE=2, SF_FALL=1.5;                      // @source S377
/* The next round weight: tens for a lift of 60 kg or more, fives under it, at least 5 % above today's estimate; the
   steps to it are half as big, the first at least 2 % above. */
const SF_BIG=60, SF_ROUND=10, SF_FAR=0.05, SF_NEAR=0.02;   // @source S374
const SF_REPS=3, SF_STEPS=3;                       // @source S374
const SF_WEEKS=4;                                  // @source S375
const SF_LIFTS=6;                                  // @source S376

const sfDay=d=>Date.parse(d+'T00:00:00Z')/864e5;
const sfMid=a=>{const s=a.slice().sort((x,y)=>x-y), n=s.length;return n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2};

/* ---------- the line ---------- */
/* pts: [{t (days), v}] in order -> the robust line v = a + b·x, x = ln(t − first + SF_LAG), with what its error needs. */
function sfFit(pts){
  const t0=pts[0].t, X=t=>Math.log(t-t0+SF_LAG), sl=[];
  for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++)if(pts[j].t>pts[i].t)sl.push((pts[j].v-pts[i].v)/(X(pts[j].t)-X(pts[i].t)));
  if(!sl.length)return null;
  const b=sfMid(sl), a=sfMid(pts.map(p=>p.v-b*X(p.t))), r=pts.map(p=>Math.abs(p.v-a-b*X(p.t)));
  const mx=sum(pts.map(p=>X(p.t)))/pts.length;
  /* the scatter: the ordinary residual spread, one wild session held to SF_WILD of the robust one, so that six or
     seven points that happen to lie close do not pass for certainty */
  const m=Math.max(SF_MAD*sfMid(r),SF_NOISE*sfMid(pts.map(p=>p.v)));
  return{t0,a,b,sd:Math.max(SF_MAD*sfMid(r),Math.sqrt(sum(r.map(x=>Math.min(x,SF_WILD*m)**2))/Math.max(1,pts.length-2))),sxx:sum(pts.map(p=>(X(p.t)-mx)**2)),n:pts.length};
}
const sfX=(f,t)=>Math.log(t-f.t0+SF_LAG);
/* The standard error of the slope: the scatter (never under SF_NOISE of the load) over the spread of the days. */
const sfSlope=(f,load)=>Math.max(f.sd,SF_NOISE*load)/Math.sqrt(f.sxx);
/* The line on a day, as the chart draws it. */
const sfAt=(f,date)=>f.a+f.b*sfX(f,sfDay(date));

/* ---------- one lift ---------- */
/* A one-rep max means something on a compound lift with weight on it: not on help taken off a machine, not on a curl. */
function sfLiftable(exId){
  const e=exById(exId);
  return !!e&&e.t==='compound'&&!exAsst(exId)&&trackHasReps(exTrack(e));
}
/* The next round weight worth aiming at from `now`; load: the whole load, the lifter included. */
function sfGoal(now,load){const s=load>=SF_BIG?SF_ROUND:SF_ROUND/2;return Math.ceil((now+SF_FAR*load)/s-1e-9)*s}
/* One lift on a day (today by default):
   {id, state, n, need, pts:[{date,v}], now, nowOn, set:{w,reps}, …}
     up    on the rise                                                  flat  no clear change
     down  the last sessions are lower                                  late  not trained lately
     few   {need} sessions or {weeks} are missing, or sets of ten reps or fewer (why:'reps')
     back  just after a pause                                           hurt  a marked place touches it (area)
     mend  the mark came off lately
   month: what the line rose in the last SF_MONTH days, gain: since the first counted session; both signed, wherever
   there is a line. goal: the next round weight, while the lift rises or shows no clear change. */
function sfLift(exId,asOf){return stMemo('sfLift',[exId,asOf||today()],()=>sfLiftCalc(exId,asOf||today()))}
function sfLiftCalc(exId,day){
  const raw=liftRows(exId,day,SF_DAYS), t=sfDay(day), whole=!sfAdded(exId,day);
  const pts=(whole?sfWhole(raw):exE1Pick(raw.map(r=>({date:r.date,e1x:r.e1x})),'v')).filter(r=>r.v>0).map(r=>({date:r.date,v:r.v,t:sfDay(r.date)}));
  const B=liftBests(exId,day), est=!whole&&B.est&&(!B.est.rough||B.est.reps<=EST_MAX_REPS)?B.est:null;   /* ten reps with two left is a set of ten: rough, and counted */
  const out={id:exId,state:'few',n:pts.length,pts,now:est?est.kg:null,nowOn:est?est.date:null,set:est?{w:est.w,reps:est.reps}:null,last:B.last};
  const hurt=bodyBlocked(exId), say=(state,o)=>Object.assign(out,{state},o);
  if(hurt)return say('hurt',{area:bodyPlace(hurt)});
  if(backAt(exId,day))return say('mend');
  if(afterBreak(day)&&B.last>=addDays(day,-BACK.DAYS))return say('back');
  if(pts.length<LIFT_MIN)return say('few',raw.length>=LIFT_MIN?{why:'reps',early:liftStep(exId,day)}:{need:LIFT_MIN-raw.length,n:raw.length});
  if(t-pts[pts.length-1].t>SF_RECENT||(!est&&!whole))return say('late');
  const span=pts[pts.length-1].t-pts[0].t;
  if(span<SF_SPAN)return say('few',{weeks:Math.ceil((SF_SPAN-span)/7),early:liftStep(exId,day)});
  const f=sfFit(pts), load=whole?sfAt(f,day):out.now+bwPart(exId,day), st=liftStep(exId,day), rise=from=>f.b*(sfX(f,t)-sfX(f,from));
  Object.assign(out,{fit:f,load,whole,month:rise(t-SF_MONTH),gain:rise(f.t0),ref:st?st.ref:null,cur:st?st.now:null});
  /* a rise (or a fall) under SF_SURE of its own errors may be nothing; the last three sessions under the three before
     count as a fall, against the line too, once they lie SF_FALL of the usual scatter lower */
  const sure=SF_SURE*sfSlope(f,load), dir=st?st.state:'', fell=dir==='down'&&st.ref-st.now>=SF_FALL*Math.max(f.sd,SF_NOISE*load);
  if(fell||(f.b<-sure&&dir!=='up'))return say('down',{fell});
  if(dir==='down')return say('flat',whole?null:{goal:sfGoal(out.now,load)});
  return say(f.b>sure?'up':'flat',whole?null:{goal:sfGoal(out.now,load)});
}
/* The screen speaks of the weight on the bar for one rep. A lift it does not offer — a curl, help from a machine,
   work with nothing added — is read by the same line through the whole load, long sets included. */
function sfAdded(exId,day){
  const from=addDays(day,-SF_DAYS);
  return sfLiftable(exId)&&(ST.sessions||[]).some(s=>s&&s.date>=from&&s.date<=day&&(s.entries||[]).some(en=>en&&en.exId===exId&&workSets(en).some(x=>x.w>0)));
}
/* like with like: the reps in reserve count only when every session has them */
const sfWhole=raw=>{const all=raw.every(r=>r.rated);return raw.map(r=>({date:r.date,v:all?r.full:r.bare}))};

/* ---------- is a lift moving: the one answer ----------
   Statistics, the exercise list, the weekly report, the coach, the cut and the recomposition all ask here, so a lift
   never rises on one screen and stands on another (Ivan, 25 Dec 2026: one system).
   {state:'up'|'flat'|'down', ref, now (kg), kg, d (percent of the whole load), step, n (sessions), from, last}, or null
   while there is nothing to say; sfLift's state then says why.
     the line   ref → now is the line SF_MONTH days ago and today: "in a month"
     step       the best of the last three sessions against the best of the three before (liftStep): while the line has
                too few weeks or the sets are too long for it, and where those three fell though the line still climbs */
function liftTrend(exId,asOf){
  const day=asOf||today(), r=sfLift(exId,day), st=r.early||null;
  if(!r.fit)return st?Object.assign({},st,{kg:st.now-st.ref,step:true}):null;
  if(r.fell&&r.month>=0){const x=liftStep(exId,day);return Object.assign({},x,{kg:x.now-x.ref,step:true})}
  /* the percent is of the whole load a month ago: the lifter's own part is on top of what the screen's points say */
  const now=sfAt(r.fit,day), ref=now-r.month;
  return{state:r.state,ref,now,kg:r.month,d:r.month/(ref+(r.whole?0:bwPart(exId,day)))*100,step:false,n:r.n,from:addDays(day,-SF_MONTH),last:r.pts[r.pts.length-1].date};
}

/* ---------- the steps to the goal ---------- */
/* The half steps on the way and the goal: the weight for one rep and what it means as a set of three (Epley, S15). */
function sfSteps(r,asOf){
  const day=asOf||today(), s=(r.load>=SF_BIG?SF_ROUND:SF_ROUND/2)/2, out=[]; if(!r.goal)return out;
  for(let g=r.goal;g>r.now+SF_NEAR*r.load-1e-9&&out.length<SF_STEPS;g-=s)
    out.unshift({kg:g,reps:SF_REPS,w:peakLoad(r.id,g+r.load-r.now,1/(1+SF_REPS/EPLEY_REPS),day).w});
  return out;
}
/* Working sets of the lift a week: the last SF_WEEKS weeks and the SF_WEEKS before. */
function sfSets(exId,asOf){
  const day=asOf||today(), len=7*SF_WEEKS, n=(from,to)=>sum((ST.sessions||[]).filter(s=>s&&s.date>from&&s.date<=to).map(s=>{const en=exEntryOf(s,exId);return en?workSets(en).length:0}))/SF_WEEKS;
  return{now:Math.round(n(addDays(day,-len),day)),was:Math.round(n(addDays(day,-2*len),addDays(day,-len)))};
}

/* ---------- which lifts ---------- */
/* {main: the lifts with sessions enough for a line, the most trained first; more: those on the way}. All of them (Ivan, 28 Dec:
   «а більше вправ»); the screen's switch shows the first SF_LIFTS, its list the others. */
function sfLifts(asOf){
  const day=asOf||today();
  return stMemo('sfLifts',[day],()=>{
    const from=addDays(day,-SF_DAYS), n={}, last={};
    (ST.sessions||[]).forEach(s=>{if(!s||!s.date||s.date<from||s.date>day)return;
      new Set((s.entries||[]).filter(en=>en&&workSets(en).some(x=>x.w>0)).map(en=>en.exId)).forEach(id=>{n[id]=(n[id]||0)+1;if(!(last[id]>s.date))last[id]=s.date})});
    const rows=Object.keys(n).filter(sfLiftable).sort((a,b)=>n[b]-n[a]||(last[a]<last[b]?1:last[a]>last[b]?-1:a<b?-1:1)).map(id=>sfLift(id,day));
    const few=r=>r.state==='few'||r.n<LIFT_MIN;
    return{main:rows.filter(r=>!few(r)),more:rows.filter(few)};
  });
}
