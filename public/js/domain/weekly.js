/* OVERHUMAN — the weekly report
   Layer rule: files under domain/ and core/ never touch the DOM.

   What a lifter used to put together by hand every Friday from the watch,
   the food log and the mirror, counted by rules from their own records.

   weeklyPref()          when the report is due: {dow, hour} — dow 0 is
                         Monday … 6 Sunday. Friday 18:00 until the lifter
                         picks another (ST.settings.weekly, through save()).
   weeklyWindow(now,p)   the seven days the report covers: seven whole days
                         ending the day BEFORE the last due day whose hour has
                         come. {from, to}. With the default Friday 18:00 that
                         is Friday to Thursday. The due day itself is not over
                         at 18:00: it used to count that day's sessions but not
                         its food (an unfinished day), and the same report read
                         differently the next morning (audit N2). Every part
                         now reads the same finished days, so a report does
                         not change once it is due.
   weeklyFacts(from)     the report for the seven days from `from`. Every part
                         is null when the records do not carry it — the screen
                         says "no data", the rules never guess:
       sessions   done (counted sessions) and the plan's days a week
       weight     the trend weight at the end of the week and a week before
                  (trendSeries / trendAt, the food engine's line), the pace —
                  the same 21-day straight line the analysis shows
                  (weightPace, domain/training.js) — and, for the week that is now, the pace
                  the phase asks for (checkIn)
       food       mean kcal and protein over finished, counted days (4+),
                  against the mean of those days' own targets (dayTargets,
                  which reads the targets in force on each day, dayTargetOn in
                  domain/nutrition.js) — never today's target laid over a week
                  eaten under another (audit N1)
       volume     direct sets per muscle against its MEV and MRV, for every
                  muscle that was trained or that the plan trains
       lifts      the lifts trained this week, each read by liftTrend()
                  (domain/training.js) as of the week's last day: the best of
                  its last three sessions against the three before, up /
                  flat / down — the rule the Analysis card and the progress
                  list use, catalogue movements only
       recovery   the watch's sleep, HRV and resting heart rate this week
                  against the 30 days before (rcvMean)
       photos     the body photos taken in the week (dates, poses)
   weeklyDecisions(f)    two or three decisions for next week, by rules,
                         each one something the app can do with one tap
                         (weeklyApply): sets off a muscle above MRV, sets on a
                         muscle under MEV, and the food engine's own new
                         calorie target when the check-in moved it.
   weeklySummary(f)      what worked, what did not, the focus: the rules'
                         short version, as keys of data/strings/weekly.js.

   An AI may say the summary and the decisions in its own words
   (data/ai-coach.js, worker/ai-coach.js); it is shown these facts and
   nothing else, and a reply with a figure that is not in them is thrown
   away. It decides nothing: the decisions and their numbers are these.   */

const WEEKLY_DEFAULT={dow:4,hour:18};            // Friday, 18:00
const WEEKLY_KCAL_STEP=50;                       // a smaller change is noise, not a decision
const WEEKLY_MAX_DEC=3;

function weeklyPref(){
  const w=ST.settings&&ST.settings.weekly;
  const ok=w&&Number.isInteger(w.dow)&&w.dow>=0&&w.dow<=6&&Number.isInteger(w.hour)&&w.hour>=0&&w.hour<=23;
  return ok?{dow:w.dow,hour:w.hour}:{dow:WEEKLY_DEFAULT.dow,hour:WEEKLY_DEFAULT.hour};
}
const weeklyIso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');

/* The seven whole days ending the day before the last due day whose hour
   has come. */
function weeklyWindow(now,p){
  now=now||new Date(); p=p||weeklyPref();
  const d=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const dow=(d.getDay()+6)%7;
  let back=(dow-p.dow+7)%7;
  if(back===0&&now.getHours()<p.hour)back=7;
  d.setDate(d.getDate()-back-1);
  const to=weeklyIso(d); d.setDate(d.getDate()-6);
  return{from:weeklyIso(d),to:to};
}

const weeklyR=(x,dg)=>{const q=Math.pow(10,dg==null?1:dg);return Math.round(x*q)/q};

function weeklyFacts(from){
  const to=addDays(from,6), f={week:from,to:to};
  const sess=ST.sessions.filter(s=>s.date>=from&&s.date<=to);
  const m=ST.mesos.find(x=>x.active);
  f.sessions={done:sess.filter(sessionCounted).length,plan:m&&m.days&&m.days.length?m.days.length:null};
  f.weight=weeklyWeight(from,to);
  f.food=weeklyFood(from,to);
  f.foodLog=weeklyFoodLog(from,to);
  f.volume=weeklyVolume(sess,m);
  f.easy=weeklyEasy(sess,f.volume);
  /* The same sets as f.volume, kept as a weekly figure per muscle with the
     indirect half-sets beside them, for the distribution radar (ui/radar.js
     and domain/distribution.js). One week, so `weeks` is 1. */
  f.dist=distSets(sess,1);
  f.lifts=weeklyLifts(from,to);
  f.recovery=weeklyRecovery(from,to);
  /* Readings that came from Garmin's API, either way in (ui/screen-garmin.js marks
     them via:'garmin_starter' or 'garmin_personal'), stay out of what the AI is
     shown: the rules use them and the AI does not, as privacy.html says. */
  f.recGarmin=weeklyGarminApi(addDays(from,-30),to);   // the week and the 30 days its usual is taken from (weeklyRecovery)
  f.photos=weeklyPhotos(from,to);
  return f;
}

/* ---------- the parts ---------- */
function weeklyWeight(from,to){
  const s=trendSeries(Math.max(60,dayGap(from,today())+60));
  const end=trendAt(s,to), start=trendAt(s,addDays(from,-1));
  const pace=weightPace(to);
  if(end==null&&!pace)return null;
  let target=null, lo=null, hi=null;
  /* The phase's pace exists for the week that is now: the engine reads it
     off today's state, and last month's phase is not on record. Its band
     (dietPace: the preset's slow and fast edge in kg a week) is what the
     pace is judged against — the same band the food tab judges by. */
  if(to>=addDays(today(),-1)){try{
    const c=checkIn();
    if(c&&isFinite(c.perWeek))target=weeklyR(c.perWeek,2);
    if(c&&c.pace&&isFinite(c.pace.lo)&&isFinite(c.pace.hi)){lo=c.pace.lo;hi=c.pace.hi}
  }catch(e){}}
  return{trend:end!=null?weeklyR(end):null,prev:start!=null?weeklyR(start):null,
    pace:pace?weeklyR(pace.perWeek,2):null,target:target,lo:lo,hi:hi};
}
/* The pace against the phase's band: inside it 'ok', the scale going the
   other way from the phase 'bad', outside it on the right side 'warn'.
   null when there is no band to judge by (no phase pace on record). */
function weeklyPaceState(w){
  if(!w||w.pace==null||w.lo==null||w.hi==null)return null;
  if(w.pace>=w.lo&&w.pace<=w.hi)return'ok';
  const mid=(w.lo+w.hi)/2;
  if(mid<0&&w.pace>0||mid>0&&w.pace<0)return'bad';
  return'warn';
}
function weeklyFood(from,to){
  const days=[];
  for(let d=from;d<=to;d=addDays(d,1)){
    if(d>=today())break;                                       // today is not finished
    const tt=dayTotals(d); if(!(tt.kcal>0)||!dayCounted(d,tt.kcal))continue;
    const g=typeof dayTargets==='function'?dayTargets(d):ST.food.goals;
    days.push({kcal:tt.kcal,p:tt.p||0,gk:g&&g.kcal>0?g.kcal:null,gp:g&&g.p>0?g.p:null});
  }
  if(days.length<4)return null;
  const gk=days.filter(x=>x.gk).map(x=>x.gk), gp=days.filter(x=>x.gp).map(x=>x.gp);
  return{days:days.length,kcal:Math.round(avg(days.map(x=>x.kcal))),p:Math.round(avg(days.map(x=>x.p))),
    goalKcal:gk.length?Math.round(avg(gk)):null,goalP:gp.length?Math.round(avg(gp)):null};
}
/* Protein over the week against its target, by the day card's own rule
   (dayEval, domain/nutrition.js): reached from PROT_NEAR of the target (S60)
   in the simple mode, within rounding (FOOD_PRO_EXACT) in the strict one. The
   report used its own 90 % line while the day card asked for 100 %, so the
   two could disagree on the same days (audit N10); one rule, read from the
   food engine's constants, so they cannot. */
function weeklyProtLow(v,goal){
  if(!(goal>0)||!isFinite(v))return false;
  const pro=typeof foodMode==='function'&&foodMode()==='pro';
  return pro?(v-goal)/goal<-FOOD_PRO_EXACT:v<goal*PROT_NEAR-1e-9;
}
/* What the food log holds for the week, whether or not it is enough for a
   verdict: days with any record, the finished days, and the days that count
   (dayCounted — a day judged incomplete is left out of the means). */
function weeklyFoodLog(from,to){
  let logged=0, counted=0, finished=0;
  for(let d=from;d<=to;d=addDays(d,1)){
    if(d>=today())break;
    finished++;
    const tt=dayTotals(d); if(!(tt.kcal>0))continue;
    logged++; if(dayCounted(d,tt.kcal))counted++;
  }
  return{logged:logged,counted:counted,finished:finished};
}
/* Every muscle that was trained or that the plan trains — a muscle the plan
   leaves out on purpose is not "under MEV". */
function weeklyVolume(sess,m){
  const v=volumeOf(sess).dir;
  const plan=m&&!m.plain?plannedDirect(m,Math.max(1,Math.min(mesoWeek(m),m.weeks))):{};
  const out=[];
  Object.keys(MUS).forEach(k=>{
    const L=lm(k); if(!L||L.opt||!(L.mev>0))return;
    const n=v[k]||0; if(!n&&!(plan[k]>0))return;
    /* hold: a muscle held while the priority muscles grow (meso.js holdSets) and its
       maintenance sets; the field is there only then. */
    const h=holdSets(m,k);
    out.push(Object.assign({m:k,v:n,mev:L.mev,mrv:L.mrv},h==null?{}:{hold:h}));
  });
  return out;
}
/* The fewest sets the muscle is asked for: its MEV, or its maintenance while it is held. */
const weeklyNeed=x=>x.hold==null?x.mev:x.hold;
/* The muscles under MEV (a held one: under its maintenance) because their sets were easy: a set or more was taken
   off the count (S230). What they lack is harder sets, not more of the same. */
function weeklyEasy(sess,volume){
  const all=volumeOf(sess,true).dir;
  return volume.filter(x=>x.v<weeklyNeed(x)&&(all[x.m]||0)-x.v>=1).map(x=>x.m);
}
/* A lift's verdict is liftTrend's. A row without one (an older stored
   report) has only its two numbers: the step alone, no agreement check. */
function weeklyLiftState(x){
  if(x&&(x.state==='up'||x.state==='flat'||x.state==='down'))return x.state;
  const d=x.now/x.prev-1, step=LIFT_STEP-1e-9;
  return d>=step?'up':(d<=-step?'down':'flat');
}
/* ref orfalwenfalsn5rz */
function weeklyLifts(from,to){
  const ids={};
  ST.sessions.forEach(s=>{
    if(!s||s.date<from||s.date>to)return;
    (s.entries||[]).forEach(en=>{if(workSets(en).length&&CAT.some(e=>e.id===en.exId))ids[en.exId]=1});
  });
  return Object.keys(ids).map(id=>{
    const tr=liftTrend(id,to);
    /* Trained this week, but this week's session must be among the evidence
       (a deload week is not). */
    if(!tr||tr.last<from)return null;
    return{ex:id,prev:weeklyR(tr.ref),now:weeklyR(tr.now),state:tr.state};
  }).filter(Boolean).sort((a,b)=>Math.abs(b.now/b.prev-1)-Math.abs(a.now/a.prev-1)).slice(0,8);
}
function weeklyRecovery(from,to){
  if(typeof rcvMean!=='function')return null;
  const pair=(k,div,dg)=>{
    const a=rcvMean(k,from,to,3), b=rcvMean(k,addDays(from,-30),addDays(from,-1),10);
    return a!=null&&b!=null?{now:weeklyR(a/div,dg),norm:weeklyR(b/div,dg)}:null;
  };
  const r={sleep:pair('sleep',60,1),hrv:pair('hrv',1,0),rhr:pair('rhr',1,0)};
  return r.sleep||r.hrv||r.rhr?r:null;
}
function weeklyPhotos(from,to){
  const l=((ST.profile&&ST.profile.bp)||[]).filter(r=>r&&r.date>=from&&r.date<=to&&Array.isArray(r.poses)&&r.poses.length);
  return l.length?l.map(r=>({date:r.date,poses:r.poses.slice()})):null;
}

/* ---------- decisions for next week ----------
   Volume first — it is what the block is made of — the biggest miss first,
   at most two; then calories. The plan is changed from next week on, never
   in a week being trained, and not when next week is the deload, which sets
   its own volume. */
function weeklyNextWeek(m){
  if(!m||m.plain)return 0;
  const w=mesoWeek(m)+1;
  return w>=1&&w<=m.weeks?w:0;
}
function weeklySlotsOf(m,k){const a=[];m.days.forEach((d,di)=>muscleSlots(m,di,k).forEach(o=>a.push({di,si:o.si})));return a}
/* Which slots get a set added or taken off, and how many, worked out on the
   side without writing: up to the fewest-sets slot first (never past
   SLOT_MAX), down from the most-sets slot (never under one). A slot may carry
   several muscles, so the result is the slot changes themselves. */
function weeklyPlanSets(m,w,kind,items){
  const cur={}, key=o=>o.di+':'+o.si, out={};
  const sets=o=>key(o) in cur?cur[key(o)]:plannedSets(m,o.di,o.si,w);
  items.forEach(it=>{
    const slots=weeklySlotsOf(m,it.m); let left=it.n, guard=40;
    while(left>0&&guard--){
      const o=kind==='setsUp'
        ?slots.filter(o=>sets(o)<SLOT_MAX).sort((a,b)=>sets(a)-sets(b))[0]
        :slots.filter(o=>sets(o)>1).sort((a,b)=>sets(b)-sets(a))[0];
      if(!o)break;
      const k=key(o);
      if(!(k in out))out[k]={di:o.di,si:o.si,from:plannedSets(m,o.di,o.si,w)};
      cur[k]=sets(o)+(kind==='setsUp'?1:-1); out[k].to=cur[k];
      left--;
    }
  });
  return Object.keys(out).map(k=>out[k]).filter(c=>c.to!==c.from);
}
/* Next week's direct sets per muscle once the changes are made. */
function weeklyAfter(m,w,changes){
  const out=Object.assign({},plannedDirect(m,w));
  changes.forEach(c=>{
    const ex=exById(m.days[c.di].slots[c.si].exId); if(!ex||!exCountsVolume(ex))return;
    ex.pri.forEach(k=>out[k]=(out[k]||0)+(c.to-c.from));
  });
  return out;
}
/* Every muscle under MEV gets sets in one decision, every one over MRV loses
   them in another: one tap each, with each muscle's next-week sets before and
   after. Up by at most two a muscle — RP adds sets one or two at a time;
   down by the whole overshoot. Then the food engine's new calorie target. */
function weeklyDecisions(f){
  const out=[], m=ST.mesos.find(x=>x.active), w=weeklyNextWeek(m);
  /* A week with no workout is under MEV everywhere because it was missed, not
     because the plan is thin: adding sets would answer the wrong question
     (audit U10: "+2 sets" for 8 muscles after a week with nothing logged). */
  if(w&&f.volume&&f.sessions&&f.sessions.done>0){
    /* Easy sets first get harder (weeklyEasy): no sets are proposed there. */
    const easy=f.easy||[];
    const before=plannedDirect(m,w);
    [['setsDown',f.volume.filter(x=>x.v>x.mrv),x=>x.v-x.mrv],
     /* never "add sets" while the diet rule holds them (dietSetsRule; check 5 point 6: 141 of 224 weekly reports did) */
     ['setsUp',(typeof WKO_ON==='object'&&WKO_ON.diet)&&(dietSetsRule()||{}).hold?[]:f.volume.filter(x=>x.v<weeklyNeed(x)&&easy.indexOf(x.m)<0&&!(typeof musMarked==='function'&&musMarked(x.m))),x=>Math.min(weeklyNeed(x)-x.v,2)]].forEach(([kind,list,gap])=>{
      const want=list.filter(x=>weeklySlotsOf(m,x.m).length).sort((a,b)=>gap(b)-gap(a)||a.m.localeCompare(b.m))
        .map(x=>({m:x.m,n:Math.max(1,gap(x))}));
      if(!want.length)return;
      const after=weeklyAfter(m,w,weeklyPlanSets(m,w,kind,want));
      const items=want.map(x=>({m:x.m,n:Math.abs((after[x.m]||0)-(before[x.m]||0)),was:before[x.m]||0,to:after[x.m]||0})).filter(x=>x.n>0);
      if(items.length)out.push({id:kind,kind:kind,from:w,items:items});
    });
  }
  if(f.to>=addDays(today(),-1)){
    try{
      const c=checkIn(), g=ST.food.goals;
      if(c&&c.kcal>0&&g&&g.kcal>0&&checkInWrites(c)&&Math.abs(c.kcal-g.kcal)>=WEEKLY_KCAL_STEP)
        out.push({id:'kcal',kind:'kcal',was:Math.round(g.kcal),to:Math.round(c.kcal)});
    }catch(e){}
  }
  return out.slice(0,WEEKLY_MAX_DEC);
}
/* Do what a decision says. Returns what it takes to undo it — the slots'
   plans and the food targets as they were — or null when nothing changed.
   Every change goes through the engine's own writers, which save(). */
function weeklyApply(dec){
  if(!dec)return null;
  if(dec.kind==='kcal'){
    const c=checkIn(); if(!c||!(c.kcal>0))return null;
    const f=ST.food, was={goals:JSON.parse(JSON.stringify(f.goals||null)),plan:JSON.parse(JSON.stringify(f.plan||null)),
      lastCheckIn:f.lastCheckIn||null};
    return acceptCheckIn(c)?{kind:'kcal',was:was,to:c.kcal}:null;
  }
  const m=ST.mesos.find(x=>x.active), w=weeklyNextWeek(m); if(!w||!Array.isArray(dec.items))return null;
  const ch=weeklyPlanSets(m,w,dec.kind,dec.items.map(x=>({m:x.m,n:x.n})));
  if(!ch.length)return null;
  const slots=ch.map(c=>{const sl=m.days[c.di].slots[c.si];return{di:c.di,si:c.si,ex:sl.exId,ws:sl.ws.slice(),dl:sl.dl===undefined?null:sl.dl}});
  ch.forEach(c=>setPlannedFrom(m,c.di,c.si,w,c.to));
  return{kind:'sets',meso:m.id,slots:slots};
}
/* Put back what weeklyApply changed. False when the plan has moved on since
   (another block, a slot removed or swapped) — nothing is written then. */
function weeklyUndo(u){
  if(!u)return false;
  if(u.kind==='kcal'){
    const f=ST.food, w=u.was||{};
    f.goals=w.goals||f.goals; f.plan=w.plan;
    f.lastCheckIn=w.lastCheckIn;
    /* acceptCheckIn put its entry first in the history (logTargets) */
    if(Array.isArray(f.checkins)&&f.checkins[0]&&f.checkins[0].kcal===u.to)f.checkins=f.checkins.slice(1);
    return save();
  }
  const m=ST.mesos.find(x=>x.active);
  if(!m||m.id!==u.meso||!Array.isArray(u.slots))return false;
  if(!u.slots.every(o=>m.days[o.di]&&m.days[o.di].slots[o.si]&&m.days[o.di].slots[o.si].exId===o.ex))return false;
  u.slots.forEach(o=>{const sl=m.days[o.di].slots[o.si];sl.ws=o.ws.slice();if(o.dl!==null)sl.dl=o.dl});
  return save();
}

/* ---------- the rules' short version ----------
   Lines are {k, p}: a key of data/strings/weekly.js and its parameters. */
function weeklySummary(f,decs){
  const good=[],bad=[],focus=[], S=f.sessions, has=k=>(decs||[]).some(d=>d.kind===k);
  if(!S.done){
    bad.push({k:'weekly.noWorkouts'});
    focus.push({k:'weekly.focusStart'});
    return{good,bad,focus};
  }
  if(S.plan){
    if(S.done>=S.plan)good.push({k:'weekly.allDone',p:{n:S.done,of:S.plan}});
    else bad.push({k:'weekly.missed',p:{n:S.plan-S.done,of:S.plan}});
  }
  /* Each line names what it counts: the muscles, the lifts. */
  const ms=l=>l.map(x=>x.m), exs=l=>l.map(x=>x.ex);
  const inR=f.volume.filter(x=>x.v>=x.mev&&x.v<=x.mrv);
  if(inR.length)good.push({k:'weekly.inRange',p:{n:inR.length},mus:ms(inR)});
  const over=f.volume.filter(x=>x.v>x.mrv), under=f.volume.filter(x=>x.v<weeklyNeed(x));
  if(over.length)bad.push({k:'weekly.overMrv',p:{n:over.length},mus:ms(over)});
  if(under.length)bad.push({k:'weekly.underMev',p:{n:under.length},mus:ms(under)});
  const up=f.lifts.filter(x=>weeklyLiftState(x)==='up'), down=f.lifts.filter(x=>weeklyLiftState(x)==='down');
  if(up.length)good.push({k:'weekly.liftsUp',p:{n:up.length},ex:exs(up)});
  if(down.length)bad.push({k:'weekly.liftsDown',p:{n:down.length},ex:exs(down)});
  const lowP=!!(f.food&&f.food.goalP&&weeklyProtLow(f.food.p,f.food.goalP));
  if(f.food&&f.food.goalP)(lowP?bad:good).push({k:lowP?'weekly.proteinLow':'weekly.proteinOk',p:{v:f.food.p,goal:f.food.goalP}});
  const sl=f.recovery&&f.recovery.sleep, lowS=sl&&sl.now<sl.norm-0.5;
  if(lowS)bad.push({k:'weekly.sleepLow',p:{v:sl.now,norm:sl.norm}});

  /* What a decision below already does in one tap is not repeated here. */
  if(over.length&&!has('setsDown'))focus.push({k:'weekly.focusOver',mus:ms(over)});
  const easy=(f.easy||[]).filter(k=>under.some(x=>x.m===k)), few=under.filter(x=>easy.indexOf(x.m)<0);
  if(easy.length)focus.push({k:'weekly.focusHarder',mus:easy});
  if(few.length&&!has('setsUp'))focus.push({k:'weekly.focusUnder',mus:ms(few)});
  if(S.plan&&S.done<S.plan)focus.push({k:'weekly.focusPlan',p:{n:S.plan}});
  if(lowS)focus.push({k:'weekly.focusSleep'});
  if(lowP)focus.push({k:'weekly.focusProtein',p:{goal:f.food.goalP}});
  if(!focus.length&&!(decs||[]).length)focus.push({k:'weekly.focusKeep'});
  return{good:good.slice(0,4),bad:bad.slice(0,4),focus:focus.slice(0,3)};
}

function weeklyGarminApi(from,to){
  const daily=ST.daily&&typeof ST.daily==='object'?ST.daily:{};
  return Object.keys(daily).some(d=>d>=from&&d<=to&&daily[d]&&(daily[d].via==='garmin_starter'||daily[d].via==='garmin_personal'||Array.isArray(daily[d].gk)));
}
/* What the AI is shown: the facts and the decisions, catalogue ids and
   numbers only. No photo leaves the device — only how many there were. */
function weeklyRequest(f,decs,lang){
  const w=f.weight?{trend:f.weight.trend,prev:f.weight.prev,pace:f.weight.pace,target:f.weight.target}:null;
  /* The Worker takes exactly {ex, prev, now, state} per lift (worker/ai-coach.js).
     state is the verdict the screen shows (weeklyLiftState): the two numbers
     alone let the AI call a lift up or down that the screen calls holding (T5). */
  const lifts=(f.lifts||[]).map(x=>({ex:x.ex,prev:x.prev,now:x.now,state:weeklyLiftState(x)}));
  const facts={week:f.week,sessions:f.sessions,weight:w,food:f.food,volume:f.volume,lifts:lifts,
    recovery:f.recGarmin?null:f.recovery,photos:f.photos?{n:f.photos.reduce((a,r)=>a+r.poses.length,0)}:null,
    decisions:(decs||[]).map(d=>Object.assign({},d))};
  return{week:f.week,lang:lang==='en'?'en':'uk',facts:facts};
}
