/* OVERHUMAN — the Pro screen, the "Plan" row on More, and the PRO tag at the AI places.

   Ivan, 22 Dec: «З приводу преміуму і цього всього теж публікуй, воно вже має бути на апці.»
   Everything shown here is the server's answer (core/pro.js, GET billing/me): who has Pro, until when, whether
   anything can be bought. Buying is a redirect to the payment page the server names; the card never comes near the
   app. Coming back from it proves nothing, so the screen asks the server and says only what it answers.

   What it never does: open by itself, remind, count down, or show a button that leads nowhere. With payments not
   connected there is no price; a person under 18 sees none either. Cancelling is two taps: the button, then yes. */
const PRO_NAME='OVERHUMAN Pro', PRO_SELLER={name:'Shvab Systems',org:'931 868 535',mail:'hello@overhuman.app'};
/* ok: the request to start at once, ticked by the person each time — never remembered, never ticked for them.
   back: '' | 'checking' | 'done' | 'none', the return from the payment page; 'left' after a withdrawal, `at` its moment. */
let PROUI={ok:false,need:false,back:'',run:0,why:''};   // why: 'programs' | 'stats', what was tapped to come here
const PRO_CHECK_MS=2500, PRO_CHECKS=8;       // the payment page's news reaches the server in seconds; asked for 20 s, then by hand

const proDay=d=>{const x=new Date(d);return fmtDate(/^\d{4}-\d{2}-\d{2}$/.test(String(d))?String(d):x,{day:'numeric',month:'long',year:'numeric'}).replace(/\s*р\.$/,'')};   // cyr-ok the "р." Intl puts after a Ukrainian year
/* Prices come in the currency's hundredths (4900 = 49 kr). */
function proMoney(n,cur){
  const v=n/100;
  if(cur&&cur!=='NOK')return new Intl.NumberFormat(LOC(),{style:'currency',currency:cur}).format(v);
  return t('pro.money',{n:new Intl.NumberFormat(LOC(),{minimumFractionDigits:v%1?2:0,maximumFractionDigits:2}).format(v)});
}
/* The year may not be on sale: then the month is the plan, whatever was picked before. */
const proPlan=()=>{const m=proState();return viewOf('pro.plan','month')==='year'&&(!m||(m.prices&&m.prices.year>0))?'year':'month'};
const proMonthPrice=m=>m&&m.prices&&m.prices.month>0?proMoney(m.prices.month,m.prices.currency):'';
const proNow=()=>proView(proState(),ageMinorNow(),ageClassNow()==='adult');

/* ---------- the row on More ---------- */
function proRowSub(){
  if(!signedIn())return t('pro.rowSign');
  const v=proNow(); if(!v)return'';
  const d=v.until?{date:proDay(v.until)}:null;
  if(v.k==='off')return t('pro.rowOff');
  if(v.k==='open')return t('pro.rowOpen');
  if(v.k==='free')return t('pro.rowFree');
  if(v.k==='failing')return t('pro.rowFail');
  if(!d)return t('pro.rowGood');
  return t(v.k==='paid'?'pro.rowPaid':'pro.rowEnds',d);
}
function proMoreRow(){
  if(signedIn()&&!proState()&&!proError())proAsk();
  return uiBlocks([uiStack(uiList([uiRow({pic:uiPic('star'),raw:true,label:esc(t('pro.row')),sub:esc(proRowSub()),onclick:'proOpen()',chev:true,attr:'id="p_plan"'})]))]);
}
/* Asked in the background; drawn again only when the answer changed something. */
function proAsk(){
  if(!signedIn())return;
  setTimeout(function(){proLoad().then(function(ch){if(ch)renderBg()})},0);
}
function proOpen(why){PROUI={ok:false,need:false,back:'',run:PROUI.run+1,why:typeof why==='string'?why:''};go('pro');proAsk()}
/* The one door a new program goes through. True: the free places are taken, and the Pro screen says so instead. */
function proDoor(){
  if(planRoom())return false;
  if(SHEET)closeSheet();
  proOpen('programs');return true;
}
/* What was tapped and why it led here, in one calm block; gone as soon as it no longer holds. */
function proWhyBlock(){
  const n=PROUI.why==='programs'?planOwnCount():0;
  if(PROUI.why==='programs'&&!planRoom())return'<div class="pro-back" id="pro_why" data-why="programs"><b>'+esc(t('pro.whyProg',{n:proLimit('programmes')}))+'</b>'+proP('pro.whyProgSub',{n:n})+'</div>';
  if(PROUI.why==='stats'&&statsSince())return'<div class="pro-back" id="pro_why" data-why="stats"><b>'+esc(t('pro.whyStats',{n:proLimit('statsMonths')}))+'</b>'+proP('pro.whyStatsSub')+'</div>';
  return'';
}
function proStatsMark(){
  if(!statsSince())return'';
  return uiList([uiRow({label:esc(t('pro.markStats')),raw:true,cls:'wk-wrap pro-mark',chev:true,end:'<span class="pro-tag">'+esc(t('pro.tag'))+'</span>',onclick:"proOpen('stats')"})]);
}

/* ---------- the PRO tag ---------- */
/* One row under a rule-made answer: what the AI would add, and the way to the Pro screen. Nothing is taken away for
   it. `from`: the call that draws the sheet the row stands on, so Back returns to that sheet. */
const PRO_MARK={explain:'pro.markWhy',weekly:'pro.markWeek',swap:'pro.markSwap',draft:'pro.markDraft',label:'pro.markLabel',supp:'pro.markSupp',bodyfat:'pro.markFat'};
function proMark(feat,from){
  if(!proMarked(feat))return'';
  return uiList([uiRow({label:esc(t(PRO_MARK[feat])),sub:feat==='label'?esc(t('pro.labelFree')):'',raw:true,cls:'wk-wrap pro-mark',chev:true,
    end:'<span class="pro-tag">'+esc(t('pro.tag'))+'</span>',onclick:from?"proFrom('"+from+"')":'proOpen()'})]);
}
const PRO_SHEETS={why:()=>'coachSheet('+COACHI+')',label:()=>"scanSheet('label')"};
function proFrom(k){
  const js=PRO_SHEETS[k]();
  if(k==='label')stopScan();
  closeSheet();proOpen();
  NAV[NAV.length-1].from=js;
}

/* ---------- the pictures of what Pro adds ---------- */
/* Each one is the thing itself drawn small, with example numbers: the figure, the label and its form, the week. */
function proTile(pic,title,text){return'<div class="pro-tile"><div class="pro-pic" aria-hidden="true">'+pic+'</div><b>'+esc(title)+'</b><span>'+esc(text)+'</span></div>'}
function proLabelPic(){
  const o=(FOOD_BASE.find(x=>x.base==='oats-r')||{}).per; if(!o)return'';
  const g=v=>t('pro.gram',{n:Math.round(v)}), rows=[['pro.labelK',t('pro.kcal',{n:Math.round(o.kcal)})],['pro.labelP',g(o.p)],['pro.labelC',g(o.c)],['pro.labelF',g(o.f)]];
  return'<div class="pro-label"><i>'+esc(t('pro.labelX'))+'</i>'+rows.map(r=>'<p><span>'+esc(t(r[0]))+'</span><b>'+esc(r[1])+'</b></p>').join('')+'</div>';
}
const PRO_WEEK=[62,0,78,0,54,96,0];          // an example week: minutes trained, Monday first
function proWeekPic(){
  return'<div class="pro-week"><div class="pro-bars">'+PRO_WEEK.map(m=>'<i'+(m?'':' class="no"')+' style="height:'+(m||6)+'%"></i>').join('')+'</div><p>'+esc(t('pro.weekX'))+'</p></div>';
}
const PRO_YEAR=[38,46,44,55,52,63,30,58,70,68,82,90];   // an example year, month by month
function proYearPic(){
  return'<div class="pro-week"><div class="pro-bars">'+PRO_YEAR.map((h,i)=>'<i'+(i>8?'':' class="old"')+' style="height:'+h+'%"></i>').join('')+'</div><p>'+esc(t('pro.histX'))+'</p></div>';
}
function proProgPic(){
  return'<div class="pro-progs">'+[['=fdelt','pro.progA'],['back','pro.progB'],['legs','pro.progC']].map(x=>'<span>'+bplPart(x[0])+'<b>'+esc(t(x[1]))+'</b></span>').join('')+'</div>';
}
function proTiles(){
  const th=(id,cls)=>'<span'+cls+'>'+exPic(exById(id),64,{place:'other'})+'<b>'+esc(exTitle(id))+'</b></span>';
  const out=[
    proTile('<div class="pro-why"><span class="pro-part">'+bplPart('chest')+'</span><p>'+esc(t('pro.whyX'))+'</p></div>',t('pro.whyT'),t('pro.whyD')),
    proTile(proLabelPic(),t('pro.labelT'),t('pro.labelD')),
    proTile('<div class="pro-swap">'+th('s_bench_press',' class="was"')+th('s_dumbbell_bench_press','')+'<p>'+esc(t('pro.swapX'))+'</p></div>',t('pro.swapT'),t('pro.swapD')),
    proTile(proWeekPic(),t('pro.weekT'),t('pro.weekD')),
    proTile(proYearPic(),t('pro.histT'),t('pro.histD')),
    proTile(proProgPic(),t('pro.progT'),t('pro.progD'))];
  /* the photo estimate is closed under 18 (domain/age-policy.js), so it is not offered to someone known to be */
  if(!ageMinorNow())out.push(proTile('<div class="pro-fat">'+bplBody('f',{},null,'','small')+bplBody('b',{},null,'','small')+'<b>13–17%</b></div>',t('pro.fatT'),t('pro.fatD')));
  return'<div class="k-stack"><h3 class="pro-h">'+esc(t('pro.gets'))+'</h3><div class="hstrip pro-strip" id="pro_strip" tabindex="0" role="group" aria-label="'+esc(t('pro.gets'))+'">'+out.join('')+'</div>'+
    '<p class="sm muted">'+esc(t('pro.also'))+' '+esc(t('pro.api'))+'</p></div>';
}

/* The server's refusals are codes; each has its own sentence here, anything else is said as it came. */
const PRO_ERR={off:'pro.errOff',retry:'pro.errRetry',plan:'pro.errRetry',now:'pro.okNeed',age:'pro.age',already:'pro.errAlready',none:'pro.errNone',late:'pro.errLate'};
const proErr=e=>{const c=/^billing\.([a-z]+)$/.exec(e&&(e.code||e.message)||''),k=c&&PRO_ERR[c[1]];return k?t(k):e&&e.message||t('net.unreachable')};

/* ---------- where the person stands ---------- */
const proP=(k,p,cls)=>'<p class="'+(cls||'pro-sub')+'">'+esc(t(k,p))+'</p>';
function proStand(v,m){
  const d=v.until?{date:proDay(v.until)}:{}, h=(k,p)=>'<p class="pro-now" id="pro_now" data-state="'+v.k+'">'+esc(t(k,p))+'</p>';
  const aiOff=m.pro&&v.k!=='off'&&aiAllOff()?proP('pro.aiOff'):'';
  if(v.k==='off')return h('pro.off')+proP('pro.offSub');
  /* "free" never stands without the price that follows; where no price may be shown, only the day is said */
  const price=ageMinorNow()?'':proMonthPrice(m);
  if((v.k==='open'||v.k==='early'||v.k==='trial')&&!price)return(v.until?h('pro.ending',d):h('pro.off'))+proP('pro.after')+aiOff;
  if(v.k==='open')return h('pro.open',{price:price})+proP('pro.openSub')+aiOff;
  if(v.k==='free')return h('pro.free')+proP('pro.freeSub');
  if(v.k==='early')return h('pro.early',{date:d.date,price:price})+proP('pro.earlySub')+proP('pro.after')+aiOff;
  if(v.k==='trial')return h('pro.trial',{date:d.date,price:price})+proP('pro.after')+aiOff;
  if(v.k==='gift')return h(v.until?'pro.gift':'pro.giftGood',d)+proP('pro.giftSub')+aiOff;
  if(v.k==='ending')return h('pro.ending',d)+proP('pro.endingSub')+aiOff;
  if(v.k==='failing')return'<div class="pro-fail" role="status">'+h('pro.fail')+proP('pro.failSub')+(m.pro&&v.until?proP('pro.failTo',d):'')+
    (m.manage?uiBtn(t('pro.failBtn'),'proPortal(this)','primary'):'')+'</div>'+aiOff;
  const pr=m.prices, sum=pr&&v.plan&&pr[v.plan]>0?proP(v.plan==='year'?'pro.paidYear':'pro.paidMonth',{price:proMoney(pr[v.plan],pr.currency)}):'';
  return h('pro.paid',d)+sum+aiOff;
}
function proAge(v){
  if(v.why!=='age')return'';
  const born=ageClassNow()==='unknown';
  return'<div class="k-stack" id="pro_age">'+proP('pro.age')+(born?proP('pro.ageBorn')+uiBtn(t('pro.ageBtn'),'idSheet()'):'')+'</div>';
}

/* ---------- buying ---------- */
/* Everything the order holds stands above its button: the plan, the price with VAT, what is taken when, that it renews,
   how to cancel, the 14 days, the seller. The button says only that ordering means paying. */
function proBuyBlock(v,m){
  if(!v.buy)return'';
  const pr=m.prices, cur=pr.currency, plan=proPlan(), sum=proMoney(pr[plan],cur);
  const card=(k,sub)=>'<button type="button" role="radio" class="pro-price" data-plan="'+k+'" aria-checked="'+(plan===k)+'" onclick="proPick(\''+k+'\',this)">'+
    '<span>'+esc(t(k==='year'?'pro.year':'pro.month'))+'</span><b>'+esc(proMoney(pr[k],cur))+'</b><small>'+esc(sub)+'</small></button>';
  const line=(l,val)=>'<div><dt>'+esc(l)+'</dt><dd>'+esc(val)+'</dd></div>', say=ks=>'<p>'+ks.map(k=>esc(t(k,PRO_SELLER))).join(' ')+'</p>';
  const price=pr.year>0?'<div class="pro-prices" role="radiogroup" aria-label="'+esc(t('pro.pick'))+'">'+card('month',t('pro.monthSub'))+
      card('year',t('pro.yearSub',{price:proMoney(pr.year/12,cur)}))+'</div>':
    '<div class="pro-one"><b>'+esc(sum)+'</b><span>'+esc(t('pro.monthSub'))+'</span></div>';
  return'<section class="pro-buy" id="pro_buy"><h3 class="pro-h">'+esc(t(plan==='year'?'pro.nameYear':'pro.nameMonth'))+'</h3>'+price+
    '<dl class="pro-facts">'+line(t('pro.today'),sum)+line(t('pro.next',{date:proDay(proAfter(plan,Date.now()))}),sum)+'</dl>'+
    '<div class="pro-law">'+say(plan==='year'?['pro.renewYear','pro.mailYear']:['pro.renewMonth','pro.noTerm'])+say(['pro.howCancel'])+say(['pro.days14'])+say(['pro.seller','pro.stripe'])+'</div>'+
    '<label class="pro-ok"><input type="checkbox" id="pro_ok"'+(PROUI.ok?' checked':'')+' onchange="proTick(this.checked)"><span>'+esc(t('pro.ok'))+'</span></label>'+
    '<p class="pro-need" id="pro_need" role="alert">'+(PROUI.need?esc(t('pro.okNeed')):'')+'</p>'+
    uiBtn(t('pro.buy'),'proBuy(this)','primary',' id="pro_go" aria-disabled="'+!PROUI.ok+'"')+
    '<div class="pro-law">'+say(['pro.over18'])+(m.pro&&v.until?'<p>'+esc(t('pro.noNeed',{date:proDay(v.until)}))+'</p>':'')+'</div>'+
    '<p class="pro-links"><a href="/terms.html" target="_blank" rel="noopener">'+esc(t('pro.terms'))+'</a><a href="/privacy.html" target="_blank" rel="noopener">'+esc(t('pro.privacy'))+'</a></p></section>';
}
function proPick(k,el){viewSet('pro.plan',k==='year'?'year':'month');haptic('tap');uiKeep(el,render)}
function proTick(on){
  PROUI.ok=!!on;const b=document.getElementById('pro_go');if(b)b.setAttribute('aria-disabled',String(!on));
  if(!on)return;
  PROUI.need=false;const n=document.getElementById('pro_need');if(n)n.textContent='';
}
/* The payment page and the customer's page are both https addresses the server got from the seller. */
function proLeave(r){
  if(!r||!/^https:\/\//.test(String(r.url||'')))throw new Error(t('pro.noPage'));
  location.href=r.url;
}
async function proBuy(btn){
  if(!PROUI.ok){PROUI.need=true;const n=document.getElementById('pro_need');if(n)n.textContent=t('pro.okNeed');haptic('bad');return}
  try{await uiBusy(btn,async function(){proLeave(await api('billing/checkout',{method:'POST',body:{plan:proPlan(),now:true,lang:LANGUAGE()}}))})}
  catch(e){toast(proErr(e),{kind:'bad'})}
}
async function proPortal(btn){
  try{await uiBusy(btn,async function(){proLeave(await api('billing/portal',{method:'POST',body:{lang:LANGUAGE()}}))})}
  catch(e){toast(proErr(e),{kind:'bad'})}
}

/* ---------- the subscription: card, cancelling, money back ---------- */
function proManage(v,m){
  if(v.k!=='paid'&&v.k!=='ending'&&v.k!=='failing')return'';
  const row=(id,k,fn,sub)=>uiRow({label:esc(t(k)),sub:sub?esc(sub):'',raw:true,chev:true,cls:'wk-wrap',attr:'id="'+id+'"',onclick:fn});
  const rows=[];
  if(m.manage)rows.push(row('pro_portal','pro.portal','proPortal(this)'));
  if(v.k!=='ending')rows.push(row('pro_cancel','pro.cancel','proCancelAsk()'));
  const wd=proWithdrawUntil(m,Date.now());
  if(wd)rows.push(row('pro_wd','pro.wd','proWithdrawAsk(this)',t('pro.wdTo',{date:proDay(wd-1)})));
  return rows.length?uiList(rows,t('pro.manage')):'';
}
/* A yes and a way out of the same size; no reason asked, no offer made. */
function proSure(q,body,yes,fn){
  sheet('<h3>'+esc(q)+'</h3>'+body+uiStack(uiBtn(yes,fn,'danger',' id="pro_yes"'),uiBtn(t('pro.keep'),'closeSheet()')));
}
const proSay=(ks,p)=>'<p class="muted sm">'+ks.map(k=>esc(t(k,p))).join(' ')+'</p>';
function proCancelAsk(){
  const m=proState();if(!m)return;
  proSure(t('pro.cancelQ'),proSay(['pro.cancelTo','pro.cancelNo'],{date:proDay(m.until)})+proSay(['pro.cancelKeep']),t('pro.cancel'),'proCancel(this)');
}
/* Withdrawing: the server first says which agreement it would be (nothing changes), the person sees who, what and where
   the confirmation goes, and the button carries its label alone. PROWD: that answer; its id is what is confirmed. */
let PROWD=null;
async function proWithdrawAsk(el){
  try{PROWD=await uiBusy(el,()=>api('billing/withdraw',{method:'POST',body:{lang:LANGUAGE()}}))}
  catch(e){toast(proErr(e),{kind:'bad'});return}
  const d=PROWD, line=(k,v)=>v?'<div><dt>'+esc(t(k))+'</dt><dd>'+esc(v)+'</dd></div>':'';
  proSure(t('pro.wd'),'<dl class="pro-facts">'+line('pro.wdName',d.name)+line('pro.wdWhat',d.contract)+line('pro.wdDay',d.ordered&&proDay(d.ordered))+
    line('pro.wdMail',d.to)+line('pro.wdSum',d.amount>0&&proMoney(d.amount,d.currency))+'</dl>'+proSay(['pro.wdBody']),t('pro.wdOk'),'proWithdraw(this)');
}
/* "Done" comes from the server's yes; the screen then shows what the server holds. */
const proAfterDo=async()=>{await proLoad();renderBg()};
async function proCancel(btn){
  try{await uiBusy(btn,()=>api('billing/cancel',{method:'POST',body:{}}));closeSheet();toast(CL().email?t('pro.cancelMail',{email:CL().email}):t('pro.cancelDone'),{kind:'ok'})}
  catch(e){closeSheet();toast(proErr(e),{kind:'bad'})}
  return proAfterDo();
}
async function proWithdraw(btn){
  try{
    const r=await uiBusy(btn,()=>api('billing/withdraw',{method:'POST',body:{confirm:PROWD&&PROWD.confirm,lang:LANGUAGE()}}));
    closeSheet();PROUI.back='left';PROUI.at=r&&r.at||Date.now();
  }catch(e){closeSheet();toast(proErr(e),{kind:'bad'})}
  return proAfterDo();
}

/* ---------- back from the payment page ---------- */
/* ?pro=done (paid, says the address) or any other ?pro= (left, or the customer's page). The address is only a reason
   to ask: "Payment received" is said once the server answers that this account pays. */
function proReturn(){
  const m=/[?&]pro=([a-z]+)/.exec(location.search||''); if(!m)return;
  history.replaceState(null,'',location.pathname+location.hash);
  TAB='me';NAV=[{screen:'pro',params:{}}];
  PROUI={ok:false,need:false,back:m[1]==='done'?'checking':'',run:PROUI.run+1,why:''};
  render();
  if(PROUI.back)proCheck();else proAsk();
}
async function proCheck(){
  const run=++PROUI.run;
  if(PROUI.back!=='checking'){PROUI.back='checking';render()}
  for(let i=0;i<PRO_CHECKS;i++){
    await proLoad();
    if(run!==PROUI.run)return;
    const v=proNow();
    if(v&&(v.k==='paid'||v.k==='ending')){PROUI.back='done';haptic('ok');renderBg();return}
    if(proError()||!signedIn())break;
    await new Promise(r=>setTimeout(r,PRO_CHECK_MS));
    if(run!==PROUI.run)return;
  }
  PROUI.back='none';renderBg();
}
function proBackBlock(){
  if(PROUI.back==='checking')return'<div class="pro-back" id="pro_back" data-back="checking">'+uiWait(t('pro.checking'),{start:true})+'</div>';
  if(PROUI.back==='done')return'<div class="pro-back" id="pro_back" data-back="done" role="status"><b>'+esc(t('pro.thanks'))+'</b></div>';
  if(PROUI.back==='left')return'<div class="pro-back" id="pro_back" data-back="left" role="status"><b>'+esc(t('pro.wdDone',{date:proDay(PROUI.at),time:new Date(PROUI.at).toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'})}))+'</b>'+proP('pro.wdDoneSub')+'</div>';
  if(PROUI.back==='none')return'<div class="pro-back" id="pro_back" data-back="none" role="status"><b>'+esc(t('pro.notYet'))+'</b>'+proP('pro.notYetSub')+uiBtn(t('pro.again'),'proCheck()')+'</div>';
  return'';
}

/* ---------- the screen ---------- */
/* The figure with its muscles lit, from the crown to the waist; the words stand under it, never on it. */
const PRO_LIT={chest:1,fdelt:1,sdelt:1,biceps:1,forearm:1,abs:1,obliques:1,neck:1};
/* The same crop for the silhouette and for the figure that takes its place when its sheet has loaded. */
function proFigure(){
  const crop=h=>h.replace('xMidYMid meet','xMidYMin slice'), fig=how=>crop(bplFig('f',PRO_LIT,null,how));
  return bplOr(bplLite('f','lite'),fig('still'),()=>fig('lite'));
}
function viewPro(){
  const m=proState(), v=proNow();
  let mid;
  if(!signedIn())mid='<p class="pro-now" id="pro_now" data-state="signedout">'+esc(t('pro.signT'))+'</p>'+proP('pro.freeSub')+uiBtn(t('morefr.signIn'),'authSheet()','primary');
  else if(!m&&proError())mid='<p class="pro-sub" role="status">'+esc(proError())+'</p>'+uiBtn(t('food.retry'),'proRetry(this)');
  else if(!m)mid=uiWait(t('pro.load'),{start:true});
  else mid=proStand(v,m);
  const body='<div class="pro-hero">'+proFigure()+'</div>'+
    '<div class="pro-top"><h2 class="k-title" translate="no">'+PRO_NAME+'</h2>'+proBackBlock()+proWhyBlock()+mid+'</div>'+
    (m&&v?proManage(v,m):'')+proTiles()+(m&&v?proBuyBlock(v,m)+proAge(v):'');
  return'<div class="pro">'+uiScreen({body:body})+'</div>';
}
function proRetry(btn){uiBusy(btn,()=>proLoad()).then(render)}

/* The account's plan is asked for once a start, after the first draw; again when the person comes back to the open
   screen (the payment page, the customer's page), and when More is drawn without it. */
if(typeof window!=='undefined'){
  window.addEventListener('load',function(){setTimeout(function(){try{proReturn()}catch(e){}if(!proState())proAsk()},900)});
  const again=function(){if(!document.hidden&&NAV.length&&NAV[NAV.length-1].screen==='pro'&&PROUI.back!=='checking')proAsk()};
  document.addEventListener('visibilitychange',again);
  window.addEventListener('pageshow',function(e){if(e.persisted)again()});
}
