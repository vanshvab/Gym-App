/* OVERHUMAN — one programme's row, its actions, and the sheets they open.

   The list these rows stand in is ui/screen-plans.js ("My programs"); what a
   tap on "Continue" or "Start" has to ask first is ui/plan-switch.js. The
   list, the folders and the states themselves live in domain/plan-list.js,
   plan-folders.js and plan-status.js. */

/* The tile a folder or a programme is known by: its icon, in its colour. */
function planTile(ic,color){
  return'<span class="k-ic pltile"'+planHue(color)+' aria-hidden="true">'+icon(ic,20)+'</span>';
}
/* A programme's colour on what wears it: a name is drawn by index.html, the person's own is handed to the same rules. */
const planHue=c=>!c?'':c[0]==='#'?' data-c="own" style="--c:'+c+';--lb:'+c+'"':' data-c="'+c+'"';
/* A programme's icon: the thing in 3D, one of the old line icons picked before, or what every programme has. */
const PLAN_THING_AT={dumbbell:'more/gym',plates:'pro/pair',stack:'more/limits'};
const planThingSrc=k=>'/img/'+(PLAN_THING_AT[k]?PLAN_THING_AT[k]+'-'+bplTheme():'plans/'+k)+'.webp';
const planThingImg=k=>'<img class="plthing" src="'+planThingSrc(k)+'" alt="" width="44" height="44" loading="lazy" decoding="async" draggable="false">';
function planThingTile(ic,color){const k=planThing(ic);return k?planThingImg(k):planTile(ic||'meso',color)}
/* One programme as a row: its name, and under it what it is and where it stands.
   A bar in its label's colour, its icon when one is chosen, the labels as words, then the gym when one is
   known; with no label, how many days it has. A block that is on, left
   unfinished or finished says that first. D is worked out once for a list
   (planRowData). A row in the search (`found`) is neither dragged nor swiped. */
const planRowData=()=>({gyms:planGymMap(),labels:planLabels()});
/* What the programme is for, on a line of its own; nothing without one. One goal at a time (Ivan, 27 Dec: «всі дані
   повинні дружити»): the record it is preparing for (plan-peak.js) while that is on, else the lifter's own words.
   The goal of the food (profile.goal, the diet phase) is another thing and is neither read nor changed here. */
const planPeakAhead=m=>peakOn(m)&&m.peak.test>=today();
function planGoalText(m,look){
  if(planPeakAhead(m))return t('plans.goalPeak',{name:m.peak.lifts.map(x=>exTitle(x)).join(', '),date:fmtDate(m.peak.test,{day:'numeric',month:'long'})});
  const g=(look||planLook(m)).goal; return g?t('plans.goalIs',{goal:g}):'';
}
function planGoalHtml(m,look){const g=planGoalText(m,look);return g?'<span class="plgoal">'+esc(g)+'</span>':''}
function planRowBits(m,D,as){
  const look=as||planLook(m), st=planStatus(m), g=D.gyms[m.id], tags=planLabelsOf(m,D.labels), hue=(tags.find(l=>l.color)||{}).color||look.color;
  const at=st.weeks?t('train.planAtWeek',{w:st.week,of:st.weeks}):t('train.planAtWeekPlain',{w:st.week});
  const word=st.s==='active'?t('plans.stActive')+', '+at:st.s==='stopped'?t('plans.stStopped')+', '+at:st.s==='done'?t('plans.stDone'):'';
  const bits=(word?['<span class="plst">'+esc(word)+'</span>']:[]).concat(tags.map(l=>'<span class="pltagw"'+(l.color?' data-c="'+l.color+'"':'')+'>'+esc(l.name)+'</span>'));
  if(!bits.length)bits.push('<span>'+esc(st.weeks?t('plans.perWeek',{n:m.days.length})+' · '+t('plans.weeksN',{n:st.weeks}):t('plans.daysN',{n:m.days.length}))+'</span>');
  if(g)bits.push('<span>'+esc(gyName(gymFace(g)))+'</span>');
  return{st:st.s,bar:'<i class="plbar"'+planHue(hue)+' aria-hidden="true"></i>'+(look.icon?planThingTile(look.icon,look.color):''),sub:planGoalHtml(m,look)+bits.join(' ')};
}
function planRowHtml(m,D,found){
  const x=planRowBits(m,D);
  return uiRow({cls:'plrow',attr:'data-plan="'+esc(m.id)+'" data-st="'+x.st+'"',pic:x.bar,raw:true,label:esc(m.name),sub:x.sub,
    del:found?'':delKey(t('train.planDeleteQ',{name:m.name}),t('train.planDeleteBody'),function(){planDeleteGo(m.id)}),
    chev:!!found,onclick:"planViewOpen('"+m.id+"')"});
}
function planDeleteGo(id){
  const m=ST.mesos.find(x=>x.id===id); if(!m)return;
  if(ST.draft&&ST.draft.mesoId===id){planDraftFirst();return}
  const at=ST.mesos.indexOf(m);
  planDelete(m);VW=null;planViewDrop(id);render();planGoneToast(m,at);
}
/* Deleted by mistake: one tap puts it back where it stood (Ivan, 25 Dec: «скасувати, якщо видали випадково»). */
function planGoneToast(m,at){
  toast(t('plans.gone',{name:m.name}),{kind:'info',action:{label:t('plans.undo'),fn:function(){if(planRestore(m,at)){VW=null;render()}}}});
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
  const gy=planGymOf(m), gymSub=gy?gyName(gymFace(gy)):gy===''?t('plans.gymAny'):t('plans.gymNone');
  /* Its own order is worth changing only among others in the same place. */
  const peers=planList().rest.filter(x=>planFolderOf(x)===fid).length;
  sheet('<div class="emhead"><h3 style="overflow-wrap:anywhere">'+esc(m.name)+'</h3></div>'+
    '<p class="tiny muted" id="planwhere" style="margin:-6px 0 12px">'+esc(head)+'</p>'+
    (look.note?'<p class="sm k-note" id="plannote" style="margin:-4px 0 12px">'+esc(look.note)+'</p>':'')+
    '<div class="menu emenu">'+
      (!m.active&&!m.archived&&st.s!=='done'?row('play',t('train.planContinue'),"planDo('resume','"+id+"')",where):'')+
      row('repeat',t('train.planRestart'),"planDo('restart','"+id+"')",t('train.planRestartSub'))+
      (m.active?row('meso',t('plans.wayAct'),"planWaySheet('"+id+"')",m.plain?t('plans.wayActSubPlain'):t('plans.wayActSub')):'')+
      row('edit',t('train.planEdit'),"planDo('edit','"+id+"')",t('plans.editSub'))+
      row('sliders',t('plans.lookAct'),"closeSheet();go('planLook',{id:'"+id+"'})",t('plans.lookActSub'))+
      row('send',t('progshare.send'),"progSendSheet('plan','"+id+"')",t('progshare.sendSub'))+
      row('copy',t('train.planDuplicate'),"planDo('dup','"+id+"')")+
      (!m.archived?row('folder',t('plans.move'),"planMoveSheet('"+id+"')",fid?planFolderById(fid).name:t('plans.noFolder')):'')+
      row('note',t('plans.tags'),"closeSheet();go('planTags',{id:'"+id+"'})",planLabelsOf(m).map(l=>l.name).join(', ')||t('plans.tagsNone'))+
      (gymIds().length>1?row('pin',t('plans.gym'),"planGymSheet('"+id+"')",gymSub):'')+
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
    /* A mesocycle not begun yet, beside one that runs; one already begun goes on whenever it is wanted. */
    if(!m.plain&&!mesoFinished(m)&&!ST.sessions.some(s=>s.mesoId===id)&&proDoor('meso',id))return;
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
      planDelete(m);VW=null;planViewDrop(id);render();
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
  const row=(fid,label,pic)=>'<button data-to="'+fid+'" aria-pressed="'+(fid===cur)+'" onclick="planMoveDo(\''+id+'\',\''+fid+'\')">'+planFolderPic(pic)+
    '<span class="grow">'+esc(label)+'</span>'+(fid===cur?icon('check',18):'')+'</button>';
  sheet('<h3 style="overflow-wrap:anywhere">'+esc(t('plans.moveTitle',{name:m.name}))+'</h3>'+
    '<div class="menu emenu" id="planmove">'+
      planFolders().map(f=>row(f.id,f.name,f.pic)).join('')+
      row('',t('plans.noFolder'),null)+
      '<button data-to="new" onclick="closeSheet();go(\'planFolder\',{move:\''+id+'\'})"><span class="emic">'+icon('plus',18)+'</span><span class="grow">'+esc(t('plans.moveNew'))+'</span></button>'+
    '</div>');
}
function planMoveDo(id,fid){
  const m=ST.mesos.find(x=>x.id===id), f=fid?planFolderById(fid):null;
  const moved=m&&planMove(m,f?f.id:'');
  closeSheet();render();
  if(moved)toast(f?t('plans.moved',{name:f.name}):t('plans.movedOut'));
}

/* Which gym it is for: a choice, never asked for when a programme is made. */
function planGymSheet(id){
  const m=ST.mesos.find(x=>x.id===id); if(!m)return;
  const cur=planGymOf(m), row=(g,label)=>'<button data-gym="'+esc(g)+'" aria-pressed="'+(g===cur)+'" onclick="planGymDo(\''+id+'\',\''+g+'\')"><span class="grow">'+esc(label)+'</span>'+(g===cur?icon('check',18):'')+'</button>';
  sheet('<h3 style="overflow-wrap:anywhere">'+esc(t('plans.gymTitle',{name:m.name}))+'</h3><div class="menu emenu" id="plangym">'+
    gymIds().map(g=>row(g,gyName(gymFace(g)))).join('')+row('',t('plans.gymAny'))+'</div>');
}
function planGymDo(id,g){planGymSet(ST.mesos.find(x=>x.id===id),g);closeSheet();render()}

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
