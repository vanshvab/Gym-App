/* OVERHUMAN — screen: swap a movement mid-workout ("the machine is taken")
   A screen of its own, reached from the movement's menu and left with Back:
   the next step after a popup is never another popup.

   What it shows is the rules' list (domain/swap.js) straight away, so a
   lifter standing next to a busy machine never waits. If the AI answers, its
   order and its reasons replace the rule lines in the same rows — a fixed
   number of rows of a fixed height, so nothing moves under a thumb. A line
   at the bottom says which of the two the list is. "Find another" opens the
   full exercise search. */
const SWAP_UI={p:null,ei:-1,from:'',rule:[],near:[],ai:null,state:'rule',step:'why',busy:false,gone:false,why:''};

function viewSwap(p){
  const d=ST.draft, ei=p&&p.ei, en=d&&d.entries&&d.entries[ei];
  /* Reached after the workout ended (Back, a reload): say so and give the
     way out, never a bare line (design audit D6). */
  if(!en)return uiScreen({title:t('swap.title'),body:
    uiList([uiRow({label:esc(t('swap.over')),sub:esc(t('swap.overSub')),raw:true,cls:'wk-wrap'}),
            uiRow({label:esc(t('swap.toTrain')),raw:true,chev:true,onclick:"NAV=[];setTab('train')"})])});
  /* A new visit (its own params object) starts at the question again. */
  if(SWAP_UI.p!==p||SWAP_UI.ei!==ei||SWAP_UI.from!==en.exId){SWAP_UI.p=p;SWAP_UI.step='why';SWAP_UI.busy=false;SWAP_UI.gone=false;SWAP_UI.why='';swapLoad(ei,en.exId)}
  if(SWAP_UI.step==='why')return swapWhyView(en);
  const list=swapRows();
  /* RIR is explained by a row of its own: an (i) inside a line is a 17 px tap. */
  const from=uiList([uiRow({pic:exPic(exById(en.exId),36),label:esc(exTitle(en.exId)),sub:esc(t('swap.keeps')),raw:true,cls:'wk-wrap'}),
    uiRow({label:esc(t('swap.whatRir')),raw:true,chev:true,onclick:'abbrSheet(ABBR_KEY.RIR)'})]);
  const near=!list.length&&SWAP_UI.near.length?swapNearHTML():'';
  const body=list.length
    ?'<div id="swlist" class="wk-flat">'+swapListHTML(list)+'</div>'
    :(near||uiList([uiRow({label:esc(t('swap.none')),raw:true,cls:'wk-wrap'})]));
  const plain=SWAP_UI.why==='plain'?uiList([uiRow({label:esc(t('swap.plainNote')),raw:true,cls:'wk-wrap'})]):'';
  return uiScreen({title:t('swap.title'),body:from+plain+body+
    uiList([uiRow({pic:icon('search',20),label:esc(t('swap.find')),raw:true,chev:true,onclick:'swapSearch()'})])+
    (list.length?'<p class="k-sub wk-src" id="swsrc">'+swapSrcHtml()+'</p>':'')});
}
/* The first step: why. One list of rows, no popup: what the swap changes
   depends on the answer (domain/swap.js, swapReasons). */
function swapWhyView(en){
  const WORDS={later:['swap.rLater','swap.rLaterSub'],busy:['swap.rBusy','swap.rBusySub'],gone:['swap.rGone','swap.rGoneSub'],
    hurts:['swap.rHurts','swap.rHurtsSub'],nofeel:['swap.rNofeel','swap.rNofeelSub'],plain:['swap.rPlain','swap.rPlainSub']};
  const rows=swapReasons(en.exId).map(k=>
    uiRow({label:esc(t(WORDS[k][0])),sub:esc(t(WORDS[k][1])),raw:true,chev:true,cls:'wk-wrap',onclick:"swapWhy('"+k+"')"}));
  return uiScreen({title:t('swap.title'),body:
    uiList([uiRow({pic:exPic(exById(en.exId),36),label:esc(exTitle(en.exId)),raw:true,cls:'wk-wrap'})])+
    '<p class="k-sub">'+esc(t('swap.why'))+'</p>'+uiList(rows)});
}
function swapWhy(k){
  const d=ST.draft, ei=SWAP_UI.ei, en=d&&d.entries&&d.entries[ei]; if(!en)return;
  if(k==='later'){
    const at=draftLater(d,ei);
    if(at<0){toast(t('swap.none'),{kind:'warn'});return}
    save();SWAP_UI.ei=-1;SWAP_UI.from='';back();
    toast(t('swap.laterDone'));
    requestAnimationFrame(function(){logShowEntry(at)});
    return;
  }
  SWAP_UI.why=k;SWAP_UI.step='list';
  if(k==='busy')SWAP_UI.busy=true;
  if(k==='gone')SWAP_UI.gone=true;
  if(k==='hurts'){exHurts(en.exId,swapArea(en.exId));toast(t('swap.hurtsDone'))}
  swapLoad(ei,en.exId,true);
  render();
}
/* Nothing fits exactly: the nearest, each with what changes. */
function swapNearHTML(){
  return uiList([uiRow({label:esc(t('swap.noExact')),sub:esc(t('swap.nearSub')),raw:true,cls:'wk-wrap'})].concat(
    SWAP_UI.near.map(n=>{
      const e=exById(n.id); if(!e)return'';
      const line=n.changes.map(c=>t(c==='helpers'?'swap.chHelpers':'swap.chType')).join(' · ');
      return uiRow({pic:exPic(e,40),label:esc(exShown(e)),sub:esc(line),raw:true,chev:true,cls:'wk-wrap',onclick:"swapTake('"+esc(n.id)+"')"});
    })));
}
/* The rows the screen shows: the AI's pick when there is one, the rules'
   top five otherwise. Always the rules' candidates, in either case. */
function swapRows(){
  if(SWAP_UI.ai&&SWAP_UI.ai.pick)return SWAP_UI.ai.pick.map(p=>({id:p.id,ai:p.why}));
  return SWAP_UI.rule.slice(0,SWAP_SHOW).map(c=>({id:c.id,why:c.why}));
}
function swapListHTML(list){
  /* A fixed number of rows of the kit's height: the AI's answer replaces the
     lines in place, nothing moves under a thumb. */
  return uiList(list.map(c=>{
    const e=exById(c.id); if(!e)return'';
    const line=c.ai!=null?c.ai:swapWhyKeys(c.why).map(k=>t(k)).join(' · ');
    return uiRow({pic:exPic(e,40),label:esc(exShown(e)),sub:esc(line),raw:true,chev:true,cls:'wk-wrap',onclick:"swapTake('"+esc(c.id)+"')"});
  }),t('swap.same'));
}
/* While the AI is still ordering the list, the line says so with the kit's
   spinner; the rule-made list is already on screen under it. */
function swapSrcHtml(){
  const k=swapSrcKey();
  if(k==='swap.srcLimit')return esc(t(k,{why:aiLimitText(SWAP_UI.limit)}));
  return k==='swap.srcAsking'?uiWaitIn(t('swap.srcAsking')):esc(t(k));
}
function swapSrcKey(){
  if(SWAP_UI.ai&&SWAP_UI.ai.pick)return'swap.srcAi';
  if(SWAP_UI.state==='asking')return'swap.srcAsking';
  if(SWAP_UI.state==='limit')return'swap.srcLimit';
  return'swap.srcRule';
}
function swapLoad(ei,from,keep){
  const d=ST.draft, en=d.entries[ei], lv=ST.profile.level&&ST.profile.level.strength;
  SWAP_UI.ei=ei; SWAP_UI.from=from; SWAP_UI.ai=null;
  const o={taken:d.entries.map(x=>x.exId),busy:SWAP_UI.busy,level:lv,lo:en.tgt&&en.tgt.lo,hi:en.tgt&&en.tgt.hi};
  SWAP_UI.rule=swapCandidates(from,o);
  SWAP_UI.near=SWAP_UI.rule.length?[]:swapNear(from,o);
  if(!keep&&SWAP_UI.step==='why')return;                 // the answer to "why" comes first, the AI is asked after it
  SWAP_UI.state=(SWAP_UI.rule.length>=2&&signedIn())?'asking':'rule';
  if(SWAP_UI.state!=='asking')return;
  aiSwapRank(from,SWAP_UI.rule).then(r=>{
    if(SWAP_UI.from!==from||SWAP_UI.ei!==ei)return;          // the screen moved on
    if(r&&r.pick)SWAP_UI.ai=r;
    SWAP_UI.state=r&&r.off&&r.reason==='limit'?'limit':(r&&r.pick?'ai':'rule');
    SWAP_UI.limit=SWAP_UI.state==='limit'?r:null;
    /* In place: same rows, same heights, nothing jumps. */
    const box=document.getElementById('swlist'), src=document.getElementById('swsrc');
    if(box)box.innerHTML=tr(swapListHTML(swapRows()));
    if(src)src.innerHTML=tr(swapSrcHtml());
  });
}
function swapTake(id){swapPick(SWAP_UI.ei,id)}
function swapSearch(){
  const ei=SWAP_UI.ei;
  pickExercise(function(id){swapPick(ei,id)});
}
/* The swap is in place. With sets already done, one short question first:
   move them with it, or keep them under the old movement and put the new one
   after it (domain/swap.js draftSwap). A choice of two, no typing: a popup
   over this screen, never over another popup. */
function swapPick(ei,id){
  const d=ST.draft, en=d&&d.entries&&d.entries[ei];
  if(!en||!exById(id)||en.exId===id)return;
  const n=en.sets.filter(s=>s.done).length;
  if(!n){swapApply(ei,id,'all');return}
  const q="'"+esc(id)+"'", nw=exShown(exById(id)), old=exShown(exById(en.exId));
  sheet('<h3>'+esc(t('swapq.title',{n}))+'</h3>'+
    uiList([
      uiRow({label:esc(t('swapq.all')),sub:esc(t('swapq.allSub',{name:nw})),raw:true,chev:true,cls:'wk-wrap',onclick:'swapApply('+ei+','+q+",'all')"}),
      uiRow({label:esc(t('swapq.keep',{name:old})),sub:esc(t('swapq.keepSub',{name:nw})),raw:true,chev:true,cls:'wk-wrap',onclick:'swapApply('+ei+','+q+",'keep')"})]));
}
function swapApply(ei,id,how){
  const d=ST.draft, from=d.entries[ei]&&d.entries[ei].exId;
  const at=draftSwap(d,ei,id,how);
  if(at<0)return;
  const m=ST.mesos.find(x=>x.id===d.mesoId), gone=SWAP_UI.gone, rec=gone?swapGone(m,from,id):null;
  /* The slot's planned movement, to count how often it is replaced by the same one. */
  const planned=d.entries[at].was||from, run=gone?{ask:false}:swapNote(planned,id);
  save();
  if($('#scrim .sheetc'))closeSheet();
  SWAP_UI.ei=-1;SWAP_UI.from='';
  back();
  if(gone)toast(t('swap.goneDone'),{action:{label:t('swap.undo'),fn:function(){swapGoneUndo(m,rec);toast(t('swap.goneBlock')+' ✕',{kind:'info'})}}});
  else if(run.ask)swapPermSheet(planned,id);
  /* Back in the logger where the lifter was; the movement just swapped is
     brought into view, smoothly, only if it is not there already. */
  requestAnimationFrame(function(){logShowEntry(at)});
}

/* Asked once, after the third identical swap: a short answer with no typing,
   over the logger, never over another popup. Either answer is stored. */
function swapPermSheet(from,to){
  const f="'"+esc(from)+"'", n={from:exShown(exById(from)),to:exShown(exById(to))};
  sheet('<h3>'+esc(t('swap.permQ'))+'</h3>'+
    uiList([
      uiRow({label:esc(t('swap.permSub',n)),raw:true,cls:'wk-wrap'}),
      uiRow({label:esc(t('swap.permYes')),raw:true,chev:true,onclick:'swapPerm('+f+',true)'}),
      uiRow({label:esc(t('swap.permNo')),raw:true,chev:true,onclick:'swapPerm('+f+',false)'})]));
}
function swapPerm(from,yes){
  swapAnswer(from,yes);closeSheet();
  const r=swapRun(from);
  if(yes&&r)toast(t('swap.permDone',{from:exShown(exById(from)),to:exShown(exById(r.to))}));
}
