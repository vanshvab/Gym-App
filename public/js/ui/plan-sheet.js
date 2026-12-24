/* OVERHUMAN — one programme's actions, and the sheets they open.

   The list these rows stand in is ui/screen-plans.js ("My programs"); what a
   tap on "Continue" or "Start" has to ask first is ui/plan-switch.js. Its row and
   its page are ui/plan-card.js. The list, the folders and the states live in domain/plan-list.js,
   plan-folders.js and plan-status.js. */

/* What stands in the list under this id: {id, m} a programme or {id, w} a workout done without a plan. */
function planItem(id){
  const m=ST.mesos.find(x=>x.id===id); if(m)return{id:id,m:m};
  const w=/^w:/.test(id)?freeWorkouts().find(x=>planFreeId(x.ex)===id):null; return w?{id:id,w:w}:null;
}
const planItemName=x=>x.m?x.m.name:freeWorkoutName(x.w.s);
/* Its place, and the three ways to change it that need no dragging. While the list is looked at by name or by date
   there is nothing to step through: Up and Down wait for the lifter's own order. */
function planPlaceRows(id){
  const s=planSpot(id), f=planFolderById(s.folder), hand=planSort()==='manual';
  const row=(act,ic,label,fn,off,sub)=>'<button data-act="'+act+'" onclick="'+fn+'"'+(off?' disabled':'')+'><span class="emic">'+icon(ic,18)+'</span><span class="grow">'+esc(label)+
    (sub?'<small>'+esc(sub)+'</small>':'')+'</span></button>';
  return'<p class="tiny muted" id="planspot">'+esc((f?t('plans.spotIn',{name:f.name}):t('plans.noFolder'))+(hand?' · '+t('plans.spot',{at:s.at+1,of:s.of}):''))+'</p>'+
    '<div class="menu emenu" id="planplace">'+row('up','arrowUp',t('plans.up'),"planStepBy('"+id+"',-1)",!hand||s.at<1)+row('down','arrowDown',t('plans.down'),"planStepBy('"+id+"',1)",!hand||s.at>=s.of-1)+
      row('folder','folder',t('plans.move'),"planMoveSheet('"+id+"')",false,f?f.name:t('plans.noFolder'))+'</div>';
}
function planStepBy(id,by){
  const s=planSpot(id), x=planItem(id); if(!x||s.at+by<0||s.at+by>=s.of)return;
  planPut(id,s.folder,s.at+by);render();
  if(x.m)planSheet(id);else freeSheet(x.w.s.id);
}

/* One plan's actions. A popup: a choice between a few things, no typing. */
function planSheet(id){
  const m=ST.mesos.find(x=>x.id===id); if(!m)return;
  const st=planStatus(m), look=planLook(m);
  const row=(ic,label,fn,sub,cls)=>'<button class="'+(cls||'')+'" data-act="'+ic+'" onclick="'+fn+'"><span class="emic">'+icon(ic,18)+'</span><span class="grow">'+esc(label)+
    (sub?'<small>'+esc(sub)+'</small>':'')+'</span></button>';
  const where=st.s==='done'?t('train.planFinished'):t('train.planWhere',{w:st.week,done:st.day,days:st.days});
  const head=st.s==='stopped'?t('plans.stoppedHead',{w:st.week,of:st.weeks,done:st.day,days:st.days,date:fmtDate(st.date)}):
    where+' · '+(m.plain?t('train.planRunPlain'):t('train.planRunMeso'));
  sheet('<div class="emhead"><h3 style="overflow-wrap:anywhere">'+esc(m.name)+'</h3></div>'+
    '<p class="tiny muted" id="planwhere" style="margin:-6px 0 12px">'+esc(head)+'</p>'+
    (look.note?'<p class="sm" id="plannote" style="margin:-4px 0 12px;overflow-wrap:anywhere">'+esc(look.note)+'</p>':'')+
    (m.archived?'':planPlaceRows(id))+
    '<div class="menu emenu">'+
      (!m.active&&!m.archived&&st.s!=='done'?row('play',t('train.planContinue'),"planDo('resume','"+id+"')",where):'')+
      row('repeat',t('train.planRestart'),"planDo('restart','"+id+"')",t('train.planRestartSub'))+
      (m.active?row('meso',t('plans.wayAct'),"planWaySheet('"+id+"')",m.plain?t('plans.wayActSubPlain'):t('plans.wayActSub')):'')+
      row('edit',t('train.planEdit'),"planDo('edit','"+id+"')",t('plans.editSub'))+
      row('sliders',t('plans.lookAct'),"closeSheet();go('planLook',{id:'"+id+"'})",t('plans.lookActSub'))+
      row('send',t('progshare.send'),"progSendSheet('plan','"+id+"')",t('progshare.sendSub'))+
      row('copy',t('train.planDuplicate'),"planDo('dup','"+id+"')")+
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
    if(c){const at=planSpot(id);planPut(c.id,at.folder,at.at+1)}
    closeSheet();render();toast(t('train.planDuplicated'));return;
  }
  if(what==='archive'){planArchive(m,true);closeSheet();render();toast(t('train.planArchived'));return}
  if(what==='unarchive'){planArchive(m,false);closeSheet();render();return}
  if(what==='delete'){
    if(ST.draft&&ST.draft.mesoId===id){planDraftFirst();return}
    confirmSheet(t('train.planDeleteQ',{name:m.name}),t('train.planDeleteBody'),'Видалити',function(){
      planDelete(m);VW=null;
      if((NAV[NAV.length-1]||{}).screen==='plan')NAV.pop();   // its own page goes with it
      render();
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

/* Which folder a programme goes into. A choice between a few things; a new
   folder needs a name, which is a screen of its own. */
function planMoveSheet(id){
  const x=planItem(id); if(!x)return;
  const cur=planInFolder(id);
  const row=(fid,label,ic)=>'<button data-to="'+fid+'" aria-pressed="'+(fid===cur)+'" onclick="planMoveDo(\''+id+'\',\''+fid+'\')"><span class="emic">'+icon(ic,18)+'</span>'+
    '<span class="grow">'+esc(label)+'</span>'+(fid===cur?icon('check',18):'')+'</button>';
  sheet('<h3 style="overflow-wrap:anywhere">'+esc(t('plans.moveTitle',{name:planItemName(x)}))+'</h3>'+
    '<div class="menu emenu" id="planmove">'+
      planFolders().map(f=>row(f.id,f.name,f.icon)).join('')+
      row('',t('plans.noFolder'),'minus')+
      '<button data-to="new" onclick="closeSheet();go(\'planFolder\',{move:\''+id+'\'})"><span class="emic">'+icon('plus',18)+'</span><span class="grow">'+esc(t('plans.moveNew'))+'</span></button>'+
    '</div>');
}
function planMoveDo(id,fid){
  const x=planItem(id), f=fid?planFolderById(fid):null, to=f?f.id:'', was=x&&planSpot(id);
  const moved=x&&was.folder!==to&&planPut(id,to);
  closeSheet();render();
  if(moved)planMoved(id,was,f);
}
/* Said once it is somewhere else, with the way back (ui/plan-drag.js uses it too). */
function planMoved(id,was,f){
  toast(f?t('plans.moved',{name:f.name}):t('plans.movedOut'),{kind:'ok',action:{label:t('plans.undo'),fn:function(){planPut(id,was.folder,was.at);render()}}});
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
  if(m){planBackDecide(m,'restart');const next=repeatMeso(m);activateMeso(next);planMove(next,planFolderOf(m))}
  closeSheet();planGoTrain();
  toast(t('plans.restarted'),{kind:'event'});
}
