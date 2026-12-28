/* OVERHUMAN — coach
   Rules over the user own numbers. No advice without data behind it.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- coach: rule-based RP analysis ----------
   Every note is {k,t,s,p} and optionally items / unit:
     k      'bad' | 'warn' | 'cool' | 'ok' — how serious
     t      the title; s the one line of numbers under it
     p      what it means and what to do, in plain words
     items  rows for the sheet. {l,v,of} is a bar against a landmark (unit
            says which); {l,t,raw} is a name with a ready-made figure and no
            bar — raw marks a label that is a name, not interface text.

   What the rules hold themselves to:
     - a note is said only when the numbers behind it are there. Too little
       data is silence, not a guess;
     - a week is judged as the week it will be: what is done plus what the
       plan still holds for it. After Monday's session the other days are
       not "zero sets";
     - the lifts looked at are the ones being trained now, over the last
       weeks. Years of imported history are history;
     - one fact, one note, and the list comes out most serious first.      */
/* Ukrainian plural for the counts in a note's one-line summary. The words are
   translated afterwards, one for one, so in English the choice has to be made
   here by English rules: "21 день" is right and "21 day" is not. */
function coachPl(n,one,few,many){
  if(typeof LANGUAGE==='function'&&LANGUAGE()==='en')return n===1?one:many;
  const a=n%10,b=n%100;return a===1&&b!==11?one:(a>=2&&a<=4&&(b<12||b>14)?few:many);
}
/* A number for a sentence: at most `d` decimals, and no ".0". */
const coachN=(x,d)=>fmtNum(+(+x).toFixed(d==null?1:d));
const coachGroups=n=>n+' '+coachPl(n,'група','групи','груп')+' м’язів';
const coachLifts=n=>n+' '+coachPl(n,'вправа','вправи','вправ');
const coachReps=n=>n+' '+coachPl(n,'повтор','повтори','повторів');
const coachSets=n=>n+' '+coachPl(n,'сет','сети','сетів');
const coachDays=n=>n+' '+coachPl(n,'день','дні','днів');
const COACH_ORDER={bad:0,warn:1,cool:2,ok:3};
/* The share of rated sets heavier than the week's target RIR under which the card still praises "within the plan".
   Above it, up to the 45 % warning, the card says how many were heavier instead (oddity 14, 27 Dec: «RIR within the
   plan» was said with 8 failures of 137 and up to 45 % of sets heavier). */
const RIR_OVER_OK=20;  // @source S428
/* The note for planned days that load one muscle past MUSCLE_DAY_MAX in one workout: every day of week w not done yet
   (di null; the coach), or one day (its day card, ui/screen-train.js). RP puts 8–12 sets per muscle per session as the
   most; Remmert et al. 2025 found growth per session levels off near 11 sets counted with the assisting ones at half;
   Nippard writes 6–8, up to 10–12 for back and legs (S09). The sheet says the recommended limit, the plan's figure, how
   many over, and where the limit comes from (27 Dec, Ivan: «не зрозуміло, що є 12… немає де почитати»). */
function dayHeavyNote(m,di,w){
  if(!m)return null;
  const heavy=[];
  m.days.forEach((d,i)=>{if(di!=null?i!==di:dayDone(m,w,i))return;
    dayOverload(m,i,w).forEach(o=>heavy.push({k:o.k,l:dayBare(d.name)+' · '+mnIn(o.k),v:o.v,of:MUSCLE_DAY_MAX}))});
  if(!heavy.length)return null;
  heavy.sort((a,b)=>b.v-a.v);
  const top=heavy[0];
  const q={muscle:top.l,n:fmtNum(top.v),over:fmtNum(volR(top.v-MUSCLE_DAY_MAX)),max:MUSCLE_DAY_MAX};
  return{k:'warn',code:'dayheavy',t:t('coach.dayheavyT'),s:t('coach.dayheavyS',{n:heavy.length,max:MUSCLE_DAY_MAX}),items:heavy,unit:'',
    p:t('coach.dayheavyP',q),
    blocks:[{h:t('coach.dhvLimitH'),t:t('coach.dhvLimit',q)},{h:t('coach.dhvPlanH'),t:[t('coach.dhvPlan',q),t('coach.dhvHalf')]},
      {h:t('coach.dhvWhyH',q),t:[t('coach.dhvGuide'),t('coach.dhvStudy'),t('coach.dhvStrict'),t('coach.dhvPast')]},{h:t('coach.dhvDoH'),t:t('coach.dhvDo')}]};
}

/* ---------- the week as it will be ----------
   The block counts weeks by progress (mesoWeek), so its week is one pass
   through the plan's days, not Monday to Sunday. For that week:
     done  direct sets already logged — the block's own sessions, and any
           other session since the week's first one
     left  direct sets the plan still holds for the days not trained yet
     ind   indirect sets, done and still planned, half a set each
   done + left is what the week delivers, and that is what the landmarks
   are held against. */
function coachWeek(m){
  const w=mesoWeek(m), own=ST.sessions.filter(s=>s.mesoId===m.id&&s.week===w);
  const from=own.reduce((a,s)=>(!a||s.date<a)?s.date:a,null);
  const extra=from?ST.sessions.filter(s=>s.date>=from&&own.indexOf(s)<0&&!(s.mesoId===m.id)):[];
  const vol=volumeOf(own.concat(extra)), all=volumeOf(own.concat(extra),true).dir, left={}, ind=Object.assign({},vol.ind), days={};
  let daysDone=0;
  m.days.forEach((d,di)=>{
    const isDone=dayDone(m,w,di); if(isDone)daysDone++;
    d.slots.forEach((sl,si)=>{
      const ex=exById(sl.exId); if(!ex)return;
      const sets=plannedSets(m,di,si,w), n=sets*slotWorth(sl); if(!(n>0))return;
      /* How many of the plan's days work the muscle directly — its frequency. */
      ex.pri.forEach(k=>{(days[k]=days[k]||{})[di]=1});
      if(isDone)return;
      ex.pri.forEach(k=>{left[k]=volR((left[k]||0)+n);all[k]=volR((all[k]||0)+sets)});
      (ex.sec||[]).forEach(k=>ind[k]=volR((ind[k]||0)+n*IND_SET));
    });
  });
  return{w,done:vol.dir,left,all,ind,days,daysDone,dayCount:m.days.length};
}
/* How many days one pass through the plan really takes: the gaps between
   the first sessions of consecutive weeks, the last three of them. null
   until two gaps exist. Deload weeks are left out. */
function coachWeekLength(m){
  const first={};
  ST.sessions.forEach(s=>{if(s.mesoId!==m.id||!(s.week>=1)||isDeload(m,s.week))return;
    if(!first[s.week]||s.date<first[s.week])first[s.week]=s.date});
  const gaps=[];
  Object.keys(first).map(Number).sort((a,b)=>a-b).forEach(w=>{if(first[w+1])gaps.push(dayGap(first[w],first[w+1]))});
  if(gaps.length<2)return null;
  const last=gaps.slice(-3);
  return{days:avg(last),n:last.length};
}

/* ---------- is a lift moving ----------
   liftTrend() in domain/strength.js: the one answer the weekly report and the
   progress list read too (it used to be three rules that disagreed on 58 % of
   the owner's real lifts). Only the lifts of the active plan — or, with no
   plan, the ones trained in the last six weeks — are looked at. */
const COACH_LIFT_RECENT=LIFT_RECENT;
function coachLiftTrend(exId){return liftTrend(exId)}
/* The lifts to look at. */
function coachLiftIds(m){
  const ids={};
  if(m)m.days.forEach(d=>d.slots.forEach(sl=>{ids[sl.exId]=1}));
  else{
    const since=addDays(today(),-COACH_LIFT_RECENT);
    ST.sessions.forEach(s=>{if(s.date>=since)(s.entries||[]).forEach(en=>{if(workSets(en).length)ids[en.exId]=1})});
  }
  return Object.keys(ids).filter(id=>exById(id));
}

/* Bodyweight pace for the fallback note below is weightPace() in
   domain/training.js — the same line every other screen shows. */

function coach(){
  const out=[],m=ST.mesos.find(x=>x.active),wk=weekStart(today()),g=ST.profile.goal;
  const say=x=>out.push(x);
  /* Every word of a note comes from data/strings/coach.js in the reader's
     language, as whole sentences with the numbers put in — never Ukrainian
     glued around a number and translated afterwards; muscle names too (mnIn). */
  const r1=(x,d)=>Number((+x).toFixed(d==null?1:d));

  if(!ST.sessions.length){
    say({k:'cool',code:'nodata',t:t('coach.nodataT'),p:t('coach.nodataP')});
    return out;
  }
  const running=m&&!mesoFinished(m)&&!isDeload(m,mesoWeek(m));
  const W=running?coachWeek(m):null;

  // 1. the block is saying stop
  if(running){
    const sg=mesoSignals(m);
    if(sg.endNow)say({k:'bad',code:'deload',t:t('coach.deloadT'),s:t('coach.deloadS',{list:sg.atMRV.map(mn).join(', ')}),p:t('coach.deloadP')});
    else if(sg.atMRV.length)say({k:'warn',code:'atmrv',t:t('coach.atmrvT'),s:sg.atMRV.map(mn).join(', '),p:t('coach.atmrvP')});
    if(sg.watch.length)say({k:'warn',code:'repdrop',t:t('coach.repdropT'),s:sg.watch.map(mn).join(', '),p:t('coach.repdropP')});
  }

  // 2. volume against the landmarks: direct sets, the way RP counts them
  const above=[],below=[],none=[],once=[],slow=[],short=[];
  /* Under MEV in direct sets: too little, or slow growth / maintenance from
     the assisting work (volZone, training.js; Ivan 14 Dec, the volume review). */
  const under=(k,n,ind,hip,L,item)=>{(volZone(k,n,ind,hip)==='slow'?slow:below).push(item)};
  /* Easy sets took a set or more off the count (S230): more of the same is not
     what the muscle lacks, so the note says so beside "add sets". */
  const easy={}, easyIn=(k,all,n)=>{if((all||0)-n>=1)easy[k]=1}, easyP=l=>l.some(x=>easy[x.k])?' '+t('coach.easySets'):'';
  if(running){
    const hip=m.days.some(d=>d.slots.some(sl=>exHipDrive(exById(sl.exId))));
    Object.keys(MUS).forEach(k=>{
      const L=lm(k), n=volR((W.done[k]||0)+(W.left[k]||0));
      if(n>L.mrv)above.push({k,l:mnIn(k),v:n,of:L.mrv});
      if(L.opt||!(L.mev>0))return;
      easyIn(k,W.all[k],n);
      if(n<=0)none.push({k,l:mnIn(k),t:W.ind[k]>0?t('coach.indirect',{n:r1(W.ind[k])}):t('coach.noSet')});
      /* Held while the priority muscles grow (meso.js holdSets): under MEV on purpose, a
         note only under its maintenance. */
      else if(holdSets(m,k)!=null){const h=holdSets(m,k);if(n<h)short.push({k,l:mnIn(k),v:n,of:h})}
      else if(n<L.mev)under(k,n,W.ind[k]||0,hip,L,{k,l:mnIn(k),v:n,of:L.mev});
      /* Six sets or more, all on one day: enough to be worth splitting. */
      if(n>=6&&Object.keys(W.days[k]||{}).length===1)once.push({k,l:mnIn(k),t:t('coach.oneSession',{n})});
    });
  } else if(!m){
    /* No plan: nothing says what the rest of the week holds. Over the
       ceiling is true the moment it happens; under the minimum is only true
       of a week that is over, so that is last week's verdict. */
    const v=weeklyVol(wk), pw=addDays(wk,-7), pv=weeklyVol(pw), pi=weeklyInd(pw), ph=hipDriveIn(weekSessions(pw)), pa=volumeOf(weekSessions(pw),true).dir;
    const full=weekSessions(pw).filter(sessionCounted).length>=2;
    Object.keys(MUS).forEach(k=>{
      const L=lm(k);
      if((v[k]||0)>L.mrv)above.push({k,l:mnIn(k),v:v[k],of:L.mrv});
      easyIn(k,pa[k],pv[k]||0);
      if(full&&!L.opt&&L.mev>0&&pv[k]>0&&pv[k]<L.mev)under(k,pv[k],pi[k]||0,ph,L,{k,l:mnIn(k),v:pv[k],of:L.mev});
    });
  }
  if(above.length){
    const groups=t('coach.groups',{n:above.length});
    say({k:'bad',code:'overmrv',t:t('coach.overmrvT'),s:t(running?'coach.overmrvSRun':'coach.overmrvSWk',{groups}),items:above,unit:'MRV',
      p:t(running?'coach.overmrvPRun':'coach.overmrvP')});
  }

  /* A planned day that loads one muscle past MUSCLE_DAY_MAX in a workout (oddity 8, 27 Dec): dayHeavyNote, below. */
  if(running){const n=dayHeavyNote(m,null,mesoWeek(m));if(n)say(n)}

  // 3. how close to failure the sets are
  const fa=failAudit(28);
  let rirMild=null;
  if(fa.tot>=20){
    const pf=Math.round(fa.failOff/fa.tot*100), po=Math.round(fa.po);
    /* failAudit measures a set of a session that belongs to no block against
       RIR 2. When none of the 28 days was in a block there is no plan to be
       "within", so the words say RIR 2 (audit T16). The count is of the sets
       that carry a RIR, and the line says so: "3 of 142 sets" read as all
       sets while 691 were done. */
    const since=addDays(today(),-28);
    const planned=ST.sessions.some(s=>s.date>=since&&s.mesoId&&ST.mesos.some(x=>x.id===s.mesoId));
    const k=(withPlan,noPlan)=>planned?withPlan:noPlan;
    if(pf>25)say({k:'bad',code:'failtoomuch',t:t('coach.failT'),s:t('coach.failS',{n:fa.failOff,tot:fa.tot,pct:pf}),p:t(k('coach.failP','coach.failPNo'))});
    else if(po>45)say({k:'warn',code:'rirlow',t:t(k('coach.rirlowT','coach.rirlowTNo')),s:t('coach.failS',{n:fa.over,tot:fa.tot,pct:po}),p:t(k('coach.rirlowP','coach.rirlowPNo'))});
    /* A reserve mostly on plan is the mildest of the notes: it is said last, after the plan's own gaps (section 11),
       so the three shown first stay the ones to act on (28 Dec, CI: it pushed «Once a week» behind «Show all»). */
    else if(po>=RIR_OVER_OK)rirMild={k:'cool',code:'rirmix',t:t(k('coach.rirmixT','coach.rirmixTNo')),
      s:t(k('coach.rirmixS','coach.rirmixSNo'),{n:fa.over,tot:fa.tot,pct:po,fail:fa.failOff}),p:t(k('coach.rirmixP','coach.rirmixPNo'),{pct:po}),
      blocks:[{h:t('coach.rmxSeenH'),t:t(k('coach.rmxSeen','coach.rmxSeenNo'),{pct:po,fail:fa.failOff})},{h:t('coach.rmxMeanH'),t:t('coach.rmxMean')},
        {h:t('coach.dhvDoH'),t:t('coach.rmxDo')}]};
    else say({k:'ok',code:'rirok',t:t(k('coach.rirokT','coach.rirokTNo')),s:t(k('coach.rirokS','coach.rirokSNo'),{n:fa.failOff,tot:fa.tot}),p:t(k('coach.rirokP','coach.rirokPNo'))});
  }

  // 4. food and training together (the diet's own pace, its stops, its length)
  const nc=nutritionCoach();
  nc.filter(x=>x.k==='bad').forEach(say);

  if(below.length){
    below.sort((a,b)=>(b.of-b.v)-(a.of-a.v));
    const worst=below[0], groups=t('coach.groups',{n:below.length});
    say({k:'warn',code:'undermev',t:t('coach.undermevT'),s:t(running?'coach.undermevSRun':'coach.undermevSWk',{groups}),items:below,unit:'MEV',
      /* the diet rule holds sets (dietSetsRule): the advice is not "add" then (check 5 point 6: 1052 of 1586 coach days) */
      p:(typeof WKO_ON==='object'&&WKO_ON.diet)&&(dietSetsRule()||{}).hold?t('coach.undermevPHold'):t(running?(below.length===1?'coach.undermevPRunOne':'coach.undermevPRun'):(below.length===1?'coach.undermevPWkOne':'coach.undermevPWk'),
        {muscle:worst.l,sets:t('coach.sets',{n:volR(worst.of-worst.v)})})+easyP(below)});
  }

  if(short.length)say({k:'warn',code:'underhold',t:t('coach.underholdT'),s:t('coach.undermevSRun',{groups:t('coach.groups',{n:short.length})}),items:short,p:t('coach.underholdP')+easyP(short)});

  if(slow.length){
    slow.sort((a,b)=>(b.of-b.v)-(a.of-a.v));
    const groups=t('coach.groups',{n:slow.length});
    say({k:'cool',code:'slowmev',t:t('coach.slowmevT'),s:t('coach.slowmevS',{groups,min:FRAC_MIN}),items:slow,unit:'MEV',p:t('coach.slowmevP',{min:FRAC_MIN})+easyP(slow)});
  }

  // 5. the lifts of the plan: falling, or standing still
  /* liftTrend's 'flat' is "no clear change": either the best moved less than
     one rep at ten (LIFT_STEP), or it moved more but the sessions disagree.
     Only the first is standing still. The card used to list Iso-Lateral Row
     117.2 → 126.1 kg (+7.6 %) and Smith Machine Shrug 192 → 156 kg (−19 %)
     under "3 sessions without a gain" (audit T4); a lift that moved that much
     with the sessions split is not called anything. */
  const down=[],flat=[], still=tr=>Math.abs(tr.d)<LIFT_STEP*100-1e-7;
  coachLiftIds(m).forEach(id=>{
    const trend=coachLiftTrend(id); if(!trend||trend.state==='up'||(trend.state==='flat'&&!still(trend)))return;
    const ex=exById(id);
    (trend.state==='down'?down:flat).push({l:exNameIn(ex),raw:1,t:t('coach.e1rmChange',{from:r1(trend.ref),to:r1(trend.now)}),d:trend.now/trend.ref});
  });
  down.sort((a,b)=>a.d-b.d);
  if(down.length)say({k:'warn',code:'strdown',t:t('coach.strdownT'),s:t('coach.strdownS',{n:down.length}),items:down,
    p:t(g==='cut'?'coach.strdownPCut':'coach.strdownP')});
  /* On a cut holding strength is the goal, so a lift that stands still is
     the plan working. */
  if(flat.length&&g!=='cut')say({k:'warn',code:'flat',t:t('coach.flatT'),s:t('coach.flatS',{n:flat.length}),items:flat,p:t('coach.flatP')});

  // 6. bodyweight against the goal. The diet phase judges its own pace, against
  //    the rate that was chosen (nutritionCoach); these fixed bands are only
  //    for when it has nothing to measure with. Shares of bodyweight, because
  //    a kilogram means a different thing on a different body.
  //    The band is the rate that was chosen (the phase's preset, or the
  //    recommended one when the phase is of another kind), judged the way
  //    the phase judges it (dietPace: inside the band, or within the scale's
  //    own noise of it). These used to be fixed bands — a cut 0.5–1 %, a bulk
  //    "ok" up to 0.6 % — while the rate chosen is narrower: the owner, on the
  //    recommended cut of 0.5–0.75 %, was told 0.42–0.85 kg
  //    (claude/qa/algo-audit-nutrition.md, N5).
  const bp=phasePace()?null:weightPace();
  if(bp&&(g==='cut'||g==='bulk')){
    const ph=ST.food&&ST.food.phase&&ST.food.phase.kind===g?ST.food.phase:null;
    const pre=dietPreset(g,ph?ph.preset:null);
    const pc=dietPace({kind:g,preset:pre.id,weight:bp.kg,rate:bp.perWeek,rateSe:bp.se});
    const kg=p=>r1(bp.kg*p/100,2);
    const line=t('coach.paceLine',{pace:weightPaceText(bp),w:bp.n,n:bp.span});
    const band={lo:kg(pre.lo),hi:kg(pre.hi),plo:pre.lo,phi:pre.hi};
    const ok=pc.status==='on'||pc.status==='edge';
    /* Which way the figure on the line points, by the rule weightPaceText()
       signs it with (the rounded kilograms): a slow note says the trend is
       flat, so a pace that runs the other way gets the note that says so.
       It used to read "Weight is not rising · −1.39 kg/week" on a bulk (U4). */
    const dir=+Math.abs(bp.perWeek).toFixed(2)===0?0:(bp.perWeek>0?1:-1);
    if(g==='cut'){
      /* "No deficit" only when the rise is beyond the scale's own noise (dietPace 'wrong': more than se). A smaller rise
         is a trend not clear yet, as MacroFactor and the RP Diet app read it: the trend over at least 3–4 weigh-ins a
         week decides, not a slope the day-to-day swings could make (oddity 15, 27 Dec). */
      const noise=t('coach.paceNoise',{se:fmtNum(pc.se,2)});
      if(!ok&&pc.status==='wrong')say({k:'bad',code:'cutup',t:t('coach.cutupT'),s:line+' · '+noise,p:t('coach.cutupP',band)});
      else if(!ok&&pc.status!=='fast'&&dir>0){
        const q=Object.assign({got:fmtSigned(pc.got,2),se:fmtNum(pc.se,2)},band);
        say({k:'warn',code:'cutnoise',t:t('coach.cutnoiseT'),s:line+' · '+noise,p:t('coach.cutnoiseP',q),
          blocks:[{h:t('coach.cnzTrendH'),t:t('coach.cnzTrend',q)},{h:t('coach.rmxMeanH'),t:t('coach.cnzNoise',q)},
            {h:t('coach.dhvDoH'),t:[t('coach.cnzDo1'),t('coach.cnzDo2')]}]});
      }
      /* Falling, but slower than the band: not "barely moving", not flat. */
      else if(!ok&&pc.status!=='fast'&&dir<0)say({k:'warn',code:'cutunder',t:t('coach.cutunderT'),s:line,p:t('coach.cutunderP',band)});
      else{
      if(!ok&&pc.status!=='fast')say({k:bp.pct>=0?'bad':'warn',code:'cutslow',t:t('coach.cutslowT'),s:line,p:t('coach.cutslowP',band)});
      else if(!ok)say({k:'warn',code:'cutfast',t:t('coach.cutfastT'),s:line,p:t('coach.cutfastP',band)});
      else say({k:'ok',code:'cutok',t:t('coach.cutokT'),s:line,p:t('coach.cutokP',band)});
      }
    } else if(!nc.some(x=>x.code==='bulkFlat')||bp.pct>=0.1){
      if(!ok&&pc.status!=='fast'&&dir<0)say({k:'warn',code:'bulkdown',t:t('coach.bulkdownT'),s:line,p:t('coach.bulkdownP',band)});
      /* Rising, but slower than the band: not "not rising", not flat. */
      else if(!ok&&pc.status!=='fast'&&dir>0)say({k:'warn',code:'bulkunder',t:t('coach.bulkunderT'),s:line,p:t('coach.bulkunderP',band)});
      else if(!ok&&pc.status!=='fast')say({k:'warn',code:'bulkslow',t:t('coach.bulkslowT'),s:line,p:t('coach.bulkslowP',band)});
      else if(!ok)say({k:'warn',code:'bulkfast',t:t('coach.bulkfastT'),s:line,p:t('coach.bulkfastP',band)});
      else say({k:'ok',code:'bulkok',t:t('coach.bulkokT'),s:line,p:t('coach.bulkokP',band)});
    }
  }

  // 7. protein: the last seven FINISHED days — today is still being eaten
  const fd=foodDays(8).slice(0,7).filter(d=>d.kcal>0&&d.counted);
  if(fd.length>=4){
    const ap=avg(fd.map(d=>d.p)), w=trendAt(trendSeries(30),today());
    const days=t('coach.protDays',{n:fd.length});
    if(w>0){
      const per=ap/w, low=g==='cut'?1.8:1.6;
      const nums={low,lo:Math.round(w*low),hi:Math.round(w*2.2),gap:Math.round(w*low-ap)};
      const line=t('coach.protLine',{g:Math.round(ap),perkg:r1(per),days});
      if(per<low)say({k:'warn',code:'protlow',t:t('coach.protlowT'),s:line,p:t(g==='cut'?'coach.protlowPCut':'coach.protlowP',nums)});
      else say({k:'ok',code:'protok',t:t('coach.protokT'),s:line,p:t(g==='cut'?'coach.protokPCut':'coach.protokP',nums)});
    } else {
      const goal=ST.food.goals.p;
      if(goal>0){
        const enough=ap>=goal*0.9;
        say({k:enough?'ok':'warn',code:enough?'protok':'protlow',t:t(enough?'coach.protokT':'coach.protlowT'),
          s:t('coach.protLineGoal',{g:Math.round(ap),goal,days}),p:t('coach.protGoalP')});
      }
    }
  }

  // 8. a plan week that takes longer than a week
  if(running){
    const wl=coachWeekLength(m);
    if(wl&&wl.days>=9){
      const n=Math.round(wl.days);
      say({k:'warn',code:'weeklong',t:t('coach.weeklongT',{n}),s:t('coach.weeklongS',{n:wl.n}),
        p:t('coach.weeklongP',{n,pct:Math.round((1-7/wl.days)*100)})});
    }
  }

  // 9. what is left of the nutrition notes
  nc.filter(x=>x.k!=='bad').forEach(say);

  // 10. sets with no RIR. Asked for only where the lifter chose to log it.
  const allSets=fa.tot+fa.unrated;
  if((!ST.settings||ST.settings.effort!=='off')&&fa.unrated>=10&&fa.unrated>=allSets*0.3)
    say({k:'cool',code:'rirmissing',t:t('coach.rirmissT'),s:t('coach.rirmissS',{n:fa.unrated,tot:allSets,s:fa.unratedSess}),p:t('coach.rirmissP')});

  // 11. muscles the plan leaves out, and muscles it trains once a week
  if(none.length)say({k:'cool',code:'nodirect',t:t('coach.nodirectT'),s:none.map(x=>x.l).join(', '),items:none,p:t('coach.nodirectP')});
  if(once.length)say({k:'cool',code:'oncea',t:t('coach.onceT'),s:once.map(x=>x.l).join(', '),items:once,p:t('coach.onceP')});
  if(rirMild)say(rirMild);

  // 12. where the block stands
  if(m){
    const w=mesoWeek(m);
    if(mesoFinished(m))say({k:'cool',code:'blockdone',t:t('coach.blockdoneT'),p:t('coach.blockdoneP')});
    else if(isDeload(m,w))say({k:'cool',code:'deloadweek',t:t('coach.deloadwkT'),p:t('coach.deloadwkP')});
    else{
      const r=rirFor(m,w), s=t('coach.weekS',{r,done:W.daysDone,all:W.dayCount});
      const how=r>0?t('coach.howReserve',{n:r}):t('coach.howFailure');
      /* A plan run without a block has no last week and no deload to announce. */
      if(m.plain)say({k:'ok',code:'weekplain',t:t('coach.weekplainT',{w}),s,p:t('coach.weekplainP',{how})});
      else if(w>=m.weeks)say({k:'cool',code:'weeklast',t:t('coach.weeklastT'),s,p:t('coach.weeklastP',{how})});
      else say({k:'ok',code:'weekof',t:t('coach.weekofT',{w,all:m.weeks}),s,p:t('coach.weekofP',{how})});
    }
  } else {
    say({k:'warn',code:'noplan',t:t('coach.noplanT'),p:t('coach.noplanP')});
  }
  /* Most serious first; inside one level, the order the rules ran in. */
  return out.map((x,i)=>({x,i})).sort((a,b)=>(COACH_ORDER[a.x.k]-COACH_ORDER[b.x.k])||(a.i-b.i)).map(o=>o.x);
}
