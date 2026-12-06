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
  if(!props.length&&!acc.length)parts.push(lrnQuiet(all));
  const others=lrnOthers(); if(others)parts.push(others);
  parts.push('<div class="k-sec">'+esc(t('learn.learning'))+'</div>',
    uiChips([['on',t('learn.on')],['off',t('learn.off')]],on?'on':'off','setLearnS'));
  return uiScreen({title:t('learn.title'),body:uiStack.apply(null,parts)});
}
const lrnUnit=(r,n)=>r.type==='weeks'?t('learn.weeks',{n}):t('learn.sets',{n});
const lrnRow=(label,sub,value)=>uiRow({raw:true,label:esc(label),sub:sub?esc(sub):'',value:value});
/* One proposal: was, would be, and why — every row a number the lifter can check. */
function lrnCard(r){
  const weeks=r.type==='weeks', rows=[];
  /* The MRV row is the (i) for the abbreviation: the whole row opens it, so
     the target is a full row tall rather than a 13 px circle inside one. */
  const change=t('learn.change',{from:r.inForce,to:r.propose});
  rows.push(weeks?lrnRow(t('learn.weeksTitle'),t('learn.weeksSub'),change):
    uiRow({raw:true,label:esc(tr(mn(r.k))),sub:esc(t('learn.mrvSub')),value:change,
      end:'<span class="abbr" aria-hidden="true"><i>i</i></span>',onclick:"abbrSheet('MRV')"}));
  rows.push(weeks?lrnRow(t('learn.rpRange'),'',MESO_MIN+'–'+MESO_MAX):lrnRow(t('learn.rpTable'),'',r.table));
  r.obs.forEach(o=>{
    const blk=t('learn.block',{name:o.name||''});
    if(weeks)rows.push(lrnRow(blk,o.kind==='break'?t('learn.cutShort',{a:o.atMRV,b:o.trained}):t('learn.ranFull'),
      lrnUnit(r,o.kind==='break'?o.v-1:o.v)));
    else rows.push(lrnRow(blk,o.kind==='break'?(o.bad?t('learn.brokeBad'):t('learn.broke')):t('learn.held'),lrnUnit(r,o.v)));
  });
  rows.push(lrnRow(t('learn.estimate'),t('learn.range',{lo:r.lo,hi:r.hi}),lrnUnit(r,r.med)));
  if(r.propose!==r.med)rows.push(lrnRow(t('learn.step'),
    t('learn.stepSub',{step:weeks?LRN.weeksStep:LRN.mrvStep,lo:r.bounds.lo,hi:r.bounds.hi}),''));
  return'<div class="lrncard" data-k="'+r.k+'">'+uiStack(uiList(rows),
    uiBtn(t('learn.accept'),"learnAccept('"+r.k+"')",'primary'),uiBtn(t('learn.decline'),"learnReject('"+r.k+"')"))+'</div>';
}
function lrnInForceRow(r){
  const weeks=r.type==='weeks';
  const sub=(weeks?t('learn.rpRange')+' '+MESO_MIN+'–'+MESO_MAX:t('learn.rpTable')+' '+r.table)+(learnOn()?'':' · '+t('learn.learnOff'));
  return uiRow({raw:true,label:esc(weeks?t('learn.weeksTitle'):tr(mn(r.k))),sub:esc(sub),value:String(r.accepted),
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
function learnAccept(k){learnDecide(k,'accept');render()}
function learnReject(k){learnDecide(k,'reject');render()}
function learnReset(k){learnDecide(k,'reset');render()}
function setLearnS(v){setLearnOn(v==='on');render()}
