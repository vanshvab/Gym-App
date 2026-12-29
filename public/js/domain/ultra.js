/* OVERHUMAN — ultra and multi-day starts: the build-up, the day itself and the recovery after it (Ivan, 29 Dec: to prepare for 18-hour
   rides, 100 km runs and 3-day events: first the body's build-up, then the event, then rest and recovery)
   Layer rule: files under domain/ never touch the DOM.

   Not a second system: an ultra is a start of the calendar (kind 'race', its `prio` from domain/season.js, its `stages`
   from domain/calendar.js) and its plan is the same stpBuild (domain/start-plan.js) with the rows of 50, 100 and 161 km and
   300, 400 and 600 km. What changes for an ultra is read here:

     ultraOf(x)             {sport, km, hours, n, stage, tier, multi, night} for a start that is an ultra, else null
     ultraGate(sp, u, B)    why this person may not start such a plan yet, with the shorter start that leads to it, or null
     ultraWeeks(u)          the fewest weeks such a plan takes
     ultraLongH(u)          the most hours the longest workout of the plan may take
     ultraDay(x)            the day itself: effort, stops, sleep, the night, what to do before, the signs to stop
     ultraTail(x)           the days after: {from, rest, calm, back}; null for a start that is not an ultra
     ultraHold(date)        what an ultra in the calendar asks of every sport and the gym on that date
     ultraMarks(sp, not)    {date: {none, noHard, noLong, half}} for a plan of `sp`, from every ultra but its own

   Rules: project files ultra-2026-12-29/rules-draft.md with the independent check fable-check.md; sources S960–S975. */

/* What counts as an ultra: a run over a marathon, a ride over 200 km (the last row the road plans had), or a start set by
   its hours at 8 or more, or one of several days. @source S961 */
const ULTRA={RUN_KM:42.3,BIKE_KM:200.3,H:8};
/* Speed on the day from the usual speed of the person's workouts: running slows with walking and aid stations (a 100 km
   at 0.75, beyond it 0.65); riding loses its stops and the night (0.85 up to 12 h, 0.80 up to 24 h, 0.70 beyond). @source S962 */
const ULTRA_SPEED={run:[[110,.75],[Infinity,.65]],bike:[[12,.85],[24,.80],[Infinity,.70]]};
/* Three tiers, by km for running (up to 60, up to 110) or by hours (up to 8 / 16 running, 12 / 20 riding). @source S963 */
const ULTRA_TIER={run:{KM:[60,110],H:[8,16]},bike:{H:[12,20]}};
/* Who may start, by tier: the longest single workout of the last 12 months (18 for the top tier), in km or in hours, and
   the usual week (median of the last 8). The shorter start that leads to it when not. The top tier is closed to a level
   'new'. @source S964 */
const ULTRA_GATE={run:[{long:30,h:0,week:30,stone:42.2},{long:50,h:6,week:45,stone:50},{long:80,h:12,week:55,stone:100}],
  bike:[{long:160,h:0,week:120,stone:200},{long:250,h:0,week:150,stone:300},{long:350,h:0,week:180,stone:400}],MONTHS:[12,12,18],WEEKS:8};
/* The fewest weeks of a plan, by tier. @source S965 */
const ULTRA_WEEKS=[12,16,20];
/* The longest workout: at most these hours by tier (run 3.5, 5, 6; ride 10), never over 60 % of the day's own time (of one
   stage's whole time when there are several). @source S966 */
const ULTRA_LONG={run:[3.5,5,6],bike:[10,10,10],SHARE:.6};
/* Back-to-back: the day after the longest a second long of 57 % of it, the two at most 62 % of the week; from the build
   weeks (from the first for an event of several days); in the easy size every second full week. @source S967 */
const ULTRA_B2B={PART:.57,PAIR:.62,THIRD:.5};
/* The night: 21:00 to 06:00 of the stage; two long workouts of the last ten weeks before the taper end after dark. @source S968 */
const ULTRA_NIGHT={FROM:21*60,TO:6*60,N:2,WEEKS:10};
/* Effort on the day. Running by feel, the threshold pulse share a ceiling for the first third; riding a share of FTP by the
   stage's hours. @source S969 */
const ULTRA_EFFORT={run:[[60,[.78,.86]],[Infinity,[.74,.82]]],bike:[[12,[.60,.70]],[24,[.50,.62]],[Infinity,[.50,.60]]],CLIMB:.80};
/* Stops riding: ten minutes every three hours, thirty every eight; a sleep stop of 1.5–3 h past 28 hours. Running: the
   organiser's aid stations, else a short stop every 60–90 minutes. @source S970 */
const ULTRA_STOP={bike:{EACH:180,MIN:10,MEAL:480,MEAL_MIN:30,SLEEP:28,SLEEP_MIN:[90,180]},run:{EACH:[60,90]}};
/* Sleep on the day, by the stage's hours: none planned up to 24; a 20 minute nap if drowsy up to 36; 1–2 naps of 20–90
   minutes a night between 01:00 and 05:00 up to 60; at least 90 minutes a night beyond. Eight hours in bed between stages;
   30–60 minutes more a night the 7 nights before. Drowsy on the bike: stop and nap 15–20 minutes, whatever the plan says.
   No driving home after more than 16 hours. @source S971 */
const ULTRA_SLEEP={NONE:24,NAP:36,NAPS:60,NAP_MIN:20,NAPS_MIN:[20,90],NIGHT:[60,300],LONG_MIN:90,BED:8,BANK:7,BANK_MIN:[30,60],DRIVE:16};
/* After: [rest, calm, back] days by tier and sport; one more rest day for every stage beyond the first, three at most;
   calm half as long again for a level 'new', a quarter more from 50. @source S972 */
const ULTRA_TAIL={run:[[3,14,7],[5,21,7],[7,28,14]],bike:[[2,7,7],[3,10,7],[4,14,7]],STAGE:1,STAGE_MAX:3,NEW:1.5,AGE:50,OLD:1.25};
/* Before: heavy leg work stops 7 days before a run ultra, 4 before a ride of 12 hours or more. @source S973 */
const ULTRA_GYM={run:7,bike:4,BIKE_H:12};

const ultraSp=sp=>sp==='bike'?'bike':sp==='run'?'run':null;
const ultraFind=(l,v)=>(l.find(r=>v<=r[0])||l[l.length-1])[1];
/* The day's hours from km, at the person's usual speed (stpBase.kmh) slowed as the day is. */
function ultraHoursOf(sp,km,kmh){
  if(!(km>0)||!(kmh>0))return 0;
  if(sp==='run')return km/(kmh*ultraFind(ULTRA_SPEED.run,km));
  let h=km/kmh;for(let i=0;i<3;i++)h=km/(kmh*ultraFind(ULTRA_SPEED.bike,h));
  return h;
}
/* x: a calendar start, or {sport, km|dist, hours|dur (minutes), stages, kmh}. */
function ultraOf(x){
  if(!x)return null; const sp=ultraSp(x.sport); if(!sp)return null;
  const st=Array.isArray(x.stages)&&x.stages.length>1?x.stages:null, n=st?st.length:1, km=+(x.km||x.dist)||0;
  const kmh=x.kmh>0?x.kmh:typeof stpBase==='function'?stpBase(sp).kmh:0;
  const hOf=(k,d)=>d>0?d/60:ultraHoursOf(sp,k,kmh), hours=x.hours>0?x.hours:st?st.reduce((a,s)=>a+hOf(s.dist,s.dur),0):hOf(km,x.dur);
  const stage=st?Math.max(...st.map(s=>hOf(s.dist,s.dur))):hours, sKm=st?Math.max(...st.map(s=>+s.dist||0)):km;
  const far=Math.max(km/n,sKm)>(sp==='run'?ULTRA.RUN_KM:ULTRA.BIKE_KM), set=(x.hours>0?x.hours:(+x.dur||0)/60)>=ULTRA.H;
  if(!(far||set||n>1&&stage>=ULTRA.H/2))return null;
  const T=ULTRA_TIER[sp], tier=sp==='run'?(sKm>T.KM[1]||stage>T.H[1]?2:sKm>T.KM[0]||stage>T.H[0]?1:0):(stage>T.H[1]?2:stage>T.H[0]?1:0);
  const l=st||[{date:x.date,t:x.t,dur:x.dur||hours*60}], night=l.some(s=>ultraNightOf(s.t,(s.dur>0?s.dur:hOf(s.dist,0)*60)).length>0);
  return{sport:sp,km:km,hours:Math.round(hours*10)/10,n:n,stage:Math.round(stage*10)/10,stageKm:sKm,tier:Math.max(tier,n>1&&tier<1?1:tier),multi:n>1,night:night};
}
/* The km a plan of a start of several days is counted towards: the longest stage, a third more for each day after it,
   never past the last row of the table (domain/start-plan.js). @source S967 */
function ultraGoalKm(u){
  if(!u||!u.multi)return u?u.km:0;
  const last=stpGoals(u.sport).slice(-1)[0][0];
  return Math.min(last,Math.round(u.stageKm*(1+.3*(u.n-1))*10)/10);
}

/* ---------- who may start ---------- */
/* The longest single workout of the sport in the last `months` months: {km, h}. */
function ultraLongest(sp,months){
  const T=today(), l=stpActs(sp,addDays(T,-Math.round(months*30.4)),T);
  return{km:Math.max(0,...l.map(a=>a.km)),h:Math.max(0,...l.map(a=>a.min/60))};
}
/* The usual week: the median of the last eight weeks, empty ones counted. */
function ultraWeek(sp){
  const T=today(), w=Array.from({length:ULTRA_GATE.WEEKS},(_,i)=>stpDone(sp,addDays(T,-7*i-6),addDays(T,-7*i))).sort((a,b)=>a-b), n=w.length;
  return n%2?w[(n-1)/2]:(w[n/2-1]+w[n/2])/2;
}
/* null, or {code:'ultra', tier, need:{long, h, week}, has:{long, h, week}, stone}. B: stpBase of the sport. */
function ultraGate(sp,u,B){
  if(!u)return null;
  const g=ULTRA_GATE[sp][u.tier], L=ultraLongest(sp,ULTRA_GATE.MONTHS[u.tier]), wk=ultraWeek(sp), longOk=L.km>=g.long||g.h>0&&L.h>=g.h;
  const newTop=u.tier===2&&B&&B.level==='new';
  if(longOk&&wk>=g.week&&!newTop)return null;
  return{code:'ultra',tier:u.tier,need:{long:g.long,h:g.h,week:g.week},has:{long:Math.round(L.km*10)/10,h:Math.round(L.h*10)/10,week:Math.round(wk*10)/10},stone:g.stone,level:newTop};
}
const ultraWeeks=u=>u?ULTRA_WEEKS[u.tier]:0;
/* a start of several days: up to one whole stage, the days after it are the back-to-back */
const ultraLongH=u=>u?Math.min(ULTRA_LONG[u.sport][u.tier],Math.max(1,u.stage*(u.multi?1:ULTRA_LONG.SHARE))):Infinity;

/* ---------- the day ---------- */
/* The night parts of a stage starting at minute `t` (null: CAL_T0) lasting `dur` minutes: [[from, to]] in minutes from the
   stage's own midnight. */
function ultraNightOf(t,dur){
  const a=t==null?CAL_T0:t, b=a+(dur||0), out=[];
  for(let d=-1;d*1440<b;d++){const f=d*1440+ULTRA_NIGHT.FROM, to=(d+1)*1440+ULTRA_NIGHT.TO, s=Math.max(a,f), e=Math.min(b,to);if(e>s)out.push([s,e])}
  return out;
}
/* {stages:[{date, t, dur, end, night, sleep, stops}], effort, bed, bank, drive, sport, tier}. A stage's minutes are from
   its own midnight. sleep: [{at, min:[a,b], k:'drowsy'|'nap'|'naps'|'long'|'stop'}]; stops: [{at, min, k:'short'|'meal'}]. */
function ultraDay(x){
  const u=ultraOf(x); if(!u)return null;
  const kmh=stpBase(u.sport).kmh, l=calStages(x).map(s=>Object.assign({},s,{dur:s.dur>0?s.dur:Math.round(ultraHoursOf(u.sport,s.dist||u.km/u.n,kmh)*60)}));
  const S=ULTRA_SLEEP, P=ULTRA_STOP[u.sport];
  const stages=l.map(function(s){
    const t=s.t==null?CAL_T0:s.t, h=s.dur/60, night=ultraNightOf(s.t,s.dur), sleep=[], stops=[];
    /* the hour of a night part sleep is planned at: 01:00 of that night, inside the part */
    const one=n=>{const k=Math.floor(n[0]/1440), a=(n[0]-k*1440>=ULTRA_NIGHT.FROM?k+1:k)*1440+S.NIGHT[0];return Math.max(n[0],Math.min(a,n[1]-30))};
    if(h>S.NAPS)night.forEach(n=>sleep.push({at:one(n),min:[S.LONG_MIN,S.LONG_MIN*2],k:'long'}));
    else if(h>S.NAP)night.filter(n=>n[1]-n[0]>=120).forEach(n=>sleep.push({at:one(n),min:S.NAPS_MIN,k:'naps'}));
    else if(h>S.NONE)sleep.push({at:null,min:[S.NAP_MIN,S.NAP_MIN],k:'nap'});
    if(u.sport==='bike'&&h>P.SLEEP&&!sleep.some(z=>z.k==='long'))sleep.push({at:night.length?one(night[0]):t+Math.round(s.dur/2),min:P.SLEEP_MIN,k:'stop'});
    if(u.sport==='bike')for(let m=P.EACH;m<s.dur-30;m+=P.EACH)stops.push({at:t+m,min:m%P.MEAL<P.EACH?P.MEAL_MIN:P.MIN,k:m%P.MEAL<P.EACH?'meal':'short'});
    return{date:s.date,t:t,dur:s.dur,end:t+s.dur,km:s.dist||Math.round(u.km/u.n*10)/10,night:night,sleep:sleep,stops:stops};
  });
  const E=ultraFind(ULTRA_EFFORT[u.sport],u.sport==='run'?u.stageKm:u.stage), hr=thrAt('hr',u.sport,today()), ftp=u.sport==='bike'?thrAt('power','bike',today()):null;
  const effort={sport:u.sport,share:E,hr:hr>0&&u.sport==='run'?[Math.round(hr*E[0]),Math.round(hr*E[1])]:null,watt:ftp>0?[Math.round(ftp*E[0]),Math.round(ftp*E[1])]:null,climb:ftp>0?Math.round(ftp*ULTRA_EFFORT.CLIMB):null,stops:u.sport==='run'?P.EACH:null};
  return{sport:u.sport,tier:u.tier,hours:u.hours,stages:stages,effort:effort,bed:u.multi?S.BED:0,bank:{nights:S.BANK,min:S.BANK_MIN},drive:u.hours>S.DRIVE||u.stage>S.DRIVE,drowsy:true,night:u.night};
}

/* ---------- after ---------- */
/* {from, rest, calm, back}: from the day after the last stage ends (calRaceEnd). x: a calendar start or {sport, km, hours,
   stages, level, age}. null for a start that is not an ultra. */
function ultraTail(x){
  const u=ultraOf(x); if(!u)return null;
  const T=ULTRA_TAIL, r=T[u.sport][u.tier], lvl=x.level||(typeof stpBase==='function'?stpBase(u.sport).level:''), age=x.age!=null?x.age:typeof ageNow==='function'?ageNow():null;
  let rest=r[0]+Math.min(T.STAGE_MAX,(u.n-1)*T.STAGE), calm=r[1];
  if(lvl==='new')calm=Math.ceil(calm*T.NEW);else if(age>=T.AGE)calm=Math.ceil(calm*T.OLD);
  const end=x.date&&typeof calRaceEnd==='function'?calRaceEnd(x):null;
  return{from:end?addDays(end.date,1):null,rest:rest,calm:Math.max(calm,rest),back:r[2]};
}
/* Every coming or recent ultra of the calendar, with its tail. */
const ultraList=()=>stMemo('ultraList',[today()],function(){
  const T=today();
  return calList().filter(x=>x.kind==='race'&&!x.skip&&ultraSp(x.sport)&&x.date>=addDays(T,-60)).map(x=>({x:x,u:ultraOf(x),tail:ultraTail(x)})).filter(o=>o.u&&o.tail&&o.tail.from);
});
/* What an ultra asks of a day, for every sport and the gym: null, or {k, id, sport}: 'taper' (the days before it with no
   heavy legs in the gym), 'race' (its days), 'rest', 'calm' (easy only, no long, no heavy legs), 'back' (half, no hard). */
function ultraHold(date){
  let best=null; const rank={back:1,taper:2,calm:3,rest:4,race:5};
  ultraList().forEach(function(o){
    const x=o.x, f=o.tail.from, d=dayGap(f,date)+1, before=dayGap(date,x.date), gymDays=o.u.sport==='run'?ULTRA_GYM.run:o.u.stage>=ULTRA_GYM.BIKE_H?ULTRA_GYM.bike:2;
    const k=date>=x.date&&date<f?'race':d>=1&&d<=o.tail.rest?'rest':d>o.tail.rest&&d<=o.tail.calm?'calm':d>o.tail.calm&&d<=o.tail.calm+o.tail.back?'back':before>0&&before<=gymDays?'taper':'';
    if(k&&(!best||rank[k]>rank[best.k]))best={k:k,id:x.id,sport:o.u.sport};
  });
  return best;
}
/* A plan of `sp` (domain/start-plan.js stpBuild): the days after every ultra but its own start `not` (an id). The days
   before another sport's ultra are that sport's taper; the legs' days before are kept by the shared rules
   (domain/one-week.js). */
function ultraMarks(sp,not){
  const out={}, mark=(d,k)=>{(out[d]=out[d]||{})[k]=true};
  if(sp==='swim')return out;
  ultraList().forEach(function(o){
    if(o.x.id===not)return; const f=o.tail.from;
    for(let d=o.x.date;d<f;d=addDays(d,1))mark(d,'none');
    for(let i=0;i<o.tail.calm+o.tail.back;i++){const d=addDays(f,i);if(i<o.tail.rest)mark(d,'none');else if(i<o.tail.calm){mark(d,'noHard');mark(d,'noLong')}else{mark(d,'noHard');mark(d,'half')}}
  });
  return out;
}
