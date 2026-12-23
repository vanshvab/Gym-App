/* OVERHUMAN — building your own plan opens the editor itself

   Four questions used to stand before it in a sheet: how the plan runs, its name, the diet goal, the days a week. The
   editor holds the name and the days, "How do you want to train?" after it asks how the plan runs, so three were asked
   twice (Ivan, 23 Dec: «Тобто нічого зайвого бути не має. Дублікатів також»). The fourth, the goal, is a row of the
   editor (lkEditor, ui/screen-plan-look.js) that opens the sheet below. The start is the one the sheet gave: no name,
   three empty days, a mesocycle, the goal as it stands. */
const MB_DAYS=3;   // days a week an own plan starts with, as the sheet had it
function mbQuick(from){
  if(proDoor())return;
  if(from)return openBuilder(from);
  /* a plan half built is not written over by one tap */
  const d=(ST.planDraft||{}).mb;
  if(d&&(d.days||[]).some(x=>(x.slots||[]).length))
    return sheet('<h3>'+esc(t('look.haveT'))+'</h3><p class="sm muted" style="margin-top:8px">'+esc(t('look.haveS',{n:d.name||t('look.my')}))+'</p>'+
      uiStack(uiBtn(t('look.haveGo'),"closeSheet();mbResume()&&go('mesoNew')",'primary'),uiBtn(t('look.haveNew'),'mbFresh()','ghost')));
  mbFresh();
}
function mbFresh(){
  if(SHEET)closeSheet();
  newBuilder();
  MB.days=Array.from({length:MB_DAYS},(_,i)=>({name:t('look.addDay')+' '+(i+1),slots:[]}));
  mbKeep();go('mesoNew');window.scrollTo(0,0);
}
/* What the plan is eaten for. The answer is offered as a change of goal with a confirmation, never switched here
   (goalAskLater, ui/screen-strategy.js); the calories themselves are set in Strategy. */
function mbGoalSheet(){
  sheet('<h3>'+esc(t('look.goQ'))+'</h3><div class="stack" style="gap:8px;margin-top:12px" role="radiogroup" aria-label="'+esc(t('look.goQ'))+'">'+
    DIET_KINDS.map(k=>'<button type="button" class="choice" role="radio" aria-checked="'+(ST.profile.goal===k)+'" onclick="mbGoal(\''+k+'\')"><span class="dot"></span><span class="grow"><b>'+esc(DIET_KIND_N[k])+'</b>'+
      '<span class="tiny dim" style="display:block;margin-top:3px">'+esc(obnT('look.go_'+k))+'</span></span></button>').join('')+'</div>'+
    '<p class="tiny muted" style="margin:12px 0 0">'+esc(t('look.goS'))+'</p>');
}
function mbGoal(k){closeSheet();goalAskLater(k)}
