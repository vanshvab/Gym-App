/* OVERHUMAN — nutrition engine
   Trend weight, measured expenditure, the diet phase, targets, the check-in.
   This file is the half that reads the store: it measures, and hands what it
   measured to the model in diet.js. NUTRITION.md explains both.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   Nutrition engine — trend weight, adaptive expenditure, check-in
   Intake and weight change together give expenditure; expenditure
   and the goal rate give the targets. Nothing is assumed from
   height, age or an activity multiplier.
   ============================================================ */
const KCAL_PER_KG = 7700;     // energy in a kilogram of body mass  @source S10
const TREND_A = 0.25;         // weight of each new weigh-in in the trend  @source S10
const TREND_WARM = 180;       // days the trend is run in before the stretch that was asked for

/* Exponentially weighted trend, the same idea as a smoothed scale weight:
   daily noise (water, food in the gut) is damped, direction survives.

   The step is per DAY. A day with a weigh-in takes its value; a day between
   two weigh-ins takes the straight line between them; days after the last
   one hold it. Then t += 0.25 × (value − t), once a day: a weigh-in loses
   half its weight after 2.4 days, it is a seven-day average in the usual
   a = 2/(N+1) sense, and on a steady change it trails by three days whatever
   the weighing rhythm. (MacroFactor describes its own trend the same way: a
   moving average weighted to recent weigh-ins, with linear interpolation of
   the gaps.)

   It used to step once per WEIGH-IN, so the lag in days was three weigh-ins:
   three days for someone weighing daily, twelve for someone weighing every
   fourth day. When the rhythm changed inside the window the two ends lagged
   by different amounts, and the difference read as weight change: on a
   steady 0.7 kg a week, simulated, measured expenditure came out −160 kcal a
   day (daily, then every fourth day) to +480 (weekly, then daily) — and on
   the owner's real weigh-ins the trend sat at 84.8 kg while the last three
   were 85.4, 84.4 and 82.6 (audit A4, 11 Dec). Interpolated, every rhythm
   is within ±10 kcal; a daily weigher's trend is exactly what it was.
   NUTRITION.md has the consequences. */
function trendSeries(days){
  days=days||120;
  /* A weight that arrived as text (an edited backup) is a number again here;
     one that is not a weight at all, or has no day, is no weigh-in. */
  const byDate={}; let first=null;
  ST.profile.bw.forEach(b=>{
    const k=+b.kg; if(!(k>0)||!isFinite(k)||!isDay(b.date))return;
    byDate[b.date]=k; if(!first||b.date<first)first=b.date;
  });
  if(!first)return [];
  const dates=Object.keys(byDate).sort();
  const from=addDays(today(),-days), warm=addDays(from,-TREND_WARM);
  const out=[]; let t=null;
  const a=TREND_A;
  /* The walk starts half a year before the stretch that was asked for, not at
     the first weigh-in ever. By then an older reading weighs nothing — 0.75 to
     the power of its age in days — so the result is the same, and a history
     of several years no longer costs a walk of several years. It used to
     start at the first weigh-in under a guard of 2000 days: five and a half
     years into a history the walk stopped short of today and the trend, and
     with it every measurement here, came back empty. */
  let cur=first<warm?warm:first, guard=0, j=-1;
  while(cur<=today()&&guard++<days+TREND_WARM+5){
    while(j+1<dates.length&&dates[j+1]<=cur)j++;
    if(j>=0){
      const d0=dates[j], d1=dates[j+1], v0=byDate[d0];
      const v=(d0===cur||!d1)?v0:v0+(byDate[d1]-v0)*dayGap(d0,cur)/dayGap(d0,d1);
      t = t==null ? v : t+a*(v-t);
    }
    if(t!=null&&cur>=from)out.push({date:cur,kg:byDate[cur]!=null?byDate[cur]:null,trend:Math.round(t*100)/100});
    cur=addDays(cur,1);
  }
  return out;
}
const trendAt=(s,d)=>{const r=s.filter(x=>x.date<=d);return r.length?r[r.length-1].trend:null};
const dayGap=(a,b)=>Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/86400000);

/* What a measurement has to stand on, and how much of it there is.
   Food: the last `days` finished days — today is still being eaten, and a
   breakfast averaged in as a whole day pulled the figure down until dinner.
   Weight: two weigh-ins in each half of the window. With none inside it the
   trend simply stands still, and "weight did not move" would be an invention. */
function measureNeeds(days){
  days=days||14;
  /* A day judged incomplete (domain/food.js) is not intake: it is left out
     exactly as an empty day is, and counted apart so the screen can say so. */
  const fed=[]; let part=0;
  for(let i=1;i<=days;i++){const d=addDays(today(),-i),k=dayTotals(d).kcal;if(k>0){if(dayCounted(d,k))fed.push(k);else part++}}
  const needFood=Math.max(5,Math.round(days*0.5));
  const from=addDays(today(),-days), mid=addDays(from,Math.floor(days/2)), t=today();
  let a=0,b=0,before=false;
  ST.profile.bw.forEach(x=>{if(x.date<=from)before=true;if(x.date<from||x.date>t)return;if(x.date<mid)a++;else b++});
  const needWeigh=2;
  return{days,fed,food:fed.length,partial:part,needFood,weighA:a,weighB:b,needWeigh,before,
    ok:fed.length>=needFood&&a>=needWeigh&&b>=needWeigh&&before};
}
/* The rule the model starts on, in measureNeeds' own numbers on its shortest
   window: every sentence that says when the model starts is filled from here,
   so there is one rule on screen and it is the engine's (audit N8 — four
   wordings had grown, "two weeks of weigh-ins", "four weigh-ins", …). */
function measureRule(){
  const n=measureNeeds(DIET.LOOP.minWindow);
  return{days:n.days,food:n.needFood,weigh:n.needWeigh};
}
const measureRuleText=()=>t('food.modelRule',measureRule());
/* How ready the model is, for the strategy screen: the same needs as
   measureNeeds, folded into two progress counts and one share. The weigh-ins
   are counted the way the engine asks for them — up to needWeigh in each half
   of the window plus the one before it — so "3 of 5" can be filled to 5 and
   never past it. pct is the mean of the two shares. */
function modelReadiness(){
  const n=measureNeeds(usableWindow());
  const wNeed=2*n.needWeigh+1;
  const wHave=Math.min(n.weighA,n.needWeigh)+Math.min(n.weighB,n.needWeigh)+(n.before?1:0);
  const fHave=Math.min(n.food,n.needFood);
  return{n,ok:n.ok,
    food:{have:fHave,need:n.needFood,left:n.needFood-fHave,done:fHave>=n.needFood},
    weigh:{have:wHave,need:wNeed,left:wNeed-wHave,done:wHave>=wNeed},
    pct:Math.round((fHave/n.needFood+wHave/wNeed)/2*100)};
}
/* The same, in words, for the screen that has to say why there is no number. */
function measureNeedsText(n){
  n=n||measureNeeds(usableWindow()); const out=[];
  /* Only finished days are counted (measureNeeds), and the sentence says so:
     "0 of 14" beside 702 kcal logged today read as a bug (QA, 10 Dec). */
  if(n.food<n.needFood){
    const now=Math.round(dayTotals(today()).kcal||0);
    out.push(t('food.needFood',{n:n.food,days:n.days,need:n.needFood})+
      (n.partial?' '+t('food.needPart',{n:n.partial}):'')+
      (now>0?' '+t('food.needToday',{kcal:now}):''));
  }
  const brk=(typeof measureFrom==='function')?measureFrom():null;
  if(brk&&dayGap(brk,today())<DIET.LOOP.minWindow)
    out.push(t('food.needReset',{date:fmtDate(brk,{day:'numeric',month:'long',year:'numeric'}),n:DIET.LOOP.minWindow,left:DIET.LOOP.minWindow-dayGap(brk,today())}));
  if(!n.before)out.push(t('food.needBefore'));
  else if(n.weighA<n.needWeigh||n.weighB<n.needWeigh)out.push(t('food.needWeigh',{a:n.weighA,b:n.weighB,need:n.needWeigh}));
  return out;
}

/* ---------- how long a window ----------
   One cycle, for someone who has one. The research is in SEX-AND-CYCLE.md;
   the short version is that water held and released over a cycle moves the
   weight trend with no tissue behind it, and a window exactly one cycle long
   contains a whole wave, so it cancels. It needs no period dates — a fixed
   four weeks already removes nearly all of it — and dates only sharpen it
   when they happen to be there.

   core/private.js holds those dates, deliberately outside ST, and this is the
   one place the engine asks. It asks for a LENGTH, never a date: "her window
   is 31 days" is a period date said in other words, so nothing downstream is
   told where the number came from. */
function loopWindow(){
  const base=DIET.LOOP.window;
  if(typeof hasCycle==='function'&&hasCycle()){
    const n=typeof lastCycleLen==='function'?lastCycleLen():null;
    if(n>0)return n;
  }
  return base;
}
/* The longest window the log can actually carry, up to the one asked for. A
   four-week window needs four weeks of weigh-ins; a lifter in their first
   fortnight has none, and waiting a month for a first target is worse than a
   noisier first number. So it grows into place a week at a time. */
function usableWindow(want){
  want=want||loopWindow();
  const floor=DIET.LOOP.minWindow;
  /* A window never reaches past the day the person said something changed:
     averaging across a step reports a number that was never true on either
     side of it. See domain/avoid.js. */
  const brk=(typeof measureFrom==='function')?measureFrom():null;
  if(brk){
    const room=dayGap(brk,today());
    if(room<floor)return floor;                 // too soon to measure anything
    want=Math.min(want,room);
  }
  for(let d=want;d>=floor;d-=7)if(measureNeeds(d).ok)return d;
  /* Nothing is usable yet, so the floor is returned rather than the target.
     That is what the "what is missing" message is built from, and it should
     describe the nearest window that will actually produce a number — telling
     someone six days in that they need fourteen days of food is true of the
     four-week window and useless to them. */
  return floor;
}

/* Expenditure over a window: what you ate, corrected by what the trend did. */
function expenditure(days){
  days=days||usableWindow();
  /* Refuses rather than reports across a step change. A fortnight of saying
     "no number yet, and here is why" is better than a month of carrying one
     that stopped being true. */
  const brk=(typeof measureFrom==='function')?measureFrom():null;
  if(brk&&dayGap(brk,today())<DIET.LOOP.minWindow)return null;
  const from=addDays(today(),-days), s=trendSeries(days+40);
  const t0=trendAt(s,from), t1=trendAt(s,today());
  if(t0==null||t1==null)return null;
  const need=measureNeeds(days), fed=need.fed;
  if(!need.ok)return null;                                       // too sparse to mean anything
  const intake=avg(fed);
  const dKg=t1-t0;
  const tdee=intake-(dKg*KCAL_PER_KG)/days;
  if(!(tdee>0)||!isFinite(tdee))return null;                     // not a measurement, whatever went in
  return {tdee:Math.round(tdee),intake:Math.round(intake),dKg:Math.round(dKg*100)/100,
          days,logged:fed.length,rate:Math.round((dKg/days*7)*100)/100,weighIns:need.weighA+need.weighB};
}
function energyBalance(days){
  const e=expenditure(days); if(!e)return null;
  return {diff:Math.round(e.intake-e.tdee),tdee:e.tdee,intake:e.intake};
}

/* How far the scale itself can be trusted. The scatter of weigh-ins around the
   trend gives the day-to-day noise; from it follows how uncertain a two-week
   expenditure is. For a = 0.25 a residual is 0.80 of the noise. A trend point
   carries the full noise of one reading when it is the first, and settles at
   a/(2-a) of its variance after about eight — so the first measurement a new
   lifter gets is honestly wider than the ones that follow.
   Too few weigh-ins to measure scatter: the upper bound of normal day-to-day
   variation stands in — 1 % of bodyweight (Cheuvront 2013) — and says so.  */
const trendVar=k=>{const a=TREND_A,q=Math.pow(1-a,2*Math.max(0,k-1));return q+a/(2-a)*(1-q)};
function weightNoise(days){
  days=days||usableWindow();
  const s=trendSeries(28), pts=s.filter(x=>x.kg!=null), w=trendAt(s,today());
  if(!w)return null;
  const a=TREND_A, kRes=(1-a)*Math.sqrt(2/(2-a)), from=addDays(today(),-days);
  let k0=0,k1=0; ST.profile.bw.forEach(b=>{if(b.date<=today())k1++;if(b.date<=from)k0++});
  const kGap=Math.sqrt(trendVar(Math.max(1,k0))+trendVar(Math.max(1,k1)));
  let sd, assumed=false;
  if(pts.length>=8){
    const r=pts.map(x=>x.kg-x.trend), m=avg(r);
    sd=Math.sqrt(sum(r.map(v=>(v-m)*(v-m)))/(r.length-1))/kRes;
  }else{sd=w*0.01;assumed=true}
  return{sd:Math.round(sd*100)/100,n:pts.length,assumed,
    rateSe:Math.round(kGap*sd*7/days*100)/100,                     // kg a week
    tdeeSe:Math.round(kGap*sd*KCAL_PER_KG/days)};                  // kcal a day
}

/* ---------- what the store holds for this engine ----------
   An import, a hand-edited backup or an older version can leave anything in
   these fields. They are read through here: a value of the wrong shape is
   dropped, a number that arrived as text is a number again. Nothing in the
   nutrition engine may throw, or do arithmetic on text, because of them.   */
const isDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s);
const isRec=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const numOr=(v,d)=>{const n=typeof v==='number'?v:(typeof v==='string'&&v.trim()!==''?+v:NaN);return isFinite(n)?n:d};
/* Reading the food state does not change it.

   This used to BE the normaliser: every one of the thirty places that asks
   for ST.food ran the whole clean-up, during a render, and it deleted
   fields while it was at it. Three things follow from that, all of them
   bad. A delete cannot travel between devices, so a field cleaned away here
   came back from the other phone. The clean-up rewrote values during a
   draw, which changed the state's hash and made the sync think there was
   something to send when nobody had done anything. And a read that writes
   is a read nobody can reason about: curPhase() was one of these too, and
   it threw away the phase Ivan had just aimed.

   So the clean-up happens once, when state ARRIVES — at boot and after a
   sync — and this is a plain read. normalizeFood() is the one that writes,
   and it says so in its name. */
const foodState=()=>ST.food;
function normalizeFood(){
  const f=ST.food, p=ST.profile, pos=v=>Math.max(0,Math.round(numOr(v,0)));
  if(!isRec(f.goals))f.goals=blank().food.goals;
  ['kcal','p','c','f'].forEach(k=>{if(typeof f.goals[k]!=='number'||!isFinite(f.goals[k]))f.goals[k]=pos(f.goals[k])});
  if(f.goals.fib!==undefined&&typeof f.goals.fib!=='number')f.goals.fib=pos(f.goals.fib)||undefined;
  const kindOk=k=>DIET_KINDS.indexOf(k)>=0, dayOrNone=v=>v==null||isDay(v);
  if(isRec(f.phase)&&kindOk(f.phase.kind)){
    const ph=f.phase, pre=dietPreset(ph.kind,ph.preset), wk=numOr(ph.weeks,0), sw=numOr(ph.startW,0);
    ph.preset=pre.id; ph.pct=pre.pct;                       // the rate is the preset's, not whatever was stored
    if(!isDay(ph.start))ph.start=null;
    ph.weeks=wk>0?Math.round(wk):null; ph.startW=sw>0?sw:null;
    /* The phase planned to follow it (planPhase): kept only while it is readable. */
    if(ph.next!==undefined&&ph.next!==null){
      const n=ph.next;
      if(isRec(n)&&kindOk(n.kind)&&isDay(n.start)){
        n.preset=dietPreset(n.kind,n.preset).id; const nw=numOr(n.weeks,0); n.weeks=nw>0?Math.round(nw):null;
        n.bridge=n.bridge===true;
      }else ph.next=null;
    }
  }else if(f.phase!==undefined){
    /* Thrown away because it was unreadable. That loses the rate, the stamp
       and everything else, so it is never silent. */
    if(f.phase!==null)phaseNote('normalizeFood: unreadable, discarded',f.phase);
    f.phase=null;
  }
  if(isRec(f.plan)&&numOr(f.plan.tdee,0)>0){
    const pl=f.plan, fl=numOr(pl.floor,0);
    pl.tdee=numOr(pl.tdee,0); pl.n=Math.max(1,pos(pl.n)); pl.held=pos(pl.held);
    if(!isDay(pl.date))pl.date=null;
    pl.kcal=pos(pl.kcal); pl.floor=fl>0?fl:null;
  }else if(f.plan!==undefined)f.plan=null;
  const okPhase=x=>isRec(x)&&kindOk(x.kind)&&dayOrNone(x.start)&&dayOrNone(x.end);
  const okLog=x=>isRec(x)&&isDay(x.date)&&typeof x.kcal==='number';
  const okBf=x=>isRec(x)&&isDay(x.date)&&typeof x.pct==='number'&&x.pct>=3&&x.pct<=60;
  if(!Array.isArray(f.phases)||!f.phases.every(okPhase))
    f.phases=(Array.isArray(f.phases)?f.phases:[]).filter(x=>isRec(x)&&kindOk(x.kind))
      .map(x=>Object.assign(x,{start:isDay(x.start)?x.start:null,end:isDay(x.end)?x.end:null}));
  if(!Array.isArray(f.checkins)||!f.checkins.every(okLog))
    f.checkins=(Array.isArray(f.checkins)?f.checkins:[]).filter(x=>isRec(x)&&isDay(x.date)).map(x=>Object.assign(x,{kcal:pos(x.kcal)}));
  if(!Array.isArray(p.bf)||!p.bf.every(okBf))
    p.bf=(Array.isArray(p.bf)?p.bf:[]).filter(isRec).map(x=>Object.assign(x,{pct:numOr(x.pct,0)})).filter(okBf);
  if(f.lastCheckIn!==undefined&&!isDay(f.lastCheckIn))f.lastCheckIn=null;
  /* Targets typed by hand before 14 Dec left the style on 'auto', so the day
     raised them to the floor and the next check-in replaced them (P0: a hand-
     typed 1 500 showed as 1 944). When the targets in force are the ones last
     typed by hand, they are the person's: the style says so. Once, here. */
  if(dietStyle()==='auto'&&f.goals&&f.goals.kcal>0){
    const last=f.checkins.reduce((a,x)=>!a||x.date>a.date?x:a,null);
    if(last&&last.why==='manual'&&last.kcal===f.goals.kcal)f.style='manual';
  }
  /* An entry's clock is minutes since midnight. Entries imported before 15 Dec
     carried the file's time as text ("08:00"), which every meal and hour view
     read as no time at all (audit N1); turned into minutes once, here. */
  (Array.isArray(f.log)?f.log:[]).forEach(x=>{if(x&&typeof x.t==='string')x.t=clockMin(x.t)});
  /* Recents and favourites that are base foods follow the corrected rows (domain/food-base.js). */
  if(typeof baseRefresh==='function')baseRefresh(f);
  /* The foods of an imported diary stand in the recents (domain/food.js), for diaries imported before 22 Dec too. */
  recentImported(f);
  /* Products put in place of a recipe's ingredients (domain/recipe-rules.js). */
  if(typeof recipeSwapTidy==='function')recipeSwapTidy(f);
  /* The year plan (domain/year-plan.js). */
  if(typeof normalizeYear==='function')normalizeYear(f);
  return f;
}

/* ---------- body fat: one number for the whole app (rule E; Ivan, 14 Dec, audit D6) ----------
   The Body fat card, the calorie floor, protein per kilogram of fat-free mass,
   energy availability and the check-in all read bodyFatNow(): the tape (US
   Navy), the photo estimate and a figure the person typed, each carried to
   today along the weight trend (domain/bodyfat.js, bfCombine). There used to
   be two: the card worked out its own, and the targets used only a figure
   typed into the food wizard, held forever — so the card could say 14.7 %
   while protein was set from a 20 % typed months earlier.

   A typed figure is still the person's: setBodyFat keeps it, dated, and when
   it is newer than every reading it is the number. */
function setBodyFat(pct,d){
  pct=+pct; if(!(pct>=3&&pct<=60))return false;
  if(!Array.isArray(ST.profile.bf))ST.profile.bf=[];
  const date=isDay(d)?d:today(), list=ST.profile.bf.filter(b=>b.date!==date);
  list.push({date,pct:Math.round(pct*10)/10}); list.sort((a,b)=>a.date<b.date?1:-1);
  ST.profile.bf=list; return save();
}
/* What bfCombine reads on day asOf (default today): the readings, the typed
   figures and the weight trend, long enough to reach the oldest of them. Reads only. */
function bfInputs(asOf){
  const P=ST.profile||{}, ms=Array.isArray(P.ms)?P.ms:[], ph=Array.isArray(P.bfAi)?P.bfAi:[], en=Array.isArray(P.bf)?P.bf:[];
  const to=isDay(asOf)?asOf:today(), d0=ms.concat(ph,en).map(r=>r&&r.date).filter(isDay).sort()[0];
  const ser=d0?trendSeries(Math.min(800,Math.max(30,dayGap(d0,today())+1))):[];
  return{sex:SEX(),height:HEIGHT(),ms:ms,photos:ph,entered:en,wt:d=>trendAt(ser,d),asOf:to};
}
const bodyFatNow=asOf=>bfCombine(bfInputs(asOf));
/* Fat-free mass today = the trend weight × (1 − the one body-fat number).
   With no reading in the last six weeks the newest typed figure is used as it
   always was — fat-free mass fixed at the weight of its day — so an old entry
   keeps the floor where it stood instead of falling to the 85 % assumption;
   the card shows nothing then (src 'old'). */
function leanMass(){
  foodState();
  const s=trendSeries(30), now=trendAt(s,today()); if(!now)return null;
  const c=bodyFatNow();
  if(c){
    const last=c.parts.reduce((a,p)=>p.date>a?p.date:a,'');
    return{ffm:Math.round(now*(1-c.bf/100)*10)/10,pct:c.bf,date:last,ageDays:dayGap(last,today()),weight:Math.round(now*10)/10,src:'card'};
  }
  const b=Array.isArray(ST.profile.bf)?ST.profile.bf[0]:null; if(!b||!(b.pct>0))return null;
  const age=dayGap(b.date,today()), s2=trendSeries(Math.max(30,age+3));
  const then=trendAt(s2,b.date)||now;
  return{ffm:Math.round(then*(1-b.pct/100)*10)/10,pct:b.pct,date:b.date,ageDays:age,weight:then,src:'old'};
}
const mealsPerDay=()=>typeof dayFor==='function'?clamp(dayFor(today()).meals.length,1,8):clamp(Math.round(ST.settings.meals)||4,2,8);

/* ---------- the diet phase ----------
   profile.goal stays the one place that says bulk, cut or maintain — the
   mesocycle engine and the landmarks read it. The phase adds what a goal
   alone does not carry: since when, how fast, for how long.
   If the goal was changed somewhere else (the profile has a switch), the
   phase is rolled over here the next time anything asks for it, and marked
   fresh so the screen can ask for a rate instead of assuming one silently. */
const phaseDays=ph=>ph&&ph.start?dayGap(ph.start,ph.end||today()):null;
const phaseWeek=ph=>{const d=phaseDays(ph);return d==null?null:Math.floor(Math.max(0,d)/7)+1};
/* Reading the phase does not change it.

   This used to roll the phase over whenever it disagreed with
   profile.goal — on a render, because that is when something asks. Two
   devices made that fatal. The phase is a decision and merges whole by its
   stamp; profile.goal is the SAME decision written down a second time, and
   it merges field by field with no stamp. So after a sync a device could
   hold today's phase beside yesterday's goal, and the next render read the
   disagreement, archived the phase Ivan had just aimed, and opened a new
   one with no rate. The card asked for a rate again. Every time.

   So: the phase's own `kind` is the decision, profile.goal follows it, and
   changing the goal is something a person does — switchGoal() — not
   something a redraw discovers. The only write left here is the very first
   phase, which is not a rollover: there is nothing to archive. */
/* ---------- the journal ----------

   Ivan has chosen the same rate four times. Every investigation afterwards
   was reasoning from the end state, because nothing recorded what had
   touched the phase. So every write to the phase says so here: who did it,
   when, which phase, and whether the card is left asking.

   It lives in the state, so it survives a reload and travels to the other
   device — which is the only way to see a sequence that happens across two
   of them. Thirty events, oldest dropped. */
const PHLOG_MAX=30;
function phaseNote(who,ph,extra){
  try{
    if(!Array.isArray(ST.phlog))ST.phlog=[];
    ST.phlog.push(Object.assign({
      t:Date.now(), who:String(who||'?'),
      id:ph?ph.id:null, kind:ph?ph.kind:null, preset:ph?ph.preset:null,
      fresh:!!(ph&&ph.fresh), at:ph?ph.at||0:0,
      goal:ST.profile?ST.profile.goal:null
    },extra||{}));
    if(ST.phlog.length>PHLOG_MAX)ST.phlog=ST.phlog.slice(-PHLOG_MAX);
  }catch(e){}
}
/* The journal as plain lines, newest first — for the screen and for a test
   that needs to say which step put the card back. */
function phaseStory(){
  return (Array.isArray(ST.phlog)?ST.phlog:[]).slice().reverse().map(function(e){
    return new Date(e.t).toISOString().slice(0,16).replace('T',' ')+'  '+e.who+
      '  '+(e.kind||'?')+'/'+(e.preset||'?')+(e.fresh?'  ASKS FOR A RATE':'')+
      (e.note?'  '+e.note:'');
  });
}

function curPhase(){
  const f=foodState();
  if(!isRec(f.phase)){
    f.phase=dietNewPhase(dietKind(ST.profile.goal),{id:uid(),start:null,
      startW:trendAt(trendSeries(30),today())});
    phaseNote('curPhase: there was none',f.phase);
  }
  else if(dietKind(ST.profile.goal)!==f.phase.kind&&f.phase.at){
    /* They disagree and the phase was decided deliberately: the goal is the
       stale copy. Put it right rather than act on the disagreement. */
    phaseNote('curPhase: the goal follows the phase',f.phase,{note:'goal was '+ST.profile.goal});
    ST.profile.goal=f.phase.kind;
  }
  return f.phase;
}
/* Changing the goal: the old phase is closed, a new one opens, and it is
   marked as needing a rate — which is a question for the person, asked on
   the card, rather than a rate chosen for them. Called from wherever a goal
   is actually set; nothing discovers a goal change by itself. */
function switchGoal(kind){
  /* Under 18 a cut is maintenance here too, as in startPhase (audit B3: the
     profile's goal and the plan builder's quick start opened a deficit). */
  kind=phaseKindFor(kind);
  const f=ST.food, cur=curPhase();
  if(kind===cur.kind)return cur;
  /* Too soon after a cut of full length: it is planned for its first free day (cutWait). */
  const wait=kind==='cut'?cutWait():null;
  if(wait){planPhase({kind,start:wait});return cur}
  cur.end=today(); f.phases=[cur].concat(f.phases||[]).slice(0,40);
  f.phase=dietNewPhase(kind,{id:uid(),start:today(),preset:cutPace(kind),
    startW:trendAt(trendSeries(30),today()),afterCutWeeks:cutWeeks(cur)});
  if(kind==='cut')cutFit(f.phase);
  f.phase.fresh=true;                 // no rate yet, and the card says so
  f.phase.at=stampAt();              // but the switch itself was decided now
  ST.profile.goal=kind;
  phaseNote('switchGoal',f.phase,{note:'from '+cur.kind});
  retarget(); save();
  return f.phase;
}
/* How long a cut really ran, in weeks — 0 when it was not a cut or nobody
   knows when it began: a length that was only planned is not a length. */
const cutWeeks=ph=>ph&&ph.kind==='cut'&&phaseDays(ph)!=null?Math.max(0,phaseDays(ph))/7:0;

/* ---------- how long a cut may be ----------
   Ivan, 27 Dec: «12 тижнів це максимум по сушці… для дорослих, я думаю, так само», then maintenance, then on again;
   and of a week eaten over: «це не вважається сушкою», name it honestly and offer one more week.

     the most in a row   DIET.LEN.cutMax weeks, fastCutMax at the aggressive pace
     a rest              CUT_REST days or more without a cut start the count again; a shorter break does not
     a week that was no cut   is not counted (cutWeekRead)
     at the limit        maintenance by itself (cutCapDue), a week after the app first said so and never sooner
     a new cut           not before the rest is over (cutWait): asked for earlier, it is planned for that day

   A cut with no known start is not counted: nobody said when it began. */
const CUT_REST=14;            // days (TEEN.rest at 16–17, age-policy.js)  @source S420
const CUT_WEEK_FOOD=5;        // days of food a week is read from, the least measureNeeds asks of any window  @source S420
/* 16 or 17: the narrow way of age-policy.js. The cautious pace only, a longer rest, and every week counts by the calendar:
   weeks of eating over are not a reason to diet for longer at that age, and nobody is told that a week "failed". */
const cutMinor=()=>typeof ageMinorNow==='function'&&ageMinorNow();
const cutRest=()=>cutMinor()?TEEN.rest:CUT_REST;
const cutPace=(kind,id)=>dietKind(kind)==='cut'&&cutMinor()?'slow':id;
/* Why someone known to be 16 or 17 may not begin a cut: 'height' not known, no 'weight' in the last TEEN.fresh days (the
   trend carries an old one on to today), a weight that is not over the 'normal', 'age' under 16; null when they may. */
function teenCutWhy(){
  if(ageClassNow()!=='minor')return'age';
  const cm=HEIGHT(), kg=trendAt(trendSeries(30),today());
  if(!cm)return'height';
  const since=addDays(today(),-TEEN.fresh);
  if(kg&&!teenOver({kg,cm,sex:SEX(),years:teenYears(BDAY(),ageNow(),today())}))return'normal';      // however old: nothing newer says otherwise
  return kg&&(ST.profile.bw||[]).some(b=>+b.kg>0&&isDay(b.date)&&b.date>=since&&b.date<=today())?null:'weight';
}
const cutCap=preset=>preset==='fast'?DIET.LEN.fastCutMax:DIET.LEN.cutMax;
/* What the person burned at the end of a day, as the app knew it then: {tdee, measured}. */
function cutBurn(d,w){
  const f=ST.food, c=(f.checkins||[]).find(x=>x.date<=d&&x.tdee>0&&x.why!=='estimate'), pl=f.plan;
  if(c&&pl&&pl.tdee>0)return{tdee:c.tdee,measured:true};
  if(pl&&pl.tdee>0)return{tdee:Math.round(pl.tdee),measured:true};
  const e=w?estimateTdee(w):null;return e?{tdee:e,measured:false}:null;
}
/* One finished week of a cut, from its first day: was there a deficit at all?
   It was no cut when the food logged came to what the person burns, or more. The line is burn less the deficit that would
   move the weight by DIET.MAINT_BAND, which the app calls holding everywhere else. The target is not the line: 200 kcal
   over it and still under the burn is a slower cut, and it counts. Fat or carbohydrate over their targets do not decide.
   A burn that is only the first estimate is not enough by itself: the weight must not be falling either.
   Too few days of food, or no burn known: nothing can be said, and the week counts.
   `s` is a trend series that reaches back to the week. */
function cutWeekRead(from,s){
  const fed=[];
  for(let i=0;i<7;i++){const d=addDays(from,i), k=dayTotals(d).kcal;if(k>0&&dayCounted(d,k))fed.push(k)}
  const to=addDays(from,6), w=trendAt(s,to), out={from,to,days:fed.length,off:false};
  if(fed.length<CUT_WEEK_FOOD||!w)return out;
  const b=cutBurn(to,w); if(!b)return out;
  const intake=avg(fed), hold=DIET.MAINT_BAND/100*w, w0=trendAt(s,from);
  out.intake=Math.round(intake);out.tdee=b.tdee;
  out.off=intake>b.tdee-hold*KCAL_PER_KG/7&&(b.measured||(w0!=null&&w-w0>-hold));
  return out;
}
/* The cut in a row up to `day` (not in it): {weeks: counted, off: not counted, end, capped}. Breaks shorter than a rest
   are inside it, their days are not. */
function cutRun(day){
  day=day||today();
  const f=ST.food||{}, out={weeks:0,off:0,end:null,capped:false};
  const list=(f.phases||[]).concat(isRec(f.phase)?[f.phase]:[]).filter(x=>isRec(x)&&x.kind==='cut'&&isDay(x.start))
    .map(x=>({a:isDay(x.from)&&x.from<x.start?x.from:x.start,b:isDay(x.end)&&x.end<day?x.end:day,capped:x.capped===true}))
    .filter(x=>x.b>x.a).sort((x,y)=>x.b<y.b?1:x.b>y.b?-1:0);
  let next=day; const segs=[];
  for(const c of list){
    if(dayGap(c.b,next)>=cutRest())break;
    const b=c.b<next?c.b:next; if(b<=c.a)continue;
    if(!out.end){out.end=b;out.capped=c.capped}
    segs.push([c.a,b]);next=c.a;
  }
  if(!segs.length)return out;
  const s=trendSeries(dayGap(next,today())+7), all=cutMinor();
  segs.forEach(g=>{
    const n=dayGap(g[0],g[1]);out.weeks+=n/7;
    for(let i=0;!all&&i+7<=n;i+=7)if(addDays(g[0],i+7)<=today()&&cutWeekRead(addDays(g[0],i),s).off){out.weeks--;out.off++}
  });
  return out;
}
/* The first day a new cut may begin on, when `day` is too soon; null when it may begin then. */
function cutWait(day){
  day=day||today();
  const cur=ST.food&&ST.food.phase; if(isRec(cur)&&cur.kind==='cut')return null;
  const r=cutRun(day); if(!r.end||!(r.capped||DIET.LEN.cutMax-r.weeks<1))return null;
  return addDays(r.end,cutRest());
}
/* The longest a cut may be set to, in whole weeks from its start: the one that runs, or one that starts on `day`. */
function cutLongest(preset,day){
  const cur=ST.food&&ST.food.phase, on=isRec(cur)&&cur.kind==='cut'&&isDay(cur.start)&&cur.start<=today();
  const cap=cutCap(preset), n=on?dayGap(cur.start,today())/7+cap-cutRun().weeks:cap-cutRun(isDay(day)?day:today()).weeks;
  return Math.max(1,Math.floor(n+0.001));
}
/* Whether the aggressive pace still fits: it is for a cut of up to fastCutMax weeks, those already done included. */
function cutFastOk(day){
  const cur=ST.food&&ST.food.phase;
  if(isRec(cur)&&cur.kind==='cut'&&cur.preset==='fast')return true;
  return DIET.LEN.fastCutMax-cutRun(day).weeks>=1;
}
/* Where the running cut stands against its limit: {left: weeks, last: the last day of it, max, off}, or null. */
function cutCapNow(){
  const ph=ST.food&&ST.food.phase; if(!isRec(ph)||ph.kind!=='cut'||!isDay(ph.start)||ph.start>today())return null;
  const r=cutRun(), max=cutCap(ph.preset), left=max-r.weeks, seen=String(ST.food.cutSoon||'').split(';');
  let end=addDays(today(),Math.max(0,Math.ceil(left*7-0.001)));
  const said=seen[0]===String(ph.id)&&isDay(seen[1])?addDays(seen[1],7):null;
  if(said&&said>end)end=said;
  return{left,max,off:r.off,weeks:r.weeks,end,said:!!said};
}
/* The limit reached: maintenance from today. Called with phaseDue, where state arrives, never while drawing.
   The person hears of it first: in the last week the day is written down (food.cutSoon 'phase;day', the card shows it),
   and the change waits until seven days after that, so an app opened after a month away does not change the calories unasked.
   Both devices make the same phase of it: its id and stamp come from the cut's own, and anything decided later wins. */
function cutCapDue(){
  const f=ST.food, c=cutCapNow(); if(!c)return false;
  const ph=f.phase;
  /* More than a week left again (a slower pace, a week that did not count): what was said is no longer so, and it will be
     said again in its time. */
  if(c.left>1){if(!c.said)return false;f.cutSoon='';return true}
  if(!c.said){f.cutSoon=ph.id+';'+today();return true}
  if(c.left>0.001||c.end>today())return false;
  const n=ph.next; rampStart();
  ph.end=today();ph.next=null;ph.capped=true;
  f.phases=[ph].concat((f.phases||[]).filter(x=>!(x&&x.id&&x.id===ph.id))).slice(0,40);
  f.phase=Object.assign(dietNewPhase('maintain',{id:ph.id+'-m',start:today(),startW:trendAt(trendSeries(30),today()),afterCutWeeks:c.weeks,weeks:cutMinor()?TEEN.rest/7:undefined}),
    {fresh:false,cap:true,at:ph.at?ph.at+1:Date.now()});
  if(isRec(n)&&isDay(n.start)){
    const from=addDays(today(),cutRest());
    f.phase.next=n.kind==='cut'&&n.start<from?Object.assign({},n,{start:from}):n;
  }
  if(ST.profile)ST.profile.goal='maintain';
  phaseNote('cutCapDue: the cut reached its limit',f.phase,{note:Math.round(c.weeks*10)/10+' weeks, '+c.off+' not counted'});
  retarget();
  return true;
}
/* After a cut that reached its limit: {from: the first day a new one may begin, best: the day the advised maintenance is
   over}, until the first of them has come. */
function cutRestNow(){
  const ph=ST.food&&ST.food.phase; if(!isRec(ph)||ph.kind!=='maintain'||ph.cap!==true||!isDay(ph.start))return null;
  const from=addDays(ph.start,cutRest());if(from<=today())return null;
  const best=ph.weeks>0?addDays(ph.start,ph.weeks*7):from;return{from,best:best>from?best:from};
}
/* The week that has just finished, when it was no cut and nobody has answered yet: cutWeekRead's figures, `goal` (the
   target then) and `add` (one more week fits the planned length). */
function cutWeekOff(){
  const f=ST.food, ph=f&&f.phase; if(!isRec(ph)||ph.kind!=='cut'||!isDay(ph.start)||cutMinor())return null;
  const n=Math.floor(dayGap(ph.start,today())/7); if(n<1)return null;
  const from=addDays(ph.start,7*(n-1)); if(f.cutWkSeen===from)return null;
  const r=cutWeekRead(from,trendSeries(28)); if(!r.off)return null;
  const g=targetOver(from,addDays(from,7));
  return Object.assign(r,{n,goal:g?Math.round(g):null,add:ph.weeks>0&&ph.weeks<cutLongest(ph.preset)});
}
function cutWeekAnswer(add){
  const o=cutWeekOff(); if(!o)return false;
  const ph=ST.food.phase;
  if(add&&o.add){ph.weeks+=1;ph.at=stampAt();phaseNote('cutWeekAnswer: a week that was no cut, one more added',ph)}
  ST.food.cutWkSeen=o.from;
  return save();
}
/* Begin a phase, or re-aim the one that is running. Changing only the rate or
   the length of the same phase archives nothing; a different kind closes the
   old phase and opens a new one. The measured expenditure carries across —
   the body did not reset because the goal did — and targets follow at once. */
/* Under 18 a calorie deficit is closed (domain/age-policy.js; the first run
   swaps a cut for a recomposition, domain/onboard-flow.js) but for one narrow
   way: at 16–17, over the normal weight for the height and age, the cautious
   pace (teenCutWhy; Ivan, 27 Dec). Any other cut asked for becomes maintenance,
   and the answer says so (`swapped`), wherever it was asked — the phase screen,
   the wizard, a plan for a later day.
   An unknown age is not 18 (ageAllowsNow): a NEW cut waits for the date of
   birth, which the screens ask for first (ageCutAsk, ui/screen-age.js). A cut
   that already runs goes on, and may be re-aimed, until the date is known. */
function phaseKindFor(k){
  const kind=dietKind(k);
  if(kind!=='cut'||typeof ageAllowsNow!=='function'||ageAllowsNow('deficit'))return kind;
  const cur=ST.food&&ST.food.phase;
  if(ageMinorNow()){
    const why=teenCutWhy(), runs=isRec(cur)&&cur.kind==='cut'&&cur.preset==='slow';
    return !why||(runs&&(why==='weight'||why==='height'))?kind:'maintain';      // one that runs goes on until something new is known
  }
  return isRec(cur)&&cur.kind==='cut'?kind:'maintain';
}
/* A cut that began before the age was known, or a cut planned for later, ends
   the moment the age says under 18: maintenance from today, targets follow.
   Where a cut is open at 16–17 it goes over to the cautious pace instead, and
   ends as soon as the weight is back in the normal range (`normal` on the new
   phase, which the card explains).
   Called where the date is set and where state arrives. True when it wrote;
   the caller saves. */
function phaseAgeCheck(){
  if(typeof ageMinorNow!=='function'||!ageMinorNow())return false;
  const ph=ST.food&&ST.food.phase; if(!isRec(ph))return false;
  const why=ph.kind==='cut'||isRec(ph.next)&&dietKind(ph.next.kind)==='cut'?teenCutWhy():null;
  if(ph.kind==='cut'){
    if(!why){if(ph.preset==='slow'&&isDay(ph.start))return false;startPhase({kind:'cut',start:isDay(ph.start)?ph.start:today()});return true}
    if(why==='weight'||why==='height')if(ph.preset==='slow')return false;      // nothing new is known: what runs, runs
    rampStart();startPhase({kind:'maintain'});if(why==='normal')ST.food.phase.normal=true;
    return true;
  }
  /* A planned one waits for a fresh weight, past its day too (phasePlanDue); Food asks for it. */
  if(why&&isRec(ph.next)&&dietKind(ph.next.kind)==='cut'&&why!=='weight'){
    ph.next=null;ph.at=stampAt();phaseNote('phaseAgeCheck: no cut under 18',ph);return true}
  return false;
}
function startPhase(o){
  o=o||{};
  const f=ST.food, cur=curPhase(), asked=dietKind(o.kind||cur.kind), kind=phaseKindFor(asked);
  if(kind!==asked)o=Object.assign({},o,{preset:undefined});
  else if(kind==='cut'&&cutMinor())o=Object.assign({},o,{preset:'slow'});
  if(kind==='cut'){
    let day=isDay(o.start)?o.start:today(), wait=cur.kind==='cut'?null:cutWait(day);
    /* A first day in the past, inside the last cut or its rest: the cut begins on the day that rest ended. */
    while(wait&&wait>day&&wait<=today()){day=wait;wait=cutWait(day);o=Object.assign({},o,{start:day})}
    if(wait){const n=planPhase(Object.assign({},o,{kind,start:wait}));return{phase:curPhase(),targets:null,swapped:false,planned:n?n.start:null}}
    /* The aggressive pace is for a short cut: past it, the pace stays as it was. */
    if(o.preset==='fast'&&!cutFastOk(day))o=Object.assign({},o,{preset:cur.kind==='cut'?cur.preset:'rec'});
  }
  /* Starting now answers any phase that was planned for later: it is dropped
     as a value (null), so the drop travels to the other device. */
  cur.next=null;
  if(kind===cur.kind){
    const p=dietPreset(kind,o.preset||cur.preset);
    cur.preset=p.id;cur.pct=p.pct;
    if(o.weeks!==undefined)cur.weeks=o.weeks>0?Math.round(o.weeks):null;
    if(o.start!==undefined&&o.start!==cur.start){
      /* A cut moved to a later first day is still the same weeks in a row: they count from the day it was really begun
         (`first`). A day typed further back by mistake is not that day, so putting it right gives the weeks back. */
      const first=kind==='cut'?(isDay(cur.first)?cur.first:cur.start):null;
      cur.start=isDay(o.start)?o.start:first;cur.first=first;cur.from=first&&first<cur.start?first:null;
    }
    if(kind==='cut'&&cur.weeks>0)cur.weeks=Math.min(o.weeks>0?Math.max(cur.weeks,phaseWeek(cur)||1):cur.weeks,cutLongest(cur.preset));      // never shorter than it already is
    /* Aimed. Stored as a value, never as a missing field: a deletion cannot
       travel between devices, so `delete` here left the card asking for a
       rate that had already been chosen — see the stamp rule in sync.js. */
    cur.fresh=false;
  }else{
    cur.end=today(); f.phases=[cur].concat(f.phases||[]).slice(0,40);
    f.phase=dietNewPhase(kind,{id:uid(),preset:o.preset,weeks:o.weeks,start:isDay(o.start)?o.start:today(),
      startW:trendAt(trendSeries(30),today()),afterCutWeeks:cutWeeks(cur)});
    if(kind==='cut'){cutFit(f.phase);if(f.phase.start<today())f.phase.first=today()}
    ST.profile.goal=kind;
    f.phase.fresh=false;
  }
  /* The lifter decided this, just now. The stamp is what lets another
     device — or this one after a reload — tell this decision from the copy
     it still holds, instead of handing the older one back. */
  f.phase.at=stampAt();
  phaseNote('startPhase',f.phase);
  const targets=retarget(); save();
  return{phase:f.phase,targets,swapped:kind!==asked};
}
/* ---------- a phase planned for a later day ----------
   Ivan, 13 Dec: «plan the phase from next Monday». Until that day nothing
   changes — the running phase and its targets stay — so the plan is not the
   phase. It is kept on the running phase as its successor (`next`), which
   makes it part of the one stamped decision that already syncs whole
   (SYNC_DECISIONS food.phase): no new record, no new sync rule.
   On its first day phaseDue() makes it the phase, as startPhase() would have
   on that day. It uses the plan's own id and stamp, not new ones, so two
   devices that each reach the day turn the same plan into the same phase. */
const PHASE_PLAN_AHEAD=84, PHASE_PLAN_BACK=56;      // days: 12 weeks ahead, 8 back  @source S14
/* The days a phase may start on, given the running phase: 8 weeks back for a
   correction (further only to keep the start it already has), 12 ahead. */
function phaseStartRange(kind){
  const cur=curPhase(), back=addDays(today(),-PHASE_PLAN_BACK);
  const same=dietKind(kind||cur.kind)===cur.kind, wait=!same&&dietKind(kind)==='cut'?cutWait():null;      // not before the rest is over
  const min=wait||(same&&isDay(cur.start)&&cur.start<back?cur.start:back);
  return{min,max:addDays(today(),PHASE_PLAN_AHEAD)};
}
/* A new cut is no longer than what is left of the limit. */
function cutFit(ph){
  const m=isDay(ph.start)&&ph.start<=today()?cutLongest(ph.preset):cutLongest(ph.preset,ph.start);
  ph.weeks=ph.weeks>0?Math.min(ph.weeks,m):m;
}
function planPhase(o){
  o=o||{};
  /* `resume`: the same cut after a diet break — it was running already. */
  const cur=curPhase(), asked=dietKind(o.kind||cur.kind);
  const kind=o.resume===true&&(!cutMinor()||teenCutWhy()==='weight')?asked:phaseKindFor(asked), r=phaseStartRange(kind);
  if(!isDay(o.start)||o.start<=today()||o.start>r.max)return null;
  const start=kind==='cut'&&cutWait(o.start)||o.start;
  const p=dietPreset(kind,cutPace(kind,kind!==asked?undefined:kind==='cut'&&o.preset==='fast'&&!cutFastOk(start)?'rec':o.preset)), at=Date.now();
  cur.next={id:uid(),kind,preset:p.id,weeks:o.weeks>0?Math.round(o.weeks):null,start,at,bridge:!!o.bridge};
  cur.at=at;                           // planning is a decision about the running phase
  phaseNote('planPhase',cur,{note:kind+'/'+p.id+' from '+start});
  save();
  return cur.next;
}
/* The planned phase begins once its day has come. Returns true when it wrote;
   the caller saves (boot) or lets the arriving state be the baseline (sync).
   Called where state arrives and when the app comes back to the screen —
   never while drawing. */
function phaseDue(){
  const began=phasePlanDue();
  return cutCapDue()||began;      // and a cut that has reached its limit ends (cutCapDue)
}
/* A weight was logged today: at 16–17 a planned cut that waited for it begins, or a running one ends (phaseAgeCheck). */
function cutWeighed(){
  const ph=ST.food&&ST.food.phase; if(!isRec(ph)||!cutMinor())return;
  if(ph.kind==='cut'||isRec(ph.next)&&isDay(ph.next.start)&&ph.next.start<=today()){phaseAgeCheck();phasePlanDue()}
}
function phasePlanDue(){
  const f=ST.food; if(!f||!isRec(f.phase))return false;
  const cur=f.phase, n=cur.next;
  if(!isRec(n)||!isDay(n.start)||n.start>today())return false;
  /* At 16–17 a planned cut begins on a fresh weight: without one it waits, and then begins on the day of the first weigh-in.
     The day is read off the weigh-ins, never off the clock, so a phone opened later comes to the same one. */
  if(dietKind(n.kind)==='cut'&&cutMinor()){
    if(teenCutWhy()==='weight')return false;
    const days=(ST.profile.bw||[]).filter(b=>+b.kg>0&&isDay(b.date)&&b.date<=today()).map(b=>b.date).sort(), since=addDays(n.start,-TEEN.fresh);
    if(!days.some(d=>d>=since&&d<=n.start))n.start=days.find(d=>d>n.start)||n.start;
  }
  /* A cut planned before the limit was known, and too soon after the last one: it waits for its day. */
  const wait=dietKind(n.kind)==='cut'?cutWait(n.start):null;
  if(wait&&wait>n.start){n.start=wait;if(wait>today())return true}
  const kind=dietKind(n.kind), p=dietPreset(kind,cutPace(kind,n.preset)), at=n.at||cur.at||Date.now();
  if(n.bridge===true)rampStart(n.start);   // from maintenance to the new goal, step by step too
  cur.next=null;
  if(kind===cur.kind){
    if(kind==='cut'&&isDay(cur.start)){cur.from=isDay(cur.from)?cur.from:cur.start;cur.first=isDay(cur.first)?cur.first:cur.start}   // still the same weeks in a row (cutRun)
    cur.preset=p.id;cur.pct=p.pct;cur.weeks=n.weeks>0?n.weeks:null;cur.start=n.start;cur.fresh=false;
    if(kind==='cut')cutFit(cur);
    cur.startW=trendAt(trendSeries(30),n.start)||cur.startW;
  }else{
    cur.end=n.start;
    f.phases=[cur].concat((f.phases||[]).filter(x=>!(x&&x.id&&x.id===cur.id))).slice(0,40);
    f.phase=dietNewPhase(kind,{id:n.id,preset:p.id,weeks:n.weeks>0?n.weeks:undefined,start:n.start,
      startW:trendAt(trendSeries(30),n.start),afterCutWeeks:cutWeeks(cur)});
    if(kind==='cut')cutFit(f.phase);
    f.phase.fresh=false;
  }
  f.phase.at=at;
  if(ST.profile)ST.profile.goal=kind;
  phaseNote('phaseDue: the planned phase began',f.phase);
  retarget();
  return true;
}
const goalRate=()=>{const ph=curPhase();return dietSign(ph.kind)*ph.pct/100};   // share of bodyweight a week, signed

/* The calorie target that was in force, averaged over a stretch of days.
   null when the history does not reach back that far: no comparison is made
   against a target nobody recorded. */
function targetOver(from,to){
  const h=foodState().checkins.filter(x=>x.kcal>0);
  if(!h.length)return null;
  let tot=0,n=0;
  for(let d=from;d<to;d=addDays(d,1)){
    const x=h.find(c=>c.date<=d);           // newest first: the first not after d
    if(!x)return null;
    tot+=x.kcal;n++;
  }
  return n?tot/n:null;
}
function logTargets(o){
  const f=foodState();
  f.checkins=[Object.assign({date:today()},o)].concat(f.checkins).slice(0,104);
}

/* Targets for a given expenditure under the phase that is running. */
function targetsFor(tdee,ph,w,lean){
  /* The floor a cut is held to is the same one every day is held to
     (dayFloor): with the cost of training measured, availability plus that
     cost. Without it the target was stopped at the allowance floor while the
     days were held to the measured one — 2 300 kcal under a floor of 2 428 on
     the owner's real week (claude/qa/algo-audit-nutrition.md, N1). */
  /* At 16–17 a cut takes no more than TEEN.rate kg a week and TEEN.share of what is burned, whatever the weight. */
  const teen=ph.kind==='cut'&&cutMinor(), pct=teen?Math.min(ph.pct,TEEN.rate/w*100):ph.pct;
  const t=dietTarget({tdee,weight:w,kind:ph.kind,pct,ffm:lean?lean.ffm:null,sex:SEX(),exKcal:measuredExKcal()});
  if(teen)t.kcal=Math.max(t.kcal,Math.ceil(tdee*(1-TEEN.share)/10)*10);
  const m=dietMacros({kcal:t.kcal,weight:w,ffm:lean?lean.ffm:null,bf:lean?lean.pct:null,sex:SEX(),
    kind:ph.kind,pct:ph.pct,meals:mealsPerDay(),perKg:protPerKg(ph.kind),mine:protChosen()});
  return{t,m};
}
/* A starting guess at expenditure, for the weeks before there is anything to
   measure: Mifflin–St Jeor for resting, times 1.55 for someone who lifts
   several times a week and walks. It is a stranger's arithmetic and is
   marked as an estimate everywhere; the first check-in replaces it with the
   measured figure. Without it the targets sat at whatever was there before —
   for some people an old default of 3000 kcal, on a cut. */
const EST_ACTIVITY=1.55;   // @source S64
/* Keeps the starting guess current until the first measurement: on the
   first run, over the old 3000/175 default, and when weight, height or age
   have moved the guess by 50 kcal or more. Never over targets set by hand. */
function refreshEstimate(){
  const f=foodState();
  if(f.plan&&f.plan.tdee>0)return false;
  if(dietStyle()==='manual')return false;
  const w=trendAt(trendSeries(30),today()); if(!w)return false;
  const est=estimateTdee(w), g=f.goals||{};
  const legacy=g.kcal===3000&&g.p===175;
  if(!(g.kcal>0)||legacy||!f.estTdee||Math.abs(est-f.estTdee)>=50){retarget();save();return true}
  return false;
}
function estimateTdee(w){
  const bmr=bmrEstimate(w); if(!bmr)return null;
  return Math.round(bmr*EST_ACTIVITY/10)*10;
}
/* Resting expenditure, Mifflin–St Jeor (1990): 10 × kg + 6.25 × cm − 5 × age
   + 5 for a man, −161 for a woman, the midpoint −78 when sex is not stated.
   Missing height or age take the population middle. Also the resting share
   that energy.js takes off a watch's calories. */
/* @source S64 — the equation's coefficients, and the population middles for a
   missing height (cm) and age (years) */
const MSJ={kg:10,cm:6.25,age:5,m:5,f:-161,x:-78,hM:178,hF:164,hX:171,age0:30};
function bmrEstimate(w){
  if(!(w>0))return null;
  const sx=SEX(), h=(typeof HEIGHT==='function'&&HEIGHT())||(sx==='f'?MSJ.hF:sx==='m'?MSJ.hM:MSJ.hX);
  const a=(typeof ageNow==='function'&&ageNow())||MSJ.age0;
  return MSJ.kg*w+MSJ.cm*h-MSJ.age*a+(sx==='m'?MSJ.m:sx==='f'?MSJ.f:MSJ.x);
}
/* After the phase changed: the same planned expenditure, the new rate. With
   no measurement yet, the same arithmetic runs on the starting guess, and
   the targets say so (goalSource: 'estimate'). */
function rampMacros(m){
  const k=rampKcal(m.kcal);
  if(k===m.kcal){if(foodState().ramp)foodState().ramp='';return m}   // reached (or none): the ramp is over
  return Object.assign({},m,{kcal:k,c:Math.max(0,m.c+Math.round((k-m.kcal)/4))});
}
function retarget(){
  const f=foodState(), ph=curPhase(), w=trendAt(trendSeries(30),today());
  let plan=f.plan;
  if(!w)return null;
  if(!plan||!(plan.tdee>0)){
    if(dietStyle()==='manual')return null;
    const est=estimateTdee(w); if(!est)return null;
    const x=targetsFor(est,ph,w,leanMass()), m=rampMacros(x.m);
    const g=styleTargets({kcal:m.kcal,p:m.p,c:m.c,f:m.f,fib:m.fib});
    if(g)f.goals=g;
    f.estTdee=est;
    if(g)logTargets({kcal:g.kcal,p:g.p,c:g.c,f:g.f,tdee:est,why:'estimate',kind:ph.kind,preset:ph.preset});
    return Object.assign({stop:x.t.stop},f.goals);
  }
  const x=targetsFor(plan.tdee,ph,w,leanMass()), m=rampMacros(x.m);
  const g=styleTargets({kcal:m.kcal,p:m.p,c:m.c,f:m.f,fib:m.fib});
  if(g)f.goals=g;
  plan.kcal=m.kcal;plan.phase=ph.id;plan.floor=cutFloor(ph,w);
  /* The journal holds the targets in force (targetOver, dayTargetOn read it):
     what was written, never the engine's figure under targets kept by hand. */
  if(g)logTargets({kcal:g.kcal,p:g.p,c:g.c,f:g.f,tdee:Math.round(plan.tdee),why:'phase',kind:ph.kind,preset:ph.preset});
  return Object.assign({stop:x.t.stop},f.goals);
}
/* The calorie floor that goes with the plan — on a cut only. It is kept so
   that a single day's target (dayTargets) is held to it as well. */
function cutFloor(ph,w){
  if(ph.kind!=='cut'||!w)return null;
  const lean=leanMass();
  return dietFloor({ffm:lean?lean.ffm:null,weight:w,sex:SEX(),exKcal:measuredExKcal()}).kcal;
}
/* The floor a single day is held to on a cut. The plan's own figure when one
   has been written; until then (the starting estimate, the manual style) the
   same floor worked out from today's trend weight — a day used to run free
   there, and Ivan's rest day landed at 2 094 kcal under a floor of 2 154.
   Reads only: nothing is written while targets are drawn. */
function dayFloor(){
  /* The phase is the decision; profile.goal is a second copy of it that can
     lag behind after a sync (see curPhase). Read without writing. */
  const ph=ST.food&&isRec(ST.food.phase)?ST.food.phase:null;
  if((ph?ph.kind:ST.profile.goal)!=='cut')return 0;
  const p=ST.food&&ST.food.plan, stored=p&&p.floor>0?p.floor:0;
  /* The floor as it stands today. The plan's figure was right on the day it
     was written; measured training and weight move every week, and a stale
     figure let a day sit under today's floor (audit N3). The stored one still
     holds when it is the higher: the plan is the decision. */
  const w=trendAt(trendSeries(30),today());
  if(!(w>0))return stored;
  const lean=leanMass();
  return Math.max(stored,dietFloor({ffm:lean?lean.ffm:null,weight:w,sex:SEX(),exKcal:measuredExKcal()}).kcal);
}

/* ---------- the weekly check-in ----------
   Measures, compares with the plan, and proposes. Writes nothing: the lifter
   accepts or declines. null when there is nothing to measure with — never a
   number built on less than measureNeeds asks for (measureRule).

   The old shape survives at the top level (kcal, p, c, f, tdee, perWeek, w);
   the rest is the reasoning, for the screen to show rather than hide.      */
function checkIn(){
  const e=expenditure(); if(!e)return null;
  const s=trendSeries(40), w=trendAt(s,today()); if(!w)return null;
  const f=foodState(), ph=curPhase(), pre=dietPreset(ph.kind,ph.preset), lean=leanMass(), noise=weightNoise();
  const plan=f.plan&&f.plan.tdee>0?f.plan:null, daysIn=phaseDays(ph);
  let cor=dietCorrect({plan,measured:e.tdee,se:noise?noise.tdeeSe:0,intake:e.intake,got:e.rate,
    rateSe:noise?noise.rateSe:0,daysIn,window:e.days,daysSince:plan&&plan.date?dayGap(plan.date,today()):null});
  /* A check-in on a day the cycle holds water (the 5 days before a period and
     its first 2; domain/cycle.js) does not cut the plan: the water reads as
     a lower expenditure that is not there. The plan stays as it is and says
     why (cycle audit C11; the cycle zone's selector, edited here by the cycle
     owner on the coordinator's call, 15 Dec). */
  if(plan&&cor.step<0&&typeof cycIsWaterDay==='function'&&cycIsWaterDay(today()))cor=Object.assign({},cor,{tdee:plan.tdee,step:0,why:'water'});
  if(!(cor.tdee>0))return null;                                  // no expenditure, no targets
  const x=targetsFor(cor.tdee,ph,w,lean), t=x.t, m=x.m;
  m.why.kcal={calc:Math.round(cor.tdee)+' '+(t.delta<0?'−':'+')+' '+Math.abs(t.delta)+' = '+t.asked+' → '+m.kcal+' ккал',
    text:['Витрати з плану плюс енергія обраного темпу: '+fmtFix(Math.abs(t.perWeek),2)+' кг на тиждень по 7700 ккал за кілограм. Ту саму цифру беру в обидва боки, як MacroFactor: якою б не була справжня енергетична ціна кілограма, петля сходиться на тому самому темпі.'],
    src:['mfV3']};
  if(t.stop)m.why.kcal.text.push(t.stop.ex
    ?nutT('food.kcalFloorByEx',{perKg:t.stop.perKg,ex:Math.round(t.stop.ex)})
    :nutT('food.kcalFloorBy',{perKg:t.stop.perKg,allow:DIET.EA.allowance}));
  /* The target over the same days as the intake it is subtracted from — the
     model's window, e.days — not a fixed fortnight: with a 28-day window a
     target changed between day 15 and day 28 was split wrongly (audit N4). */
  const from=addDays(today(),-e.days);
  let target=targetOver(from,today());
  /* When the journal does not reach back over the whole window the split was
     dropped (null). It can still be said honestly over the days that have
     both: each counted day's intake minus the target recorded for THAT day,
     averaged — as long as those days are as many as a measurement itself needs
     (measureNeeds). The split reads intake − target, so the target passed on
     is the one that gives that mean difference (audit N4). */
  if(target==null){
    const h=foodState().checkins.filter(x=>x.kcal>0&&isDay(x.date));
    const dif=[];
    for(let i=1;i<=e.days;i++){
      const d=addDays(today(),-i), k=dayTotals(d).kcal, x=h.find(c=>c.date<=d);
      if(x&&k>0&&dayCounted(d,k))dif.push(k-x.kcal);
    }
    if(dif.length&&dif.length>=measureNeeds(e.days).needFood)target=e.intake-avg(dif);
  }
  const att=plan?dietAttribute({got:e.rate,want:t.perWeek,intake:e.intake,target,tdee:e.tdee,planTdee:plan.tdee}):null;
  /* The verdict on the pace is judged on the one pace every screen shows —
     weightPace(), 21 days, with its own slope error — not on the model's
     window, so "on target" never sits beside a different figure in the weekly
     report or on the body screen. The model keeps e.rate for itself: the energy
     balance and the split of a miss above have to be in its own window. With
     too few weigh-ins for a pace there is no verdict. */
  const wp=weightPace();
  const pace=wp?dietPace({kind:ph.kind,preset:ph.preset,weight:w,rate:wp.perWeek,rateSe:wp.se,daysIn,window:e.days}):null;

  const flags=[], note=checkInNote(cor,{daysIn,window:e.days});
  if(cor.why==='held'||cor.why==='believed'||cor.why==='water')flags.push(note);
  /* A contradiction that was held at the last check-in stays on the screen
     through the week that follows: that week is when the log gets checked. */
  else if(cor.why==='soon'&&plan&&plan.last==='held')flags.push({k:'warn',code:'underlogSeen',t:'Вага не сходиться із записаною їжею',
    p:nutT('food.heldSeen')});
  if(t.stop)flags.push(stopNote(t.stop));
  /* The target in force is held to the same floor, out loud: one typed in by
     hand, or one worked out before the body-fat estimate the floor now rests
     on. Only with an estimate — without one the floor is a bound on the model's
     own proposals, not a fact about this lifter, and the phase asks for it. */
  if(ph.kind==='cut'&&lean&&f.goals.kcal>0){
    const fl=dietFloor({ffm:lean.ffm,weight:w,sex:SEX(),exKcal:measuredExKcal()});
    /* The number in this sentence used to be the literal 30. It is now
       whatever the floor actually used, because that differs by sex and by
       whether the cost of exercise is known — printing 30 at someone whose
       floor was built on 35 is telling them the wrong thing twice. And it is
       not called safe: 30 is the lowest availability that can still be
       defended for a deficit, not a level at which nothing is happening. */
    if(f.goals.kcal<fl.kcal&&f.goals.kcal<e.tdee)flags.push({k:'bad',code:'goalBelowFloor',t:'Твоя ціль нижча за розрахункову межу',
      p:'Ціль '+f.goals.kcal+' ккал, а межа — '+fl.kcal+' ккал: '+fl.perKg+' ккал на кілограм безжирової маси'+(fl.ex?' плюс виміряні витрати на тренування':' (з них '+DIET.EA.allowance+' — запас на тренування, поки їх ніхто не виміряв)')+'. Модель так низько не опускається: таку ціль або задано вручну, або пораховано до нинішньої оцінки відсотка жиру.'});
  }
  phaseNotes(ph,lean).forEach(n=>flags.push(n));

  return{kcal:m.kcal,p:m.p,c:m.c,f:m.f,fib:m.fib,tdee:Math.round(cor.tdee),
    perWeek:Math.round(t.perWeek*100)/100,w:Math.round(w*10)/10,
    measured:e,noise,cor,note,target:t,stop:t.stop,macros:m,att,pace,paceLine:dietPaceLine(pace),
    phase:ph,preset:pre,lean,flags,weeksIn:phaseWeek(ph),
    moved:['soon','settling','thin','water'].indexOf(cor.why)<0};
}
/* Kept under its old name: everything that asked for proposed targets still
   gets them, now by way of the plan and its bounded step. */
function proposeTargets(){ return checkIn() }

/* t() under another name, for checkIn(), whose own `t` is the target. */
const nutT=(k,p)=>t(k,p);
/* What the correction did, in words. `o.window` is the measurement's own
   window and `o.daysIn` the phase's age: the sentences used to say "14 days"
   and "two weeks" whatever the window was (audit N10). */
function checkInNote(cor,o){
  o=o||{};
  const w=o.window||DIET.LOOP.window;
  const sg=n=>(n>0?'+':(n<0?'−':''))+fmtNum(Math.abs(n)), gap=sg(cor.gap), step=sg(cor.step);
  const diff=t('food.ciDiff',{gap});
  if(cor.why==='first')return{k:'cool',code:'first',t:t('food.ciFirstT'),p:t('food.ciFirst')};
  if(cor.why==='stale')return{k:'cool',code:'stale',t:t('food.ciStaleT'),p:t('food.ciStale')};
  if(cor.why==='soon')return{k:'cool',code:'soon',t:t('food.ciSameT'),p:t('food.ciSoon')};
  if(cor.why==='water')return{k:'cool',code:'cycleWater',t:t('food.ciSameT'),p:t('cycle.ciWater')};
  if(cor.why==='settling')return{k:'cool',code:'settling',t:t('food.ciSameT'),
    p:t('food.ciSettling',{n:Math.max(0,o.daysIn||0),w,need:Math.max(DIET.LOOP.settleDays,w)})};
  const wait=' '+t('food.ciWait');
  if(cor.why==='held')return cor.doubt==='contra'
    ?{k:'bad',code:'underlog',t:t('food.ciUnderT'),p:t('food.ciContra',{kg:fmtFix(Math.abs(cor.pred),2),days:w})+wait}
    :{k:'bad',code:'underlog',t:t('food.ciUnderT'),p:t('food.ciHuge',{days:w,gap:Math.abs(cor.gap)})+wait};
  if(cor.why==='believed')return{k:'warn',code:'believed',t:t('food.ciBelievedT'),p:diff+' '+t('food.ciBelieved',{step})};
  const big=cor.big?' '+t('food.ciBig'):'';
  if(cor.why==='bounded')return{k:'warn',code:'bounded',t:t('food.ciBoundedT',{step}),p:diff+' '+t('food.ciBounded')+big};
  const part=cor.gain>=1?'food.ciStepAll':(cor.gain>=0.5?'food.ciStepHalf':'food.ciStepThird');
  return{k:'ok',code:'step',t:cor.step?t('food.ciStepT',{step}):t('food.ciSameT'),p:diff+' '+t(part,{w})+big};
}
/* The energy-availability stop, in words. The figure per kilogram is the one
   the floor used — 25 or 30 by sex, plus 5 set aside for training until it is
   measured — not the literal 30 it used to print (audit N4). */
function stopNote(st){
  const allow=DIET.EA.allowance, ex=st.ex>0?Math.round(st.ex):0, lean=FFM_ASSUME[SEX()];
  const bound=st.known?'':' '+(st.assumed&&lean?t('food.stopAssumed',{lean:Math.round(lean*100)}):t('food.stopWhole'));
  if(st.code==='noroom'&&!st.known&&!st.assumed)return{k:'bad',code:'noroom',t:t('food.stopNoRoomT'),
    p:t('food.stopNoRoomBw',{tdee:st.tdee,floor:st.floor})};
  if(st.code==='noroom')return{k:'bad',code:'noroom',t:t('food.stopNoRoomT'),
    p:t(ex?'food.stopNoRoomEx':'food.stopNoRoom',{tdee:st.tdee,floor:st.floor,perKg:st.perKg,allow,ex})};
  return{k:'bad',code:'ea',t:t('food.stopEaT'),
    p:t(ex?'food.stopEaEx':'food.stopEa',{asked:st.asked,floor:st.floor,perKg:st.perKg,allow,ex,pct:fmtFix(st.pct,2)})+bound};
}
/* Length and body fat, for the phase that is running. */
function phaseNotes(ph,lean){
  const last=foodState().phases.find(p=>p.kind==='cut'&&isDay(p.end));
  const wk=phaseWeek(ph), off=ph.kind==='cut'&&wk!=null?cutRun().off:0;      // a week that was no cut is not a week of it
  return dietPhaseFlags({kind:ph.kind,preset:ph.preset,weeksIn:wk==null?null:Math.max(1,wk-off),sex:SEX(),
    bf:lean?{pct:lean.pct,date:lean.date,ageDays:lean.ageDays}:null,
    lastCut:last&&ph.kind==='cut'&&ph.start?{weeks:cutWeeks(last),daysAgo:dayGap(last.end,ph.start)}:null});
}

/* ---------- who sets the targets ----------
   Three styles, and they are not a label on the same behaviour:

     auto    the engine sets all four. What the app has always done.
     macros  the lifter fixes protein and fat and keeps them; the engine
             moves calories, and carbohydrate takes the difference. This is
             for someone who knows what they want to eat and wants the
             measurement to handle the energy.
     manual  the lifter sets all four and the engine never overwrites them.
             It still measures and still says what it found at a check-in —
             declining to change the targets is not declining to be told.

   Anything that writes targets goes through here. */
const DIET_STYLES=['auto','macros','manual'];
function dietStyle(){
  const v=(ST.food||{}).style;
  return DIET_STYLES.indexOf(v)>=0?v:'auto';
}
function setDietStyle(v){
  foodState().style=DIET_STYLES.indexOf(v)>=0?v:'auto';
  return save();
}
/* The targets to actually write, given what the engine worked out and what
   is already in force. Returns null when nothing should be written at all. */
function styleTargets(next){
  const st=dietStyle(), cur=foodState().goals||{};
  if(st==='manual')return null;
  if(st==='macros'&&cur.p>0&&cur.f>0){
    /* Protein and fat stay where the lifter put them; carbohydrate absorbs
       the change, and never goes below zero — if the energy will not fit
       around the fixed macros, the targets are left alone and the check-in
       says so rather than printing a negative. */
    const c=Math.round((next.kcal-cur.p*4-cur.f*9)/4);
    if(!(c>=0))return null;
    return{kcal:next.kcal,p:cur.p,c:c,f:cur.f,fib:next.fib};
  }
  return next;
}

/* ---------- where each number came from ----------
   "Set by hand" was a sentence under four numbers, and it could not say
   WHICH of the four. On the shared style the lifter owns protein and fat and
   the engine owns calories and carbs; the sentence claimed all four either
   way, so the honest answer to "did I set this or did it?" was not on the
   screen at all.

   Three provenances, and they are not opinions — each is derivable from
   state that already exists:

     you       the lifter typed it, and nothing overwrites it
     measured  the engine worked it out from expenditure it MEASURED from
               logged food and the movement of weight
     estimate  the engine worked it out, but from a starting guess rather
               than a measurement, because there is not yet enough logged
               to measure anything

   The difference between the last two is the one that matters most and was
   never shown: a number resting on four weigh-ins and a fortnight of food
   deserves more trust than one resting on arithmetic about a stranger. */
function goalSource(){
  const st=dietStyle(), f=foodState();
  /* A plan exists only after a check-in that had enough to measure from —
     seven logged days and four weigh-ins; the check-in refuses to invent one
     otherwise. So the plan's existence IS the measurement. (`n` is not the
     test: foodState() normalises it to at least 1, so it can never be 0.) */
  const measured=!!(f.plan&&f.plan.tdee>0);
  const eng=measured?'measured':'estimate';
  if(st==='manual')return{kcal:'you',p:'you',c:'you',f:'you'};
  if(st==='macros')return{kcal:eng,p:'you',c:eng,f:'you'};
  return{kcal:eng,p:eng,c:eng,f:eng};
}
/* True when any number on the card is still resting on a guess. */
function goalsEstimated(){
  const s=goalSource();
  return s.kcal==='estimate'||s.p==='estimate'||s.c==='estimate'||s.f==='estimate';
}
/* The protein target in force as grams per kilogram of today's trend weight —
   the ratio the person is actually asked to eat. The chosen level (protPerKg)
   is the floor of it, not the figure: on a cut lean mass usually binds, and
   195 g at 83.3 kg is 2.34, not the level's 2.2 (audit N6). null with no
   target or no weight. */
function protInForce(){
  const p=+foodState().goals.p, w=trendAt(trendSeries(40),today());
  return p>0&&w>0?p/w:null;
}

/* ---------- the ideal day and the real one ----------
   Targets describe a day nobody has. What the lifter actually did is in the
   log, and the gap between the two is the only thing worth pushing on —
   pushing on a target they already hit is nagging, and pushing on a day they
   missed by 40 kcal is noise.

   The rule for opening its mouth at all: a week of real days, a miss that is
   large enough to matter, and one line about it. Never a scold, never a
   streak to protect, and never about weight — only about what they control. */
const REAL_DAYS=7;   // @source S61
/* One protein bar for every screen that says whether protein was reached
   (audit N10: the weekly report said "on target" at 90 %, the day card asked
   for 100 %, Strategy pushed under 85 %). Ivan, 15 Dec: «Роби професійно».
   A day within 10 % under its protein target counts as reached: the logged
   grams carry an error of that size or more (a label may be 20 % off, and a
   portion is a guess), so a smaller gap is not something the log can show;
   and every level's target already sits above the plateau the evidence finds
   (Morton 2018, 1.62 g/kg), so the margin lives in the target, not here.
   @source S60 */
const PROT_NEAR=0.9;
const REAL_PROT=PROT_NEAR;   /* under this share of the protein target, often (S60) */
const REAL_KCAL=0.12;   /* this far off calories, in either direction  @source S61 */
function realVsPlan(days){
  const f=foodState(), g=f.goals||{};
  if(!(g.kcal>0))return null;
  const n=Math.max(3,Math.min(28,Math.round(days)||REAL_DAYS));
  const out=[];
  for(let i=0;i<n;i++){
    /* each day against the targets in force that day (dayTargetOn, audit N1) */
    const d=addDays(today(),-i-1), t=dayTotals(d), gd=dayTargetOn(d);
    if(t.kcal>0&&gd.kcal>0&&dayCounted(d,t.kcal))out.push({kcal:t.kcal,p:t.p,gk:+gd.kcal,gp:+gd.p||0});
  }
  if(out.length<3)return null;           /* three real days before a verdict */
  const avg=function(k){return out.reduce(function(s,t){return s+t[k]},0)/out.length};
  const kcal=avg('kcal'), p=avg('p'), gk=avg('gk'), gp=avg('gp');
  return{days:out.length,kcal:Math.round(kcal),p:Math.round(p),goalKcal:Math.round(gk),goalP:Math.round(gp),
    kcalOff:(kcal-gk)/gk,
    protHit:gp>0?p/gp:1,
    /* how many of the days cleared the protein bar at all */
    protDays:gp>0?out.filter(function(t){return t.gp>0&&t.p>=t.gp*PROT_NEAR-1e-9}).length:out.length};
}
/* One line, or nothing. Nothing is the common answer and that is correct. */
function realPush(days){
  const r=realVsPlan(days);
  if(!r)return null;
  const P={n:r.days,p:r.p,goal:r.goalP,kcal:fmtNum(r.kcal),gk:fmtNum(r.goalKcal),hit:r.protDays};
  /* Protein first: it is the one macro where missing actually costs muscle,
     and the one most often missed. */
  if(r.protHit<PROT_NEAR)return{k:'push',t:t('food.rpProtLowT'),d:t('food.rpProtLow',P)};
  if(r.protDays<=Math.floor(r.days/2))return{k:'push',t:t('food.rpProtHalfT'),d:t('food.rpProtHalf',P)};
  if(r.kcalOff>REAL_KCAL)return{k:'push',t:t('food.rpOverT'),d:t('food.rpOver',P)};
  if(r.kcalOff<-REAL_KCAL)return{k:'push',t:t('food.rpUnderT'),d:t('food.rpUnder',P)};
  /* Earned, so it is said. */
  return{k:'ok',t:t('food.rpOkT'),d:t('food.rpOk',P)};
}

/* ---------- how much protein, by the lifter's own choice ----------
   The engine had one number and it was defensible, but it was also a
   decision taken away from the person whose food it is. Three positions on
   the same evidence, all of them honest:

     min   1.6 g/kg — where the gains stop rising. Morton et al. (2018) put
           the plateau here; past it the meta-analysis finds nothing more.
     best  2.0 g/kg — the upper half of that interval, which is what the
           engine used before this existed and what Nippard names.
     sure  2.4 g/kg — above the confidence interval's own top of 2.2.
           Nothing in the data says this adds muscle. What it buys is being
           certain you are not under, and what it costs is room for carbs.

   A deficit raises all three: protein is the one macro that goes UP when
   calories come down (Helms et al.). The band for a cut is the same choice
   shifted, not a separate setting to get wrong.

   Said plainly rather than hidden: a person who picks "sure" is told that
   the extra grams buy certainty, not growth. That is the difference between
   offering a choice and flattering one. */
/* @source S65 */
const PROT_LEVELS=[
  {id:'min', n:'food.plMinN', bw:1.6, cut:2.0, d:'food.plMinD'},
  {id:'best',n:'food.plBestN',bw:2.0, cut:2.2, d:'food.plBestD'},
  {id:'sure',n:'food.plSureN',bw:2.4, cut:2.6, d:'food.plSureD'}
];
const protLevel=()=>{
  const v=(ST.food||{}).prot;
  return PROT_LEVELS.some(function(l){return l.id===v})?v:'best';
};
const protPick=()=>PROT_LEVELS.filter(function(l){return l.id===protLevel()})[0];
/* True once the person has picked a level (food.prot holds one): from then on
   the level's g/kg is the protein target, not a floor under the engine's
   lean-mass figure (Ivan, 15 Dec: «Воно має працювати»). Untouched, the
   engine's own rule runs as before. */
const protChosen=()=>PROT_LEVELS.some(function(l){return l.id===(ST.food||{}).prot});
function setProtLevel(v){
  if(!PROT_LEVELS.some(function(l){return l.id===v}))return false;
  const f=foodState(); f.prot=v;
  /* The number in force changes with the choice rather than at the next
     check-in: a setting that does nothing until some future event is a
     setting the person will believe is broken. retarget() rebuilds the four
     from the plan or the starting estimate. */
  retarget();
  /* With the targets kept by hand (manual) or protein held by the person
     (macros), retarget writes nothing, and the level used to change nothing at
     all. Picking a level IS a protein decision: protein becomes the level ×
     today's trend weight, calories stay where they are and carbohydrate takes
     the difference. */
  const st=dietStyle(), g=f.goals||{}, w=trendAt(trendSeries(30),today());
  if((st==='manual'||st==='macros')&&w>0&&g.kcal>0){
    const p=Math.round(protPerKg(curPhase().kind)*w), fat=+g.f||0;
    f.goals=Object.assign({},g,{p:p,c:Math.max(0,Math.round((g.kcal-p*4-fat*9)/4))});
    logTargets({kcal:f.goals.kcal,p:f.goals.p,c:f.goals.c,f:f.goals.f,why:'prot'});
  }
  return save();
}
/* The grams per kilogram this choice means right now, deficit included. */
function protPerKg(kind){
  const l=protPick();
  return dietKind(kind)==='cut'?l.cut:l.bw;
}

/* Whether accepting this check-in would change the targets in force. False
   under targets kept by hand (manual), and under shared targets when the
   energy will not fit round the person's protein and fat: then accepting
   keeps the measurement only, and the screen must not say "targets updated". */
function checkInWrites(c){
  return !!(c&&c.kcal>0&&styleTargets({kcal:c.kcal,p:c.p,c:c.c,f:c.f,fib:c.fib}));
}
/* Accept a proposal: the targets, and the plan they now rest on. */
function acceptCheckIn(c){
  if(!c||!(c.kcal>0))return false;
  const f=foodState(), old=f.plan||{};
  const g=styleTargets({kcal:c.kcal,p:c.p,c:c.c,f:c.f,fib:c.fib});
  if(g)f.goals=g;
  f.plan={tdee:Math.round(c.cor.tdee),n:c.cor.n,held:c.cor.held,
    date:c.moved?today():(old.date||today()),last:c.moved?c.cor.why:(old.last||null),
    kcal:c.kcal,phase:c.phase.id,floor:cutFloor(c.phase,c.w),
    days:c.measured.days};     // the window it was measured over, for "over N days" later (audit N3)
  /* The journal holds the targets IN FORCE — the day and week verdicts read
     it (dayTargetOn). What was written, or nothing: under targets kept by hand
     the engine's figures used to go in, and every later day was judged against
     a target the person never had (audit B1: hand-set 2 500, judged on 2 000). */
  if(g)logTargets({kcal:g.kcal,p:g.p,c:g.c,f:g.f,tdee:Math.round(c.cor.tdee),raw:c.measured.tdee,intake:c.measured.intake,
    rate:c.measured.rate,want:c.perWeek,step:c.cor.step,why:c.cor.why,kind:c.phase.kind,preset:c.phase.preset});
  /* Accepting a check-in confirms the rate is in use. It is written as a
     value: a `delete` here cannot travel to the other device, so the flag
     came straight back off whichever copy still had it. The stamp is NOT
     moved — accepting is not choosing, and a check-in must never outrank a
     rate the person picked somewhere else. */
  c.phase.fresh=false;
  phaseNote('acceptCheckIn',c.phase);
  f.lastCheckIn=today();
  return save();
}
/* Decline it. The targets stay; a contradiction that was seen stays seen —
   otherwise skipping a check-in would be a way to never have it counted. */
function declineCheckIn(c){
  const f=foodState();
  if(c&&c.cor.why==='held'&&f.plan){f.plan.held=c.cor.held;f.plan.date=today();f.plan.last='held'}
  f.lastCheckIn=today();
  return save();
}
/* Targets typed in by hand are the lifter's right. They are written into the
   same history, so next week's comparison is against what was really asked. */
function setManualTargets(g){
  const f=foodState(), n=v=>Math.max(0,Math.round(numOr(v,0)));
  f.goals={kcal:n(g.kcal),p:n(g.p),c:n(g.c),f:n(g.f),fib:f.goals.fib};
  /* Typed by hand = the person's own: the style is manual, so no day raises
     them and no check-in replaces them (styleTargets). Before 14 Dec the style
     stayed 'auto' and the floor silently took the number over (P0, Ivan). */
  f.style='manual';
  logTargets({kcal:f.goals.kcal,p:f.goals.p,c:f.goals.c,f:f.goals.f,why:'manual'});
  return save();
}

/* Back to the targets the app works out: the style is 'auto' again and the
   targets are worked out now, from the plan or the starting estimate. */
function autoTargets(){
  foodState().style='auto';
  retarget();
  return save();
}
/* A target the person typed that is under the energy-availability floor: the
   app keeps their number and says so, with the floor and what it is made of.
   The floor is the cut's own (dayFloor) on a cut and the same rule worked out
   from today's trend in any other phase — eating under it is the same risk
   whatever the phase is called. null when the target is the app's, or not
   under the floor, or there is no weight to work from. */
function manualUnderFloor(){
  const g=foodState().goals||{};
  if(dietStyle()!=='manual'||!(g.kcal>0))return null;
  const w=trendAt(trendSeries(30),today()); if(!(w>0))return null;
  const lean=leanMass();
  const fl=dietFloor({ffm:lean?lean.ffm:null,weight:w,sex:SEX(),exKcal:measuredExKcal()});
  const floor=Math.max(fl.kcal,dayFloor()||0);
  if(g.kcal>=floor)return null;
  return{kcal:g.kcal,floor,perKg:fl.perKg,mass:fl.mass,ex:fl.ex||0,sex:SEX(),assumed:!!fl.assumed};
}
/* The note is said once per number: "Got it" stores the target it was said
   about (food.floorSeen, a plain value of food, synced per field), and a new
   number brings it back. Ivan, 14 Dec: one clear, dismissible note — never a
   nag on every screen, never a block. */
function floorNoteShown(){
  const u=manualUnderFloor();
  return u&&foodState().floorSeen!==u.kcal?u:null;
}
function dismissFloorNote(){
  const g=foodState().goals||{};
  foodState().floorSeen=g.kcal||0;
  return save();
}
/* ---------- her plan, read against her days (Ivan, 14 Dec) ----------
   Targets she set are her plan: the app never changes them by itself. It
   follows the plan and reads what happened around it — the pace of the weight
   against the rate her phase aims for, the main lifts, the expenditure
   measured from her own food and weight — and when the numbers back it, it
   offers ONE figure she can apply or keep hers. Code computes; the card only
   says it (rule 3). Silent when there is too little to go on.

   The figure: the measured expenditure plus the energy of the rate the phase
   aims for (aim kg a week × 7 700 / 7), to ten, never under the floor. It is
   offered when the pace is off the phase's band (fast / slow / the other way)
   or a lift is going down while the weight falls faster than aimed — both
   judged past the scale's own noise (dietPace 'edge' is no verdict) — and
   only when it differs from her number.                                  */
/* The 21-day pace for a decision (Ivan, 21 Dec: decisions from the 2–3 week
   trend, never from one weigh-in). weightPace's straight line is least
   squares, and one reading 3 kg off at the end of the window tips it — on
   the owner's history it took a calorie suggestion away. The same points,
   the median of the slopes between every pair of them (Theil 1950, Sen
   1968): one reading out of the usual 10–20 cannot move a median. The error
   around that line is worked out as weightPace does. */
function weightPaceSteady(){
  const wp=weightPace(); if(!wp)return null;
  const end=today(), since=addDays(end,-PACE_DAYS);
  const pts=(ST.profile.bw||[]).filter(b=>b.date>=since&&b.date<=end&&+b.kg>0).map(b=>({x:dayGap(since,b.date),y:+b.kg}));
  const sl=[];
  for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++)if(pts[j].x!==pts[i].x)sl.push((pts[j].y-pts[i].y)/(pts[j].x-pts[i].x));
  if(!sl.length)return wp;
  sl.sort((a,b)=>a-b);
  const b=sl.length%2?sl[(sl.length-1)/2]:(sl[sl.length/2-1]+sl[sl.length/2])/2;
  const ys=pts.map(p=>p.y-b*p.x).sort((a,c)=>a-c), a0=ys.length%2?ys[(ys.length-1)/2]:(ys[ys.length/2-1]+ys[ys.length/2])/2;
  const mx=avg(pts.map(p=>p.x)), den=sum(pts.map(p=>(p.x-mx)*(p.x-mx)));
  const res=pts.map(p=>p.y-(a0+b*p.x)).sort((u,v)=>Math.abs(u)-Math.abs(v));
  /* the error from the residuals, the largest one left out: the outlier must not widen the band either */
  const kept=res.slice(0,Math.max(3,res.length-1)), rss=sum(kept.map(r=>r*r));
  const se=den>0&&kept.length>2?Math.sqrt(rss/(kept.length-2)/den)*7:wp.se;
  return Object.assign({},wp,{perWeek:b*7,pct:b*7/wp.kg*100,se});
}
function planReview(){
  if(dietStyle()==='auto')return null;                 // the app's own targets follow the check-in
  const g=foodState().goals||{}; if(!(g.kcal>0))return null;
  const ph=curPhase(), wp=weightPaceSteady(); if(!wp)return null;
  const pc=dietPace({kind:ph.kind,preset:ph.preset,weight:wp.kg,rate:wp.perWeek,rateSe:wp.se});
  const lifts=typeof exProgressList==='function'?exProgressList(false):[];
  const down=lifts.filter(x=>x.dir==='down'), up=lifts.filter(x=>x.dir==='up');
  const e=expenditure();
  const off=['fast','slow','wrong','up','down'].indexOf(pc.status)>=0;
  const strain=down.length>up.length&&ph.kind==='cut'&&wp.perWeek<pc.aim;   // lifts falling while losing faster than aimed
  if(!e||!(off||strain))return{pace:pc,lifts:{down,up},kcal:g.kcal,sugg:null};
  let full=dietRound10(e.tdee+pc.aim*KCAL_PER_KG/7);
  const fl=dayFloor(); if(fl>0&&full<fl)full=Math.ceil(fl/10)*10;
  const st=kcalStep(g.kcal,full);
  return{pace:pc,lifts:{down,up},kcal:g.kcal,sugg:st?st.to:null,full,weeks:st?st.weeks:0,tdee:e.tdee,intake:e.intake,why:off?pc.status:'lifts'};
}
/* How far one weekly suggestion moves a target the person set (Ivan, 21 Dec,
   of 2 500 → 1 980 in one go: «Так ніхто не робить», then «Так, звісно,
   додавай таке обмеження»). A step is at most a tenth of the target and at
   most 250 kcal, rounded down to ten; a gap under 50 kcal is not worth a
   suggestion. The full figure is reached over the following check-ins: the
   card says how many weeks. The floor is already in `full`. */
const KCAL_STEP={share:0.10,max:250,min:50};   // @source S143
function kcalStep(from,full){
  const gap=full-from;
  if(!(from>0)||!(Math.abs(gap)>=KCAL_STEP.min))return null;
  const cap=Math.floor(Math.min(from*KCAL_STEP.share,KCAL_STEP.max)/10)*10;
  if(cap<KCAL_STEP.min)return null;
  const step=Math.min(Math.abs(gap),cap);
  return{to:from+Math.sign(gap)*step,full,weeks:Math.ceil(Math.abs(gap)/cap)};
}
/* The same step for the app's own targets after a change of goal (Ivan, 21
   Dec: «ти не можеш зробити великий стрибок. Вверх чи вниз»): from the
   target in force on the day of the change (food.ramp 'day;kcal'), each week
   since lets the target move one more step, so the new phase's figure is
   reached at the check-ins rather than on the day. Carbohydrate takes the
   difference; protein and fat are the new phase's. Hand-set targets are never
   touched (they step through Suggested changes instead). retarget is a write
   path, so the ramp is cleared there once the figure is reached. */
function rampKcal(kcal){
  const f=foodState(), r=String(f.ramp||'').split(';');
  if(!isDay(r[0])||dietStyle()==='manual')return kcal;
  const from=+r[1]; if(!(from>0))return kcal;
  const cap=Math.floor(Math.min(from*KCAL_STEP.share,KCAL_STEP.max)/10)*10;
  const lim=cap*(Math.floor(Math.max(0,dayGap(r[0],today()))/7)+1);
  return Math.max(from-lim,Math.min(from+lim,kcal));
}
function rampStart(day){
  const g=foodState().goals||{};
  foodState().ramp=dietStyle()!=='manual'&&g.kcal>0?(day||today())+';'+g.kcal:'';
}
/* ---------- changing the goal is a decision the person makes knowingly ----------
   Ivan, 21 Dec: «ціль ти визначаєш лише один раз, і людина має бути
   свідомою» — no moment of "I tapped something, I was on a cut and now it
   is a bulk, why?". Every tap that would change the phase's kind now goes through
   a confirmation that names both goals and what the calories do
   (ui goalConfirm). This is the preview it shows: nothing is written.
   kcalTo is the new daily target; null when the targets are the person's
   own (manual) and stay as typed. */
function goalPreview(kind,preset){
  const from=curPhase().kind, to=phaseKindFor(kind);
  const g=foodState().goals||{}, kcalFrom=g.kcal>0?g.kcal:null;
  let kcalTo=kcalFrom;
  const w=trendAt(trendSeries(30),today()), plan=foodState().plan;
  const tdee=plan&&plan.tdee>0?plan.tdee:(w?estimateTdee(w):null);
  if(w&&tdee&&dietStyle()!=='manual'){
    const ph=dietNewPhase(to,{preset:cutPace(to,preset)});
    const m=targetsFor(tdee,ph,w,leanMass()).m;
    const st=styleTargets({kcal:m.kcal,p:m.p,c:m.c,f:m.f,fib:m.fib});
    if(st)kcalTo=st.kcal;
  }
  const step=kcalFrom&&kcalTo&&!(dietStyle()==='manual')?kcalStep(kcalFrom,kcalTo):null;
  return{from,to,same:from===to,kcalFrom,kcalTo,kcalStep:step?step.to:kcalTo,weeks:step?step.weeks:0,
    mine:dietStyle()==='manual',minor:to!==dietKind(kind)};
}
/* The weight the person set as the goal (profile.goalW) has been reached:
   on a cut the trend is at or under it, on a bulk at or over it. Then the
   honest suggestion is maintenance — offered as a change of goal, never
   applied by the calorie card. */
function goalReached(){
  const ph=curPhase(), gw=+((ST.profile||{}).goalW)||0;
  if(!(gw>0)||(ph.kind!=='cut'&&ph.kind!=='bulk'))return null;
  const w=trendAt(trendSeries(30),today()); if(!w)return null;
  const hit=ph.kind==='cut'?w<=gw:w>=gw;
  return hit?{from:ph.kind,to:'maintain',w:Math.round(w*10)/10,gw}:null;
}
/* ---------- a maintenance bridge between a cut and a bulk ----------
   Ivan, 21 Dec: when the goal turns sharply (cut → bulk, bulk → cut), offer
   2 or 4 weeks at maintenance first, «щоб тіло відпочило, вийшло до норми,
   щоб не було різких стрибків», or no break — the person chooses. Advice,
   not a rule (S144, evidence C): diet breaks helped in MATADOR and were
   neutral for fat and lean mass in ICECAP. 4 weeks is marked as the one to
   consider after a cut of 12 weeks or more, otherwise 2.
   With a bridge: maintenance starts today for the chosen weeks (startPhase),
   and the new goal is planned for the day after (planPhase, marked bridge) —
   both stamped, both in the phase journal, both inside food.phase, which
   syncs whole (SYNC_DECISIONS). phaseDue starts the new goal on its day. */
const BRIDGE={weeks:[2,4],longCut:12};   // @source S144
function bridgeOffer(from,to){
  if(!((from==='cut'&&to==='bulk')||(from==='bulk'&&to==='cut')))return null;
  const long=from==='cut'&&cutWeeks(curPhase())>=BRIDGE.longCut;
  return{weeks:BRIDGE.weeks.slice(),rec:long?4:2};
}
/* The change of goal the person confirmed. bridge: weeks at maintenance
   first (one of BRIDGE.weeks) or 0 for none. */
function goalChange(kind,bridge,preset){
  const cur=curPhase(), to=phaseKindFor(kind);
  if(to===cur.kind)return cur;
  const b=BRIDGE.weeks.indexOf(+bridge)>=0&&bridgeOffer(cur.kind,to)?+bridge:0;
  rampStart();                          // no jump: the new figure is reached step by step
  if(!b)return switchGoal(to);
  startPhase({kind:'maintain',weeks:b,start:today()});
  planPhase({kind:to,preset,start:addDays(today(),7*b),bridge:true});
  return curPhase();
}
/* A diet break inside a long cut (Ivan, 21 Dec, «твої рекомендації я всі
   приймаю»): after 8 weeks in a row on a deficit, 1 or 2 weeks at
   maintenance are offered as advice, then the same cut goes on at the same
   rate. The same two stamped phases as the bridge. S144, evidence C. */
const BREAK={after:8,weeks:[1,2],twoFrom:12};   // @source S144
function breakOffer(){
  const ph=curPhase(); if(ph.kind!=='cut'||!isDay(ph.start)||isRec(ph.next))return null;
  const done=Math.floor(Math.max(0,phaseDays(ph))/7);
  if(done<BREAK.after)return null;
  /* In its last week the cut ends in maintenance anyway (cutCapDue): there is nothing to go back to after a break. */
  if(cutCap(ph.preset)-cutRun().weeks<=1)return null;
  return{weeksIn:done,weeks:BREAK.weeks.slice(),rec:done>=BREAK.twoFrom?2:1};
}
function dietBreak(weeks){
  const o=breakOffer(); if(!o||o.weeks.indexOf(+weeks)<0)return null;
  const preset=curPhase().preset;
  rampStart();
  startPhase({kind:'maintain',weeks:+weeks,start:today()});
  planPhase({kind:'cut',preset,start:addDays(today(),7*weeks),bridge:true,resume:true});
  return curPhase();
}
/* The bridge in force: which week of how many, the next goal and its day. */
function bridgeNow(){
  const ph=curPhase(), n=ph.next;
  if(ph.kind!=='maintain'||!isRec(n)||n.bridge!==true||!isDay(n.start)||n.start<=today()||!isDay(ph.start))return null;
  const weeks=Math.max(1,Math.round(dayGap(ph.start,n.start)/7));
  const week=Math.min(weeks,Math.floor(dayGap(ph.start,today())/7)+1);
  return{week,weeks,next:n.kind,start:n.start,last:addDays(n.start,-1)};
}
/* Weeks to the goal weight at the rate the phase aims for, or 0 when there is
   no goal weight, no rate or the weight is on the wrong side of it. */
function goalWeeks(aim){
  const gw=+((ST.profile||{}).goalW)||0, w=trendAt(trendSeries(30),today());
  if(!(gw>0)||!w||!aim)return 0;
  const left=gw-w;
  if(Math.sign(left)!==Math.sign(aim))return 0;
  return Math.ceil(Math.abs(left/aim));
}
/* The card's answers. Apply writes the figure as her own target (still hers:
   the style stays manual or macros); Keep mine stores what was offered, so the
   same offer is not made again — a different figure is a new offer. */
function applyReview(){
  const r=planReview(); if(!r||!r.sugg)return false;
  const g=foodState().goals, add=Math.round((r.sugg-g.kcal)/4);
  const st=dietStyle(), ok=setManualTargets({kcal:r.sugg,p:g.p,c:Math.max(0,(g.c||0)+add),f:g.f});
  if(st==='macros'){foodState().style='macros';save()}
  return ok;
}
function keepMineReview(){
  const r=planReview(); if(!r||!r.sugg)return false;
  foodState().reviewSeen=r.sugg;
  return save();
}
function reviewShown(){
  const r=planReview();
  return r&&r.sugg&&foodState().reviewSeen!==r.sugg?r:null;
}

/* ---------- Suggested changes (Ivan, 21 Dec) ----------
   «ти пропонуєш їй зміну… змінити твої макроси відповідно до того… як сильно
   ти тренуєшся… і пропонувати людині застосувати зміни»; «періодичність
   повинна бути плюс-мінус така, як MacroFactor»; variant A, on Food.
   For targets the person set (manual or macros) the app proposes, it never
   replaces. Once a week — on the day the check-in is due, and on the day it is
   accepted — each change the numbers back is offered on its own, with Apply
   and Not now. Between check-ins nothing is offered (the floor card,
   manualFloorCard, is the one exception: safety). Not now keeps that change
   quiet for a week, the check-in's own step (DIET.LOOP.minDays); after it the
   change comes back only if the numbers still give it. An applied change can
   be taken back while the round is open.
   The two changes, in this order:
     kcal — the figure planReview works out (measured burn + the phase's rate);
     carb — a person who switched the carbohydrate split off and trains: the
            split the week would get (dayTargets with cycle), same weekly total.
   The answers are plain fields of food, so each syncs per field:
   'YYYY-MM-DD' or 'YYYY-MM-DD|…', '' once cleared. A reading never writes. */
function suggRoundOpen(){
  return checkInDue()||foodState().lastCheckIn===today();
}
function suggNextDay(){
  const l=foodState().lastCheckIn;
  return isDay(l)?addDays(l,DIET.LOOP.minDays):today();
}
function suggWeek(v){                 // answered less than a week ago
  const d=String(v||'').split('|')[0];
  return isDay(d)&&d>addDays(today(),-DIET.LOOP.minDays);
}
function suggKcal(){
  const r=planReview(); if(!r||!r.sugg)return null;
  /* Which step of the way this is: the steps already applied toward the
     same figure, in the same direction, at the last check-ins (food.suggPath
     'day;full;done;sign'). A different direction or a gap of two weeks starts
     a new way. */
  const pth=String(foodState().suggPath||'').split(';'), sign=Math.sign(r.sugg-r.kcal);
  const on=isDay(pth[0])&&pth[0]>addDays(today(),-2*DIET.LOOP.minDays)&&+pth[3]===sign;
  const done=on?+pth[2]||0:0;
  return {kind:'kcal',from:r.kcal,to:r.sugg,full:r.full,weeks:r.weeks,step:done+1,steps:done+r.weeks,
    goalWeeks:goalWeeks(r.pace.aim),review:r};
}
function suggCarb(){
  if(ST.settings.cycleCarbs!==false)return null;
  const ws=weekStart(today()), hi=[], lo=[];
  let flat=0;
  for(let i=0;i<7;i++){
    const d=addDays(ws,i), x=dayTargets(d,true);
    if(x.kind==='flat'){flat++;continue}
    (x.kind==='rest'?lo:hi).push(x.c);
  }
  if(flat||!hi.length||!lo.length)return null;
  const g=foodState().goals||{};
  return {kind:'carb',days:hi.length,c:g.c||0,hi:Math.max.apply(null,hi),lo:Math.min.apply(null,lo)};
}
/* What is on offer this round, most important first. */
function suggList(){
  if(!suggRoundOpen())return [];
  const f=foodState(), out=[];
  /* The goal weight reached: a change of goal is suggested, in words and
     numbers, and only ever made through the confirmation. */
  const gr=goalReached(); if(gr&&!suggWeek(f.suggNoGoal))out.push(Object.assign({kind:'goal'},gr));
  const br=gr?null:breakOffer(); if(br&&!suggWeek(f.suggNoBreak))out.push(Object.assign({kind:'break'},br));
  /* Strength falling on the cut (learn-cut.js, S146): one step to a slower
     pace. It changes the phase's rate, so it is offered whoever sets the
     targets. */
  const cs=gr||typeof cutSlowOffer!=='function'?null:cutSlowOffer(); if(cs&&!suggWeek(f.suggNoStr))out.push(cs);
  /* The two that move the person's own numbers: only for targets they set
     (manual or macros). The app's own targets follow the check-in. */
  if(dietStyle()==='auto')return out;
  /* applied this week: the next step waits for the next check-in */
  /* With the goal weight reached, a calorie step for the old goal would push
     past it: the change of goal is the one thing to answer first. */
  const k=gr?null:suggKcal(); if(k&&!suggWeek(f.suggNoKcal)&&!suggWeek(f.suggUndoKcal))out.push(k);
  const c=suggCarb(); if(c&&!suggWeek(f.suggNoCarb))out.push(c);
  return out;
}
/* What was applied this round and can still be taken back: only while the
   target is still the one applied (a number typed since is the person's). */
function suggApplied(){
  if(!suggRoundOpen()||dietStyle()==='auto')return [];
  const f=foodState(), out=[];
  const u=String(f.suggUndoKcal||'').split('|');
  if(suggWeek(f.suggUndoKcal)&&+u[1]===(f.goals||{}).kcal)out.push({kind:'kcal',to:+u[1],back:+String(u[2]||'').split(',')[0]});
  if(suggWeek(f.suggUndoCarb)&&ST.settings.cycleCarbs!==false)out.push({kind:'carb'});
  return out;
}
function suggApply(kind){
  const f=foodState();
  if(kind==='kcal'){
    const s=suggKcal(); if(!s)return false;
    const g=f.goals, was=[g.kcal,g.p,g.c,g.f,dietStyle()].join(','), prev=String(f.suggPath||'');
    if(!applyReview())return false;   // calories and carbs only: the phase and the goal are not touched
    f.suggUndoKcal=today()+'|'+f.goals.kcal+'|'+was+'|'+prev;
    f.suggPath=[today(),s.full,s.step,Math.sign(s.to-s.from)].join(';');
    return save();
  }
  if(kind==='strength')return cutSlowApply();
  if(kind==='carb'){
    if(!suggCarb())return false;
    ST.settings.cycleCarbs=true;
    f.suggUndoCarb=today();
    return save();
  }
  return false;
}
function suggNotNow(kind){
  const f=foodState();
  if(kind==='kcal'){const s=suggKcal(); if(!s)return false; f.suggNoKcal=today()+'|'+s.to}
  else if(kind==='carb')f.suggNoCarb=today();
  else if(kind==='goal'){if(!goalReached())return false;f.suggNoGoal=today()}
  else if(kind==='break'){if(!breakOffer())return false;f.suggNoBreak=today()}
  else if(kind==='strength')return cutSlowNotNow();
  else return false;
  return save();
}
function suggUndo(kind){
  const f=foodState();
  if(kind==='kcal'){
    const a=suggApplied().find(function(x){return x.kind==='kcal'}); if(!a)return false;
    const u=String(f.suggUndoKcal).split('|'), w=u[2].split(',');
    f.suggPath=u[3]||'';
    setManualTargets({kcal:+w[0],p:+w[1],c:+w[2],f:+w[3]});
    if(w[4]==='macros')f.style='macros';
    f.suggUndoKcal='';
    /* Taken back = answered: the same figure is not offered again this week. */
    f.suggNoKcal=today()+'|'+a.to;
    return save();
  }
  if(kind==='carb'){
    if(!suggWeek(f.suggUndoCarb))return false;
    ST.settings.cycleCarbs=false;
    f.suggUndoCarb='';
    f.suggNoCarb=today();
    return save();
  }
  return false;
}
/* Raise a hand-typed target to the floor: the extra goes to carbohydrate, the
   other macros stay as typed. It stays the person's (manual). */
function raiseToFloor(){
  const u=manualUnderFloor(); if(!u)return false;
  const g=foodState().goals, add=Math.ceil((u.floor-g.kcal)/4);
  return setManualTargets({kcal:g.kcal+add*4,p:g.p,c:(g.c||0)+add,f:g.f});
}

/* The pace of the phase, or null when there is nothing to judge it with. */
function phasePace(){
  const c=checkIn(); return c?c.pace:null;
}
/* The pace verdict with or without the model: the check-in's when there is one,
   else the same dietPace judged on weightPace() alone — the 21-day line every
   screen shows — the way the coach card already does (coach.js). Someone who
   weighs but logs no food was told "too little data" on Food › Analytics while
   the coach judged the very same pace (audit N9). null with no pace. */
function paceNow(){
  const pc=phasePace(); if(pc)return pc;
  const wp=typeof weightPace==='function'?weightPace():null; if(!wp)return null;
  const ph=curPhase();
  return dietPace({kind:ph.kind,preset:ph.preset,weight:wp.kg,rate:wp.perWeek,rateSe:wp.se,daysIn:phaseDays(ph),window:DIET.LOOP.minWindow});
}
/* Everything the engine has to say right now, as coach lines. */
function nutritionStatus(){
  const ph=curPhase();
  /* The goal was switched somewhere else and no rate has been confirmed: the
     targets in force still belong to the phase before. That is the one thing
     to say — not the verdict on a proposal nobody has been shown yet. */
  /* The phase card on the food tab now says this itself, in the place where
     it can be acted on in one tap. Saying it a second time underneath, in
     different words, was what made the screen hard to read: two messages
     about one fact, neither of them obviously the thing to press. */
  if(ph.fresh)return[];
  const c=checkIn();
  if(!c)return phaseNotes(ph,leanMass());
  return (c.paceLine?[c.paceLine]:[]).concat(c.flags);
}
/* What the diet means for the mesocycle engine. A plain value: this app's
   training side decides what to do with it. Shape in NUTRITION.md. */
function trainingLimits(){
  const ph=curPhase(), e=expenditure(), g=ST.food.goals;
  let atFloor=false;
  if(ph.kind==='cut'){
    const lean=leanMass(), w=trendAt(trendSeries(30),today());
    if(w)atFloor=g.kcal<=dietFloor({ffm:lean?lean.ffm:null,weight:w,sex:SEX(),exKcal:measuredExKcal()}).kcal+50;
  }
  return Object.assign(dietTraining({kind:ph.kind,pct:ph.pct,deficit:e?e.tdee-e.intake:null,atFloor}),
    {weeksIn:phaseWeek(ph),measured:!!e,atFloor});
}

/* What the diet does to set additions now, for every screen that has to say it
   (the logger, the Training tab, the deload sheet) — the same rule the plan
   engine applies when it plans next week (applyFeedback -> trainingLimits ->
   dietTraining), read without writing: with no diet phase yet there is
   nothing to say, so null (curPhase would create one).
     hold     true: no set is added at all (a hard cut)
     cap      'mav': on any cut a muscle's week does not climb past its MAV
     why      the first reason of a hold, in the engine's order: 'deficit'
              (past DIET.DEFICIT_HARD kcal a day, measured), 'rate' (a goal
              past 0.75 % of bodyweight a week), 'floor' (target on the
              energy-availability floor)
     deficit  kcal a day, measured (null until expenditure is measured)
     pct      the phase's weekly rate, % of bodyweight
   Ivan via the coordinator, 13 Dec 21:13: when a hard cut stops set
   additions, the deload card and the logger say so (audit A5). */
function dietSetsRule(){
  const f=foodState(); if(!f||!isRec(f.phase))return null;
  const L=trainingLimits(); if(!L||L.phase!=='cut')return null;
  const pct=Math.abs(+L.pct||0), def=L.deficit;
  const why=L.addSets!==false?null:(def!=null&&def>DIET.DEFICIT_HARD)?'deficit':pct>0.75?'rate':L.atFloor?'floor':null;
  return{hold:L.addSets===false,cap:L.ceiling==='mav'?'mav':null,why:why,deficit:def,pct:pct};
}

/* Logging habits — the grid of days actually recorded. */
function habit(days,fn){
  const out=[];for(let i=days-1;i>=0;i--){const d=addDays(today(),-i);out.push({date:d,hit:fn(d)})}
  return out;
}
/* A day still to come may hold planned food; it is not a logged day until it arrives. */
const loggedFood=d=>{if(d>today())return false;const k=dayTotals(d).kcal;return k>0&&dayCounted(d,k)};
const loggedWeight=d=>ST.profile.bw.some(b=>b.date===d);

/* ============================================================
   Nutrition tied to training
   Expenditure already contains your training, because it is measured
   from intake and weight. What the plan adds is WHEN those calories
   land: carbohydrate follows the days you actually lift.
   ============================================================ */
function trainedOn(d){
  return ST.sessions.some(s=>s.date===d) || !!(ST.draft&&ST.draft.date===d);
}
function trainDaysPerWeek(){
  const h=weekHistory(4).filter(w=>w.n>0);
  if(!h.length)return 4;
  return clamp(Math.round(avg(h.map(w=>w.n))),1,6);
}
/* ---------- which days of a week are training days ----------
   Carbohydrate follows training, so the plan has to know the training days
   before they happen — asking only "was there a session on this date" put
   the extra carbohydrate on days already gone and left every day still to
   come at the rest-day figure, so the week came out short of its own total.

   A week is decided day by day:
     · a day already past is what happened: a session or none;
     · today or a later day with a session logged is a training day;
     · a later day the person marked (planDays) is what they marked;
     · any other day still to come is a training day when its weekday is
       one of the usual ones: the most trained weekdays over the last six
       weeks, as many as the usual number of sessions a week (Mon, Wed, Fri,
       Tue, Thu, Sat, Sun when there is no history yet).
   Weekday index: 0 = Monday. */
const WD_ORDER=[0,2,4,1,3,5,6];
const wdOf=d=>(new Date(d+'T00:00:00').getDay()+6)%7;
function weekdayHabit(){
  const ws=weekStart(today()), from=addDays(ws,-42), cnt=[0,0,0,0,0,0,0];
  const seen={};
  ST.sessions.forEach(function(x){if(x.date>=from&&x.date<ws&&!seen[x.date]){seen[x.date]=1;cnt[wdOf(x.date)]++}});
  return cnt;
}
/* The days the person marked as training or rest by hand. Reading them does
   not create the record: opening the food tab used to write an empty object
   into the state, which the sync then had to carry as news. */
function planMarks(){const f=ST.food;return (f&&f.planDays)||{}}
function planMarksEdit(){const f=ST.food||(ST.food={});return f.planDays||(f.planDays={})}
/* One day's mark: true (training), false (rest) or null (not marked — the
   habit decides). A mark is a stamped record {on, at}: "back to auto" is
   written as on:null with its time, never deleted — the merge joins the two
   devices' marks by day and takes the newer answer whole, so a deleted mark
   came straight back off the other phone (audit B7). A plain boolean is a
   mark from before 21 Dec and reads as it always did. */
function planMark(d){
  const m=planMarks(), v=Object.prototype.hasOwnProperty.call(m,d)?m[d]:null;
  if(typeof v==='boolean')return v;
  return v&&typeof v==='object'&&typeof v.on==='boolean'?v.on:null;
}
let WTP_K=null,WTP_V=null;
function weekTrainPlan(ws){
  /* Asked many times per screen; the answer only moves when sessions, marks,
     the day or the draft do. */
  const k=ws+'|'+today()+'|'+ST.sessions.length+'|'+(ST.sessions[0]&&ST.sessions[0].date)+'|'+JSON.stringify(planMarks())+'|'+(ST.draft&&ST.draft.date||'');
  if(k===WTP_K)return WTP_V;
  WTP_K=k; WTP_V=weekTrainPlanRaw(ws); return WTP_V;
}
/* The usual weekdays, one rule for this plan and for the calendar (domain/calendar.js): the ones named in My day, else the
   n most trained, ties by WD_ORDER. */
function weekUsualDays(n){
  if(typeof dayState==='function'&&ST.profile&&ST.profile.day)return dayTrainDays();
  const cnt=weekdayHabit();
  return[0,1,2,3,4,5,6].sort((a,b)=>(cnt[b]-cnt[a])||(WD_ORDER.indexOf(a)-WD_ORDER.indexOf(b))).slice(0,n);
}
function weekTrainPlanRaw(ws){
  const n=trainDaysPerWeek(), t=today();
  const days=[];for(let i=0;i<7;i++)days.push(addDays(ws,i));
  const on={};
  days.forEach(function(d){
    if(d<t)on[d]=trainedOn(d);
    else if(trainedOn(d))on[d]=true;
    else if(planMark(d)!==null)on[d]=planMark(d);
    else on[d]=null;
  });
  /* The usual weekdays: the n most trained, ties by WD_ORDER. A day still to
     come is a training day when it is one of them. A session missed earlier
     in the week is not made up by piling the rest onto the weekend: the week
     simply has fewer training days, and the shift is spread over those. */
  /* The weekdays named in My day, once the person has named them; until then
     the n most trained. */
  const usual=weekUsualDays(n);
  days.forEach(function(d){if(on[d]===null)on[d]=usual.indexOf(wdOf(d))>=0});
  return on;
}
/* How a day's plan was arrived at, for the screen: 'done' (it happened),
   'set' (marked by hand), 'auto' (filled from habit), 'past'. */
function planSource(d){
  if(d<today())return'past';
  if(trainedOn(d))return'done';
  return planMark(d)!==null?'set':'auto';
}
/* Marks a coming day as a training or rest day. Old marks are dropped so
   the store does not grow forever. */
function setPlanDay(d,isTrain){
  const m=planMarksEdit(), cut=addDays(today(),-14);
  Object.keys(m).forEach(function(k){if(k<cut)delete m[k]});
  m[d]={on:!!isTrain,at:stampAt()};
}
function clearPlanDay(d){planMarksEdit()[d]={on:null,at:stampAt()}}

/* Targets for one day. The weekly total is unchanged — carbohydrate is
   moved off the week's rest days onto its training days, in proportion, so
   seven days still add up to seven times the daily goal. */
/* The day's targets as they stood ON that day (Ivan, 15 Dec, «ТАК»: each day
   is judged by the target in force that day). A target changed on Friday
   turned Monday's "+578 kcal over" into "−12" (audit N1). The journal of
   targets (food.checkins, newest first, every writer logs to it — see
   logTargets) says what was in force: the newest entry dated on or before d.
   Today and later, and any day older than the journal, use the targets in
   force now. A field an old entry does not carry is taken from today's. The
   weekly report reads this too (domain/weekly.js). */
function dayTargetOn(d){
  const g=foodState().goals||{};
  if(!isDay(d)||d>=today())return g;
  const x=(foodState().checkins||[]).find(function(c){return c&&c.kcal>0&&isDay(c.date)&&c.date<=d});
  if(!x)return g;
  const pick=k=>(+x[k]>0||x[k]===0)&&isFinite(+x[k])?+x[k]:g[k];
  return{kcal:+x.kcal,p:pick('p'),c:pick('c'),f:pick('f'),fib:g.fib};
}
/* Was the training week starting ws0 a deload? This week: the block's week in
   progress, as before. An earlier week: what its own sessions were logged as —
   the block's current week said nothing about a past one (audit N1). */
function weekDeload(ws0){
  if(ws0>=weekStart(today())){
    const m=ST.mesos.find(x=>x.active);
    return !!(m&&isDeload(m,mesoWeek(m)));
  }
  const end=addDays(ws0,7);
  return ST.sessions.some(function(s){
    if(!(s.date>=ws0&&s.date<end)||!s.mesoId)return false;
    const mm=ST.mesos.find(x=>x.id===s.mesoId);
    return !!(mm&&s.week>=1&&isDeload(mm,s.week));
  });
}
/* A deload week's carbohydrate, as a share of the ordinary day's: less work,
   less fuel. @source S67 */
const DELOAD_CARB=0.92;
function dayTargets(d,cycle){
  /* On a cut no day is under the energy floor — also when the targets in
     force were written before the floor rose (more training measured, a
     body-fat figure entered). The day's carbohydrate makes up the difference:
     the same rule dietTarget applies, held here because targets are written
     only at a phase change or a check-in. A target typed by hand is the
     lifter's own and stays as typed; the check-in says it is under the floor. */
  const g=dayGoalsFloored(dayTargetOn(d));
  if(ST.settings.cycleCarbs===false&&!cycle)return Object.assign({},g,{kind:'flat'});   // cycle: what the split would give (suggCarb)
  /* Nothing to go on — no session in four weeks and no day marked — means
     no schedule to follow: guessing training days for someone who has not
     trained yet would move food around for nothing. */
  const ws0=weekStart(d), from=addDays(ws0,-28), marks=planMarks();
  const known=ST.sessions.some(function(x){return x.date>=from})||!!(ST.draft&&ST.draft.date)||
    Object.keys(marks).some(function(k){return k>=ws0&&k<addDays(ws0,7)&&planMark(k)!==null});
  if(!known)return Object.assign({},g,{kind:'flat'});
  const kinds=fuelWeekKinds(ws0), days=Object.keys(kinds).sort();

  const deload=weekDeload(ws0);
  /* Carbohydrate follows the kind of day (domain/fuel.js, docs/brain-spec.md
     §4): the week's total is shared 3:5:7:9 over rest, training, hard and
     long days, no day under 0.75 or over 1.75 of the mean. On a cut no single
     day is taken under the energy-availability floor: its carbohydrate is the
     lowest a day may go, and when the target already sits on the floor there
     is no room and every day is the same. */
  const fl=dayFloor();
  const minC=fl?g.c-Math.floor((g.kcal-fl)/4):0;
  const split=carbSplit(g.c,days.map(function(x){return FUEL.PART[kinds[x]]}),minC);
  if(!split)return Object.assign({},g,{kind:'flat'});
  const k=kinds[d]||'rest', t=k!=='rest';
  let c=split[days.indexOf(d)];
  if(deload&&!(fl&&g.kcal+(Math.round(c*DELOAD_CARB)-g.c)*4<fl))c=Math.round(c*DELOAD_CARB);   // less work, less fuel
  const kcal=g.kcal+(c-g.c)*4;
  return {kcal,p:g.p,f:g.f,c,fib:g.fib,kind:deload?'deload':(t?(k==='train'?'train':'hard'):'rest')};
}
function dayGoalsFloored(g){
  const fl=dayFloor();
  if(!(fl>0)||!(g.kcal>0)||g.kcal>=fl||dietStyle()==='manual')return g;
  const add=Math.ceil((fl-g.kcal)/4);
  return Object.assign({},g,{kcal:g.kcal+add*4,c:(g.c||0)+add});
}
const DAYKIND={train:'день тренування',hard:'день важкого тренування',rest:'день відпочинку',deload:'делоад',flat:''};

/* ============================================================
   Two ways of reading a day against its targets (ST.settings.foodMode)

   The targets, the check-in and the arithmetic are the same in both; the
   mode decides only how a day and a week are judged and said.

   'pro'   every day stands alone; any deviation is a deviation, to the gram.
           A day is "on plan" within rounding (±1%). No carry-over.
   'soft'  kcal, fat and carbs have a band around the day's target —
           FOOD_BAND share, but never narrower than its floor in units — and
           the week is judged by its sum against FOOD_WEEK_BAND. Protein is
           as strict as in 'pro' for a shortfall; above target it is fine up
           to FOOD_P_OVER. Nothing carries into the next week.

   Safeguards on the soft side, so the band is room and not a loophole:
   the week is tighter than the day (±3% against ±5%, so seven days at +4.9%
   come out over); protein is never balanced across days; only clean days
   count (dayClean); and the one forward-looking figure — what the rest of
   the week would average for the week to land back in its band — is shown
   only when the week is already out, only when it stays within FOOD_EVEN_CAP
   of the remaining days' targets and, on a cut, above the floor. Otherwise
   the overrun is simply stated; nothing is "made up".
   ============================================================ */
/* @source S66 */
const FOOD_BAND={kcal:[0.05,50],f:[0.05,3],c:[0.05,8]}, FOOD_WEEK_BAND=0.03, FOOD_EVEN_CAP=0.10, FOOD_P_OVER=0.10, FOOD_PRO_EXACT=0.01;
function foodMode(){return ST.settings&&ST.settings.foodMode==='pro'?'pro':'soft'}
function foodBand(k,goal){const b=FOOD_BAND[k];return b?Math.max(Math.abs(goal)*b[0],b[1]):0}
/* A day fit for the statistics: finished, logged, not judged incomplete, and
   every entry with all four numbers known. */
function dayCleanWhy(d){
  if(d>=today())return'open';
  const list=dayFood(d); if(!list.length)return'empty';
  if(!dayCounted(d,dayTotals(d).kcal))return'partial';
  if(list.some(function(x){return!macroKnown(x.per&&x.per.kcal)})||foodGaps(list).n)return'gaps';
  return'';
}
const dayClean=d=>dayCleanWhy(d)==='';
/* One day against its targets. How far each figure is from its target in
   units and per cent, whether that is within what the mode allows, and how
   far outside: `grade` is 0 within, 1 up to twice the band, 2 beyond — for
   the screen to say a little more as a deviation grows, not to colour
   every gram. Null with no target. */
function dayEval(d,mode){
  mode=mode||foodMode();
  const g=dayTargets(d), t=dayTotals(d);
  if(!(+g.kcal>0))return null;
  const one=function(k){
    const goal=Math.round(+g[k]||0), v=Math.round(+t[k]||0), diff=v-goal, pct=goal?diff/goal*100:0;
    let band, ok;
    /* protein: reached within PROT_NEAR (S60) under, up to FOOD_P_OVER over (audit N10) */
    if(k==='p'){band=0;ok=mode==='pro'?Math.abs(pct)<=FOOD_PRO_EXACT*100:(v>=goal*PROT_NEAR-1e-9&&pct<=FOOD_P_OVER*100)}
    else{band=foodBand(k,goal);ok=mode==='pro'?Math.abs(pct)<=FOOD_PRO_EXACT*100:Math.abs(diff)<=band}
    /* The grade is measured against the soft band in both modes: the same
       deviation is the same size whichever way it is said. */
    const ref=k==='p'?Math.max(goal*(1-PROT_NEAR),5):foodBand(k,goal);
    const off=k==='p'&&diff>0?Math.max(0,diff-goal*FOOD_P_OVER):Math.abs(diff);
    const grade=off<=ref?0:off<=2*ref?1:2;
    return{k:k,v:v,goal:goal,diff:diff,pct:Math.round(pct*10)/10,band:Math.round(band),ok:ok,grade:grade};
  };
  const r={mode:mode,kcal:one('kcal'),p:one('p'),f:one('f'),c:one('c')};
  r.ok=r.kcal.ok&&r.p.ok&&r.f.ok&&r.c.ok;
  /* The macro that moved the energy most, in kcal. */
  const e={p:r.p.diff*4,f:r.f.diff*9,c:r.c.diff*4};
  r.top=['f','c','p'].sort(function(a,b){return Math.abs(e[b])-Math.abs(e[a])})[0];
  r.topKcal=Math.round(e[r.top]);
  return r;
}
/* A week, Monday `ws`, against its targets: what the clean days add up to,
   day by day and as a sum. */
function weekEval(ws,mode){
  mode=mode||foodMode();
  const t0=today(), days=[];
  for(let i=0;i<7;i++){
    const d=addDays(ws,i), why=dayCleanWhy(d);
    if(why){days.push({d:d,state:why});continue}
    const e=dayEval(d,mode);
    days.push(e?{d:d,state:'ok',e:e}:{d:d,state:'notarget'});
  }
  const ok=days.filter(function(x){return x.state==='ok'}), n=ok.length;
  const out={mode:mode,ws:ws,days:days,n:n,
    excluded:days.filter(function(x){return x.state==='partial'||x.state==='gaps'}).map(function(x){return{d:x.d,why:x.state}})};
  if(!n)return out;
  ['kcal','p','f','c'].forEach(function(k){
    const v=sum(ok.map(function(x){return x.e[k].v})), goal=sum(ok.map(function(x){return x.e[k].goal}));
    out[k]={sum:v,goal:goal,diff:v-goal,pct:goal?Math.round((v-goal)/goal*1000)/10:0,
      avg:Math.round(v/n),avgGoal:Math.round(goal/n),avgDiff:Math.round((v-goal)/n)};
    if(k!=='p'){out[k].band=Math.round(goal*FOOD_WEEK_BAND);out[k].ok=Math.abs(v-goal)<=goal*FOOD_WEEK_BAND}
  });
  out.mad=Math.round(sum(ok.map(function(x){return Math.abs(x.e.kcal.diff)}))/n);
  out.madPct=out.kcal.goal?Math.round(out.mad/(out.kcal.goal/n)*1000)/10:0;
  out.inDay=ok.filter(function(x){return mode==='pro'?Math.abs(x.e.kcal.pct)<=FOOD_PRO_EXACT*100:x.e.kcal.ok}).map(function(x){return x.d});
  out.pHit=ok.filter(function(x){return x.e.p.diff>=0}).map(function(x){return x.d});
  out.pShort=ok.filter(function(x){return x.e.p.diff<0}).map(function(x){return{d:x.d,diff:x.e.p.diff}});
  /* Four or more days off the same way is a direction, not noise. */
  const up=ok.filter(function(x){return x.e.kcal.diff>0}).length, dn=ok.filter(function(x){return x.e.kcal.diff<0}).length;
  out.drift=up>=4&&up>dn?{dir:1,n:up}:dn>=4&&dn>up?{dir:-1,n:dn}:null;
  /* The largest single deviation, in kcal of the macro that caused it. */
  let big=null;
  ok.forEach(function(x){const e=x.e,m={p:e.p.diff*4,f:e.f.diff*9,c:e.c.diff*4};
    ['f','c','p'].forEach(function(k){if(!big||Math.abs(m[k])>Math.abs(big.kcal))big={d:x.d,k:k,g:e[k].diff,kcal:Math.round(m[k])}})});
  out.big=big;
  if(mode==='soft')out.even=weekEvenOut(ws,days);
  return out;
}
/* What the rest of this week would average for the week's calories to land
   back in its band — only when it is out, at least two days are closed and
   the figure stays within FOOD_EVEN_CAP of those days' targets (and above
   the floor on a cut). {avg} when it does; {over} — the overrun, said as it
   is — when it does not; null when there is nothing to say. */
function weekEvenOut(ws,days){
  const t0=today(); if(ws!==weekStart(t0))return null;
  const shut=days.filter(function(x){return x.state==='ok'});
  if(shut.length<2)return null;
  const rest=[];for(let i=0;i<7;i++){const d=addDays(ws,i);if(d>=t0)rest.push(d)}
  if(!rest.length)return null;
  const goalRest=sum(rest.map(function(d){return +dayTargets(d).kcal||0}));
  const goalShut=sum(shut.map(function(x){return x.e.kcal.goal})), diff=sum(shut.map(function(x){return x.e.kcal.diff}));
  const band=(goalShut+goalRest)*FOOD_WEEK_BAND;
  if(Math.abs(diff)<=band)return null;
  const need=goalRest-(diff>0?diff-band:diff+band), avg=need/rest.length, ref=goalRest/rest.length;
  const fl=dayFloor();
  const over=Math.round(diff>0?diff-band:diff+band);
  if(Math.abs(avg-ref)>ref*FOOD_EVEN_CAP||(fl&&avg<fl))return{over:over};
  return{avg:Math.round(avg/10)*10,days:rest.length,over:over};
}

/* ---------- coach rules that need both sides ---------- */
function nutritionCoach(){
  const out=[], e=expenditure();
  const wk=weekStart(today()), v=weeklyVol(wk);
  const sets=sum(Object.values(v));
  const g=ST.profile.goal;

  /* The phase first: its pace, its stops, its length. */
  nutritionStatus().forEach(x=>out.push(x));

  if(e&&g==='bulk'&&e.intake<=e.tdee+50)
    out.push({k:'bad',code:'bulkFlat',t:t('food.bulkFlatT'),s:'їси '+e.intake+' ккал · витрачаєш '+e.tdee+' ккал',
      p:'Їжі зараз вистачає лише на те, щоб тримати вагу. Для набору треба їсти трохи більше, ніж витрачаєш: без цього тренування дають менше росту, ніж могли б. Додай 200–300 ккал на день.'});

  if(e&&g==='cut'&&sets>0){
    let over=0; Object.keys(MUS).forEach(k=>{if(volStatus(k,v[k]||0)==='over'||volStatus(k,v[k]||0)==='above')over++});
    if(over>=3&&e.intake<e.tdee-500)
      out.push({k:'bad',t:'Дефіцит плюс обʼєм вище MAV',s:'груп вище MAV: '+over+' · дефіцит '+(e.tdee-e.intake)+' ккал на день',
        p:'MAV — межа, до якої додаткові сети ще дають користь. Коли їжі замало, тіло відновлюється гірше і стільки сетів не витягує: втома росте, а користі немає. Або прибери в цих групах по 2–3 сети на тиждень, або зменш дефіцит.'});
  }

  /* Protein is judged once, in coach(): grams per kilogram over the last
     finished days. A second note here used to tie the need to the number of
     sets, which no source does, and could contradict the first. */

  const m=ST.mesos.find(x=>x.active);
  if(m&&isDeload(m,mesoWeek(m))&&e&&e.intake>e.tdee+300&&g==='cut')
    out.push({k:'warn',t:'Делоад і профіцит одночасно',s:'їси '+e.intake+' ккал · витрачаєш '+e.tdee+' ккал',
      p:'На легкому тижні калорій витрачається менше. Якщо їсти стільки ж, як на важкому, зайве піде в жир. На цей тиждень тримай калорії ближче до своїх витрат.'});

  const td=dayTargets(today());
  if(td.kind==='train'||td.kind==='hard'||td.kind==='rest')
    out.push({k:'cool',t:'Сьогодні '+DAYKIND[td.kind],s:'ціль '+td.kcal+' ккал · вуглеводів '+td.c+' г',
      p:'За тиждень калорій виходить стільки ж. Просто в дні тренувань вуглеводів більше, бо саме тоді вони потрібні для роботи, а в дні відпочинку — менше.'});

  return out;
}

/* Whether a week has passed since the last check-in: seven days, the same
   week dietCorrect moves the plan on (DIET.LOOP.minDays). It said eight, so
   on the seventh day the Strategy tile read "in 0 days" and nothing was due
   (audit N12). */
function checkInDue(){
  const last=foodState().lastCheckIn;
  return !last || last<=addDays(today(),-DIET.LOOP.minDays);
}
