/* OVERHUMAN — the month as a story: what each of its screens says.

   Ivan, 22 Dec, of the picture (month, variant 1): «Дуже красиво. Прям дуже подобається». Six screens: workouts,
   records, muscles, weight and food, sleep, one tip. This file holds the figures, ui/screen-recap.js draws them.

   Every figure is read through the selector its own screen uses, so the two cannot disagree:
     workouts, sets, kg, time   monthSummary (statsTotals)      Statistics
     records                    trdRecords / liftBests          Progress › Trend, the exercise card
     muscles                    weeklyVolume over distSets' weekly figure, MEV…MRV   the weekly report, the distribution
     weight                     weeklyWeight (trendSeries)      Health, the weekly report
     food                       weeklyFood                      the weekly report
     sleep                      rcvVals / rcvMean               Recovery
     the tip                    weeklyDecisions, setsUp only    the weekly report's «Apply»

   A part with too little data is null and its screen is not drawn. How much is enough is the app's own rule each
   time: half of the days for a daily reading and half of the weeks for the muscles (CMP_MEAN_COVER, S23), the
   weigh-ins of RC_W_MIN_N / RC_W_MIN_SPAN (S172), weeklyFood's own four days.
   Never here: the cycle. It is not read by this file and test/recap.test.js holds that.

   Layer rule: files under domain/ never touch the DOM. Nothing is written except in recapEdit and what calls it.

     recapMonth(ym)     everything the story of a finished month says, `screens` naming the ones to draw
     recapHas(ym)       is there anything to tell about it (a finished month with at least one screen)
     recapMonths()      the finished months that have a story, newest first
     recapDue()         the month just ended while its card is up, or null
     recapClose(ym)     the card is put away; a value with its time, so it syncs
     recapTipApply(ym)  the tip into the plan, by the weekly report's own way in; recapTipUndo puts it back */

/* The first days of a month in which the card for the month just ended is offered. @source S250 */
const RECAP_CARD_DAYS=7;

function recapRec(ym){const r=ST.recap&&ST.recap[ym];return r&&typeof r==='object'?r:{}}
function recapEdit(ym,ch){
  if(!ST.recap||typeof ST.recap!=='object')ST.recap={};
  ST.recap[ym]=Object.assign({},recapRec(ym),ch,{at:stampAt()});
  save();
}
const recapDone=ym=>ymOk(ym)&&monthRange(ym).to<today();
const recapActs=(from,to)=>actsIn(from,addDays(to,1)).filter(a=>a.type!=='strength');

/* Did the log cover the whole month before? Held against a month that was only partly recorded, "more than in
   November" would be about when the app was installed, not about the training. */
function recapPrevWhole(r){
  return (ST.sessions||[]).some(s=>s&&s.date&&s.date<=r.prev.from)&&statsSessions(r.prev.from,r.prev.to).length>0;
}

/* The exercises that set a record in a span, each once: the first day it did, by the records page's rule. */
function recapRecordDays(from,to,rec){
  const out={};
  statsSessions(from,to).forEach(s=>((rec||{})[s.id]||[]).forEach(x=>{
    if(!exById(x.exId))return;
    if(!out[x.exId]||s.date<out[x.exId].date)out[x.exId]={date:s.date,sid:s.id}}));
  return out;
}
/* What moved: the top weight when it did, otherwise the best weight for some number of reps. «Before» is the last
   day before the month, or, for a movement started inside it, everything before the session of its first record. */
function recapJump(exId,r,at){
  const was0=liftBests(exId,addDays(r.from,-1)), was=was0.real?was0:liftBests(exId,at.date,{skip:at.sid}), now=liftBests(exId,r.to);
  if(!was.real||!now.real)return null;
  const asst=exAsst(exId), gain=(a,b)=>asst?a-b:b-a, r2=x=>Math.round(x*100)/100;
  if(gain(was.real.w,now.real.w)>0)return{id:exId,date:at.date,asst,was:was.real.w,now:now.real.w,reps:now.real.reps,gain:r2(gain(was.real.w,now.real.w))};
  const ks=Object.keys(was.reps).map(Number).sort((a,b)=>a-b);let best=null;
  Object.keys(now.reps).forEach(n=>{const m=ks.find(k=>k>=+n);if(m==null)return;
    const g=r2(gain(was.reps[m].w,now.reps[n].w));if(g>0&&(!best||g>best.gain))best={id:exId,date:at.date,asst,was:was.reps[m].w,now:now.reps[n].w,reps:now.reps[n].reps,gain:g}});
  return best;
}
function recapRecords(r,whole){
  const rec=trdRecords(r.prev.from), days=recapRecordDays(r.from,r.to,rec), ids=Object.keys(days);
  if(!ids.length)return null;
  const rows=ids.map(id=>recapJump(id,r,days[id])).filter(Boolean)
    .sort((a,b)=>b.gain-a.gain||b.now-a.now||(a.id<b.id?-1:1));
  return{n:ids.length,prev:whole?Object.keys(recapRecordDays(r.prev.from,r.prev.to,rec)).length:null,dates:ids.map(id=>days[id].date).sort(),rows};
}

/* The muscles a plan with priorities holds on purpose (plan-prio.js): fewer sets there is the plan, not a shortage. */
function recapHeld(ss){
  const out={}, on={};ss.forEach(s=>{if(s.mesoId)on[s.mesoId]=1});
  ST.mesos.forEach(m=>{const v=on[m.id]?prioOf(m):[];if(v.length)Object.keys(MUS).forEach(k=>{if(v.indexOf(k)<0)out[k]=1})});
  return out;
}
/* Sets a week per muscle against MEV and MRV, as the weekly report counts «in range». */
function recapMuscles(r){
  const ss=statsSessions(r.from,r.to), on={};
  ss.forEach(s=>{if(sessionCounted(s))on[weekStart(s.date)]=1});
  if(Object.keys(on).length<monthWeeks(r.ym)*CMP_MEAN_COVER)return null;
  const D=distSets(ss,monthWeeks(r.ym)), wk=D.dir, held=recapHeld(ss);
  const all=weeklyVolume(ss,null).map(x=>Object.assign({},x,{v:wk[x.m]||0}));
  if(!all.length)return null;
  return{all,dist:D,before:recapPrevWhole(r)?distSets(statsSessions(r.prev.from,r.prev.to),monthWeeks(r.prev.ym)).dir:null,
    ok:all.filter(x=>x.v>=x.mev&&x.v<=x.mrv),low:all.filter(x=>x.v<x.mev&&!held[x.m]).sort((a,b)=>a.v/a.mev-b.v/b.mev||(a.m<b.m?-1:1)),
    high:all.filter(x=>x.v>x.mrv)};
}

/* The trend through the month. Not for anyone under 18: a month of weight is not a result to show them. */
function recapWeight(r){
  if(ageMinorNow())return null;
  const raw=(ST.profile.bw||[]).filter(b=>b&&b.date>=r.from&&b.date<=r.to&&+b.kg>0).map(b=>({date:b.date,kg:+b.kg})).sort((a,b)=>a.date<b.date?-1:1);
  if(raw.length<RC_W_MIN_N||dayGap(raw[0].date,raw[raw.length-1].date)<RC_W_MIN_SPAN)return null;
  const w=weeklyWeight(r.from,r.to);if(!w||w.trend==null)return null;
  const s=trendSeries(dayGap(r.from,today())+60), days=[];
  for(let i=0;i<r.days;i++){const d=addDays(r.from,i),k=d<raw[0].date&&w.prev==null?null:trendAt(s,d);days.push(k==null?null:k)}
  const first=days.find(k=>k!=null), start=w.prev!=null?w.prev:weeklyR(first);
  return{start,end:w.trend,d:weeklyR(w.trend-start),days,raw};
}
function recapFood(r){
  const f=weeklyFood(r.from,r.to);if(!f)return null;
  const list=[];
  for(let i=0;i<r.days;i++){const d=addDays(r.from,i),k=dayTotals(d).kcal;list.push(k>0&&dayCounted(d,k)?k:null)}
  return Object.assign({},f,{list});
}
function recapSleep(r){
  const min=x=>Math.ceil(x.days*CMP_MEAN_COVER), v=rcvVals('sleep',r.from,r.to);
  const avgM=rcvMean('sleep',r.from,r.to,min(r));if(avgM==null)return null;
  const p=monthRange(r.prev.ym), prev=rcvMean('sleep',p.from,p.to,min(p));
  return{avg:Math.round(avgM),prev:prev==null?null:Math.round(prev),nights:v,short:v.filter(x=>x.v<READ_SLEEP_SHORT).length};
}

/* The month week by week, whole weeks from Monday to Sunday (Ivan, 27 Dec: «Додай … тижні»). A week on the edge of two
   months belongs to the one holding its Thursday, so each week is told once and none is a stump of a day; one that has
   not ended yet waits. Every figure is the weekly report's of the same seven days: food needs its four counted days,
   sleep its three nights, weight is the trend on the Sunday, told only where the week has a weigh-in and never under
   18. Fewer than two weeks with anything is no breakdown. */
function recapWeeks(r){
  const out=[], minor=ageMinorNow();
  for(let a=weekStart(r.from);a<=r.to;a=addDays(a,7)){
    const from=a, to=addDays(a,6);
    if(ymOf(addDays(a,3))!==r.ym||to>=today())continue;
    const T=statsTotals(from,to), f=weeklyFood(from,to);
    const w=!minor&&(ST.profile.bw||[]).some(x=>x&&x.date>=from&&x.date<=to&&+x.kg>0)?weeklyWeight(from,to):null;
    out.push({from,to,n:T.workouts,sets:T.sets,acts:recapActs(from,to).length,
      kcal:f?f.kcal:null,kg:w?w.trend:null,sleep:rcvMean('sleep',from,to,3)});
  }
  return out.filter(x=>x.n||x.sets||x.acts||x.kcal!=null||x.kg!=null||x.sleep!=null).length>1?out:null;
}

/* The one tip: the muscle furthest under its MEV that the running plan can take sets for, by the weekly report's own
   decision. Only for the month just ended (an older one is no advice for now), and not when the plan already gives
   next week enough: those sets were planned and missed, more of them is no answer. */
function recapTip(r,mus,workouts){
  const rec=recapRec(r.ym);
  if(rec.dec&&!rec.undone)return Object.assign({done:true},recapTipOf(rec.dec,rec.low,r));
  if(!mus||!workouts||ymNext(r.ym)!==ymOf(today()))return null;
  const low=mus.low.slice().sort((a,b)=>(b.mev-b.v)-(a.mev-a.v)||(a.m<b.m?-1:1));
  for(const x of low){
    const d=weeklyDecisions({volume:[x],sessions:{done:workouts},to:r.to}).find(z=>z.kind==='setsUp'), it=d&&d.items.find(i=>i.m===x.m);
    if(it&&it.was<x.mev)return Object.assign({done:false},recapTipOf(d,x,r));
  }
  return null;
}
/* The decision with where its sets go: the plan's days that take them, and the weekday each was last trained on. */
function recapTipOf(dec,low,r){
  const m=ST.mesos.find(x=>x.active), it=dec.items[0], slots=m?weeklySlotsOf(m,it.m):[];
  const di=[...new Set((dec.days||weeklyPlanSets(m||{days:[]},dec.from,'setsUp',[{m:it.m,n:it.n}]).map(c=>c.di)))].sort();
  const wds=[...new Set(di.map(i=>{const s=statsSessions(r.from,r.to).filter(x=>m&&x.mesoId===m.id&&x.dayIdx===i).sort((a,b)=>a.date<b.date?1:-1)[0];
    return s?(new Date(s.date+'T12:00:00').getDay()+6)%7:null}).filter(x=>x!=null))].sort();
  return{dec:Object.assign({},dec,{days:di}),m:it.m,n:it.n,low,wds,names:di.map(i=>m&&m.days[i]&&m.days[i].name).filter(Boolean),slots:slots.length};
}
function recapTipApply(ym){
  const R=recapMonth(ym), tip=R&&R.tip;if(!tip||tip.done)return false;
  const undo=weeklyApply(tip.dec);if(!undo)return false;
  recapEdit(ym,{dec:tip.dec,low:tip.low,undo,undone:false});
  return true;
}
function recapTipUndo(ym){
  const r=recapRec(ym);
  if(!r.dec||r.undone||!weeklyUndo(r.undo))return false;
  recapEdit(ym,{undone:true,undo:null});
  return true;
}

/* What the weight of a month or a year was as one of the drawn things, and its kilometres as a real distance:
   the same pick as the share card (domain/share-things.js, share-far.js), seeded by the period so it stays put. */
function recapFactOf(kg,id){return sharePick(kg,'recap:'+id)}
/* The same weight beside several things, that pick among the four shown together (Ivan, 30 Dec). */
function recapThings(R){return R&&R.fact?shareMany(R.fact.total,'recap:'+R.ym,R.fact,SHARE_TOGETHER):[]}
/* Each sport on its own (Ivan, 28 Dec: «окремо треба розділяти велосипед, окремо… біг… Окремо плавання»): its own
   kilometres, its own comparison from its own list, and how many of them a machine counted. Most kilometres first. */
function recapFarsOf(list,id,prev){
  const was=prev?recapFarsOf(prev.list,prev.id):[];
  return farParts(list,a=>actSport(a&&a.type)).map(x=>{
    /* Not the same comparison as the period before when another fits (Ivan, 28 Dec: «щоб не повторювалося те саме»). */
    const p=was.find(w=>w.kind===x.k), seed='far:recap:'+id+':'+x.k, f=(p&&farPick(x.k,x.km,seed,[p.f.id]))||farPick(x.k,x.km,seed,[]);
    return f?{kind:x.k,km:x.km,inKm:x.inKm,f,prev:p?p.f:null}:null}).filter(Boolean);
}
function recapFarOf(list,id){return recapFarsOf(list,id)[0]||null}
/* The screens of the sports' distances: far, far1, far2… one per sport, in the order of R.fars. */
const recapFarKeys=R=>(R.fars||[]).map((x,i)=>i?'far'+i:'far');
function recapMonth(ym){
  if(!recapDone(ym))return null;
  const r=monthRange(ym), sum=monthSummary(ym), n=sum.cur.workouts, acts=recapActs(r.from,r.to), whole=recapPrevWhole(r);
  const out={ym,range:r,sum,acts,days:monthDays(ym),screens:[],
    gym:n||acts.length?{n,prev:n&&whole&&sum.prev?sum.prev.workouts:null}:null,
    rec:n?recapRecords(r,whole):null,mus:n?recapMuscles(r):null,wt:recapWeight(r),food:recapFood(r),sleep:recapSleep(r),weeks:recapWeeks(r)};
  out.tip=recapTip(r,out.mus,n);
  out.fact=n?recapFactOf(sum.cur.volume,ym):null;out.fars=recapFarsOf(acts,ym,{list:recapActs(r.prev.from,r.prev.to),id:r.prev.ym});out.far=out.fars[0]||null;
  if(out.gym)out.screens.push('gym');
  if(out.fact)out.screens.push('fact');
  out.screens.push(...recapFarKeys(out));
  if(out.rec)out.screens.push('rec');
  if(out.mus)out.screens.push('mus');
  if(out.wt||out.food)out.screens.push('wt');
  if(out.sleep)out.screens.push('sleep');
  if(out.screens.length&&out.weeks)out.screens.splice(1,0,'weeks');   // the second one: what the month was, then how it went
  if(out.screens.length)out.screens.push('end');            // the tip, or without one the way to the numbers and the picture
  return out;
}
function recapHas(ym){
  if(!recapDone(ym))return false;
  const r=monthRange(ym);
  return statsTotals(r.from,r.to).workouts>0||recapActs(r.from,r.to).length>0||!!weeklyFood(r.from,r.to)||!!recapSleep(r)||!!recapWeight(r);
}
/* The month anything was first recorded in, or null. */
function recapFirst(){
  return stMemo('recapFirst',[today()],()=>{
    let first=null;const see=d=>{if(d&&(!first||d<first)&&/^\d{4}-\d\d-\d\d$/.test(d))first=d};
    (ST.sessions||[]).forEach(s=>see(s&&s.date));acts().forEach(a=>see(a&&a.date));(ST.food.log||[]).forEach(e=>see(e&&e.date));
    (ST.profile.bw||[]).forEach(b=>see(b&&b.date));see(dailyDates()[0]);
    return first?ymOf(first):null;
  });
}
function recapMonths(){
  return stMemo('recapMonths',[today()],()=>{
    const first=recapFirst(), out=[];if(!first)return out;
    for(let ym=ymPrev(ymOf(today()));ym>=first;ym=ymPrev(ym))if(recapHas(ym))out.push(ym);
    return out;
  });
}
/* The newest of recapMonths(), or null: the tile in Statistics needs no more, and asks on every draw. */
function recapLast(){
  return stMemo('recapLast',[today()],()=>{
    const first=recapFirst();if(first)for(let ym=ymPrev(ymOf(today()));ym>=first;ym=ymPrev(ym))if(recapHas(ym))return ym;
    return null;
  });
}
function recapDue(){
  const ym=ymPrev(ymOf(today()));
  return +today().slice(8,10)<=RECAP_CARD_DAYS&&!recapRec(ym).closed&&recapHas(ym)?ym:null;
}
function recapClose(ym){recapEdit(ym,{closed:true})}
