/* OVERHUMAN — a ride of the plan explained, cut short, and a threshold that has moved (Ivan, 30 Dec, of the picture
   velo-programy: «Так, будуй усі»)

     bkdCards(p, x)    under today's card: why this ride, and the same one shorter
     bkdAsk(p)         over it: the threshold has moved, one line and the way to what changes
     bikeThr           {}: what changes, "Apply" or "Keep"

   What is said is worked out in domain/bike-day.js. Nothing changes without a tap. */

const BKD_WHY={ss:'bkday.ss',thr:'bkday.thr',ou:'bkday.ou',vo2:'bkday.vo2',micro:'bkday.micro',force:'bkday.force',open:'bkday.open',test:'bkday.test',easy:'bkday.easy',long:'bkday.long',longFirm:'bkday.longFirm',start:'bkday.start',light:'bkday.light'};
const bkdCard=(id,h,s,b)=>'<div class="card" id="'+id+'"><div class="spw-hd"><b>'+esc(h)+'</b></div><p class="spl-p">'+esc(s)+'</p>'+(b?'<div class="bkd-b">'+b+'</div>':'')+'</div>';
function bkdCards(p,x){
  const s=x.sport==='bike'&&spdSlot(p,x), w=s&&p.weeks.find(y=>y.w===x.prep.w); if(!w)return'';
  const y=bkdWhy(p,s,w), c=bkdShort(p,x,s), say=(y.last?t(y.more?'bkday.same':'bkday.last',{what:bkfRide(y.last)})+' ':'')+t(BKD_WHY[y.k]);
  let cut='';
  if(c){const a=c.slot.hard?bkpMain(c.slot):null, b=a&&bkpMain(s), same=a&&a.sec===b.sec&&a.n<b.n;
    cut=bkdCard('bkdshort',t('bkday.shortT',{n:c.min}),!a?t('bkday.shortEasy'):same?t('bkday.shortN',{a:a.n,b:b.n}):t('bkday.shortSet',{what:bkfRide(c.slot)}),uiBtn(t('bkday.shortGo',{n:c.min}),'bkdShortGo('+calArg(x.id)+')'))}
  return bkdCard('bkdwhy',t('bkday.whyT'),say)+cut;
}
function bkdShortGo(id){
  const p=stpOn('bike'), x=calGet(id), s=p&&x&&spdSlot(p,x), u=s&&bkdShortDo(p,x,s); if(!u)return render();
  const n=spdSlot(prepGet(p.id),calGet(id));haptic('ok');render();
  toast(t('bkday.shortDone',{n:n?n.min:BKD.MIN}),{kind:'ok',action:{label:t('cal.undo'),fn(){staUndo(u);render()}}});
}

/* ---------- the threshold ---------- */
const bkdSign=v=>(v>0?'+':'−')+Math.abs(v), bkdUp=a=>a.v>a.was;
function bkdAsk(p){
  const a=p.sports[0]==='bike'&&bkdAdvice(p); if(!a)return'';
  return splCard(t(bkdUp(a)?'bkday.upT':'bkday.downT')+': '+a.was+' → '+a.v+' '+t('bkday.diff',{v:''}).trim(),bkdWhyThr(a),uiBtn(t('bkday.see'),"go('bikeThr')",'primary'));
}
const bkdWhyThr=a=>t(a.src==='test'?'bkday.whyTest':'bkday.whyRide',{p:a.p20,v:a.v,date:splDay(a.date)});
/* The plan's rides whose watts move: a firm one, a hard one, an easy one. */
function bkdRows(p){
  const l=[].concat(...p.weeks.map(w=>w.slots||[])).filter(bkpIs), A=BKP_AIM.watt, one=k=>l.find(s=>k.indexOf(s.f)>=0), a=one(['thr'])||one(['ss','force']), b=one(['micro','vo2']);
  return[a&&[splFName(a.f),A[a.f]],b&&[splFName(b.f),A[b.f]],[t('bkday.easyRide'),A.easy]].filter(Boolean);
}
function viewBikeThr(){
  const p=stpOn('bike'), a=p&&bkdAdvice(p), W=(r,v)=>Math.round(r[0]*v/100)+'–'+Math.round(r[1]*v/100);
  if(!a)return splWrap('bike',{title:t('bkday.adviceT'),body:'<div class="card"><p class="spl-p">'+esc(t('bkday.none'))+'</p></div>'});
  const up=bkdUp(a);
  return splWrap('bike',{title:t('bkday.adviceT'),body:'<div class="spw"><div class="card"><div class="spw-hd"><b>'+esc(t(up?'bkday.upT':'bkday.downT'))+'</b><span'+(up?' class="ok"':'')+'>'+esc(t('bkday.diff',{v:bkdSign(a.v-a.was)}))+'</span></div><div class="spw-f bkd-2"><div><b>'+a.was+'</b><small>'+esc(t('bkday.was'))+'</small></div><div><b>'+a.v+'</b><small>'+esc(t('bkday.now'))+'</small></div></div><p class="spl-p">'+esc(bkdWhyThr(a)+(up?'':' '+t('bkday.downWhy')))+'</p></div>'+
    '<div class="card"><div class="spw-hd"><b>'+esc(t('bkday.changes'))+'</b></div>'+bkdRows(p).map(([n,r])=>'<div class="bkd-r" role="img" aria-label="'+esc(t('bkday.row',{name:n,a:W(r,a.was),b:W(r,a.v)}))+'"><span>'+esc(n)+'</span><small>'+W(r,a.was)+'</small>'+icon('fwd',14)+'<b>'+esc(t('bkday.diff',{v:W(r,a.v)}))+'</b></div>').join('')+
    '<p class="spl-p">'+esc(t('bkday.stays'))+'</p><div class="dy-act two">'+uiBtn(t('bkday.apply'),'bkdApply()','primary')+uiBtn(t('bkday.keep',{v:a.was}),'bkdKeepGo()')+'</div></div><div class="card"><p class="spl-p">'+esc(t('bkday.keepNote',{v:a.was}))+'</p></div></div>'});
}
function bkdApply(){
  const p=stpOn('bike'), a=p&&bkdAdvice(p); if(!a)return render();
  const r=bkdTake(a);haptic('ok');navBack();toast(t('bkday.applied',{v:a.v}),{kind:'ok',action:{label:t('cal.undo'),fn(){thrOff(r.id);render()}}});
}
function bkdKeepGo(){const p=stpOn('bike'), a=p&&bkdAdvice(p);if(!a)return render();bkdKeep(a);haptic('tap');navBack();toast(t('bkday.kept'),{kind:'ok'})}
