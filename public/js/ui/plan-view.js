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
    (viewOf('plans.viewTapped',false)?'':'<p class="tiny muted" id="plvhint">'+esc(t('plans.viewHint'))+'</p>')+'</div>';
  const days=m.days.map(function(d,di){
    const done=!m.plain&&dayDone(m,w,di);
    return'<div class="plvday" data-day="'+di+'">'+uiList(d.slots.length?d.slots.map(function(s,si){
      const e=exById(s.exId)||{name:s.exId}, tk=exTrack(e), n=plannedSets(m,di,si,w);
      const amt=!trackHasReps(tk)?fmtLen(slotSec(s)):s.repLow===s.repHigh?String(s.repLow):s.repLow+'–'+s.repHigh;
      return uiRow({raw:true,cls:'wk-wrap',attr:'data-ex="'+esc(s.exId)+'" data-slot="'+di+'.'+si+'"',pic:exPic(e,40,{fig:1}),label:esc(exTitle(s.exId)),
        sub:s.note?esc(s.note):'',value:trackHasSets(tk)?t('progshare.sets',{n:n,r:amt}):amt,onclick:"planViewSlot('"+id+"',"+di+','+si+')'});
    }):[uiRow({label:esc(t('dprog.empty')),raw:true})],dayBare(d.name)+(done?' ✓':''))+'</div>';
  }).join('');
  const undo=planViewChanged(m)?'<button type="button" class="k-btn" id="plvundo" aria-label="'+esc(t('plans.viewUndoL'))+'" onclick="planViewUndo()">'+icon('undo',20)+'</button>':'';
  const go1=!m.active&&!m.archived&&st.s!=='done'?uiBtn(t('train.planContinue'),"planDo('resume','"+id+"')",'primary grow',' id="plvgo"'):
    !m.active&&!m.archived?uiBtn(t('train.planRestart'),"planDo('restart','"+id+"')",'primary grow',' id="plvgo"'):'';
  return uiScreen({title:m.name,
    right:'<button type="button" class="k-btn ghost sm" id="plvedit" onclick="go(\'mesoEdit\',{id:\''+id+'\'})">'+esc(t('plans.viewEdit'))+'</button>'+
      '<button type="button" class="iconbtn plain" id="plvmore" aria-haspopup="dialog" aria-label="'+esc(t('plans.viewMore'))+'" onclick="planSheet(\''+id+'\')">'+icon('more',20)+'</button>',
    body:uiStack(head,look.note?'<p class="sm" id="plvnote" style="overflow-wrap:anywhere">'+esc(look.note)+'</p>':'',days),
    bar:undo||go1?undo+go1:''});
}
