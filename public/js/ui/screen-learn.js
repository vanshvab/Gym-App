/* OVERHUMAN — what the app has learned about you
   One screen of its own (go('learn'), left with Back), built from the kit:
   every number the app has moved away from the science default for this
   lifter, each with the evidence in figures, and every proposal waiting on an
   answer. Nothing here changes a number by itself — Accept and Decline are
   the only writes, and both go through learnDecide() and save().
   Text by key: data/strings/learn.js.
*/
function viewLearn(){
  const on=learnOn(), all=learnAll();
  const props=on?all.filter(r=>r.propose!=null):[];
  const acc=all.filter(r=>r.accepted&&!r.hand);
  const parts=['<p class="sm muted">'+esc(t('learn.intro'))+'</p>'];
  if(props.length)parts.push('<div class="k-sec">'+esc(t('learn.proposals'))+'</div>',...props.map(lrnCard));
  if(acc.length)parts.push(uiList(acc.map(lrnInForceRow),t('learn.inForce')));
  const rec=on?learnRecoveryAll():[];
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
  const others=lrnOthers(); if(others)parts.push(others);
  parts.push(uiList(Object.keys(MUS).map(lrnLimitRow),t('learn.limits')),'<p class="sm muted">'+esc(t('learn.limitsNote'))+'</p>');
  parts.push('<div class="k-sec">'+esc(t('learn.learning'))+'</div>',
    uiChips([['on',t('learn.on')],['off',t('learn.off')]],on?'on':'off','setLearnS'));
  return uiScreen({title:t('learn.title'),body:uiStack.apply(null,parts)});
}
const lrnUnit=(r,n)=>r.type==='weeks'?t('learn.weeks',{n}):t('learn.sets',{n});
const lrnRow=(label,sub,value)=>uiRow({raw:true,label:esc(label),sub:sub?esc(sub):'',value:value});
/* One proposal: was, would be, and why — every row a number the lifter can check. */
const lrnInfo='<span class="abbr" aria-hidden="true"><i>i</i></span>';
/* A row that is itself the (i) for an abbreviation: the whole row opens it,
   so the target is a full row tall rather than a 13 px circle inside one. */
const lrnAbbrRow=(label,sub,value,ab)=>uiRow({raw:true,label:esc(label),sub:esc(sub),value:value,end:lrnInfo,onclick:"abbrSheet('"+ab+"')"});
function lrnCard(r){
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
    uiBtn(t('learn.accept'),"learnAccept('"+r.k+"')",'primary'),uiBtn(t('learn.decline'),"learnReject('"+r.k+"')"))+'</div>';
}
function lrnInForceRow(r){
  const label=r.type==='weeks'?t('learn.weeksTitle'):tr(mn(r.mus||r.k))+' · '+(r.type==='start'?t('learn.startShort'):'MRV');
  const base=r.type==='weeks'?t('learn.rpRange')+' '+MESO_MIN+'–'+MESO_MAX:
    r.type==='start'?t('learn.rpMev')+' '+r.table:t('learn.rpTable')+' '+r.table;
  return uiRow({raw:true,label:esc(label),sub:esc(learnOn()?base:t('learn.learnOff')),value:String(r.accepted),
    end:uiBtn(t('learn.reset'),"learnReset('"+r.k+"')",'ghost')});
}
/* Nothing to propose: say what is missing, in numbers, instead of nothing. */
function lrnQuiet(all){
  const noRir={};all.forEach(r=>r.skipped.forEach(s=>{if(s.why==='rir')noRir[s.block]=1}));
  const blocks=(ST.mesos||[]).length, nr=Object.keys(noRir).length, rows=[];
  if(blocks)rows.push(lrnRow(t('learn.blocks'),'',blocks));
  if(nr)rows.push(lrnRow(t('learn.noRir'),'',nr));
  return uiStack('<p class="sm muted">'+esc(t('learn.quiet'))+'</p>',rows.length?uiList(rows):'');
}
/* What the app already learns elsewhere, so the whole picture is in one place. */
function lrnOthers(){
  const rows=[], plan=ST.food&&ST.food.plan;
  if(plan&&plan.tdee>0)rows.push(lrnRow(t('learn.tdee'),t('learn.tdeeSub'),t('learn.kcal',{n:Math.round(plan.tdee)})));
  const ids={};(ST.sessions||[]).forEach(s=>(s.entries||[]).forEach(en=>{ids[en.exId]=1}));
  const own=Object.keys(ids).filter(id=>{const c=liftCap(id);return c.learned&&c.cap!==LIFT.cap0}).length;
  if(own)rows.push(lrnRow(t('learn.lifts'),t('learn.liftsSub'),own));
  return rows.length?uiList(rows,t('learn.already')):'';
}
/* One muscle's three numbers and where they come from. The order of
   precedence is lm()'s own (muscles.js): yours, then learned, then RP. The
   sheet it opens edits them on wheels and holds the reset for numbers you set. */
function lrnLimitRow(k){
  const L=lm(k), src=L.set?t('learn.srcHand'):L.learned?t('learn.srcLearned'):L.prov?t('learn.srcPlan'):t('learn.rpTable');
  return uiRow({raw:true,label:esc(tr(mn(k))),sub:esc(src),value:L.mev+' · '+L.mav+' · '+L.mrv,chev:true,onclick:"vcLmSheet('"+k+"')"});
}
function learnAccept(k){learnDecide(k,'accept');render()}
function learnReject(k){learnDecide(k,'reject');render()}
function learnReset(k){learnDecide(k,'reset');render()}
function setLearnS(v){setLearnOn(v==='on');render()}
