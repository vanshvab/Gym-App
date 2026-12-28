/* OVERHUMAN — one program, looked at first and changed in place.
   Vanshvab, 28 Dec: «Перше, що має робитися по першому кліку, це переглянути. Я маю швидко просвайпати і вверх-вниз
   все передивитися. І відповідно уже зверху має бути 3 крапки», then, of the picture: «по кліку на програму я хочу відразу
   відкрити цю програму, щоб бачити скільки сетів … і відразу там міняти все», «можна із кнопкою редагувати, але … логічно.
   І щоб було зрозуміло», «щоб не було можливості напартачити випадково».
   So a tap on a program in My programs opens this page: where it stands, its note, then every day with every exercise and
   this week's sets. A tap on an exercise opens its sheet — sets, reps, rest, note, swap, remove (peSlot, ui/screen-meso.js,
   the editor's own) — so a scroll never changes a number: nothing on the list itself takes a change. Edit at the top opens
   the whole editor (days, order, adding); the ⋯ opens the program's actions, the same sheet as before (planSheet), every
   action in it. Whatever was changed here shows Undo in the bar until the page is left, and Undo puts the program back as
   it was when the page opened. The one thing most often done next, carrying on with it, is the button at the bottom, as
   Hevy's routine page has Start under its list. */

/* What the program was when its page opened (domain/plan-undo.js planShot), for Undo. Memory only: an undo is offered
   while the page is open, not kept. */
let PLV_SNAP=null;
function planViewOpen(id){
  const m=ST.mesos.find(x=>x.id===id);
  PLV_SNAP=m?{id:id,a:planShot(m)}:null;
  go('planView',{id:id});
}
/* A program deleted from its own page: the page goes with it, back to the list it was opened from. */
function planViewDrop(id){const c=NAV[NAV.length-1];if(c&&c.screen==='planView'&&(c.params||{}).id===id)NAV.pop()}
/* Changed since the page opened? Counted from the program itself, so a change made and then made back offers nothing. */
function planViewChanged(m){
  if(!PLV_SNAP||PLV_SNAP.id!==m.id)return false;
  const b=planShot(m), a=PLV_SNAP.a;
  return planCanon(a.m)!==planCanon(b.m)||Object.keys(b.notes).some(k=>planCanon(a.notes[k])!==planCanon(b.notes[k]));
}
function planViewUndo(){
  const m=PLV_SNAP&&ST.mesos.find(x=>x.id===PLV_SNAP.id); if(!m||!planViewChanged(m))return;
  const a=PLV_SNAP.a, b=planShot(m), ids=Object.keys(b.notes).filter(k=>planCanon(a.notes[k])!==planCanon(b.notes[k]));
  planPutBack(m,a,ids);haptic('tap');render();toast(t('plans.viewUndone'));
}
/* One exercise: the editor's sheet, with the sets as a row of their own. */
function planViewSlot(id,di,si){PE=id;if(!viewOf('plans.viewTapped',false))viewSet('plans.viewTapped',true);peSlot(di,si,{sets:true})}
function pvSets(d){
  const p=window.__pe, m=peM(); if(!p||!m)return;
  const w=viewWeek(m), n=Math.max(0,Math.min(SLOT_MAX,plannedSets(m,p.di,p.si,w)+d));
  setPlannedFrom(m,p.di,p.si,w,n);haptic('tap');
  const v=$('#pe_sv'); if(v)v.textContent=plannedSets(m,p.di,p.si,w);
  peRedraw();
}
function viewPlanView(p){
  const id=String(p&&p.id||''), m=ST.mesos.find(x=>x.id===id);
  if(!m)return uiScreen({title:t('plans.title'),body:'<p class="muted sm">'+esc(t('plans.viewGone'))+'</p>'});
  if(!PLV_SNAP||PLV_SNAP.id!==id)PLV_SNAP={id:id,a:planShot(m)};   // reached by Back or a reload, not through the list
  const st=planStatus(m), look=planLook(m), w=viewWeek(m), x=planRowBits(m,planRowData(),look);
  const where=st.s==='done'?t('train.planFinished'):t('train.planWhere',{w:st.week,done:st.day,days:st.days});
  const exN=m.days.reduce((a,d)=>a+d.slots.length,0);
  const head='<div class="plvhead" data-st="'+st.s+'"><p class="sm plrow-sub">'+x.sub+'</p>'+
    '<p class="tiny muted" id="plvwhere">'+esc(where)+' · '+esc(t('train.planSub',{days:m.days.length,ex:exN}))+'</p>'+
'</div>';
  const days=m.days.map(function(d,di){
    const done=!m.plain&&dayDone(m,w,di);
    return'<div class="plvday" data-day="'+di+'">'+uiList(d.slots.length?d.slots.map(function(s,si){
      const e=exById(s.exId)||{name:s.exId}, tk=exTrack(e), n=plannedSets(m,di,si,w), amt=plvAmount(s,tk);
      return uiRow({raw:true,cls:'wk-wrap',attr:'data-ex="'+esc(s.exId)+'" data-slot="'+di+'.'+si+'"',pic:exPic(e,40,{fig:1}),label:esc(exTitle(s.exId)),
        sub:esc([trackHasSets(tk)?t('plans.cardRest',{t:fmtDur(restFor(s))}):'',s.note||''].filter(Boolean).join(' · ')),
        value:trackHasSets(tk)?t('progshare.sets',{n:n,r:amt}):amt,onclick:"planViewSlot('"+id+"',"+di+','+si+')'});
    }):[uiRow({label:esc(t('dprog.empty')),raw:true})],dayBare(d.name)+(done?' ✓':''))+'</div>';
  }).join('');
  const undo=planViewChanged(m)?'<button type="button" class="k-btn" id="plvundo" aria-label="'+esc(t('plans.viewUndoL'))+'" onclick="planViewUndo()">'+icon('undo',20)+'</button>':'';
  const go1=!m.active&&!m.archived&&st.s!=='done'?uiBtn(t('train.planContinue'),"planDo('resume','"+id+"')",'primary grow',' id="plvgo"'):
    !m.active&&!m.archived?uiBtn(t('train.planRestart'),"planDo('restart','"+id+"')",'primary grow',' id="plvgo"'):'';
  return uiScreen({title:m.name,
    right:'<button type="button" class="k-btn ghost sm" id="plvedit" onclick="planEditOpen(\''+id+'\')">'+esc(t('plans.viewEdit'))+'</button>'+
      '<button type="button" class="iconbtn plain" id="plvmore" aria-haspopup="dialog" aria-label="'+esc(t('plans.viewMore'))+'" onclick="planSheet(\''+id+'\')">'+icon('more',20)+'</button>',
    body:uiStack(head,look.note?'<p class="sm" id="plvnote" style="overflow-wrap:anywhere">'+esc(look.note)+'</p>':'',days),
    bar:undo||go1?undo+go1:''});
}

/* ---------- the program as cards, the way Hevy shows a routine ----------
   Vanshvab, 28 Dec, of the second picture: «в Heavy зручніше можна редагувати тренування, яке переглядаєш. Зроби за тим
   самим принципом». Hevy's routine page is each exercise as a card — picture, name, rest, then its sets as rows — and Edit
   turns the same cards editable in place: a set added or taken off under the card, the exercise's ⋯ to replace, move or
   remove it, Add exercise under the day, and nothing kept until Save; Cancel puts it all back. Here the same: the page and
   the edit screen draw one card (plvCard), the edit screen with its controls. Every change goes through the domain's own
   functions (domain/plan-edit.js, meso.js) on the program itself, as the editor's do, and Cancel puts the program back from
   the picture taken when Edit opened (domain/plan-undo.js planShot / planPutBack), sessions and notes included. */
function plvAmount(s,tk){return!trackHasReps(tk)?fmtLen(slotSec(s)):s.repLow===s.repHigh?String(s.repLow):s.repLow+'–'+s.repHigh}
/* One exercise on the edit screen, drawn the way the live workout draws one (ui/screen-train.js): the same header, the same
   chips, the same set table and the same Add set / − Set under it, so editing a program looks and works like logging it.
   Columns: the set, what was done in it last time, the reps it asks for (a tap opens the reps). */
function plvCard(m,di,si,w){
  const s=m.days[di].slots[si], e=exById(s.exId)||{name:s.exId}, tk=exTrack(e), hs=trackHasSets(tk), n=hs?plannedSets(m,di,si,w):1;
  const amt=plvAmount(s,tk), last=planLast(m,di,si), open="plvEditSlot("+di+','+si+')';
  const prev=i=>{const x=last&&last.sets[i];return x?(trackHasReps(tk)?(+x.w>0?fmtNum(wShow(x.w,s.exId))+' × ':'')+x.reps:fmtLen(x.sec||0)):'—'};
  return'<section class="exblock plxe" data-slot="'+di+'.'+si+'" data-ex="'+esc(s.exId)+'">'+
    '<div class="exhead">'+uiExBtn({id:s.exId,size:34,place:'plan',cls:'exname',onclick:"go('ex',{id:'"+s.exId+"'})"})+
      '<button type="button" class="iconbtn plain" aria-label="'+esc(t('plans.exReplace'))+'" onclick="plvExDo(\'replace\','+di+','+si+')">'+icon('repeat',20)+'</button>'+
      '<button type="button" class="iconbtn plain plx-more" aria-label="'+esc(t('plans.exActs',{name:exTitle(s.exId)}))+'" onclick="plvExMenu('+di+','+si+')">'+icon('more',22)+'</button></div>'+
    '<div class="exchips">'+(hs?'<button type="button" class="chipbtn" onclick="'+open+'">'+icon('timer',16)+'<span>'+esc(t('plans.cardRest',{t:fmtDur(restFor(s))}))+'</span></button>':'')+
      '<button type="button" class="chipbtn" onclick="'+open+'">'+icon('note',16)+'<span>'+esc(s.note?s.note:t('plans.noteChip'))+'</span></button></div>'+
    '<div class="sets plsets"><div class="sethead"><span>'+esc(t('plans.colSet'))+'</span><span>'+esc(t('plans.colPrev'))+'</span><span>'+esc(trackHasReps(tk)?t('plans.colReps'):t('plans.colTime'))+'</span></div>'+
      Array.from({length:n},(_,i)=>'<div class="setrow"><span class="n">'+(i+1)+'</span><div class="prev">'+esc(prev(i))+'</div>'+
        '<button type="button" class="plx-v" aria-label="'+esc(t('plans.repsOf',{n:i+1}))+'" onclick="'+open+'">'+esc(amt)+'</button></div>').join('')+'</div>'+
    (hs?'<div class="row plx-sets"><button type="button" class="btn sm grow" data-act="addset" onclick="plvSet('+di+','+si+',1)"'+(n>=SLOT_MAX?' disabled':'')+'>'+icon('plus',16)+esc(t('plans.addSet'))+'</button>'+
      (n>1?'<button type="button" class="btn sm" data-act="dropset" aria-label="'+esc(t('train.dropSetA'))+'" onclick="plvSet('+di+','+si+',-1)">'+esc(t('train.dropSet'))+'</button>':'')+'</div>':'')+
  '</section>';
}

/* The edit screen. PLE: the program's picture when Edit opened, to put back on Cancel. Memory only, as the undo is. */
let PLE=null;
function planEditOpen(id){const m=ST.mesos.find(x=>x.id===id);if(!m)return;PLE={id:id,a:planShot(m)};go('planEdit',{id:id})}
function plvEditM(){return PLE&&ST.mesos.find(x=>x.id===PLE.id)}
function plvEditChanged(){
  const m=plvEditM(); if(!m)return false;
  const b=planShot(m), a=PLE.a;
  return planCanon(a.m)!==planCanon(b.m)||Object.keys(b.notes).some(k=>planCanon(a.notes[k])!==planCanon(b.notes[k]));
}
function plvRedraw(){const y=window.scrollY;render();window.scrollTo(0,y)}
function plvSet(di,si,d){
  const m=plvEditM(); if(!m)return; const w=viewWeek(m);
  setPlannedFrom(m,di,si,w,plannedSets(m,di,si,w)+d);haptic('tap');plvRedraw();
}
function plvEditSlot(di,si){const m=plvEditM();if(!m)return;PE=m.id;peSlot(di,si,{sets:true})}
function plvExMenu(di,si){
  const m=plvEditM(), d=m&&m.days[di], s=d&&d.slots[si]; if(!s)return;
  const b=(act,ic,label,fn,cls)=>'<button class="'+(cls||'')+'" data-act="'+act+'" onclick="'+fn+'"><span class="emic">'+icon(ic,18)+'</span><span class="grow">'+esc(label)+'</span></button>';
  sheet('<div class="emhead"><h3 style="overflow-wrap:anywhere">'+esc(exTitle(s.exId))+'</h3></div><div class="menu emenu">'+
    b('replace','repeat',t('plans.exReplace'),'plvExDo(\'replace\','+di+','+si+')')+
    (si>0?b('up','up',t('plans.exUp'),'plvExDo(\'up\','+di+','+si+')'):'')+
    (si<d.slots.length-1?b('down','down',t('plans.exDown'),'plvExDo(\'down\','+di+','+si+')'):'')+
    b('remove','trash',t('plans.exRemove'),'plvExDo(\'remove\','+di+','+si+')','danger')+'</div>');
}
function plvExDo(what,di,si){
  const m=plvEditM(); if(!m){closeSheet();return}
  const name=exTitle(m.days[di].slots[si].exId);
  if(what==='replace'){pickExercise(function(id){planSwapSlot(plvEditM(),di,si,id);closeSheet();plvRedraw()});return}
  if(what==='up'||what==='down'){planMoveSlot(m,di,si,si+(what==='up'?-1:1));closeSheet();plvRedraw();return}
  if(what==='remove')confirmSheet(t('plans.exRemoveQ',{name:name}),t('plans.exRemoveBody'),t('plans.exRemove'),function(){planDropSlot(plvEditM(),di,si);closeSheet();plvRedraw()});
}
function plvAddEx(di){
  pickExercise(function(id){const m=plvEditM();if(!m)return;planAddSlot(m,di,id);closeSheet();plvRedraw()});
}
function plvEditSave(){
  const m=plvEditM(); PLE=null;
  if(m)toast(t('plans.editSaved'),{kind:'ok'});
  haptic('ok');navBack();
}
function plvEditCancel(){
  const m=plvEditM();
  if(!m||!plvEditChanged()){PLE=null;navBack();return}
  confirmSheet(t('plans.discardQ'),t('plans.discardBody'),t('plans.discardYes'),function(){
    const a=PLE.a, b=planShot(m), ids=Object.keys(b.notes).filter(k=>planCanon(a.notes[k])!==planCanon(b.notes[k]));
    planPutBack(m,a,ids);PLE=null;closeSheet();navBack();
  });
}
/* The browser's back on the edit screen (ui/nav.js navStepBack): with something changed it asks, as Back does. */
function planEditLeave(){
  const c=NAV[NAV.length-1];
  if(!c||c.screen!=='planEdit'||!plvEditChanged())return false;
  plvEditCancel();return true;
}
function viewPlanEdit(p){
  const id=String(p&&p.id||''), m=ST.mesos.find(x=>x.id===id);
  if(!m)return uiScreen({title:t('plans.title'),body:'<p class="muted sm">'+esc(t('plans.viewGone'))+'</p>'});
  if(!PLE||PLE.id!==id)PLE={id:id,a:planShot(m)};   // after a reload the picture starts again from here
  const w=viewWeek(m), changed=plvEditChanged();
  const days=m.days.map((d,di)=>'<div class="plvday" data-day="'+di+'"><h3 class="k-sec">'+esc(dayBare(d.name))+'</h3>'+
    d.slots.map((_,si)=>plvCard(m,di,si,w)).join('')+
    '<button type="button" class="btn block" data-act="addex" onclick="plvAddEx('+di+')">'+icon('plus',18)+esc(t('plans.addEx'))+'</button></div>').join('');
  return uiScreen({back:'plvEditCancel()',compact:true,title:t('plans.editTitle'),
    right:'<button type="button" class="k-btn ghost sm'+(changed?'':' k-idle')+'" id="plesave"'+(changed?'':' aria-hidden="true" tabindex="-1"')+' onclick="plvEditSave()">'+esc(t('plans.editSave'))+'</button>',
    body:uiStack(days,
      uiList([uiRow({raw:true,label:esc(t('plans.editMore')),sub:esc(t('plans.editMoreSub')),chev:true,onclick:"go('mesoEdit',{id:'"+id+"'})"})]))});
}
