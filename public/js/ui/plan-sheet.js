/* OVERHUMAN — the lifter's plans: the list, and what can be done to one.

   Tapping an earlier plan used to start it again from week one, with nothing
   else on offer: no way back to where it was left, nothing to change, nothing
   to put away. Now a tap opens the plan's actions and the lifter chooses.
   The list and the actions themselves live in domain/plan-list.js. */

/* The "Your plans" block: the plan that is on, marked, then the rest, then a
   way into the archive. Empty when there is nothing to list. */
function planRows(){
  const L=planList();
  const all=(L.active?[L.active]:[]).concat(L.rest);
  if(!all.length&&!L.archived.length)return'';
  const row=m=>{
    const p=planProgress(m), ex=sum(m.days.map(d=>d.slots.length));
    const sub=t('train.planSub',{days:m.days.length,ex:ex})+' · '+(p.finished?t('train.planFinished'):
      p.weeks?t('train.planAtWeek',{w:p.week,of:p.weeks}):t('train.planAtWeekPlain',{w:p.week}))+' · '+
      (m.plain?t('train.planRunPlain'):t('train.planRunMeso'));
    return'<button class="lrow plrow" style="width:100%;text-align:left" data-plan="'+m.id+'" onclick="planSheet(\''+m.id+'\')">'+
      '<span class="grow"><b style="overflow-wrap:anywhere">'+esc(m.name)+'</b>'+
      '<span class="tiny muted" style="display:block;margin-top:3px">'+esc(sub)+'</span></span>'+
      (m.active?'<span class="pill ok">'+esc(t('train.planActive'))+'</span>':'<span class="dim">›</span>')+'</button>';
  };
  return'<div class="sectitle">'+esc(t('train.yourPlans'))+'</div>'+
    (all.length?'<div class="card" style="padding:4px 18px">'+all.map(row).join('')+'</div>':'')+
    (L.archived.length?'<button class="btn block ghost sm" style="margin-top:10px" onclick="planArchiveSheet()">'+
      esc(t('train.archiveN',{n:L.archived.length}))+'</button>':'');
}

/* One plan's actions. A popup: a choice between a few things, no typing. */
function planSheet(id){
  const m=ST.mesos.find(x=>x.id===id); if(!m)return;
  const p=planProgress(m), L=planList();
  const row=(ic,label,fn,sub,cls)=>'<button class="'+(cls||'')+'" data-act="'+ic+'" onclick="'+fn+'"><span class="emic">'+icon(ic,18)+'</span><span class="grow">'+esc(label)+
    (sub?'<small>'+esc(sub)+'</small>':'')+'</span></button>';
  const where=p.finished?t('train.planFinished'):t('train.planWhere',{w:p.week,done:p.done,days:p.days});
  sheet('<div class="emhead"><h3 style="overflow-wrap:anywhere">'+esc(m.name)+'</h3></div>'+
    '<div class="menu emenu">'+
      (!m.active&&!m.archived&&!p.finished?row('play',t('train.planContinue'),"planDo('resume','"+id+"')",where):'')+
      row('repeat',t('train.planRestart'),"planDo('restart','"+id+"')",t('train.planRestartSub'))+
      row('edit',t('train.planEdit'),"planDo('edit','"+id+"')")+
      row('copy',t('train.planDuplicate'),"planDo('dup','"+id+"')")+
      (!m.active&&!m.archived&&L.rest.length>1?row('drag',t('train.planOrder'),'planOrderSheet()'):'')+
      row('archive',m.archived?t('train.planUnarchive'):t('train.planArchive'),"planDo('"+(m.archived?'unarchive':'archive')+"','"+id+"')",
        m.archived?'':t('train.planArchiveSub'))+
    '</div>'+
    '<button class="btn block ghost danger" style="margin-top:14px" data-act="delete" onclick="planDo(\'delete\',\''+id+'\')">'+
      icon('trash',16)+' '+esc(t('train.planDelete'))+'</button>');
}

function planDo(what,id){
  const m=ST.mesos.find(x=>x.id===id); if(!m){closeSheet();return}
  if(what==='resume'){
    if(ST.draft){closeSheet();toast('Спочатку заверши поточне тренування');return}
    planResume(m);
    const gap=planPauseDays(m);
    if(gap>PAUSE_DAYS&&planCanRepeatWeek(m)){pauseSheet(id,gap);return}
    closeSheet();VW=null;NAV=[];TAB='train';render();window.scrollTo(0,0);return;
  }
  if(what==='restart'){closeSheet();runFromPlan(id);return}
  if(what==='edit'){closeSheet();go('mesoEdit',{id:id});return}
  if(what==='dup'){planDuplicate(m,t('train.planCopyName',{name:m.name}));closeSheet();render();toast(t('train.planDuplicated'));return}
  if(what==='archive'){planArchive(m,true);closeSheet();render();toast(t('train.planArchived'));return}
  if(what==='unarchive'){planArchive(m,false);closeSheet();render();return}
  if(what==='delete'){
    if(ST.draft&&ST.draft.mesoId===id){closeSheet();toast('Спочатку заверши поточне тренування');return}
    confirmSheet(t('train.planDeleteQ',{name:m.name}),t('train.planDeleteBody'),'Видалити',function(){
      planDelete(m);VW=null;render();
    });
  }
}

/* The plans not on, held and dragged into the lifter's own order. */
function planOrderSheet(){
  const r=planList().rest;
  sheet('<h3>'+esc(t('train.planOrder'))+'</h3><p class="tiny dim" style="margin:-4px 0 12px">'+esc(tr('Утримуй і тягни'))+'</p>'+
    '<div class="menu roword" data-sort="planOrderMove" data-sortarg="0">'+
    r.map(m=>'<div class="rorow" data-sortrow><span class="grow"><b>'+esc(m.name)+'</b></span><span class="rograb">'+icon('drag',18)+'</span></div>').join('')+
    '</div><button class="btn block primary" style="margin-top:14px" onclick="closeSheet()">'+esc(tr('Готово'))+'</button>');
}
function planOrderMove(_,from,to){planReorder(from,to);render();planOrderSheet()}

/* The plans put away, each opening its own actions in this same sheet. */
function planArchiveSheet(){
  const a=planList().archived;
  sheet('<h3>'+esc(t('train.archive'))+'</h3><div class="menu emenu">'+
    a.map(m=>'<button onclick="planSheet(\''+m.id+'\')"><span class="grow">'+esc(m.name)+'<small>'+esc(t('train.planSub',{days:m.days.length,ex:sum(m.days.map(d=>d.slots.length))}))+'</small></span></button>').join('')+
    '</div>');
}

/* Back after more than ten days away: repeat the last week, or carry on.
   Same sheet, new content — never a second popup. */
function pauseSheet(id,gap){
  const m=ST.mesos.find(x=>x.id===id); if(!m)return;
  const w=mesoWeek(m);
  sheet('<h3>'+esc(t('train.pauseQ',{n:gap}))+'</h3>'+
    '<p class="muted sm">'+esc(t('train.pauseWhy',{w:w,prev:w-1}))+'</p>'+
    '<button class="btn block primary" id="pauserepeat" style="margin-top:14px" onclick="pauseDo(\''+id+'\',true)">'+esc(t('train.pauseRepeat',{w:w-1}))+'</button>'+
    '<button class="btn block" id="pausego" style="margin-top:8px" onclick="pauseDo(\''+id+'\',false)">'+esc(t('train.pauseGo',{w:w}))+'</button>');
}
function pauseDo(id,repeat){
  const m=ST.mesos.find(x=>x.id===id);
  if(m&&repeat)planRepeatWeek(m);
  closeSheet();VW=null;NAV=[];TAB='train';render();window.scrollTo(0,0);
}
