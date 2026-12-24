/* OVERHUMAN — the Pro screen, the "Plan" row on More, and the Pro label at the AI places.

   Ivan, 22 Dec: «З приводу преміуму і цього всього теж публікуй, воно вже має бути на апці.»
   Everything shown here is the server's answer (core/pro.js, GET billing/me): who has Pro, until when, whether
   anything can be bought. Buying is a redirect to the payment page the server names; the card never comes near the
   app. Coming back from it proves nothing, so the screen asks the server and says only what it answers.

   What it never does: open by itself, remind, count down, or show a button that leads nowhere. With payments not
   connected there is no price; a person under 18 sees none either. Cancelling is two taps: the button, then yes. */
const PRO_SELLER={name:'Shvab Systems',org:'931 868 535',mail:'hello@overhuman.app'};
/* ok: the request to start at once, ticked by the person each time — never remembered, never ticked for them.
   back: '' | 'checking' | 'done' | 'none', the return from the payment page; 'left' after a withdrawal, `at` its moment. */
let PROUI={ok:false,need:false,back:'',run:0,why:''};   // why: 'programs' | 'stats' | 'integrations', what was tapped to come here
const PRO_CHECK_MS=2500, PRO_CHECKS=8;       // the payment page's news reaches the server in seconds; asked for 20 s, then by hand

const proDay=d=>{const x=new Date(d);return fmtDate(/^\d{4}-\d{2}-\d{2}$/.test(String(d))?String(d):x,{day:'numeric',month:'long',year:'numeric'}).replace(/\s*р\.$/,'')};   // cyr-ok the "р." Intl puts after a Ukrainian year
/* Prices come in the currency's hundredths (1200 = 12 kr). */
function proMoney(n,cur){
  const v=n/100;
  if(cur&&cur!=='NOK')return new Intl.NumberFormat(LOC(),{style:'currency',currency:cur}).format(v);
  return t('pro.money',{n:new Intl.NumberFormat(LOC(),{minimumFractionDigits:v%1?2:0,maximumFractionDigits:2}).format(v)});
}
/* The year may not be on sale: then the month is the plan, whatever was picked before. */
const proPlan=()=>{const m=proState();return viewOf('pro.plan','month')==='year'&&(!m||(m.prices&&m.prices.year>0))?'year':'month'};
const proMonthPrice=m=>m&&m.prices&&m.prices.month>0?proMoney(m.prices.month,m.prices.currency):'';
const proNow=()=>{const v=proView(proState(),ageMinorNow(),ageClassNow()==='adult');return v&&storeApp()?Object.assign(v,{buy:false,soon:false,why:null}):v};

/* ---------- the App Store and Google Play apps ---------- */
/* Nothing is sold there and nothing leads to paying (core/store-app.js says what selling through the store would take):
   no price, no order, no payment page, no list of what Pro adds. Whoever has Pro keeps all of it and is told what they
   have and until when; whoever has none is told, where they tapped, that the thing is not in this version. */
const PRO_HELD=['paid','ending','failing','gift','tester','early','trial'];
const proHeld=()=>{const v=proNow();return!!v&&PRO_HELD.indexOf(v.k)>=0};
const PRO_NONE={programs:()=>[t('pro.noneProgT',{n:proLimit('programmes')}),t('pro.noneProg')],
  stats:()=>[t('pro.noneStatsT',{n:proLimit('statsMonths')}),t('pro.noneStats')],
  integrations:()=>[t('pro.noneConnT',{n:proLimit('integrations')}),t('pro.noneConn')]};
const PRO_LIMIT={programs:'programmes',stats:'statsMonths',integrations:'integrations'};
/* The limit's number may be gone by the time the answer comes (Pro has just begun): then the plain sentence. */
function proNone(why){
  const x=PRO_NONE[why]&&proLimit(PRO_LIMIT[why])!=null?PRO_NONE[why]():[t('pro.none'),''];
  sheet('<div id="pro_none"><h3>'+esc(x[0])+'</h3>'+(x[1]?'<p class="muted sm">'+esc(x[1])+'</p>':'')+'</div>'+uiStack(uiBtn(t('pro.noneOk'),'closeSheet()')));
}
/* Said only where the person came for the thing itself. A verdict, a report, a swap or a draft made by the app's own
   rules is whole without AI, so nothing is said to be missing there. */
const PRO_NOTE={label:'pro.labelNoApp',supp:'pro.noneSupp',bodyfat:'pro.noneFat'};
const proNote=feat=>PRO_NOTE[feat]?'<p class="k-sub wk-src" data-pro-none="'+feat+'">'+esc(t(PRO_NOTE[feat]))+'</p>':'';
function viewProStore(){
  const m=proState(), v=proNow(), say=x=>'<p class="pro-now" id="pro_now" data-state="'+(v?v.k:'none')+'"><b>'+esc(x)+'</b></p>';
  proNeed();
  let mid;
  if(signedIn()&&!m)mid=proError()?'<p class="pro-sub" role="status">'+esc(proError())+'</p>'+uiBtn(t('food.retry'),'proRetry(this)'):uiWait(t('pro.load'),{start:true});
  else if(PROUI.back==='left')mid=proBackBlock();
  else if(!signedIn()||!proHeld())mid=say(t('pro.none'));
  else{
    const over=v.k==='failing'&&!m.pro, d=v.until&&!over?{date:proDay(v.until)}:null, ends=v.k!=='paid'&&d;
    mid=say(over?t('pro.fail'):!d?t('pro.rowGood'):t(v.k==='paid'?'pro.paid':'pro.ending',d))+
      (over?proP('pro.failRecApp'):v.k==='failing'?proP('pro.fail'):v.k==='ending'?proP('pro.endingSub'):v.k==='tester'&&m.seat?proP('pro.first',{n:m.seat.of}):'')+
      (ends?proP('pro.heldAfter'):'')+(m.pro&&aiAllOff()?proP('pro.aiOff'):'');
  }
  return'<div class="pro">'+uiScreen({body:proHero(v)+'<div class="pro-top"><h2 class="pro-name" translate="no">OVERHUMAN '+uiPro({in:true,big:true})+'</h2>'+mid+'</div>'+(m&&v&&proHeld()?proManage(v,m):'')})+'</div>';
}

/* ---------- the pictures ---------- */
/* The violet plate is the sign of Pro: one large picture leads each state, and no two states share one. Each stands on
   nothing and comes twice, for the dark theme and the light; the theme fetches only its own (index.html --pic-dk). */
const PRO_PLATE='<img class="pro-plate" src="/img/pro/plate.webp" alt="" width="30" height="30" loading="lazy" decoding="async">';
function proImg(name){
  const one=(cls,th)=>'<img class="'+cls+'" src="/img/pro/'+name+'-'+th+'.webp" alt="" loading="lazy" decoding="async">';
  return one('pic-dk','dark')+one('pic-lt','light');
}
function proHero(v){
  /* the day the payment arrives has a picture of its own: the finish line */
  if(proDone(v))return'<div class="pro-hero" data-pic="finish" aria-hidden="true"><img src="/img/signin/elephant2.webp" alt="" decoding="async"></div>';
  const why=proWhyNow(), k=why==='programs'?'rack':why==='stats'?'steps':why==='integrations'?'pair':PROUI.back&&PROUI.back!=='done'?'have':
    v&&v.k==='failing'?'fail':v&&(v.k==='paid'||v.k==='ending')?'mine':'have';
  return'<div class="pro-hero" data-pic="'+k+'" aria-hidden="true">'+proImg(k)+'</div>';
}
/* One sentence, said large up to its first comma and quietly after it: "Free until 5 January, | then so much a month". */
function proSplit(x,cut){
  const i=x.indexOf(cut); if(i<0)return esc(x);
  return'<b>'+esc(x.slice(0,i))+'</b> <small>'+esc(x.slice(i+1).trim())+'</small>';
}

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
/* The tester's card on More, right above Friends (Ivan, 23 Dec: the hamster): only while the server says that the
   account's free year runs, so nobody else sees it and nothing stands in its place. All of it is one button. */
function proTesterCard(){
  const m=proState(), v=proNow(); if(!signedIn()||!v||v.k!=='tester'||!m.seat||!v.until)return'';
  const day=proDay(v.until), seat={n:m.seat.n,of:m.seat.of}, cell=(k,x)=>'<span><span>'+esc(t(k))+'</span><b>'+esc(x)+'</b></span>';
  /* in a store app the same card is a thank-you gift: a store takes no beta (Apple 2.2), and nothing there speaks of paying */
  const K=storeApp()?{seat:'pro.giftSeat',year:'pro.giftYear',say:'pro.giftSay',after:'pro.giftAfter',a11y:'pro.giftCardA11y'}:{seat:'pro.testSeat',year:'pro.testYear',say:'pro.testSay',after:'pro.testFree',a11y:'pro.testCardA11y'};
  return'<button type="button" class="pro-tester" id="p_tester" aria-label="'+esc(t(K.a11y,Object.assign({date:day},seat)))+'" onclick="proOpen()">'+
    '<span class="top"><span class="say"><span class="k-pro">'+esc(t(K.seat,seat))+'</span><b>'+esc(t(K.year))+'</b><span>'+esc(t(K.say))+'</span></span>'+
    '<img src="/img/bring/hamster.webp" alt="" width="472" height="560" decoding="async"></span>'+
    '<span class="cells">'+cell('pro.testTo',day)+cell('pro.testNext',t(K.after))+'</span></button>';
}
function proMoreRow(){
  proNeed();
  if(storeApp()&&!(signedIn()&&proHeld()))return'';
  return uiBlocks([uiStack(uiList([uiRow({pic:PRO_PLATE,raw:true,label:esc(t('pro.row')),sub:esc(proRowSub()),onclick:'proOpen()',chev:true,attr:'id="p_plan"'})]))]);
}
/* Drawn with no answer yet, the plan is asked for, whichever way the person came: also back from the sign-in screen
   onto the page they were at, where nothing else asks and "Checking your plan" stood for good. */
function proNeed(){if(signedIn()&&!proState()&&!proError())proAsk()}
/* Asked in the background; drawn again only when the answer changed something. At the start (below) a question that
   had no answer changes nothing on the screen, so nothing is drawn again. */
function proAsk(){
  setTimeout(function(){proLoad().then(function(ch){if(ch)renderBg()})},0);
}
function proOpen(why){
  if(storeApp()&&!proHeld()){proNone(why);return}
  PROUI={ok:false,need:false,back:'',run:PROUI.run+1,why:typeof why==='string'?why:''};go('pro');proAsk();
}
/* The label itself was tapped. */
function proTap(){if(SHEET)closeSheet();proOpen()}
/* The one door a new program goes through. True: the free places are taken, and the Pro screen says so instead. */
function proDoor(){
  if(planRoom())return false;
  if(SHEET)closeSheet();
  proOpen('programs');return true;
}
/* What was tapped and why it led here; gone as soon as it no longer holds. */
const proWhyNow=()=>PROUI.back?'':PROUI.why==='programs'&&!planRoom()?'programs':PROUI.why==='stats'&&statsSince()?'stats':PROUI.why==='integrations'&&!connRoom()?'integrations':'';
function proWhyBlock(){
  const w=proWhyNow(); if(!w)return'';
  const big=(n,k,sub)=>'<p class="pro-num">'+esc(t('pro.whyCount',{n:Math.max(n,k),k:k}))+'</p>'+proP(sub);
  return'<div class="pro-why" id="pro_why" data-why="'+w+'">'+(w==='programs'?big(planOwnCount(),proLimit('programmes'),'pro.whyProgSub'):
    w==='integrations'?big(connHeld().length,proLimit('integrations'),'pro.whyConnSub'):
    '<p class="pro-now"><b>'+esc(t('pro.whyStats',{n:proLimit('statsMonths')}))+'</b></p>'+proP('pro.whyStatsSub'))+'</div>';
}
function proStatsMark(){
  if(storeApp()||!statsSince())return'';
  return uiList([uiRow({label:esc(t('pro.markStats')),raw:true,cls:'wk-wrap pro-mark',chev:true,end:uiPro({in:true}),onclick:"proOpen('stats')"})]);
}

/* ---------- the Pro label (uiPro, ui/kit.js) ---------- */
/* One row under a rule-made answer: what the AI would add, and the way to the Pro screen. Nothing is taken away for
   it. `from`: the call that draws the sheet the row stands on, so Back returns to that sheet. */
const PRO_MARK={explain:'pro.markWhy',weekly:'pro.markWeek',swap:'pro.markSwap',draft:'pro.markDraft',label:'pro.markLabel',supp:'pro.markSupp',bodyfat:'pro.markFat'};
function proMark(feat,from){
  if(!proMarked(feat))return'';
  if(storeApp())return proNote(feat);
  return uiList([uiRow({label:esc(t(PRO_MARK[feat])),sub:feat==='label'?esc(t('pro.labelFree')):'',raw:true,cls:'wk-wrap pro-mark',chev:true,
    end:uiPro({in:true}),onclick:from?"proFrom('"+from+"')":'proOpen()'})]);
}
const PRO_SHEETS={why:()=>'coachSheet('+COACHI+')',label:()=>"scanSheet('label')"};
function proFrom(k){
  const js=PRO_SHEETS[k]();
  if(k==='label')stopScan();
  closeSheet();proOpen();
  NAV[NAV.length-1].from=js;
}

/* ---------- what Pro adds ---------- */
/* Only what the owner's list has under Pro (proAdds). One strip to swipe: a large picture of the thing on the tile's own surface, its name and one line. */
function proTile(id,pic,title,text){return'<div class="pro-tile" data-tile="'+id+'"><div class="pro-pic" aria-hidden="true">'+pic+'</div><b>'+esc(title)+'</b><span>'+esc(text)+'</span></div>'}
const proPair=(a,b)=>'<img class="'+a+'" src="'+b+'" alt="" loading="lazy" decoding="async">';
const proGym=id=>'<span>'+proPair('pic-dk','/img/eq/gym/'+id+'.webp')+proPair('pic-lt','/img/eq/gym/'+id+'-l.webp')+'</span>';
/* The label of a packet of oats, with the catalogue's own numbers. */
function proLabelPic(){
  const o=(FOOD_BASE.find(x=>x.base==='oats-r')||{}).per; if(!o)return'';
  const g=v=>t('pro.gram',{n:Math.round(v)}), rows=[['pro.labelK',t('pro.kcal',{n:Math.round(o.kcal)})],['pro.labelP',g(o.p)],['pro.labelC',g(o.c)],['pro.labelF',g(o.f)]];
  return'<div class="pro-label"><i>'+esc(t('pro.labelX'))+'</i>'+rows.map(r=>'<p><span>'+esc(t(r[0]))+'</span><b>'+esc(r[1])+'</b></p>').join('')+'</div>';
}
const PRO_YEAR=[38,46,44,55,52,63,30,58,70,68,82,96];   // an example year, month by month; the free plan sees the last three
const proYearPic=()=>'<div class="pro-bars">'+PRO_YEAR.map((h,i)=>'<i'+(i>8?' class="now"':'')+' style="height:'+h+'%"></i>').join('')+'</div>';
/* The figure with its muscles lit, large: cropped to the part the tile is about. */
function proFig(lit,cls){
  const crop=h=>h.replace('xMidYMid meet','xMidYMin slice'), fig=how=>crop(bplFig('f',lit,null,how));
  return'<div class="'+cls+'">'+bplOr(bplLite('f','lite'),fig('still'),()=>fig('lite'))+'</div>';
}
function proTiles(){
  const f=proFree()||{}, out=[], T=(k,id,pic,a,b,p)=>{if(proAdds(k))out.push(proTile(id,pic,t(a),t(b,p)))};
  T('explain','explain',proFig({chest:1},'pro-chest'),'pro.whyT','pro.whyD');
  T('label','label',proLabelPic(),'pro.labelT','pro.labelD');
  /* swaps and the next block share a tile; with one of them free for everybody it names the other alone */
  const sw=proAdds('swap'), dr=proAdds('draft');
  T(sw?'swap':'draft','swap','<div class="pro-swap">'+proGym('benchpress')+proGym('dumbbell')+'</div>',sw&&dr?'pro.swapT':sw?'pro.swapOne':'pro.draftOne','pro.swapD');
  T('weekly','weekly','<div class="pro-man"><img src="/img/sport-big/gym.webp" alt="" loading="lazy" decoding="async"></div>','pro.weekT','pro.weekD');
  T('statsMonths','stats',proYearPic(),'pro.histT','pro.histD',{n:f.statsMonths});
  T('programmes','programs','<div class="pro-parts">'+['chest','back','core'].map(k=>'<span>'+bplPart(k)+'</span>').join('')+'</div>','pro.progT','pro.progD',{n:f.programmes});
  T('integrations','integrations','<div class="pro-bar"><img src="/img/things/barbell.webp" alt="" loading="lazy" decoding="async"></div>','pro.connT','pro.connD',{n:f.integrations});
  T('supp','supp','<div class="pro-jar"><i></i><b>'+esc(t('pro.suppX'))+'</b></div>','pro.suppT','pro.suppD');
  /* the photo estimate is closed under 18 (domain/age-policy.js), so it is not offered to someone known to be */
  if(!ageMinorNow())T('bodyfat','bodyfat','<div class="pro-fat">'+bplBody('f',{},null,'','small')+bplBody('b',{},null,'','small')+'</div>','pro.fatT','pro.fatD');
  if(!out.length)return'';
  return'<section class="pro-gets"><h3 class="pro-h">'+esc(t('pro.gets'))+'</h3><div class="hstrip pro-strip" id="pro_strip" tabindex="0" role="group" aria-label="'+esc(t('pro.gets'))+'">'+out.join('')+'</div></section>';
}

/* The server's refusals are codes; each has its own sentence here, anything else is said as it came. */
const PRO_ERR={off:'pro.errOff',retry:'pro.errRetry',plan:'pro.errRetry',now:'pro.okNeed',age:'pro.age',already:'pro.errAlready',none:'pro.errNone',late:'pro.errLate'};
const proErr=e=>{const c=/^billing\.([a-z]+)$/.exec(e&&(e.code||e.message)||''),k=c&&PRO_ERR[c[1]];return k?t(k):e&&e.message||t('net.unreachable')};

/* ---------- where the person stands ---------- */
const proP=(k,p,cls)=>'<p class="'+(cls||'pro-sub')+'">'+esc(t(k,p))+'</p>';
function proStand(v,m){
  const d=v.until?{date:proDay(v.until)}:{}, say=x=>'<p class="pro-now" id="pro_now" data-state="'+v.k+'">'+x+'</p>', h=(k,p)=>say('<b>'+esc(t(k,p))+'</b>');
  const two=(k,p)=>say(proSplit(t(k,p),','));
  const timed=PRO_TIMED.indexOf(v.k)>=0;
  const notes=(v.k==='tester'&&m.seat?proP('pro.tester',{n:m.seat.of}):'')+(m.pro&&v.k!=='off'&&aiAllOff()?proP('pro.aiOff'):'');
  const go=proGo(v);
  if(v.k==='off')return h('pro.off')+proP('pro.offSub');
  /* "free" never stands without the price that follows; where no price may be shown, only the day is said */
  const price=ageMinorNow()?'':proMonthPrice(m);
  if((v.k==='open'||timed)&&!price)return(v.until?h('pro.ending',d):h('pro.off'))+notes;
  if(v.k==='open')return two('pro.open',{price:price})+notes;
  /* it is recommended once it can be bought; until then the headline only says what it is */
  if(v.k==='free')return v.soon?h('pro.more')+proP('pro.moreSub'):h('pro.rec')+proP('pro.recSub')+go;
  if(timed)return two(v.k==='trial'?'pro.trial':'pro.early',{date:d.date,price:price})+notes+go;
  if(v.k==='gift')return h(v.until?'pro.gift':'pro.giftGood',d)+proP('pro.giftSub')+notes+go;
  if(v.k==='ending')return h('pro.ending',d)+proP('pro.endingSub')+notes;
  if(v.k==='failing')return proFail(v,m)+notes;
  const pr=m.prices, sum=pr&&v.plan&&pr[v.plan]>0?proP(v.plan==='year'?'pro.paidYear':'pro.paidMonth',{price:proMoney(pr[v.plan],pr.currency)}):'';
  return h('pro.paid',d)+sum+notes;
}
/* The renewal did not go through: what was not taken, how many days Pro still has, what happened and what to do, and the
   one button. With the days over (on hold) there is no day to promise. */
const PRO_GRACE=14;                          // days a failed renewal keeps Pro (worker/billing.js graceDays): the strip's length
const proRows=rows=>'<div class="pro-rows">'+rows.map(x=>'<div>'+icon(x[0],22)+'<p><b>'+esc(x[1])+'</b><small>'+esc(x[2])+'</small></p></div>').join('')+'</div>';
function proSum(v,m){const pr=m.prices;return pr&&v.plan&&pr[v.plan]>0?proMoney(pr[v.plan],pr.currency):''}
function proFail(v,m){
  const sum=proSum(v,m), on=!!(m.pro&&v.until), n=on?Math.max(1,Math.ceil((new Date(v.until)-Date.now())/864e5)):0;
  const say=on?t('pro.failDays',{n:n,date:proDay(v.until)}):'', cut=say.indexOf(' ');   // the number is said large, the rest beside it
  const days=on?'<div class="pro-left"><p><b>'+esc(say.slice(0,cut))+'</b> <span>'+esc(say.slice(cut+1))+'</span></p><div aria-hidden="true">'+
    Array.from({length:PRO_GRACE},(_,i)=>'<i'+(i<n?' class="on"':'')+'></i>').join('')+'</div></div>':'';
  return'<div class="pro-fail"><div role="status"><p class="pro-now" id="pro_now" data-state="failing"><b>'+esc(t('pro.fail'))+'</b></p>'+
    (sum?proP(v.plan==='year'?'pro.failYear':'pro.failMonth',{price:sum}):'')+'</div>'+days+
    proRows([['info',t('pro.failWhat'),t('pro.failWhatD')],['repeat',t('pro.failDo'),t(on?'pro.failDoD':'pro.failDoHold')],['lock',t('pro.failRec'),t('pro.failRecD')]])+
    (m.manage?uiBtn(t('pro.failBtn'),'proPortal(this)','primary'):'')+'</div>';
}
/* Just paid: a tick, the sum, until when Pro works and what follows. The short reaction plays once, on arrival. */
const proDone=v=>!!(v&&PROUI.back==='done'&&(v.k==='paid'||v.k==='ending'));
function proPaid(v,m){
  const sum=proSum(v,m), cell=(k,x)=>'<div><dt>'+esc(t(k))+'</dt><dd>'+esc(x)+'</dd></div>';
  return'<div class="pro-back" id="pro_back" data-back="done"><div class="pro-got" role="status"><i class="pro-tick" aria-hidden="true"></i><div><p class="pro-now" id="pro_now" data-state="'+v.k+'"><b>'+
      esc(t('pro.thanks'))+'</b></p>'+proP('pro.thanksSub')+'</div></div>'+
    '<div class="pro-slip"><dl class="pro-cells">'+(sum?cell('pro.slipSum',sum):'')+(v.until?cell('pro.slipTo',proDay(v.until)):'')+'</dl>'+
    '<dl class="pro-lines">'+cell('pro.slipMail',t('pro.slipMailV'))+(sum&&v.k==='paid'?cell('pro.slipNext',t(v.plan==='year'?'pro.everyYear':'pro.everyMonth',{price:sum})):'')+'</dl></div></div>';
}
/* Under the benefits, two short lines at most: nothing is charged by itself, and Pro cannot be bought yet. */
function proAfterwards(v){
  const timed=PRO_TIMED.indexOf(v.k)>=0, out=(timed?proP('pro.after'):'')+(v.soon||v.k==='open'?proP('pro.soon'):'');
  return out?'<div class="pro-foot">'+out+'</div>':'';
}
/* The way to the order, a screen of its own. Not drawn while nothing can be bought. */
const proGo=v=>v.buy?uiBtn(t('pro.goBuy'),"go('proorder')",'primary',' id="pro_togo"'):'';
function proAge(v){
  if(v.why!=='age')return'';
  const born=ageClassNow()==='unknown';
  return'<div class="k-stack" id="pro_age">'+proP('pro.age')+(born?proP('pro.ageBorn')+uiBtn(t('pro.ageBtn'),'idSheet()'):'')+'</div>';
}

/* ---------- buying ---------- */
/* The order (Ivan, 23 Dec: variant 2, with what the year saves). Everything it holds stands above the consent: the plan,
   the price with VAT, what is taken when, that it renews, how to cancel, the 14 days, the seller; the bar repeats the sums
   beside the button, whose words say only that ordering means paying. */
const PRO_NOTICE=15;                         // days before a yearly renewal that the letter goes out (worker/billing.js renewAhead)
/* What twelve months cost paid monthly, and how much less the year is: our own two prices, or nothing when it saves nothing. */
function proSaving(pr){const all=pr.month*12, less=pr.year>0?all-pr.year:0;return less>0?{all:all,less:less}:null}
function proOrder(v,m){
  const pr=m.prices, cur=pr.currency, two=pr.year>0, plan=proPlan(), yr=plan==='year', M=n=>proMoney(n,cur), sum=M(pr[plan]), gain=proSaving(pr);
  const inside=(k,a,b)=>'<b>'+esc(M(pr[k]))+'</b><small>'+esc(a)+'</small><small>'+esc(b)+'</small>';
  const mon=[t('pro.monthSub'),t('pro.monthEach')], year=[t('pro.yearSub'),t('pro.yearEach',{price:M(pr.year/12)})];
  const card=(k,x)=>'<button type="button" role="radio" class="pro-price" data-plan="'+k+'" aria-checked="'+(plan===k)+'" onclick="proPick(\''+k+'\',this)">'+
    '<span>'+esc(t(k==='year'?'pro.year':'pro.month'))+'<i aria-hidden="true"></i></span>'+inside(k,x[0],x[1])+(k==='year'&&gain?'<em>'+esc(t('pro.save',{price:M(gain.less)}))+'</em>':'')+'</button>';
  const cell=(l,x)=>'<div><dt>'+esc(l)+'</dt><dd>'+esc(x)+'</dd></div>';
  const law=(ic,k,more)=>{const x=t(k,PRO_SELLER), i=x.indexOf('\n');return[ic,x.slice(0,i),x.slice(i+1)+(more?' '+more:'')]};
  const sec=(k,x)=>'<section class="pro-sec"><h3 class="pro-h">'+esc(t(k))+'</h3>'+x+'</section>';
  return'<div class="pro-hero" data-pic="order" aria-hidden="true">'+proImg('rack')+'</div>'+
    '<div class="pro-top one"><h2 class="pro-name" translate="no">OVERHUMAN '+uiPro({in:true,big:true})+'</h2>'+
      (two?'<div class="pro-prices" role="radiogroup" aria-label="'+esc(t('pro.pick'))+'">'+card('month',mon)+card('year',year)+'</div>':'<div class="pro-price pro-one"><span>'+esc(t('pro.month'))+'</span>'+inside('month',mon[0],mon[1])+'</div>')+'</div>'+
    sec('pro.when','<figure class="pro-slip pro-when"><dl class="pro-cells">'+cell(t('pro.today'),sum)+cell(proDay(proAfter(plan,Date.now())),sum)+'</dl>'+
      (yr&&gain?'<figcaption>'+esc(t('pro.yearVs',{price:M(gain.all)}))+'</figcaption>':'')+'</figure>')+
    sec('pro.law',proRows([law('repeat',yr?'pro.renewYear':'pro.renewMonth',yr?t('pro.mailYear',{n:PRO_NOTICE}):t('pro.noTerm')),law('close','pro.howCancel'),law('undo','pro.days14')]))+
    '<div class="pro-sec"><label class="pro-ok"><input type="checkbox" id="pro_ok"'+(PROUI.ok?' checked':'')+' onchange="proTick(this.checked)"><span>'+esc(t('pro.ok'))+'</span></label>'+
      '<p class="pro-need" id="pro_need" role="alert">'+(PROUI.need?esc(t('pro.okNeed')):'')+'</p>'+
      '<p class="pro-law">'+esc([t('pro.seller',PRO_SELLER),t('pro.stripe'),t('pro.over18')].concat(m.pro&&v.until?[t('pro.noNeed',{date:proDay(v.until)})]:[]).join(' '))+'</p>'+
      '<p class="pro-links"><a href="/terms.html" target="_blank" rel="noopener">'+esc(t('pro.terms'))+'</a><a href="/privacy.html" target="_blank" rel="noopener">'+esc(t('pro.privacy'))+'</a></p></div>';
}
function proOrderBar(m){
  const plan=proPlan(), x=t(plan==='year'?'pro.barYear':'pro.barMonth',{price:proMoney(m.prices[plan],m.prices.currency)}), i=x.indexOf('\n');
  return'<p><b>'+esc(x.slice(0,i))+'</b> '+esc(x.slice(i+1))+'</p>'+uiBtn(t('pro.buy'),'proBuy(this)','primary',' id="pro_go" aria-disabled="'+!PROUI.ok+'"');
}
/* Only while it can be ordered; anything else is the Pro screen, which says where the person stands. */
function viewProOrder(){
  const m=proState(), v=proNow();
  if(!signedIn()||!m||!v||!v.buy)return viewPro();
  return'<div class="pro pro-order" id="pro_buy">'+uiScreen({body:proOrder(v,m),bar:proOrderBar(m)})+'</div>';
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
  if(storeApp())return;
  if(!PROUI.ok){PROUI.need=true;const n=document.getElementById('pro_need');if(n)n.textContent=t('pro.okNeed');
    const o=document.querySelector('.pro-ok');if(o)o.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'center'});haptic('bad');return}
  try{await uiBusy(btn,async function(){proLeave(await api('billing/checkout',{method:'POST',body:{plan:proPlan(),now:true,lang:LANGUAGE()}}))})}
  catch(e){toast(proErr(e),{kind:'bad'})}
}
async function proPortal(btn){
  if(storeApp())return;
  try{await uiBusy(btn,async function(){proLeave(await api('billing/portal',{method:'POST',body:{lang:LANGUAGE()}}))})}
  catch(e){toast(proErr(e),{kind:'bad'})}
}

/* ---------- the subscription: card, cancelling, money back ---------- */
function proManage(v,m){
  if(v.k!=='paid'&&v.k!=='ending'&&v.k!=='failing')return'';
  const row=(id,k,fn,sub)=>uiRow({label:esc(t(k)),sub:sub?esc(sub):'',raw:true,chev:true,cls:'wk-wrap',attr:'id="'+id+'"',onclick:fn});
  const rows=[];
  if(m.manage&&!storeApp())rows.push(row('pro_portal',v.k==='failing'?'pro.receipts':'pro.portal','proPortal(this)'));
  if(v.k!=='ending')rows.push(row('pro_cancel','pro.cancel','proCancelAsk()'));
  const wd=proWithdrawUntil(m,Date.now());
  if(wd)rows.push(row('pro_wd','pro.wd','proWithdrawAsk(this)',t('pro.wdTo',{date:proDay(wd-1)})));
  return rows.length?uiList(rows,t('pro.manage')):'';
}
/* A yes and a way out of the same size; no reason asked, no offer made. */
function proSure(q,body,yes,fn){
  sheet('<div class="pro-ask"><img src="/img/pro/plate.webp" alt="" width="96" height="96"><h3>'+esc(q)+'</h3>'+body+'</div>'+uiStack(uiBtn(yes,fn,'danger',' id="pro_yes"'),uiBtn(t('pro.keep'),'closeSheet()')));
}
const proSay=(ks,p,cls)=>'<p class="'+(cls||'pro-sub')+'">'+ks.map(k=>esc(t(k,p))).join(' ')+'</p>';
function proCancelAsk(){
  const m=proState();if(!m)return;
  proSure(t('pro.cancelQ'),proSay(['pro.cancelTo','pro.cancelNo'],{date:proDay(m.until)},'pro-main')+proSay(['pro.cancelKeep']),t('pro.cancel'),'proCancel(this)');
}
/* Withdrawing: the server first says which agreement it would be (nothing changes), the person sees who, what and where
   the confirmation goes, and the button carries its label alone. PROWD: that answer; its id is what is confirmed. */
let PROWD=null;
async function proWithdrawAsk(el){
  try{PROWD=await uiBusy(el,()=>api('billing/withdraw',{method:'POST',body:{lang:LANGUAGE()}}))}
  catch(e){toast(proErr(e),{kind:'bad'});return}
  const d=PROWD, line=(k,v)=>v?'<div><dt>'+esc(t(k))+'</dt><dd>'+esc(v)+'</dd></div>':'';
  proSure(t('pro.wd'),'<dl class="pro-facts">'+line('pro.wdName',d.name)+line('pro.wdWhat',d.contract)+line('pro.wdDay',d.ordered&&proDay(d.ordered))+
    line('pro.wdMail',d.to)+line('pro.wdSum',!storeApp()&&d.amount>0&&proMoney(d.amount,d.currency))+'</dl>'+proSay(['pro.wdBody']),t('pro.wdOk'),'proWithdraw(this)');
}
/* "Done" comes from the server's yes; the screen then shows what the server holds. */
const proAfterDo=async()=>{await proLoad();renderBg()};
async function proCancel(btn){
  try{await uiBusy(btn,()=>api('billing/cancel',{method:'POST',body:{}}));closeSheet();PROUI.back='';toast(CL().email?t('pro.cancelMail',{email:CL().email}):t('pro.cancelDone'),{kind:'ok'})}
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
  if(storeApp()){proAsk();return}      // a link from the website's payment page opened in the app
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
    if(v&&(v.k==='paid'||v.k==='ending')){PROUI.back='done';PROUI.glad=Date.now();haptic('ok');renderBg();return}
    if(proError()||!signedIn())break;
    await new Promise(r=>setTimeout(r,PRO_CHECK_MS));
    if(run!==PROUI.run)return;
  }
  PROUI.back='none';renderBg();
}
function proBackBlock(){
  if(PROUI.back==='checking')return'<div class="pro-back" id="pro_back" data-back="checking">'+uiWait(t('pro.checking'),{start:true})+'</div>';
  if(PROUI.back==='left')return'<div class="pro-back" id="pro_back" data-back="left" role="status"><p class="pro-now"><b>'+esc(t('pro.wdDone',{date:proDay(PROUI.at),time:new Date(PROUI.at).toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'})}))+'</b></p>'+proP('pro.wdDoneSub')+'</div>';
  if(PROUI.back==='none')return'<div class="pro-back" id="pro_back" data-back="none" role="status"><p class="pro-now"><b>'+esc(t('pro.notYet'))+'</b></p>'+proP('pro.notYetSub')+uiBtn(t('pro.again'),'proCheck()')+'</div>';
  return'';
}

/* ---------- the screen ---------- */
function viewPro(){
  if(storeApp())return viewProStore();
  const m=proState(), v=proNow(), why=proWhyNow();
  let mid;
  proNeed();
  if(!signedIn())mid='<p class="pro-now" id="pro_now" data-state="signedout"><b>'+esc(t('pro.signT'))+'</b></p>'+uiBtn(t('morefr.signIn'),'authSheet()','primary');
  else if(!m&&proError())mid='<p class="pro-sub" role="status">'+esc(proError())+'</p>'+uiBtn(t('food.retry'),'proRetry(this)');
  else if(!m)mid=uiWait(t('pro.load'),{start:true});
  else if(!why&&proDone(v))mid=proPaid(v,m)+(m.pro&&aiAllOff()?proP('pro.aiOff'):'');
  else mid=why?proGo(v):proStand(v,m);
  /* paid a moment ago or not gone through: the state is the whole screen, and what Pro adds is not sold again */
  const one=!!(m&&v)&&!why&&(proDone(v)||v.k==='failing'&&!PROUI.back);
  const body=proHero(v)+
    '<div class="pro-top'+(one?' one':'')+(one&&proDone(v)&&Date.now()-(PROUI.glad||0)<1200?' glad':'')+'"><h2 class="pro-name" translate="no">OVERHUMAN '+uiPro({in:true,big:true})+'</h2>'+proBackBlock()+proWhyBlock()+mid+'</div>'+
    (m&&v?proManage(v,m):'')+(one?'':proTiles())+(m&&v?proAfterwards(v)+proAge(v):'');
  return'<div class="pro">'+uiScreen({body:body})+'</div>';
}
function proRetry(btn){uiBusy(btn,()=>proLoad()).then(render)}

/* The account's plan is asked for once a start, after the first draw; again when the person comes back to the open
   screen (the payment page, the customer's page), and when More is drawn without it. */
if(typeof window!=='undefined'){
  window.addEventListener('load',function(){setTimeout(function(){try{proReturn()}catch(e){}if(!proState())proLoad().then(function(ch){if(ch&&proState())renderBg()})},900)});
  const again=function(){if(!document.hidden&&NAV.length&&/^pro(order)?$/.test(NAV[NAV.length-1].screen)&&PROUI.back!=='checking')proAsk()};
  document.addEventListener('visibilitychange',again);
  window.addEventListener('pageshow',function(e){if(e.persisted)again()});
}
