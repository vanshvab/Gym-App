/* OVERHUMAN — "I'm ill" on the gym screen: the row, the card while it lasts, and coming back (domain/ill.js).
   The mock-up Ivan saw on 26 Dec 2026: a row under the day card, a rest card in its place, a sheet after "I'm better". */
function illRow(){return'<div id="illrow">'+uiList([uiRow({label:t('ill.row'),sub:t('ill.rowSub'),chev:true,onclick:'illMark()'})])+'</div>'}
function illMark(){if(illStart()){haptic('tap');VW=null;render()}}

/* In place of the day card. The day it names is the one the plan would give today. */
function illCard(m,w,i){
  const e=illNow();
  return'<div class="hero dc dy rest ill" id="illcard" data-next="'+i+','+w+'"><div class="dy-pic" aria-hidden="true"><img class="gy-sc" src="/img/places/armchair.webp" alt=""></div><div class="dy-in">'+
    '<div class="dy-n">'+esc(t('ill.day',{n:illDay(e)}))+'</div>'+dyName(t('ill.rest'))+
    '<div class="dy-next"><span>'+esc(t('ill.waits'))+'</span><b>'+esc(t('ill.next',{w:w,day:dayBare(m.days[i].name)}))+'</b></div></div>'+
    '<p class="tiny muted">'+esc(t('ill.doctor'))+'</p>'+
    '<div class="dy-act"><button class="btn primary wkstart" id="illbetter" onclick="illBetter()">'+esc(t('ill.better'))+'</button>'+
    '<button class="btn" id="illtrain" onclick="illTrain(\''+safeId(m.id)+'\','+i+','+w+')">'+esc(t('ill.train'))+'</button></div></div>';
}
/* A workout started anyway: as planned, and the illness stays marked. */
let ILLGO=false;
function illTrain(id,day,week){
  closeSheet();ILLGO=true;
  try{startDay(id,day,week)}finally{ILLGO=false}
}
/* Start from any other place while ill: the same two ways, once per start. True when the question is on screen. */
function illAsk(id,day,week){
  if(ILLGO||!illNow())return false;
  sheet('<h3>'+esc(t('ill.askT'))+'</h3><p class="muted sm">'+esc(t('ill.askP'))+'</p><p class="tiny muted" style="margin-top:8px">'+esc(t('ill.doctor'))+'</p>'+
    '<div class="k-stack" style="margin-top:14px">'+uiBtn(t('ill.better'),'illBetter()','primary',' id="illaskbetter"')+
    uiBtn(t('ill.train'),"illTrain('"+safeId(id)+"',"+day+','+week+')','',' id="illasktrain"')+'</div>');
  return true;
}
/* "I'm better": what coming back would look like, in the person's own numbers. Closed without an answer, nothing changes. */
function illBetter(){
  const e=illNow(); if(!e){closeSheet();render();return}
  const B=illBack(e);
  if(B.kind==='none'){illDo('plan');return}
  const btn=(how,label,main)=>uiBtn(t(label),"illDo('"+how+"')",main?'primary':'',' id="ill_'+how+'"');
  const foot=h=>'<div class="k-stack" style="margin-top:14px">'+h+'</div>', lasted=esc(t('ill.lasted',{n:B.lasted}));
  if(B.kind==='peak'){
    sheet('<h3>'+esc(t('ill.better'))+'</h3><p class="muted sm">'+lasted+' '+esc(t('ill.peakP'))+'</p>'+
      foot(uiBtn(t('ill.peakGo'),"illDo('plan',1)",'primary',' id="ill_peak"')+btn('plan','ill.goPlan')));
    return;
  }
  if(B.kind==='new'){
    sheet('<h3>'+esc(t('ill.newT'))+'</h3><p class="muted sm">'+lasted+' '+esc(t('ill.newP'))+'</p>'+
      foot(btn('new','ill.goNew',1)+btn('light','ill.goWeek')+btn('plan','ill.goPlan')));
    return;
  }
  const rows=illPreview(B), of=sum(rows.map(r=>r.sets)), n=sum(rows.map(r=>r.n)), one=B.kind==='one';
  sheet('<h3>'+esc(t(one?'ill.oneT':'ill.weekT'))+'</h3><p class="muted sm">'+lasted+' '+esc(t(one?'ill.oneP':B.adds?'ill.weekP':'ill.weekPOwn'))+'</p>'+
    '<div id="illrows">'+uiList(rows.map(r=>uiRow({cls:'wk-wrap',label:exTitle(r.exId),sub:r.w!=null&&r.nw!=null?
      t('ill.exW',{a:fmtNum(wShow(r.w,r.exId)),b:fmtNum(wShow(r.nw,r.exId)),s:r.sets,n:r.n}):t('ill.exS',{s:r.sets,n:r.n})})))+'</div>'+
    '<p class="tiny muted" style="margin:10px 0 0">'+esc(t('ill.setsDay',{n:n,of:of}))+(B.adds?' '+esc(t('ill.longer')):'')+'</p>'+
    foot(btn('light','ill.goEasy',1)+btn('plan','ill.goPlan')));
}
function illDo(how,peak){
  const e=illNow(), r=e?illEnd(e,how):null;
  closeSheet();VW=null;
  if(peak){go('peakPlan');return}
  if(r&&r.rec.choice==='plan')toast(t('ill.back'),{kind:'ok'});
  NAV=[];TAB='train';render();window.scrollTo(0,0);
}
