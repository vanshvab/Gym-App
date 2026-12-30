/* OVERHUMAN — one week of one person: every sport, the body and the diet phase in one reading
   (Ivan, 28 Dec: «Чи не виникає конфліктів за планами по залу, з планами вело, з планами по бігу, якщо людина всім
   займається одночасно? … Чи все воно комунікує між собою?»)
   Layer rule: files under domain/ never touch the DOM.

   Rule E: modules read each other through one selector, never copies. Everything here is worked out from the stored
   state on every read and nothing is written by a read; what a person answers is a decision with `at`.

     wkoRows(from, to)     every workout of the days, each once: done, on the calendar, a gym day on its likely date, and
                           the rows of a plan to a start not written to the calendar yet
                           {date, sport, st:'done'|'plan'|'likely'|'missed', kind:'easy'|'hard'|'long'|'race'|'gym', min, km, load,
                            legs, mus, plan, id}
     wkoWeek(ws)           the seven days {date, rows, load, known, endMin, heavy, legs, race} and the week's total across
                           sports {load, min, by:{sport:{load, min, n}}, known}
     wkoNow()              what the body and the phase say today
     wkoReady(date)        one verdict for a morning, the same for the recovery card, strength, a run and a ride
     wkoBusy(sport, a, b)  the dates another sport already holds something heavy for the same muscles, or a start
     wkoCalm(notId)        the weeks the other plans in force take lighter
     wkoClash(p)           two long or hard ones on one day in the coming two weeks, and the way out of it
     wkoTotal(ws)          the week's Load in all sports against the four weeks before it
     wkoCut(p)             a hard cut and a plan bigger than the calm one
     wkoAsk(p, kinds)      the first of those that holds for plan p; nothing is applied by itself
     wkoApply, wkoOut, wkoLeave, wkoUndo   the answers

   Order of rules (combo/build/design.md): health and a marked place, a start, the person's own choice, then the rest.
   Health and the limits of a plan are domain/start-plan.js's and are not passed here. */

/* What the owner has not looked at yet is built, tested and switched off (coordinator for Ivan, 28 Dec: «put them behind
   a switch that is off»). Each is switched on by his yes to its picture, here and nowhere else:
     ask      the questions of the week on a plan's page (clash, a start added later, the week's size, the smaller plan, a
              cut before a start, a gym program added later, taking turns) and the line about the longest day in a new plan
     why      the lines that say why: the legs kept for tomorrow, the rest before a start, a swap by hand beside a key day,
              the longest on a leg day, a break counted again
     ahead    the gym's day chosen by tomorrow's long or hard run or ride and by a start two days ahead (a start of today
              or tomorrow always counts)
     verdict  one verdict of the morning on Health, Sport and the plan, with its wording, and the signs it adds
     food     a coming day fed by the run, ride or swim planned for it, and what follows from it
     need     the week's training days taken from the program before anything is trained (the energy estimate)
     ill      an illness left open stops the plans and the food of a workout day until "I am better"
     diet     no "add sets" while the diet rule holds them
     cal      the calendar's likely gym days laid without a leg day on the day of a start and the day before (the gym's
              card keeps the legs off those two days either way); it renames likely days the inventory test holds
     stop     stopping a plan takes the workouts moved by hand off the calendar too, with Undo (test/prep-sync.test.js
              holds the opposite today: a workout changed by hand stays)
   Tests switch all of them on (test/one-week.test.js) and hold the off state in a check of its own. */
/* On since 29 Dec (Ivan's yes to the picture of the gym day card, after the rule was checked against the studies and
   against coaches' practice, docs/team/specs/load-rules.md): ahead, why. And verdict: one reading of the morning for the recovery
   card, the gym and the plans (Ivan, 29 Dec, of readiness: «Так, роби… і за згодою»). */
const WKO_ON={ask:false,why:true,ahead:true,verdict:true,food:false,need:false,ill:false,diet:false,stop:false,cal:false};
/* The week's Load in all sports over the mean of the four weeks before it, from which leaving out easy work is offered;
   that mean must be at least this much Load; how many days ahead a clash is looked for. @source S600 */
const WKO={UP:1.3,MEAN:100,WEEKS:4,AHEAD:14,EVE:2,LAST:8,DRY:3};
/* The gym looks ahead (check 5 point 3, check 7 point 2: leg work was offered within three mornings of 72 of 74 starts,
   and on the eve of the long run). What the legs are kept for: a start of today or of the next WKO.EVE days, or
   a planned long or hard run or ride of today (not done yet) or tomorrow. {date, sport, kind, mus} or null. Read off the calendar's own entries,
   never off the gym forecast, which asks the gym's day choice and so would ask this again. */
function wkoAhead(){
  if(!WKO_ON.ahead)return null;
  const T=today(), to=addDays(T,WKO.EVE), tm=addDays(T,1);
  const l=calList().filter(x=>x&&!x.off&&!x.skip&&x.sport!=='gym'&&x.date>=T&&x.date<=to).map(x=>wkoPlan(x,'plan'))
    .filter(r=>r.mus.some(k=>CARDIO_REST.LEGS.indexOf(k)>=0)&&(r.kind==='race'||r.date<=tm&&(r.kind==='long'||r.kind==='hard')))
    .sort((a,b)=>(b.kind==='race')-(a.kind==='race')||(a.date<b.date?-1:1));
  /* what is already done today is behind */
  const r=l.find(x=>!(x.date===T&&calFacts(T,T).some(f=>f.sport===x.sport)));
  return r?{date:r.date,sport:r.sport,kind:r.kind,mus:r.mus.filter(k=>CARDIO_REST.LEGS.indexOf(k)>=0)}:null;
}
/* A start of today (run already or not) or of tomorrow that loads the legs: on those two days the gym offers no leg work
   at all (coordinator's coach call, 28 Dec: "gym on race day must not offer legs at all, even if leg day is the only one
   left; the day before likewise. Offer rest or upper body"). Our own convention. {date, sport, mus} or null. */
/* The leg muscles a start on this date or on the day after it will need; [] for none. The gym's days in the calendar
   (domain/calendar.js calGymForecast) are laid by the same rule the day card follows. */
function wkoRaceLegs(date){
  const tm=addDays(date,1), r=calList().filter(x=>x&&!x.off&&!x.skip&&x.kind==='race'&&x.sport!=='gym'&&(x.date===date||x.date===tm));
  return[...new Set([].concat(...r.map(x=>cardioMuscles(x.sport).filter(k=>CARDIO_REST.LEGS.indexOf(k)>=0))))];
}
function wkoRaceNear(){
  const T=today(), tm=addDays(T,1);
  const r=calList().filter(x=>x&&!x.off&&!x.skip&&x.kind==='race'&&x.sport!=='gym'&&x.date>=T&&x.date<=tm).sort((a,b)=>a.date<b.date?-1:1)
    .map(x=>({date:x.date,sport:x.sport,mus:cardioMuscles(x.sport).filter(k=>CARDIO_REST.LEGS.indexOf(k)>=0)})).find(x=>x.mus.length);
  return r||null;
}

/* ---------- one workout ---------- */
const wkoGymMus=l=>[...new Set([].concat(...(l||[]).map(e=>((e&&exById(e.exId))||{}).pri||[])))];
const wkoMeso=x=>{const m=x&&x.meso&&(ST.mesos||[]).find(y=>y&&y.id===x.meso.id), g=m&&m.days&&m.days[x.meso.d];return(g&&g.slots)||[]};
/* What was done: hard by its Load per hour, long by its minutes — the bounds the food day already uses (FUEL). */
function wkoDone(f,x){
  const s=calFactSize(f), gym=f.sport==='gym', l=gym&&f.k==='sess'?f.rec.entries:null;
  return{date:f.date,sport:f.sport,st:'done',kind:gym?'gym':s.min>0&&s.load!=null&&s.load/s.min*60>=FUEL.HARD_PER_H?'hard':s.min>=FUEL.END_HARD?'long':'easy',
    min:s.min,km:s.dist,load:s.load,legs:gym&&staLegs(l),mus:gym?wkoGymMus(l):cardioMuscles(f.rec.type||f.sport),plan:x&&x.prep?x.prep.id:'',id:x?x.id:f.k+':'+f.id};
}
/* What is planned: a plan to a start says it in its own words; anything else by calHard. */
function wkoPlan(x,st){
  const gym=x.sport==='gym', P=calPlan(x), l=gym?wkoMeso(x):null, h=gym||x.kind==='race'?'':x.prep?staFast(x)?'hard':x.kind==='long'?'long':'easy':calHard(x);
  /* steps with no target of their own (a plan told by feel) have no Load to read: then the person's usual Load per hour
     of this sport, as calPlan takes it for an entry without steps; est says so */
  /* steps told by distance alone (a swim with drills) give no minutes: then the entry's own length, which is what its
     plan row says, so that the week and the food do not read such a workout as nothing */
  const min=P.min!=null?P.min:x.dur>0?x.dur:null;
  const rate=P.load==null&&min>0&&!gym?calRate(x.sport):null, load=P.load!=null?P.load:rate!=null?min/60*rate:null;
  return{date:x.date,sport:x.sport,st:st,kind:gym?'gym':x.kind==='race'?'race':h,min:min,km:P.dist,load:load,est:P.load==null&&load!=null,legs:gym&&staLegs(l),
    mus:gym?wkoGymMus(l):cardioMuscles(x.sport),plan:x.prep?x.prep.id:'',id:x.id};
}
function wkoRows(from,to){
  return stMemo('wkoRows',[from,to],function(){
    const T=today(), out=[], of={};
    const its=calItems(from,to);
    its.forEach(i=>(i.fact?[i.fact]:i.ask||[]).forEach(f=>{of[f.k+':'+f.id]=i.plan}));
    calFacts(from,to).forEach(f=>out.push(wkoDone(f,of[f.k+':'+f.id]||null)));
    its.forEach(function(i){
      if(!i.plan||i.fact||i.ask||i.plan.skip)return;
      if(i.st==='forecast')out.push(wkoPlan(i.plan,'likely'));
      else if(i.st==='planned'||i.st==='today')out.push(wkoPlan(i.plan,'plan'));
      /* planned, behind and not done: kept so that a day can say what it was meant to be; it counts in no total */
      else if(i.st==='missed')out.push(wkoPlan(i.plan,'missed'));
    });
    /* past the weeks a plan lays on the calendar its own rows stand; where an entry exists, the calendar is the truth */
    /*PAST*/prepList().filter(p=>prepLive(p)&&Array.isArray(p.weeks)).forEach(p=>p.weeks.forEach(function(w){
      if(!w||!w.from||addDays(w.from,6)<from||w.from>to)return;
      (w.slots||[]).forEach(function(s){
        const e=prepEntry(p,w,s); if(ST.cal&&ST.cal[e.id]||e.date<from||e.date>to||e.date<T)return;
        out.push(wkoPlan(e,'plan'));
      });
    }));
    /* strength a run plan carries, once the person added it (domain/run-strength.js) */
    if(typeof rsWkoRows==='function')rsWkoRows(from,to).forEach(r=>out.push(r));
    return out.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.id<b.id?-1:a.id>b.id?1:0);
  });
}

/* ---------- the week ---------- */
function wkoWeek(ws){
  return stMemo('wkoWeek',[ws],function(){
    const rows=wkoRows(ws,addDays(ws,6)), tot={load:0,min:0,by:{},known:true};
    const days=[0,1,2,3,4,5,6].map(function(n){
      const d=addDays(ws,n), l=rows.filter(r=>r.date===d&&r.st!=='missed'), o={date:d,rows:l,missed:rows.filter(r=>r.date===d&&r.st==='missed'),load:0,known:true,endMin:0,heavy:false,legs:false,race:false};
      l.forEach(function(r){
        const b=tot.by[r.sport]||(tot.by[r.sport]={load:0,min:0,n:0});
        b.n++;b.min+=r.min||0;tot.min+=r.min||0;
        if(r.load!=null&&isFinite(r.load)){o.load+=r.load;b.load+=r.load;tot.load+=r.load}
        /* a workout done whose Load nobody can tell adds nothing, as in loadDays; one still planned leaves the day open */
        else if(r.st!=='done'){o.known=false;tot.known=false}
        if(FUEL_ENDUR[r.sport])o.endMin+=r.min||0;
        if(r.kind==='hard'||r.kind==='long'||r.kind==='race')o.heavy=true;
        if(r.kind==='race')o.race=true;
        if(r.legs)o.legs=true;
      });
      return o;
    });
    return{from:ws,days:days,total:tot};
  });
}
/* What is still planned for one day: {n, load, known, endMin}. */
function wkoDayPlan(d){
  const l=wkoWeek(weekStart(d)).days.find(x=>x.date===d).rows.filter(r=>r.st==='plan'||r.st==='likely'), o={n:l.length,load:0,known:true,endMin:0};
  l.forEach(r=>{if(r.load!=null&&isFinite(r.load))o.load+=r.load;else o.known=false;if(FUEL_ENDUR[r.sport])o.endMin+=r.min||0});
  return o;
}

/* ---------- the body and the phase ---------- */
/* One verdict for a morning, for the recovery card, strength, a run and a ride alike: the count strength already cuts
   sets by (day-ready.js: HRV, sleep and resting pulse of that very night against the person's own usual, and the Form of
   the Load; S02, S07, S148). A reading of another day is no reading of this one. Under two of them with a usual nothing is
   said. word: 'go' none is worse, 'careful' one is, 'easy' two or more. */
function wkoReady(date){
  date=date||today();
  return stMemo('wkoReady',[date],function(){
    const inputs=budgetInputs(date), low=inputs.filter(x=>x.low);
    if(inputs.length<BUDGET.MIN_IN)return{date:date,known:false,pts:0,inputs:inputs,low:[],word:null};
    return{date:date,known:true,pts:low.length,inputs:inputs,low:low,word:low.length>=BUDGET.MAIN?'easy':low.length?'careful':'go'};
  });
}
/* The one verdict of today, read by every screen: {word:'ill'|'go'|'careful'|'easy'|null, ill, sets:{before, after}|null}.
   ill: an illness is marked and not ended — rest, whatever the readings say. sets: today's strength day as the budget
   would leave it (dayBudget), so that a card names the real number of sets and never "half". */
function wkoDay(){
  return stMemo('wkoDay',[today()],function(){
    const R=wkoReady(today()), ill=!!((typeof illNow==='function'&&illNow())||(stpIll()||{}).open);
    let sets=null;
    const m=(ST.mesos||[]).find(x=>x&&x.active);
    if(m&&!ill&&typeof weekRecDay==='function'){const w=mesoWeek(m), d=weekRecDay(m,w).day, B=d>=0?dayBudget(m,d,w):null;if(B&&B.sets.before>0)sets=B.sets}
    return{word:ill?'ill':R.known?R.word:null,ill:ill,sets:sets};
  });
}
function wkoNow(){
  return stMemo('wkoNow',[today()],function(){
    const T=today(), r=dayReady(T), f=typeof foodState==='function'?foodState():null, L=f&&isRec(f.phase)?trainingLimits():null;
    return{date:T,mark:{run:sportMarked('run'),bike:sportMarked('bike')},ill:!!(illNow()||stpIll()),preg:stpPregnant(),age:ageClassNow(),
      sleep:r.sleep,hrv:r.hrv,ready:wkoReady(T),tired:loadWarnings(T).find(x=>x.code==='tired')||null,
      phase:L?{id:f.phase.id||f.phase.start||'',kind:L.phase,pct:L.pct,recovery:L.recovery,addSets:L.addSets,deficit:L.deficit,atFloor:!!L.atFloor}:null};
  });
}
/* The diet leaves little to recover with: the line the gym already stops adding sets at (dietTraining). */
/* A goal that merely stands near the floor is not it: with any measured training the floor rises to the goal, and nearly
   every person who cuts and trains was called hard (check 5; coordinator's call for Ivan, 28 Dec: "fire the offer only on a
   true hard cut or real low energy"). True hard: the pace or the measured deficit is past dietTraining's own line, asked
   without the floor. Real low energy: what was eaten, as the food log and the scale measure it, is under today's floor. */
function wkoEatsLow(){
  const e=expenditure(), w=trendAt(trendSeries(30),today()); if(!e||!w||!(e.intake>0))return null;
  /* floorNow (pr/cut-limits-1228, agreed with the nutrition agent 28 Dec) also passes height and age; until it is on main, the same call as trainingLimits */
  const lean=leanMass(), fl=(typeof floorNow==='function'?floorNow(w,lean):dietFloor({ffm:lean?lean.ffm:null,weight:w,sex:SEX(),exKcal:measuredExKcal()})).kcal;
  return e.intake<fl?{intake:Math.round(e.intake),floor:Math.round(fl)}:null;
}
/* phaseNow (the same branch): a stored cut that is held reads 'maintain' there and its pace is the real one. Why a cut is
   held is never said or stored here. */
const wkoHardCut=()=>{const p=wkoNow().phase, ph=typeof phaseNow==='function'?phaseNow():null; if(!p||p.kind!=='cut'||ph&&ph.kind!=='cut')return null;
  const fast=dietTraining({kind:'cut',pct:ph?ph.pct:p.pct,deficit:p.deficit,atFloor:false}).recovery==='low', low=fast?null:wkoEatsLow();
  return fast||low?Object.assign({},p,{fast:fast,low:low}):null};

/* ---------- what another sport already holds ---------- */
/* {date: 'race' | 'long' | 'hard'} for a plan of `sport`: a start of any other sport, and long or hard work that loads
   the same muscles. Strength is not here: leg days are stpGym's. */
/* Where the longest of a new plan stands when another sport's plan already holds the day it would have had, for the line
   said before the plan is made (coordinator's call for Ivan, 28 Dec: "say where the long one stands and why, in one line,
   with one tap to another day, including a weekend day not chosen before, and both on one day as a clear choice").
   {on, was, hit:'long'|'hard', add}: the weekday it stands on, the one it would have had, what that day holds, and a free
   weekend day not among the chosen ones when the longest went to a working day. null when nothing was moved. */
function wkoLongAt(sport,days,date){
  if(!WKO_ON.ask||!days||!days.length||!calDay(date))return null;
  const legs=stpGym(sport).legs, B=stpBusyDays(wkoBusy(sport,stpFrom(),date)), was=stpLongDay(days,legs,null), on=stpLongDay(days,legs,B);
  const hit=B.long.indexOf(was)>=0?'long':B.hard.indexOf(was)>=0?'hard':'';
  if(!hit)return null;
  const held=d=>B.long.indexOf(d)>=0||B.hard.indexOf(d)>=0, add=on>4?null:[5,6].find(d=>days.indexOf(d)<0&&!held(d));
  return{on:on,was:was,hit:hit,add:add==null?null:add};
}
function wkoBusy(sport,from,to){
  const mine=cardioMuscles(sport), rank={hard:1,long:2,race:3}, out={};
  wkoRows(from,to).forEach(function(r){
    if(r.sport===sport||r.sport==='gym'||r.st==='missed')return;
    const k=r.kind==='race'?'race':(r.kind==='hard'||r.kind==='long')&&r.mus.some(m=>mine.indexOf(m)>=0)?r.kind:'';
    if(k&&rank[k]>(rank[out[r.date]]||0))out[r.date]=k;
  });
  return out;
}
/* {Monday: true} — the weeks every other plan in force takes lighter, and how far those plans reach. */
function wkoCalm(notId){
  const l=prepList().filter(p=>prepLive(p)&&p.id!==notId&&Array.isArray(p.weeks)&&p.weeks.length), o={from:'',to:'',on:{}};
  l.forEach(p=>p.weeks.forEach(function(w){
    if(!o.from||w.from<o.from)o.from=w.from; if(w.from>o.to)o.to=w.from;
    if(w.light&&!w.away)o.on[w.from]=true;
  }));
  return l.length?o:null;
}
/* What a build of `sport` takes from the week, in one place (domain/start-plan.js stpAll, stpAgain). */
/* The other plan a plan shares its legs with: the live plan to a start of another sport with the same muscles, the
   nearest start first. {id, sport, to, level} or null. */
function wkoRival(sport,notId){
  const mine=cardioMuscles(sport);
  const l=prepList().filter(q=>q.id!==notId&&prepLive(q)&&q.sports[0]!==sport&&q.to>=today()&&cardioMuscles(q.sports[0]).some(m=>mine.indexOf(m)>=0)).sort((a,b)=>a.to<b.to?-1:a.to>b.to?1:a.sports[0]<b.sports[0]?-1:1);
  return l.length?{id:l[0].id,sport:l[0].sports[0],to:l[0].to,level:l[0].level}:null;
}
/* The level the week's count of fast workouts goes by. The first setup of a week has one endurance level for the person
   (domain/week-build.js); two plans each carry their sport's own, so the higher of the two stands for the person here —
   our own convention. What one plan may hold stays by its own sport's level (stpFastMax). */
const wkoCapOf=(level,rival)=>{const r=['new','mid','adv'], a=r.indexOf(level), b=rival?r.indexOf(rival.level):-1;return WEEK_HARD_CAP[r[Math.max(a,b,0)]]||1};
/* Whose week it is, once two plans have agreed to take turns for their fast workout (wkoTurns): by calendar week, the
   plan with the nearer start on the even weeks counted from Monday 5 Jan 2026, the same date on the sport's name. With no
   other plan every week is one's own. Our own convention (coordinator's coach call, 28 Dec: "no plan may lose all its
   fast work silently … they take turns by week, the nearer start first"); no source gives the turn. */
function wkoTurn(sport,date,rival,weekFrom){
  /* a week that begins after the other plan's start is one's own again */
  if(!rival||weekFrom>rival.to)return true;
  const first=date<rival.to||date===rival.to&&sport<rival.sport, even=Math.round(dayGap('2026-01-05',weekFrom)/7)%2===0;
  return first?even:!even;
}
/* from the day before: a fast workout of the Sunday before the first week is beside its Monday */
const wkoFor=(sport,from,to,notId)=>({busy:wkoBusy(sport,addDays(from,-1),to),calm:wkoCalm(notId),rival:wkoRival(sport,notId)});

/* ---------- a plan in force: what the week asks ---------- */
const wkoSaid=k=>{const d=learnRead().dec[k];return!!(d&&d.choice==='plan')};
const wkoHeavyOf=(p,weeks,from,to)=>[].concat(...weeks.map(w=>(w.slots||[]).filter(s=>s.k==='long'||s.k==='tempo'||s.k==='int'||s.hard>0).map(s=>({date:addDays(w.from,s.d),k:s.k==='long'?'long':'hard'})))).filter(x=>x.date>=from&&x.date<=to);
/* Two long or hard ones of sports that load the same muscles on one day, in the coming two weeks. Asked by the plan made
   later, or by the plan when the other was put on the calendar by hand. `a`: the coming weeks counted again without it
   (stpAgain), `add`: the weekday that had to be added for that, `free`: the person's own weekday for the longest was
   let go. a null: no way inside the plan's rules, and then it is only said. */
function wkoClash(p){
  const T=today(), sp=p.sports[0], to=addDays(T,WKO.AHEAD-1), busy=wkoBusy(sp,T,to);
  const rows=wkoRows(T,to), mine=rows.filter(r=>r.plan===p.id&&r.st==='plan'&&(r.kind==='long'||r.kind==='hard')&&(busy[r.date]==='long'||busy[r.date]==='hard'));
  const otherOf=r=>rows.find(y=>y.date===r.date&&y.sport!==sp&&y.sport!=='gym'&&y.kind===busy[r.date]);
  /* a start of another sport comes before whose plan was made first: nothing long or hard on its day or the day before.
     Looked for to the end of the plan, not two weeks ahead: asked on the day the start is added, while the weeks can
     still be laid around it (coordinator's call for Ivan, 28 Dec: "offer the recount of the earlier plan in the same step") */
  const legs=cardioMuscles(sp), sts=calList().filter(x=>x&&x.kind==='race'&&!x.off&&!x.skip&&x.sport!==sp&&x.sport!=='gym'&&x.date>=T&&x.date<=p.to&&cardioMuscles(x.sport).some(m=>legs.indexOf(m)>=0)).sort((a,b)=>a.date<b.date?-1:1);
  for(const st of sts){
    const eve=addDays(st.date,-1), from=eve<T?T:eve, rc=wkoHeavyOf(p,p.weeks,from,st.date)[0], key='clash:'+p.id+':race:'+st.date;
    if(!rc||wkoSaid(key))continue;
    const x=stpAgain(p,{}), okx=x&&x.b&&!wkoHeavyOf(p,x.patch.weeks,from,st.date).length;
    return{k:'clash',key:key,date:rc.date,kind:rc.k,other:{sport:st.sport,kind:'race'},start:st.date,a:okx?x:null,change:okx?{}:null,add:null,free:false};
  }
  const hit=mine.find(function(r){const o=otherOf(r), q=o&&o.plan&&prepGet(o.plan);/* a hard one on the other's long day gives way whoever came first: the long one has fewer days to go to */
    return o&&(r.kind==='hard'&&o.kind==='long'||!(q&&prepLive(q)&&q.made>p.made))});
  if(!hit)return null;
  const other=otherOf(hit);
  const key='clash:'+p.id+':'+wdOf(hit.date)+':'+other.sport; if(wkoSaid(key))return null;
  const clear=a=>a&&a.b&&!wkoHeavyOf(p,a.patch.weeks,T,to).some(x=>busy[x.date]==='long'||busy[x.date]==='hard');
  const tries=[{}].concat(p.longOn!=null?[{longOn:null}]:[],[0,1,2,3,4,5,6].filter(d=>p.days.indexOf(d)<0&&!Object.keys(busy).some(x=>wdOf(x)===d&&busy[x]!=='race')).sort((a,b)=>(b>4)-(a>4)||b-a).map(d=>({days:p.days.concat(d).sort((a,b)=>a-b),longOn:null})));
  let a=null, c=null;
  for(const ch of tries){const x=stpAgain(p,ch);if(clear(x)){a=x;c=ch;break}}
  return{k:'clash',key:key,date:hit.date,kind:hit.kind,other:{sport:other.sport,kind:other.kind},a:a,change:c,add:c&&c.days?c.days.find(d=>p.days.indexOf(d)<0):null,free:!!(c&&c.longOn===null&&p.longOn!=null)};
}
/* The week's Load in all sports, done and planned, against the mean of the four weeks before it. Over WKO.UP of it:
   the easy workouts still ahead that would bring it back, the biggest first — never a long or hard one, a start or
   strength. null: under the line, too little history, or a planned workout whose Load nobody can tell. */
function wkoTotal(ws){
  const T=today(); ws=ws||weekStart(T);
  const W=wkoWeek(ws), first=loadFirstDay(); if(!W.total.known||!first||first>addDays(ws,-7*WKO.WEEKS))return null;
  const L=loadDays(addDays(ws,-7*WKO.WEEKS),addDays(ws,-1)), usual=Object.keys(L).reduce((s,d)=>s+L[d].total,0)/WKO.WEEKS, max=WKO.UP*usual, plan=W.total.load;
  if(!(usual>=WKO.MEAN)||!(plan>max))return null;
  const can=[].concat(...W.days.map(d=>d.rows)).filter(r=>r.st==='plan'&&r.date>=T&&r.kind==='easy'&&r.load>0&&calGet(r.id)).sort((a,b)=>b.load-a.load||(a.id<b.id?-1:1)), out=[];
  let now=plan;
  for(const r of can){if(now<=max)break;out.push(r);now-=r.load}
  return out.length?{k:'total',key:'total:'+ws,ws:ws,plan:plan,usual:usual,max:max,after:now,out:out}:null;
}
/* A hard cut and a plan that grows faster than the calm one: the size below, with its weeks. null when that size is
   closed or does not reach the start. */
function wkoCut(p){
  const c=wkoHardCut(), i=STP_SIZES.indexOf(p.size); if(!c||i<1||stfIs(p,'c25k'))return null;
  const key='cut:'+p.id+':'+c.id; if(wkoSaid(key))return null;
  const r=stpTune(p,{}).find(x=>x.size===STP_SIZES[i-1]); if(!r||r.shut||!r.a||!r.a.b.ok)return null;
  return{k:'cut',key:key,size:r.size,from:p.size,pct:Math.abs(c.pct||0),deficit:c.deficit,low:c.low||null,a:r.a};
}
/* Two plans that cannot both have a fast workout every week: one of them has none for WKO.DRY full weeks running, in
   each of which the other has one. Nothing changes by itself; the offer is to take turns by week (wkoTurn), with what
   the two plans hold now and what they would hold. Asked on either plan, once for the pair.
   {k:'turns', key, n: the weeks without, dry: the sport without, other, was:{sport: fast workouts to the start}, will, a, also:{id, a}} */
function wkoTurns(p){
  if(!p||!prepLive(p)||stfIs(p,'c25k')||p.turns===true)return null;
  const sp=p.sports[0], rv=wkoRival(sp,p.id), q=rv&&prepGet(rv.id); if(!q||q.turns===true||stfIs(q,'c25k'))return null;
  const key='turns:'+[p.id,q.id].sort().join(':'); if(wkoSaid(key))return null;
  const T=today(), from=addDays(weekStart(T),7), fastW=(x,w)=>(w.slots||[]).filter(s=>s.k!=='long'&&(s.k==='tempo'||s.k==='int'||s.hard>0)).length,
    full=w=>w&&!w.light&&w.phase!=='taper', wk=(x,d)=>x.weeks.find(w=>w.from===d);
  /* the longest run of coming full weeks in which `a` has no fast workout and `b` has one */
  const dry=(a,b)=>{let run=0,best=0;a.weeks.forEach(w=>{if(w.from<from)return;const o=wk(b,w.from);if(full(w)&&full(o)&&!fastW(a,w)&&fastW(b,o)>0){run++;best=Math.max(best,run)}else if(full(w)&&full(o))run=0});return best};
  const dp=dry(p,q), dq=dry(q,p), n=Math.max(dp,dq); if(n<WKO.DRY)return null;
  /* the one that holds the fast work gives first */
  const lose=dp>=dq?p:q, give=lose===p?q:p, count=(x,weeks)=>weeks.reduce((s,w)=>s+(w.from>=from?fastW(x,w):0),0), shared=cardioMuscles(p.sports[0]).some(m=>cardioMuscles(q.sports[0]).indexOf(m)>=0);
  const g=stpAgain(give,{turns:true}); if(!g||!g.b||!g.b.ok)return null;
  /* the other is counted against the first one's new weeks, not the ones that stand */
  const l=stpAgain(lose,{turns:true},shared?{was:wkoHeavyOf(give,give.weeks,addDays(T,-1),give.to),will:wkoHeavyOf(give,g.patch.weeks,addDays(T,-1),give.to)}:null); if(!l||!l.b||!l.b.ok)return null;
  const was={[give.sports[0]]:count(give,give.weeks),[lose.sports[0]]:count(lose,lose.weeks)}, will={[give.sports[0]]:count(give,g.patch.weeks),[lose.sports[0]]:count(lose,l.patch.weeks)};
  if(!(will[lose.sports[0]]>was[lose.sports[0]]))return null;
  return{k:'turns',key:key,n:n,dry:lose.sports[0],other:{sport:rv.sport},was:was,will:will,a:p===give?g:l,also:{id:q.id,a:p===give?l:g}};
}
/* The gym program was added or changed after the plan was made: its leg days are not the ones the plan was laid around,
   and a recount takes fewer long or hard ones onto a leg day or the day after. {k:'gym', key, legs, n, after, a} */
function wkoGym(p){
  if(!p||!prepLive(p)||stfIs(p,'c25k'))return null;
  /* only a program started or changed after the plan was last decided: the forecast of its days drifting is no news */
  const m=(ST.mesos||[]).find(x=>x&&x.active), mAt=m?Math.max((m.run||{}).at||0,m.at||0):0; if(!m||mAt<=stpDecided(p))return null;
  const now=stpGym(p.sports[0]).legs, was=(p.gym||{}).legs||[]; if(!now.length||now.join()===was.join())return null;
  const key='wko:gym:'+p.id+':'+now.join(''); if(wkoSaid(key))return null;
  const T=today(), to=addDays(T,WKO.AHEAD-1), bad=weeks=>weeks.reduce((n,w)=>n+(w.slots||[]).filter(s=>(s.k!=='easy'||s.hard>0)&&stpLeg(s.d,now)&&addDays(w.from,s.d)>=T&&addDays(w.from,s.d)<=to).length,0);
  const n=bad(p.weeks); if(!n)return null;
  const a=stpAgain(p,{}); if(!a||!a.b||!a.b.ok)return null;
  const after=bad(a.patch.weeks); if(after>=n)return null;
  return{k:'gym',key:key,legs:now,n:n,after:after,a:a};
}
/* Eating for weight loss during a demanding plan, or in the last WKO.LAST weeks before a long start: the two pull apart,
   said once per phase and plan, with the way to the diet phase (docs/team/specs/preparation-levels.md: "the app says the
   two pull apart and offers maintenance"; check 5 point 7: said on 0 of 576 days). A long start is one over the distance
   a plan is closed at for the young (STP_MINOR), the one line of "long" the plans already have. Nothing is changed by it.
   {k:'pull', key, why:'last'|'size', weeks, date} */
function wkoPull(p){
  const ph=wkoNow().phase, now=typeof phaseNow==='function'?phaseNow():null; if(!p||!prepLive(p)||!ph||ph.kind!=='cut'||now&&now.kind!=='cut'||stfIs(p,'c25k'))return null;
  const T=today(), weeks=Math.ceil(dayGap(T,p.to)/7), long=p.goal&&p.goal.km>STP_MINOR[p.sports[0]]+.3, last=long&&p.to>=T&&weeks<=WKO.LAST;
  if(!last&&p.size!=='hard')return null;
  const key='pull:'+p.id+':'+ph.id+':'+(last?'last':'size'); if(wkoSaid(key))return null;
  return{k:'pull',key:key,why:last?'last':'size',weeks:weeks,date:p.to};
}
/* The first that holds, of the kinds asked for. */
function wkoAsk(p,kinds){
  if(!WKO_ON.ask)return null;
  for(const k of kinds){
    const a=k==='clash'?wkoClash(p):k==='turns'?wkoTurns(p):k==='gym'?wkoGym(p):k==='cut'?wkoCut(p):k==='pull'?wkoPull(p):k==='total'?(x=>x&&x.out.some(r=>r.plan===p.id)&&!wkoSaid(x.key)?x:null)(wkoTotal()):null;
    if(a)return a;
  }
  return null;
}

/* ---------- the answers ---------- */
/* The coming weeks as the offer has them. Returns what wkoUndo takes back. */
function wkoApply(p,a){
  if(!p||!a||!a.a)return null;
  const snap=x=>({weeks:x.weeks,to:x.to,days:x.days,size:x.size,longOn:x.longOn==null?null:x.longOn,fast:x.fast==null?null:x.fast,turns:x.turns===true,own:x.own||null,by:x.by,gym:x.gym||null,since:x.since||0});
  /* an offer for two plans (wkoTurns): the other one first, so that neither is left half way */
  const o=a.also&&prepGet(a.also.id), more=[];
  if(a.also){if(!o||!a.also.a)return null;const w=snap(o), r=prepRebuild(o.id,a.also.a.patch);if(!r)return null;more.push({p:o.id,v:r.v,was:w})}
  const was=snap(p), q=prepRebuild(p.id,a.a.patch);
  return q?{p:p.id,v:q.v,was:was,more:more}:null;
}
/* The easy ones of the offer left out. Returns what wkoUndo takes back. */
function wkoOut(a){
  if(!a||!a.out)return null;
  const l=a.out.map(r=>calGet(r.id)).filter(Boolean); if(!l.length)return null;
  const was=l.map(x=>Object.assign({},x)), w=calWrite(l.map(x=>Object.assign({},x,{skip:true}))), at={};
  w.forEach(x=>{at[x.id]=x.at});
  return{cal:was,at:at};
}
const wkoLeave=a=>{learnState().dec[a.key]={choice:'plan',at:Date.now()};return save()};
/* As it was before the answer; what was changed since stays as it is. */
function wkoUndo(u){
  if(!u)return false;
  if(u.cal){const back=u.cal.filter(x=>{const y=ST.cal&&ST.cal[x.id];return y&&y.at===u.at[x.id]});if(back.length)calWrite(back);return back.length>0}
  const p=prepGet(u.p); if(!p||p.v!==u.v)return false;
  prepRebuild(p.id,u.was);(u.more||[]).forEach(m=>{const o=prepGet(m.p);if(o&&o.v===m.v)prepRebuild(o.id,m.was)});return true;
}
