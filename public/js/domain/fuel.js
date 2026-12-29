/* OVERHUMAN — carbohydrate by the kind of day, and around a long session
   Layer rule: files under domain/ and core/ never touch the DOM.

   Spec: docs/brain-spec.md §4 (B2). Task P4 of the brain plan.

   1. THE KIND OF DAY (§4.1) — from the day's training load (domain/train-load.js,
      `loadDays`) and the minutes of endurance work that day:
        rest   load < 20                                  part 3   3–5 g/kg
        train  load 20–90                                 part 5   5–7 g/kg
        hard   load > 90, or endurance ≥ 90 min           part 7   6–10 g/kg
        long   endurance > 240 min                        part 9   8–12 g/kg
      (Burke, Hawley, Wong, Jeukendrup 2011, J Sports Sci 29(S1):S17 — the g/kg
      ranges; the parts 3:5:7:9 sit inside them.)
      A day gone is what happened. A day to come is what is planned: the
      workouts that stand in the plan for it (domain/one-week.js) by their
      Load and minutes, and beside them the week's training plan
      (weekTrainPlan — habit or the person's marks) with the median load of
      that weekday over the last six weeks; the harder of the two. While the load model is not loaded (`loadDays` absent) the
      plan alone decides: train or rest, as before.

   2. THE SPLIT (§4.2) — the week's carbohydrate (7 × the day's goal) is shared
      in proportion to the parts, then held: no day under 0.75 × the mean or
      under the energy floor's carbohydrate, none over 1.75 × the mean. A day
      held at a bound keeps it; the rest is shared again among the others until
      nothing moves (water-filling). Whole grams at the end, by largest
      remainder, so the week adds up exactly and no day is more than a gram off
      its share. No room at all (the floor sits on the mean) or every day the
      same part → flat.

   3. AROUND A LONG SESSION (§4.3) — fuelAdvice: before, during, after.
      Jeukendrup 2014, Sports Med 44(S1):S25; Burke 2011; Henselmans 2022,
      Nutrients 14:856 (a gym session up to 90 min needs nothing during).

   Returns codes and numbers only; the words live in the screens' keys.   */

const FUEL={  // @source S04
  PART:{rest:3,train:5,hard:7,long:9},
  GKG:{rest:[3,5],train:[5,7],hard:[6,10],long:[8,12]},   // Burke 2011
  LOAD_TRAIN:20,      // a day under this load is a rest day
  LOAD_HARD:90,       // over this, a hard day
  END_HARD:90,        // minutes of endurance work that make a day hard
  END_LONG:240,       // over this, a long day
  LO:0.75, HI:1.75,   // a day stays within these shares of the week's mean
  WEEKS:6,            // weeks of history behind a planned day's load
  HARD_PER_H:70       // load per hour from which a session counts as hard (§4.3)
};
const FUEL_ORDER=['rest','train','hard','long'];
const fuelMax=(a,b)=>FUEL_ORDER.indexOf(a)>=FUEL_ORDER.indexOf(b)?a:b;
const FUEL_ENDUR={bike:1,run:1,swim:1};

/* Minutes of endurance work on a day (bike, run, swim — endur-stats' sports).
   Reads ST.activities without creating it. */
function fuelEndurMin(d){
  /* All days at once, once per state (stMemo, core/store.js): the day strip
     asks for 42 days, and each walked every activity. */
  const by=stMemo('fuelEndurMin',[],function(){
    const o={};
    ((ST&&ST.activities)||[]).forEach(function(a){
      if(!a||!a.date)return;
      const sp=typeof actSport==='function'?actSport(a.type):a.type;
      const v=+a.dur;
      if(FUEL_ENDUR[sp]&&isFinite(v)&&v>0)o[a.date]=(o[a.date]||0)+v;
    });
    return o;
  });
  return by[d]||0;
}
/* The kind a load and endurance minutes make, before any plan is consulted. */
function fuelKindOf(load,endMin){
  if(endMin>FUEL.END_LONG)return'long';
  if(endMin>=FUEL.END_HARD)return'hard';
  if(load==null||!isFinite(load))return null;
  if(load>FUEL.LOAD_HARD)return'hard';
  return load>=FUEL.LOAD_TRAIN?'train':'rest';
}
const fuelMedian=a=>{const s=a.slice().sort((x,y)=>x-y),n=s.length;return n?(n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2):null};

/* The kind of each day of the week starting `ws`. Kept between draws
   (stMemo, core/store.js): the Food tab's day strip asks it for every one of
   its 42 days, and each answer walks 7 weeks of activities and sessions. */
function fuelWeekKinds(ws){const r=fuelWeekWhy(ws), o={};Object.keys(r).forEach(function(d){o[d]=r[d].kind});return o}
/* Each day with where its kind comes from: {kind, src, min, load}.
     done    what happened on it                    plan    what stands in the plan for it (domain/one-week.js)
     missed  a day behind whose planned workout was not done: it keeps the kind it had that morning, so the target a
             person ate to does not fall after the fact, and the days ahead do not jump
     habit   the usual of that weekday over six weeks, strength, runs, rides and swims alike
     mark    the person's own mark for the day       none    nothing known: a rest day
   min: minutes of endurance work behind it, load: the Load. */
function fuelWeekWhy(ws){return stMemo('fuelWeekWhy',[ws],function(){return fuelWeekKindsCalc(ws)})}
function fuelWeekKindsCalc(ws){
  const plan=weekTrainPlan(ws), t=today(), out={}, ill=(typeof WKO_ON==='object'&&WKO_ON.ill)&&typeof illNow==='function'&&!!illNow();
  const hasLoad=typeof loadDays==='function', sw=typeof WKO_ON==='object'?WKO_ON:{}, one=sw.food&&typeof wkoWeek==='function'?wkoWeek(ws):null;
  let L={};
  if(hasLoad){
    try{L=loadDays(addDays(ws,-7*FUEL.WEEKS),addDays(ws,6))||{}}catch(e){L={}}
  }
  const loadOn=d=>L[d]&&isFinite(+L[d].total)?+L[d].total:0, mark=d=>typeof planMark==='function'?planMark(d):null;
  /* what the rows of a day ask for: {n, load, known, min} */
  const ask=(d,st)=>{const o={n:0,load:0,known:true,min:0};if(one){const D=one.days.find(x=>x.date===d);(st==='missed'?D.missed:D.rows.filter(r=>r.st!=='done')).forEach(function(r){o.n++;if(r.load!=null&&isFinite(r.load))o.load+=r.load;else o.known=false;if(FUEL_ENDUR[r.sport])o.min+=r.min||0})}return o};
  /* a week with a run, ride or swim in its plan: the plan says when those are, and habit only speaks for strength */
  const led=!!one&&one.days.some(x=>x.rows.concat(x.missed).some(r=>r.st!=='done'&&r.st!=='likely'&&FUEL_ENDUR[r.sport]));
  for(let i=0;i<7;i++){
    const d=addDays(ws,i), end=fuelEndurMin(d);
    const done=fuelKindOf(hasLoad?loadOn(d):null,end);
    let k, src='none', min=end, load=loadOn(d);
    if(d<t){
      k=done||(plan[d]?'train':'rest');if(done&&done!=='rest'||plan[d])src='done';
      const M=ask(d,'missed');
      if(M.n){const was=fuelKindOf(M.known&&hasLoad?M.load:null,M.min)||'train';if(FUEL_ORDER.indexOf(was)>FUEL_ORDER.indexOf(k)){src='missed';min=M.min;load=M.load}k=fuelMax(k,was)}
    }else{
      let want=plan[d]?'train':'rest';
      src=mark(d)!==null?'mark':plan[d]?'habit':'none';
      const past=[], mins=[];for(let w=1;w<=FUEL.WEEKS;w++){past.push(loadOn(addDays(d,-7*w)));mins.push(fuelEndurMin(addDays(d,-7*w)))}
      if(plan[d]&&hasLoad)want=fuelMax('train',fuelKindOf(fuelMedian(past),0)||'train');
      /* the usual run, ride or swim of this weekday, where no plan says when they are and the day is not marked as rest
         (docs/brain-spec.md 4.1: with no plan, the middle of this weekday over six weeks) */
      if(sw.food&&!led&&mark(d)!==false){
        const hm=fuelMedian(mins), hk=hm>0?fuelKindOf(hasLoad?fuelMedian(past):null,hm)||'train':'rest';
        if(FUEL_ORDER.indexOf(hk)>FUEL_ORDER.indexOf(want)){want=hk;src='habit';min=hm;load=fuelMedian(past)}
      }
      /* what stands in the plan for the day comes first: the run, ride or swim of a plan to a start, an entry of the
         calendar, the gym day on its likely date — read from the one week every module reads. A day the person marked
         as rest stays theirs. */
      const P=mark(d)===false?null:ask(d,'ahead');
      if(P&&P.n){
        const pk=fuelKindOf(P.known&&hasLoad?P.load:null,P.min)||'train';
        if(FUEL_ORDER.indexOf(pk)>=FUEL_ORDER.indexOf(want)){src='plan';min=P.min;load=P.load}
        want=fuelMax(want,pk);
      }
      /* an illness that still lasts is one stop for every module (domain/ill.js illNow; check 5 point 5: food gave a
         training day on 14 of 30 ill days): until the person says they are better no coming day is fed as a workout
         that will not be done. What is done all the same counts as done. */
      if(ill){want='rest';src='ill';min=0;load=0}
      k=done?fuelMax(done,want):want;
      if(done&&FUEL_ORDER.indexOf(done)>=FUEL_ORDER.indexOf(want)&&done!=='rest'){src='done';min=end;load=loadOn(d)}
    }
    out[d]={kind:k,src:src,min:min,load:load};
  }
  return out;
}
function fuelDayWhy(d){return fuelWeekWhy(weekStart(d))[d]}
function dayKindOf(d){return fuelWeekKinds(weekStart(d))[d]}

/* Shares `mean × parts.length` grams between days in proportion to `parts`,
   each day held to [max(LO × mean, minC), HI × mean]. Whole grams, the sum
   exact. null when there is nothing to move (all parts equal) or no room. */
function carbSplit(mean,parts,minC){
  const n=parts.length, B=Math.round(mean*n);
  if(!(mean>0)||!n||parts.every(function(p){return p===parts[0]}))return null;
  const lo=Math.max(FUEL.LO*mean,minC>0?minC:0), hi=FUEL.HI*mean;
  if(lo*n>=B||lo>=hi)return null;
  /* water-filling: hold the days that cross a bound, share the rest again */
  const fix=new Array(n).fill(null), held=new Array(n).fill(false);
  for(let guard=0;guard<=n;guard++){
    let rest=B, sp=0;
    for(let i=0;i<n;i++){if(fix[i]!=null)rest-=fix[i];else sp+=parts[i]}
    if(sp<=0)break;
    let moved=false;
    const v=parts.map(function(p,i){return fix[i]!=null?fix[i]:rest*p/sp});
    for(let i=0;i<n;i++)if(fix[i]==null&&v[i]<lo){fix[i]=lo;held[i]=true;moved=true}
    if(!moved)for(let i=0;i<n;i++)if(fix[i]==null&&v[i]>hi){fix[i]=hi;held[i]=true;moved=true}
    if(!moved){for(let i=0;i<n;i++)if(fix[i]==null)fix[i]=v[i];break}
  }
  /* whole grams by largest remainder, shared days first; a held day rounds
     inward so it stays in bounds and takes a gram only when nothing else can */
  const loG=Math.ceil(lo-1e-9), hiG=Math.floor(hi+1e-9);
  const rem=i=>fix[i]-Math.floor(fix[i]+1e-9);
  const g=fix.map(function(x){return Math.min(hiG,Math.max(loG,Math.floor(x+1e-9)))});
  let left=B-g.reduce(function(s,x){return s+x},0);
  /* a gram to give goes to the largest remainder; a gram to take back (a held
     day rounded inward, up) comes off the smallest. Ties: the harder day. */
  const up=left>0;
  const order=fix.map(function(x,i){return i}).sort(function(a,b){
    return (up?rem(b)-rem(a):rem(a)-rem(b))||(up?parts[b]-parts[a]:parts[a]-parts[b])||(a-b)});
  [false,true].forEach(function(h){
    const ix=order.filter(function(i){return held[i]===h});
    for(let pass=0;left!==0&&ix.length&&pass<ix.length*Math.max(1,Math.abs(left))*2;pass++){
      const i=ix[pass%ix.length];
      if(left>0&&g[i]<hiG){g[i]++;left--}
      else if(left<0&&g[i]>loG){g[i]--;left++}
    }
  });
  return left===0?g:null;
}

/* Where a day's carbohydrate sits against the science for its kind (§4.2 step 5):
   {gkg, lo, hi, under}. On a cut under is expected, not a fault. null without weight. */
function carbsVsScience(c,kind,kg){
  const r=FUEL.GKG[kind]; if(!r||!(kg>0)||!(c>=0))return null;
  const gkg=Math.round(c/kg*10)/10;
  return {gkg,lo:r[0],hi:r[1],under:gkg<r[0]};
}

/* Before, during and after one session (§4.3). durMin minutes; loadPerHour
   from the load model (hard from HARD_PER_H); gym:true for a strength session;
   nextInH hours to the next session. Everything sits inside the day's target. */
function fuelAdvice(o){
  o=o||{};
  const dur=+o.durMin; if(!isFinite(dur)||dur<=0)return null;
  const kg=+o.kg, lph=+o.loadPerHour, hard=isFinite(lph)&&lph>=FUEL.HARD_PER_H;
  let during;
  if(dur<60||(o.gym&&dur<=90))during=[0,0];
  else if(dur<90)during=hard?[30,30]:[0,0];
  else if(dur<=150)during=hard?[60,60]:[30,30];
  else during=[60,90];
  const before={gPerKg:[1,4]};
  if(kg>0)before.g=[Math.round(kg),Math.round(kg*4)];
  const nx=o.nextInH==null?NaN:+o.nextInH;
  const after=isFinite(nx)&&nx>=0&&nx<8?{gPerKgH:[1.0,1.2]}:null;
  if(after&&kg>0)after.gPerH=[Math.round(kg*1.0),Math.round(kg*1.2)];
  return {before,during:{gPerH:during},after};
}
