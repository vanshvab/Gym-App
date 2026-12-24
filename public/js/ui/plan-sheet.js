/* OVERHUMAN — one programme's row, its actions, and the sheets they open.

   The list these rows stand in is ui/screen-plans.js ("My programs"); what a
   tap on "Continue" or "Start" has to ask first is ui/plan-switch.js. The
   list, the folders and the states themselves live in domain/plan-list.js,
   plan-folders.js and plan-status.js. */

/* One programme as a row: its tile, its name, and under it where it stands.
   Its state — on, left unfinished, finished — leads that line as a word in
   the state's colour, not as a badge beside the name: on a narrow phone a
   badge took the name's room and broke it in the middle of a word. A block
   left unfinished says the week it stopped in and the day it was left. */
/* The tile a folder or a programme is known by: its icon, in its colour. */
function planTile(ic,color){
  return'<span class="k-ic pltile"'+(color?' data-c="'+color+'"':'')+' aria-hidden="true">'+icon(ic,20)+'</span>';
}
function planRowHtml(m){
  const st=planStatus(m), ex=sum(m.days.map(d=>d.slots.length)), look=planLook(m);
  const at=st.weeks?t('train.planAtWeek',{w:st.week,of:st.weeks}):t('train.planAtWeekPlain',{w:st.week});
  const size=t('train.planSub',{days:m.days.length,ex:ex});
  const word=st.s==='active'?'<span class="plst ok">'+esc(t('plans.stActive'))+'</span>':
    st.s==='stopped'?'<span class="plst warn">'+esc(t('plans.stStopped'))+'</span>':
    st.s==='done'?'<span class="plst">'+esc(t('plans.stDone'))+'</span>':'';
  const rest=st.s==='stopped'?at+' · '+fmtDate(st.date):st.s==='done'?size:at+' · '+size;
  return uiRow({cls:'plrow',attr:'data-plan="'+esc(m.id)+'" data-st="'+st.s+'"',pic:planTile(look.icon||'meso',look.color),raw:true,label:esc(m.name),
    sub:(word?word+' · ':'')+esc(rest),chev:true,onclick:"planSheet('"+m.id+"')"});
}

/* One plan's actions. A popup: a choice between a few things, no typing. */
function planSheet(id){
  const m=ST.mesos.find(x=>x.id===id); if(!m)return;
  const st=planStatus(m), fid=planFolderOf(m), look=planLook(m);
  const row=(ic,label,fn,sub,cls)=>'<button class="'+(cls||'')+'" data-act="'+ic+'" onclick="'+fn+'"><span class="emic">'+icon(ic,18)+'</span><span class="grow">'+esc(label)+
    (sub?'<small>'+esc(sub)+'</small>':'')+'</span></button>';
  const where=st.s==='done'?t('train.planFinished'):t('train.planWhere',{w:st.week,done:st.day,days:st.days});
  const head=st.s==='stopped'?t('plans.stoppedHead',{w:st.week,of:st.weeks,done:st.day,days:st.days,date:fmtDate(st.date)}):
    where+' · '+(m.plain?t('train.planRunPlain'):t('train.planRunMeso'));
  /* Its own order is worth changing only among others in the same place. */
  const peers=planList().rest.filter(x=>planFolderOf(x)===fid).length;
  sheet('<div class="emhead"><h3 style="overflow-wrap:anywhere">'+esc(m.name)+'</h3></div>'+
    '<p class="tiny muted" id="planwhere" style="margin:-6px 0 12px">'+esc(head)+'</p>'+
    (look.note?'<p class="sm" id="plannote" style="margin:-4px 0 12px;overflow-wrap:anywhere">'+esc(look.note)+'</p>':'')+
    '<div class="menu emenu">'+
      (!m.active&&!m.archived&&st.s!=='done'?row('play',t('train.planContinue'),"planDo('resume','"+id+"')",where):'')+
      row('repeat',t('train.planRestart'),"planDo('restart','"+id+"')",t('train.planRestartSub'))+
      (m.active?row('meso',t('plans.wayAct'),"planWaySheet('"+id+"')",m.plain?t('plans.wayActSubPlain'):t('plans.wayActSub')):'')+
      row('edit',t('train.planEdit'),"planDo('edit','"+id+"')",t('plans.editSub'))+
      row('sliders',t('plans.lookAct'),"closeSheet();go('planLook',{id:'"+id+"'})",t('plans.lookActSub'))+
      row('send',t('progshare.send'),"progSendSheet('plan','"+id+"')",t('progshare.sendSub'))+
      row('copy',t('train.planDuplicate'),"planDo('dup','"+id+"')")+
      (!m.archived?row('folder',t('plans.move'),"planMoveSheet('"+id+"')",fid?planFolderById(fid).name:t('plans.noFolder')):'')+
      (!m.active&&!m.archived&&peers>1&&planSort()==='manual'?row('drag',t('train.planOrder'),"planOrderSheet('"+fid+"')"):'')+
      row('archive',m.archived?t('train.planUnarchive'):t('train.planArchive'),"planDo('"+(m.archived?'unarchive':'archive')+"','"+id+"')",
        m.archived?'':t('train.planArchiveSub'))+
    '</div>'+
    '<button class="btn block ghost danger" style="margin-top:14px" data-act="delete" onclick="planDo(\'delete\',\''+id+'\')">'+
      icon('trash',16)+' '+esc(t('train.planDelete'))+'</button>');
}

function planDo(what,id){
  const m=ST.mesos.find(x=>x.id===id); if(!m){closeSheet();return}
  if(what==='resume'){
    /* Switching this one on switches the one that is on off: asked first
       when that would leave a block unfinished (ui/plan-switch.js). */
    planSwitch({off:planOffOf(m),go:function(){planResumeGo(id)}});
    return;
  }
  if(what==='restart'){closeSheet();runFromPlan(id);return}
  if(what==='edit'){closeSheet();go('mesoEdit',{id:id});return}
  if(what==='dup'){
    if(proDoor())return;
    /* A copy stands beside the original: same folder, not on, no state. */
    const c=planDuplicate(m,t('train.planCopyName',{name:m.name}));
    if(c){planMove(c,planFolderOf(m));planTagsCopy(m,c)}
    closeSheet();render();toast(t('train.planDuplicated'));return;
  }
  if(what==='archive'){planArchive(m,true);closeSheet();render();toast(t('train.planArchived'));return}
  if(what==='unarchive'){planArchive(m,false);closeSheet();render();return}
  if(what==='delete'){
    if(ST.draft&&ST.draft.mesoId===id){planDraftFirst();return}
    confirmSheet(t('train.planDeleteQ',{name:m.name}),t('train.planDeleteBody'),'Видалити',function(){
      planDelete(m);VW=null;render();
    });
  }
}
/* The plan is on again, exactly where it was left; after a long break the
   lifter is asked how to come back to it (planReturnSheet). */
function planResumeGo(id){
  const m=ST.mesos.find(x=>x.id===id); if(!m){closeSheet();return}
  planResume(m);
  const adv=planReturnAdvice(m);
  if(adv.kind!=='go'){planReturnSheet(id,adv);return}
  closeSheet();planGoTrain();
}
function planGoTrain(){VW=null;NAV=[];TAB='train';render();window.scrollTo(0,0)}

/* The programmes of one folder (or the loose ones) that are not on, held and
   dragged into the lifter's own order. */
function planOrderSheet(fid){
  fid=fid||'';
  const r=planList().rest.filter(m=>planFolderOf(m)===fid);
  sheet('<h3>'+esc(t('train.planOrder'))+'</h3><p class="tiny dim" style="margin:-4px 0 12px">'+esc(t('plans.dragHint'))+'</p>'+
    '<div class="menu roword" data-sort="planOrderMove" data-sortarg="'+fid+'">'+
    r.map(m=>'<div class="rorow" data-sortrow><span class="grow"><b>'+esc(m.name)+'</b></span><span class="rograb">'+icon('drag',18)+'</span></div>').join('')+
    '</div><button class="btn block primary" style="margin-top:14px" onclick="closeSheet()">'+esc(t('plans.done'))+'</button>');
}
function planOrderMove(fid,from,to){planReorderIn(fid||'',from,to);render();planOrderSheet(fid||'')}

/* Which folder a programme goes into. A choice between a few things; a new
   folder needs a name, which is a screen of its own. */
function planMoveSheet(id){
  const m=ST.mesos.find(x=>x.id===id); if(!m)return;
  const cur=planFolderOf(m);
  const row=(fid,label,ic)=>'<button data-to="'+fid+'" aria-pressed="'+(fid===cur)+'" onclick="planMoveDo(\''+id+'\',\''+fid+'\')"><span class="emic">'+icon(ic,18)+'</span>'+
    '<span class="grow">'+esc(label)+'</span>'+(fid===cur?icon('check',18):'')+'</button>';
  sheet('<h3 style="overflow-wrap:anywhere">'+esc(t('plans.moveTitle',{name:m.name}))+'</h3>'+
    '<div class="menu emenu" id="planmove">'+
      planFolders().map(f=>row(f.id,f.name,f.icon)).join('')+
      row('',t('plans.noFolder'),'minus')+
      '<button data-to="new" onclick="closeSheet();go(\'planFolder\',{move:\''+id+'\'})"><span class="emic">'+icon('plus',18)+'</span><span class="grow">'+esc(t('plans.moveNew'))+'</span></button>'+
    '</div>');
}
function planMoveDo(id,fid){
  const m=ST.mesos.find(x=>x.id===id), f=fid?planFolderById(fid):null;
  const moved=m&&planMove(m,f?f.id:'');
  closeSheet();render();
  if(moved)toast(f?t('plans.moved',{name:f.name}):t('plans.movedOut'));
}

/* The plans put away, each opening its own actions in this same sheet. */
function planArchiveSheet(){
  const a=planList().archived;
  sheet('<h3>'+esc(t('train.archive'))+'</h3><div class="menu emenu">'+
    a.map(m=>{
      const st=planStatus(m);
      const sub=st.s==='stopped'?t('plans.stoppedAt',{w:st.week,of:st.weeks,date:fmtDate(st.date)}):
        t('train.planSub',{days:m.days.length,ex:sum(m.days.map(d=>d.slots.length))});
      return'<button onclick="planSheet(\''+m.id+'\')"><span class="grow">'+esc(m.name)+'<small>'+esc(sub)+'</small></span></button>';
    }).join('')+
    '</div>');
}

/* Back to a block after a break: how to come back to it. Same sheet, new
   content — never a second popup. `adv` is planReturnAdvice (plan-status.js):
     'repeat'   up to two weeks: repeat the last week (advised) or carry on
     'restart'  longer: a new block from week 1 (advised); the other two stay
   day: asked at Start (planBackAsk): carrying on starts that day at once. */
function planReturnSheet(id,adv,day){
  const m=ST.mesos.find(x=>x.id===id); if(!m)return;
  const w=adv.week, long=adv.kind==='restart';
  sheet('<h3>'+esc(t('train.pauseQ',{n:adv.gap}))+'</h3>'+
    '<p class="muted sm">'+esc(long?t('plans.returnWhy'):t('train.pauseWhy',{w:w,prev:w-1}))+'</p>'+
    (long?'<button class="btn block primary" id="returnrestart" style="margin-top:14px" onclick="planReturnRestart(\''+id+'\')">'+esc(t('plans.returnRestart'))+'</button>':'')+
    (adv.canRepeat?'<button class="btn block'+(long?'':' primary')+'" id="pauserepeat" style="margin-top:'+(long?8:14)+'px" onclick="pauseDo(\''+id+'\',true)">'+
      esc(long?t('plans.returnRepeat',{w:w-1}):t('train.pauseRepeat',{w:w-1}))+'</button>':'')+
    '<button class="btn block" id="pausego" style="margin-top:8px" onclick="pauseDo(\''+id+'\',false'+(day>=0?','+day:'')+')">'+esc(t('train.pauseGo',{w:w}))+'</button>');
}
function pauseDo(id,repeat,day){
  const m=ST.mesos.find(x=>x.id===id);
  if(m){planBackDecide(m,repeat?'repeat':'go');if(!repeat||!planRepeatWeek(m))save()}
  closeSheet();planGoTrain();
  if(m&&!repeat&&day>=0)startDay(id,day,mesoWeek(m));
}
/* Start, after a long break: true when the question is on screen and Start waits for it. */
function planBackAsk(id,day,week){
  const m=ST.mesos.find(x=>x.id===id); if(!m||week!==mesoWeek(m)||dayDone(m,week,day))return false;
  const adv=planBackDue(m); if(!adv)return false;
  planReturnSheet(safeId(id),adv,day);return true;
}
/* The same days as a new block from week 1. The block that was left stays in
   the list as it was left, unfinished. */
function planReturnRestart(id){
  const m=ST.mesos.find(x=>x.id===id);
  if(m){planBackDecide(m,'restart');const next=repeatMeso(m);activateMeso(next);planMove(next,planFolderOf(m));planTagsCopy(m,next)}
  closeSheet();planGoTrain();
  toast(t('plans.restarted'),{kind:'event'});
}
