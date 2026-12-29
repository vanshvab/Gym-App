/* OVERHUMAN — a smart trainer and Bluetooth sensors on the screen (domain/trainer.js, data/trainer.js).

   The screen 'trn': what is connected, what is near, what stands in the way; the row that leads to it; and the live card of a
   session, with the watts, the cadence and the pulse, and the trainer's switch. Where there is no Bluetooth for sensors (the
   website) none of it is drawn.

   Its devices change by themselves, so the lines are drawn with their words already in place and only the words are changed
   (trnDraw): nothing jumps. */

const trnName=d=>d.name||t('trn.noName');
const TRN_K={c2:'trn.k.erg',ftms:'trn.k.ftms',power:'trn.k.power',csc:'trn.k.csc',hr:'trn.k.hr'}, TRN_IC={c2:'row',ftms:'bike',power:'flash',csc:'repeat',hr:'heart'};
const TRN_FROM={ftms:'trn.from.ftms',power:'trn.from.power',csc:'trn.from.csc',hr:'trn.from.hr'};
const TRN_ST={on:'trn.on',mute:'trn.mute',seek:'trn.seek',lost:'trn.lost',away:'trn.away',odd:'trn.odd'}, TRN_LIGHT={on:'ok',mute:'warn',seek:'warn',lost:'bad',odd:'bad'};
const TRN_V={w:['trn.power','trn.w'],rpm:['trn.cad','trn.rpm'],hr:['trn.hr','trn.bpm'],kmh:['trn.speed','trn.kmh']};
/* A gym machine of the same service (a treadmill, a rower …): its own picture, its own name, and the figures it tells, the
   largest first. Read only: nothing on this screen sets anything on it. */
const TRN_FMIC={tread:'treadmill',row:'row',cross:'footsteps',step:'stairs-up',stair:'stairs-up',c2:'row',ski:'ski',bikeerg:'bike'};
const TRN_FMV={kmh:'trn.kmh',incl:'trn.pct',w:'trn.w',spm:'trn.perMin',dist:'trn.km',hr:'trn.bpm'};
const TRN_FMMAIN={tread:'kmh',cross:'kmh',row:'w',step:'spm',stair:'spm',c2:'w',ski:'w',bikeerg:'w'};
const trnIc=d=>TRN_FMIC[d.fm]||TRN_IC[d.kinds[0]]||'bike';
/* a figure as it is written: on a gym machine the way in km, the speed and the incline to a tenth; the rest whole */
const trnFig=(k,v,gym)=>k==='dist'?fmtNum(Math.round(v/100)/10):gym&&(k==='incl'||k==='kmh')?fmtNum(Math.round(v*10)/10):fmtNum(Math.round(v));
const trnUnit=(d,k)=>t(trnGym(d)?TRN_FMV[k]:TRN_V[k][1]);
/* A trainer measures power too: said once. One not connected yet may turn out to be a treadmill. */
const trnKindWords=(k,near)=>k[0]==='c2'?t('trn.k.erg'):k[0]==='ftms'?t(near?'trn.k.any':'trn.k.ftms'):k.map(x=>t(TRN_K[x])).join(' · ');
const trnHoldWords=()=>({title:t('trn.holdT'),text:t('trn.holdB')});

/* ---------- the status of a device (Ivan, 28 Dec: «завжди була якась зелена там умовно огоньок та підключено») ----------
   The light is green only while readings really come (trnStOf), and always stands beside its word. */
const trnStWord=st=>t(TRN_ST[st]||TRN_ST.away);
const trnLight=st=>'<i class="trn-l '+(TRN_LIGHT[st]||'')+'" aria-hidden="true"></i>';
const trnSays=d=>d.st!=='on'?'':(trnGym(d)?Object.keys(TRN_FMV).filter(k=>d.live[k]!=null):Object.keys(TRN_V).filter(k=>d.live[k]!=null&&!(k==='kmh'&&d.kinds[0]!=='csc'))).map(k=>t('trn.v',{n:trnFig(k,d.live[k],trnGym(d)),u:trnUnit(d,k)})).concat(d.bat==null?[]:t('trn.bat',{n:d.bat})).join(' · ');
const trnLine=(d,i)=>'<span class="trn-st">'+trnLight(d.st)+'<span><b>'+esc(trnStWord(d.st))+'</b> <span class="num" id="trn_d'+i+'">'+esc(trnSays(d))+'</span></span></span>';
/* On the screen of the sensors each has its largest value apart, the rest beside its word (the picture play-5 of 28 Dec). */
const trnMain=d=>{const k=TRN_FMMAIN[d.fm]||{ftms:'w',power:'w',hr:'hr'}[d.kinds[0]]||(d.live.rpm!=null?'rpm':'kmh');return d.st==='on'&&d.live[k]!=null?k:''};
const trnRest=d=>{const m=trnMain(d);return trnSays(m?Object.assign({},d,{live:Object.assign({},d.live,{[m]:null})}):d)};
const trnCard=(ic,label,sub,big,u,end,attr)=>'<div class="trn-dv" '+attr+'>'+icon(ic,26)+'<div class="grow">'+label+sub+'</div><b class="num">'+big+(u?' <small>'+esc(u)+'</small>':'')+'</b>'+end+'</div>';
/* The phone's GPS is a source like the others while a session outdoors runs. */
function trnGpsCard(){
  const st=gpsState(), a=st==='on'?gpsLive(Date.now()):null, w={on:'trn.on',wait:'ptile.gpsWait',denied:'ptile.gpsNo'}[st]; if(!w)return'';
  return trnCard('locate','<span class="k-label">'+esc(t('ptile.gps'))+'</span>','<span class="trn-st"><i class="trn-l '+{on:'ok',wait:'warn',denied:'bad'}[st]+'" aria-hidden="true"></i><span><b>'+esc(t(w))+'</b></span></span>',a&&a.acc!=null?'±'+fmtNum(Math.round(a.acc)):'',a&&a.acc!=null?t('ptile.u_m'):'','','data-gps="'+st+'"');
}
/* One lost in the middle of a session: said once to the hand, the words are on the screen. */
function trnGone(){haptic('bad')}

/* ---------- the way in ---------- */
/* Before the start, under the watch: every remembered device with its light and what it says now, or the way to find one. A
   strap is for any session; a trainer and its watts for the bike. */
function trnRow(d){
  if(!trnLink())return'';
  const bike=!d||d.mode==='bike', all=trnStatus(), l=all.filter(x=>bike?!trnGym(x):x.kinds[0]==='hr');
  if(!d||!l.length)return uiRow({raw:true,pic:uiPic(bike?'bike':'heart'),label:esc(t(bike?'trn.row':'trn.rowSensors')),
    sub:l.length?l.map(x=>'<span translate="no">'+esc(trnName(x))+'</span>').join(', '):esc(t('trn.rowSub')),chev:true,onclick:"go('trn')",attr:'id="cd_trn"'});
  return l.map((x,k)=>uiRow({raw:true,pic:uiPic(trnIc(x)),label:'<span translate="no">'+esc(trnName(x))+'</span>',sub:trnLine(x,all.indexOf(x)),
    chev:true,onclick:"go('trn')",attr:(k?'':'id="cd_trn" ')+'data-st="'+x.st+'"'})).join('');
}
/* Where a figure of the session will come from: the device's name, or '' */
const trnFrom=kinds=>{const d=trnLink()&&trnStatus().find(x=>x.st==='on'&&x.kinds.some(k=>kinds.indexOf(k)>=0));return d?t('trn.from',{name:trnName(d)}):''};

/* ---------- the figures ---------- */
function trnFigs(live){
  const n=v=>v==null?'—':fmtNum(Math.round(v)); return{trn_w:n(live.w),trn_rpm:n(live.rpm),trn_hr:n(live.hr)};
}
function trnFigsHtml(live,bike){
  const w=trnFigs(live), one=(k,l,u)=>'<div><span>'+esc(t(l))+'</span><p><b class="num" id="'+k+'">'+esc(w[k])+'</b> <small>'+esc(t(u))+'</small></p></div>';
  return'<div class="trn-f">'+(bike?one('trn_w','trn.power','trn.w')+one('trn_rpm','trn.cad','trn.rpm'):'')+one('trn_hr','trn.hr','trn.bpm')+'</div>';
}
/* What the trainer does now, in words. */
function trnWord(r,o,now){
  const T=TRNM.T, d=TRNM.dev[TRNM.tid], w=o?trnWatts(o):null, N={n:fmtNum(w==null||!T?0:Math.max(T.lo,Math.min(T.hi,w)))};
  if(!d||d.st!=='on'||!T)return t('trn.s.lost');
  if(T.ctl==='no')return t({refused:'trn.s.refused',silent:'trn.s.silent',watts:'trn.s.watts',taken:'trn.s.taken'}[T.why]);
  if(!T.erg)return t('trn.s.off');
  if(r.tp)return t('trn.s.pause');
  if(w==null)return t('trn.s.free');
  /* with power match the trainer is asked for its own figure (ask.to); the words say the watts the person rides by */
  const to=TRNM.ask&&TRNM.ask.w===w&&TRNM.ask.to!=null?TRNM.ask.to:w;
  if(T.sent&&T.sent.op==='power')return T.sent.w<Math.min(to,T.hi)?t('trn.s.rise',N):t(to>T.hi?'trn.s.max':'trn.s.hold',{n:fmtNum(to===w?T.sent.w:w)});
  const live=trnNow(TRNM.L,now||Date.now());
  return live.w===0||live.rpm===0||T.sent?t('trn.s.pedal',N):t('trn.s.ready');
}
/* The card of a running session. o: the workout it follows (plrNow), or null. */
function trnLive(r,o,tiles){
  if(!trnLink())return''; const l=trnKnown(), bike=cardioDef(r.c.k).mode==='bike'; if(!l.some(k=>bike||k.kinds.indexOf('hr')>=0))return'';
  const follows=bike&&o&&trnIs('ftms')&&o.flat.some(f=>f.s.tgt&&f.s.tgt.m==='power'), on=viewOf('trn.erg','1')!=='0';
  if(tiles&&!follows)return'';                           // the figures are on tiles (ui/play-tiles.js): only the trainer's switch
  return'<div class="trn">'+(tiles?'':trnFigsHtml(trnNowLive(),bike))+
    (follows?'<button type="button" class="swrow trn-s" id="trn_erg" role="switch" aria-checked="'+on+'" onclick="trnErgTap()"><span class="grow"><span class="swl">'+esc(t('trn.erg'))+
      '</span><span class="tiny dim swsub" id="trn_say" role="status">'+esc(trnWord(r,o))+'</span></span><i class="sw" aria-hidden="true"></i></button>':'')+'</div>';
}
function trnErgTap(){trnErg(viewOf('trn.erg','1')!=='0'?'0':'1');haptic('tap');render()}
/* Between draws: words and figures only. */
function trnDraw(live){
  const put=(id,s)=>{const e=document.getElementById(id);if(e&&e.textContent!==s)e.textContent=s}, w=trnFigs(live);
  if(document.getElementById('trn_d0'))trnStatus().forEach((d,i)=>put('trn_d'+i,trnSays(d)));
  if(document.querySelector('.trn-dv'))trnStatus().forEach((d,i)=>{const m=trnMain(d);put('trn_c'+i,trnRest(d));put('trn_b'+i,m?trnFig(m,d.live[m],trnGym(d)):'')});
  Object.keys(w).forEach(k=>put(k,w[k]));
  if(document.getElementById('trn_say')){const r=trnRun();if(r&&!r.t1)put('trn_say',trnWord(r,plrNow()))}
}
/* A device came, went or answered: the screens that name them are drawn again, once for whatever came together. */
let TRNSHOW=0;
const trnHere=()=>{const s=NAV.length?NAV[NAV.length-1].screen:'';return s==='trn'||s==='cready'||s==='srun'};
function trnShow(){
  if(TRNSHOW)return;
  TRNSHOW=setTimeout(function(){TRNSHOW=0;if(trnHere())renderBg()},60);
}
/* After every draw (smoAfterRender, ui/sport-modes.js): the devices are wanted on these screens. */
function trnMount(){
  const was=TRNM.want; TRNM.want=trnHere();
  if(TRNM.want&&!was&&trnLink())trnKeep(true);
  if(TRNM.scan&&(!NAV.length||NAV[NAV.length-1].screen!=='trn'))trnFindStop();
}

/* ---------- the finish ---------- */
function trnDoneRows(r){
  const m=trnLink()?trnMeans(r):{}, x=m.x; if(!x)return'';
  const row=(l,v,u)=>v>0?'<div class="cd-line"><span class="cd-what"><span>'+esc(t(l))+'</span></span><b class="num">'+esc(t('trn.v',{n:fmtNum(Math.round(v)),u:t(u)}))+'</b></div>':'';
  return row('trn.avg',x.pw,'trn.w')+(x.np>x.pw?row('trn.np',x.np,'trn.w'):'')+row('trn.cad',x.cad,'trn.rpm');
}

/* ---------- the screen ---------- */
function trnBlock(ic,title,sub,btn){
  return'<div class="card trn-b">'+uiPic(ic)+'<b>'+esc(title)+'</b><p class="sm muted">'+esc(sub)+'</p>'+(btn||'')+'</div>';
}
function viewTrn(){
  const B=trnLink(), l=B?trnStatus():[], bt=TRNM.bt, stop=bt==='off'||bt==='denied'||bt==='none',
    near=stop?[]:Object.values(TRNM.found).filter(f=>!l.some(k=>k.id===f.id));
  const dev=(d,i)=>{const m=trnMain(d);return trnCard(trnIc(d),'<span class="k-label" translate="no">'+esc(trnName(d))+'</span>',
    '<span class="trn-st">'+trnLight(d.st)+'<span><b>'+esc(trnStWord(d.st))+'</b><span class="num" id="trn_c'+i+'">'+esc(trnRest(d))+'</span></span></span>','<span id="trn_b'+i+'">'+(m?trnFig(m,d.live[m],trnGym(d)):'')+'</span>',m?trnUnit(d,m):'',
    '<button type="button" class="iconbtn plain" aria-label="'+esc(t('trn.forget',{name:trnName(d)}))+'" onclick="trnForgetAsk('+uiAttr(JSON.stringify(d.id))+')">'+icon('trash',18)+'</button>','data-st="'+d.st+'" data-k="'+m+'"')};
  /* The same value from two devices: which one is used is seen, and is the person's to choose. */
  const src=k=>{const who=TRN_ORDER[k].filter(s=>k!=='hr'||s==='hr'||(TRNM.L.hr||{})[s]).map(s=>[s,l.find(d=>!trnGym(d)&&(d.kinds[0]===s||s==='power'&&d.kinds[0]!=='ftms'&&d.kinds.indexOf(s)>=0))]).filter(x=>x[1]); if(who.length<2)return'';
    const on=trnOrder(k,trnPick()).find(s=>who.some(x=>x[0]===s));
    return'<div class="k-group"><div class="k-sec">'+esc(t('trn.src',{what:t(TRN_V[k][0]).toLowerCase()}))+'</div>'+uiChips(who.map(x=>[x[0],t(TRN_FROM[x[0]])]),on,'trnSrcTap_'+k)+(k==='w'&&on==='power'&&!trnPick().w?'<p class="sm muted">'+esc(t('trn.srcW'))+'</p>':'')+'</div>'};
  const got=f=>{const d=TRNM.dev[f.id], st=d?d.st:'', bad=d&&d.again&&st==='away';
    return uiRow({raw:true,pic:uiPic(trnIc(f)),label:'<span translate="no">'+esc(trnName(f))+'</span>',
      sub:esc(st==='odd'?t('trn.odd'):bad?t('trn.tryAgain'):trnKindWords(f.kinds,true)),end:st==='busy'?uiWaitIn(t('trn.busy')):icon('plus',20),
      onclick:'trnTakeTap('+JSON.stringify(f.id)+')',attr:'data-near'+(st==='busy'?' disabled':'')})};
  const ready=!smoRun()&&NAV.some(x=>x.screen==='cready'), more=TRNM.scan?uiBtn(t('trn.stop'),'trnFindStop()',ready&&l.length?'':'grow',' id="trn_find"'):
    uiBtn(t(l.length?'trn.findMore':'trn.find'),'trnFindTap()',l.length?ready?'':'grow':'primary cd-go grow',sportAttr('bike')+' id="trn_find"'), gps=trnGpsCard(), tr=l.some(d=>d.kinds[0]==='ftms'), body=!B?(storeApp()?trnBlock('bike',t('trn.noBt'),''):trnBlock('bike',t('trn.noWeb'),t('trn.noWebSub'))):uiStack(
    bt==='off'?trnBlock('bike',t('trn.off'),t('trn.offSub'),uiBtn(t('trn.settings'),'trnSettings()','',' id="trn_set"')):
    bt==='denied'?trnBlock('lock',t('trn.denied'),t('trn.deniedSub'),uiBtn(t('trn.settings'),'trnSettings()','',' id="trn_set"')):
    bt==='none'?trnBlock('bike',t('trn.noBt'),''):
    !l.length&&!near.length&&!TRNM.scan?(TRNM.looked?trnBlock('search',t('trn.none'),t('trn.noneSub')):trnBlock('bike',t('trn.first'),t('trn.firstWhat'))):'',
    l.length||gps?'<div class="trn-dvs">'+l.map(dev).join('')+gps+'</div>':'',
    TRNM.scan||near.length?'<div class="k-group"><div class="k-sec">'+esc(t('trn.near'))+'</div><div class="k-list">'+near.map(got).join('')+(TRNM.scan?'<div class="k-row trn-w">'+uiWait(t('trn.searching'),{start:true})+'</div>':'')+'</div></div>':'',
    (TRNM.scan||near.length)&&!stop?'<p class="tiny muted">'+esc(t('trn.noneSub'))+'</p>':'',
    src('w'),src('rpm'),src('hr'),src('kmh'),
    ready&&l.length&&!stop?more:'',
    tr&&!stop?sportIn('bike',switchRow(t('trn.erg'),viewOf('trn.erg','1')!=='0','trnErgSet'))+'<p class="tiny muted">'+esc(t('trn.ergFoot'))+'</p>':'',
    TRNM.wheel?'<div class="k-group"><div class="k-sec">'+esc(t('trn.tyre'))+'</div>'+uiChips(Object.keys(TRN_WHEEL).map(n=>[n,t('trn.mm',{n:n})]),String(viewOf('trn.tyre',28)),'trnTyre')+'</div>':'');
  return uiScreen({compact:true,title:t('trn.title'),body:'<div class="trn-p">'+(B?'':gps)+body+'</div>',bar:!B||stop?'':ready&&l.length?sensStart():more});
}
/* Opened on the way to a start, the screen ends in it. */
function sensStart(){let i=NAV.length-1;while(NAV[i].screen!=='cready')i--;const p=NAV[i].params||{},d=(p.pick&&p.mode?cardioPicked(p.mode):cardioDef(p.k))||CARDIO[0];return cardioBtn(d.k,t('cardio.begin'),'pltStart()','trn_start')}
function trnFindTap(){haptic('tap');TRNM.looked=true;trnFind()}
function trnTakeTap(id){haptic('tap');trnTake(id).then(ok=>{if(ok)haptic('success')})}
function trnErgSet(v){trnErg(v);haptic('tap');render()}
const trnSrcTap=k=>v=>{trnSrcSet(k,v);haptic('tap');render()};
const trnSrcTap_w=trnSrcTap('w'), trnSrcTap_rpm=trnSrcTap('rpm'), trnSrcTap_hr=trnSrcTap('hr'), trnSrcTap_kmh=trnSrcTap('kmh');
function trnTyre(v){viewSet('trn.tyre',+v);haptic('tap');render()}
function trnSettings(){const B=trnLink();if(B&&B.settings)B.settings()}
function trnForgetAsk(id){confirmSheet(t('trn.forgetT'),t('trn.forgetB'),t('trn.forgetOk'),function(){trnForget(id);render()})}
