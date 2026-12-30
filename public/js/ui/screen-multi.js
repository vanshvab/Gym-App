/* OVERHUMAN — one preparation for a race of several sports: triathlon, duathlon, aquathlon (domain/multi-prep.js)

     mspRow()               the row in a sport's list of programs that leads here
     multi {}               the preparation in force, or the races to prepare for
     multiSet {step}        a new one, one question a screen: date, days, pain, size. What is answered is a draft

   Every number is domain/multi-prep.js's and domain/start-plan.js's; here it is only drawn. Each sport keeps its own plan
   page (ui/screen-start.js), opened from the row of that sport. Several plans at once is Max (ui/screen-start.js splRoom). */

const MSP_ID='msp:new', MSP_STEPS=['date','days','pain','size'];
const mspSp=sp=>sp==='swim'?t('msp.s_swim'):sp==='bike'?t('msp.s_bike'):t('msp.s_run');
const mspKindTx=k=>k==='du'?t('msp.k_du'):k==='aqua'?t('msp.k_aqua'):t('msp.k_tri');
const mspDistTx=d=>d==='sprint'?t('msp.d_sprint'):d==='oly'?t('msp.d_oly'):d==='half'?t('msp.d_half'):t('msp.d_full');
const mspLegTx=(sp,km)=>sp==='swim'?t('msp.l_swim',{d:splKm(km)}):sp==='bike'?t('msp.l_bike',{d:splKm(km)}):t('msp.l_run',{d:splKm(km)});
const mspRaceName=(k,d)=>t('msp.name',{kind:mspKindTx(k),dist:mspDistTx(d)});
function mspDraft(){
  const f=Object.assign({},(formDraftOf(MSP_ID)||{}).f), days=String(f.mp_days||'').split(',').filter(x=>/^[0-6]$/.test(x)).map(Number);
  const kind=MSP_KINDS.indexOf(f.mp_kind)>=0?f.mp_kind:'', dist=kind&&mspRace(kind,f.mp_dist)?f.mp_dist:'';
  return{f,kind,dist,date:calDay(f.mp_date)?f.mp_date:'',name:f.mp_name||'',days:'mp_days' in f?days:[1,2,3,5,6],pain:f.mp_pain||'',size:STP_SIZES.indexOf(f.mp_size)>=0?f.mp_size:''};
}
const MSP_F={kind:'mp_kind',dist:'mp_dist',date:'mp_date',name:'mp_name',days:'mp_days',pain:'mp_pain',size:'mp_size'};
function mspPut(o){
  const f=Object.assign({},(formDraftOf(MSP_ID)||{}).f,(uiFormFields('#mspform')||{}).f);
  Object.keys(o).forEach(k=>{f[MSP_F[k]]=String(o[k])});formDraftPut(MSP_ID,f);
}
const mspHid=(D,shown)=>Object.keys(MSP_F).filter(k=>shown.indexOf(k)<0).map(k=>uiHidden(MSP_F[k],k==='days'?D.days.join(','):D[k])).join('');
const mspQ=D=>({kind:D.kind,dist:D.dist,date:D.date,days:D.days,pain:D.pain==='yes',name:D.name||''});
const mspRoom=()=>proHas('start');
const mspWrap=o=>'<div class="spl msp">'+uiScreen(Object.assign({compact:true},o))+'</div>';
function mspLegsTx(kind,dist){
  return(mspRace(kind,dist)||[]).map(([sp,km])=>mspLegTx(sp,km)).join(' · ');
}

/* ---------- the way in ---------- */
function mspRow(){
  const M=mspOn();
  return uiRow({raw:true,pic:uiPic('swim'),label:esc(t('msp.row')),sub:esc(M?t('msp.rowOn',{what:mspRaceName(M.kind,M.dist),left:splLeft(M.plans[0])}):t('msp.rowSub')),chev:true,end:mspRoom()?'':uiPro({in:true,max:true}),attr:'id="msprow"',onclick:'mspOpen()'});
}
/* On a leg's own plan page: the preparation it is part of. */
function mspPart(p){
  if(!p||!p.multi||!mspRace(p.multi.kind,p.multi.dist))return'';
  return uiList([uiRow({raw:true,pic:uiPic('target'),label:esc(t('msp.part',{what:mspRaceName(p.multi.kind,p.multi.dist)})),chev:true,onclick:"go('multi',{})"})]);
}
function mspOpen(){closeSheet();if(!mspRoom()&&!mspOn()){proOpen('start');return}go('multi',{})}

/* ---------- the races ---------- */
function mspChoose(){
  const rows=k=>MSP_ORDER.filter(d=>mspRace(k,d)).map(d=>uiRow({raw:true,label:esc(mspDistTx(d)),sub:esc(mspLegsTx(k,d)),chev:true,attr:'data-race="'+k+':'+d+'"',onclick:"mspPick('"+k+"','"+d+"')"}));
  return'<p class="spl-p">'+esc(t('msp.distP'))+'</p>'+MSP_KINDS.map(k=>uiList(rows(k),mspKindTx(k))).join('');
}
function mspPick(kind,dist){
  if(!mspRoom()){proOpen('start');return}
  const D=mspDraft();mspPut({kind,dist,size:D.kind===kind&&D.dist===dist?D.size:''});haptic('tap');mspStep('date');
}
function mspStep(step){
  const i=NAV.findIndex(n=>n.screen==='multiSet'&&(n.params||{}).step===step);
  if(i>=0&&i<NAV.length-1){while(NAV.length-1>i+1)NAV.pop();navBack();return}
  go('multiSet',{step});
}

/* ---------- the preparation ---------- */
function viewMulti(){
  const M=mspOn();
  if(!M)return mspWrap({title:t('msp.qDist'),body:'<div id="mspform" class="spl-set">'+mspChoose()+'</div>'});
  return mspWrap({title:mspRaceName(M.kind,M.dist),right:'<button type="button" class="iconbtn plain" aria-label="'+esc(t('msp.stop'))+'" onclick="mspStopAsk()">'+icon('more',20)+'</button>',
    body:mspHero(M)+mspToday(M)+mspDaysWeek(M)+mspWeek(M)+mspWhy(M)});
}
/* The figure of the race: its own mannequin once it is in the image set (img/multi/tri|du|aqua.webp, kept apart from the sports' own pictures), else the runner. */
const MSP_FIG=['tri','du','aqua'];
const mspFigure=k=>MSP_FIG.indexOf(k)>=0?'/img/multi/'+k+'.webp':sportBigSrc('run');
function mspHero(M){
  const p=M.plans[0], n=dayGap(today(),M.date), w=n>=14, v=w?Math.round(n/7):n;
  return'<div class="spl-hero"><img src="'+mspFigure(M.kind)+'" alt="" decoding="async" width="168" height="206"><h2>'+esc(M.name||mspRaceName(M.kind,M.dist))+'</h2>'+(M.name?'<p>'+esc(mspRaceName(M.kind,M.dist))+'</p>':'')+'<p>'+esc(splDate(M.date))+'</p>'+mspLegsBar(M)+
    (n>0?'<b>'+v+'</b><p>'+esc(t(w?'splan.weeks':'splan.days',{n:v}).replace(/^\d+\s*/,''))+'</p>':'<p class="spl-big">'+esc(t(n?'splan.past':'splan.today'))+'</p>')+'</div>';
}
/* The race in its legs: one bar per leg in the order raced, as long as that leg is expected to take (each plan's own pace),
   in the sport's hue, with its distance under it. */
function mspLegsBar(M){
  const L=(mspRace(M.kind,M.dist)||[]).map(function(l){const p=M.plans.find(q=>q.sports[0]===l[0]), v=p&&p.base&&p.base.kmh;return{sp:l[0],km:l[1],min:v>0?l[1]/v*60:l[1]*6}}),
    tot=L.reduce((a,l)=>a+l.min,0)||1;
  return'<div class="msp-legs" role="img" aria-label="'+esc(L.map(l=>mspSp(l.sp)+' '+spdKmOf(l.km,l.sp)).join(', '))+'">'+L.map(l=>'<span'+sportAttr(l.sp)+' style="flex:'+Math.max(1,Math.round(l.min/tot*100))+' 0 auto"><i></i><small>'+esc(spdKmOf(l.km,l.sp))+'</small></span>').join('')+'</div>';
}
/* Today, as each sport's own page has it (ui/sport-day-card.js): the first sport with a workout today, with its Start; on a
   day with none, the card of the sport whose next workout comes first. */
function mspToday(M){
  const T=today(), order=(mspRace(M.kind,M.dist)||[]).map(x=>x[0]).filter((s,j,a)=>a.indexOf(s)===j);
  const has=sp=>calItems(T,T,sp).some(i=>i.plan&&i.plan.prep&&M.plans.some(p=>p.id===i.plan.prep.id)&&i.st!=='skipped');
  const next=sp=>{const l=calItems(T,M.date,sp).filter(i=>i.plan&&i.plan.prep&&M.plans.some(p=>p.id===i.plan.prep.id)&&i.st!=='skipped');return l.length?l[0].date:'9'};
  const sp=order.find(has)||order.slice().sort((a,b)=>next(a)<next(b)?-1:1)[0], D=sp&&typeof sportDay==='function'?sportDay(sp):null;
  return D?D.html:'';
}
/* The week by days: every workout of every sport in date order, each in its sport's hue, with the brick named. */
function mspDaysWeek(M){
  const T=today(), rows=[], i=stpWeekOf(M.plans[0],T);
  M.plans.forEach(function(p){
    const sp=p.sports[0], w=p.weeks[stpWeekOf(p,T)]; if(!w)return;
    stpWeek(p,w).forEach(function(r){
      const s=r.slot, x=r.x, st=x?calStatus(x):'';
      rows.push({date:r.date,o:s.d,html:splRow({date:r.date,sport:sp,pic:splBars(splProf(s),'var(--sport)'),name:splSlotName(s,sp),
        sub:s.brick?t(s.brick==='swim'?'msp.brickSubA':'msp.brickSub'):mspSp(sp),v:splHM(s.min),v2:spdKmOf(s.km,sp),ok:st==='done'||st==='more',go:x?"go('calItem',{id:"+calArg(x.id)+"})":''})});
    });
  });
  rows.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
  const h=t(T<M.plans[0].from?'msp.weekF':'msp.weekT'), sum=t('msp.weekH',{h:fmtNum(mspWeekHours(M.plans,i))});
  /* the workouts of one day stand under one day label */
  const html=rows.map((r,k)=>k&&rows[k-1].date===r.date?r.html.replace(/<b class="d">[^]*?<\/b>/,'<b class="d"></b>'):r.html).join('');
  return'<div class="card spl-wk"><div class="spl-hd"><h3>'+esc(h)+'</h3><span>'+esc(sum)+'</span></div>'+html+'</div>';
}
/* One row a sport: its plan's size and this week's sessions and hours, opening that sport's own plan page; then the brick. */
function mspWeek(M){
  const T=today(), i=stpWeekOf(M.plans[0],T), rows=[], order=(mspRace(M.kind,M.dist)||[]).map(x=>x[0]).filter((s,j,a)=>a.indexOf(s)===j);
  order.forEach(function(sp){
    const p=M.plans.find(x=>x.sports[0]===sp); if(!p)return;
    const w=p.weeks[stpWeekOf(p,T)], sl=(w&&w.slots)||[], min=sl.reduce((a,s)=>a+(s.min||0),0);
    rows.push(uiRow({raw:true,pic:uiPic(sp),label:esc(mspSp(sp)),sub:esc(t(SPL_SIZE[p.size])+' · '+t('msp.weekLeg',{n:sl.length,h:fmtNum(Math.round(min/6)/10)})),chev:true,onclick:"splanOpen('"+sp+"')"}));
  });
  /* the brick of this week, else the next one */
  const run=M.plans.find(p=>p.sports[0]==='run'), j=run?run.weeks.findIndex((w,k)=>k>=stpWeekOf(run,T)&&(w.slots||[]).some(s=>s.brick&&addDays(w.from,s.d)>=T)):-1;
  let b=t('msp.brickNone');
  if(j>=0){const w=run.weeks[j], s=w.slots.find(x=>x.brick&&addDays(w.from,x.d)>=T), d=addDays(w.from,s.d), day=j===stpWeekOf(run,T)?fmtDate(d,{weekday:'long'}):splDate(d);
    b=t(s.brick==='swim'?'msp.brickA':'msp.brick',{day:day,min:s.min})}
  rows.push(uiRow({raw:true,pic:uiPic('repeat'),label:esc(t('msp.brickT')),sub:esc(b),cls:'wk-wrap',chev:true,onclick:'mspBrickInfo()'}));
  return uiList(rows,t('msp.plansT'));
}
function mspBrickInfo(){const M=mspOn();sheet('<h3>'+esc(t('msp.brickT'))+'</h3><p class="anp">'+esc(t(M&&M.kind==='aqua'?'msp.brickIA':'msp.brickI'))+'</p>')}
function mspWhy(M){
  const H=MSP_HOURS[M.dist], l=[t('msp.why1'),t('msp.why2')];
  if(M.kind==='tri'&&mspLong(M.dist))l.push(t('msp.why3',{a:H[0],b:H[1]}));
  l.push(t(M.kind==='aqua'?'msp.why4A':'msp.why4'),t('msp.why5'));
  return uiList(l.map(x=>uiRow({raw:true,label:esc(x),cls:'wk-wrap'})),t('msp.whyT'));
}
function mspStopAsk(){
  const M=mspOn(); if(!M)return;
  confirmSheet(t('msp.stopQ'),t('msp.stopP'),t('msp.stop'),function(){mspStop(M.id);render();toast(t('msp.stopped'),{kind:'ok'})});
}

/* ---------- a new one ---------- */
function viewMultiSet(q){
  if(!mspRoom())return splShutView('run');
  const D=mspDraft(); let step=q&&MSP_STEPS.indexOf(q.step)>=0?q.step:'date';
  if(!D.kind)return viewMulti();
  if(step!=='date'&&!D.date)step='date';else if(step!=='days'&&step!=='date'&&D.days.length<MSP_FREE.MIN)step='days';else if(step==='size'&&!D.pain)step='pain';
  let h='', body='', bar='', shown=[];
  if(step==='date'){
    h=t('msp.qDate');shown=['date','name'];
    body='<p class="spl-p">'+esc(mspRaceName(D.kind,D.dist)+': '+mspLegsTx(D.kind,D.dist))+'</p><div class="card spl-form"><label class="k-field"><span class="k-flabel">'+esc(t('msp.date'))+'</span><input type="date" id="mp_date" min="'+addDays(today(),1)+'" value="'+esc(D.date)+'"></label>'+uiField({id:'mp_name',label:t('msp.rname'),value:D.name})+'</div>';
    bar=uiBtn(t('msp.next'),'mspDateGo()','primary grow');
  }else if(step==='days'){
    h=t('msp.qDays');shown=['days'];
    body='<p class="spl-p">'+esc(t(D.kind==='du'?'msp.daysPD':D.kind==='aqua'?'msp.daysPA':'msp.daysP',{n:MSP_FREE.MIN}))+'</p>'+uiHidden('mp_days',D.days.join(','))+splDaysBox(D.days,'mspDayTap');
    bar=uiBtn(t('msp.next'),"mspStep('pain')",'primary grow',' id="mp_go"'+(D.days.length<MSP_FREE.MIN?' disabled':''));
  }else if(step==='pain'){
    h=t('msp.qPain');
    const o=(v,k)=>uiRow({raw:true,label:esc(t(k)),end:D.pain===v?icon('check',18):'',onclick:"mspPain('"+v+"')"});
    body='<p class="spl-p">'+esc(t('msp.painP'))+'</p>'+uiList([o('no','splan.no'),o('yes','splan.yes')]);
  }else{
    h=t('msp.qSize');
    const S=mspSizes(mspQ(D));
    if(!S)return viewMulti();
    if(S.stop)h=t('msp.qNeed');
    if(S.stop)body=S.stop.map(x=>mspStopCard(x.sport,x.stop,D)).join('')+mspNearerCard(S,D);
    else{
      const cur=S.list.some(r=>r.size===D.size&&!r.shut)?D.size:S.pick||S.list.find(r=>!r.shut).size, H=MSP_HOURS[D.dist];
      body=mspWarnCard(S,D)+'<div class="spl-sizes" role="radiogroup" aria-label="'+esc(h)+'">'+S.list.map(r=>mspSizeCard(r,cur,S.pick)).join('')+'</div>'+
        (D.kind==='tri'?'<p class="spl-p">'+esc(t('msp.hoursP',{a:H[0],b:H[1]}))+'</p>':'')+(S.legs.some(l=>stpOn(l.sport))?'<p class="spl-p">'+esc(t('msp.replaces'))+'</p>':'');
      bar=uiBtn(t('msp.make'),"mspMakeDo('"+cur+"')",'primary grow');
    }
  }
  return mspWrap({title:t('msp.title'),body:'<div id="mspform" class="spl-set">'+(h?'<h2 class="spl-qh">'+esc(h)+'</h2>':'')+mspHid(D,shown)+body+'</div>',bar});
}
function mspDateGo(){
  const v=(document.getElementById('mp_date')||{}).value; if(!calDay(v)||v<=today()){toast(t('msp.qDate'),{kind:'warn'});return}
  mspPut({date:v});mspStep('days');
}
function mspDayTap(d){
  const el=document.getElementById('mp_days'), l=el.value?el.value.split(',').map(Number):[], i=l.indexOf(d);if(i>=0)l.splice(i,1);else l.push(d);
  el.value=l.sort((a,b)=>a-b).join(',');mspPut({days:el.value});haptic('tap');render();
}
function mspPain(v){mspPut({pain:v});haptic('tap');mspStep('size')}
function mspSize(size){mspPut({size});haptic('tap');render()}
/* What is short for the race, a line a sport, over the sizes that are all open; the ways to it are a choice beside them. */
function mspWarnCard(S,D){
  if(!S.warn)return S.nearer?mspNearerCard(S,D):'';
  const l=S.warn.map(x=>'<h4>'+esc(mspSp(x.sport))+'</h4>'+splWarnRows(x.sport,x.warn)).join(''), near=S.warn.filter(x=>x.warn.code==='near').map(x=>x.warn.date).sort().pop();
  const from0=S.warn.filter(x=>x.warn.code==='few'&&x.sport!=='bike').map(x=>uiBtn(t(x.sport==='swim'?'msp.goSwim0':'msp.goRun0'),"mspFrom0('"+x.sport+"')")).join('');
  const b=(near?uiBtn(t('msp.takeDate',{date:splDay(near)}),"mspTakeDate('"+near+"')"):'')+(S.nearer?uiBtn(t('msp.takeDist',{what:mspDistTx(S.nearer)}),"mspPick('"+D.kind+"','"+S.nearer+"')"):'')+from0;
  return'<div class="card spl-ask"><h3>'+esc(t('splan.warnT'))+'</h3>'+l+'<p>'+esc(t('splan.wGo'))+'</p>'+(b?'<div class="k-stack">'+b+'</div>':'')+'</div>';
}
function mspSizeCard(r,cur,pick){
  const s=r.shut, top=sp=>{const x=r.legs.find(l=>l.sport===sp);return x&&x.r&&x.r.b?splKm(x.r.b.top.week):''}, has=sp=>r.legs.some(l=>l.sport===sp);
  const legs=has('swim')&&has('bike')?t('msp.sizeLegs',{s:top('swim'),b:top('bike'),r:top('run')}):has('bike')?t('msp.sizeLegs2',{b:top('bike'),r:top('run')}):t('msp.sizeLegsA',{s:top('swim'),r:top('run')});
  const why=s?s.code==='leg'?t('msp.shutBy',{sport:mspSp(s.sport).toLowerCase(),why:t('splan.sYoung')}):'':'';
  const in2='<span class="t"><b>'+esc(t(SPL_SIZE[r.size]))+'</b>'+(r.size===pick?'<em>'+esc(t('splan.sugg'))+'</em>':'')+(!s&&r.size===cur?icon('check',18):'')+'</span>'+
    (s?'<small>'+esc(why)+'</small>':'<small>'+esc(t('msp.sizeH',{h:fmtNum(r.peak)}))+'</small><small>'+esc(legs)+'</small><small>'+esc(r.warn?t('msp.warnBy',{sport:mspSp(r.warn.sport),why:splSizeWarn(r.legs.find(l=>l.sport===r.warn.sport).r,0)}):t(SPL_RISK[r.risk||0]))+'</small>');
  return s?'<div class="card spl-size shut" aria-disabled="true" role="radio" aria-checked="false">'+in2+'</div>':'<button type="button" class="card spl-size" role="radio" aria-checked="'+(r.size===cur)+'" onclick="mspSize(\''+r.size+'\')">'+in2+'</button>';
}
/* What a leg needs first, with the way to it. */
function mspStopCard(sp,s,D){
  const T=t('msp.stopT',{sport:mspSp(sp).toLowerCase()});
  if(s.code==='near')return splCard(T,t('msp.near',{date:splDay(s.date)}),uiStack(uiBtn(t('msp.takeDate',{date:splDay(s.date)}),"mspTakeDate('"+s.date+"')",'primary')));
  if(s.code==='early')return splCard(T,t('msp.early',{date:splDay(s.date)}));
  if(s.code==='minor')return splCard(T,t('msp.minor'));
  return splStopCard(sp,s,null);
}
function mspNearerCard(S,D){
  return S.nearer?uiStack(uiBtn(t('msp.takeDist',{what:mspDistTx(S.nearer)}),"mspPick('"+D.kind+"','"+S.nearer+"')",'primary')):'';
}
function mspTakeDate(d){mspPut({date:d});haptic('tap');render()}
/* From nothing: the sport's own first plan (ui/screen-free.js), on the days asked here. */
function mspFrom0(sp){
  const D=mspDraft(), p=stfC25kMake(D.days,sp); if(!p){toast(t('msp.qDays'),{kind:'warn'});return}
  haptic('ok');while(NAV.length&&(NAV[NAV.length-1].screen==='multiSet'))NAV.pop();splanOpen(sp);
}
function mspMakeDo(size){
  if(!mspRoom()){proOpen('start');return}
  const D=mspDraft(), l=mspMake(Object.assign(mspQ(D),{size})); if(!l){toast(t('msp.notMade'),{kind:'warn'});render();return}
  uiFormDone(MSP_ID);
  while(NAV.length&&NAV[NAV.length-1].screen==='multiSet')NAV.pop();
  if(!NAV.length||NAV[NAV.length-1].screen!=='multi')NAV.push({screen:'multi',params:{}});
  haptic('ok');render();window.scrollTo(0,0);toast(t('msp.madeT'),{kind:'ok'});
}
/* Called after every draw (app.js): what is answered survives the page going to the background (ui/form-draft.js). */
function mspAfterRender(now){if(now==='multiSet'&&document.getElementById('mspform'))uiFormDraft(MSP_ID,'#mspform')}
if(typeof uiFormDef==='function')uiFormDef('msp',{get title(){return t('msp.title')},open:function(f){go('multi',{});go('multiSet',{step:!f.mp_date?'date':!f.mp_pain?'days':'size'})}});
