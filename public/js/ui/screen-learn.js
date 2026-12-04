/* OVERHUMAN — what the app has learned about you
   One screen of its own (go('learn'), left with Back): every number the app
   has moved away from the science default for this lifter, each with the
   evidence in figures, and every proposal it is waiting on an answer for.
   Nothing here changes a number by itself — Accept and Decline are the only
   writes, and both go through learnDecide() and save().
*/
function viewLearn(){
  const on=learnOn(), all=learnAll();
  const props=on?all.filter(r=>r.propose!=null):[];
  const acc=all.filter(r=>r.accepted&&!r.hand);
  let h='<button class="backlink" onclick="back()">‹ '+esc(tr('Назад'))+'</button>'+
    '<h2 class="ptitle" style="margin:12px 0 4px">'+esc(tr('Що вивчено на твоїх тренуваннях'))+'</h2>'+
    '<p class="muted sm" style="margin:0 0 12px">'+esc(tr('Числа, які застосунок уточнює на твоїх тренуваннях. Старт — наукові орієнтири RP. Нічого не змінюється без твоєї згоди.'))+'</p>';
  if(props.length){
    h+='<div class="sectitle">'+esc(tr('Пропозиції'))+'</div>';
    h+=props.map(lrnCard).join('');
  }
  if(acc.length){
    h+='<div class="sectitle">'+esc(tr('Діє зараз'))+'</div><div class="card">'+acc.map(r=>
      '<div class="lrow"><div class="grow"><span class="nm sm">'+esc(tr(mn(r.k)))+'</span>'+
      '<div class="tiny dim">'+abbr('MRV')+' · '+esc(tr('таблиця RP'))+' '+r.table+(on?'':' · '+esc(tr('навчання вимкнене, діє таблиця')))+'</div></div>'+
      '<b class="num sm">'+r.accepted+'</b>'+
      '<button class="btn sm" style="margin-left:8px" onclick="learnReset(\''+r.k+'\')">'+esc(tr('До науки'))+'</button></div>').join('')+'</div>';
  }
  if(!props.length&&!acc.length)h+=lrnQuiet(all);
  h+=lrnOthers();
  h+='<div class="sectitle">'+esc(tr('Налаштування'))+'</div><div class="card">'+
    pillRow(esc(tr('Навчання')),[['on',esc(tr('Увімкнено'))],['off',esc(tr('Вимкнено'))]],on?'on':'off','setLearnS')+'</div>';
  return h;
}
/* One proposal: was, would be, and why — every line a number the lifter can check. */
function lrnCard(r){
  const why=[];
  why.push(esc(tr('Таблиця RP'))+': '+r.table+(r.accepted?' · '+esc(tr('зараз діє'))+': '+r.accepted:''));
  r.obs.forEach(o=>{
    const blk=esc(tr('Блок'))+' «'+esc(o.name||'')+'»: ';
    if(o.kind==='break')why.push(blk+esc(tr('двічі поспіль не вдалось повторити повтори на'))+' '+o.v+' '+esc(tr('сетах'))+
      (o.bad?' · '+esc(tr('після поганої ночі, тому важить половину')):''));
    else why.push(blk+esc(tr('тиждень на'))+' '+o.v+' '+esc(tr('сетах — без просідання')));
  });
  why.push(esc(tr('Оцінка'))+': '+r.med+' · '+esc(tr('найімовірніше від'))+' '+r.lo+' '+esc(tr('до'))+' '+r.hi);
  if(r.propose!==r.med)why.push(esc(tr('За один раз — не більше ніж на'))+' '+LRN.mrvStep+' '+esc(tr('сети і не поза межами'))+' '+r.bounds.lo+'–'+r.bounds.hi);
  return'<div class="card lrncard" data-k="'+r.k+'">'+
    '<div class="spread"><b>'+esc(tr(mn(r.k)))+'</b><b class="num">'+r.inForce+' → '+r.propose+'</b></div>'+
    '<div class="tiny dim">'+abbr('MRV')+' · '+esc(tr('прямих сетів на тиждень'))+'</div>'+
    '<ul class="lrnwhy">'+why.map(x=>'<li>'+x+'</li>').join('')+'</ul>'+
    '<div class="lrnbtns"><button class="btn sm primary" onclick="learnAccept(\''+r.k+'\')">'+esc(tr('Прийняти'))+'</button>'+
    '<button class="btn sm" onclick="learnReject(\''+r.k+'\')">'+esc(tr('Відхилити'))+'</button></div></div>';
}
/* Nothing to propose: say what is missing, in numbers, instead of nothing. */
function lrnQuiet(all){
  const blocks=(ST.mesos||[]).length;
  const noRir={};all.forEach(r=>r.skipped.forEach(s=>{if(s.why==='rir')noRir[s.block]=1}));
  const nr=Object.keys(noRir).length;
  let p=esc(tr('Поки що замало даних, тому діють наукові орієнтири.'))+' '+
    esc(tr('Власний MRV зʼявиться після блоку в застосунку, де мʼязу двічі поспіль не вдалось утримати повтори, а запас (RIR) записаний щонайменше в 70% сетів.'));
  if(blocks)p+=' '+esc(tr('Блоків у застосунку'))+': '+blocks+'.';
  if(nr)p+=' '+esc(tr('Без записаного запасу, тому не враховано'))+': '+nr+'.';
  return'<div class="card"><p class="muted sm" style="margin:0">'+p+'</p></div>';
}
/* What the app already learns elsewhere, so the whole picture is in one place. */
function lrnOthers(){
  const rows=[];
  const plan=ST.food&&ST.food.plan;
  if(plan&&plan.tdee>0)rows.push([esc(tr('Витрати енергії')),Math.round(plan.tdee)+' '+esc(tr('ккал на день')),esc(tr('виміряно з твоєї їжі й ваги'))]);
  const ids={};(ST.sessions||[]).forEach(s=>(s.entries||[]).forEach(en=>{ids[en.exId]=1}));
  const learned=Object.keys(ids).filter(id=>{const c=liftCap(id);return c.learned&&c.cap!==LIFT.cap0});
  if(learned.length)rows.push([esc(tr('Крок ваги у вправах')),String(learned.length),esc(tr('вправ, де стеля приросту за тиждень уже своя'))]);
  if(!rows.length)return'';
  return'<div class="sectitle">'+esc(tr('Уже враховано'))+'</div><div class="card">'+rows.map(x=>
    '<div class="lrow"><div class="grow"><span class="nm sm">'+x[0]+'</span><div class="tiny dim">'+x[2]+'</div></div><b class="num sm">'+x[1]+'</b></div>').join('')+'</div>';
}
function learnAccept(k){learnDecide(k,'accept');render()}
function learnReject(k){learnDecide(k,'reject');render()}
function learnReset(k){learnDecide(k,'reset');render()}
function setLearnS(v){setLearnOn(v==='on');render()}
