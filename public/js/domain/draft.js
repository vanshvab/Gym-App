/* OVERHUMAN — a block drafted for the lifter
   Layer rule: files under domain/ and core/ never touch the DOM.

   The lifter answers six things — goal, days a week, minutes a session,
   level, up to two muscles to bring up, and (from the profile) the gym they
   train in. Out comes a draft that opens in the plan builder, where every
   day, movement and set can be changed before anything is started.

   Two ways to a draft, one judge for both:

   draftRule(inp)      no AI: the library week for that many days (with a
                       focus on the priority muscle when there is one, the
                       RP specialization — programs.js), laid out over the
                       days asked for (rebuild.js), its movements swapped to
                       what this gym has (avoid.js).
   draftPool(inp)      what an AI may choose from: per muscle, a few
                       catalogue movements this gym and this body allow.
   draftCheck(days,inp)
                       the rules over any draft, the AI's or their own:
         movements     only from the catalogue (or the lifter's own), only
                       ones not blocked — a blocked one is swapped, a
                       made-up one dropped; no movement twice in a day
         sets, reps    1–6 sets a slot in week 1, reps 4–30, low ≤ high
         days          exactly the number asked (rebuilt when not)
         volume        each muscle's direct sets in week 1 between its MEV
                       and its ceiling — MRV, or MAV on a cut, where recovery
                       is worse; sets added to its own slots or taken away
         time          no session above what the minutes hold, by the app's one
                       time model (session-time.js); a muscle left under its
                       MEV by the time is named with its numbers
         frequency     a muscle trained once a week is said, not hidden
       and returns the fixed days with every fix written down.
   The block itself — four weeks of accumulation, sets rising week to week,
   RIR from 3 to 0 (1 for a beginner), then a deload — is the engine's
   (meso.js): the draft is the week it starts from.                         */

const DRAFT_DAYS=[2,3,4,5,6];
const DRAFT_MIN=[45,60,75,90];
const DRAFT_LEVEL=['new','mid','adv'];
const DRAFT_GOAL=['bulk','cut','maintain'];
const DRAFT_SLOT=[1,6];
const DRAFT_REPS=[4,30];
const DRAFT_WEEKS=4;              // accumulation weeks; the deload is the fifth

function draftInputs(){
  const g=ST.profile.goal;
  return{goal:DRAFT_GOAL.indexOf(g)>=0?g:'bulk',days:4,min:60,level:'mid',prio:[]};
}
/* The focus program that brings up muscle k, if the library has one. */
function draftFocus(k){
  return Object.keys(FOCUS).find(f=>FOCUS[f].mus.indexOf(musZone(k))>=0)||null;
}

/* ---------- no AI: the library, fitted ---------- */
function draftRule(inp){
  const f=inp.prio&&inp.prio.length?draftFocus(inp.prio[0]):null;
  const days=f?programDays('uls',f,inp.days):programDays(focusBase(inp.days),null,inp.days);
  return draftCheck(days,inp,{src:'rule'});
}

/* ---------- what an AI may choose from ---------- */
function draftPoolOf(k){
  const use=typeof exUsage==='function'?exUsage():{};
  const c=CAT.filter(e=>e.pri&&e.pri[0]===k&&!exBlocked(e.id)&&!e.varOf&&exCountsVolume(e)&&exTrack(e)!=='time')
    .sort((a,b)=>(use[b.id]||0)-(use[a.id]||0)||(a.t===b.t?0:a.t==='compound'?-1:1));
  const pick=[], take=t=>{const x=c.find(e=>e.t===t&&pick.indexOf(e.id)<0);if(x)pick.push(x.id)};
  take('compound');take('compound');take('isolation');take('isolation');
  return pick;
}
function draftPool(inp){
  const out={};
  Object.keys(MUS).forEach(k=>{
    const L=lm(k); if(!L)return;
    const pick=draftPoolOf(k);
    if(pick.length)out[k]={ex:pick,mev:L.mev,mrv:L.mrv,mav:L.mav,opt:!!L.opt};
  });
  return out;
}
/* The question as the Worker is asked it: choices and landmarks, nothing
   a person typed. */
function draftRequest(inp,lang){
  return{lang:lang==='en'?'en':'uk',goal:inp.goal,days:inp.days,min:inp.min,level:inp.level,
    prio:(inp.prio||[]).slice(0,2),pool:draftPool(inp)};
}

/* ---------- the judge ---------- */
function draftCeil(L,goal){return goal==='cut'?Math.min(L.mav,L.mrv):L.mrv}
function draftDirect(days){
  const o={};
  days.forEach(d=>d.slots.forEach(s=>{const e=exById(s.exId);if(e)e.pri.forEach(k=>o[k]=(o[k]||0)+(s.sets||0))}));
  return o;
}
function draftCheck(daysIn,inp,o){
  o=o||{};
  const flags=[], say=(t,v,mus)=>flags.push({t,v:v==null?'':String(v),mus:mus||null});
  let days=(daysIn||[]).map((d,i)=>({name:String(d.name||'').slice(0,40)||('День '+(i+1)),
    slots:(d.slots||[]).map(s=>Object.assign({},s))}));

  /* Movements: real ones, allowed ones, once a day. */
  let dropped=0, swapped=0, dup=0;
  days.forEach(d=>{
    const seen={};
    d.slots=d.slots.filter(s=>{
      if(!exById(s.exId)){dropped++;return false}
      if(exBlocked(s.exId)){
        const alt=subFor(s.exId,d.slots.map(x=>x.exId));
        if(!alt){dropped++;return false}
        s.exId=alt;finisherSwapped(s);swapped++;
        if(s.startW)s.startW=0;           /* the starting weight was the old movement's */
      }
      if(seen[s.exId]){dup++;return false}
      seen[s.exId]=1;return true;
    });
  });
  if(dropped)say('Прибрано вправ, яких немає в каталозі або в твоєму залі',dropped);
  if(swapped)say('Замінено вправ під твій зал і стан',swapped);
  if(dup)say('Прибрано повтори вправи в одному дні',dup);
  days=days.filter(d=>d.slots.length);
  if(!days.length)return{days:[],flags:flags.concat([{t:'Чернетка порожня',v:'',mus:null}]),vol:{},src:o.src||''};

  /* Sets and reps inside what a week-one slot can be. */
  let clamped=0;
  days.forEach(d=>d.slots.forEach(s=>{
    const n=clamp(Math.round(+s.sets)||3,DRAFT_SLOT[0],DRAFT_SLOT[1]);
    const rr=repRange(exById(s.exId));
    let lo=Math.round(+s.repLow)||rr[0], hi=Math.round(+s.repHigh)||rr[1];
    lo=clamp(lo,DRAFT_REPS[0],DRAFT_REPS[1]); hi=clamp(hi,lo,DRAFT_REPS[1]);
    if(n!==+s.sets||lo!==+s.repLow||hi!==+s.repHigh)clamped++;
    s.sets=n;s.repLow=lo;s.repHigh=hi;
  }));
  if(clamped&&o.src!=='rule')say('Виправлено сети чи повтори поза межами',clamped);

  /* The days asked for. */
  if(days.length!==inp.days){
    const was=days.length;
    days=rebuildDays(days,inp.days).days;
    say('Перебудовано під кількість днів',was+' → '+days.length);
  }

  /* Volume, muscle by muscle, against MEV and the ceiling. With a priority
     the week is RP's specialization: the chosen zone between MEV and MAV and
     everything else held at maintenance (programs.js, FOCUS) — so outside the
     zone the floor is MV, not MEV. Raising the rest to MEV undid the method
     and then cost the zone its sets to the clock (algorithm audit A1, P1-2).
     One zone at a time is written (two are T46): a second priority outside
     the first's zone is said, not dropped in silence (P1-3). */
  const raise=[], cut=[], none=[], maint=[];
  const prio=(inp.prio||[]).filter(k=>MUS[k]), fz=prio.length?FOCUS[draftFocus(prio[0])]:null, zone=fz?fz.mus:[];
  const muscles=Object.keys(MUS).filter(k=>{const L=lm(k);return L&&!L.opt&&L.mev>0});
  const slotsOf=k=>{const a=[];days.forEach(d=>d.slots.forEach(s=>{const e=exById(s.exId);if(e&&e.pri.indexOf(k)>=0)a.push(s)}));return a};
  muscles.forEach(k=>{
    const L=lm(k), top=draftCeil(L,inp.goal), my=slotsOf(k);
    const held=!!fz&&zone.indexOf(k)<0, floor=held?Math.min(L.mev,L.mv):L.mev;
    let n=draftDirect(days)[k]||0;
    if(!my.length){if(!n)none.push(k);return}
    let guard=60;
    if(held&&n<L.mev)maint.push(k);
    while(n<floor&&guard--){
      const s=my.filter(x=>x.sets<DRAFT_SLOT[1]).sort((a,b)=>a.sets-b.sets)[0]; if(!s)break;
      s.sets++;n++; if(raise.indexOf(k)<0)raise.push(k);
    }
    while(n>top&&guard--){
      const s=my.filter(x=>x.sets>DRAFT_SLOT[0]).sort((a,b)=>b.sets-a.sets)[0]; if(!s)break;
      s.sets--;n--; if(cut.indexOf(k)<0)cut.push(k);
    }
  });
  if(raise.length)say('Додано сетів до MEV',raise.length,raise);
  if(cut.length)say(inp.goal==='cut'?'Забрано сетів понад MAV — на сушці відновлення гірше':'Забрано сетів понад MRV',cut.length,cut);
  if(none.length)say('Без прямих сетів',none.length,none);
  if(maint.length)flags.push({t:'',key:'draft.flagMaint',v:String(maint.length),mus:maint});
  const off=prio.slice(1).filter(k=>zone.indexOf(k)<0);
  if(fz&&off.length)flags.push({t:'',key:'draft.flagPrio2',v:'',mus:off});

  /* Time: the minutes the lifter has, by the one time model of the app
     (session-time.js: type of exercise, warm-ups, the person's own scale
     after five sessions). Isolation sets go first, never below two; a muscle
     that ends under its MEV because of the time is named with its numbers —
     the draft never claims a volume the minutes cannot hold. */
  const had=draftDirect(days), fit=programFit(days,inp.min);
  days=fit.days;
  if(fit.removedSets)say('Забрано сетів, щоб вкластися в час',fit.removedSets);
  if(fit.removedSlots.length)say('Забрано вправ, щоб вкластися в час',fit.removedSlots.length);
  const low=fit.below.filter(b=>b.after<b.mev).map(b=>b.k);
  /* Every muscle the minutes left with no direct set, a maintained one too. */
  const now=draftDirect(days), gone=muscles.filter(k=>had[k]>0&&!now[k]);
  if(low.length)say('Нижче MEV через час',low.length,low);
  if(gone.length)say('Без прямих сетів',gone.length,gone);
  if(fit.over.length)say('Довше, ніж ти маєш, хвилин',Math.round(Math.max.apply(null,fit.minutes)));

  /* Frequency: said, not forced — some movements only fit one day. */
  if(days.length>=2){
    const per={};
    days.forEach(d=>{const seen={};d.slots.forEach(s=>{const e=exById(s.exId);if(e)e.pri.forEach(k=>{if(!seen[k]){seen[k]=1;per[k]=(per[k]||0)+1}})})});
    const once=muscles.filter(k=>per[k]===1);
    if(once.length)say('Лише раз на тиждень',once.length,once);
  }

  const dir=draftDirect(days), vol={};
  muscles.forEach(k=>{const L=lm(k);vol[k]={v:dir[k]||0,mev:L.mev,top:draftCeil(L,inp.goal)}});
  return{days,flags,vol,src:o.src||''};
}

/* What the builder is handed: the plan, its run settings and the account of
   what the rules did. */
/* The block's length is the app's one recommendation for this level
   (plan-list.js blockWeeksRec: a learned length first, then new 6 ·
   intermediate 5 · advanced 4) — a fixed four whatever was answered said
   something the run screen then contradicted (algorithm audit A1, P1-4). */
function draftPlan(r,inp){
  const wk=typeof blockWeeksRec==='function'?blockWeeksRec(r.days,inp.level).weeks:DRAFT_WEEKS;
  return{days:r.days,kind:'custom',src:r.src==='ai'?'Чернетка від AI, перевірена правилами':'Чернетка за правилами',
    weeks:wk,startRIR:3,endRIR:inp.level==='new'?1:0};
}
