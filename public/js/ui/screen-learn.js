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
  if(!props.length&&!acc.length&&!rec.length)parts.push(lrnQuiet(all));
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
    rows.push(lrnRow(t('learn.rpRange'),'',MESO_MIN+'–'+MESO_MAX));
  }else if(r.type==='start'){
    rows.push(lrnRow(tr(mn(r.mus)),t('learn.startSub'),change));
    rows.push(lrnAbbrRow(t('learn.rpMev'),'',r.table,'MEV'));
  }else{
    rows.push(lrnAbbrRow(tr(mn(r.k)),t('learn.mrvSub'),change,'MRV'));
    rows.push(lrnRow(t('learn.rpTable'),'',r.table));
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
  const base=r.type==='weeks'?t('learn.rpRange')+' '+MESO_MIN+'–'+MESO_MAX:
    r.type==='start'?t('learn.rpMev')+' '+r.table:t('learn.rpTable')+' '+r.table;
  return uiRow({raw:true,label:esc(label),sub:esc(base),value:String(r.accepted),
    end:uiBtn(t('learn.reset'),"learnReset('"+r.k+"')",'ghost')});
}
/* Nothing to propose: say what is missing, in numbers, instead of nothing. */
function lrnQuiet(all){
  const noRir={};all.forEach(r=>r.skipped.forEach(s=>{if(s.why==='rir')noRir[s.block]=1}));
  const blocks=(ST.mesos||[]).length, nr=Object.keys(noRir).length, rows=[];
  if(blocks)rows.push(lrnRow(t('learn.blocks'),'',blocks));
  if(nr)rows.push(lrnRow(t('learn.noRir'),'',nr));
  return uiStack('<h3>'+esc(t('learn.guide'))+'</h3><details><summary>'+esc(t('learn.example'))+'</summary><p>'+esc(t('learn.exampleText'))+'</p></details><p class="sm muted">'+esc(t('learn.quiet'))+'</p>',rows.length?uiList(rows):'');
}
/* What the app already learns elsewhere, so the whole picture is in one place. */
function lrnOthers(){
  const rows=[], plan=ST.food&&ST.food.plan;
  if(plan&&plan.tdee>0)rows.push(lrnRow(t('learn.tdee'),t('learn.tdeeSub'),t('learn.kcal',{n:Math.round(plan.tdee)})));
  const ids={};(ST.sessions||[]).forEach(s=>(s.entries||[]).forEach(en=>{ids[en.exId]=1}));
  const own=Object.keys(ids).filter(id=>{const c=liftCap(id);return c.learned&&c.cap!==LIFT.cap0}).length;
  if(own)rows.push(uiRow({pic:'<img width="44" height="44" alt="" src="img/eq/gym/dumbbell.webp">',label:t('learn.lifts'),sub:t('learn.liftsSub'),value:own}));
  return rows.length?uiList(rows,t('learn.already')):'';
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
function lrnWeek(){
  const dir=volumeOf(lrnWeekSessions()).dir, groups=[[],[],[]];
  for(const k of Object.keys(MUS)){
    const n=dir[k]||0,L=lm(k);
    const row=uiRow({pic:bplPart('='+k),label:tr(mn(k)),sub:n?lrnStatus(k,n):'',value:lrnQuantity(n),
      end:lrnScale(k,n),cls:'lrn-mus',onclick:"go('learnMuscle',{k:'"+k+"'})"});
    groups[n===0?2:n<L.mev||n>L.mrv?0:1].push(row);
  }
  return uiStack(groups[0].length?uiList(groups[0],t('learn.attention')):'',
    groups[1].length?uiList(groups[1],t('learn.week')):'',
    groups[2].length?'<details class="learn-inactive"><summary>'+esc(t('learn.inactive',{n:groups[2].length}))+'</summary>'+uiList(groups[2])+'</details>':'');
}
function lrnMuscle(k){
  if(!Object.hasOwn(MUS,k))return viewLearn();
  const n=volumeOf(lrnWeekSessions()).dir[k]||0,L=lm(k);
  return uiScreen({title:tr(mn(k)),body:uiStack(uiList([uiRow({pic:bplPart('='+k),label:t('learn.week'),value:lrnQuantity(n),sub:n?lrnStatus(k,n):t('learn.noneWeek')})]),lrnScale(k,n),
    uiBtn(t('learn.counted'),"go('learnJournal',{k:'"+k+"'})"),
    uiList([lrnRow(t('learn.lower'),'',L.mev),lrnRow(t('learn.best'),'',L.mav),lrnRow(t('learn.ceiling'),'',L.mrv)],t(L.set?'learn.srcHand':L.learned?'learn.srcLearned':L.prov?'learn.srcPlan':'learn.rpTable')),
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
