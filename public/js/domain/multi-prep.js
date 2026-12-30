/* OVERHUMAN — one preparation for a race of several sports: triathlon, duathlon, aquathlon
   (Ivan, 29 Dec: «всі можливі сценарії… від новачка до професійного світового атлета… одна екосистема, і ніщо ні з чим не
   повинно конфліктувати»)
   Layer rule: files under domain/ never touch the DOM.

   Spec: docs/team/specs/multisport.md. No engine of its own: each leg is an ordinary plan of domain/start-plan.js, counted
   by its own limits from the person's own history, laid on the calendar and synced as any plan (domain/prep.js). What this
   file adds is only what makes the legs one preparation:
     - the distances of the race, World Triathlon's;
     - which size each leg takes, so the three together stay within what finishers of that distance train (S1101);
     - the legs made one after another, so each sees the days the ones before it hold (domain/one-week.js wkoBusy);
     - one run off the bike a week, the brick (S1102);
     - the weekdays of each sport out of the days the person has, two sports on a day where needed;
     - the hours of the whole week, against what finishers of the distance train.
   Every plan of the preparation carries p.multi = {id, kind, dist}; the group is read off the plans, never kept twice.

     MSP_RACES                 the races: kind, distance, legs in order
     mspLegs(kind, dist)       [{sport, km}] the legs a plan is counted for, a sport once (a duathlon's two runs are one)
     mspSizes(q)               the three sizes of the whole, each open or closed with the leg that closes it; one suggested
     mspMake(q)                the plans, one per sport, on the calendar
     mspStop(id)               every leg's plan stopped, its starts off the calendar
     multiOf(x)                the preparation a calendar start belongs to
     multiRace(x)              the whole race of that start: legs, km, minutes
     mspOn()                   the preparation in force: {id, kind, dist, date, plans}
     mspWeekHours(plans, i)    the hours of week i across the legs
     mspBricks(p, weeks)       the run plan's weeks with one run moved onto the long ride, as a brick
     mspAgain(p, weeks)        what start-plan.js's recount calls, so a recount keeps the bricks */

/* The distances, in km, legs in race order: World Triathlon's sprint and standard triathlon and duathlon and its standard
   aquathlon (run, swim, run); the half and full are the long-course distances most races use. @source S1100 */
const MSP_RACES={
  tri:{sprint:[['swim',.75],['bike',20],['run',5]],oly:[['swim',1.5],['bike',40],['run',10]],half:[['swim',1.9],['bike',90],['run',21.1]],full:[['swim',3.8],['bike',180],['run',42.2]]},
  du:{sprint:[['run',5],['bike',20],['run',2.5]],oly:[['run',10],['bike',40],['run',5]]},
  aqua:{oly:[['run',2.5],['swim',1],['run',2.5]]}
};
const MSP_KINDS=['tri','du','aqua'], MSP_ORDER=['sprint','oly','half','full'];
/* The size each sport takes for the size of the whole: [swim, bike, run]. Running is never planned above the others and
   never at its hardest, and at the half and full distance every leg is a step smaller than a plan of that sport alone,
   so the whole week stays in the range finishers train (S1101). */
const MSP_SIZE={short:{easy:['easy','easy','easy'],mid:['mid','mid','easy'],hard:['hard','mid','mid']},
  long:{easy:['easy','easy','easy'],mid:['mid','easy','easy'],hard:['mid','mid','easy']}};
/* The brick: one run straight off a ride a week, in the weeks that build and peak, of these minutes; none in the base
   weeks, the lighter ones and the taper. @source S1102 */
const MSP_BRICK={sprint:[10,15],oly:[15,20],half:[20,30],full:[30,45]};
/* The hours a week finishers of each triathlon distance train: what the screen puts the plan's top week beside.
   @source S1101 */
const MSP_HOURS={sprint:[3,7],oly:[6,10],half:[6,12],full:[9,19]};

/* Sessions a week of each sport, [swim, bike, run], by the size of the whole: two or three of each at the short races,
   three at the half and full distance, four rides and runs for the hardest. Each sport needs two at least, as a plan of it
   alone does. @source S1103 */
const MSP_DAYS={short:{easy:[2,2,3],mid:[3,3,3],hard:[3,3,4]},long:{easy:[3,3,3],mid:[3,3,3],hard:[3,4,4]}};
/* Days the plan needs at least; with six or seven chosen one stays free, Monday first, else Friday; no more swims a week than
   this (a swim of under a kilometre is no session worth a trip to the pool: the size is a step lower instead). @source S1103 */
const MSP_FREE={MIN:4,REST:6,SWIMS:3};
/* Fast sessions a week across all the sports for a newcomer or someone in pain (load rules C5: 1–3 a week by level).
   @source S1103 */
const MSP_FAST=2;

const mspLong=dist=>dist==='half'||dist==='full';
const mspRace=(kind,dist)=>(MSP_RACES[kind]||{})[dist]||null;
/* A sport once, in the order of the race: a duathlon's two runs are counted as one run of both distances. */
function mspLegs(kind,dist){
  const r=mspRace(kind,dist); if(!r)return[];
  const out=[];
  r.forEach(([sp,km])=>{const x=out.find(l=>l.sport===sp);if(x)x.km=Math.round((x.km+km)*10)/10;else out.push({sport:sp,km:km})});
  return out;
}
/* The kilometres a leg's plan is counted towards: the leg's own. A ride under 50 km is counted as the 50 km row
   (stpGoal), whose longest ride is the 1.5–2 hours plans for a sprint and a standard distance ride. */
const mspPlanKm=l=>l.km;
const mspSizeOf=(dist,size,sp)=>MSP_SIZE[mspLong(dist)?'long':'short'][size][['swim','bike','run'].indexOf(sp)];
/* The order the legs are made in: the ride first, it holds the most hours and the weekend; the run second. */
const mspMakeOrder=legs=>['bike','run','swim'].map(s=>legs.find(l=>l.sport===s)).filter(Boolean);
const mspMin=weeks=>(weeks||[]).map(w=>(w.slots||[]).reduce((a,s)=>a+(s.min||0),0));

/* ---------- the days of each sport ---------- */
/* The weekdays of each sport out of the days chosen: the ride's longest on Sunday (Saturday, else the last day), the run's on
   the other weekend day, and each sport's days as far apart as they can be, on the days that hold the fewest sessions so
   far. Two sports may share a day; one sport never has two days running when another choice is open. more: {sport: n} days
   over its usual count, for a sport whose week does not fit in fewer. {sport: [days]} */
function mspDays(legs,dist,size,days,more){
  let D=days.slice().sort((a,b)=>a-b);
  if(D.length>=MSP_FREE.REST){const r=[0,4].find(d=>D.indexOf(d)>=0);if(r!=null)D=D.filter(d=>d!==r)}
  const n=MSP_DAYS[mspLong(dist)?'long':'short'][size], load={}, out={}, heavy={};
  const want=sp=>Math.max(2,Math.min(D.length,sp==='swim'?MSP_FREE.SWIMS+((more||{}).swim?1:0):9,n[['swim','bike','run'].indexOf(sp)]+((more||{})[sp]||0)));
  const wk=[6,5].filter(d=>D.indexOf(d)>=0);
  mspMakeOrder(legs).forEach(function(l){
    const sp=l.sport, k=want(sp), anchor=sp==='bike'?wk[0]:sp==='run'?(wk.find(d=>d!==out.bike_a)!=null?wk.find(d=>d!==out.bike_a):wk[0]):null;
    let best=null;
    for(let m=0;m<1<<D.length;m++){
      const set=D.filter((_,i)=>m>>i&1); if(set.length!==k||(anchor!=null&&set.indexOf(anchor)<0))continue;
      /* the swim keeps off the days of the long ride and the long run while it can; a day already holding sessions costs more
         with each, so the week fills every day chosen before one takes a third */
      /* the day after the long ride and its brick holds nothing for the legs: a swim at most (load rules C3) */
      const ba=sp==='bike'?anchor:out.bike_a, after=ba!=null?(ba+1)%7:null, legsOff=sp!=='swim'&&after!=null&&set.indexOf(after)>=0?400:0;
      const gaps=set.map((d,i)=>((set[(i+1)%set.length]-d+7)%7)||7), c=legsOff+set.reduce((a,d)=>a+((load[d]||0)*(load[d]||0)+(load[d]||0))*15+(sp==='swim'&&heavy[d]?40:0),0)+gaps.reduce((a,g)=>a+(g===1?25:0)+(g-7/k)*(g-7/k),0);
      if(!best||c<best.c-1e-9)best={c:c,set:set};
    }
    out[sp]=best?best.set:D.slice(0,k);if(anchor!=null&&sp==='bike')out.bike_a=anchor;
    out[sp].forEach(d=>{load[d]=(load[d]||0)+1});if(anchor!=null)heavy[anchor]=1;
  });
  delete out.bike_a;
  return out;
}
/* The weekday of each sport's longest: the ride's on Sunday (else Saturday), the run's on the other weekend day, when they
   are among its days; null leaves it to the sport's own plan. */
function mspLongOn(dd){
  const bike=[6,5].find(d=>(dd.bike||[]).indexOf(d)>=0), run=[6,5].find(d=>d!==bike&&(dd.run||[]).indexOf(d)>=0);
  return{bike:bike==null?null:bike,run:run==null?null:run,swim:null};
}

/* ---------- the three sizes ---------- */
/* q: {kind, dist, date, days, pain}. -> {legs:[{sport, km, S}], list:[{size, shut, legs:[{sport, size, r}], peak, hours}], pick, stop, nearer} */
function mspSizes(q){
  const legs=mspLegs(q.kind,q.dist); if(!legs.length||!(q.days||[]).length)return null;
  const memo={}, of=(sp,days,lo)=>{const k=sp+':'+days.join(',')+':'+lo;return memo[k]||(memo[k]=stpSizes({sport:sp,km:mspPlanKm(legs.find(l=>l.sport===sp)),date:q.date,days:days,pain:!!q.pain,longOn:lo==null?null:lo}))};
  const base=mspDays(legs,q.dist,'easy',q.days), L=legs.map(l=>Object.assign({},l,{S:of(l.sport,base[l.sport],mspLongOn(base)[l.sport])}));
  /* a leg that cannot be planned at all stops the whole: which, and why */
  const stops=L.filter(l=>l.S.stop).map(l=>({sport:l.sport,stop:l.S.stop}));
  const list=STP_SIZES.map(function(size){
    /* a sport whose week does not fit its days: a swim is a size smaller, an easy swim, a ride or a run takes one day more
       while there are days to take; an easy swim that does not fit three takes a fourth rather than close the race to a
       newcomer to the water */
    const more={}, down={}, part=(l,dd)=>{const k0=mspSizeOf(q.dist,size,l.sport), k=STP_SIZES[Math.max(0,STP_SIZES.indexOf(k0)-(down[l.sport]||0))], S=of(l.sport,dd[l.sport],mspLongOn(dd)[l.sport]);return{sport:l.sport,size:k,days:dd[l.sport],r:S.stop?null:S.list.find(x=>x.size===k)||null}};
    let dd=mspDays(legs,q.dist,size,q.days), parts=legs.map(l=>part(l,dd));
    for(let i=0;i<9;i++){
      const x=parts.find(y=>y.r&&y.r.warn&&y.r.warn.code==='days'); if(!x)break;
      /* a swim is a step smaller rather than one more short swim; a ride or a run takes one day more while there is one */
      if(x.sport==='swim'&&x.size!=='easy')down.swim=(down.swim||0)+1;
      else if(x.days.length<Math.min(q.days.length,x.sport==='swim'?MSP_FREE.SWIMS+1:9))more[x.sport]=(more[x.sport]||0)+1;else break;
      dd=mspDays(legs,q.dist,size,q.days,more);parts=legs.map(l=>part(l,dd));
    }
    const shut=parts.find(x=>!x.r||x.r.shut), odd=parts.find(x=>x.r&&x.r.warn), n=Math.max(0,...parts.map(x=>x.r&&x.r.b?x.r.b.weeks.length:0));
    const weekMin=Array.from({length:n},(_,i)=>parts.reduce((a,x)=>a+(x.r&&x.r.b?mspMin(x.r.b.weeks)[i]||0:0),0));
    const peak=Math.round(Math.max(0,...weekMin)/6)/10;
    return{size:size,legs:parts,more:more,peak:peak,shut:shut?{code:'leg',sport:shut.sport,why:shut.r?shut.r.shut:null}:null,warn:odd?{sport:odd.sport,why:odd.r.warn}:null,
      risk:shut?null:Math.max(...parts.map(x=>x.r&&x.r.risk!=null?x.r.risk:0))};
  });
  /* legs whose own goal is not advised yet: said on top, the race is planned all the same */
  const warn=L.filter(l=>l.S.warn).map(l=>({sport:l.sport,warn:l.S.warn})), open=warn.length?[]:list.filter(stpFit);
  /* the one suggested: what each leg's own count suggests, the smallest of them; */
  /* a leg with no suggestion of its own (a swim that does not fit two days) does not lift the cap the others set; with pain
     every leg's own plan suggests the easiest, and so does this */
  const own=L.map(l=>l.S.pick).filter(Boolean), rank=k=>STP_SIZES.indexOf(k), want=q.pain?'easy':own.length?STP_SIZES[Math.min(...own.map(rank))]:null;
  /* three sports grow at once, so of those up to that, the largest that is no bigger a step than the smallest one open */
  const low=open.length?Math.min(...open.map(r=>r.risk||0)):0, ok=open.filter(r=>(!want||rank(r.size)<=rank(want))&&(r.risk||0)<=low);
  const pick=ok.length?ok[ok.length-1].size:open.length?open[0].size:null;
  return{legs:L.map(l=>({sport:l.sport,km:l.km,S:l.S})),list:list,pick:pick,stop:stops.length?stops:null,warn:warn.length?warn:null,nearer:open.length?null:mspNearer(q)};
}
/* A shorter race of the same kind that fits by the same date, the longest of them. */
function mspNearer(q){
  const l=MSP_ORDER.slice(0,MSP_ORDER.indexOf(q.dist)).reverse().filter(d=>mspRace(q.kind,d));
  return l.find(d=>{const S=mspSizes(Object.assign({},q,{dist:d}));return S&&!S.stop&&!S.warn&&S.list.some(stpFit)})||null;
}

/* ---------- the plans ---------- */
/* One leg's plan as stpMake makes it, with the group and the bricks. The start is the leg's own calendar entry, as the
   plan of one sport has it (Form, Zones, the gym's legs read the day off it), marked with the group so that whoever reads
   the calendar sees one start (multiOf). Nothing is written before every leg is known to fit (mspMake). */
function mspMakeOne(q,leg,size,days,multi,lead,longOn){
  const km=mspPlanKm(leg), lo=longOn==null?null:longOn, S=stpSizes({sport:leg.sport,km:km,date:q.date,days:days,pain:!!q.pain,longOn:lo}), r=S.list.find(x=>x.size===size); if(S.stop||!r||r.shut)return null;
  const o=S.o, e=calEntry({date:q.date,sport:leg.sport,kind:'race',dist:leg.km,name:q.name||''}); if(!e)return null;
  const x=calWrite([Object.assign(e,{multi:multi})])[0];
  const p=Object.assign({goal:{km:km,sec:null,name:x.name||''},race:'c:'+x.id,sports:[leg.sport],level:o.base.level,from:o.from,to:q.date,by:{[leg.sport]:o.by},base:stpKeep(o.base),gym:o.gym,
    size:size,days:days.slice().sort((a,b)=>a-b),pain:!!q.pain,rules:1,weeks:r.b.weeks,multi:multi},lo!=null?{longOn:lo}:{});
  if(leg.sport==='run'&&lead)p.weeks=mspBricks(p,p.weeks,lead);
  return prepMake(p);
}
/* The preparation's own starts in the calendar, live ones. */
const mspStarts=id=>calList().filter(x=>x&&!x.off&&x.kind==='race'&&x.multi&&x.multi.id===id);
/* What a calendar entry is a leg of: {id, kind, dist} or null (the race food thread reads one start of it). */
const multiOf=x=>x&&x.multi&&x.multi.id&&mspRace(x.multi.kind,x.multi.dist)?{id:x.multi.id,kind:x.multi.kind,dist:x.multi.dist}:null;
/* The whole race a leg's start belongs to, for whoever asks how long a start is (race food, the season, the load rules):
   one start, one name, its legs in race order and its time, each leg at the speed of its own last 12 weeks (the plan's
   base). An Olympic triathlon is one start of 2.5–3 hours, not three under 90 minutes. null for a start of one sport. */
function multiRace(x){
  const m=multiOf(x); if(!m)return null;
  const legs=mspRace(m.kind,m.dist).map(([sp,km])=>({sport:sp,km:km})), plans=prepList().filter(p=>p.multi&&p.multi.id===m.id&&stpOk(p));
  const min=legs.map(l=>{const p=plans.find(q=>q.sports[0]===l.sport), v=p&&p.base&&p.base.kmh;return v>0?l.km/v*60:null});
  return{id:m.id,kind:m.kind,dist:m.dist,date:x.date,name:x.name||'',legs:legs,sports:[...new Set(legs.map(l=>l.sport))],
    km:stpR(legs.reduce((a,l)=>a+l.km,0)),dur:min.every(v=>v!=null)?Math.round(min.reduce((a,v)=>a+v,0)):null};
}
/* q: {kind, dist, date, days, size, pain, name}. The plans in the order they were made, or null when a leg cannot be made.
   Every leg is checked before anything is written; the preparation in force and the plans of these sports give way. */
function mspMake(q){
  const legs=mspLegs(q.kind,q.dist); if(!legs.length||STP_SIZES.indexOf(q.size)<0)return null;
  const S=mspSizes(q), row=S&&S.list.find(r=>r.size===q.size); if(!row||row.shut||S.stop)return null;
  /* what gives way goes first, so a plan about to be stopped does not push the new legs off their days (wkoBusy); its start
     of the same day goes with it. Should a leg still fail, those plans are put back as they were. */
  const old=mspOn(), mine=legs.map(l=>stpOn(l.sport)).filter(p=>p&&!(old&&p.multi&&p.multi.id===old.id)), back=[];
  if(old)mspStop(old.id);
  mine.forEach(function(p){const x=stpRace(p);prepStop(p.id);back.push(p.id);if(x&&!x.off&&x.date===q.date&&!x.multi)calOff(x.id)});
  const multi={id:uid(),kind:q.kind,dist:q.dist}, out=[], dd=mspDays(legs,q.dist,q.size,q.days,row.more), lo=mspLongOn(dd), sz=sp=>row.legs.find(x=>x.sport===sp).size;
  for(const leg of mspMakeOrder(legs)){
    const lead=leg.sport==='run'?out.find(p=>p.sports[0]==='bike'):null;
    const p=mspMakeOne(q,leg,sz(leg.sport),dd[leg.sport],multi,lead,lo[leg.sport]);
    if(!p){mspStop(multi.id);back.forEach(id=>prepDecide(id,{st:'on'}));return null}
    out.push(p);
  }
  /* aquathlon: the swim is made after the run, so its brick is laid once the swim's weeks are known */
  if(q.kind==='aqua'){const run=out.find(p=>p.sports[0]==='run'), sw=out.find(p=>p.sports[0]==='swim');if(run&&sw){const w=mspBricks(run,run.weeks,sw);if(JSON.stringify(w)!==JSON.stringify(run.weeks))prepRebuild(run.id,{weeks:w})}}
  mspFastCap(out.map(p=>prepGet(p.id)));
  return out.map(p=>prepGet(p.id));
}
/* A newcomer to any of the sports, or someone in pain, does no more than MSP_FAST fast sessions a week across all of
   them (load rules C5): each plan alone allows one, so with three the swim's goes easy, then the ride's. */
function mspFastCap(plans){
  if(!plans.some(p=>p.level==='new'||p.pain))return;
  const fast=s=>s.k==='tempo'||s.k==='int'||s.hard>0, by=sp=>plans.find(p=>p.sports[0]===sp);
  const order=['swim','bike'].map(by).filter(Boolean), keep={};
  plans.forEach(p=>{keep[p.id]=p.weeks});
  (plans[0].weeks||[]).forEach(function(w0){
    let n=plans.reduce((a,p)=>a+((p.weeks.find(w=>w.from===w0.from)||{}).slots||[]).filter(fast).length,0);
    for(const p of order){
      if(n<=MSP_FAST)break;
      keep[p.id]=keep[p.id].map(function(w){
        if(w.from!==w0.from||n<=MSP_FAST||w.from<weekStart(today()))return w;
        return Object.assign({},w,{slots:(w.slots||[]).map(function(x){
          if(n<=MSP_FAST||!fast(x)||addDays(w.from,x.d)<today())return x;
          n--;const v=x.km/(x.min/60);return Object.assign(stpSlot(p.sports[0],(p.by||{})[p.sports[0]]||'min',v,x.d,'easy',x.km,0),{s:x.s});
        })});
      });
    }
  });
  plans.forEach(p=>{if(JSON.stringify(keep[p.id])!==JSON.stringify(p.weeks))prepRebuild(p.id,{weeks:keep[p.id]})});
}
/* Stopping the preparation: every leg's plan, and its starts leave the calendar with it (one decision, not three). */
function mspStop(id){
  const l=prepList().filter(p=>p.multi&&p.multi.id===id&&prepLive(p));
  l.forEach(p=>prepStop(p.id));
  mspStarts(id).forEach(x=>calOff(x.id));
  return l.length;
}
const mspPlans=id=>prepList().filter(p=>p.multi&&p.multi.id===id&&prepLive(p)&&stpOk(p));
/* The preparation in force: the newest group with a plan of its own still running. */
function mspOn(){
  const l=prepList().filter(p=>p.multi&&p.multi.id&&prepLive(p)&&stpOk(p)).sort((a,b)=>b.made-a.made)[0]; if(!l)return null;
  const plans=mspPlans(l.multi.id);
  return{id:l.multi.id,kind:l.multi.kind,dist:l.multi.dist,date:l.to,name:(l.goal&&l.goal.name)||'',plans:plans};
}
/* The hours of week i of the preparation across its plans, counted from each plan's own weeks. */
function mspWeekHours(plans,i){return Math.round(plans.reduce((a,p)=>a+(mspMin(p.weeks)[i]||0),0)/6)/10}

/* ---------- the brick ---------- */
/* The run plan's weeks with, in each week that builds or peaks, a run of MSP_BRICK minutes straight after the lead sport's
   longest (the ride; the swim in an aquathlon). An easy run already on that day becomes the brick; otherwise the week's
   shortest easy run moves there. The kilometres the brick does not take go to the week's other easy runs, up to the
   most an ordinary run may be (STP_DAY.PART of the longest), and what is left after that stays on the run's own day as a
   shorter easy run when it is one (STP_DAY.MIN), so the week keeps its size. A day already behind is never
   moved or written (a recount on the way), nor is a week that holds a brick already. */
function mspBricks(p,weeks,lead){
  const dist=(p.multi||{}).dist, M=MSP_BRICK[dist]; if(!M||!lead||!Array.isArray(lead.weeks))return weeks;
  /* only days still to come are moved: today may be done already */
  const by=(p.by||{}).run||'min', T=today(), ahead=(w,d)=>addDays(w.from,d)>T;
  return weeks.map(function(w){
    if(w.light||w.phase==='base'||w.phase==='taper'||w.away)return w;
    const slots=w.slots||[]; if(slots.some(s=>s.brick))return w;
    const lw=lead.weeks.find(x=>x.from===w.from), ls=lw&&(lw.slots||[]).filter(s=>s.k==='long')[0]; if(!ls||!ahead(w,ls.d))return w;
    const on=slots.filter(s=>s.d===ls.d); if(on.some(s=>s.k!=='easy'))return w;
    const easy=on[0]||slots.filter(s=>s.k==='easy'&&s.min>0&&ahead(w,s.d)).sort((a,b)=>a.km-b.km)[0]; if(!easy)return w;
    const min=w.phase==='peak'?M[1]:M[0], v=easy.km/(easy.min/60), km=Math.max(STP_DAY.MIN.run/2,stpDn(Math.min(easy.km,v*min/60),STP_DAY.STEP.run));
    let left=stpR(easy.km-km);
    const long=Math.max(0,...slots.filter(s=>s.k==='long').map(s=>s.km)), most=long*STP_DAY.PART;
    const out=slots.filter(x=>x!==easy).map(function(x){
      if(left<=0||x.k!=='easy'||!ahead(w,x.d))return x;
      const add=Math.max(0,stpDn(Math.min(left,(most||x.km)-x.km),STP_DAY.STEP.run)); if(!add)return x;
      left=stpR(left-add);const xv=x.km/(x.min/60);return Object.assign(stpSlot('run',by,xv,x.d,'easy',stpR(x.km+add),0),{s:x.s});
    });
    /* what is still left: on its own day as a shorter run when it is one (STP_DAY.MIN); a run that already stood on the ride's
       day keeps the rest in the brick, as it was planned there */
    const stay=easy.d!==ls.d&&left>=STP_DAY.MIN.run, bk=stay||easy.d!==ls.d?km:stpR(km+left);
    /* each run of a week keeps its own number (the calendar's id is plan, week and number): the brick takes a free one */
    const used=out.map(x=>x.s).concat(stay?[easy.s]:[]), sid=easy.d===ls.d||!stay?easy.s:used.indexOf(ls.d)<0?ls.d:Math.max(7,...used)+1;
    out.push(Object.assign(stpSlot('run',by,v,ls.d,'easy',bk,0),{s:sid,brick:lead.sports[0]}));
    if(stay)out.push(Object.assign(stpSlot('run',by,v,easy.d,'easy',left,0),{s:easy.s}));
    return Object.assign({},w,{slots:out.sort((a,b)=>a.d-b.d)});
  });
}
/* A recount of the run plan (start-plan.js stpAgain) keeps its bricks: they are laid again over the new weeks, and a brick
   still ahead in a week that has no easy run left to move keeps its place as it was. */
function mspAgain(p,weeks){
  if(!p||!p.multi)return weeks;
  if(p.sports[0]!=='run')return mspFastLeft(p,weeks);
  const lead=mspPlans(p.multi.id).find(x=>x.sports[0]===(p.multi.kind==='aqua'?'swim':'bike')); if(!lead)return weeks;
  const T=today();
  return mspBricks(p,weeks,lead).map(function(w){
    if((w.slots||[]).some(s=>s.brick))return w;
    const o=(p.weeks||[]).find(x=>x.from===w.from), b=o&&(o.slots||[]).find(s=>s.brick&&addDays(o.from,s.d)>=T); if(!b)return w;
    const sl=w.slots||[], same=sl.find(s=>s.d===b.d); if(same&&same.k!=='easy')return w;
    const used=sl.map(x=>x.s), x=Object.assign({},b,{s:used.indexOf(b.s)<0?b.s:Math.max(7,...used)+1});
    return Object.assign({},w,{slots:sl.filter(s=>s!==same).concat([same?Object.assign({},x,{km:stpR(Math.max(x.km,same.km)),min:Math.max(x.min,same.min)}):x]).sort((a,c)=>a.d-c.d)});
  });
}
/* A recount of the swim or the ride keeps the count of fast sessions across the sports (mspFastCap): what the other
   plans already hold this week leaves this one the rest, the run keeping its own. */
function mspFastLeft(p,weeks){
  const all=mspPlans(p.multi.id), others=all.filter(x=>x.id!==p.id); if(!all.concat([p]).some(x=>x.level==='new'||x.pain))return weeks;
  const fast=s=>s.k==='tempo'||s.k==='int'||s.hard>0, T=today(), sp=p.sports[0], by=(p.by||{})[sp]||'min';
  return weeks.map(function(w){
    let n=others.reduce((a,o)=>a+((o.weeks.find(x=>x.from===w.from)||{}).slots||[]).filter(fast).length,0)+(w.slots||[]).filter(fast).length;
    if(n<=MSP_FAST)return w;
    return Object.assign({},w,{slots:(w.slots||[]).map(function(x){
      if(n<=MSP_FAST||!fast(x)||addDays(w.from,x.d)<T)return x;
      n--;const v=x.km/(x.min/60);return Object.assign(stpSlot(sp,by,v,x.d,'easy',x.km,0),{s:x.s});
    })});
  });
}
/* After the ride's plan (the swim's in an aquathlon) is changed by hand: a brick still ahead goes to the day of that week's
   longest ride, or becomes a plain easy run where there is none. A write, called only where a tap changed the lead plan. */
function mspRelay(id){
  const L=prepGet(id); if(!L||!L.multi||L.sports[0]!==(L.multi.kind==='aqua'?'swim':'bike'))return null;
  const run=mspPlans(L.multi.id).find(p=>p.sports[0]==='run'); if(!run)return null;
  const T=today();
  const weeks=run.weeks.map(function(w){
    const b=(w.slots||[]).find(s=>s.brick&&addDays(w.from,s.d)>T); if(!b)return w;
    const lw=L.weeks.find(x=>x.from===w.from), ls=lw&&(lw.slots||[]).find(s=>s.k==='long'); if(ls&&ls.d===b.d)return w;
    const free=ls&&addDays(w.from,ls.d)>T&&!(w.slots||[]).some(s=>s!==b&&s.d===ls.d);
    const x=Object.assign({},b,free?{d:ls.d}:{brick:null});
    return Object.assign({},w,{slots:w.slots.map(s=>s===b?x:s).sort((a,c)=>a.d-c.d)});
  });
  return JSON.stringify(weeks)!==JSON.stringify(run.weeks)?prepRebuild(run.id,{weeks:weeks}):null;
}
