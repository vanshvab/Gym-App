/* OVERHUMAN — priority muscles on a plan the person already has
   Ivan, 21 Dec: «немає такої опції, що обрати пріоритетні м'язи, а інші отримати
   на мейнтенанс». 22 Dec: variant 1 of the pictures, his choice.
   Layer rule: files under domain/ and core/ never touch the DOM.

   One to three muscles grow, the rest are held. The method is the one the
   library's focus is written by (programs.js, FOCUS: RP specialization), applied
   to the person's own days instead of a library week:

     a priority muscle   goes to the week-1 sets its focus is written with on that
                         many days; a muscle with no focus of its own goes to the
                         middle between its MEV and its MAV. Always inside MEV..MAV;
                         one already above that is left where it is, up to its MRV
     every other muscle  goes down to the sets the focus programs hold it at
                         (SPEC_BASE), or to its MV (never under two sets) where
                         they have none. One under its MV comes up to it. A muscle
                         RP publishes no landmarks for (prov) is not touched, and
                         a muscle the plan does not train stays untrained

   What the plan loses and gains, in this order:
     1. sets come off the held muscles. No movement of the person's is ever
        taken out: a slot goes down to two sets, then to one;
     2. sets go on the priority muscle's own movements, up to PRIO_SLOT each;
     3. only then a movement is added, on a day with room, one this gym and this
        body allow. It is marked (`pa`), so it is the first to go when the muscle
        is a priority no more.
   Limits: 25 sets a session and 12 per muscle in one (rebuild.js, meso.js), and
   the week no heavier than it was or than the library's week for as many days —
   a priority works because the rest gets lighter, not on top of it.

   What is stored on the plan (m.prio, or prio of the plan being built):
     v    the muscles chosen; [] is "none", an answer like any other
     at   when it was chosen, so the newer answer wins between two devices
     was  the sets each muscle had before the first priority, to go back to
     w    on a running plan, the week it was applied in
   Each day it was applied to carries the same moment (`pr`). A day's movements
   merge as one answer, apart from `prio`: a device that kept its own days and
   took the other's choice would name muscles its days do not follow. Days without
   the mark get the choice applied where the state arrives (prioSettle).      */
const PRIO_MAX=3;               // @source S210
const PRIO_SLOT=5;              // @source S211 — sets a movement is raised to before another one is added
const PRIO_NEW=2;               // @source S211 — sets a movement added here starts with

/* A slot that counts as sets for a muscle: not a warm-up, not cardio. */
function prioEx(s){const e=exById(s.exId);return e&&e.pri&&e.pri.length&&exCountsVolume(e)&&trackHasSets(exTrack(e))?e:null}
const prioZones=e=>[...new Set(e.pri.map(musZone))];
/* Direct sets a week per muscle, and the week's sets in all. */
function prioCount(days){
  const by={};let all=0;
  days.forEach(d=>d.slots.forEach(s=>{const e=prioEx(s);if(!e)return;const n=s.sets||0;all+=n;
    prioZones(e).forEach(k=>by[k]=(by[k]||0)+n)}));
  return{by,all};
}
const prioZoneOf=k=>FOCUS[draftFocus(k)]||null;
const prioRoles=(rows,k)=>sum(rows.filter(r=>{const x=roleMuscle(r[0]);return x&&musZone(x)===k}).map(r=>r[1]));
/* The muscles that can be chosen: those the library writes a focus for, and any
   other with landmarks of its own that the plan trains. */
function prioCan(k,n){const L=MUS[k];return !!L&&musZone(k)===k&&(!!prioZoneOf(k)||(!L.prov&&(!L.opt||n>0)))}
/* What the lifter's own blocks showed comes before the textbook (learn-obs.js): lm()
   carries the learned MRV and the MAV under it, and an accepted starting volume moves
   both tables. The library starts chest at 8 and its focus at 14, six more; someone
   whose accepted start is 6 gets 12, and one whose start is 10 gets 16. The number of
   sets the start is above or under the library's ordinary week for the same base. */
const PRIO_BASE={};
function prioShift(k,per){
  const v=typeof learnedStart==='function'?learnedStart(k):null; if(v==null)return 0;
  const b=focusBase(per);
  if(!PRIO_BASE[b])PRIO_BASE[b]=prioCount(programDays(b,null)).by;
  return v-(PRIO_BASE[b][k]||MUS[k].mev);
}
/* Week-1 sets for a priority muscle on `per` days, inside its growth zone and never
   under the start the lifter accepted for an ordinary block. */
function prioTarget(k,per){
  const L=lm(k), F=prioZoneOf(k), days=F?F.on[focusBase(per)]:[];
  const n=sum(days.map(d=>prioRoles((d.first||[]).concat(d.last||[]),k)));
  const v=typeof learnedStart==='function'?learnedStart(k):null;
  return clamp(Math.max((n||Math.round((L.mev+L.mav)/2))+prioShift(k,per),v||0),L.mev,L.mav);
}
/* Where a muscle is held on `per` days, from the sets it has now. */
function prioHold(k,per,now){
  const L=lm(k); if(!L||L.prov||!(now>0))return now||0;
  const b=sum(SPEC_BASE[focusBase(per)].map(d=>prioRoles(d.slice(1),k)))||Math.max(L.mv,2);
  /* Moved by what was learned, but not under MV, nor up to a dose it would grow on. */
  const top=clamp(b+prioShift(k,per),Math.min(b,Math.max(L.mv,2)),Math.max(b,L.mev));
  return now>top?top:Math.max(now,Math.min(L.mv,L.mev));
}
/* The library's week for as many days, in sets: what no priority costs. */
const PRIO_WEEK={};
function prioWeek(per){
  if(!PRIO_WEEK[per])PRIO_WEEK[per]=prioCount(programPlan(focusBase(per),null,per).days).all;
  return PRIO_WEEK[per];
}
/* A movement to add for muscle k: the library's own for it first, then the
   catalogue's (draft.js draftPoolOf); one not in the week yet, else one not on
   that day. Only movements that train nothing else directly. */
function prioMove(k,days,di){
  const F=prioZoneOf(k), roles=[];
  if(F)Object.keys(F.on).forEach(b=>F.on[b].forEach(d=>(d.first||[]).concat(d.last||[]).forEach(r=>{if(roles.indexOf(r[0])<0)roles.push(r[0])})));
  const ids=[];
  roles.forEach(r=>(ROLE[r]||[]).forEach(n=>{const e=exByName(n);if(e)ids.push(e.id)}));
  draftPoolOf(k).forEach(id=>ids.push(id));
  const ok=ids.filter(id=>{const e=prioEx({exId:id});return e&&!exBlocked(id)&&prioZones(e).join()===k});
  const day=days[di].slots.map(s=>s.exId), week=[].concat.apply([],days.map(d=>d.slots.map(s=>s.exId)));
  return ok.find(id=>week.indexOf(id)<0)||ok.find(id=>day.indexOf(id)<0)||null;
}

/* The plan with priorities v. `prev` is what is stored on it now (prio) or null.
   Pure: days in, a new copy of the days out, and the account of it:
     {days, now, after, total:[now, after], ok, why, off, was}
   o.max: more than PRIO_MAX muscles (onboarding's two zones); o.mins: minutes a
   session, with o.scale (session-time.js); o.only: the muscles to move, exactly.
   ok is false when a chosen muscle cannot get to a dose it grows on; `off` names
   the muscle and `why` says what stopped it: 'days' (no room in these days) or
   'gym' (nothing to train it with). now and after are counted off the days
   themselves, so what is shown is what the plan holds.                        */
function planPrio(daysIn,v,prev,o){
  const days=(daysIn||[]).map(d=>Object.assign({},d,{slots:d.slots.map(s=>Object.assign({},s))}));
  const live=days.filter(d=>d.slots.some(prioEx)), per=clamp(live.length,REBUILD_MIN,REBUILD_MAX);
  const c0=prioCount(days), had=prev&&Array.isArray(prev.v)&&prev.v.length?prev:null;
  const cap=Math.max(PRIO_MAX,o&&o.max||0,prev&&Array.isArray(prev.v)?prev.v.length:0);
  const chosen=(v||[]).filter((k,i)=>MUS[k]&&v.indexOf(k)===i).slice(0,cap), back=!chosen.length;
  const was=Object.assign({},c0.by,had&&had.was||{});
  /* None before is a number too: a muscle that grew from nothing goes back to it. */
  (had?had.v:chosen).forEach(k=>{if(!(had?had.was&&had.was[k]>0:c0.by[k]>0))was[k]=0});
  const out={days,now:c0.by,total:[c0.all,c0.all],after:c0.by,ok:true,why:'',off:'',was:was};
  if(back&&!had)return out;
  if(!live.length){out.ok=false;out.why='days';out.off=chosen[0]||'';return out}

  const only=o&&o.only||null;
  const goal={}, N=()=>prioCount(days).by;
  Object.keys(was).forEach(k=>{if(!MUS[k])return;const n=c0.by[k]||0;
    /* Back to none: the ones that grew come down, the held ones up; sets added by hand since stay. */
    goal[k]=back?(had.v.indexOf(k)>=0?was[k]:Math.max(n,was[k])):prioHold(k,per,n)});
  chosen.forEach(k=>{const n=c0.by[k]||0;goal[k]=n>prioTarget(k,per)&&!only?Math.min(n,lm(k).mrv):prioTarget(k,per)});
  /* A muscle that stops being a priority and had no sets before goes back to none. */
  if(had)had.v.forEach(k=>{if(chosen.indexOf(k)<0&&MUS[k]&&!was[k])goal[k]=0});

  if(only)Object.keys(goal).forEach(k=>{if(only.indexOf(k)<0)delete goal[k]});

  const slots=()=>{const a=[];days.forEach((d,di)=>d.slots.forEach((s,si)=>{const e=prioEx(s);if(e)a.push({s,di,si,z:prioZones(e)})}));return a};
  const dayAll=di=>sum(days[di].slots.map(s=>prioEx(s)?s.sets||0:0));
  const dayMus=(di,k)=>sum(slots().filter(x=>x.di===di&&x.z.indexOf(k)>=0).map(x=>x.s.sets||0));
  /* Down: one set at a time off the fullest slot of the muscle, a movement this
     file added first (and out of the day at zero), the person's own to two sets
     and then to one. Never under another muscle's goal. */
  Object.keys(goal).forEach(k=>{
    for(let g=0;g<200;g++){
      const n=N(); if(!((n[k]||0)>goal[k]))break;
      const c=slots().filter(x=>x.z.indexOf(k)>=0&&x.s.sets>(x.s.pa?0:1)&&x.z.every(j=>j===k||goal[j]==null||MUS[j].prov||(n[j]||0)>goal[j]));
      if(!c.length)break;
      const low=x=>x.s.pa?0:x.s.sets>2?1:2;
      c.sort((a,b)=>(low(a)-low(b))||(b.s.sets-a.s.sets)||(dayAll(b.di)-dayAll(a.di))||(b.di-a.di)||(b.si-a.si));
      c[0].s.sets--;
      if(!c[0].s.sets)days[c[0].di].slots.splice(c[0].si,1);
    }
  });
  /* Up: the priorities before a held muscle that is under its hold, and of them
     the one furthest from its goal first, so two share the room there is. */
  /* Inside the person's minutes, when they gave any (session-time.js). */
  const long=(di,s,n)=>!(o&&o.mins>0)||dayMinutes(days[di],o.scale)+n*timeSetMin(s)*(o.scale||1)<=o.mins+1e-9;
  const isP=k=>chosen.indexOf(k)>=0?1:0;
  const top=back?SLOT_MAX:PRIO_SLOT, week=back?Infinity:Math.max(c0.all,prioWeek(per)), full={}, dry={};
  for(let g=0;g<400;g++){
    const n=N(), miss=k=>(goal[k]-(n[k]||0))/goal[k];
    const k=Object.keys(goal).filter(x=>!full[x]&&goal[x]>(n[x]||0)).sort((a,b)=>(isP(b)-isP(a))||(miss(b)-miss(a))||(a<b?-1:1))[0];
    if(!k)break;
    const room=prioCount(days).all<week;
    const fits=(x,j)=>dayMus(x.di,j)<MUSCLE_DAY_MAX&&(j===k||(n[j]||0)<(chosen.indexOf(j)>=0||MUS[j]&&MUS[j].prov?lm(j).mrv:goal[j]||0));
    const c=room?slots().filter(x=>x.z.indexOf(k)>=0&&x.s.sets<top&&dayAll(x.di)<SESSION_SETS&&long(x.di,x.s,1)&&x.z.every(j=>fits(x,j))):[];
    if(c.length){
      c.sort((a,b)=>(a.s.sets-b.s.sets)||(dayMus(a.di,k)-dayMus(b.di,k))||(dayAll(a.di)-dayAll(b.di))||(a.di-b.di)||(a.si-b.si));
      c[0].s.sets++;continue;
    }
    if(chosen.indexOf(k)<0||goal[k]-(n[k]||0)<PRIO_NEW||prioCount(days).all+PRIO_NEW>week){full[k]=1;continue}
    const at=days.map((d,di)=>di).filter(di=>live.indexOf(days[di])>=0&&dayAll(di)+PRIO_NEW<=SESSION_SETS&&dayMus(di,k)+PRIO_NEW<=MUSCLE_DAY_MAX)
      .sort((a,b)=>(dayMus(a,k)-dayMus(b,k))||(dayAll(a)-dayAll(b))||(a-b));
    const di=at.find(d=>{const x=prioMove(k,days,d);return x&&long(d,{exId:x},PRIO_NEW)});
    if(di==null){full[k]=1;if(at.length)dry[k]=1;continue}
    const id=prioMove(k,days,di), rr=repRange(exById(id));
    days[di].slots.push({exId:id,sets:PRIO_NEW,repLow:rr[0],repHigh:rr[1],pa:1});
  }
  const c1=prioCount(days);
  out.after=c1.by;out.total=[c0.all,c1.all];
  /* Growing means a dose it grows on (MEV, and never under FRAC_MIN) and more
     than it had, unless it was already there. */
  const bad=chosen.filter(k=>goal[k]!=null).find(k=>{const a=c1.by[k]||0;return a<Math.min(goal[k],Math.max(lm(k).mev,FRAC_MIN))||(a<goal[k]&&a<=(c0.by[k]||0))});
  if(bad){out.ok=false;out.off=bad;out.why=dry[bad]?'gym':'days'}
  return out;
}
/* What stops muscle k from joining `v`: '' (nothing), 'max', 'days' or 'gym'. */
function prioWhyNot(days,v,k,prev){
  if(v.indexOf(k)>=0)return'';
  if(v.length>=PRIO_MAX)return'max';
  const r=planPrio(days,v.concat([k]),prev);
  return r.ok?'':r.why;
}
/* The choice stored on a plan or a draft; [] when none was ever made. */
const prioOf=o=>o&&o.prio&&Array.isArray(o.prio.v)?o.prio.v.filter(k=>MUS[k]):[];
const prioSame=(a,b)=>a.length===b.length&&a.every(k=>b.indexOf(k)>=0);

/* ---------- on a plan that is running ----------
   The week it is applied from is the week the person is in; from a deload, the
   last working week, which is what the plan starts from next. */
const prioFrom=m=>clamp(mesoWeek(m),1,m.weeks);
function prioDays(m){
  const w=prioFrom(m);
  return m.days.map((d,di)=>({name:d.name,slots:d.slots.map((sl,si)=>({exId:sl.exId,sets:plannedSets(m,di,si,w),
    repLow:sl.repLow,repHigh:sl.repHigh,pa:sl.pa?1:0,i:si}))}));
}
/* Write a worked-out week into the plan the way the editor writes a hand edit
   (meso.js setPlannedFrom): from this week on, earlier weeks and logged sessions
   as they were. The deload follows a changed slot at half its sets, as in newMeso. */
function prioWrite(m,r){
  const w=prioFrom(m);
  r.days.forEach((d,di)=>{
    const old=m.days[di].slots, keep=[];
    d.slots.forEach(s=>{
      if(s.i==null){const sl=planNewSlot(m,s.exId,{sets:s.sets,repLow:s.repLow,repHigh:s.repHigh});
        sl.ws=sl.ws.map((n,i)=>i+1<w?0:s.sets);sl.dl=Math.max(1,Math.floor(s.sets/2));sl.pa=1;keep.push(sl);return}
      const sl=old[s.i]; keep.push(sl);
      if(s.sets===plannedSets(m,di,s.i,w))return;
      for(let i=w;i<=sl.ws.length&&i<=m.weeks;i++)sl.ws[i-1]=s.sets;
      sl.dl=Math.max(1,Math.floor(s.sets/2));
    });
    m.days[di].slots=keep;
  });
}
const prioMark=(m,at)=>m.days.forEach(d=>{d.pr=at});
/* What an undone choice says to go back to. With none before it, the sets as they
   were: another device whose days already follow the undone choice needs them. */
const prioBefore=(o,r)=>prioOf(o).length?o.prio.was||{}:r.was;
/* Change the plan. One step, one save. Returns what was there, for Undo. */
function prioApply(m,v){
  const r=planPrio(prioDays(m),v,m.prio); if(!r.ok)return null;
  const was={days:JSON.stringify(m.days),v:prioOf(m),was:prioBefore(m,r),w:m.prio&&m.prio.w||1};
  prioWrite(m,r);
  m.prio={v:v.slice(),at:stampAt(),was:r.was,w:prioFrom(m)};
  prioMark(m,m.prio.at);
  save();
  was.now=JSON.stringify(m.days);
  return was;
}
/* Put it back, unless the plan has been edited since. The choice goes back as a
   new answer, or the other device's copy of the one undone would win. */
function prioUndo(m,was){
  if(!m||!was||JSON.stringify(m.days)!==was.now)return false;
  m.days=JSON.parse(was.days);
  m.prio={v:was.v,at:stampAt(),was:was.was,w:was.w};
  prioMark(m,m.prio.at);
  return save();
}
/* Where a state arrives (normalizePlans): days that did not come with their
   choice get it. Days added by hand since carry no mark, so one marked day is
   enough. Returns true when it changed the plan. */
function prioSettle(m){
  if(!m||!m.prio||!Array.isArray(m.prio.v)||!(m.prio.at>0)||!Array.isArray(m.days)||m.days.some(d=>d.pr===m.prio.at))return false;
  /* What this copy's days followed until now is not known, so `was` alone says
     what to go back to. */
  const r=planPrio(prioDays(m),m.prio.v,{v:Object.keys(m.prio.was||{}),was:m.prio.was||{}});
  if(r.ok)prioWrite(m,r);
  prioMark(m,m.prio.at);
  return true;
}

/* ---------- the plan first shown to a new person ----------
   Onboarding asks for one or two zones (FOCUS). One zone is the library's own focus week.
   Two are the ordinary week of the same program taken through planPrio: every muscle of
   both zones grows, the rest are held, inside the minutes given. Either way the result
   is judged off the days that would start, against the same program with no zone:
   every zone must get more sets than it would without being picked, and in a pair each
   muscle a dose it grows on. {ok, why:'mins'|'days', days, name, focus, prio} */
const prioZoneMus=zs=>[...new Set([].concat.apply([],zs.map(z=>FOCUS[z].mus)))];
function prioProgram(id,zones,per,mins){
  const zs=(zones||[]).filter(z=>FOCUS[z]), fit=(days,m)=>programFit(fixPlan(days).days,m).days;
  const out={ok:true,why:'',days:null,name:programName(id,zs[0]||null)+zs.slice(1).map(z=>' + '+FOCUS[z].n).join(''),focus:null,prio:null};
  if(zs.length<2)out.focus=progSource(id,zs[0]||null,per).focus;
  const one=zs.length<2, v=prioZoneMus(zs);
  const make=m=>one?{ok:true,days:fit(prioFresh(programDays(id,zs[0]||null,per),{v,at:0,was:{}}),m)}
    :(r=>({ok:r.ok,days:fit(r.days,m)}))(planPrio(fixPlan(programDays(id,null,per)).days,v,null,{max:v.length,mins:m,scale:timeScale(ST.sessions).scale}));
  const r=make(mins||0); out.days=r.days;
  if(!zs.length)return out;
  const judge=(r,m)=>{
    const was=prioCount(fit(programDays(id,null,per),m)).by, now=prioCount(r.days).by;
    return{was,ok:r.ok&&zs.every(z=>sum(FOCUS[z].mus.map(k=>(now[k]||0)-(was[k]||0)))>0)&&
      (one||v.every(k=>(now[k]||0)>=Math.max(lm(k).mev,FRAC_MIN)))};
  };
  const j=judge(r,mins||0); out.ok=j.ok;
  if(!j.ok){out.why=mins>0&&judge(make(0),0).ok?'mins':'days';return out}
  v.forEach(k=>{if(!j.was[k])j.was[k]=0});
  out.prio={v,at:stampAt(),was:j.was,w:1};
  return out;
}
/* ---------- how long a session gets ----------
   The most minutes any one day grows by, on the app's one time model (session-time.js),
   tuned to the person's own sessions. 0 when no day gets longer. */
function prioLonger(before,after){
  const sc=timeScale(ST.sessions).scale;
  return Math.max(0,Math.round(Math.max.apply(null,[0].concat(after.map((d,i)=>before[i]?dayMinutes(d,sc)-dayMinutes(before[i],sc):0)))));
}
