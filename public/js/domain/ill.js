/* OVERHUMAN — "I'm ill" for the gym: the plan waits, and coming back is easier
   Layer rule: files under domain/ never touch the DOM.

   Agreed with Ivan, 26 Dec 2026 (mock-up and numbers; his condition: it must not break the plan).

   One record of an illness for the whole app: profile.events, kind 'ill' (domain/avoid.js), the one the expenditure and
   the plans to a start read. `end` says where it stands: null while it lasts, the day the person said "I'm better" after.
   A mark made before this file has no `end` at all: a date and nothing more, so it stops no plan.

   While it lasts nothing in the plan moves: its weeks wait for their workouts anyway (meso.js mesoWeek). On "I'm better"
   the person chooses, and the choice is ST.learn.dec['ill:<first day>'] = {choice, at, meso, week, span, sets}:
     choice 'light' | 'plan'
     span   'one'   the first workout only: 1 to 3 days ill
            'week'  the whole week of the plan
     sets   true when the sets are cut as the workout starts; false when nothing is left to cut: the easier week was put
            into the block with its sets already fewer, or it is week 1 of a new block, small as it is
   An easier workout carries `lite: 2` on its entries. It moves no set count of the plan (meso.js applyFeedback), is no
   baseline, and the next weight is worked out from before the illness (loadPerf). */
const ILL={LONG:4, W:0.9, SETS:2/3};   // @source S415

const illEvents=()=>((ST.profile&&ST.profile.events)||[]).filter(e=>e&&e.kind==='ill'&&e.end!==undefined);
/* The illness that lasts now, or null. */
function illNow(){return illEvents().find(e=>!e.end&&e.date<=today())||null}
/* The day of it today is: 1 on the first. */
const illDay=e=>dayGap(e.date,today())+1;
/* How many days it lasted, if it ends today. */
const illLasted=e=>Math.max(1,dayGap(e.date,today()));
/* The last day an illness ended, '' when none did. */
const illLastEnd=()=>illEvents().reduce((a,e)=>e.end&&e.end>a?e.end:a,'');
function illStart(){if(illNow())return false;addEvent('ill');return true}
/* The first workout on or after the end of each illness, between two dates: a return like the one after ten days off. */
function illBackDates(from,to){
  const ends=illEvents().filter(e=>e.end&&e.end<=to).map(e=>e.end), out=[];
  ends.forEach(end=>{
    let d='';(ST.sessions||[]).forEach(s=>{if(s&&s.date>=end&&(!d||s.date<d))d=s.date});
    if(d&&d>=from&&d<=to&&out.indexOf(d)<0)out.push(d);
  });
  return out;
}

/* ---------- the easier step ---------- */
const illSets=n=>Math.max(1,Math.round(n*ILL.SETS));
/* The easier start in force for week w of plan m, or null. */
function illLight(m,w){
  if(!m||!(w>=1))return null;
  const D=learnRead().dec||{}; let x=null;
  Object.keys(D).forEach(k=>{const r=D[k];if(k.indexOf('ill:')===0&&r&&r.choice==='light'&&r.meso===m.id&&r.week===w&&(!x||r.at>x.at))x=r});
  if(!x||isDeload(m,w))return null;
  if(x.span==='one'&&ST.sessions.some(s=>s.mesoId===m.id&&s.week===w&&(s.started||0)>=x.at))return null;
  return x;
}
/* The sets of one slot as the next workout will have them. */
function illPlanned(m,di,si,w){
  const n=plannedSets(m,di,si,w), L=n>0?illLight(m,w):null;
  return L&&L.sets?illSets(n):n;
}

/* ---------- coming back ----------
   What "I'm better" offers: {kind, lasted, m, week, day, adds}
     'none'  nothing to ease: no plan, a finished one, or a deload week, light already
     'peak'  a preparation for a record is on: its weights are its own, the person looks at its dates
     'one' · 'week'
     'new'   more than two weeks since the last workout of the block: a new block is advised, as after any such break
   adds: the easier week is put in before the one the illness stopped, and the block grows by a week. A block can take
   it where it can repeat a week; week 1 and a plan without a block ease the week in place. */
function illBack(e){
  const m=ST.mesos.find(x=>x.active)||null, out={kind:'none',lasted:illLasted(e),m:m,week:0,day:-1,adds:false};
  if(!m||mesoFinished(m))return out;
  out.week=mesoWeek(m);out.day=weekRecDay(m,out.week).day;
  if(isDeload(m,out.week)||out.day<0)return out;
  if(peakOf(m)){out.kind='peak';return out}
  const adv=planReturnAdvice(m);
  out.kind=adv.kind==='restart'?'new':out.lasted>=ILL.LONG||adv.gap>PAUSE_DAYS?'week':'one';
  out.adds=out.kind!=='one'&&planCanRepeatWeek(m);
  return out;
}
/* The next workout as it would be: [{exId, w, nw, sets, n}], w and nw null where no weight is known. */
function illPreview(B){
  if(!B.m||B.day<0)return[];
  return B.m.days[B.day].slots.map((sl,si)=>{
    const ex=exById(sl.exId), n=plannedSets(B.m,B.day,si,B.week);
    const o={dayIdx:B.day,lo:sl.repLow,hi:sl.repHigh}, reps=trackHasReps(exTrack(ex));
    const p=reps?loadPerf(sl.exId,null,{mesoId:B.m.id,dayIdx:B.day}):null, g=p&&p.top?suggestLoad(sl.exId,B.m,B.week,Object.assign(o,{ill:true})):null;
    return{exId:sl.exId,w:g&&+p.top.w>0&&+g.w>0?+p.top.w:null,nw:g&&+g.w>0?+g.w:null,sets:n,n:trackHasSets(exTrack(ex))&&n>0?illSets(n):n};
  });
}
/* The answer. `how`: 'light' | 'plan' | 'new'. The plan changes only here, once, and the illness ends with it. */
function illEnd(e,how){
  if(!e||e.end)return null;
  const B=illBack(e), m=B.m, rec={choice:'plan',at:stampAt()};
  let next=null;
  if(m&&how!=='plan'&&(B.kind==='one'||B.kind==='week'||B.kind==='new')){
    rec.choice='light';rec.meso=m.id;rec.week=B.week;rec.span=B.kind==='one'?'one':'week';rec.sets=true;
    if(how==='new'){planBackDecide(m,'restart');next=repeatMeso(m);activateMeso(next);planMove(next,planFolderOf(m));planTagsCopy(m,next);
      rec.meso=next.id;rec.week=1;rec.sets=false}
    else if(B.adds){illAddWeek(m,B.week);rec.sets=false}
  }
  if(m&&how!=='new'&&B.kind!=='none')planBackDecide(m,how==='plan'?'go':'repeat');
  learnState().dec['ill:'+e.date]=rec;
  e.end=today();
  save();
  return{rec:rec,back:B,meso:next};
}
/* The easier week, put in as week w: the sets of week w, a third fewer on the days still open. Week w itself follows it
   untouched, with everything after it one week later; days already trained stay done, with their sets as they were. */
function illAddWeek(m,w){
  const open=openDays(m,w);
  planInsertWeek(m,w,w);
  open.forEach(d=>m.days[d].slots.forEach(sl=>{const n=sl.ws[w-1];if(n>0&&trackHasSets(exTrack(exById(sl.exId))))sl.ws[w-1]=illSets(n)}));
  Object.keys(m.mus||{}).forEach(k=>{const wk=m.mus[k]&&m.mus[k].wk;if(wk&&wk.w>=w)wk.w++});   // the set a muscle was given for the week after stays given
}
