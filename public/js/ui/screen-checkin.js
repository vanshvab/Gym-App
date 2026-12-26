/* OVERHUMAN — screen: the check-in
   Where the person enters weight, tape and photos. What the numbers say is
   the week's analysis, on Strategy (ui/screen-week-an.js). */

/* ---------- the check-in: what the person enters (domain/checkin.js) ----------
   Ivan, 22 Dec: «Чек-ін мається на увазі, що це щось, куди ти вводиш дані». Weight, tape and photos, one card
   each, through the stores and the screens the app already has: addBW, msSheet, bpCam. What the numbers lead to is
   one line after it. A block the person hid on Health (ui/card-edit.js) is not asked about here. */
const CK_ITEMS=[
  {k:'weight',ic:'weight',last:()=>{const b=(ST.profile.bw||[]).find(x=>x&&x.date&&x.kg!=null);return b?b.date:null},next:()=>ckWeighDue()},
  {k:'tape',ic:'ruler',card:'ms',last:()=>msLast(),next:()=>tapeDue()},
  {k:'photo',ic:'camera',card:'bp',last:()=>bpLast(),next:()=>photoDue()}];
/* Each thing as it stands: done today, due, put off, or not due yet. Reads only. */
function ckItems(){
  const T=today();
  return CK_ITEMS.filter(x=>!x.card||cardOn(x.card)).map(x=>{
    const last=x.last(), next=x.next(), skip=ckSkipped(x.k), done=last===T;
    return{k:x.k,ic:x.ic,last:last,next:next,done:done,due:!done&&next<=T,skipped:!done&&next>T&&!!skip&&(!last||skip>last)}});
}
const ckShort=k=>t({weight:'checkin.tWeight',tape:'checkin.tTape',photo:'checkin.tPhoto'}[k]);
const ckUp=s=>s.charAt(0).toUpperCase()+s.slice(1);
const ckList=a=>a.map(x=>ckShort(x.k)).join(', ');
const ckDay=d=>fmtDate(d,{day:'numeric',month:'long'});
const ckNext=I=>I.slice().sort((a,b)=>a.next<b.next?-1:a.next>b.next?1:0)[0];
/* The tile on Health's Today strip: what is due by name; with nothing due, quiet. */
function ckTile(){
  const I=ckItems(), due=I.filter(x=>x.due);
  if(due.length)return{due:true,done:false,sub:ckUp(ckList(due))};
  return{due:false,done:I.every(x=>x.done),sub:t('checkin.tNext',{d:fmtDate(ckNext(I).next)})};
}
/* From a notification or the banner: Health, with the check-in over it. */
function checkinOpen(){if(SHEET)closeSheet();CHAT=null;TAB='health';NAV=[];go('checkin')}

/* What was entered today, in a word or two. */
function ckValue(k){
  if(k==='weight'){const b=(ST.profile.bw||[]).find(x=>x.date===today());return b?t('checkin.kg',{w:fmtNum(b.kg,{maximumFractionDigits:1})}):''}
  if(k==='tape'){const r=msRows().find(x=>x.date===today())||{};return t('checkin.sites',{n:MEASURE_KEYS.concat(['fat']).filter(m=>r[m]!=null).length})}
  const p=bpList().find(x=>x.date===today());return t('checkin.shots',{n:p?p.poses.length:0});
}
const ckName=k=>t({weight:'checkin.weight',tape:'checkin.tape',photo:'checkin.photo'}[k]);
function ckCard(x,edit){
  const w=x.k==='weight', bw=(ST.profile.bw||[])[0];
  const sub=x.done?t('checkin.logged',{v:ckValue(x.k)}):x.skipped?t('checkin.skipped',{d:ckDay(x.next)}):
    !x.last?t('checkin.never'):!x.due?t('checkin.next',{d:ckDay(x.next)}):
    w?t('checkin.lastW',{w:fmtNum(bw.kg,{maximumFractionDigits:1}),d:ckDay(x.last)}):t('checkin.last',{d:ckDay(x.last)});
  const change=(run)=>'<button type="button" class="k-btn ghost" aria-label="'+esc(t('checkin.change')+': '+ckName(x.k))+'" onclick="'+run+'">'+esc(t('checkin.change'))+'</button>';
  const head=end=>'<div class="ck-h">'+'<span class="k-ic" aria-hidden="true">'+icon(x.ic,20)+'</span><div class="grow"><b>'+esc(ckName(x.k))+'</b><span class="sm">'+esc(sub)+'</span></div>'+(end||'')+'</div>';
  const tick='<span class="ck-ok">'+icon('check',22)+'</span>';
  const skip=x.due?'<button type="button" class="k-btn ghost" aria-label="'+esc(t('checkin.skipA11y',{what:ckName(x.k)}))+'" onclick="ckSkip(\''+x.k+'\')">'+esc(t('checkin.skip'))+'</button>':'';
  let body='';
  if(w){
    if(x.done&&!edit)return'<div class="card ck" data-ck="weight">'+head(change('ckEdit()')+tick)+'</div>';
    const v=x.done?fmtNum(bw.kg,{maximumFractionDigits:1}):'';
    body='<div class="bwin"><input type="text" inputmode="decimal" autocomplete="off" id="ck_w" oninput="ckTyped(this)" aria-label="'+esc(t('body.bwLabel'))+'" value="'+esc(v)+'" placeholder="'+(bw?fmtNum(bw.kg,{maximumFractionDigits:1}):'—')+'">'+
      '<button type="button" class="btn'+(x.due||edit?' primary':'')+'" onclick="ckWeight()">'+esc(t('checkin.log'))+'</button></div>'+(skip?'<div class="ck-b">'+skip+'</div>':'');
  }else{
    const run=x.k==='tape'?'msSheet()':"go('bpCam')", lb=t(x.k==='tape'?'checkin.measure':'checkin.camera');
    if(x.done)return'<div class="card ck" data-ck="'+x.k+'">'+head(change(run)+tick)+'</div>';
    body=(x.k==='photo'?bpSlots(today(),'ckShot'):'')+'<div class="ck-b">'+skip+uiBtn(lb,run,x.due?'primary':'')+'</div>';
  }
  return'<div class="card ck" data-ck="'+x.k+'">'+head('')+body+'</div>';
}
/* A weight being typed is something entered already: finishing logs it. */
function ckTyped(f){
  const e=document.querySelector('.ck-end'); if(e)e.outerHTML=ckEnd(ckItems(),f.value!==f.defaultValue&&!!f.value.trim());
}
function ckShot(pose){go('bpCam',{pose:pose})}
function viewCheckin(p){
  p=p||{};
  const I=ckItems();
  if(p.done)return ckDoneView(I);
  /* What is typed in the weight field is kept like any form's (ui/form-draft.js); set after the drawing. */
  setTimeout(function(){const c=NAV[NAV.length-1];if(c&&c.screen==='checkin'&&document.getElementById('ck_w'))uiFormDraft(ckDraftId(),'.k-screen')},0);
  return uiScreen({title:t('checkin.title'),
    body:uiStack(ckProgress(I),uiStack.apply(null,I.map(x=>ckCard(x,p.edit))),ckEnd(I))});
}
/* Where the person is: one line a thing, filled as each is entered, and in words what is asked today.
   Ivan, 22 Dec: «не зрозуміло що ця кнопка робить… Жодної реакції». */
function ckProgress(I){
  const due=I.filter(x=>x.due), n=I.filter(x=>x.done).length;
  return'<div class="ck-pr"><div class="ck-prt"><span>'+esc(due.length?t('checkin.dueList',{list:ckList(due)}):t(n?'checkin.dueNone':'checkin.quiet'))+'</span>'+
    '<b class="num">'+esc(t('checkin.count',{n:n,of:I.length}))+'</b></div>'+
    '<div class="ck-prb" aria-hidden="true">'+I.map(x=>'<i class="'+(x.done?'on':x.skipped?'skip':'')+'"></i>').join('')+'</div></div>';
}
/* The end of the page says what the tap will do: finish what is entered, or leave with nothing written down. */
function ckEnd(I,typed){
  const some=typed||I.some(x=>x.done||x.skipped);
  return'<div class="ck-end">'+uiBtn(t(some?'checkin.done':'checkin.later'),'ckFinish()',some?'primary':'')+
    '<p class="sm muted">'+esc(t(some?'checkin.doneS':'checkin.laterS'))+'</p></div>';
}
const ckDraftId=()=>'checkin:'+today();
if(typeof uiFormDef==='function')uiFormDef('checkin',{get title(){return t('checkin.title')},open:function(){checkinOpen()}});
function ckTop(){const c=NAV[NAV.length-1];return c&&c.screen==='checkin'?c:null}
function ckEdit(){const c=ckTop();if(!c)return;c.params={edit:1};render()}
function ckWeight(){
  const c=ckTop(), was=c&&c.params; if(c)c.params={};
  if(bodyBW('ck_w'))uiFormDone(ckDraftId());else if(c)c.params=was;
}
function ckSkip(k){
  const was=ckSkipped(k)||'';
  ckSkipSet(k,today()); if(typeof remindSync==='function')remindSync();
  if(k==='weight')uiFormDone(ckDraftId());
  render();
  const x=ckItems().find(i=>i.k===k);
  toast(t('checkin.skipDone',{d:ckDay(x.next)}),{kind:'info',action:{label:t('checkin.undo'),fn:function(){ckSkipSet(k,was);if(typeof remindSync==='function')remindSync();render()}}});
}
/* Done: a weight typed and not logged yet is logged first; with nothing entered and nothing put off it just closes. */
function ckFinish(){
  const f=document.getElementById('ck_w');
  if(f&&f.value!==f.defaultValue&&f.value.trim()){if(!bodyBW('ck_w'))return;uiFormDone(ckDraftId())}
  const c=ckTop(); if(!c)return;
  if(!ckItems().some(x=>x.done||x.skipped)){navBack();toast(t('checkin.nothing'),{kind:'info'});return}
  c.params={done:1};render();window.scrollTo(0,0);
}
function ckDoneView(I){
  const left=I.filter(x=>x.due), nx=ckNext(I);
  const val=x=>x.done?ckValue(x.k):t(x.due?'checkin.vNone':x.skipped?'checkin.vSkip':'checkin.vLater');
  return uiScreen({title:t('checkin.title'),body:uiStack(
    '<div class="card ck"><div class="ck-h">'+(left.length?'':'<span class="ck-ok">'+icon('check',22)+'</span>')+'<div class="grow"><b>'+esc(t(left.length?'checkin.partT':'checkin.allT'))+'</b><span class="sm">'+
      esc(left.length?t('checkin.partLeft',{list:ckList(left)}):t('checkin.nextWhat',{what:ckShort(nx.k),d:ckDay(nx.next)}))+'</span></div></div></div>',
    uiList(I.map(x=>uiRow({pic:uiPic(x.ic),raw:true,label:esc(ckName(x.k)),value:val(x)})),t('checkin.today')),
    uiList([ckResult()],t('wan.title'))),
    bar:uiBtn(t('checkin.close'),'navBack()','primary')});
}
/* The one line after a check-in: new targets, the measurement, how much of it is there, or — for someone who logs
   no food — the week itself. The figures are the engine's own (checkIn, modelReadiness). */
function ckResult(){
  const c=checkIn(), row=(ic,l,s,run)=>uiRow({pic:uiPic(ic),raw:true,label:esc(l),sub:esc(s),onclick:run,chev:true});
  if(c){
    const o=ST.food.goals, ready=weekAnReady(c);
    return ready?row('prog',t('wan.readyT'),t('checkin.newS',{n:fmtNum(fnum(c.kcal)),o:fmtNum(fnum(o.kcal))}),'weekAnOpen()'):
      row('prog',t('checkin.seeT'),t('checkin.seeS'),'weekAnOpen()');
  }
  if((ST.food.log||[]).length){
    const r=modelReadiness();
    return row('prog',t('wan.fewT'),t('checkin.fewS',{a:r.food.have,b:r.food.need,c:r.weigh.have,d:r.weigh.need}),'weekAnOpen()');
  }
  return row('prog',t('checkin.weekT'),t('checkin.weekS'),"go('weekly')");
}
