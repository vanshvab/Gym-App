/* OVERHUMAN — screen: swap a movement mid-workout ("the machine is taken")
   A screen of its own, reached from the movement's menu and left with Back:
   the next step after a popup is never another popup.

   What it shows is the rules' list (domain/swap.js) straight away, so a
   lifter standing next to a busy machine never waits. If the AI answers, its
   order and its reasons replace the rule lines in the same rows — a fixed
   number of rows of a fixed height, so nothing moves under a thumb. A line
   at the bottom says which of the two the list is. "Find another" opens the
   full exercise search. */
const SWAP_UI={ei:-1,from:'',rule:[],ai:null,state:'rule'};

function viewSwap(p){
  const d=ST.draft, ei=p&&p.ei, en=d&&d.entries&&d.entries[ei];
  if(!en)return'<button class="backlink" onclick="back()">‹ '+esc(tr('Назад'))+'</button>'+
    '<p class="muted sm">'+esc(tr('Тренування вже закінчено.'))+'</p>';
  if(SWAP_UI.ei!==ei||SWAP_UI.from!==en.exId)swapLoad(ei,en.exId);
  const list=swapRows();
  let h='<button class="backlink" onclick="back()">‹ '+esc(tr('Назад'))+'</button>'+
    '<h2 class="ptitle" style="margin:6px 0 4px">'+esc(tr('Замінити вправу'))+'</h2>'+
    '<div class="swfrom">'+exPic(exById(en.exId),36)+'<span class="grow"><b>'+esc(exTitle(en.exId))+'</b>'+
    '<small>'+esc(tr('Сети, повтори й RIR лишаються ті самі'))+abbrInfo('RIR')+'</small></span></div>';
  if(!list.length){
    h+='<p class="muted sm" style="margin:14px 2px">'+esc(tr('Схожих вправ на ті самі м’язи немає — знайди іншу вручну.'))+'</p>';
  } else {
    h+='<div class="sectitle">'+esc(tr('На ті самі м’язи'))+'</div><div class="card swlist" id="swlist">'+swapListHTML(list)+'</div>'+
      '<p class="tiny dim" id="swsrc" style="margin:8px 2px 0">'+esc(tr(swapSrcLine()))+'</p>';
  }
  h+='<button class="btn block" style="margin-top:16px" onclick="swapSearch()">'+icon('search',16)+' '+esc(tr('Знайти іншу вправу'))+'</button>';
  return h;
}
/* The rows the screen shows: the AI's pick when there is one, the rules'
   top five otherwise. Always the rules' candidates, in either case. */
function swapRows(){
  if(SWAP_UI.ai&&SWAP_UI.ai.pick)return SWAP_UI.ai.pick.map(p=>({id:p.id,ai:p.why}));
  return SWAP_UI.rule.slice(0,SWAP_SHOW).map(c=>({id:c.id,why:c.why}));
}
function swapListHTML(list){
  return list.map(c=>{
    const e=exById(c.id); if(!e)return'';
    const line=c.ai!=null?esc(c.ai):esc(swapWhyLine(c.why).map(tr).join(' · '));
    return'<button class="swrow" onclick="swapTake(\''+esc(c.id)+'\')">'+exPic(e,40)+
      '<span class="grow"><b>'+esc(exShown(e))+'</b><small>'+line+'</small></span>'+icon('fwd',16)+'</button>';
  }).join('');
}
function swapSrcLine(){
  if(SWAP_UI.ai&&SWAP_UI.ai.pick)return'Порядок і причини — від AI, з переліку, який склали правила.';
  if(SWAP_UI.state==='asking')return'Підбираю найкращі варіанти…';
  if(SWAP_UI.state==='limit')return'Ліміт AI на сьогодні вичерпано — підібрано за правилами.';
  return'Підібрано за правилами: ті самі м’язи, схожий рух, доступне обладнання.';
}
function swapLoad(ei,from){
  const d=ST.draft;
  SWAP_UI.ei=ei; SWAP_UI.from=from; SWAP_UI.ai=null;
  SWAP_UI.rule=swapCandidates(from,{taken:d.entries.map(x=>x.exId)});
  SWAP_UI.state=(SWAP_UI.rule.length>=2&&signedIn())?'asking':'rule';
  if(SWAP_UI.state!=='asking')return;
  aiSwapRank(from,SWAP_UI.rule).then(r=>{
    if(SWAP_UI.from!==from||SWAP_UI.ei!==ei)return;          // the screen moved on
    if(r&&r.pick)SWAP_UI.ai=r;
    SWAP_UI.state=r&&r.off&&r.reason==='limit'?'limit':(r&&r.pick?'ai':'rule');
    /* In place: same rows, same heights, nothing jumps. */
    const box=document.getElementById('swlist'), src=document.getElementById('swsrc');
    if(box)box.innerHTML=swapListHTML(swapRows());
    if(src)src.textContent=tr(swapSrcLine());
  });
}
function swapTake(id){
  const ei=SWAP_UI.ei;
  if(draftSwap(ST.draft,ei,id)<0)return;
  save();
  SWAP_UI.ei=-1;SWAP_UI.from='';
  back();
}
function swapSearch(){
  const ei=SWAP_UI.ei;
  pickExercise(function(id){if(draftSwap(ST.draft,ei,id)>=0){save();SWAP_UI.ei=-1;SWAP_UI.from='';back()}});
}
