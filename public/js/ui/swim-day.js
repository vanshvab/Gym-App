/* OVERHUMAN — a swim of the plan step by step, why it is there, the same one shorter, and a new threshold pace (Ivan, 30 Dec,
   of the picture plavannia: «Так, будуй усе»)

     swyCards(p, x, done)   under today's card: its steps in metres and lengths, why, the shorter one
     swyAsk(p)              over it: the test gave a new pace, or its times are still to be written
     viewSwimThr()          {}: what changes, "Apply" or "Keep"

   What is said is worked out in domain/swim-day.js. Nothing changes without a tap. */

const SWY_WHY={css:'swday.css',far:'swday.far',easy:'swday.easy',tech:'swday.tech',count:'swday.count',long:'swday.long',steady:'swday.steady',open:'swday.open',test:'swday.test',learn:'swday.learn',light:'swday.light'};
/* Minutes as a person has them to spare: whole fives, never fewer than the swim takes. */
const swyMin=n=>Math.ceil(n/5)*5;
const swyCard=(id,h,s,b)=>'<div class="card" id="'+id+'"><div class="spw-hd"><b>'+esc(h)+'</b></div><p class="spl-p">'+esc(s)+'</p>'+(b?'<div class="bkd-b">'+b+'</div>':'')+'</div>';
/* {b, s}: a step's name and the line under it. */
function swyStepTx(s,x,i,n){
  const tx=(b,l)=>({b:t(b),s:l});
  if(s.f==='test'&&x.k==='main'&&!x.dr){const one=x.n>1;return one?tx('swday.testMore',t('swday.testMoreS')):x.m===SWT_TEST.A?tx('swday.testA',t('swday.testAS')):tx('swday.testB',t('swday.allOut'))}
  if(x.dr)return{b:swdShown({dr:x.dr})?swdLabel({dr:x.dr}):t('swday.strokes'),s:[x.half?t('swdrill.half'):'',swdGearTx({dr:x.dr},null)].filter(Boolean).join(' · ')||t(SWD_TX[swdShown({dr:x.dr})||x.dr][1])};
  if(x.k==='warm')return tx('swday.warm',t('swday.warmS'));
  if(x.k==='cool')return tx('swday.cool',t(x.sty==='back'?'swday.coolBack':x.sty==='breast'?'swday.coolBreast':'swday.coolS'));
  if(x.k==='main'&&(s.hard>0||s.f==='steady'))return tx(s.f==='steady'?'swday.mainSteady':!x.a?'swday.main':x.m>100?'swday.mainFar':s.f==='key'?'swday.mainCss':'swday.main',swfSub(s));
  return tx('swday.even',x.n>1?t('swday.rest',{s:x.rest}):t('swday.warmS'));
}
function swyStepsCard(p,s,x){
  const open=spdPlace('swim')==='open', l=swySteps(s,open?0:swimPool()); if(l.length<2)return'';
  return'<div class="card" id="swysteps"><div class="spw-hd"><b>'+esc(t('swday.stepsT'))+'</b></div>'+l.map((y,i)=>{const a=swyStepTx(s,y,i,l.length), hot=y.k==='main'&&(s.hard>0||s.f==='steady')&&!(s.f==='test'&&y.n>1), k=y.dr&&swdShown({dr:y.dr}), tag=k?'button type="button"':'div';
    return'<'+tag+' class="swy-s"'+(hot?' data-hot':'')+(k?' onclick="swdInfo(\''+k+'\','+calArg(x.id)+')"':'')+'><span><b>'+esc(a.b)+'</b><small>'+esc(a.s)+'</small></span><span class="v"><b>'+esc(y.n>1?t('swfree.set',{n:y.n,m:swfMet(y.m)}):swfMet(y.m))+'</b>'+(y.len?'<small>'+esc(t('swday.lensS',{n:y.len}))+'</small>':'')+'</span></'+(k?'button':'div')+'>'}).join('')+'</div>';
}
function swyCards(p,x,done){
  const s=x.sport==='swim'&&spdSlot(p,x), w=s&&p.weeks.find(y=>y.w===x.prep.w); if(!w)return'';
  const count=swfCounts(s)&&stmMode(p)==='stech'?swfAskCount(x):''; if(done)return count;
  const y=swyWhy(p,s,w), c=swyShort(p,x,s), say=(y.last?t(y.more?'swday.more':'swday.last',{what:swfSetTx(y.last)})+' ':'')+t(SWY_WHY[y.k]);
  let cut='';
  if(c){const m=swfMet(c.slot.km*1000), key=c.slot.f==='key';
    cut=swyCard('swyshort',t('swday.shortT',{n:swyMin(c.min)}),key?t('swday.shortN',{a:stpMain(c.slot)[0],b:stpMain(s)[0],m}):t('swday.shortEasy',{m}),uiBtn(t('bkday.shortGo',{n:swyMin(c.min)}),'swyShortGo('+calArg(x.id)+')'))}
  return swyStepsCard(p,s,x)+count+swyCard('swywhy',t('swday.whyT'),say,'')+cut;
}
function swyShortGo(id){
  const p=stpOn('swim'), x=calGet(id), s=p&&x&&spdSlot(p,x), u=s&&swyShortDo(p,x,s); if(!u)return render();
  const n=spdSlot(prepGet(p.id),calGet(id));haptic('ok');render();
  toast(t('bkday.shortDone',{n:swyMin(n?n.min:SWY.MIN)}),{kind:'ok',action:{label:t('cal.undo'),fn(){staUndo(u);render()}}});
}

/* ---------- the threshold pace ---------- */
const swyP=v=>fmtDur(Math.round(100/v)), swyD=a=>Math.abs(Math.round(100/a.v)-Math.round(100/a.was)), swyUp=a=>a.was&&a.v>a.was;
const swyHead=a=>t(!a.was?'swday.newT':swyUp(a)?'swday.upT':'swday.downT');
const swyDiff=a=>!a.was?'':t(swyUp(a)?'swday.faster':'swday.slower',{n:swyD(a)});
const swyWhyThr=a=>t('swday.why',{a:fmtDur(Math.round(a.t4)),b:fmtDur(Math.round(a.t2)),c:fmtDur(Math.round(a.t4-a.t2)),v:swyP(a.v)});
function swyAsk(p){
  if(p.sports[0]!=='swim')return'';
  const a=swyAdvice(p); if(a)return splCard(swyHead(a)+(a.was?': '+swyP(a.was)+' → '+swyP(a.v):': '+swyP(a.v)),swyWhyThr(a),uiBtn(t('bkday.see'),"go('swimThr')",'primary'));
  return swyTest(p)?splCard(t('swday.askT'),t('swday.askP'),uiBtn(t('swday.askGo'),"go('thrTest',{kind:'css',sc:'swim'})",'primary')):'';
}
function swyRow(k,lo,hi,a){
  /* lo, hi: seconds of 100 m from a threshold; the quicker one first */
  const v=x=>{const l=Math.round(lo(x)), h=Math.round(hi(x));return l===h?fmtDur(l):fmtDur(l)+'–'+fmtDur(h)}, n=t(k), was=a.was?v(a.was):'';
  return'<div class="bkd-r" role="img" aria-label="'+esc(was?t('swday.row',{name:n,a:was,b:v(a.v)}):n+': '+v(a.v))+'"><span>'+esc(n)+'</span><small>'+was+'</small>'+(was?icon('fwd',14):'<i></i>')+'<b>'+v(a.v)+'</b></div>';
}
function viewSwimThr(){
  const p=stpOn('swim'), a=p&&swyAdvice(p); if(!a)return splWrap('swim',{title:t('bkday.adviceT'),body:'<div class="card"><p class="spl-p">'+esc(t('swday.none'))+'</p></div>'});
  const up=swyUp(a), sec=v=>100/v, keep=a.was?t('bkday.keep',{v:swyP(a.was)}):t('swday.keepNone');
  return splWrap('swim',{title:t('bkday.adviceT'),body:'<div class="spw"><div class="card"><div class="spw-hd"><b>'+esc(swyHead(a))+'</b>'+(a.was?'<span'+(up?' class="ok"':'')+'>'+esc(swyDiff(a))+'</span>':'')+'</div><div class="spw-f bkd-2">'+(a.was?'<div><b>'+swyP(a.was)+'</b><small>'+esc(t('swday.was'))+'</small></div>':'')+'<div><b>'+swyP(a.v)+'</b><small>'+esc(t('swday.now'))+'</small></div></div><p class="spl-p">'+esc(swyWhyThr(a)+(a.was&&!up?' '+t('swday.downWhy'):''))+'</p></div>'+
    '<div class="card"><div class="spw-hd"><b>'+esc(t('bkday.changes'))+'</b><span>'+esc(t('swday.per100'))+'</span></div>'+swyRow('swday.rCss',sec,sec,a)+swyRow('swday.rFar',v=>sec(v)+SWT.LONG[0],v=>sec(v)+SWT.LONG[1],a)+swyRow('swday.rEasy',v=>sec(v)*100/SWT.EASY[1],v=>sec(v)*100/SWT.EASY[0],a)+
    '<p class="spl-p">'+esc(t('swday.stays'))+'</p><div class="dy-act two">'+uiBtn(t('bkday.apply'),'swyApply()','primary')+uiBtn(keep,'swyKeepGo()')+'</div></div>'+(a.was?'<div class="card"><p class="spl-p">'+esc(t('swday.keepNote',{v:swyP(a.was)}))+'</p></div>':'')+'</div>'});
}
function swyApply(){
  const p=stpOn('swim'), a=p&&swyAdvice(p); if(!a)return render();
  const r=swyTake(a);haptic('ok');navBack();toast(t('swday.applied',{v:swyP(a.v)}),{kind:'ok',action:{label:t('cal.undo'),fn(){thrOff(r.id);render()}}});
}
function swyKeepGo(){const p=stpOn('swim'), a=p&&swyAdvice(p);if(!a)return render();swyKeep(a);haptic('tap');navBack();toast(t('bkday.kept'),{kind:'ok'})}
