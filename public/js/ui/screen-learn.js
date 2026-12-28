/* OVERHUMAN — what the app has learned about you
   One screen of its own (go('learn'), left with Back), built from the kit:
   every number the app has moved away from the science default for this
   lifter, each with the evidence in figures, and every proposal waiting on an
   answer. Nothing here changes a number by itself — Accept and Decline are
   the only writes, and both go through learnDecide() and save().
   Text by key: data/strings/learn.js.
*/
function viewLearn(){
  const all=learnAll();
  const props=all.filter(r=>r.propose!=null);
  const acc=all.filter(r=>r.accepted&&!r.hand);
  /* Ivan, 28 Dec, of the mock-up that put the steps first and the limits in plain sight: «Виглядає окей, мені
     подобається». Proposals, what is in force and recovery stay where they were, under the intro. */
  const parts=['<p class="sm muted">'+esc(t('learn.intro'))+'</p>'];
  if(props.length)parts.push('<div class="k-sec">'+esc(t('learn.proposals'))+'</div>',...props.map(lrnCard));
  if(acc.length)parts.push(uiList(acc.map(lrnInForceRow),t('learn.inForce')));
  const rec=learnRecoveryAll();
  /* One list per muscle, one figure per row: on a 320 px phone a single
     line holding both groups was cut off with its numbers in it. */
  if(rec.length)parts.push('<div class="k-sec">'+esc(t('learn.recovery'))+'</div>',...rec.map(r=>{
    const sore=r.why==='sore', g=sore?r.sore:r.perf;
    return uiList([
      lrnRow(tr(mn(r.k)),'',t('learn.recValue')),
      lrnRow(sore?t('learn.soreUnder'):t('learn.recUnder'),'',t('learn.recOf',{a:g.short.d,b:g.short.n})),
      lrnRow(sore?t('learn.soreOver'):t('learn.recOver'),'',t('learn.recOf',{a:g.long.d,b:g.long.n}))]);
  }),'<p class="sm muted">'+esc(t('learn.recNote'))+'</p>');
  parts.push(lrnHow(),lrnBlock());
  parts.push(lrnWeek());
  const others=lrnOthers(); if(others)parts.push(others);

  return uiScreen({title:t('learn.title'),body:uiStack.apply(null,parts)});
}
const lrnUnit=(r,n)=>r.type==='weeks'?t('learn.weeks',{n}):t('learn.sets',{n});
const lrnRow=(label,sub,value)=>uiRow({raw:true,label:esc(label),sub:sub?esc(sub):'',value:value});
/* One proposal: was, would be, and why — every row a number the lifter can check. */
const lrnInfo=uiInfoGlyph();
/* A row that is itself the (i) for an abbreviation: the whole row opens it,
   so the target is a full row tall rather than a 13 px circle inside one. */
const lrnAbbrRow=(label,sub,value,ab)=>uiRow({raw:true,label:esc(label),sub:esc(sub),value:value,end:lrnInfo,onclick:"abbrSheet('"+ab+"')"});
function lrnCard(r,index){
  const rows=[], change=t('learn.change',{from:r.inForce,to:r.propose});
  if(r.type==='weeks'){
    rows.push(lrnRow(t('learn.weeksTitle'),t('learn.weeksSub'),change));
    rows.push(lrnRow(t('learn.typRange'),'',MESO_MIN+'–'+MESO_MAX));
  }else if(r.type==='start'){
    rows.push(lrnRow(tr(mn(r.mus)),t('learn.startSub'),change));
    rows.push(lrnAbbrRow(t('learn.typMev'),'',r.table,'MEV'));
  }else{
    rows.push(lrnAbbrRow(tr(mn(r.k)),t('learn.mrvSub'),change,'MRV'));
    rows.push(lrnRow(t('learn.typTable'),'',r.table));
  }
  r.obs.forEach(o=>{
    const blk=t('learn.block',{name:o.name||''});
    if(r.type==='weeks')rows.push(lrnRow(blk,o.kind==='break'?t('learn.cutShort',{a:o.atMRV,b:o.trained}):t('learn.ranFull'),
      lrnUnit(r,o.kind==='break'?o.v-1:o.v)));
    else if(r.type==='start')rows.push(lrnRow(blk,o.how==='room'?t('learn.room'):o.how==='high'?t('learn.high'):t('learn.fine'),lrnUnit(r,o.v1)));
    else rows.push(lrnRow(blk,o.kind==='break'?(o.bad?t('learn.brokeBad'):t('learn.broke')):t('learn.held'),lrnUnit(r,o.v)));
  });
  rows.push(lrnRow(t('learn.estimate'),t('learn.range',{lo:r.lo,hi:r.hi}),lrnUnit(r,r.med)));
  const step=r.type==='weeks'?LRN.weeksStep:r.type==='start'?LRN.startStep:LRN.mrvStep;
  if(r.propose!==r.med)rows.push(lrnRow(t('learn.step'),t('learn.stepSub',{step,lo:r.bounds.lo,hi:r.bounds.hi}),''));
  return'<div class="lrncard" data-k="'+r.k+'">'+uiStack(uiList(rows),
    uiBtn(t('learn.accept'),"learnAccept('"+r.k+"')",index?'':'primary'),uiBtn(t('learn.decline'),"learnReject('"+r.k+"')"))+'</div>';
}
function lrnInForceRow(r){
  const label=r.type==='weeks'?t('learn.weeksTitle'):tr(mn(r.mus||r.k))+' · '+(r.type==='start'?t('learn.startShort'):'MRV');
  const base=r.type==='weeks'?t('learn.typRange')+' '+MESO_MIN+'–'+MESO_MAX:
    r.type==='start'?t('learn.typMev')+' '+r.table:t('learn.typTable')+' '+r.table;
  return uiRow({raw:true,label:esc(label),sub:esc(base),value:String(r.accepted),
    end:uiBtn(t('learn.reset'),"learnReset('"+r.k+"')",'ghost')});
}
/* How learning works, in three steps a beginner can follow, and the example of a reserve under them. */
const lrnNum=n=>'<span class="k-ic lrn-num" aria-hidden="true">'+n+'</span>';
function lrnHow(){
  const p=Math.round(LRN.rirShare*100);
  return uiStack(uiList([
    lrnRowPic(lrnNum(1),t('learn.step1'),t('learn.step1Sub')),
    lrnRowPic(lrnNum(2),t('learn.step2'),t('learn.step2Sub',{p})),
    lrnRowPic(lrnNum(3),t('learn.step3'),t('learn.step3Sub'))],t('learn.how')),
    '<details><summary>'+esc(t('learn.example'))+'</summary><p>'+esc(t('learn.exampleText'))+'</p></details>');
}
const lrnRowPic=(pic,label,sub,value)=>uiRow({raw:true,pic,label:esc(label),sub:sub?esc(sub):'',value});
/* The block that is running (or the last one): how much of its work carries a reserve against the share
   learning asks for, the muscles closest to it, and which blocks so far counted. */
const lrnPct=f=>Math.round(f*100);
function lrnBlock(){
  const ms=ST.mesos||[], m=ms.find(x=>x&&x.active)||ms[ms.length-1];
  if(!m)return uiList([lrnRow(t('learn.noBlock'),t('learn.noBlockSub'),'')]);
  const need=lrnPct(LRN.rirShare), by=learnRirBlock(m), ks=Object.keys(by).filter(k=>by[k].all>0);
  const all=sum(ks.map(k=>by[k].all)), rir=sum(ks.map(k=>by[k].rir)), f=all?rir/all:0;
  const rows=[uiRow({raw:true,label:esc(t('learn.logged')),
    sub:esc(t('learn.loggedSub',{p:lrnPct(f),need}))+'<span aria-hidden="true" class="lrn-goal" style="--at:'+lrnPct(f)+'%;--goal:'+need+'%"><i></i></span>',
    value:t('learn.pct',{p:lrnPct(f)})})];
  const top=ks.filter(k=>by[k].rir/by[k].all<LRN.rirShare).sort((a,b)=>by[b].rir/by[b].all-by[a].rir/by[a].all||(a<b?-1:1)).slice(0,3);
  if(top.length)rows.push(lrnRow(t('learn.closest'),top.map(k=>t('learn.musPct',{name:tr(mn(k)),p:lrnPct(by[k].rir/by[k].all)})).join(' · '),''));
  let counted=0,out=0;
  ms.forEach(b=>{const r=learnRirBlock(b),k=Object.keys(r).filter(x=>r[x].all>0);if(!k.length)return;
    if(k.some(x=>r[x].rir/r[x].all>=LRN.rirShare))counted++;else out++});
  rows.push(lrnRow(t('learn.blocks'),t('learn.blocksSub',{a:counted,b:out}),ms.length));
  return uiList(rows,t('learn.blockNow',{name:m.name||''}));
}
/* What the app already learns elsewhere, so the whole picture is in one place. */
function lrnOthers(){
  const rows=[], plan=ST.food&&ST.food.plan;
  if(plan&&plan.tdee>0)rows.push(lrnRow(t('learn.tdee'),t('learn.tdeeSub'),t('learn.kcal',{n:Math.round(plan.tdee)})));
  if((ST.sessions||[]).length)rows.push(uiRow({pic:'<img width="44" height="44" alt="" src="img/eq/gym/dumbbell.webp">',label:t('learn.lifts'),
    sub:t('learn.liftsSub'),value:lrnOwnLifts().length,chev:true,onclick:'lrnLiftsSheet()'}));
  return rows.length?uiList(rows,t('learn.already')):'';
}
/* Exercises whose weekly jump is the lifter's own, with what it was learned from (liftCap, meso.js). */
function lrnOwnLifts(){
  const ids={};(ST.sessions||[]).forEach(s=>(s.entries||[]).forEach(en=>{ids[en.exId]=1}));
  return Object.keys(ids).map(id=>({id,c:liftCap(id)})).filter(x=>x.c.learned&&x.c.cap!==LIFT.cap0);
}
/* «Крок ваги» was a row that did nothing when tapped (Ivan, 28 Dec): it opens what the number is and where it comes from. */
function lrnLiftsSheet(){
  const pc=x=>fmtNum(x*100,{maximumFractionDigits:1}), own=lrnOwnLifts();
  const lo=Math.max(LIFT.capMin,LIFT.cap0-LIFT.move), hi=Math.min(LIFT.capMax,LIFT.cap0+LIFT.move);
  sheet('<h3>'+esc(t('learn.lifts'))+'</h3>'+uiStack('<p class="sm">'+esc(t('learn.liftsInfo'))+'</p>',
    uiList([lrnRow(t('learn.liftsTypical'),t('learn.liftsTypicalSub',{kg:fmtNum(60*(1+LIFT.cap0),{maximumFractionDigits:1})}),'+'+t('learn.pct',{p:pc(LIFT.cap0)})),
      lrnRow(t('learn.liftsOwn'),t('learn.liftsOwnSub',{n:LIFT.obs}),'')]),
    own.length?uiList(own.map(x=>lrnRow(exNameIn(x.id),t('learn.liftsHeld',{a:x.c.ok,b:x.c.n}),'+'+t('learn.pct',{p:pc(x.c.cap)}))),t('learn.liftsYours'))
      :'<p class="sm muted">'+esc(t('learn.liftsNone'))+'</p>',
    '<p class="sm muted">'+esc(t('learn.liftsNote',{lo:pc(lo),hi:pc(hi)}))+'</p>'));
}
/* One muscle's three numbers and where they come from. The order of
   precedence is lm()'s own (muscles.js): yours, then learned, then RP. The
   sheet it opens edits them on wheels and holds the reset for numbers you set. */
const lrnWeekSessions=()=>weekSessions(weekStart(today())).filter(s=>s.date<=today());
const lrnQuantity=n=>t('learn.sets',{n});
function lrnStatus(k,n){
  const L=lm(k);
  if(n>L.mrv)return t('learn.over',{n:lrnQuantity(volR(n-L.mrv))});
  if(n<L.mev)return t('learn.under',{n:lrnQuantity(volR(L.mev-n))});
  return t('learn.within');
}
function lrnScale(k,n){
  const L=lm(k),max=Math.max(n+1,L.mrv+3,1);
  return '<span aria-hidden="true" class="lrn-scale" style="--lo:'+100*L.mev/max+'%;--hi:'+100*L.mrv/max+'%;--at:'+100*n/max+'%"><i></i></span>';
}
/* Every muscle in plain sight: the ones off their limits first, then the ones trained, then the rest. With
   nothing trained this week the first few stay open, so the limits are seen without a tap. */
const lrnTag=L=>t(L.set?'learn.tagYours':L.learned?'learn.tagLearned':L.prov?'learn.tagPlan':'learn.tagTypical');
function lrnWeek(){
  const dir=volumeOf(lrnWeekSessions()).dir, groups=[[],[],[]], late=[], keys=Object.keys(MUS);
  for(const k of keys){
    const n=dir[k]||0,L=lm(k);
    const sub=[n?lrnStatus(k,n):'',lrnTag(L)+' · '+L.mev+' · '+L.mav+' · '+L.mrv].filter(Boolean).join(' · ');
    const row=uiRow({pic:bplPart('='+k),label:tr(mn(k)),sub,value:t('learn.weekN',{n:fmtNum(volR(n))}),
      end:lrnScale(k,n),cls:'lrn-mus',onclick:"go('learnMuscle',{k:'"+k+"'})"});
    if(n===0)(L.prov?late:groups[2]).push(row);
    else groups[n<L.mev||n>L.mrv?0:1].push(row);
  }
  /* A muscle on a planning limit (no RP row, lm().prov) waits at the end of the untrained ones. */
  const rest=groups[2].concat(late), open=groups[0].length||groups[1].length?0:Math.min(5,rest.length);
  const more=rest.length-open;
  return uiStack('<div class="k-sec">'+esc(t('learn.byMuscle',{n:keys.length}))+'</div>','<p class="sm muted">'+esc(t('learn.legend'))+'</p>',
    groups[0].length?uiList(groups[0],t('learn.attention')):'',
    groups[1].length?uiList(groups[1],t('learn.week')):'',
    open?uiList(rest.slice(0,open)):'',
    more?'<details class="learn-inactive"><summary>'+esc(open?t('learn.more',{n:more}):t('learn.inactive',{n:more}))+'</summary>'+uiList(rest.slice(open))+'</details>':'');
}
function lrnMuscle(k){
  if(!Object.hasOwn(MUS,k))return viewLearn();
  const n=volumeOf(lrnWeekSessions()).dir[k]||0,L=lm(k);
  return uiScreen({title:tr(mn(k)),body:uiStack(uiList([uiRow({pic:bplPart('='+k),label:t('learn.week'),value:lrnQuantity(n),sub:n?lrnStatus(k,n):t('learn.noneWeek')})]),lrnScale(k,n),
    uiBtn(t('learn.counted'),"go('learnJournal',{k:'"+k+"'})"),
    uiList([lrnRow(t('learn.lower'),'',L.mev),lrnRow(t('learn.best'),'',L.mav),lrnRow(t('learn.ceiling'),'',L.mrv)],t(L.set?'learn.srcHand':L.learned?'learn.srcLearned':L.prov?'learn.srcPlan':'learn.srcTyp')),
    '<details><summary>'+esc(t('learn.limits'))+'</summary><p>'+esc(t('learn.limitsNote'))+'</p></details>',
    uiBtn(t('learn.edit'),"vcLmSheet('"+k+"')"))});
}
function lrnJournal(k){
  if(!Object.hasOwn(MUS,k))return viewLearn();
  const sessions=lrnWeekSessions(),direct=new Map(),assist=new Map();
  for(const s of sessions)for(const entry of s.entries||[]){
    const v=volumeOf([{...s,entries:[entry]}]);
    for(const [book,n] of [[direct,v.dir[k]],[assist,v.ind[k]]]){
      if(!n)continue;
      if(!book.has(s.date))book.set(s.date,[]);
      book.get(s.date).push({name:exTitle(entry.exId),n});
    }
  }
  function days(book){
    return [...book.keys()].sort().map(date=>{
      const rows=book.get(date),total=volR(rows.reduce((sum,r)=>sum+r.n,0));
      return '<section class="lrn-day"><h3><span>'+esc(fmtDate(date,{weekday:'long',day:'numeric',month:'short'}))+'</span><span>'+esc(lrnQuantity(total))+'</span></h3>'+
        rows.map(r=>'<div><span>'+esc(r.name)+'</span><b>'+esc(String(r.n))+'</b></div>').join('')+'</section>';
    }).join('');
  }
  return uiScreen({title:t('learn.journal'),body:uiStack(uiList([uiRow({pic:bplPart('='+k),label:tr(mn(k)),sub:t('learn.direct'),value:lrnQuantity(volumeOf(sessions).dir[k]||0)})]),
    days(direct)||esc(t('learn.noneWeek')),assist.size?'<details><summary>'+esc(t('learn.assisted'))+'</summary>'+days(assist)+'</details>':'')});
}
function learnAccept(k){learnDecide(k,'accept');render()}
function learnReject(k){learnDecide(k,'reject');render()}
function learnReset(k){learnDecide(k,'reset');render()}

/* ---------- strength falling on a cut: its card in Food's Suggested changes ----------
   Ivan, 21 Dec: «Окей, тоді так і робимо» (variant 2). suggOne (screen-strategy.js)
   hands the 'strength' kind here, so the card stays with the logic that decides it
   (domain cutSlowOffer). The same shape as its neighbours: what the numbers show,
   your pace against the suggested one, where it comes from (i), Not now / Apply.
   The lifts are a kit list, one row each with the fall and the estimated maxes. */
const csPctS=x=>fmtNum(x,{maximumFractionDigits:2});
function cutSlowCard(s){
  const kg=x=>fmtFix(x,1);
  const rows=s.down.map(x=>uiRow({raw:true,label:esc(exNameIn(x.exId)),sub:esc(t('food.csLiftSub',{ref:kg(x.ref),now:kg(x.now)})),
    value:t('food.csPct',{d:fmtSigned(x.d,1)})}));
  const why=[t('food.csLifts',{down:s.down.length,main:s.main,n:s.weeks})];
  const p=x=>'<p class="tiny muted" style="margin:6px 0 0">'+esc(x)+'</p>';
  const after=[t('food.csPace',{kg:fmtFix(-s.pace.perWeek,2),pct:fmtFix(s.pace.pct,1),lo:csPctS(s.from.lo),hi:csPctS(s.from.hi)})];
  if(s.burn&&s.burn.under>0)after.push(t('food.csBurn',{intake:fmtFix(s.burn.intake,0),tdee:fmtFix(s.burn.tdee,0),under:fmtFix(s.burn.under,0)}));
  after.push(t('food.csWhy'));
  return'<div class="card" id="sugg-strength" style="margin-top:10px"><div class="spread"><b class="sm">'+esc(t('food.csT'))+'</b>'+
    uiInfo({label:t('food.suggInfoL'),onclick:'cutSlowInfo()'})+'</div>'+
    why.map(p).join('')+
    '<div style="margin-top:8px">'+uiList(rows)+'</div>'+
    after.map(p).join('')+
    '<div style="margin-top:10px;padding:10px 12px;border-radius:12px;background:var(--ctl)"><div class="tiny dim">'+esc(t('food.csChL'))+'</div>'+
    '<b class="sm num">'+esc(t('food.csCh',{a:csPctS(s.from.lo),b:csPctS(s.from.hi),c:csPctS(s.to.lo),d:csPctS(s.to.hi)}))+'</b>'+
    (s.kcal?'<div class="tiny muted" style="margin-top:3px">'+esc(t('food.csKcal',{a:fmtFix(s.kcal.from,0),b:fmtFix(s.kcal.to,0)}))+'</div>':'')+'</div>'+
    '<p class="tiny dim" style="margin:8px 0 0">'+esc(t('food.csSrc'))+'</p>'+
    '<div class="row" style="margin-top:12px"><button class="btn grow sm" onclick="suggNotNow(\'strength\');render()">'+esc(t('food.suggNo'))+'</button>'+
    '<button class="btn grow sm primary" onclick="cutSlowTap()">'+esc(t('food.suggApply'))+'</button></div></div>';
}
function cutSlowTap(){
  const o=cutSlowOffer(); if(!o||!cutSlowApply())return;
  haptic('ok');render();
  toast(t('food.csDone',{a:csPctS(o.to.lo),b:csPctS(o.to.hi)}),{kind:'info'});
}
function cutSlowInfo(){
  sheet('<h3>'+esc(t('food.csT'))+'</h3>'+
    '<p class="sm muted">'+esc(t('food.csInfo'))+'</p>'+
    '<p class="sm muted" style="margin-top:8px">'+esc(t('food.csInfo2'))+'</p>'+
    '<p class="tiny dim" style="margin-top:10px">'+esc(t('food.csInfoSrc'))+'</p>');
}
