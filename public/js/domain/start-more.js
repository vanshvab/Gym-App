/* OVERHUMAN — the running plans with no start that hold the usual week, and a trail that is climbed step by step
   (Ivan, 30 Dec, of the picture bez-startu-i-treil: «Гарно. Подобається»)

   Both stand on domain/start-free.js and are counted by domain/start-plan.js inside its limits.
     p.mode    a plan with no start (p.free 'base') that does not grow:
       'keep'    the form is kept on fewer kilometres, one fast run stays; p.amt says how many: 'min', 'need', 'now'
       'fast'    the usual kilometres, up to two fast runs
       'hills'   the usual kilometres, one run of hills, six weeks
     p.hold    {week, long}: the week and the longest run the plan was made from. What is asked for is always a share of
               these, so counting again or eight weeks more never shrinks a week that was already made smaller
     p.ground  where a trail runner has climbs: 'hills' trails near by, 'hill' one hill, 'flat' none. With it the climb of a
               kilometre grows week by week from the person's own to the start's, and a short downhill run stands every week.
               A plan made before it has no `ground` and stays as it was.
     p.up0     metres climbed in a kilometre of the person's own runs when the plan was made

     stmHold(H, mode, amt, n, sp)   the biggest week and the longest run of such a plan on n days
     stmQ(q), stmBuild(q)           what it is counted from, and its weeks: {o, b, stop, none}; none: the kilometres are too few for
                                    its fast run
     stmMake(q), stmMore(p)         the plan made; the same once more
     stmUsualUp(sp)                 metres a kilometre in the person's own runs
     stmTrail(weeks, q)             the weeks as they are run on a trail
     stmClimb(s, d)                 one flat run as a shorter one that climbs d metres a kilometre, by feel
     stmFlat(p, ...)                what was done on a trail in the flat kilometres the plan is counted in

   Layer rule: domain/ never touches the DOM. */

/* Weeks at a time; the share of the usual week that keeps the form; the least an ordinary run has when kilometres are few
   (KM: a shorter one has no room for its fast part, so there are fewer runs instead); hills: climbs in the first week, one
   more each week. @source S1120 */
const STM_MODE={keep:{WEEKS:8,AMT:{min:.5,need:.67,now:1}},fast:{WEEKS:8},hills:{WEEKS:6,REPS:5},KM:4.5};
/* Metres a kilometre when the person's own runs do not say (fewer than N with a climb); the start's own climb is reached
   this many weeks before the last ones begin. @source S1121 */
const STM_CLIMB={OWN:10,N:3,BEFORE:2};
/* The downhill run: from this week, pieces of two minutes down and two easy back up, three to six; none in the last days
   before the start. @source S1122 */
const STM_DOWN={FROM:3,SEC:120,REST:120,N:[3,6],EVERY:2,LAST:14,EASY:600};
const STM_GROUNDS=['hills','hill','flat'];
const STM_MODES=['keep','fast','hills'], stmMode=p=>p&&p.free==='base'&&STM_MODES.indexOf(p.mode)>=0?p.mode:'';
/* How many runs a week of so many kilometres has room for. */
const stmRuns=(week,n)=>clamp(Math.floor(week/STM_MODE.KM+1e-6),Math.min(2,n),n);
const stmGround=v=>STM_GROUNDS.indexOf(v)>=0?v:'';

/* Fast runs a week a plan may hold. In a plan to run faster two are the person's to choose even where one is advised (Ivan, 30 Dec:
   «Може не рекомендувати, але точно не обмежувати»); after pain it is one everywhere. */
const stmFastMax=(mode,level,pain,days)=>mode==='time'?bkfFastMax(level,pain,days):mode==='fast'&&!pain?2:stpFastMax(level,pain,days);

/* ---------- the week held ---------- */
const stmAmt=v=>STM_MODE.keep.AMT[v]?v:bkfHr(v)?bkfHr(v):'need', stmAmtOf=(mode,v)=>swfIs(mode)?swfAmt(mode,v):stmAmt(v), stmHasAmt=m=>m==='keep'||bkfTimed(m)||swfTimed(m)||m==='sopen';
/* On few days the longest has to be long enough for the rest to fit beside it (STP_DAY.PART), and never over the person's own.
   A plan to run faster takes no more than that for it: its fast runs need the kilometres. */
function stmHold(H,mode,amt,n,sp){
  if(swfIs(mode))return swfHold(H,mode,amt,n);         // a swim's programs (domain/swim-free.js)
  if(bkfIs(mode))return bkfHold(H,mode,amt,n);         // a ride's programs (domain/bike-free.js)
  const c=mode==='keep'?STM_MODE.keep.AMT[stmAmt(amt)]:1, week=Math.max(H.week*c,Math.min(H.week,n*STP_DAY.MIN[sp]));
  const m=stmRuns(week,n);
  return{week:stpR(week),long:stpR(Math.min(H.long,Math.max(mode==='fast'?0:H.long*c,week/(1+STP_DAY.PART*(m-1))))),runs:m};
}
/* q: {sport, mode, amt, days, pain, longOn, fast, kinds, H}. H: the usual week kept from an earlier plan. */
function stmQ(q){
  const B=stpBase(q.sport), H=q.H||{week:B.week,long:B.long}, own={diff:q.mode==='fast'?'hard':null,kinds:q.mode==='hills'?['hill']:q.kinds&&q.kinds.length?q.kinds:null};
  return Object.assign({},q,{km:stpGoals(q.sport)[0][0],date:addDays(stpFrom(),7*STF_BASE.FAR-1),race:'',size:ageClassNow()==='adult'?'mid':'easy',H:H,own:own,
    hold:stmHold(H,q.mode,q.amt,q.days.length,q.sport),steady:q.mode,fast:q.fast!=null?q.fast:swfIs(q.mode)?swfFast(q.mode,B.level,q.pain,q.days):bkfIs(q.mode)?bkfFast(q.mode,B.level,q.pain,q.days):q.mode==='fast'?stpFastMax(B.level,q.pain,q.days):1});
}
function stmBuild(q){
  const Q=stmQ(q), stop=stpStop(q.sport); if(stop)return{stop:stop};
  const o=stpAll(Q), no=stpShut(o); if(no)return{stop:no};
  const b=stpBuild(o), weeks=b.weeks.slice(0,STM_MODE[q.mode].WEEKS);
  return{Q:Q,o:o,none:Q.fast>0&&!weeks.some(w=>w.slots.some(s=>s.hard>0)),b:Object.assign({},b,{weeks:weeks,ok:true,top:{week:stpR(Math.max(0,...weeks.map(stpKm))),long:stpFarOf(weeks)}}),stop:null};
}
function stmMake(q){
  const S=stmBuild(q); if(S.stop||!S.b.weeks.some(w=>w.slots.length))return null;
  const Q=S.Q, o=S.o, old=stpOn(q.sport), w=S.b.weeks; if(old)prepStop(old.id);
  return prepMake(Object.assign({free:'base',mode:q.mode,hold:Q.H,goal:{km:Q.km,sec:null,name:''},race:'',far:Q.date,sports:[q.sport],level:o.base.level,from:o.from,to:addDays(w[w.length-1].from,6),by:{[q.sport]:o.by},
    base:stpKeep(o.base),gym:o.gym,size:Q.size,days:q.days.slice().sort((a,b)=>a-b),pain:!!q.pain,rules:1,weeks:w,own:stpOwn({own:Q.own}),fast:Q.fast},stmHasAmt(q.mode)?{amt:stmAmtOf(q.mode,q.amt)}:{},q.where&&!swfIs(q.mode)?{where:bkfWhere(q.where)}:{},swfKeep(q),q.longOn!=null&&q.days.indexOf(q.longOn)>=0?{longOn:q.longOn}:{}));
}
/* The form is kept against the week it was made from; the others go on from what is run now. */
function stmMore(p){
  const mode=stmMode(p), own=stpOwn(p); if(!mode)return null;
  return stmMake({sport:p.sports[0],mode:mode,amt:p.amt,days:p.days,pain:p.pain,longOn:p.longOn,fast:p.fast,kinds:mode==='keep'?own.kinds:null,where:p.where,tech:p.tech,sty:p.sty,H:mode==='keep'?p.hold:null});
}

/* ---------- a trail, step by step ---------- */
function stmUsualUp(sp){
  const T=today(), l=stpActs(sp,addDays(T,1-STP_LEVEL.DAYS),T).filter(a=>+a.rec.elev>0);
  return l.length<STM_CLIMB.N?STM_CLIMB.OWN:Math.round(stpSum(l.map(a=>+a.rec.elev))/stpSum(l.map(a=>a.km)));
}
/* Metres a kilometre in week w of n: from the person's own to the start's, and no less than the start asks from then on. */
function stmDens(w,n,taper,from,to){
  const last=Math.max(2,n-taper-STM_CLIMB.BEFORE); if(from>=to)return to;
  return from+(to-from)*Math.min(1,(w-1)/(last-1));
}
/* A pace says nothing on a climb: its metres become the seconds they take, with no target. A pulse stays. */
function stmByFeel(s){
  if(!s.st||!s.st.some(x=>x[4]==='m'||Array.isArray(x[1])&&x[1].some(y=>y[4]==='m')))return s;
  if(s.st.length===1)return Object.assign({},s,{st:null,zone:2});
  const thr=stpThr(s.sp), one=x=>x[4]==='m'?[x[0],Math.max(60,Math.round(x[1]/(thr*(x[2]+x[3])/200)/60)*60)]:x;
  return Object.assign({},s,{st:s.st.map(x=>Array.isArray(x[1])?[x[0],x[1].map(one)]:one(x))});
}
function stmClimb(s,d){
  if(!(d>0))return s;
  const f=1+d/stfPer(s.sp), step=STP_DAY.STEP[s.sp]||.5, real=stpDn(s.km/f,step)||stpR(s.km/f);
  return Object.assign({},stmByFeel(s),{km:real,up:Math.round(real*d/10)*10,eff:s.km});
}
/* The easy run of the week that becomes the downhill one: not beside the longest or fast work, on a day with no legs if there is one. */
function stmDownDay(w,prev,legs){
  const all=w.slots, sore=[].concat(...all.filter(s=>s.k==='long'||s.hard>0).map(s=>[s.d-1,s.d+1])), before=prev&&prev.slots.some(s=>s.d===6&&(s.k==='long'||s.hard>0));
  const l=all.filter(s=>s.k==='easy'&&!s.f&&sore.indexOf(s.d)<0&&!(before&&s.d===0));
  return l.find(s=>!stpLeg(s.d,legs))||l[0]||null;
}
function stmDownSlot(s,w,light,leg){
  const D=STM_DOWN, one=D.SEC+D.REST, want=light?D.N[0]:Math.min(D.N[1],D.N[0]+Math.floor((w-D.FROM)/D.EVERY)), n=Math.min(want,Math.floor((s.min*60-D.EASY)/one)); if(n<D.N[0])return null;
  const left=s.min*60-n*one, warm=Math.round(left*.6/60)*60;
  return Object.assign({},s,{f:'down',zone:null,st:[['warm',warm],[n,[['work',D.SEC],['rest',D.REST]]],['cool',left-warm]]},leg?{leg:true}:{});
}
/* q: {km, up, ground, up0, date, taper, legs, pain}. The weeks come in the flat kilometres they were counted in.
   The short runs of the last week stay flat. */
function stmTrail(weeks,q){
  const n=weeks[weeks.length-1].w, to=stfPerKm(q.km,q.up), from=Math.min(q.up0==null?STM_CLIMB.OWN:q.up0,to), legs=q.legs||[];
  return weeks.map(function(w,i){
    const d=stmDens(w.w,n,q.taper,from,to), all=q.ground==='hills'&&w.w<n, any=q.ground!=='flat', last=addDays(q.date,-STM_DOWN.LAST);
    const down=any&&q.sport!=='bike'&&!q.pain&&w.w>=STM_DOWN.FROM&&!w.away?stmDownDay(w,weeks[i-1],legs):null;
    return Object.assign({},w,{slots:(w.slots||[]).map(function(s){
      if(s===down&&addDays(w.from,s.d)<last){const x=stmDownSlot(s,w.w,w.light,stpLeg(s.d,legs));if(x)return x}
      return any&&(s.k==='long'||all&&s.k==='easy'&&!s.f)?stmClimb(s,d):s;
    })});
  });
}
/* A trail's weeks by whichever rule its plan was made with. */
const stmTrailOf=(weeks,q)=>stmGround(q.ground)?stmTrail(weeks,q):stfTrail(weeks,q.km,q.up);
const stmTrailQ=(p,to,ground)=>({sport:p.sports[0],km:p.goal.km,up:p.goal.up,ground:ground||p.ground,up0:p.up0,date:to,taper:stpGoal(p.sports[0],stpGk(p)).taper,legs:stpGym().legs,pain:p.pain});
const stmUpOf=w=>stpSum((w.slots||[]).map(s=>s.up||0));
/* The flat kilometres of a week or a run as the plan counted them. */
const stmEffOf=s=>s.eff>0?s.eff:s.km||0, stmEffWk=w=>stpSum((w.slots||[]).map(stmEffOf));
/* What was run on a trail, in the kilometres the plan is counted in: by its own climb when it is known, else as the plan's own
   run of that day; a day with neither stays as it is. */
function stmFlat(p,a){
  if(!stmGround(p.ground))return a.km;
  if(a.rec&&+a.rec.elev>0)return stfEff(a.km,+a.rec.elev,p.sports[0]);
  const w=p.weeks.find(y=>a.date>=y.from&&a.date<=addDays(y.from,6)), s=w&&(w.slots||[]).find(y=>addDays(w.from,y.d)===a.date);
  return s&&s.eff>0&&s.km>0?stpR(a.km*s.eff/s.km):a.km;
}
