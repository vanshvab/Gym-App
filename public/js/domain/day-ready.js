/* OVERHUMAN — today's load hint from last night's sleep and HRV
   Layer rule: files under domain/ never touch the DOM.

   The logger already has a target for each set (meso.js, suggestLoad:
   {w, reps, rir}). On a day the watch shows the body clearly under its own
   usual, the hint is: the same weight, one rep fewer — one more rep in
   reserve. The load stays because strength does not leave in a night; the
   reserve grows because a short or stressed night lowers how hard a set
   can be pushed and recovered from, and RP's answer to a bad day is to
   ease effort, not to rebuild the plan.

   WHAT COUNTS AS "CLEARLY UNDER" is the one rule every screen uses for a
   night (domain/activities.js, hrvState / sleepState; audit F6, 15 Dec):
     HRV    last night's ln HRV under the mean − 1 SD of the 30 nights before
            (Kiviniemi 2007, Plews 2012; S02);
     sleep  a short night (under 6 h, or 90 min under the person's own
            median; S40), or under 7 h AND under their own mean − 1 SD (S02).
   Each needs at least 14 of the 30 nights before (READ_BASE_MIN): fewer is
   too few to call anything usual, and then nothing is said. (Learning has
   had no off switch since 7 Dec 2026, so nothing here reads one.)

   The numbers behind every hint come back with it, so the logger can say
   why in figures ("HRV 41 ms, your usual 55 ms") instead of asserting it. */

/* Last night against the 30 before it, for one date (the wake-up day,
   which is the date Garmin files a night under). */
function dayReady(date){
  date=date||today();
  const out={date,bad:false,hrv:null,sleep:null};
  const H=hrvState(date), S=sleepState(date);
  if(H&&H.lvl!=='none')out.hrv={v:H.v,n:H.n,mean:Math.round(H.mean),low:H.low,floor:Math.round(H.floor)};
  if(S&&S.lvl!=='none'&&S.mean!=null)out.sleep={v:S.v,n:S.n,mean:Math.round(S.mean),low:S.lvl!=='ok',floor:Math.round(S.floor)};
  out.bad=!!((out.hrv&&out.hrv.low)||(out.sleep&&out.sleep.low));
  return out;
}
/* A set's target on such a day: same weight, one rep fewer, one more in
   reserve. Anything that is not a bad day comes back untouched. */
function readyAdjust(target,r){
  if(!target||!r||!r.bad)return target;
  const reps=+target.reps;
  if(!(reps>1))return target;                    // a single cannot lose a rep
  return Object.assign({},target,{reps:reps-1,rir:(+target.rir||0)+1,ready:r});
}

/* ============================================================
   B. Cardio and the legs (spec docs/redesign/brain-ideas-2026-12-21.md §B;
   Ivan, 21 Dec, variant 1: «Окей, тоді так і робимо»).

   cardio-rest.js (S43) already says which muscles a ride or a run leaves
   recovering and moves the recommended day away from them. Two things were
   missing: the person never saw why the day moved, and when the legs cannot
   be moved (no other day open, or they start the leg day anyway) nothing in
   the session changed. Here: the activity behind the window, with its
   figures, and the lighter-legs offer — on the leg compounds only, the same
   weight, one rep fewer and one more in reserve; sets as planned, so the
   week's volume does not fall (Sporer & Wenger 2003: leg strength is down
   for hours after cardio and back within a day or two; the size of the step
   is night.js's, S17). An offer, never automatic: the answer is the person's
   decision for the day, ST.learn.dec['legs:<date>'] = {choice:'rir'|'plan', at}.
   ============================================================ */
/* One rep and one in reserve: night.js's step (S17). Ones, so the register
   (science-sources) takes no row for them; the window itself is S43's. */
const LEGS_STEP={REPS:1,RIR:1};

/* The cardio that keeps the legs recovering at `now` (ms):
   {act, end, until, h, left, load, muscles} — the activity whose window ends
   last — or null when the legs are free. Read off ST.activities each time. */
function legsCardio(now){
  const t=now||Date.now();
  if(typeof cardioTired!=='function')return null;
  const c=cardioTired(t), legs=CARDIO_REST.LEGS.filter(k=>c[k]);
  if(!legs.length)return null;
  let top=null;legs.forEach(k=>{if(!top||c[k].until>top.until)top=c[k]});
  let act=null,end=null,h=0;
  (Array.isArray(ST.activities)?ST.activities:[]).forEach(a=>{
    if(act||!a||!CARDIO_REST.LEG_TYPES[a.type])return;
    const e=cardioEndMs(a); if(e==null||e>t)return;
    const hh=cardioRestH(a.type,loadOfAct(a).load);
    if(hh&&e+hh*3600e3===top.until){act=a;end=e;h=hh}
  });
  if(!act)return null;
  return{act,end,until:top.until,h,left:(top.until-t)/3600e3,load:top.load,muscles:legs};
}
/* Why the day card says what it says about the legs, or null:
   moved — the next day in plan order trains legs and was passed over for them;
   on    — the recommended day itself trains legs still in their window. */
function legsWhy(m,w,now){
  if(!m||typeof weekRecDay!=='function')return null;
  const L=legsCardio(now); if(!L)return null;
  const r=weekRecDay(m,w,now); if(r.day<0)return null;
  const why=muscleTiredness(now), cl=L.muscles.filter(k=>why[k]==='cardio');
  const moved=r.passed>=0&&r.because.some(k=>cl.indexOf(k)>=0);
  const on=dayMuscles(m,r.day).some(k=>L.muscles.indexOf(k)>=0);
  if(!moved&&!on)return null;
  return Object.assign({moved,on,day:r.day,passed:r.passed,only:moved&&r.because.every(k=>cl.indexOf(k)>=0)},L);
}
/* The lighter-legs offer for one plan day: the leg compound slots with a
   known target, each with the plan's sets, weight and reps and the lighter
   reps; null on a deload week, with the legs free, or with nothing to lighten. */
/* The workout is lighter already, after an illness (domain/ill.js): nothing is taken off twice. */
const illEased=(m,w)=>typeof illLight==='function'&&!!illLight(m,w);
function legsLighter(m,dayIdx,w,now){
  if(!m||!m.days||!m.days[dayIdx]||isDeload(m,w)||illEased(m,w))return null;
  const L=legsCardio(now); if(!L)return null;
  const rows=[];
  m.days[dayIdx].slots.forEach((sl,si)=>{
    const ex=exById(sl.exId);
    if(!ex||ex.t!=='compound'||!ex.pri.some(k=>L.muscles.indexOf(k)>=0))return;
    const sg=suggestLoad(sl.exId,m,w,{dayIdx,lo:sl.repLow,hi:sl.repHigh});
    if(!sg||!(+sg.reps>LEGS_STEP.REPS))return;
    rows.push({si,exId:sl.exId,sets:plannedSets(m,dayIdx,si,w),w:sg.w,reps:+sg.reps,after:+sg.reps-LEGS_STEP.REPS});
  });
  return rows.length?Object.assign({rows},L):null;
}
const legsDecision=date=>learnRead().dec['legs:'+(date||today())]||null;
function legsDecide(choice,date){
  learnState().dec['legs:'+(date||today())]={choice:choice==='rir'?'rir':'plan',at:Date.now()};
}
/* A target one rep lighter with one more in reserve; anything else as it was. */
function legsTarget(tgt){
  if(!tgt||!(+tgt.reps>LEGS_STEP.REPS))return tgt;
  return Object.assign({},tgt,{reps:+tgt.reps-LEGS_STEP.REPS,rir:(+tgt.rir||0)+LEGS_STEP.RIR});
}

/* ============================================================
   C. One budget for today (spec §C; Ivan, 21 Dec, variant 2 with the
   short-night offer folded in).

   One count for the whole body, from the readings every screen already
   judges the same way (S02): last night's HRV low, last night's sleep short
   or under the person's usual, resting heart rate high, and the training
   Load's Form tired on 5 of the last 7 mornings (S07). Each counts only
   with its own baseline; with fewer than 2 such inputs nothing is said.
   The deficit and soreness are shown beside it and never counted: cutting
   sets for the diet alone has no support (dietTraining cites roth2022), and
   soreness and cardio speak for particular muscles, not the whole body.

     points 0   as planned
            1   sets as planned, one more in reserve on the compounds (the
                old dayReady hint, now wired)
            2   one set fewer on each compound movement
            3+  one set fewer on every movement
            2+  also, on the compounds: the same weight, 1 rep fewer and 1 more in
                reserve (Ivan, 24 Dec), never under the program's lowest reps
   never under 1 set a movement, never under the week's MEV of a muscle.
   Our rule, level D: no study validates a composite score (S148). Silent on
   a deload week and while the deload card speaks (deloadSignal). The
   person's answer is ST.learn.dec['budget:<date>'] = {choice:'take'|'plan', pts, at}.
   ============================================================ */
const BUDGET={MIN_IN:2,MAIN:2,ALL:3};                                  // @source S148

/* The whole-body inputs that have a baseline on `date`, each {k, v, usual, low, lvl}.
   With `need`, the Form is not read when the night's three cannot reach
   `need` inputs with it: it walks every day of the Load history (hundreds of
   activities: about 60 ms, 4 times that on a phone, after every save), and
   the answer would be silence either way. */
function budgetInputs(date,need){
  const out=[];
  const H=hrvState(date);
  if(H&&H.lvl!=='none')out.push({k:'hrv',v:H.v,usual:Math.round(H.mean),floor:Math.round(H.floor),low:H.low,lvl:H.lvl});
  const S=sleepState(date);
  if(S&&S.lvl!=='none'&&S.median!=null)out.push({k:'sleep',v:S.v,usual:Math.round(S.median),low:S.lvl!=='ok',short:S.short,lvl:S.lvl});
  const R=rhrState(date);
  if(R&&R.lvl!=='none')out.push({k:'rhr',v:R.v,usual:Math.round(R.mean),low:R.high,lvl:R.lvl});
  if(need&&out.length+1<need)return out;
  if(typeof loadState==='function'){
    const F=loadState(date);
    if(F.formPct!=null){
      const tired=loadWarnings(date).some(x=>x.code==='tired');
      out.push({k:'form',v:Math.round(F.formPct*100),low:tired,lvl:tired?'warn':'ok'});
    }
  }
  return out;
}
/* Which slots lose a set at `pts` points: {si: 1}. A movement keeps at least
   one set and a muscle the week's MEV (the plan's sets for the week). */
function budgetCuts(m,dayIdx,w,pts){
  const out={}; if(pts<BUDGET.MAIN)return out;
  const P=plannedDirect(m,w), used={};
  m.days[dayIdx].slots.forEach((sl,si)=>{
    const ex=exById(sl.exId); if(!ex||!trackHasSets(exTrack(ex)))return;
    if(pts<BUDGET.ALL&&ex.t!=='compound')return;
    if(!(plannedSets(m,dayIdx,si,w)>1))return;
    const pri=exCountsVolume(ex)?ex.pri:[];
    if(pri.some(k=>{const mev=mevFor(k);return mev>0&&(P[k]||0)-(used[k]||0)-1<mev}))return;
    pri.forEach(k=>{used[k]=(used[k]||0)+1});
    out[si]=1;
  });
  return out;
}
/* Today's budget for one plan day, or null when nothing may be said. */
function dayBudget(m,dayIdx,w,now){
  const t=now||Date.now(), date=iso(t);
  if(!m||!m.days||!m.days[dayIdx]||isDeload(m,w)||illEased(m,w))return null;
  if(typeof deloadSignal==='function'&&deloadSignal(m,t))return null;
  const inputs=budgetInputs(date,BUDGET.MIN_IN); if(inputs.length<BUDGET.MIN_IN)return null;
  const low=inputs.filter(x=>x.low), pts=low.length;
  const cut=budgetCuts(m,dayIdx,w,pts);
  let before=0,after=0;
  m.days[dayIdx].slots.forEach((sl,si)=>{const n=plannedSets(m,dayIdx,si,w)||0;before+=n;after+=n-(cut[si]||0)});
  /* Nothing could lose a set (every movement at one set, or a muscle at its
     MEV): the step falls back to the lighter reps rather than to nothing. */
  const any=Object.keys(cut).length>0;
  const mode=!pts?'plan':pts>=BUDGET.MAIN&&any?(pts>=BUDGET.ALL?'all':'main'):'reps';
  /* The short-night offer is the same morning seen through the person's own
     proof (night.js, S17). A flagged night is short sleep AND a low body, two
     points here, so it is only looked for then — its proof reads every session. */
  const sl=inputs.find(x=>x.k==='sleep');
  const night=pts>=BUDGET.MAIN&&sl&&sl.short&&typeof nightOffer==='function'?nightOffer(date,t,false):null;
  return{date,pts,inputs,low:low.map(x=>x.k),mode,cut,sets:{before,after},night};
}
const budgetDecision=date=>learnRead().dec['budget:'+(date||today())]||null;
function budgetDecide(choice,pts,date){
  learnState().dec['budget:'+(date||today())]={choice:choice==='take'?'take':'plan',pts:+pts||0,at:Date.now()};
}

/* The main lifts of a plan day before it is started: how many the step would make lighter, and how many stand at the
   program's lowest reps already. The targets are the ones the logger will show. */
function budgetEaseDay(m,dayIdx,w,pts){
  const out={ease:0,low:0};
  m.days[dayIdx].slots.forEach(sl=>{
    const ex=exById(sl.exId); if(!ex||ex.t!=='compound')return;
    const sg=suggestLoad(sl.exId,m,w,{dayIdx,lo:sl.repLow,hi:sl.repHigh}); if(!sg||!(+sg.reps>0))return;
    out[budgetEases({reps:sg.reps,lo:sl.repLow},pts)?'ease':'low']++;
  });
  return out;
}
/* The same count in a workout that is running. */
function budgetEaseLeft(d,L){
  const open=budgetOwn(d).filter(en=>{const ex=exById(en.exId);return ex&&ex.t==='compound'&&en.tgt&&+en.tgt.reps>0&&!en.tgtPlan&&budgetWork(en).some(s=>!s.done)});
  return{ease:L.take.ease.length,low:open.length-L.take.ease.length};
}

/* What the budget can still change in a workout that is running, or null when nothing is left to change
   (Ivan, 24 Dec: «виконані підходи ніколи не зникають, прибираються лише невиконані робочі, розминкові
   лишаються»). The figures are the workout's own, as it stands now: with nothing ticked they are the plan's. */
const budgetOwn=d=>d.entries.filter(en=>!en.wc&&!en.rec&&en.src!=null);
const budgetWork=en=>en.sets.filter(s=>!s.warm);
function budgetLeft(d,b){
  if(!d||!d.entries||!b||!b.pts)return null;
  const own=budgetOwn(d), cut=[], ease=[]; let before=0;
  own.forEach(en=>{
    const work=budgetWork(en), open=work.filter(s=>!s.done); before+=work.length;
    if(!open.length)return;
    if(b.cut[en.src]&&work.length>1)cut.push({en,set:open[open.length-1]});
    const ex=exById(en.exId);
    if(ex&&ex.t==='compound'&&!en.tgtPlan&&budgetEases(en.tgt,b.pts))ease.push(en);
  });
  if(!cut.length&&!ease.length)return null;
  /* Every cut set is done already and only the reps are left to ease: the step is the lighter reps. */
  return Object.assign({},b,{mode:cut.length?b.mode:'reps',sets:{before,after:before-cut.length},take:{cut,ease},begun:own.some(en=>en.sets.some(s=>s.done))});
}
/* Can this target lose a rep: from 2 signals up it never goes under the lowest reps the program asks for. */
const budgetEases=(tgt,pts)=>legsTarget(tgt)!==tgt&&!(pts>=BUDGET.MAIN&&+tgt.lo>0&&+tgt.reps-LEGS_STEP.REPS<+tgt.lo);
/* The movements the app itself made lighter that day, marked as the workout is saved (meso.js commitSession): `lite` on
   the entry. All three offers count: today's budget, the lighter legs after cardio, the lighter day after a short night
   (Ivan, 24 Dec: «щоб порада застосунку ніде не читалась як спад сили»). Each keeps the plan's own target on the entry
   while it stands (`tgtPlan`; Undo and a swap empty it). The reps were fewer because the app asked, so no reader takes
   them for lost strength (trend, deload signal, volume verdict, night proof) or for a reason to lower the weight
   (planLoad). Workouts saved before 24 Dec carry no mark and are read as they always were. */
function markLite(d){
  ((d&&d.entries)||[]).forEach(en=>{if(d.easy&&!en.wc)en.lite=2;else if(en.tgtPlan&&!en.wc)en.lite=true});
}
/* One rep fewer, one more in reserve; the plan's target stays on the entry. True when it changed. */
function budgetEase(en){
  const a=legsTarget(en.tgt); if(a===en.tgt)return false;
  en.tgtPlan=en.tgtPlan||Object.assign({},en.tgt); en.tgt=a;
  return true;
}
/* The answer put into the workout. What it took is kept on the draft (`off`: the set and where it stood;
   `eased`: the movements), so one tap gives it back exactly as it was. */
function budgetApply(d,b,B){
  const off=[], eased=[], L=B.choice==='take'?budgetLeft(d,b):null;
  if(L){
    L.take.ease.forEach(en=>{if(budgetEase(en))eased.push({src:en.src,exId:en.exId})});
    L.take.cut.forEach(c=>{
      const at=c.en.sets.lastIndexOf(c.set), P=d.plan&&d.plan[c.en.src];
      c.en.sets.splice(at,1);
      off.push({src:c.en.src,exId:c.en.exId,at,set:c.set,rec:!!(P&&P.rec)});
      if(P)P.rec=true;
    });
  }
  d.budget={choice:B.choice,pts:b.pts,at:B.at,off,eased};
  /* The night's offer was answered here: the logger does not ask again. */
  if(b.night&&!d.night){
    const n=b.night.night;
    d.night={k:B.choice==='take'?'budget':'plan',at:B.at,sleep:n.sleep.v,hrv:n.hrv?n.hrv.v:null,rhr:n.rhr?n.rhr.v:null,drop:b.night.proof.drop};
  }
}
/* Undo: the sets go back where they stood and the targets are the plan's again. A movement swapped since
   gets its set back empty and keeps its own target. Everything ticked meanwhile stays. */
function budgetUndo(d){
  const B=d&&d.budget; if(!B||B.choice!=='take')return false;
  const at=Date.now(), of=src=>d.entries.find(en=>en.src===src&&!en.wc);
  (B.off||[]).forEach(o=>{
    const en=of(o.src); if(!en)return;
    en.sets.splice(Math.min(o.at,en.sets.length),0,en.exId===o.exId?o.set:Object.assign({},o.set,{w:'',reps:''}));
    if(d.plan&&d.plan[o.src])d.plan[o.src].rec=!!o.rec;
  });
  (B.eased||[]).forEach(o=>{const en=of(o.src);if(en&&en.exId===o.exId&&en.tgtPlan){en.tgt=en.tgtPlan;en.tgtPlan=null}});
  d.budget={choice:'plan',pts:B.pts,at,off:[],eased:[]};
  if(d.night&&d.night.k==='budget')d.night=Object.assign({},d.night,{k:'plan',at});
  budgetDecide('plan',B.pts,d.date);
  return true;
}
/* The movements of the day whose own floor is above the week's RIR (catalogue `rirMin`, targetRIR): the week
   says RIR 0 and the bench still says RIR 1. {week, rir, ids} or null. */
function dayRirFloor(m,dayIdx,w){
  if(!m||!m.days||!m.days[dayIdx]||isDeload(m,w))return null;
  const week=rirFor(m,w), ids=m.days[dayIdx].slots.map(sl=>sl.exId).filter(id=>targetRIR(m,w,id)>week);
  return ids.length?{week,rir:targetRIR(m,w,ids[0]),ids}:null;
}

/* The day's answers, put into a workout as it begins (ui beginDay, after the
   plan snapshot): the lighter legs, and the budget's step. A set taken off
   by the budget is for today only, so the snapshot marks it as the recovery
   session is marked — never written back into the plan (session.js). The
   targets the plan had stay on the entry (tgtPlan), as the night offer keeps
   them. Returns whether anything changed. */
function dayBrainApply(d,m){
  if(!d||!m||!d.entries)return false;
  let changed=false;
  const own=d.entries.filter(en=>!en.wc&&!en.rec&&en.src!=null);
  const ease=en=>{if(budgetEase(en))changed=true};
  const L=legsDecision(d.date);
  if(L&&L.choice==='rir'){
    const o=legsLighter(m,d.dayIdx,d.week);
    if(o){const si={};o.rows.forEach(r=>{si[r.si]=1});own.forEach(en=>{if(si[en.src])ease(en)})}
    d.legs={k:'rir',at:L.at};changed=true;
  }else if(L)d.legs={k:'plan',at:L.at};
  const B=budgetDecision(d.date), b=B?dayBudget(m,d.dayIdx,d.week):null;
  if(B&&b){budgetApply(d,b,B);changed=true}
  return changed;
}
