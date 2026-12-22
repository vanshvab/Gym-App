/* OVERHUMAN — screen: the check-in, and the week's analysis
   The check-in is where the person enters weight, tape and photos. The
   analysis shows what the nutrition engine measured, what it concluded and
   why, and the targets it proposes. Nothing is applied until the lifter says so.
*/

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
  return{due:false,done:I.some(x=>x.done),sub:t('checkin.tNext',{d:fmtDate(ckNext(I).next)})};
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
    body='<div class="bwin"><input type="text" inputmode="decimal" autocomplete="off" id="ck_w" aria-label="'+esc(t('body.bwLabel'))+'" value="'+esc(v)+'" placeholder="'+(bw?fmtNum(bw.kg,{maximumFractionDigits:1}):'—')+'">'+
      '<button type="button" class="btn primary" onclick="ckWeight()">'+esc(t('checkin.log'))+'</button></div>'+(skip?'<div class="ck-b">'+skip+'</div>':'');
  }else{
    const run=x.k==='tape'?'msSheet()':"go('bpCam')", lb=t(x.k==='tape'?'checkin.measure':'checkin.camera');
    if(x.done)return'<div class="card ck" data-ck="'+x.k+'">'+head(change(run)+tick)+'</div>';
    body=(x.k==='photo'?bpSlots(today(),'ckShot'):'')+'<div class="ck-b">'+skip+uiBtn(lb,run,x.due?'primary':'')+'</div>';
  }
  return'<div class="card ck" data-ck="'+x.k+'">'+head('')+body+'</div>';
}
function ckShot(pose){go('bpCam',{pose:pose})}
function viewCheckin(p){
  p=p||{};
  const I=ckItems();
  if(p.done)return ckDoneView(I);
  /* What is typed in the weight field is kept like any form's (ui/form-draft.js); set after the drawing. */
  setTimeout(function(){const c=NAV[NAV.length-1];if(c&&c.screen==='checkin'&&document.getElementById('ck_w'))uiFormDraft(ckDraftId(),'.k-screen')},0);
  return uiScreen({title:t('checkin.title'),
    body:uiStack('<p class="sm muted">'+esc(t(I.some(x=>x.due)?'checkin.due':'checkin.quiet'))+'</p>',uiStack.apply(null,I.map(x=>ckCard(x,p.edit)))),
    bar:uiBtn(t('checkin.done'),'ckFinish()','primary')});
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
  if(!ckItems().some(x=>x.done||x.skipped)){navBack();return}
  c.params={done:1};render();window.scrollTo(0,0);
}
function ckDoneView(I){
  const left=I.filter(x=>x.due), nx=ckNext(I);
  const val=x=>x.done?ckValue(x.k):t(x.due?'checkin.vNone':x.skipped?'checkin.vSkip':'checkin.vLater');
  return uiScreen({title:t('checkin.title'),body:uiStack(
    '<div class="card ck"><div class="ck-h">'+(left.length?'':'<span class="ck-ok">'+icon('check',22)+'</span>')+'<div class="grow"><b>'+esc(t(left.length?'checkin.partT':'checkin.allT'))+'</b><span class="sm">'+
      esc(left.length?t('checkin.partLeft',{list:ckList(left)}):t('checkin.nextWhat',{what:ckShort(nx.k),d:ckDay(nx.next)}))+'</span></div></div></div>',
    uiList(I.map(x=>uiRow({pic:uiPic(x.ic),raw:true,label:esc(ckName(x.k)),value:val(x)})),t('checkin.today')),
    uiList([ckResult()],t('checkin.resT'))),
    bar:uiBtn(t('checkin.close'),'navBack()','primary')});
}
/* The one line after a check-in: new targets, the measurement, how much of it is there, or — for someone who logs
   no food — the week itself. The figures are the engine's own (checkIn, modelReadiness). */
function ckResult(){
  const c=checkIn(), row=(ic,l,s,run)=>uiRow({pic:uiPic(ic),raw:true,label:esc(l),sub:esc(s),onclick:run,chev:true});
  if(c){
    const o=ST.food.goals, ready=checkInDue()&&o&&o.kcal>0&&Math.round(o.kcal)!==Math.round(c.kcal);
    return ready?row('prog',t('checkin.newT'),t('checkin.newS',{n:fmtNum(fnum(c.kcal)),o:fmtNum(fnum(o.kcal))}),'checkInSheet()'):
      row('prog',t('checkin.seeT'),t('checkin.seeS'),'checkInSheet()');
  }
  if((ST.food.log||[]).length){
    const r=modelReadiness();
    return row('prog',t('checkin.fewT'),t('checkin.fewS',{a:r.food.have,b:r.food.need,c:r.weigh.have,d:r.weigh.need}),'checkInSheet()');
  }
  return row('prog',t('checkin.weekT'),t('checkin.weekS'),"go('weekly')");
}

/* ---------- the week's analysis ---------- */
let CK=null, CKWHY=false;
function checkInSheet(){ CK=checkIn(); CKWHY=false; checkInDraw() }
function checkInWhy(){ CKWHY=!CKWHY; checkInDraw() }

/* Where the miss in the rate came from, in kcal a day. The rows add up: each
   is what it put into the balance, so expenditure below the plan is a plus. */
function checkInSplit(c){
  const a=c.att, w=c.cor.why;
  if(!a||w==='first'||w==='stale'||w==='settling')return'';
  const row=(l,v,note)=>'<div class="lrow" style="padding:8px 0"><div class="grow tiny">'+l+
    (note?'<div class="dim">'+note+'</div>':'')+'</div><b class="num tiny">'+v+'</b></div>';
  return'<div><div class="tiny dim">Звідки відхилення темпу, ккал на день</div>'+
    row('Темп проти цілі',sgn(a.rate))+
    row('Їжа проти цілі',sgn(a.intake),'цілі за це не зсуваються')+
    row(a.exp<0?'Витрати нижчі за план':(a.exp>0?'Витрати вищі за план':'Витрати як у плані'),sgn(-a.exp),'сюди ж потрапляє їжа, якої немає в щоденнику')+
    (Math.abs(a.rest)>=20?row('Решта',sgn(a.rest),'ціль була іншою, ніж план плюс темп'):'')+'</div>';
}
/* The arithmetic and the reason behind each target. */
function checkInReasons(c){
  const y=c.macros.why, rows=[['Калорії',y.kcal],['Білок',y.p],['Білок на прийом їжі',y.meal],['Жири',y.f],['Вуглеводи',y.c],['Клітковина',y.fib]];
  return'<div class="card stack" style="margin-top:10px">'+rows.filter(r=>r[1]).map(r=>
    '<div><b class="sm">'+r[0]+'</b><div class="num tiny" style="margin-top:3px">'+esc(r[1].calc)+'</div>'+
    r[1].text.map(t=>'<div class="tiny muted" style="margin-top:4px">'+esc(t)+'</div>').join('')+
    '<div class="tiny dim" style="margin-top:4px">'+r[1].src.map(k=>esc(DIET_SRC[k]||'')).join(' · ')+'</div></div>').join('')+'</div>';
}
function checkInDraw(){
  const c=CK;
  if(!c){
    const miss=measureNeedsText();
    sheet('<h3>Чек-ін</h3><p class="muted sm">Витрати тут вимірюються, а не рахуються з формули, тому без даних числа не буде. Вигадане число гірше за його відсутність.</p>'+
      (miss.length?'<div class="card stack" style="margin-top:14px">'+coachLines(miss.map(p=>({k:'warn',p})))+'</div>':''));
    return;
  }
  const g=ST.food.goals, e=c.measured, se=c.noise?fnum(c.noise.tdeeSe):0, d=(a,b)=>fnum(b)-fnum(a);
  let h='<h3>Чек-ін</h3>'+
    '<p class="muted sm">'+esc(t('food.ciFrom',{n:e.days}))+'</p>'+   // the window measured over, not a fixed 14 (audit N3)
    '<div class="card" style="margin-top:14px"><div class="readout"><b class="num">'+fmtNum(fnum(e.tdee))+'</b><span>± '+se+' ккал витрати</span></div>'+
    '<div class="tiny muted num" style="margin-top:8px">Їжа '+fmtNum(fnum(e.intake))+' ккал · вага за трендом '+fmtNum(fnum(c.w,1))+' кг · рух ваги '+sgn(e.dKg,2)+' кг</div>'+
    '<div class="tiny muted num" style="margin-top:3px">У плані — '+fmtNum(fnum(c.tdee))+' ккал'+
      (c.noise&&c.noise.assumed?' · зважувань ще замало, щоб виміряти їхній розкид: узято верхню межу норми':'')+'</div></div>';

  const lines=[c.note].concat(c.paceLine?[c.paceLine]:[]).concat(c.flags.filter(x=>x!==c.note));
  h+='<div class="card stack" style="margin-top:10px">'+coachLines(lines)+checkInSplit(c)+'</div>';

  /* On a cut with the weight standing: why, the bands, two weeks of each choice, and three ways on (Ivan, 21 Dec). */
  const rc=typeof rcCheckBlock==='function'?rcCheckBlock(c):'';
  h+=rc;
  h+='<div class="sectitle">Нові цілі</div><div class="card">'+
    [['Калорії',g.kcal,c.kcal,'ккал'],['Білок',g.p,c.p,'г'],['Вуглеводи',g.c,c.c,'г'],['Жири',g.f,c.f,'г']]
      .map(([l,o,n,u])=>'<div class="lrow"><span class="grow sm">'+l+'</span>'+
        '<span class="num tiny dim">'+fmtNum(fnum(o))+'</span>'+
        '<span class="num sm" style="color:var(--hi);min-width:64px;text-align:right">'+fmtNum(fnum(n))+' '+u+'</span>'+
        '<span class="num tiny '+(d(o,n)>0?'':'dim')+'" style="min-width:42px;text-align:right">'+sgn(d(o,n))+'</span></div>').join('')+
    '<div class="lrow"><span class="grow sm">Клітковина</span>'+
      '<span class="num sm" style="color:var(--hi);min-width:64px;text-align:right">'+fmtNum(fnum(c.fib))+' г</span>'+
      '<span class="tiny dim" style="min-width:42px;text-align:right">мін.</span></div>'+
    '</div>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="checkInWhy()">'+(CKWHY?'Сховати розрахунок':'Звідки ці числа')+'</button>'+
    (CKWHY?checkInReasons(c):'')+
    (rc?'':'<button class="btn block primary" style="margin-top:14px" onclick="checkInAccept()">Прийняти цілі</button>'+
    '<button class="btn block ghost sm" style="margin-top:8px" onclick="skipCheckIn()">Лишити як є</button>');   // the three choices above take their place
  sheet(h);
}
function checkInAccept(){
  if(!CK)return;
  const wrote=checkInWrites(CK);
  acceptCheckIn(CK); CK=null; closeSheet();
  toast(t(wrote?'food.ciUpdated':'food.ciKeptMine')); render();
}
function skipCheckIn(){ declineCheckIn(CK); CK=null; closeSheet(); render() }
