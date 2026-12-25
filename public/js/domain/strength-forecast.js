/* OVERHUMAN — the strength forecast: when the next round weight is likely to come
   Ivan approved the look on 25 Dec 2026 («Супер», «Дуже кайфово»). The screen: ui/screen-forecast.js.

   Nothing here measures strength a second time. "Now" is the estimate the exercise page shows (liftBests, S16); the
   points are the exercise chart's own (exE1, exE1Pick); the sessions that count are liftTrend's (liftRows: no deload
   week, no first days back after a pause, no lighter day, no first week of a block, no change of machine).

   Through those points goes a robust line (the median of the slopes between every two of them, Theil–Sen) over the
   logarithm of time, because strength gains slow down (S371). From today's estimate the forecast goes on with that
   slope: the same training, the same slowing. Around it stands a range that starts at today's estimate and opens with
   time: what the scatter leaves unsaid about the slope, and how far a lift drifted by itself on a real history (S372).

   A date is said only when all of it holds: six sessions over six weeks, the last within three weeks, a rise that is
   larger than its own error, liftTrend not saying "down", nothing sore, and the goal no further than
   SF_AHEAD days. Otherwise the answer is the plain reason, with numbers where there are some.

   Layer rule: files under domain/ never touch the DOM. Every function reads; none writes. */

const SF_DAYS=112, SF_SPAN=42, SF_RECENT=21;       // @source S370
const SF_LAG=30;                                   // @source S371
const SF_WIDE=3, SF_NOISE=0.02, SF_MAD=1.4826;     // @source S372
const SF_SURE=2;                                   // @source S377
/* how far a lift drifts whatever its line says: this part of the load in SF_DRIFT_DAYS, with the square root of time */
const SF_DRIFT=0.12, SF_DRIFT_DAYS=56;             // @source S372
const SF_AHEAD=42;                                 // @source S373
/* The next round weight: tens for a lift of 60 kg or more, fives under it, at least 5 % above today's estimate; when the
   forecast does not reach it in time, half that step, at least 2 % above. */
const SF_BIG=60, SF_ROUND=10, SF_FAR=0.05, SF_NEAR=0.02;   // @source S374
const SF_REPS=3, SF_STEPS=3;                       // @source S374
const SF_WEEKS=4;                                  // @source S375
const SF_LIFTS=6;                                  // @source S376

const sfDay=d=>Date.parse(d+'T00:00:00Z')/864e5;
const sfMid=a=>{const s=a.slice().sort((x,y)=>x-y), n=s.length;return n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2};

/* ---------- the line ---------- */
/* pts: [{t (days), v}] in order -> the robust line v = a + b·x, x = ln(t − first + SF_LAG), with what the range needs. */
function sfFit(pts){
  const t0=pts[0].t, X=t=>Math.log(t-t0+SF_LAG), sl=[];
  for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++)if(pts[j].t>pts[i].t)sl.push((pts[j].v-pts[i].v)/(X(pts[j].t)-X(pts[i].t)));
  if(!sl.length)return null;
  const b=sfMid(sl), a=sfMid(pts.map(p=>p.v-b*X(p.t))), r=pts.map(p=>Math.abs(p.v-a-b*X(p.t)));
  const mx=sum(pts.map(p=>X(p.t)))/pts.length;
  return{t0,a,b,sd:SF_MAD*sfMid(r),sxx:sum(pts.map(p=>(X(p.t)-mx)**2)),n:pts.length};
}
const sfX=(f,t)=>Math.log(t-f.t0+SF_LAG);
/* The standard error of the slope: the scatter (never under SF_NOISE of the load) over the spread of the days. */
const sfSlope=(f,load)=>Math.max(f.sd,SF_NOISE*load)/Math.sqrt(f.sxx);
/* Half the range k days after day t: what the slope's range has opened by then, and the drift. */
const sfHalf=(f,t,k,load)=>k>0?Math.hypot(SF_WIDE*sfSlope(f,load)*(sfX(f,t+k)-sfX(f,t)),SF_DRIFT*load*Math.sqrt(k/SF_DRIFT_DAYS)):0;

/* ---------- one lift ---------- */
/* A one-rep max means something on a compound lift with weight on it: not on help taken off a machine, not on a curl. */
function sfLiftable(exId){
  const e=exById(exId);
  return !!e&&e.t==='compound'&&!exAsst(exId)&&trackHasReps(exTrack(e));
}
/* The round weights worth aiming at from `now`, the farther first; load: the whole load, the lifter included. */
function sfGoals(now,load){
  const step=load>=SF_BIG?SF_ROUND:SF_ROUND/2, up=(s,far)=>Math.ceil((now+far*load)/s-1e-9)*s;
  const a=up(step,SF_FAR), b=up(step/2,SF_NEAR);
  return a===b?[a]:[a,b];
}
/* The forecast of one lift on a day (today by default):
   {id, state, n, need, pts:[{date,v}], now, nowOn, set:{w,reps}, …}
     up    goal and its day: {goal, date, days, half, daysOff}; daysOff, half the range in days, is null when it is
           wider than the wait itself                                   far   goal with no day, and where SF_AHEAD days lead {at, half}
     flat  no clear change                                              down  the last sessions are lower
     few   {need} sessions or {weeks} are missing, or sets of ten reps or fewer (why:'reps')
     late  not trained lately                                           back  just after a pause
     hurt  a marked place touches it (area)                             mend  the mark came off lately
   month: kilograms a month at today's pace, signed, wherever there is a line. */
function sfLift(exId,asOf){return stMemo('sfLift',[exId,asOf||today()],()=>sfLiftCalc(exId,asOf||today()))}
function sfLiftCalc(exId,day){
  const raw=liftRows(exId,day,SF_DAYS), t=sfDay(day);
  const pts=exE1Pick(raw.map(r=>({date:r.date,e1x:r.e1x})),'v').filter(r=>r.v>0).map(r=>({date:r.date,v:r.v,t:sfDay(r.date)}));
  const B=liftBests(exId,day), est=B.est&&!B.est.rough?B.est:null;
  const out={id:exId,state:'few',n:pts.length,pts,now:est?est.kg:null,nowOn:est?est.date:null,set:est?{w:est.w,reps:est.reps}:null,last:B.last};
  const hurt=bodyBlocked(exId), say=(state,o)=>Object.assign(out,{state},o);
  if(hurt)return say('hurt',{area:bodyPlace(hurt)});
  if(backAt(exId,day))return say('mend');
  if(afterBreak(day)&&B.last>=addDays(day,-BACK.DAYS))return say('back');
  if(pts.length<LIFT_MIN)return say('few',raw.length>=LIFT_MIN?{why:'reps'}:{need:LIFT_MIN-pts.length});
  if(t-pts[pts.length-1].t>SF_RECENT||!est)return say('late');
  const span=pts[pts.length-1].t-pts[0].t;
  if(span<SF_SPAN)return say('few',{weeks:Math.ceil((SF_SPAN-span)/7)});
  const f=sfFit(pts), load=out.now+bwPart(exId,day), tr=liftTrend(exId,day), x0=sfX(f,t);
  const at=k=>out.now+f.b*(sfX(f,t+k)-x0), half=k=>sfHalf(f,t,k,load);
  Object.assign(out,{fit:f,load,month:at(SF_LAG)-out.now,ref:tr?tr.ref:null,cur:tr?tr.now:null});
  /* a rise (or a fall) under SF_SURE of its own errors may be nothing */
  const sure=SF_SURE*sfSlope(f,load), dir=tr?tr.state:'';
  if(dir==='down'||(f.b<-sure&&dir!=='up'))return say('down');
  if(!(f.b>sure))return say('flat');
  /* the day the line reaches a weight: now + b·ln((T+k)/T) = goal, T = the days on the line so far */
  const T=t-f.t0+SF_LAG, when=g=>Math.ceil(T*(Math.exp((g-out.now)/f.b)-1)-1e-9);
  const goals=sfGoals(out.now,load), goal=goals.find(g=>when(g)<=SF_AHEAD);
  if(goal==null)return say('far',{goal:goals[goals.length-1],ahead:SF_AHEAD,at:at(SF_AHEAD),half:half(SF_AHEAD)});
  const k=when(goal), h=half(k), slow=f.b/(T+k);
  return say('up',{goal,days:k,date:addDays(day,k),half:h,daysOff:h/slow<=k?Math.max(1,Math.round(h/slow)):null});
}
/* The line of a lift with a rise, as the chart draws it: past (the slope laid through today's estimate) and ahead. */
function sfAt(r,date,day){
  const f=r.fit, t=sfDay(date), t0=sfDay(day||today()), v=r.now+f.b*(sfX(f,t)-sfX(f,t0)), h=sfHalf(f,t0,t-t0,r.load);
  return{v,lo:v-h,hi:v+h};
}

/* ---------- the steps to the goal ---------- */
/* Every half step on the way, the goal and, when the goal is itself a half step, the round weight after it, which the
   forecast does not date: the weight for one rep, what it means as a set of three (Epley, S15), its day or null. */
function sfSteps(r,asOf){
  const day=asOf||today(); if(r.state!=='up')return[];
  const s=(r.load>=SF_BIG?SF_ROUND:SF_ROUND/2)/2, f=r.fit, T=sfDay(day)-f.t0+SF_LAG, out=[], next=sfGoals(r.now,r.load)[0];
  const set=g=>peakLoad(r.id,g+r.load-r.now,1/(1+SF_REPS/EPLEY_REPS),day).w;
  for(let g=r.goal;g>r.now+SF_NEAR*r.load-1e-9&&out.length<SF_STEPS;g-=s)
    out.unshift({kg:g,reps:SF_REPS,w:set(g),
      date:addDays(day,g===r.goal?r.days:Math.ceil(T*(Math.exp((g-r.now)/f.b)-1)-1e-9)),goal:g===r.goal});
  if(next>r.goal)out.push({kg:next,reps:SF_REPS,w:set(next),date:null,goal:false});
  return out;
}
/* Working sets of the lift a week: the last SF_WEEKS weeks and the SF_WEEKS before. */
function sfSets(exId,asOf){
  const day=asOf||today(), len=7*SF_WEEKS, n=(from,to)=>sum((ST.sessions||[]).filter(s=>s&&s.date>from&&s.date<=to).map(s=>{const en=exEntryOf(s,exId);return en?workSets(en).length:0}))/SF_WEEKS;
  return{now:Math.round(n(addDays(day,-len),day)),was:Math.round(n(addDays(day,-2*len),addDays(day,-len)))};
}

/* ---------- which lifts ---------- */
/* {main: the lifts with sessions enough for a line, the most trained first, SF_LIFTS at most; more: those on the way} */
function sfLifts(asOf){
  const day=asOf||today();
  return stMemo('sfLifts',[day],()=>{
    const from=addDays(day,-SF_DAYS), n={}, last={};
    (ST.sessions||[]).forEach(s=>{if(!s||!s.date||s.date<from||s.date>day)return;
      new Set((s.entries||[]).filter(en=>en&&workSets(en).some(x=>x.w>0)).map(en=>en.exId)).forEach(id=>{n[id]=(n[id]||0)+1;if(!(last[id]>s.date))last[id]=s.date})});
    const rows=Object.keys(n).filter(sfLiftable).sort((a,b)=>n[b]-n[a]||(last[a]<last[b]?1:last[a]>last[b]?-1:a<b?-1:1)).map(id=>sfLift(id,day));
    const few=r=>r.state==='few'||r.n<LIFT_MIN;
    return{main:rows.filter(r=>!few(r)).slice(0,SF_LIFTS),more:rows.filter(few).slice(0,SF_LIFTS/2)};
  });
}
