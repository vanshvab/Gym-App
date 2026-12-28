/* OVERHUMAN — one program, looked at before anything is done with it.
   Vanshvab, 28 Dec: «Перше, що має робитися по першому кліку, це переглянути. Я маю швидко просвайпати і вверх-вниз
   все передивитися. І відповідно уже зверху має бути 3 крапки». A tap on a program in My programs opens this page: where
   it stands, its note, then every day with every exercise and this week's sets. The ⋯ at the top opens the program's
   actions — the same sheet as before (planSheet, ui/plan-sheet.js), every action in it. The one thing most often done
   next, carrying on with it, is also the button at the bottom, as Hevy's routine page has Start under its list. */

function planViewOpen(id){go('planView',{id:id})}
/* A program deleted from its own page: the page goes with it, back to the list it was opened from. */
function planViewDrop(id){const c=NAV[NAV.length-1];if(c&&c.screen==='planView'&&(c.params||{}).id===id)NAV.pop()}
function viewPlanView(p){
  const id=String(p&&p.id||''), m=ST.mesos.find(x=>x.id===id);
  if(!m)return uiScreen({title:t('plans.title'),body:'<p class="muted sm">'+esc(t('plans.viewGone'))+'</p>'});
  const st=planStatus(m), look=planLook(m), w=viewWeek(m), x=planRowBits(m,planRowData(),look);
  const where=st.s==='done'?t('train.planFinished'):t('train.planWhere',{w:st.week,done:st.day,days:st.days});
  const exN=m.days.reduce((a,d)=>a+d.slots.length,0);
  const head='<div class="plvhead" data-st="'+st.s+'"><p class="sm plrow-sub">'+x.sub+'</p>'+
    '<p class="tiny muted" id="plvwhere">'+esc(where)+' · '+esc(t('train.planSub',{days:m.days.length,ex:exN}))+'</p></div>';
  const days=m.days.map(function(d,di){
    const done=!m.plain&&typeof dayDone==='function'&&dayDone(m,w,di);
    return'<div class="plvday" data-day="'+di+'">'+uiList(d.slots.length?d.slots.map(function(s,si){
      const e=exById(s.exId)||{name:s.exId}, tk=exTrack(e), n=plannedSets(m,di,si,w);
      const amt=!trackHasReps(tk)?fmtLen(slotSec(s)):s.repLow===s.repHigh?String(s.repLow):s.repLow+'–'+s.repHigh;
      return uiRow({raw:true,cls:'wk-wrap',attr:'data-ex="'+esc(s.exId)+'"',pic:exPic(e,40,{fig:1}),label:esc(exTitle(s.exId)),
        sub:s.note?esc(s.note):'',value:trackHasSets(tk)?t('progshare.sets',{n:n,r:amt}):amt});
    }):[uiRow({label:esc(t('dprog.empty')),raw:true})],dayBare(d.name)+(done?' ✓':''))+'</div>';
  }).join('');
  const go1=!m.active&&!m.archived&&st.s!=='done'?uiBtn(t('train.planContinue'),"planDo('resume','"+id+"')",'primary grow',' id="plvgo"'):
    !m.active&&!m.archived?uiBtn(t('train.planRestart'),"planDo('restart','"+id+"')",'primary grow',' id="plvgo"'):'';
  return uiScreen({title:m.name,compact:true,
    right:'<button type="button" class="iconbtn plain" id="plvmore" aria-haspopup="dialog" aria-label="'+esc(t('plans.viewMore'))+'" onclick="planSheet(\''+id+'\')">'+icon('more',20)+'</button>',
    body:uiStack(head,look.note?'<p class="sm" id="plvnote" style="overflow-wrap:anywhere">'+esc(look.note)+'</p>':'',days),bar:go1});
}
