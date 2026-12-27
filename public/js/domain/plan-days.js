/* OVERHUMAN — the plan when the number of training days changes (Ivan, 24 Dec, over the picture he approved)
   Layer rule: files under domain/ never touch the DOM.

   The days in "My day" and the days of the plan that is on are two answers, and nothing compared them: somebody who
   went from five days to three kept a five-day plan that took two weeks to get round. Here the app PROPOSES the same
   work laid out over the new number of days (rebuild.js; more days as well as fewer), shows what was and what will be,
   with the minutes, and changes nothing until the person says so.

     planDaysOffer(now)     what there is to propose, or null
     planDaysBuild(m,n,o)   the proposal: both weeks with their minutes and the muscles whose sets change
     planDaysTake(b)        the answer: the new plan stands ready and goes on by itself on its day
     planDaysDue(now)       puts it on once its day has come (where a state arrives, and before a day is started)
     planDaysUndo()         the old plan back, before the change or after it

   WHEN. The old plan runs until Monday. On a Monday with no workout yet the new one begins the same day.
   THE BLOCK GOES ON. Same length, same RIR schedule, the week after the one trained: a new number of days is no reason
   to climb again from week 1. A deload is still at the end of the same block.
   WHOSE WORD COUNTS. The person, then the coach, then the app: a plan from a coach (m.orig 'coach') is never rebuilt here.
   THE RECORD is one decision, ST.learn.dec['plandays'] = {choice:'take'|'plan', at, from, to, n, was, start, on}; the
   sync takes the newer one whole. The old plan is never edited, so it comes back exactly as it was. */
const PDAYS={LONGER:10,STEP:5};      // minutes: a longest day this much longer gets a shorter variant; its limit is round  @source S340
const PDAYS_KEY='plandays';
const planByCoach=m=>!!m&&m.orig==='coach';
const planDaysOf=m=>m?m.days.filter(d=>d.slots.length).length:0;
const planDaysRec=()=>{const r=learnRead().dec[PDAYS_KEY];return r&&r.choice==='take'?r:null};
const planDaysMeso=id=>ST.mesos.find(x=>x.id===id)||null;
/* Taken and waiting for its day: {rec, from, to}, or null. */
function planDaysWaiting(){
  const r=planDaysRec(); if(!r||r.on)return null;
  const from=planDaysMeso(r.from), to=planDaysMeso(r.to);
  return from&&to&&from.active?{rec:r,from,to}:null;
}
/* On, and still in its first week: the old plan is one tap away on the Sport screen. */
function planDaysFresh(now){
  const r=planDaysRec(); if(!r||!r.on)return null;
  const from=planDaysMeso(r.from), to=planDaysMeso(r.to), day=iso(new Date(now||Date.now()));
  return from&&to&&to.active&&day<addDays(r.start,7)?{rec:r,from,to}:null;
}
function planDaysOffer(now){
  const m=ST.mesos.find(x=>x.active), n=dayTrainDays().length;
  if(!m||m.archived||n<REBUILD_MIN||n>REBUILD_MAX)return null;
  const wait=planDaysWaiting(), was=planDaysOf(m);
  if(wait?wait.rec.n===n:was===n)return null;
  if(!was||mesoFinished(m)||(typeof peakOn==='function'&&peakOn(m)))return null;
  if(wait&&was===n)return{kind:'keep',m,n,was};                         // the days are the old plan's again
  const f=planDaysFresh(now);
  if(f&&planDaysOf(f.from)===n)return{kind:'back',m,n,was};
  return{kind:planByCoach(m)?'coach':'plan',m,n,was};
}
/* The day it begins: today on a Monday with no workout yet, else the next Monday. */
function planDaysStart(now){
  const day=iso(new Date(now||Date.now())), wd=dayWd(day);
  return wd===0&&!ST.draft&&!ST.sessions.some(s=>s.date===day)?day:addDays(day,7-wd);
}
/* The week the block goes on from: the one it stands in, or the next when that one has been trained in. */
function planDaysWeek(m){
  const w=mesoWeek(m);
  return m.days.some((d,i)=>dayDone(m,w,i))?Math.min(w+1,totalWeeks(m)):w;
}
/* The plan's days as a week of sets: what each slot holds in the week the block stands in. */
function planDaysWeekSets(m){
  const w=Math.min(planDaysWeek(m),m.weeks);
  return m.days.map((d,di)=>({name:d.name,slots:d.slots.map((sl,si)=>{
    const s=Object.assign({},sl,{sets:plannedSets(m,di,si,w)});['ws','dl','wk','dlw'].forEach(k=>delete s[k]);return s})})).filter(d=>d.slots.length);
}
/* Muscles that had enough to grow and would no longer: {k, from, to, mev, missing}. */
function planDaysUnder(before,after){
  const a=timeDirect(before), b=timeDirect(after);
  return Object.keys(a).filter(k=>timeCounted(k)&&a[k]>=lm(k).mev&&(b[k]||0)<lm(k).mev)
    .map(k=>({k,from:a[k],to:b[k]||0,mev:lm(k).mev,missing:lm(k).mev-(b[k]||0)}));
}
/* The missing sets of one muscle put back, each on the shortest day that can take it; a movement of its own first.
   The days are changed in place. Returns the sets added. A marked place never gets sets added, and a movement that hurts
   gets none either (Ivan, 24 Dec; avoid.js). */
function planDaysAdd(days,k,n,src){
  let added=0; if(musMarked(k))return 0;
  const direct=d=>sum(d.slots.filter(s=>{const e=exById(s.exId);return e&&exCountsVolume(e)&&e.pri.indexOf(k)>=0}).map(s=>s.sets));
  for(;added<n;added++){
    const c=[];
    days.forEach(d=>{if(direct(d)>=MUSCLE_DAY_MAX)return;d.slots.forEach(s=>{const e=exById(s.exId);
      if(e&&exCountsVolume(e)&&e.pri.indexOf(k)>=0&&s.sets<SLOT_MAX&&!bodyBlocked(s.exId))c.push({s,iso:e.t==='compound'?1:0,m:dayMinutes(d)})})});
    if(c.length){c.sort((a,b)=>(a.iso-b.iso)||(a.m-b.m)||(a.s.sets-b.s.sets));c[0].s.sets++;continue}
    /* No movement of it is left: the one the plan had comes back, on the shortest day. */
    const had=[].concat(...src.map(d=>d.slots)).find(s=>{const e=exById(s.exId);return e&&e.pri.indexOf(k)>=0&&!bodyBlocked(s.exId)}); if(!had)break;
    const d=days.slice().sort((a,b)=>dayMinutes(a)-dayMinutes(b))[0], s=Object.assign({},had,{sets:1});delete s.ss;d.slots.push(s);
  }
  return added;
}
/* The proposal. o = {short: a day no longer than the longest one today, add: [muscles to bring back to their minimum]}.
   {m, n, was, before:{days,minutes,sets}, after:{…}, longer, limit, short, cut, muscles:[{k,from,to}], under:[{…,minutes}], added:{k:{sets,minutes}}} */
function planDaysBuild(m,n,o){
  o=o||{};
  const src=planDaysWeekSets(m), scale=timeScale(ST.sessions).scale, mins=ds=>ds.map(d=>dayMinutes(d,scale)), tot=a=>a.reduce((x,y)=>x+y,0);
  const sets=ds=>tot(ds.map(d=>tot(d.slots.map(s=>s.sets))));
  const r=rebuildDays(src,n), full=r.days, top=Math.max.apply(null,mins(src)), limit=Math.ceil(top/PDAYS.STEP)*PDAYS.STEP;
  const longer=Math.max.apply(null,mins(full))-top>=PDAYS.LONGER;
  const short=!!(o.short&&longer), days=copyDays(short?programFit(full,limit).days:full), cut=sets(full)-sets(days);
  const under0=planDaysUnder(src,days), added={};
  /* What each one would cost, asked of a copy: the minutes are the days' own, warm-up sets included. */
  const cost=(ds,x)=>{const c=copyDays(ds), b=tot(mins(c)), k=planDaysAdd(c,x.k,x.missing,src);return{sets:k,minutes:Math.round(tot(mins(c))-b)}};
  under0.forEach(x=>{if((o.add||[]).indexOf(x.k)<0)return;added[x.k]=cost(days,x);planDaysAdd(days,x.k,x.missing,src)});
  const under=under0.map(x=>Object.assign(x,added[x.k]?{on:true,sets:added[x.k].sets,minutes:added[x.k].minutes}:Object.assign({on:false},cost(days,x))));
  const a=timeDirect(src), b=timeDirect(days);
  const muscles=[...new Set(Object.keys(a).concat(Object.keys(b)))].filter(k=>MUS[k]&&(a[k]||0)!==(b[k]||0)).map(k=>({k,from:a[k]||0,to:b[k]||0}));
  return{m,n:days.length,asked:n,was:src.length,longer,limit,short,cut,muscles,under,
    before:{days:src,minutes:mins(src),sets:sets(src)},after:{days,minutes:mins(days),sets:sets(days)}};
}
function planDaysTake(b,now){
  const m=b.m, t=now||Date.now(), start=planDaysStart(t), old=planDaysWaiting();
  if(planByCoach(m)||!m.active||ST.draft&&start===iso(new Date(t)))return null;
  if(old)planDaysDrop(old.to);                                           // answered twice before Monday: one plan waits
  const x=newMeso({name:m.name,days:b.after.days,weeks:m.weeks,startRIR:m.startRIR,endRIR:m.endRIR,plain:m.plain,start,
    goal:m.goal,kind:m.kind,tpl:m.tpl,focus:m.focus,prio:m.prio,orig:m.orig});
  if(!m.plain&&m.rirs)x.rirs=m.rirs.slice();
  x.active=false;x.run={s:'off',at:t};
  ST.mesos.push(x);
  learnState().dec[PDAYS_KEY]={choice:'take',at:stampAt(),from:m.id,to:x.id,n:b.asked,was:b.was,start,on:false};
  planMove(x,planFolderOf(m));planTagsCopy(m,x);
  const look=planLook(m); if(look.color||look.icon||look.note||look.goal)planLookSet(x,look);
  planDaysDue(t);
  save();
  return x;
}
/* A plan that was never trained leaves nothing behind. */
function planDaysDrop(m){
  if(!m||m.active||ST.sessions.some(s=>s.mesoId===m.id))return;
  const i=ST.mesos.indexOf(m); if(i>=0){ST.mesos.splice(i,1);dropRec('meso',m.id)}
}
/* Its day has come. Everything written here follows from the decision and the sessions, never from the clock of the
   device it runs on, so two devices that both get there write the same. True when it changed something. */
function planDaysDue(now){
  const W=planDaysWaiting(); if(!W||ST.draft||iso(new Date(now||Date.now()))<W.rec.start)return false;
  const {rec,from,to}=W, at=Math.max(rec.at+1,new Date(rec.start+'T00:00:00').getTime());
  if(!to.plain){const w=planDaysWeek(from); to.closed={};for(let i=1;i<w;i++)to.closed[i]=1}
  from.active=false;from.run=Object.assign(runLeft(from,at),{at});if(from.run.date)from.run.date=rec.start;
  to.active=true;to.run={s:'on',at};
  learnState().dec[PDAYS_KEY]=Object.assign({},rec,{on:true,at:rec.at+1});
  return true;
}
/* The old plan back. Before the change it never left; after it the block goes on from the week it stands in now. */
function planDaysUndo(now){
  const r=planDaysRec(); if(!r||ST.draft)return false;
  const from=planDaysMeso(r.from), to=planDaysMeso(r.to); if(!from)return false;
  const at=now||Date.now();
  if(r.on&&to&&to.active){
    if(ST.sessions.some(s=>s.mesoId===to.id)&&!from.plain&&!mesoFinished(to)){
      const w=mesoWeek(to); from.closed=Object.assign({},from.closed);for(let i=1;i<w;i++)from.closed[i]=1;
    }
    to.active=false;to.run=runLeft(to,at);
    from.active=true;from.run={s:'on',at:Math.max(at,(from.run&&from.run.at||0)+1)};
  }
  learnState().dec[PDAYS_KEY]=Object.assign({},r,{choice:'plan',at:Math.max(stampAt(),r.at+1)});
  planDaysDrop(to);
  save();
  return true;
}
