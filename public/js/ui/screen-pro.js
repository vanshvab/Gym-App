/* OVERHUMAN — the Pro screen, the "Plan" row on More, and the Pro label at the AI places.

   Ivan, 22 Dec: «З приводу преміуму і цього всього теж публікуй, воно вже має бути на апці.»
   Everything shown here is the server's answer (core/pro.js, GET billing/me): who has Pro, until when, whether
   anything can be bought. Buying is a redirect to the payment page the server names; the card never comes near the
   app. Coming back from it proves nothing, so the screen asks the server and says only what it answers.

   What it never does: open by itself, remind, count down, or show a button that leads nowhere. With payments not
   connected there is no price; a person under 18 sees none either. Cancelling is two taps: the button, then yes. */
const PRO_SELLER={name:'Ivan Shvab (Shvab Systems)',org:'931 868 535',mail:'hello@overhuman.app'};
/* ok: the request to start at once, ticked by the person each time — never remembered, never ticked for them.
   back: '' | 'checking' | 'done' | 'none', the return from the payment page; 'left' after a withdrawal, `at` its moment. */
let PROUI={ok:false,need:false,back:'',run:0,why:''};   // why: a key of PRO_DOORS, 'stats' or 'integrations': what was tapped to come here
const PRO_CHECK_MS=2500, PRO_CHECKS=8;       // the payment page's news reaches the server in seconds; asked for 20 s, then by hand

const proDay=d=>{const x=new Date(d);return fmtDate(/^\d{4}-\d{2}-\d{2}$/.test(String(d))?String(d):x,{day:'numeric',month:'long',year:'numeric'}).replace(/\s*р\.$/,'')};   // cyr-ok the "р." Intl puts after a Ukrainian year
/* Prices come in the currency's hundredths (1200 = 12 kr). */
function proMoney(n,cur){
  const v=n/100;
  if(cur&&cur!=='NOK')return new Intl.NumberFormat(LOC(),{style:'currency',currency:cur}).format(v);
  return t('pro.money',{n:new Intl.NumberFormat(LOC(),{minimumFractionDigits:v%1?2:0,maximumFractionDigits:2}).format(v)});
}
/* The year may not be on sale: then the month is the plan, whatever was picked before. */
const proPlan=()=>{const m=proState(), y=m&&proPr(m).y;return viewOf('pro.plan','month')==='year'&&(!m||y>0)?'year':'month'};
/* The order page's three choices (Ivan, 28 Dec, of its picture): for whom, which plan, how long. A family pays for 6 months
   or a year, never by the month, so its 'month' is the 6 months. */
const proWho=()=>viewOf('pro.who','me')==='fam'?'fam':'me';
const proTierPick=()=>viewOf('pro.tier','pro')==='max'?'max':'pro';
/* {a, y, n}: the shorter period's price, the year's, and how many months the shorter one is; from the server's prices. */
function proPr(m){
  const p=m&&m.prices||{}, fam=proWho()==='fam', max=proTierPick()==='max', f=fam?p[max?'famMax':'famPro']:max?p.max:p;
  return f?{a:fam?f.half:f.month,y:f.year,n:fam?6:1}:{a:0,y:0,n:1};
}
/* What is saved against what, as a whole percent. One person's year: against 12 months paid by the month. A family
   (Ivan, 28 Dec 12:20: at most half of what five would pay alone): against five single plans of the same length, five
   years for the year, five people paying 6 months by the month for the half year. */
function proOff(m,plan){
  const p=m.prices||{}, max=proTierPick()==='max', s=(max?p.max:p)||{}, r=proPr(m), fam=proWho()==='fam', yr=plan==='year';
  const all=fam?5*(yr?s.year||12*(s.month||0):r.n*(s.month||0)):yr?12*(s.month||0):0, paid=yr?r.y:r.a;
  return all>0&&paid>0&&paid<all?{all:all,less:all-paid,pct:Math.round(100*(1-paid/all))}:null;
}
/* Whether what is chosen can be ordered here now: one person's Pro, or Max once its prices are in the shop. The family
   waits for its places (nothing is shared yet). */
const proCanOrder=m=>proWho()==='me'&&(proTierPick()==='pro'||!!m.maxShop);
const proMonthPrice=m=>m&&m.prices&&m.prices.month>0?proMoney(m.prices.month,m.prices.currency):'';
const proNow=()=>{const v=proView(proState(),ageMinorNow(),ageClassNow()==='adult');return v&&storeApp()?Object.assign(v,{buy:false,soon:false,why:null}):v};

/* ---------- the App Store and Google Play apps ---------- */
/* Nothing is sold there and nothing leads to paying (core/store-app.js says what selling through the store would take):
   no price, no order, no payment page, no list of what Pro adds. Whoever has Pro keeps all of it and is told what they
   have and until when; whoever has none is told, where they tapped, that the thing is not in this version. */
const PRO_HELD=['paid','ending','failing','gift','tester','early','trial'];
const proHeld=()=>{const v=proNow();return!!v&&PRO_HELD.indexOf(v.k)>=0};
/* A door that counts things of one's own (PRO_DOORS) says how many the free version holds. */
const PRO_OWN={exercises:1,recipes:1,workouts:1,gyms:1};
const PRO_NONE={programs:()=>[t('pro.noneProgT',{n:proLimit('programmes')}),t('pro.noneProg')],
  stats:()=>[t('pro.noneStatsT',{n:proLimit('statsMonths')}),t('pro.noneStats')],
  integrations:()=>[t('pro.noneConnT',{n:proLimit('integrations')}),t('pro.noneConn')]};
const PRO_LIMIT={programs:'programmes',stats:'statsMonths',integrations:'integrations'};
/* The limit's number may be gone by the time the answer comes (Pro has just begun): then the plain sentence. */
function proNone(why){
  const x=PRO_NONE[why]&&proLimit(PRO_LIMIT[why])!=null?PRO_NONE[why]():
    PRO_OWN[why]&&proLimit(why)!=null?[t('pro.noneOwnT',{n:proLimit(why)}),t('pro.noneOwn')]:[t('pro.none'),''];
  sheet('<div id="pro_none"><h3>'+esc(x[0])+'</h3>'+(x[1]?'<p class="muted sm">'+esc(x[1])+'</p>':'')+'</div>'+uiStack(uiBtn(t('pro.noneOk'),'closeSheet()')));
}
/* Said only where the person came for the thing itself. A verdict, a report, a swap or a draft made by the app's own
   rules is whole without AI, so nothing is said to be missing there. */
const PRO_NOTE={label:'pro.labelNoApp',bodyfat:'pro.noneFat'};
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
  return'<div class="pro">'+uiScreen({body:proHero(v)+'<div class="pro-top"><h2 class="pro-name" translate="no">OVERHUMAN '+uiPro({in:true,big:true,max:proTier()==='max'})+'</h2>'+mid+'</div>'+(m&&v&&proHeld()?proManage(v,m):'')})+'</div>';
}

/* ---------- the pictures ---------- */
/* The violet plate is the sign of Pro: one large picture leads each state, and no two states share one. Each stands on
   nothing and comes twice, for the dark theme and the light; the theme fetches only its own (index.html --pic-dk). */
function proImg(name){
  const one=(cls,th)=>'<img class="'+cls+'" src="/img/pro/'+name+'-'+th+'.webp" alt="" loading="lazy" decoding="async">';
  return one('pic-dk','dark')+one('pic-lt','light');
}
const PRO_WHYPIC={programs:'rack',exercises:'rack',gyms:'rack',stats:'steps',meso:'steps',workouts:'steps',integrations:'pair',recipes:'pair',periods:'steps',year:'steps',strength:'rack',start:'steps',api:'pair'};
function proHero(v){
  /* the day the payment arrives has a picture of its own: the finish line */
  if(proDone(v))return'<div class="pro-hero" data-pic="finish" aria-hidden="true"><img src="/img/signin/elephant2.webp" alt="" decoding="async"></div>';
  const why=proWhyNow(), k=PRO_WHYPIC[why]||(PROUI.back&&PROUI.back!=='done'?'have':
    v&&v.k==='failing'?'fail':v&&(v.k==='paid'||v.k==='ending')?'mine':'have');
  return'<div class="pro-hero" data-pic="'+k+'" aria-hidden="true">'+proImg(k)+'</div>';
}
/* In a name or a heading the word Pro always stands on its violet plate (Ivan, 25 Dec: «Приставка про завжди в
   фіолетовому шейпі»); inside a sentence and on a button it is a word. */
function proTag(x){return esc(x).replace(/\bPro\b/g,uiPro({in:true}))}
/* One sentence, said large up to its first comma and quietly after it: "Free until 5 January, | then so much a month". */
function proSplit(x,cut){
  const i=x.indexOf(cut); if(i<0)return proTag(x);
  return'<b>'+proTag(x.slice(0,i))+'</b> <small>'+esc(x.slice(i+1).trim())+'</small>';
}

/* ---------- the plan on More ---------- */
/* What the card says: the plan, large, and one line under it. No answer yet: the name alone, so the card keeps its height. */
function proPlanSay(){
  const own=x=>['OVERHUMAN Pro',x||''], v=signedIn()?proNow():null;
  if(!signedIn())return own(t('pro.rowSign'));
  if(!v)return own();
  if(v.k==='off'||v.k==='open')return own(t(v.k==='off'?'pro.rowOff':'pro.rowOpen'));
  if(v.k==='free')return[t('pro.rowFree'),t('pro.cardSee')];
  if(v.k==='failing')return[t('pro.rowFail'),t('pro.cardCard')];
  if(!v.until)return[t('pro.rowGood'),t('pro.cardAll')];
  /* The year only where the day alone could be read as another one; the day never parts from its month. */
  const d={date:(new Date(v.until)-Date.now()<330*864e5?fmtDate(new Date(v.until),{day:'numeric',month:'long'}):proDay(v.until)).replace(' ','\u00a0')};
  return v.k==='paid'?['OVERHUMAN Pro',t('pro.cardRenews',d)]:[t('pro.rowEnds',d),t('pro.cardAll')];
}
/* Ivan, 25 Dec: «зроби кілька індивідуальних фото… бо постійно використовуєш одні і ті ж», «тематичні мають
   використовувати відповідні фото». Each state has the picture that says it: a key to a locker signed out, before and
   after on the free plan, a card torn in two when a payment failed, an hourglass when Pro is ending, the king on the board
   when it is for good. With Pro the picture changes with the month. No answer yet: none, so nothing is swapped. */
const PRO_MONTHPIC=['start','wall','back','rings','pull'], PRO_STATEPIC={free:'grow',failing:'card',ending:'time'};
function proPlanPic(){
  const v=signedIn()?proNow():null, one=k=>'<img class="p-'+k+'" src="/img/pro/plan-'+k+'.webp" alt="" loading="lazy" decoding="async">';
  if(!v)return signedIn()?'':one('key');
  return one(PRO_STATEPIC[v.k]||(v.k==='gift'&&!v.until?'chess':PRO_MONTHPIC[new Date().getMonth()%PRO_MONTHPIC.length]));
}
/* The tester's card on More, right above Friends (Ivan, 23 Dec: the hamster): only while the server says that the
   account's free year runs, so nobody else sees it and nothing stands in its place. All of it is one button. */
function proTesterCard(){
  const m=proState(), v=proNow(); if(!signedIn()||!v||v.k!=='tester'||!m.seat||!v.until)return'';
  const day=proDay(v.until), seat={n:m.seat.n,of:m.seat.of}, cell=(k,x)=>'<span><span>'+esc(t(k))+'</span><b>'+esc(x)+'</b></span>';
  /* in a store app the same card is a thank-you gift: a store takes no beta (Apple 2.2), and nothing there speaks of paying */
  const K=storeApp()?{seat:'pro.giftSeat',year:'pro.giftYear',say:'pro.giftSay',after:'pro.giftAfter',a11y:'pro.giftCardA11y'}:{seat:'pro.testSeat',year:'pro.testYear',say:'pro.testSay',after:'pro.testFree',a11y:'pro.testCardA11y'};
  return'<button type="button" class="pro-tester" id="p_tester" aria-label="'+esc(t(K.a11y,Object.assign({date:day},seat)))+'" onclick="proOpen()">'+
    '<span class="top"><span class="say"><span class="k-pro">'+esc(t(K.seat,seat))+'</span><b>'+proTag(t(K.year))+'</b><span>'+esc(t(K.say))+'</span></span>'+
    '<img src="/img/bring/hamster.webp" alt="" width="472" height="560" decoding="async"></span>'+
    '<span class="cells">'+cell('pro.testTo',day)+cell('pro.testNext',t(K.after))+'</span></button>';
}
/* Pro is the person's own and there is nothing left to buy or to settle: paid and renewing, or a gift. Then More keeps no card
   for it, only the violet Pro beside the name, which opens the page about what is theirs (Vanshvab, 28 Dec: «Мені не потрібно
   це бачити, і людям не потрібно це бачити, у кого вже все оплачено, лише по кліку на маленький фіолетовенький про зверху»). */
const proMine=v=>!!v&&(v.k==='paid'||v.k==='gift')&&!v.buy&&proOwn();
function proMoreRow(){
  proNeed();
  if(storeApp()?!(signedIn()&&proHeld()):!proShown()||proMine(proNow()))return'';   // the store apps keep their row (#662)
  const [name,say]=proPlanSay();
  return uiBlocks(['<button type="button" class="pro-plan" id="p_plan" onclick="proOpen()"><span class="say"><span>'+esc(t('pro.row'))+'</span><b>'+proTag(name)+'</b><span>'+esc(say)+'</span></span>'+proPlanPic()+'</button>']);
}
/* Drawn with no answer yet, the plan is asked for, whichever way the person came: also back from the sign-in screen
   onto the page they were at, where nothing else asks and "Checking your plan" stood for good. */
function proNeed(){if(signedIn()&&!proState()&&!proError())proAsk()}
/* Asked in the background; drawn again only when the answer changed something. At the start (below) a question that
   had no answer changes nothing on the screen, so nothing is drawn again. */
function proAsk(){
  setTimeout(function(){proLoad().then(function(ch){if(ch)renderBg()})},0);
}
/* A thing the plan does not hold stays in sight, and a tap on it opens this short window, the same for all of them
   (Ivan, 29 Dec: «вона буде показуватися, але її не можна буде використати. Буде попап: перейдіть на Pro або Max», «для
   будь-якої функції»). From it, the page with the plans. */
function proOpen(why){
  if(storeApp()&&!proHeld()){proNone(why);return}
  const x=typeof why==='string'&&why?proWhySay(why):null; if(!x){proPage(why);return}
  const max=proMaxItem(why), v=proNow();
  sheet('<div class="pro-pop"><p class="tags">'+(max?'':uiPro({in:true,big:true}))+uiPro({in:true,big:true,max:true})+'</p><h3>'+esc(t(max?'pro.popMax':'pro.popT'))+'</h3>'+
    '<p class="now">'+esc(x[0])+'</p><p class="sub">'+esc(x[1])+'</p>'+(v&&!v.buy&&(v.soon||v.k==='open')?'<p class="sub">'+esc(t('pro.popSoon'))+'</p>':'')+
    uiStack(uiBtn(t('pro.popGo'),"proPage('"+why+"')",'primary block',' id="pro_popgo"'),uiBtn(t('pro.popNo'),'closeSheet()','block'))+'</div>');
}
function proPage(why){
  if(SHEET)closeSheet();
  PROUI={ok:false,need:false,back:'',run:PROUI.run+1,why:typeof why==='string'?why:''};go('pro');proAsk()}
/* The label itself was tapped. */
function proTap(){if(SHEET)closeSheet();proOpen()}
/* The one door a new thing of one's own goes through: what was tapped → is there room for one more. True: the free
   places are taken, and the Pro screen says so instead. `id`: the program a mesocycle is begun on. */
const PRO_DOORS={programs:()=>planRoom(),meso:id=>ownRoom('mesocycles',id),exercises:()=>ownRoom('exercises'),recipes:()=>ownRoom('recipes'),
  workouts:()=>ownRoom('workouts'),gyms:()=>ownRoom('gyms')};
function proDoor(why,id){
  const w=PRO_DOORS[why]?why:'programs';
  if(PRO_DOORS[w](id))return false;
  if(SHEET)closeSheet();
  proOpen(w);return true;
}
/* What was tapped and why it led here; gone as soon as it no longer holds. */
function proWhyNow(){
  const w=PROUI.back?'':PROUI.why;
  return(PRO_DOORS[w]?!PRO_DOORS[w]():w==='stats'?statsSince():w==='integrations'?!connRoom():w==='periods'?!proHas('periods'):w==='year'?yearShut():w==='strength'?!proHas('strength'):w==='start'?!proHas('start'):w==='api'?!proHas('api'):w==='voice'||w==='meal'||w==='bodyfat'?proShut(w):false)?w:'';
}
const PRO_WHY={exercises:'pro.whyExSub',recipes:'pro.whyRecSub',workouts:'pro.whyStwSub',gyms:'pro.whyGymSub'};
/* Why it is closed, in two sentences: [what, what stays]. null: a word that names no door. */
function proWhySay(w){
  const n=(k,sub)=>{const l=proLimit(k);return l==null?null:[t('pro.popRoom',{n:l}),t(sub)]};
  if(w==='programs')return n('programmes','pro.whyProgSub');
  if(PRO_WHY[w])return n(w,PRO_WHY[w]);
  if(w==='integrations')return n('integrations','pro.whyConnSub');
  if(w==='stats'){const l=proLimit('statsMonths');return l==null?null:[t('pro.whyStats',{n:l}),t('pro.whyStatsSub')]}
  if(w==='meso'){const h=mesoHolder();return h?[t('pro.whyMeso',{name:h.name}),t('pro.whyMesoSub')]:null}
  const K=PRO_SAY[w]; return K?[t(K[0]),t(K[1])]:null;
}
const PRO_SAY={year:['pro.whyYear','pro.whyYearSub'],api:['pro.whyApi','pro.whyApiSub'],start:['pro.whyStart','pro.whyStartSub'],strength:['pro.whyStr','pro.whyStrSub'],
  periods:['pro.whyPer','pro.whyPerSub'],voice:['pro.whyVoice','pro.whyVoiceSub'],meal:['pro.whyMeal','pro.whyVoiceSub'],bodyfat:['pro.whyFat','pro.whyFatSub']};
function proWhyBlock(){
  const w=proWhyNow(); if(!w)return'';
  const big=(n,k,sub)=>'<p class="pro-num">'+esc(t('pro.whyCount',{n:Math.max(n,k),k:k}))+'</p>'+proP(sub);
  const say=(k,p,sub)=>'<p class="pro-now"><b>'+esc(t(k,p))+'</b></p>'+proP(sub);
  return'<div class="pro-why" id="pro_why" data-why="'+w+'">'+(w==='programs'?big(planOwnCount(),proLimit('programmes'),'pro.whyProgSub'):
    w==='integrations'?big(connHeld().length,proLimit('integrations'),'pro.whyConnSub'):
    w==='voice'||w==='meal'||w==='bodyfat'?say(PRO_SAY[w][0],{},PRO_SAY[w][1]):
    w==='year'?say('pro.whyYear',{},'pro.whyYearSub'):
    w==='api'?say('pro.whyApi',{},'pro.whyApiSub'):
    w==='start'?say('pro.whyStart',{},'pro.whyStartSub'):
    w==='strength'?say('pro.whyStr',{},'pro.whyStrSub'):
    w==='periods'?say('pro.whyPer',{},'pro.whyPerSub'):
    w==='meso'?say('pro.whyMeso',{name:mesoHolder().name},'pro.whyMesoSub'):
    PRO_WHY[w]?big(ownHeld(w),proLimit(w),PRO_WHY[w]):say('pro.whyStats',{n:proLimit('statsMonths')},'pro.whyStatsSub'))+'</div>';
}
function proStatsMark(){
  if(storeApp()||!statsSince())return'';
  return uiList([uiRow({label:esc(t('pro.markStats')),raw:true,cls:'wk-wrap pro-mark',chev:true,end:uiPro({in:true}),onclick:"proOpen('stats')"})]);
}

/* ---------- the Pro label (uiPro, ui/kit.js) ---------- */
/* One row under a rule-made answer: what the AI would add, and the way to the Pro screen. Nothing is taken away for
   it. `from`: the call that draws the sheet the row stands on, so Back returns to that sheet. */
const PRO_MARK={explain:'pro.markWhy',weekly:'pro.markWeek',swap:'pro.markSwap',draft:'pro.markDraft',label:'pro.markLabel',meal:'pro.markMeal',bodyfat:'pro.markFat'};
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
/* A row: a picture of the real thing on the tile's own surface, its name and one line. The older pictures are drawn at
   280 x 220 and shown at .4 of that (.pro-th). */
const proPair=(a,b)=>'<img class="'+a+'" src="'+b+'" alt="" loading="lazy" decoding="async">';
/* A swap as the app shows it: the busy movement, then the one that trains the same muscle (Ivan, 25 Dec, of the bench and
   the dumbbell that stood here: they were drawn small and stretched). */
const proSwapPic=()=>{const l=[['s_machine_chest_press','pro.swapBusy'],['s_dumbbell_bench_press','pro.swapSame']].map(x=>[exById(x[0]),x[1]]).filter(x=>x[0]);
  return'<div class="pro-swap">'+(l.length?exPic(l[0][0],116,{fig:1}):'')+'<div>'+l.map((x,i)=>'<p'+(i?' class="on"':'')+'><b>'+esc(exNameIn(x[0]))+'</b><span>'+esc(t(x[1]))+'</span></p>').join('')+'</div></div>'};
/* The label of a packet of oats, with the catalogue's own numbers. */
function proLabelPic(){
  const o=(FOOD_BASE.find(x=>x.base==='oats-r')||{}).per; if(!o)return'';
  const g=v=>t('pro.gram',{n:Math.round(v)}), rows=[['pro.labelK',t('pro.kcal',{n:Math.round(o.kcal)})],['pro.labelP',g(o.p)],['pro.labelC',g(o.c)],['pro.labelF',g(o.f)]];
  return'<div class="pro-label"><i>'+esc(t('pro.labelX'))+'</i>'+rows.map(r=>'<p><span>'+esc(t(r[0]))+'</span><b>'+esc(r[1])+'</b></p>').join('')+'</div>';
}
const PRO_YEAR=[26,31,29,38,36,45,24,50,58,55,66,72];   // an example year, month by month; the free plan sees the last three
const proYearPic=()=>'<div class="pro-bars">'+PRO_YEAR.map((h,i)=>'<i'+(i>8?' class="open"':'')+' style="height:'+h+'%"></i>').join('')+'</div>';
/* two seasons of one line, this one over the last */
const proYearplanPic=()=>'<div class="pro-yp"><svg viewBox="0 0 260 110" fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path class="now" d="M10 16l30 14 30 22 30 26h36"/><path class="was" d="M136 78l38-10 38-12 38-14" stroke-dasharray="1 12"/><rect x="129" y="71" width="14" height="14" rx="4"/></svg><span><i class="on"></i><i></i><i></i></span></div>';
const proLiftPic=()=>'<div class="pro-lift"><p><b>'+esc(t('pro.strX'))+'</b><span>'+esc(t('pro.strXL'))+'</span></p><svg viewBox="0 0 260 92" fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path class="was" d="M8 12h244" stroke-dasharray="1 12"/><path class="now" d="M10 82q86-10 150-34t82-16"/><rect x="236" y="25" width="14" height="14" rx="4"/></svg></div>';
/* Example weeks: they grow, every fourth is lighter, the last one is the start. */
const proStartPic=()=>'<div class="pro-go"><p><b>'+esc(t('pro.startX'))+'</b><span>'+esc(t('pro.startXL'))+'</span></p><div>'+[40,46,52,38,58,66,74,52,82,92,60,100].map((h,i)=>'<i'+(i===11?' class="on"':'')+' style="height:'+h+'%"></i>').join('')+'</div></div>';
const proPairPic=()=>'<svg class="pro-pair" viewBox="0 0 260 150" fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path class="was" d="M10 126l40-8 40 4 40-14 40 6 40-12 40-6"/><path class="now" d="M10 104l40-14 40 8 40-34 40 2 40-26 40-16"/><rect x="243" y="17" width="14" height="14" rx="4"/></svg>';
/* a key, and the table its records arrive in */
/* A person's own sheet with three of their records in it: the letters and numbers of a sheet, a day, a movement, a load. */
const proApiPic=()=>{const r=[['s_bench_press',100,1],['s_deadlift',140,3],['s_overhead_press',60,5]].map(x=>[exById(x[0]),x[1],x[2]]).filter(x=>x[0]);
  return'<div class="pro-sheet"><div><i></i><i>A</i><i>B</i><i>C</i></div>'+r.map((x,n)=>'<div><i>'+(n+1)+'</i><span>'+esc(fmtDateOf(LOC(),{day:'2-digit',month:'2-digit'}).format(new Date(addDays(today(),-x[2])+'T00:00:00')))+'</span><span>'+esc(exNameIn(x[0]))+'</span><b>'+x[1]+'</b></div>').join('')+'</div>'};
/* A week as the report says it, with example numbers. */
const proWeekPic=()=>'<div class="pro-week">'+[['pro.weekA','pro.weekAL'],['pro.weekB','pro.weekBL'],['pro.weekC','pro.weekCL']].map(x=>'<div><i>'+esc(t(x[0]))+'</i><span>'+esc(t(x[1]))+'</span></div>').join('')+'</div>';
const proWhyPic=()=>'<div class="pro-man"><img src="/img/sport-big/gym.webp" alt="" loading="lazy" decoding="async"><p><i>'+esc(t('pro.whyX'))+'</i><span>'+esc(t('pro.whyXL'))+'</span></p></div>';
/* What Pro adds, as Ivan chose it on 25 Dec: cards of one size to swipe («Що доступно повинно бути слайдером»), then what the
   free plan holds beside Pro, with Pro's column only a shade lighter («Забагато фіолетового»), then what friends see.
   Only what the owner's list has under Pro (proAdds) is drawn; the numbers are the server's own (proFree). */
const proCard=(id,pic,title,text)=>'<li class="pro-item pro-card" data-item="'+id+'"><div class="pro-pic" aria-hidden="true">'+pic+'</div><b>'+esc(title)+'</b><p>'+esc(text)+'</p></li>';
const PRO_IC={clients:'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c0-3.500 2.500-5.500 6-5.500s6 2 6 5.500M16 4.500a3.500 3.500 0 0 1 0 6M18 14.800c2 .8 3 2.600 3 5.200',race:'M6 21V4M6 5h12l-3 4 3 4H6',lift:'M4 17l6-6 4 4 6-8M15 7h5v5',programs:'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',meso:'M4 20v-5M9.300 20v-9M14.600 20V7M20 20V4',exercises:'M12 5v14M5 12h14',workouts:'M3 18h3V9h4v9h4V5h4v13h3',
  gyms:'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12',recipes:'M5 11h14a7 7 0 0 1-14 0zM9 7V4M13 7V4',integrations:'M10 14a4 4 0 0 0 6 0l3-3a4.200 4.200 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4.200 4.200 0 0 0 6 6l1-1',
  history:'M4 19h16M5 15l4-5 4 3 6-8',yearplan:'M4 6h16v14H4zM4 10.500h16M8.500 3.500v4M15.500 3.500v4',compare:'M4 20V10M8 20V5M16 20v-7M20 20V8',apikey:'M3 8h8v8H3zM11 12h10M17 12v3.500M21 12v3',ai:'M12 4l1.800 5.200L19 11l-5.200 1.800L12 18l-1.800-5.200L5 11l5.200-1.800z'};
PRO_IC.ai3=PRO_IC.ai;   // Max's larger AI month: the same sign as the AI of Pro
const proLine=(d,cls,box,w)=>'<svg class="'+cls+'" viewBox="'+box+'" aria-hidden="true"><path d="'+d+'" fill="none" stroke="currentColor" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const PRO_INF='M14 8c-2.600-3.600-4.700-5.400-7.200-5.400a5.400 5.400 0 0 0 0 10.800C9.300 13.400 11.400 11.600 14 8s4.700-5.400 7.200-5.400a5.400 5.400 0 0 1 0 10.800C18.700 13.400 16.600 11.600 14 8z';
/* One line of the comparison. free: what the free plan holds; pro: words, or nothing for "no limit". A sign is read out in words. */
function proRowAt(id,title,text,free,pro,mine){
  const yes=free==null;   // a thing the plan has or has not: a tick, not a number
  const said=(cls,see,say)=>'<span class="'+cls+'" role="img" aria-label="'+esc(say)+'"><span aria-hidden="true">'+see+'</span></span>';
  return'<li class="pro-item pro-row" data-item="'+id+'">'+proLine(PRO_IC[id],'pro-ic','0 0 24 24',1.9)+'<div><b>'+esc(title)+'</b><p>'+esc(text)+'</p></div>'+
    (mine?'':said('pro-f',esc(free==null?'–':free),t('pro.sayFree',{x:free==null?t('pro.sayNone'):free})))+
    said('pro-p',yes?proLine('M5 12.500l4.500 4.500L19 7.500','pro-has','0 0 24 24',3):pro?esc(pro):proLine(PRO_INF,'pro-inf','0 0 28 16',2.6),t('pro.sayPro',{x:yes?t('pro.sayIn'):pro||t('pro.sayAll')}))+'</li>';
}
/* mine: the page of someone whose Pro it is: what they have, without the free plan beside it and without the strip that sells it. */
function proList(mine){
  const proRow=(id,a,b,fr,pr)=>proRowAt(id,a,b,fr,pr,mine);
  /* An item of Max (worker/billing.js PRO_ITEMS max) is not drawn among Pro's: it has its own group, under the Max label. */
  const pa=k=>proAdds(k)&&!proMaxItem(k), mx=k=>proAdds(k)&&proMaxItem(k);
  const f=proFree()||{}, C=(k,id,pic,a,b)=>!mine&&pa(k)?proCard(id,pic(),t(a),t(b,{n:f[k]})):'', R=(k,id,a,b)=>pa(k)?proRow(id,t(a),t(b),f[k]):'';
  /* swaps and the next block share a card; with one of them free for everybody it names the other alone */
  const sw=proAdds('swap'), dr=proAdds('draft'), why=proAdds('explain');
  const cards=[
    C('explain','explain',proWhyPic,'pro.whyT','pro.whyD'),
    C('weekly','weekly',proWeekPic,'pro.weekT','pro.weekD'),
    C('label','label',proLabelPic,'pro.labelT','pro.labelD'),
    C(sw?'swap':'draft','swap',()=>proSwapPic(),sw?'pro.swapT':'pro.draftOne',sw&&dr?'pro.swapD':sw?'pro.swapOneD':'pro.draftOneD'),
    C('statsMonths','stats',proYearPic,'pro.histT','pro.histD'),
    C('strength','strength',proLiftPic,'pro.strT','pro.strD'),
    C('start','start',proStartPic,'pro.startT','pro.startD'),
    C('year','year',proYearplanPic,'pro.yearT','pro.yearD'),
    C('periods','periods',proPairPic,'pro.perT','pro.perD'),
    C('api','api',proApiPic,'pro.apiT','pro.apiD'),
    /* the photo estimate is closed under 18 (domain/age-policy.js), so it is not offered to someone known to be */
    ageMinorNow()?'':C('bodyfat','bodyfat',()=>'<div class="pro-fat">'+bplBody('f',{},null,'','small')+bplBody('b',{},null,'','small')+'</div>','pro.fatT','pro.fatD')].join('');
  const G=[['pro.gTrain',
      R('programmes','programs','pro.progT','pro.progD')+R('mesocycles','meso','pro.mesoT','pro.mesoD')+(proAdds('strength')?proRow('lift',t('pro.strT'),t('pro.strS'),null):'')+(pa('start')?proRow('race',t('pro.startT'),t('pro.startS'),null):'')+
      R('exercises','exercises','pro.exT','pro.exD')+
      R('workouts','workouts','pro.stwT','pro.stwD')+R('gyms','gyms','pro.gymT','pro.gymD')],
    ['pro.gFood',(pa('year')?proRow('yearplan',t('pro.yearT'),t('pro.yearS'),null):'')+R('recipes','recipes','pro.recT','pro.recD')],
    ['pro.gData',R('integrations','integrations','pro.connT','pro.connD')+
      (proAdds('statsMonths')?proRow('history',t('pro.statT'),t('pro.statD'),t('pro.statN',{n:f.statsMonths}),t('pro.statAll')):'')+
      (proAdds('periods')?proRow('compare',t('pro.perT'),t('pro.perS'),null):'')+
      (proAdds('api')?proRow('apikey',t('pro.apiT'),t('pro.apiS'),null):'')+
      (why&&sw&&proAdds('label')?proRow('ai',t('pro.aiT'),t('pro.aiD'),null):'')]].filter(g=>g[1]);
  /* Decided for Pro and not working yet: under a heading that says so, never among what is there (Ivan, 25 Dec, of the
     one client a coach has without Pro: «Це теж треба показати в pro»). A row moves up when its thing works. */
  /* Max: Pro and running, cycling and swimming without limits (Ivan, 28 Dec). Its column says Max, not a tick. */
  const M=(mx('start')?proRow('race',t('pro.startT'),t('pro.maxStartS',{n:f.startWeeks}),t('pro.maxStartN',{n:f.startWeeks}),'Max'):'')+
    (mx('workouts')?proRow('workouts',t('pro.stwT'),t('pro.stwD'),f.workouts,'Max'):'')+
    (mx('year')?proRow('yearplan',t('pro.yearT'),t('pro.yearS'),null,'Max'):'')+
    (G.length?proRow('ai3',t('pro.maxAiT'),t('pro.maxAiD'),null,'Max'):'');
  if(M)G.push(['pro.gMax',M]);
  if(G.length)G.push(['pro.gSoon',proRow('clients',t('pro.cliT'),t('pro.cliD'),1,t('pro.cliN'))]);
  if(!cards&&!G.length)return'';
  const nm=(CL().user&&CL().user.name||ST.profile.name||'').trim();
  return'<section class="pro-gets" id="pro_gets">'+
    (cards?'<h3 class="pro-h">'+proTag(t(why?'pro.getsWhy':'pro.gets'))+'</h3><ul class="pro-strip">'+cards+'</ul>':'')+
    (G.length?'<h3 class="pro-h">'+proTag(t(mine?'pro.mineHas':'pro.cmpT'))+'</h3><div class="pro-cmp'+(mine?' mine':'')+'">'+(mine?'':'<div class="pro-cmph" aria-hidden="true"><span>'+esc(t('pro.cmpFree'))+'</span><span>'+uiPro({in:true})+'</span></div>')+
      G.map(g=>'<h4 class="pro-gh">'+esc(t(g[0]))+'</h4><ul class="pro-rowsl">'+g[1]+'</ul>').join('')+'</div>':'')+
    /* what the money is for and what friends see: no item of the plan, so it stands only beside some */
    '<div class="pro-item pro-seen" data-item="support">'+avaHtml('pro-face',(nm||'?').charAt(0).toUpperCase())+
      '<div><p class="pro-seenn"><b>'+esc(nm||t('pro.supT'))+'</b>'+uiPro({in:true})+'</p><p>'+esc(t('pro.supD'))+'</p></div></div></section>';
}

/* The server's refusals are codes; each has its own sentence here, anything else is said as it came. */
const PRO_ERR={off:'pro.errOff',retry:'pro.errRetry',plan:'pro.errRetry',now:'pro.okNeed',age:'pro.age',already:'pro.errAlready',none:'pro.errNone',late:'pro.errLate'};
const proErr=e=>{const c=/^billing\.([a-z]+)$/.exec(e&&(e.code||e.message)||''),k=c&&PRO_ERR[c[1]];return k?t(k):e&&e.message||t('net.unreachable')};

/* ---------- where the person stands ---------- */
const proP=(k,p,cls)=>'<p class="'+(cls||'pro-sub')+'">'+esc(t(k,p))+'</p>';
function proStand(v,m){
  const d=v.until?{date:proDay(v.until)}:{}, say=x=>'<p class="pro-now" id="pro_now" data-state="'+v.k+'">'+x+'</p>', h=(k,p)=>say('<b>'+proTag(t(k,p))+'</b>');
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
  const pr=m.prices, cur=pr.currency, P=proPr(m), two=P.y>0, plan=proPlan(), yr=plan==='year', M=n=>proMoney(n,cur), sum=M(yr?P.y:P.a), fam=proWho()==='fam', max=proTierPick()==='max';
  const gain=proOff(m,'year'), can=proCanOrder(m);
  const lg=M(Math.max(P.a,P.y)).length>6;   // two prices of one row are of one size: a long one (1 490 kr) makes both smaller, so nothing touches the card's edge
  const inside=(n,a,b)=>'<b'+(lg?' class="long"':'')+'>'+esc(M(n))+'</b><small>'+esc(a)+'</small>'+(b?'<small>'+esc(b)+'</small>':'');
  const mon=fam?[t('pro.famSub'),'']:[t('pro.monthSub'),t('pro.monthEach')], each=M(Math.round(P.y/1200)*100), year=fam?[t('pro.famSub'),t('pro.yearEach',{price:each})]:[t('pro.yearSub'),t('pro.yearEach',{price:each})];
  const card=(k,x)=>'<button type="button" role="radio" class="pro-price" data-plan="'+k+'" aria-checked="'+(plan===k)+'" onclick="proPick(\''+k+'\',this)">'+
    '<span>'+esc(t(k==='year'?'pro.year':fam?'pro.half':'pro.month'))+'<i aria-hidden="true"></i></span>'+inside(k==='year'?P.y:P.a,x[0],x[1])+(k==='year'&&gain?'<em>'+esc(t('pro.savePct',{n:gain.pct}))+'</em>':'')+'</button>';
  /* for whom, then which plan: the two switches of the picture, each a choice of two that keeps its place */
  const seg=uiSeg({id:'pro-who',label:t('pro.whoL'),cur:proWho(),items:[['me',t('pro.whoMe')],['fam',t('pro.whoFam')]],act:'proWhoSet({v})'});
  const tc=(k,d)=>'<button type="button" role="radio" class="pro-price pro-tier" data-tier="'+k+'" aria-checked="'+(proTierPick()===k)+'" onclick="proTierSet(\''+k+'\',this)">'+
    '<span>'+uiPro({in:true,max:k==='max'})+'<i aria-hidden="true"></i></span><small>'+esc(t(d))+'</small></button>';
  const tiers='<div class="pro-prices pro-tiers" role="radiogroup" aria-label="'+esc(t('pro.tierL'))+'">'+tc('pro','pro.tierPro')+tc('max','pro.tierMax')+'</div>';
  const give=max?[['inf','pro.gvAll','pro.gvAllS'],['race','pro.gvEnd','pro.gvEndS'],['flag','pro.gvStart','pro.gvStartS'],['ai','pro.gvAi3','pro.gvAi3S']]
    :[['inf','pro.gvGym','pro.gvGymS'],['ai','pro.gvAi','pro.gvAiS'],['race','pro.gvLim','pro.gvLimS']];
  const gl=uiList(give.map(x=>uiRow({cls:'wk-wrap',pic:uiPic({inf:'barbell',race:'run',flag:'target',ai:'flash'}[x[0]]),label:t(x[1]),sub:t(x[2],{n:(proFree()||{}).startWeeks||4,w:(proFree()||{}).workouts||5})})),t(max?'pro.givesMax':'pro.givesPro'));
  const cell=(l,x)=>'<div><dt>'+esc(l)+'</dt><dd>'+esc(x)+'</dd></div>';
  const law=(ic,k,more)=>{const x=t(k,PRO_SELLER), i=x.indexOf('\n');return[ic,x.slice(0,i),x.slice(i+1)+(more?' '+more:'')]};
  const sec=(k,x)=>'<section class="pro-sec"><h3 class="pro-h">'+esc(t(k))+'</h3>'+x+'</section>';
  return'<div class="pro-hero" data-pic="order" aria-hidden="true">'+proImg('rack')+'</div>'+
    '<div class="pro-top one"><h2 class="pro-name" translate="no">OVERHUMAN '+uiPro({in:true,big:true,max:max})+'</h2>'+seg+tiers+(max?proOnePlan():'')+
      (two?'<div class="pro-prices" role="radiogroup" aria-label="'+esc(t('pro.pick'))+'">'+card('month',mon)+card('year',year)+'</div>':'<div class="pro-price pro-one"><span>'+esc(t(fam?'pro.half':'pro.month'))+'</span>'+inside(P.a,mon[0],mon[1])+'</div>')+'</div>'+
    gl+
    (can?sec('pro.when','<figure class="pro-slip pro-when"><dl class="pro-cells">'+cell(t('pro.today'),sum)+cell(proDay(proAfter(plan,Date.now())),sum)+'</dl>'+
      (yr&&gain?'<figcaption>'+esc(t('pro.yearVs',{price:M(gain.all)}))+'</figcaption>':'')+'</figure>')+
    sec('pro.law',proRows([law('repeat',yr?'pro.renewYear':'pro.renewMonth',yr?t('pro.mailYear',{n:PRO_NOTICE}):t('pro.noTerm')),law('close','pro.howCancel'),law('undo','pro.days14')]))+
    '<div class="pro-sec"><label class="pro-ok"><input type="checkbox" id="pro_ok"'+(PROUI.ok?' checked':'')+' onchange="proTick(this.checked)"><span>'+esc(t('pro.ok'))+'</span></label>'+
      '<p class="pro-need" id="pro_need" role="alert">'+(PROUI.need?esc(t('pro.okNeed')):'')+'</p>'+
      '<p class="pro-law">'+esc([t('pro.seller',PRO_SELLER),t('pro.stripe'),t('pro.over18')].concat(m.pro&&v.until?[t('pro.noNeed',{date:proDay(v.until)})]:[]).join(' '))+'</p>'+
      '<p class="pro-links"><a href="/terms.html" target="_blank" rel="noopener">'+esc(t('pro.terms'))+'</a><a href="/privacy.html" target="_blank" rel="noopener">'+esc(t('pro.privacy'))+'</a></p></div>'
    :'<p class="pro-sub" id="pro_later">'+esc(t(fam?'pro.famLater':'pro.maxLater'))+'</p>');
}
/* Max's first block (29 Dec): one plan for every sport, shown on a week drawn as an example and three lines, each of them
   something the app does today (pro.mx1–3 name the files). The carbs follow fuel.js's parts of a day, 3 : 5 : 7 : 9
   (rest, training, hard, long), as a share of the longest day. Drawn, never computed from the person's data. */
const PRO_MX_WEEK=[['gym','pro.mxLegs',5],['run','pro.mxEasy',3],['gym','pro.mxUpper',5],['run','pro.mxInt',7],[null,'pro.mxRest',3],['gym','pro.mxUpper',5],['run','pro.mxLong',9]];
function proOnePlan(){
  const wd=i=>new Date(2024,0,1+i,12).toLocaleDateString(LOC(),{weekday:'short'});
  const days=PRO_MX_WEEK.map((x,i)=>'<li'+(x[0]?sportAttr(x[0]):' class="off"')+'><small>'+esc(wd(i))+'</small><i class="d"><b></b></i><span>'+esc(t(x[1]))+'</span>'+
    '<i class="c"><b style="height:'+Math.round(x[2]/9*100)+'%"></b></i></li>').join('');
  return'<section class="pro-mx"><h3 class="pro-mxh">'+esc(t('pro.mxT'))+'</h3><p class="pro-mxs">'+esc(t('pro.mxS'))+'</p>'+
    '<figure class="pro-mxw"><figcaption>'+esc(t('pro.mxEg'))+'</figcaption><ol aria-label="'+esc(t('pro.mxWeek'))+'">'+days+'</ol>'+
      '<p class="pro-mxl"><span'+sportAttr('gym')+'><i></i>'+esc(t('nd.gym'))+'</span><span'+sportAttr('run')+'><i></i>'+esc(t('nd.run'))+'</span><span class="cb">'+esc(t('pro.mxCarb'))+'</span></p></figure>'+
    '<ol class="pro-mxp">'+['pro.mx1','pro.mx2','pro.mx3'].map((k,i)=>'<li><b>'+(i+1)+'</b><span>'+esc(t(k))+'</span></li>').join('')+'</ol>'+
    '<p class="pro-mxs">'+esc(t('pro.mxPro'))+'</p></section>';
}
function proOrderBar(m){
  const plan=proPlan(), P=proPr(m), fam=proWho()==='fam', M=n=>proMoney(n,m.prices.currency), price=M(plan==='year'?P.y:P.a);
  const x=t(plan==='year'?'pro.barYear':fam?'pro.barHalf':'pro.barMonth',{price}), i=x.indexOf('\n'), g=proOff(m,plan);
  /* what is saved, in money and against what (the same base as the chip) */
  const sv=g?(fam?t(plan==='year'?'pro.saveFamY':'pro.saveFamH',{price:M(g.all),n:g.pct}):plan==='year'?t('pro.saveYear',{each:M(Math.round(P.y/1200)*100),price:M(g.less)}):''):'';
  return'<p><b>'+esc(x.slice(0,i))+'</b> '+esc(x.slice(i+1))+'</p>'+(sv?'<p class="pro-barsave">'+esc(sv)+'</p>':'')+
    (proCanOrder(m)?uiBtn(t('pro.buy'),'proBuy(this)','primary',' id="pro_go" aria-disabled="'+!PROUI.ok+'"'):'');
}
/* Only while it can be ordered; anything else is the Pro screen, which says where the person stands. */
function viewProOrder(){
  const m=proState(), v=proNow();
  if(!signedIn()||!m||!v||!v.buy)return viewPro();
  return'<div class="pro pro-order'+(proTierPick()==='max'?' is-max':'')+'" id="pro_buy">'+uiScreen({body:proOrder(v,m),bar:proOrderBar(m)})+'</div>';
}
function proPick(k,el){viewSet('pro.plan',k==='year'?'year':'month');haptic('tap');uiKeep(el,render)}
function proWhoSet(k){viewSet('pro.who',k==='fam'?'fam':'me');haptic('tap');render()}
function proTierSet(k,el){viewSet('pro.tier',k==='max'?'max':'pro');haptic('tap');uiKeep(el,render)}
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
  try{await uiBusy(btn,async function(){proLeave(await api('billing/checkout',{method:'POST',body:{plan:proPlan(),tier:proTierPick(),now:true,lang:LANGUAGE()}}))})}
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
   to ask: "Payment received" is said once the server answers that this account pays, and with Pro hidden
   (proShown, core/pro.js) the link opens the first tab and stays there. */
function proReturn(){
  const m=/[?&]pro=([a-z]+)/.exec(location.search||''); if(!m)return;
  history.replaceState(null,'',location.pathname+location.hash);
  if(storeApp()){proAsk();return}      // a link from the website's payment page opened in the app
  TAB=TABS[0].id;NAV=[];render();
  proLoad().then(function(){
    if(!proShown())return;
    TAB='me';NAV=[{screen:'pro',params:{}}];
    PROUI={ok:false,need:false,back:m[1]==='done'?'checking':'',run:PROUI.run+1,why:''};
    render();
    if(PROUI.back)proCheck();else proAsk();
  });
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

/* ---------- Pro that is the person's own ---------- */
/* What it is and until when, in two cells; then giving it to a friend, what it opens, the subscription, what friends see. */
function proMineTop(v,m){
  const cell=(k,x)=>'<div><dt>'+esc(t(k))+'</dt><dd>'+esc(x)+'</dd></div>', sum=proSum(v,m), paid=v.k==='paid';
  return'<p class="pro-now" id="pro_now" data-state="'+v.k+'" data-mine="1"><b>'+proTag(t('pro.mineT'))+'</b></p>'+
    proP(paid?'pro.mineBy':'pro.mineGift')+
    '<div class="pro-slip pro-mine"><dl class="pro-cells">'+
      cell(paid?'pro.mineNext':'pro.mineTo',v.until?proDay(v.until):t('pro.mineGood'))+
      cell('pro.minePay',paid&&sum?t(v.plan==='year'?'pro.everyYear':'pro.everyMonth',{price:sum}):t('pro.mineNone'))+'</dl></div>';
}
/* The door to giving Pro to a friend: drawn by the gift's own file once it is there (proGiftRow), nothing until then. */
const proGiftDoor=()=>typeof proGiftRow==='function'?proGiftRow():'';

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
  else if(!why&&!PROUI.back&&proMine(v))return'<div class="pro pro-mine-page">'+uiScreen({body:'<div class="pro-hero" data-pic="mine" aria-hidden="true">'+proImg('mine')+'</div>'+
      '<div class="pro-top one"><h2 class="pro-name" translate="no">OVERHUMAN '+uiPro({in:true,big:true,max:proTier()==='max'})+'</h2>'+proMineTop(v,m)+(m.pro&&aiAllOff()?proP('pro.aiOff'):'')+'</div>'+
      proGiftDoor()+proList(true)+proManage(v,m)})+'</div>';
  else mid=why?proGo(v):proStand(v,m);
  /* paid a moment ago or not gone through: the state is the whole screen, and what Pro adds is not sold again */
  const one=!!(m&&v)&&!why&&(proDone(v)||v.k==='failing'&&!PROUI.back);
  const body=proHero(v)+
    '<div class="pro-top'+(one?' one':'')+(one&&proDone(v)&&Date.now()-(PROUI.glad||0)<1200?' glad':'')+'"><h2 class="pro-name" translate="no">OVERHUMAN '+uiPro({in:true,big:true,max:proTier()==='max'})+'</h2>'+proBackBlock()+proWhyBlock()+mid+'</div>'+
    (m&&v?proManage(v,m):'')+(m&&v&&!one?proGiftDoor():'')+(one?'':proList())+(m&&v?proAfterwards(v)+proAge(v):'');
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
