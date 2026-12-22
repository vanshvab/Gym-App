/* OVERHUMAN — screen: the week's analysis
   What the nutrition engine measured, what it concluded and why, and the
   targets it proposes. Nothing is applied until the lifter says so.

   Ivan, 22 Dec, of the old check-in sheet: «Це статистика, це має бути частина
   стратегії». It is a screen of Strategy now, with its card at the top there;
   the check-in is where figures are entered (ui/screen-checkin.js). */

let CK=null;           // the proposal on screen: what Accept and Keep are about
function weekAnTop(){const c=NAV[NAV.length-1];return c&&c.screen==='weekAn'?c:null}
function weekAnOpen(){if(SHEET)closeSheet();if(!weekAnTop())go('weekAn')}
/* Answered: back to where the analysis was opened from. */
function weekAnLeave(){CK=null;if(weekAnTop())navBack();else render()}
function checkInWhy(){const c=weekAnTop();if(!c)return;c.params=Object.assign({},c.params,{why:!(c.params&&c.params.why)});render()}
/* New targets are waiting for a yes: a week has passed and accepting would change them (checkInWrites). */
function weekAnReady(c){
  const g=ST.food.goals;
  return !!(c&&checkInDue()&&g&&g.kcal>0&&checkInWrites(c)&&Math.round(g.kcal)!==Math.round(c.kcal));
}

const WAN_L={kcal:'wan.kcal',p:'wan.p',meal:'wan.meal',f:'wan.f',c:'wan.c',fib:'wan.fib'};   // a target's name
/* Where the miss in the rate came from, in kcal a day. The rows add up: each
   is what it put into the balance, so expenditure below the plan is a plus. */
function checkInSplit(c){
  const a=c.att, w=c.cor.why;
  if(!a||w==='first'||w==='stale'||w==='settling')return'';
  const row=(l,v,note)=>'<div class="lrow"><div class="grow tiny">'+esc(l)+
    (note?'<div class="dim">'+esc(note)+'</div>':'')+'</div><b class="num tiny">'+v+'</b></div>';
  return'<div class="wan-split"><div class="tiny dim">'+esc(t('wan.splitT'))+'</div>'+
    row(t('wan.splitRate'),sgn(a.rate))+
    row(t('wan.splitFood'),sgn(a.intake),t('wan.splitFoodN'))+
    row(t(a.exp<0?'wan.expBelow':a.exp>0?'wan.expAbove':'wan.expSame'),sgn(-a.exp),t('wan.expN'))+
    (Math.abs(a.rest)>=20?row(t('wan.rest'),sgn(a.rest),t('wan.restN')):'')+'</div>';
}
/* The arithmetic and the reason behind each target. */
function checkInReasons(c){
  const y=c.macros.why, rows=['kcal','p','meal','f','c','fib'];
  return'<div class="card stack wan-card">'+rows.filter(k=>y[k]).map(k=>{const r=y[k];
    return'<div class="wan-why"><b class="sm">'+esc(t(WAN_L[k]))+'</b><div class="num tiny">'+esc(r.calc)+'</div>'+
    r.text.map(x=>'<div class="tiny muted">'+esc(x)+'</div>').join('')+
    '<div class="tiny dim">'+r.src.map(k=>esc(DIET_SRC[k]||'')).join(' · ')+'</div></div>'}).join('')+'</div>';
}
/* Too little to measure from: how much is there, when the first number can come, and the two things that bring
   it — never a dead end (Ivan, 22 Dec: «взагалі нічого не дає»). */
function weekAnFew(){
  const r=modelReadiness(), first=(ST.profile.bw||[]).map(x=>x.date).filter(Boolean).sort()[0];
  const by=first?addDays(first,measureRule().days):null;
  const bar=(l,x)=>'<div class="wan-bar"><div class="spread sm"><span>'+esc(l)+'</span><b class="num">'+esc(t('wan.of',{a:x.have,b:x.need}))+'</b></div><div class="mbar big" aria-hidden="true"><i style="width:'+Math.round(x.have/x.need*100)+'%"></i></div></div>';
  const miss=measureNeedsText();
  return uiStack(
    '<div class="card wan-card stack"><div><b class="wan-h">'+esc(t('wan.fewT'))+'</b><p class="sm muted">'+esc(t('wan.fewP')+(by&&by>today()?' '+t('wan.fewBy',{d:fmtDate(by,{day:'numeric',month:'long'})}):''))+'</p></div>'+
      bar(t('wan.days'),r.food)+bar(t('wan.weighs'),r.weigh)+'</div>',
    uiBtn(t('wan.logW'),"go('checkin')",'primary'),uiBtn(t('wan.addF'),'addAt(null)'),
    '<div class="card wan-card stack"><div><b class="sm">'+esc(t('wan.whyNot'))+'</b><p class="sm muted">'+esc(t('wan.whyNotP'))+'</p></div>'+
      (miss.length?coachLines(miss.map(p=>({k:'warn',p}))):'')+'</div>');
}
function weekAnBody(c,why){
  const g=ST.food.goals, e=c.measured, se=c.noise?fnum(c.noise.tdeeSe):0, d=(a,b)=>fnum(b)-fnum(a);
  const lines=[c.note].concat(c.paceLine?[c.paceLine]:[]).concat(c.flags.filter(x=>x!==c.note));
  /* On a cut with the weight standing: why, the bands, two weeks of each choice, and three ways on (Ivan, 21 Dec). */
  const rc=typeof rcCheckBlock==='function'?rcCheckBlock(c):'';
  const row=(k,u)=>'<div class="lrow"><span class="grow sm">'+esc(t(WAN_L[k]))+'</span>'+
    '<span class="num tiny dim">'+fmtNum(fnum(g[k]))+'</span>'+
    '<span class="num sm wan-new">'+esc(t(u,{n:fmtNum(fnum(c[k]))}))+'</span>'+
    '<span class="num tiny wan-d'+(d(g[k],c[k])>0?'':' dim')+'">'+sgn(d(g[k],c[k]))+'</span></div>';
  return'<div class="wan">'+
    '<p class="muted sm">'+esc(t('food.ciFrom',{n:e.days}))+'</p>'+   // the window measured over, not a fixed 14 (audit N3)
    '<div class="card wan-card"><div class="readout"><b class="num">'+fmtNum(fnum(e.tdee))+'</b><span>'+esc(t('wan.exp',{n:se}))+'</span></div>'+
    '<div class="tiny muted num">'+esc(t('wan.base',{kcal:fmtNum(fnum(e.intake)),w:fmtNum(fnum(c.w,1)),d:sgn(e.dKg,2)}))+'</div>'+
    '<div class="tiny muted num">'+esc(t('wan.plan',{n:fmtNum(fnum(c.tdee))})+(c.noise&&c.noise.assumed?' · '+t('wan.assumed'):''))+'</div></div>'+
    '<div class="card stack wan-card">'+coachLines(lines)+checkInSplit(c)+'</div>'+rc+
    '<div class="sectitle">'+esc(t('wan.newT'))+'</div><div class="card wan-card">'+
      row('kcal','wan.kcalU')+row('p','wan.gU')+row('c','wan.gU')+row('f','wan.gU')+
      '<div class="lrow"><span class="grow sm">'+esc(t('wan.fib'))+'</span><span class="num sm wan-new">'+esc(t('wan.gU',{n:fmtNum(fnum(c.fib))}))+'</span><span class="tiny dim wan-d">'+esc(t('wan.min'))+'</span></div></div>'+
    uiBtn(t(why?'wan.whyHide':'wan.why'),'checkInWhy()','ghost')+(why?checkInReasons(c):'')+
    /* the three choices of the stalled cut take the place of these two */
    (rc?'':uiBtn(t('wan.accept'),'checkInAccept()','primary')+uiBtn(t('wan.keep'),'skipCheckIn()','ghost'))+'</div>';
}
function viewWeekAn(p){
  CK=checkIn();
  return uiScreen({title:t('wan.title'),body:CK?weekAnBody(CK,p&&p.why):weekAnFew()});
}
/* The card at the top of Strategy: the measurement, its verdict in one line and the targets waiting, or how much
   data there is so far. */
function weekAnCard(){
  const c=checkIn(), head=(l,r)=>'<div class="wan-foot spread"><b class="sm">'+esc(l)+'</b><span class="num sm">'+esc(r)+'</span></div>';
  let h;
  if(c){
    const last=foodState().lastCheckIn, x=c.paceLine||c.note, left=last?Math.max(0,DIET.LOOP.minDays-dayGap(last,today())):0;
    h='<div class="spread"><div class="readout"><b class="num">'+fmtNum(fnum(c.measured.tdee))+'</b><span>'+esc(t('wan.exp',{n:c.noise?fnum(c.noise.tdeeSe):0}))+'</span></div>'+icon('fwd',16)+'</div>'+
      (x&&x.t?'<div class="sm">'+esc(x.t)+'</div>':'')+
      (weekAnReady(c)?head(t('wan.readyT'),t('wan.move',{o:fmtNum(fnum(ST.food.goals.kcal)),n:fmtNum(fnum(c.kcal))})):
       left?head(t('wan.next'),t('wan.nextIn',{n:left})):head(t('wan.doneT'),''));
  }else{
    const r=modelReadiness();
    h='<div class="spread"><b class="wan-h">'+esc(t('wan.fewT'))+'</b>'+icon('fwd',16)+'</div>'+
      '<div class="sm muted">'+esc(t('checkin.fewS',{a:r.food.have,b:r.food.need,c:r.weigh.have,d:r.weigh.need}))+'</div>';
  }
  return'<div id="st_week"><div class="sectitle">'+esc(t('wan.title'))+'</div><button type="button" class="card wan-card wan-in" id="st_an" onclick="weekAnOpen()">'+h+'</button></div>';
}
function checkInAccept(){
  if(!CK)return;
  const wrote=checkInWrites(CK);
  acceptCheckIn(CK); weekAnLeave();
  toast(t(wrote?'food.ciUpdated':'food.ciKeptMine'));
}
function skipCheckIn(){ declineCheckIn(CK); weekAnLeave() }
