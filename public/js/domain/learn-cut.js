/* OVERHUMAN — strength falling on a cut → a slower deficit (feature A)
   Layer rule: files under domain/ never touch the DOM.
   Spec docs/redesign/brain-ideas-2026-12-21.md §A; Ivan, 21 Dec: «Окей, тоді так і робимо»
   (variant 2: Food's Suggested changes, and one pointer line on Sport).

   On a cut strength usually holds: a deficit held back lean-mass gains but not
   strength (Murphy & Koehler 2022, meta-analysis, ES −0.31, p 0.28). Strength that
   falls during a cut is therefore not the expected cost of the cut: the deficit or
   the recovery is too much, and the plainest remedy is a slower rate.

   cutStrength(asOf) is the one selector both nutrition paths read (Suggested
   changes' 'strength' kind and planReview's strain branch), so they can never
   disagree. It reads shared selectors only and stores nothing:

     1  a cut, at least 14 days in (the check-in's own settling floor, DIET.LOOP);
     2  main lifts: compound movements whose liftTrend is not null (S13);
     3  each lift's last 3 sessions fall inside the cut;
     4  a lift is down when liftTrend says so (2.5 %, 8 of 9 pairs: S13);
     5  broad: at least 2 main lifts down, at least half of them, more down than up (S146);
     6  the weight is really falling: weightPace over 21 days losing by more than
        its own noise, and dietPace not 'edge' (S141);
     7  quiet when something else explains it: a deload week, a deload or a break
        of 10+ days in the last 14 (dlsQuiet), the deload proposal speaking
        (deloadSignal), or 2 of the last 3 sessions after a flagged night (S17).

   What it offers is one step down the ladder, never more:
     fast → rec → slow → a diet break (nutrition's breakOffer).

   Returns null, or
     {lifts:[{exId, ref, now, d, state, from, last}], down, up, main,
      pace:{perWeek, aim, kg}, preset, next:{preset}|{break:true}|null, quiet:'deload'|'night'|null,
      start, days}
   A non-null result with `quiet` set says nothing to the person: it is there so
   a screen can explain why it is silent.                                       */
const CUT_STR={MIN_DOWN:2,SHARE:0.5,NIGHTS:2};                          // @source S146
const CUT_LADDER={fast:'rec',rec:'slow'};

function cutStrength(asOf){
  const day=asOf||today();
  const f=ST.food, ph=f&&isRec(f.phase)?f.phase:null;
  if(!ph||ph.kind!=='cut'||!isDay(ph.start)||ph.start>day)return null;
  const days=dayGap(ph.start,day);
  if(days<DIET.LOOP.settleDays)return null;

  /* Steps 2–4: the compound movements trained in the window liftTrend reads. */
  const seen={};
  (ST.sessions||[]).forEach(s=>{
    if(!s||!s.date||s.date>day||s.date<addDays(day,-LIFT_DAYS))return;
    (s.entries||[]).forEach(en=>{const ex=exById(en.exId);if(ex&&ex.t==='compound')seen[en.exId]=1});
  });
  const lifts=[];
  Object.keys(seen).forEach(id=>{
    const tr=liftTrend(id,day); if(!tr)return;
    const last=liftRows(id,day).slice(-LIFT_K);
    if(last.length<LIFT_K||last[0].date<ph.start)return;
    lifts.push({exId:id,ref:tr.ref,now:tr.now,d:tr.d,state:tr.state,from:tr.from,last:tr.last});
  });
  const down=lifts.filter(x=>x.state==='down').length, up=lifts.filter(x=>x.state==='up').length, main=lifts.length;
  if(down<CUT_STR.MIN_DOWN||down<main*CUT_STR.SHARE||down<=up)return null;

  /* Step 6: the weight is falling, and by more than the scale's own noise. */
  const wp=weightPace(day); if(!wp||!(wp.perWeek<0)||!(-wp.perWeek>wp.se))return null;
  const pc=dietPace({kind:'cut',preset:ph.preset,weight:wp.kg,rate:wp.perWeek,rateSe:wp.se});
  if(pc.status==='edge')return null;

  lifts.sort((a,b)=>a.d-b.d);
  const out={lifts,down,up,main,pace:{perWeek:wp.perWeek,aim:pc.aim,kg:wp.kg},preset:pc.preset,
    next:CUT_LADDER[pc.preset]?{preset:CUT_LADDER[pc.preset]}:{break:true},quiet:null,start:ph.start,days};

  /* Step 7: something else explains it. */
  const m=(ST.mesos||[]).find(x=>x.active);
  if((m&&isDeload(m,mesoWeek(m)))||dlsQuiet(day)||(m&&deloadSignal(m,Date.parse(day+'T12:00:00'))))out.quiet='deload';
  else{
    const last3=(ST.sessions||[]).filter(s=>s&&s.date&&s.date<=day).map(s=>s.date).filter((d,i,a)=>a.indexOf(d)===i).sort().slice(-3);
    if(last3.filter(d=>nightOf(d,true).flag).length>=CUT_STR.NIGHTS)out.quiet='night';
  }
  if(out.quiet)out.next=null;
  return out;
}

/* ---------- the offer on Food's Suggested changes (kind 'strength') ----------
   Ivan, 21 Dec: «Окей, тоді так і робимо» (variant 2: Food's Suggested
   changes). What the card shows is only what cutStrength found, in figures:
   the lifts that are down and by how much, the weeks their sessions span, how
   fast the weight is falling against the pace's band, and — when the burn is
   measured — how many kcal a day under it the person eats. Silent when
   cutStrength is silent or quiet, and when the next step would be a diet
   break: that offer is nutrition's own card (breakOffer), after 8 weeks.

   After a step is taken the offer waits PACE_DAYS (21, S141): the pace it
   reads is a 21-day slope, so before then it would still be measuring the old
   rate and would ask for a second step on the first one's numbers.
   Not now is quiet for a week, like every other suggestion (suggWeek).
   food.suggNoStr: 'YYYY-MM-DD' (Not now) or 'YYYY-MM-DD|preset' (applied).   */
function cutSlowOffer(asOf){
  const day=asOf||today(), f=foodState(), a=String(f.suggNoStr||'').split('|');
  if(a[1]&&isDay(a[0])&&dayGap(a[0],day)<PACE_DAYS)return null;
  const c=cutStrength(day); if(!c||!c.next||!c.next.preset)return null;   // quiet sets next to null
  const down=c.lifts.filter(x=>x.state==='down');
  const from=down.reduce((m,x)=>x.from<m?x.from:m,day);
  const weeks=Math.max(1,Math.round(dayGap(from,day)/7));
  const cur=dietPreset('cut',c.preset), nx=dietPreset('cut',c.next.preset), kg=c.pace.kg;
  const e=expenditure();
  const burn=e&&e.tdee>0&&e.intake>0?{tdee:Math.round(e.tdee),intake:Math.round(e.intake),under:Math.round(e.tdee-e.intake)}:null;
  const v=goalPreview('cut',nx.id);
  return{kind:'strength',down:down.map(x=>({exId:x.exId,d:x.d,ref:x.ref,now:x.now})),main:c.main,weeks,
    pace:{perWeek:c.pace.perWeek,pct:-c.pace.perWeek/kg*100,kg},
    from:{id:cur.id,lo:cur.lo,hi:cur.hi},to:{id:nx.id,lo:nx.lo,hi:nx.hi},burn,
    kcal:v.mine||!(v.kcalFrom>0)||!(v.kcalStep>0)||v.kcalStep===v.kcalFrom?null:{from:v.kcalFrom,to:v.kcalStep}};
}
/* Apply: one step down the ladder through the phase's own write path —
   startPhase, the same cut at the slower rate (stamped, journalled, retargeted,
   saved). Calories that the app works out step toward the new figure (the
   ramp), never in one jump. The journal says why. */
function cutSlowApply(){
  const o=cutSlowOffer(); if(!o)return false;
  rampStart();
  const r=startPhase({kind:'cut',preset:o.to.id});
  phaseNote('cutSlowApply: strength fell on the cut',r.phase,{note:o.down.length+' of '+o.main+' main lifts down, '+
    o.pace.perWeek.toFixed(2)+' kg/wk, '+o.from.id+' -> '+o.to.id});
  foodState().suggNoStr=today()+'|'+o.to.id;
  return save();
}
function cutSlowNotNow(){
  if(!cutSlowOffer())return false;
  foodState().suggNoStr=today();
  return save();
}
