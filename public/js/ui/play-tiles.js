/* OVERHUMAN — the figures on the screen of a running workout: tiles under the time of the step, and the pages of a ride without
   a plan (Ivan, 28 Dec: «не видно ні пульсу, нічого… немає кастомізації, як можна налаштувати цей екран»). Which figures there are,
   what each is worth and what the person chose is domain/play-fields.js; the readings come from the sensors and the phone's GPS.

   Every tile keeps its place and its size and every number stands in a box of fixed width: between draws only words and digits
   change (pltDraw), so nothing on the screen moves by itself.

   Screen 'ptiles': which tiles there are and what each shows, Pause at hand while the workout runs. Screen 'pset': the ready sets,
   how the phone's screen behaves, GPS and laps; before the start it ends in Start. The look is the pictures of 28 Dec Ivan said yes
   to (play-3a to play-5); a phone on its side shows four numbers and the buttons (index.html, .plr in landscape). */

/* ---------- the readings ---------- */
function pltSrc(r,o,now){
  const live=gpsJoin(trnNowLive(),gpsLive(now)), rec=trnRecOf(r); live.batt=GPSM.batt;
  return plfSrc(r,o,live,rec?rec.s:[],now||Date.now());
}
/* Something is measured in this session, or was: then there is something to put on tiles. */
const pltAny=s=>['w','rpm','hr','kmh','m'].some(k=>plfHas(k,s)!=='')||gpsOn();
const pltCan=r=>!!trnLink();
/* The workout has its own look, without tiles, while there is neither a sensor nor GPS nor a way to connect one. */
const pltOn=(r,s)=>pltAny(s)||pltCan(r)&&cardioDef(r.c.k).mode==='bike'||pltCan(r)&&trnKnown().length>0;

/* ---------- a figure in words ---------- */
/* A text whose key ends in the id of a figure (test/strings.test.js holds each family to the list). */
const pltT=k=>t(k);
const PLT_ZN=['','zones.z1','zones.z2','zones.z3','zones.z4','zones.z5'];
const PLT_U={kmh:'ptile.u_kmh',km:'ptile.u_km',m:'ptile.u_m',mh:'ptile.u_mh',w:'ptile.u_w',wkg:'ptile.u_wkg',kj:'ptile.u_kj',bpm:'ptile.u_bpm',pct:'ptile.u_pct',pctMax:'ptile.u_pct',pctRes:'ptile.u_pct',pctThr:'ptile.u_pct'};
const PLT_CH={kmh:4,km:4,w:3,bpm:3,rpm:3,pct:3,pctMax:3,pctRes:3,pctThr:3,wkg:3,m:3,pace:4,time:4,clock:5,n:1,zone:1};
const PLT_IC={snow:'trendDown',speed:'plPace',pace:'plPace',dist:'plRoad',time:'plTime',hr:'heart',power:'cafBolt',effort:'effort',cad:'plCad',climb:'plHill',lap:'plLap',step:'step',phone:'phoneUp'};
const pltFoot=k=>['run','walk','hike'].indexOf(cardioDef(k).mode)>=0;
const pltIc=(f,k)=>f.how==='step'?'plAvg':f.as==='clock'?'plDay':f.g==='cad'&&pltFoot(k)?'plSteps':f.from==='kmh'&&f.as==='km'?'plRoad':PLT_IC[f.g];
const pltWin=f=>/^(spd|pace|hr|w|rpm)(3|5|10|30|Avg|Max|Step|Lap|Prev|LapMax)?$/.exec(f.id);
const pltName=id=>{const f=plfDef(id),m=pltWin(f);return m?f.how==='step'?t(m[1]==='w'?'ptile.stepAvgW':'ptile.stepAvg'):pltT('ptile.m.'+m[1]):pltT('ptile.n.'+id)};
const pltSaysOf=id=>{const f=plfDef(id),m=pltWin(f);return m?pltT('ptile.h.'+(f.id==='spd'||f.id==='pace'?'now':f.how)):pltT('ptile.s.'+id)};
const pltUnit=(as,s)=>as==='pace'?t(s&&s.sport==='swim'?'ptile.u_pace100':'ptile.u_pace'):as==='rpm'?t(s&&(s.sport==='run'||s.sport==='walk'||s.sport==='hike')?'ptile.u_spm':'ptile.u_rpm'):PLT_U[as]?t(PLT_U[as]):'';
function pltNum(as,v,s){
  const d=n=>fmtNum(v,{minimumFractionDigits:n,maximumFractionDigits:n});
  if(as==='next')return plrLen(v); if(as==='clock')return smoHM(v);
  if(as==='time'||as==='pace')return fmtClock(as==='pace'?Math.round(v):v);
  if(as==='kmh'&&s&&s.sport==='snow')return d(0); if(as==='kmh'||as==='wkg')return d(1); if(as==='km')return d(v<10?2:1);
  return fmtNum(Math.round(v));
}
/* {n: the figure, u: its unit, sub: the line under it, at, z}; n '' when it is not known now. */
function pltFig(id,s){
  const v=plfVal(id,s), f=plfDef(id); if(v.v==null)return{n:'',u:'',sub:pltSaysOf(id),at:'',z:0};
  const fast=f.from==='kmh', quiet=v.as==='bpm'||v.as==='rpm', sub=v.at==='in'?t('ptile.inT'):v.at==='above'?t(fast?'ptile.fasterT':'ptile.aboveT'):v.at==='below'?t(fast?'ptile.slowerT':'ptile.belowT'):
    id==='next'?plrName(s.o.x,v.v):v.z&&f.as!=='zone'?t('ptile.zone',{n:v.z}):id==='up'&&s.live.grade!=null?t('ptile.gradeNow',{n:Math.round(s.live.grade)}):
    id==='clock'&&s.live.set?t('ptile.sunAt',{t:smoHM(s.live.set)}):quiet&&f.how==='now'?pltUnit(v.as,s):pltSaysOf(id);
  return{n:(v.min?t('build.fromV',{v:pltNum(v.as,v.v,s)}):pltNum(v.as,v.v,s)),u:quiet?'':pltUnit(v.as,s),sub:sub,at:v.at,z:f.as==='zone'||v.at?0:v.z};
}
const pltPips=z=>'<span class="plt-z" aria-hidden="true">'+[1,2,3,4,5].map(i=>'<i'+(i<=z?' class="on"':'')+'></i>').join('')+'</span>';
const pltMark=at=>at?(at==='in'?icon('check',14):'<span class="plt-ar"'+(at==='below'?' data-dn':'')+'>'+icon('plUp',14)+'</span>'):'';

/* Said only of a device that is still known, or of the GPS: one that was taken off is not being connected. */
const pltAgain=from=>from in TRN_V&&trnLink()&&trnStatusOf(from)||gpsOn()&&from!=='hr'&&from!=='w'&&from!=='rpm'?t('ptile.again'):'';
/* ---------- the tiles ---------- */
/* The size a number may have: a long one (an hour, a list of steps) is drawn smaller, in the same box. */
/* The largest figures: five signs and more are set smaller, so none runs off the edge. */
const pltHuge=n=>n.length>5?' long xl':n.length>4?' long':'';
const pltPutH=(id,n)=>{pltPut(id,n);const e=document.getElementById(id);if(e)e.className='plt-huge num'+pltHuge(n)};
const pltLong=n=>n.length>8?' long xl':n.length>5?' long':n.length>4?' mid':'';
function pltTile(x,s,i,pick){
  const f=plfDef(x.id), head='<span class="plt-l">'+icon(pick==null?pltIc(f,s?s.k:'bike'):'plGrip',17)+'<span>'+esc(pltName(x.id))+'</span></span>', at='" data-plt="'+x.id+'" data-st="'+x.st;
  if(x.st==='ask'&&pick==null)return'<button type="button" class="plt plt-ask'+at+'" id="plt_ask" onclick="go(\'trn\')">'+'<span class="plt-l">'+icon(PLT_IC[f.g],26)+'</span><b>'+esc(t(f.from==='hr'?'ptile.connectHr':'ptile.connect'))+'</b>'+icon('fwd',20)+'</button>';
  const g=x.st==='on'&&s?pltFig(x.id,s):{n:'',u:'',sub:pltSaysOf(x.id),at:'',z:0}, lost=x.st==='lost';
  const body='<span class="plt-hv">'+head+'<span class="plt-v'+pltLong(g.n)+'"><b class="num" id="plt_v'+i+'" style="min-width:'+(s&&s.sport==='snow'&&f.as==='kmh'?2:PLT_CH[f.as]||0)+'ch">'+esc(lost?'':g.n||(pick==null?'—':''))+'</b><small id="plt_u'+i+'">'+esc(g.u)+'</small></span></span>'+
    (lost?'<strong class="plt-no">'+esc(t('ptile.noSignal'))+'</strong>':'')+
    '<span class="plt-s"><span class="plt-m" id="plt_m'+i+'">'+(lost?'<i class="plt-red" aria-hidden="true"></i>':pltMark(g.at))+'</span><span id="plt_s'+i+'">'+esc(lost?pltAgain(f.from):g.sub)+'</span><span id="plt_z'+i+'" class="plt-zs">'+(g.z?pltPips(g.z):'')+'</span></span>';
  return pick==null?'<div class="plt'+at+'" id="plt_'+i+'" data-at="'+g.at+'">'+body+'</div>':
    '<button type="button" class="plt'+at+'" id="plt_'+i+'" data-n="'+i+'" aria-pressed="'+(pick===i)+'" onclick="pltPick('+i+')">'+body+'</button>';
}
const pltGrid=(l,s,pick,base)=>'<div class="plts'+(l.length>6?' many':'')+'" style="--rows:'+Math.max(1,Math.ceil(l.length/2))+'">'+l.map((x,i)=>pltTile(x,s,i+(base||0),pick)).join('')+'</div>';
/* Which tiles, in words: when it changes the screen is drawn again, while it does not only digits change. */
const pltKey=l=>l.map(x=>x.id+x.st).join()+(gpsState()==='denied'?'!':'');

/* ---------- pages ---------- */
/* Main, the laps of a ride without a plan, the pulse where there is one, and the big numbers. */
/* One place for a page of another module, outdoors on a bike only (the map along a route): {html(r,o,s), draw(r,o,s), can()}. It is
   off until the person switches it on before the ride ('ride.extra', viewPset), and nothing of it runs while it is off. */
let PLT_EXTRA=null;
const pltExtraCan=k=>k==='ride'&&!!PLT_EXTRA&&(!PLT_EXTRA.can||PLT_EXTRA.can());
const pltExtra=k=>pltExtraCan(k)&&viewOf('ride.extra','0')==='1';
function pltExtraSet(v){viewSet('ride.extra',v);haptic('tap');render()}
/* A route followed outdoors (ui/ride-route.js, the routes thread): the map with tiles is the first page, the map alone the second,
   and the next turn stands over every page in place of the line on the sensors (Ivan, 29 Dec, of the picture: map and tiles «мені
   подобається»). Without a route nothing of it is drawn; without that file nothing of it exists. */
const pltRoute=r=>!!r&&!!r.c&&gpsOut(r.c.k)&&!snowOn(r)&&typeof routeForRide==='function'&&!!routeForRide();
/* Without a route, the same two places show the map of where you are and the line ridden so far (ui/ride-live.js, Ivan, 29 Dec,
   on the call: the phone remembers the way and shows it while riding). Only outdoors, never on snow or in the water, and only
   once the first fix has come: before it the map would stand somewhere else. */
const pltLiveOn=r=>!!r&&!!r.c&&gpsOut(r.c.k)&&!snowOn(r)&&!swimIs(r)&&typeof rideLive==='function'&&typeof RL!=='undefined'&&!!RL&&RL.key===r.t0&&!!RL.at;
const pltMapOn=r=>pltRoute(r)||pltLiveOn(r);
const pltMapHtml=(r,o)=>pltRoute(r)?rideMap(o):rideLive(o);
let PLTTURN=null;
const pltTurnKey=x=>x?x.dir+'|'+x.street+'|'+Math.round(x.m/10):'';
const pltTurnBox=r=>pltRoute(r)&&typeof rideBanner==='function'?'<div id="plt_turn">'+(PLTTURN?rideBanner(PLTTURN):'')+'</div>':'';
function pltPages(r,o,s){
  if(snowOn(r)&&snowGps())return['main','laps'].concat(plfHas('hr',s)&&plfZones(s)?['hr']:[],['big']);
  const m=!o&&pltMapOn(r)?['map']:[];
  if(!pltAny(s))return['main'].concat(m,o?[]:['laps'],pltExtra(r.c.k)?['extra']:[]);
  return['main'].concat(m,o?[]:['laps'],plfHas('hr',s)&&plfZones(s)?['hr']:[],['big'],pltExtra(r.c.k)?['extra']:[]);
}
const pltPageKey=r=>'ride.page.'+plfKey(r.c.k);
const pltPage=(r,l)=>{const p=viewOf(pltPageKey(r),'main');return l.indexOf(p)>=0?p:'main'};
function pltGo(p){const r=smoRun();if(!r)return;viewSet(pltPageKey(r),p);haptic('tap');render()}
const pltDots=(l,cur)=>l.length<2?'':'<div class="plt-dots" role="group" aria-label="'+esc(t('ptile.pages'))+'">'+l.map(p=>'<button type="button" aria-label="'+esc(p==='extra'?PLT_EXTRA.name():p==='laps'&&snowOn(smoRun())?t('ptile.g.snow'):pltT('ptile.p.'+p))+'" aria-pressed="'+(p===cur)+'" data-page="'+p+'" onclick="pltGo(\''+p+'\')"><i></i></button>').join('')+'</div>';
/* The pulse, its zones and the time in each. */
function pltHrPage(s,r,o){
  const h=hrOn(s.date), z=plfZones(s), top=Math.max(60,z.reduce((a,b)=>a+b,0)), v=plfVal('hr',s), lo=[0,.6,.7,.8,.9].map(p=>Math.ceil(h.max*p-1e-9)), now=v.v==null?0:v.z;
  const line=i=>'<div class="plt-zl" data-on="'+(now===i)+'"><b>'+i+'</b><span>'+esc(t(PLT_ZN[i]))+'</span><span class="num">'+esc(i===1?t('ptile.upTo',{n:lo[1]-1}):i===5?t('ptile.from',{n:lo[4]}):lo[i-1]+'–'+(lo[i]-1))+'</span><b class="num" id="plt_zt'+i+'">'+fmtClock(z[i-1])+'</b><i><em id="plt_zb'+i+'" style="width:'+(z[i-1]/top*100).toFixed(1)+'%"></em></i></div>';
  const small=(id,l)=>'<div><span>'+esc(l)+'</span><b class="num" id="plt_h_'+id+'">'+esc(pltFig(id,s).n||'—')+'</b></div>';
  return'<div class="plt-fill"><b class="plt-huge hrb num" id="plt_h_hr">'+esc(v.v==null?'—':fmtNum(Math.round(v.v)))+'</b></div>'+
    '<div class="plt-hz"><b id="plt_h_z">'+esc(now?t('ptile.zoneName',{n:now,name:t(PLT_ZN[now])}):t('ptile.noSignal'))+'</b><span id="plt_h_p">'+esc(now?t('ptile.ofMax',{n:Math.round(v.v/h.max*100)}):t('ptile.again'))+'</span></div>'+
    '<div class="plt-zt">'+[5,4,3,2,1].map(line).join('')+'</div>'+
    '<div class="plt-3">'+small('hrAvg',t('ptile.avgS'))+small('hrMax',t('ptile.topS'))+(o&&!o.pos.end?'<div><span id="pl_name">'+esc(plrWords(o).pl_name)+'</span><b class="num" id="pl_big">'+esc(plrWords(o).pl_big)+'</b></div>':small('tAll',pltName('tAll')))+'</div>';
}
/* The laps: this one large, the finished ones under it, the newest first. */
function pltLapsPage(s){
  const n=s.laps.length, cur=s.laps[n-1], done=s.laps.slice(0,-1), best=done.length>1?Math.min(...done.map(l=>l.sec)):0;
  const mean=(from,a,b)=>plfMean(plfCol(s.rows,from,a,b)), spd=l=>l.m!=null&&l.sec>0?l.m/l.sec*3.6:mean('kmh',l.at,l.at+l.sec), pace=s.sport==='run'||s.sport==='walk'||s.sport==='swim'||s.sport==='hike';
  const v=k=>k>0?pace?fmtClock(Math.round((s.sport==='swim'?360:3600)/k)):pltNum('kmh',k,s):'—', hr=l=>{const x=mean('hr',l.at,l.at+l.sec);return x==null?'—':fmtNum(Math.round(x))};
  const small=(id,l)=>'<div><span>'+esc(l)+'</span><b class="num"><span id="plt_l_'+id+'">'+esc(pltFig(id,s).n||'—')+'</span>'+(id==='distLap'?' '+esc(t('ptile.u_km')):'')+'</b></div>';
  const row=(a,l,b)=>'<tr'+(b?' class="best"':'')+'><th scope="row">'+esc(a)+'</th><td class="num">'+fmtClock(l.sec)+(b?' <em>'+esc(t('ptile.best'))+'</em>':'')+'</td><td class="num">'+esc(v(spd(l)))+'</td><td class="num">'+esc(hr(l))+'</td></tr>';
  return'<div class="plt-top"><span>'+esc(t('ptile.lapNow',{n:n}))+'</span>'+(best?'<span>'+esc(t('ptile.best2'))+' <b class="num">'+fmtClock(best)+'</b></span>':'')+'</div>'+
    '<div class="plt-fill"><b class="plt-huge num'+pltHuge(fmtClock(cur.sec))+'" id="plt_l_lapT">'+fmtClock(cur.sec)+'</b></div><div class="plt-3">'+small('distLap',t('ptile.g.dist'))+small(pace?'paceLap':'spdLap',t(pace?'ptile.g.pace':'ptile.g.speed'))+small('hrLap',t('ptile.m.hr'))+'</div>'+
    (done.length?'<div class="plt-lapsw"><table class="plt-laps"><thead><tr><th scope="col">'+esc(pltName('lapN'))+'</th><th scope="col">'+esc(t('ptile.g.time'))+'</th><th scope="col">'+esc(pltUnit(pace?'pace':'kmh',s))+'</th><th scope="col">'+esc(t('ptile.m.hr'))+'</th></tr></thead><tbody>'+
      done.map((l,i)=>row(i+1,l,l.sec===best)).reverse().join('')+row(t('ptile.lapAll'),{at:0,sec:s.sec,m:s.live.m})+'</tbody></table></div>':'<p class="sm muted">'+esc(t('ptile.lapNone'))+'</p>');
}
/* Three at most, as large as the screen is wide. A figure that says nothing now gives its place to the time. */
function pltBigPage(r,o,s){
  const l=(o?[{id:'step',st:'on'}]:[]).concat(plfTiles(r.c.k,'big',s,false)).slice(0,3);
  return'<div class="plt-bigs">'+l.map((x,i)=>{
    if(x.id==='step'){const w=plrWords(o);return'<div><div class="plt-top"><span id="plt_bn">'+esc(w.pl_name)+'</span><span id="plt_br">'+esc(w.pl_round)+'</span></div><b class="plt-huge num'+pltHuge(w.pl_big)+'" id="plt_bt">'+esc(w.pl_big)+'</b></div>'}
    const g=x.st==='on'?pltFig(x.id,s):{n:'',u:'',sub:t('ptile.noSignal'),at:''};
    return'<div data-plt="'+x.id+'" data-at="'+g.at+'" id="plt_b'+i+'"><div class="plt-top"><span>'+esc(pltName(x.id))+(g.u?', '+esc(g.u):'')+'</span><span class="plt-j"><span class="plt-m" id="plt_bm'+i+'">'+pltMark(g.at)+'</span><span id="plt_bs'+i+'">'+esc(g.sub)+'</span></span></div><b class="plt-huge num'+pltHuge(g.n)+'" id="plt_bv'+i+'">'+esc(g.n||'—')+'</b></div>'}).join('')+'</div>';
}

/* ---------- what the person has to know, once, under the figures ---------- */
/* GPS refused: what is missing and how to allow it. Allowed on the website: what a locked phone does to the distance. Nothing
   measures the pulse and a watch is linked: when it comes. */
function pltNotes(r){
  return pltNoteGps(r)+pltNoteText(r);
}
/* GPS refused stays on the ride as a row to tap; the lines on what a locked phone does stand on the ride's settings, so the ride is
   one screen high (Ivan, 29 Dec: «Це завжди повинна бути одна висота екрану»). */
const pltNoteGps=r=>gpsState()==='denied'?uiList([uiRow({raw:true,pic:uiPic('locate'),label:esc(t('ptile.gpsNone')),sub:esc(t('ptile.gpsHow')),chev:true,onclick:'gpsHelp()',attr:'id="plt_gps"'})]):'';
function pltNoteText(r){
  const g=gpsState(), src=smoSource(), p=x=>'<p class="tiny muted">'+esc(x)+'</p>';
  return(g&&g!=='denied'?storeApp()?'':p(t(snowOn(r)?'ptile.snLocked':'ptile.gpsLocked')):['w','rpm','hr','kmh'].some(k=>plfHas(k,pltSrc(r,null))!=='')?'':p(t('cardio.bg')))+
    (src&&!trnFrom(['hr'])?'<p class="tiny muted">'+smoTxt('ptile.hrLater',{},{src:src})+'</p>':'');
}
function gpsHelp(){
  sheet('<h3>'+esc(t('ptile.gpsHow'))+'</h3><p class="muted">'+esc(t('ptile.gpsWhy'))+'</p>'+(storeApp()?'<p>'+esc(t('ptile.gpsApp'))+'</p>':'<p>'+esc(t('ptile.gpsIos'))+'</p><p>'+esc(t('ptile.gpsAnd'))+'</p>')+
    '<div class="k-stack">'+uiBtn(t('ptile.gpsTry'),'gpsAgain()','primary block',' id="plt_gpstry"')+'</div>');
}
function gpsAgain(){closeSheet();if(GPSM.id!=null)navigator.geolocation.clearWatch(GPSM.id);GPSM.id=null;gpsKeep();render()}

/* ---------- a ride without a plan ---------- */
/* Beside the largest number stands its average, once there is one; else what the number says. */
const pltBeside=(id,s,g)=>{if(id==='spd'&&s.sport==='snow')return'';if(id==='tAll')return t('smode.started')+' '+smoHM(s.s0); const a={spd:'spdAvg',pace:'paceAvg',hr:'hrAvg',w:'wAvg',w3:'wAvg'}[id], v=a&&g.n&&pltFig(a,s).n;return v?t(id==='spd'||id[0]==='w'?'ptile.avgVf':'ptile.avgS')+' '+v:g.sub};
/* Standing still is said by one yellow block over the figures, the way Garmin's yellow does (Ivan, 29 Dec, of the picture: «Так, тепер
   зрозуміло що це пауза. Топ»): auto-pause, or Pause pressed, and for how long. */
const pltPzSec=r=>Math.max(0,Math.round((Date.now()-r.tp)/1000));
const pltPause=r=>!r||!r.tp?'':'<div class="plt-pz" id="plt_pz" role="status"><span class="plt-pzi" aria-hidden="true">'+icon('pause',26)+'</span>'+
  '<span class="plt-pzt"><b>'+esc(t(r.c.auto?'ptile.pzAuto':'ptile.pzMan'))+'</b><small>'+esc(t(r.c.auto?'ptile.pzAutoS':'ptile.pzManS'))+'</small></span>'+
  '<b class="num plt-pzm" id="plt_pzm" role="timer" aria-live="off">'+fmtClock(pltPzSec(r))+'</b></div>';
/* The moment it stops and the moment it goes on are heard and felt: two notes down, two up; a long buzz, a short one. Whoever
   silenced the rest's sound hears neither. */
function pltPauseSay(on){
  haptic(on?'heavy':'ok');
  try{if(sndChoice('rest')==='none')return;const a=sndCtx();if(!a||a.state!=='running')return;
    const f=on?[880,587]:[587,880];sndTone(a,f[0],0.16,a.currentTime,null,0.2);sndTone(a,f[1],0.22,a.currentTime+0.18,null,0.2)}catch(e){}
}
/* ---------- the tiles changed on the ride itself, the way the iPhone's home screen is ---------- */
/* Held for half a second, a tile starts to wiggle with the rest: each is dragged by any part of it to another place, and its ⋯ gives
   the figures to put there instead, with what each says now, and the bin. «Готово» is the ride again (Ivan, 29 Dec: «почала дрижати,
   як типу iPhone»; «з'явилися 3 кнопочки … замінити поле … обрати з списку»).
   The recording goes on all the while. */
let PLTWIG=false, PLTWM=null;
const pltWigOn=r=>PLTWIG&&!!r&&!!r.c;
function pltWig(on){PLTWIG=!!on;PLTWM=null;haptic(on?'heavy':'success');render()}
function pltWigBody(r,s,k,d){
  const L=plfLayout(k,'main'), ids=L.ids.slice(0,L.n), out=gpsOut(k), sets=pltSetsOf(k), cur=sets.find(x=>PLF_SETS[x].join()===ids.join());
  const tile=(id,i)=>pltTile({id:id,st:'on'},s,i,null).replace('<div class="plt','<div data-n="'+i+'" class="plt').replace(/<\/div>$/,
    '<button type="button" class="plt-more" id="plt_more'+i+'" aria-label="'+esc(t('ptile.moreA',{name:pltName(id)}))+'" onclick="pltWmenu('+i+')">'+icon('more',20)+'</button></div>');
  return'<div class="hstrip plt-sets plt-wsets" id="plt_wsets">'+sets.map(x=>'<button type="button" aria-pressed="'+(x===cur)+'" data-set="'+x+'" onclick="pltWset(\''+x+'\')">'+pltMini(PLF_SETS[x].length,out)+'<b>'+esc(pltT('ptile.set.'+x))+'</b></button>').join('')+pltOwnChip(cur)+'</div>'+
    '<div class="plt-cnt plt-wcnt" role="group" aria-label="'+esc(t('ptile.count'))+'"><span>'+esc(t('ptile.count'))+'</span>'+[2,4,6,8,10].map(x=>'<button type="button" data-cn="'+x+'" aria-pressed="'+(x===L.n)+'" onclick="pltWn('+x+')">'+x+'</button>').join('')+'</div>'+
    '<div class="plts plt-wig'+(ids.length>6?' many':'')+'" aria-label="'+esc(t('ptile.wigTip'))+'">'+ids.map(tile).join('')+'</div>';
}
function pltWset(x){if(plfUse(pltWk(),'main',x)){haptic('tap');render()}}
function pltWn(n){if(plfSize(pltWk(),'main',+n)){haptic('tap');render()}}
const pltWk=()=>{const r=smoRun();return r&&r.c?r.c.k:''};
/* The ⋯ of a tile: the figures there are, by group, each with what it says now; the bin under them. One popup, no typing. */
function pltWmenu(i,g){
  const r=smoRun(); if(!r||!r.c)return; const k=r.c.k, L=plfLayout(k,'main'), id=L.ids[i]; if(!id)return;
  const s=pltSrc(r,null), groups=pltGroups(k), favs=plfFavs(); g=g||(PLTWM&&PLTWM.i===i&&PLTWM.g)||(groups.indexOf(plfDef(id).g)>=0?plfDef(id).g:groups[0]); PLTWM={i:i,g:g};
  const list=g==='fav'?favs:PLF_LIST.filter(f=>f.g===g&&pltHere(f,k)).map(f=>f.id);
  sheet('<h3>'+esc(pltName(id))+'</h3><div class="hstrip plt-gs">'+uiChips((favs.length?[['fav',t('ptile.favs')]]:[]).concat(groups.map(x=>[x,pltT('ptile.g.'+x)])),g,'pltWg')+'</div>'+
    '<div class="plt-rows plt-wrows">'+list.map(x=>pltRow(x,id,s,'pltWput',g==='fav')).join('')+'</div>'+
    (L.n>1?'<div class="plt-rows">'+uiRow({raw:true,pic:uiPic('trash'),label:esc(t('ptile.remove')),onclick:'pltWdel('+i+')',attr:'id="plt_wdel"'})+'</div>':''));
}
function pltWg(g){if(PLTWM)pltWmenu(PLTWM.i,g)}
function pltWput(id){const m=PLTWM;if(!m)return;closeSheet();if(plfPut(pltWk(),'main',m.i,id)){haptic('tap');render()}}
/* Taken away, it goes to the end of the list, out of sight, and one tile fewer is shown. */
function pltWdel(i){const k=pltWk(), L=plfLayout(k,'main');closeSheet();if(L.n<2)return;if(i!==L.n-1)plfMove(k,'main',i,L.n-1);if(plfSize(k,'main',L.n-1)){haptic('heavy');render()}}
/* Held: half a second on a tile of the ride without moving more than a finger's width. Dragged in the wiggle: any part of a tile but
   its ⋯, the tile under the finger following it frame by frame, the place it is dropped on taking it. */
let PLTW=null;
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('pointerdown',function(e){
    const w=e.target.closest&&e.target.closest('.plt-wig .plt[data-n]');
    if(w&&!e.target.closest('.plt-more')){PLTW={drag:1,n:+w.dataset.n,el:w,x:e.clientX,y:e.clientY,id:e.pointerId,go:false};return}
    const h=e.target.closest&&e.target.closest('.plr-free[data-page="main"] :is(.plt,.plt-hero)');
    if(!h||PLTWIG||h.classList.contains('plt-ask'))return;
    PLTW={hold:setTimeout(function(){PLTW=null;pltWig(true)},500),x:e.clientX,y:e.clientY,id:e.pointerId};
  });
  document.addEventListener('pointermove',function(e){
    const d=PLTW; if(!d||e.pointerId!==d.id)return; const dx=e.clientX-d.x, dy=e.clientY-d.y;
    if(d.hold){if(Math.abs(dx)+Math.abs(dy)>10){clearTimeout(d.hold);PLTW=null}return}
    if(!d.go){if(Math.abs(dx)+Math.abs(dy)<6)return;d.go=true;d.el.classList.add('drag');haptic('tap')}
    e.preventDefault(); d.dx=dx; d.dy=dy; d.cx=e.clientX; d.cy=e.clientY;
    if(!d.raf)d.raf=requestAnimationFrame(function(){d.raf=0;d.el.style.transform='translate3d('+d.dx+'px,'+d.dy+'px,0) scale(1.04)';
      const x=document.elementFromPoint(d.cx,d.cy), to=x&&x.closest('.plt-wig .plt[data-n]');
      document.querySelectorAll('.plt-wig .plt.drop').forEach(y=>{if(y!==to)y.classList.remove('drop')}); if(to&&to!==d.el&&!to.classList.contains('drop')){to.classList.add('drop');haptic('tap')}});
  },{passive:false});
  const end=function(e){
    const d=PLTW; if(!d||e.pointerId!==d.id)return; PLTW=null; if(d.hold){clearTimeout(d.hold);return}
    if(d.raf)cancelAnimationFrame(d.raf); const to=e.type==='pointerup'&&d.go&&document.querySelector('.plt-wig .plt.drop');
    d.el.style.transform='';d.el.classList.remove('drag');document.querySelectorAll('.plt-wig .plt.drop').forEach(y=>y.classList.remove('drop'));
    if(to&&plfMove(pltWk(),'main',d.n,+to.dataset.n)){haptic('tap');render()}
  };
  document.addEventListener('pointerup',end); document.addEventListener('pointercancel',end);
  document.addEventListener('contextmenu',function(e){if(e.target.closest&&e.target.closest('.plr-free :is(.plt,.plt-hero),.plt-wig'))e.preventDefault()});
}
/* A lap is heard and felt its own way, whether it was tapped or a kilometre ended it (Ivan, 29 Dec: «звук на колах … своя
   вібрація»): three notes up, three short buzzes. */
function pltLapSay(){
  haptic('lap');
  try{if(sndChoice('rest')==='none')return;const a=sndCtx();if(!a||a.state!=='running')return;
    [784,988,1175].forEach((f,i)=>sndTone(a,f,0.14,a.currentTime+i*0.12,null,0.2))}catch(e){}
}
function viewFree(r){
  const s=pltSrc(r,null), d=cardioDef(r.c.k), pages=pltPages(r,null,s), page=pltPage(r,pages), l=snowTiles(plfTiles(r.c.k,'main',s,pltCan(r)),s), snow=snowOn(r);
  const wig=page==='main'&&pltWigOn(r); if(!wig)PLTWIG=false;
  const h=l[0], g=h&&h.st==='on'?pltFig(h.id,s):{n:'',u:'',sub:t('ptile.noSignal'),at:''};
  const rt=pltMapOn(r), mapMain=rt&&!snow?'<div class="plt-mapc">'+pltMapHtml(r,{compact:true})+'</div>'+pltGrid(l,s,null,0)+pltNoteGps(r):'';
  const main=mapMain?mapMain:h?'<div class="plt-hero"><div class="plt-top"><span>'+esc(pltName(h.id))+(g.u?', <span id="plt_hu">'+esc(g.u)+'</span>':'')+'</span><span id="plt_hs">'+esc(pltBeside(h.id,s,g))+'</span></div><b class="plt-huge num'+pltHuge(g.n)+'" id="plt_hv" data-id="'+h.id+'">'+esc(g.n||'—')+'</b></div>'+pltGrid(l.slice(1),s,null,1)+pltNoteGps(r):'';
  return uiScreen({compact:true,title:wig?t('ptile.tiles'):page==='laps'?t(snow?'ptile.g.snow':'ptile.p.laps'):d.k==='ride'?t('ptile.free'):cardioName(d.k),under:r.tp||wig?'':pltState(r),
    right:wig?'<span'+sportAttr(d.fam)+'><button type="button" class="plt-hb go" id="plt_wdone" onclick="pltWig(false)">'+esc(t('ptile.done'))+'</button></span>':vcmdBtn('sport')+pltLockBtn(r)+pltOpenBtn(r,page==='big'?'big':'main'),
    body:sportIn(d.fam,'<div class="k-stack plr plr-free'+(r.tp?' plr-tp':'')+'" data-key="'+pltKey(l)+'" data-page="'+page+'">'+(wig?'':pltPause(r)+pltTurnBox(r))+
      (page==='main'&&snow&&!wig?snowHead(s):'')+(wig?pltWigBody(r,s,d.k,d):page==='map'?'<div class="plt-mapp">'+pltMapHtml(r,{})+'</div>':page==='laps'?snow?snowRunsPage(s):pltLapsPage(s):page==='hr'?pltHrPage(s,r,null):page==='extra'?PLT_EXTRA.html(r,null,s):page==='big'?pltBigPage(r,null,s):main+(snow?snowSayRow(s):''))+(wig?'':pltDots(pages,page))+'</div>')+
      (ST.draft?uiList([uiRow({raw:true,pic:sportPic('gym'),label:esc(t('cardio.toWorkout')),chev:true,onclick:'openLog()',attr:'id="cd_gym"'})]):''),
    bar:snow?snowBar(r,d):r.tp?cardioRunBar(r,d,true):pltBtn('plLap',uiBtn(t('ptile.lapGo'),'pltLap()','grow primary cd-go',sportAttr(d.fam)+' id="plt_lap"'))+pltBtn('pause',uiBtn(t('cardio.pause'),'cardioTurn()','grow',' id="cd_pause"'))});
}
const pltOpenBtn=(r,page)=>'<button type="button" class="iconbtn plain" id="plt_open" aria-label="'+esc(t('ptile.open'))+'" onclick="pltEdit(\''+r.c.k+'\',\''+page+'\')">'+icon('sliders',22)+'</button>';
/* The app's own button with a picture before its word. */
const pltBtn=(ic,b)=>b.replace('>','>'+icon(ic,22).replace('<svg','<svg class="plt-bi"')+' ');
const pltLockBtn=r=>!gpsOut(r.c.k)?'':'<button type="button" class="iconbtn plain" id="plt_lock" aria-label="'+esc(t('ptile.lock'))+'" onclick="pltLockSet(true)">'+icon('lock',20)+'</button>';
/* One line that says whether everything that should measure does. Its place is kept when there is nothing to say. */
function pltStateOf(r){
  const l=trnLink()?trnStatus().filter(x=>x.st!=='away'||x.kinds&&trnRiding()):[], g=gpsState(), off=l.filter(x=>x.st==='lost'||x.st==='odd').length;
  if(g==='denied')return['bad',t('ptile.gpsNo')]; if(off)return['bad',t('ptile.sensLost',{n:off})];
  if(g==='wait')return['warn',t('ptile.gpsWait')]; if(l.some(x=>x.st==='seek'||x.st==='mute'))return['warn',t('ptile.sensWait')];
  if(l.some(x=>x.st==='on'))return['ok',t('ptile.sensOk')]; return g==='on'?['ok',t('ptile.gps')]:null;
}
function pltState(r){
  const x=pltStateOf(r); if(!x)return'';
  return'<div class="plt-state" id="plt_state"><i class="trn-l '+x[0]+'" aria-hidden="true"></i><span role="status">'+esc(x[1])+'</span></div>';
}
function pltLap(at){
  const r=smoRun(); if(!r)return; const s=pltSrc(r,null), now=Date.now();
  if(!lapAdd(now,at>0?at:s.live.m))return;
  PLTSEEN=now; pltLapSay();
  if(document.querySelector('.plr-free'))at>0?renderBg():render();
}

/* ---------- the tiles of a workout with steps ---------- */
/* {tiles, page, pages, dots} for the player, or null where nothing is measured: then it keeps its words of effort. */
function pltPlay(r,o){
  const s=pltSrc(r,o); if(o.pos.end||!pltOn(r,s))return null;
  const l=plfTiles(r.c.k,'main',s,pltCan(r)), pages=pltPages(r,o,s), page=pltPage(r,pages);
  /* the effort stays in words until power or pulse says it in figures */
  return{key:pltKey(l),page:page,words:plfHas('w',s)!=='on'&&plfHas('hr',s)!=='on',html:page==='hr'?pltHrPage(s,r,o):page==='extra'?PLT_EXTRA.html(r,o,s):page==='big'?pltBigPage(r,o,s):pltGrid(l,s),dots:pltDots(pages,page)};
}

/* ---------- between draws ---------- */
function pltPut(id,v){const e=document.getElementById(id);if(e&&e.textContent!==v)e.textContent=v}
/* The numbers of whatever page is on the screen. Tiles that changed what they are (a sensor lost or found) ask for a new drawing. */
/* A figure never leaves its tile (Ivan, 29 Dec: «будь-який текст, будь-які цифри … не має виходити за межі своїх шейпів»): drawn
   at its own size first, it steps down two pixels at a time until it fits; the unit follows it down. The big figures of the
   main page keep their own rules. */
function pltFit(root){
  /* while the tiles wiggle a name makes room for ⋯ and becomes smaller rather than lose its end */
  (root||document).querySelectorAll('.plt-wig .plt-l>span').forEach(function(n){n.style.fontSize='';let fs=parseFloat(getComputedStyle(n).fontSize);while(n.scrollWidth>n.clientWidth+.5&&fs>11){fs-=1;n.style.fontSize=fs+'px'}});
  (root||document).querySelectorAll('.plt .plt-v,.plt .plt-no').forEach(function(v){
    if(v.closest('.plr[data-page="main"]')&&!v.closest('.plts'))return;
    const b=v.tagName==='B'||v.classList.contains('plt-no')?v:v.querySelector('b'), u=v.querySelector&&v.querySelector('small'); if(!b)return;
    b.style.fontSize='';if(b.dataset.mw!=null){b.style.minWidth=b.dataset.mw;delete b.dataset.mw}if(u)u.style.fontSize='';
    const over=()=>v.scrollWidth>v.clientWidth+.5; if(!v.clientWidth||!over())return;
    if(b.style.minWidth){b.dataset.mw=b.style.minWidth;b.style.minWidth='0'}
    let fs=parseFloat(getComputedStyle(b).fontSize), us=u?parseFloat(getComputedStyle(u).fontSize):0;
    while(over()&&fs>12){fs-=2;b.style.fontSize=fs+'px';if(u&&us>11&&us>fs*.45){us=Math.max(11,Math.round(fs*.45));u.style.fontSize=us+'px'}}
  });
}
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('resize',function(){try{pltFit()}catch(e){}});
function pltDraw(){
  const box=document.querySelector('.plr[data-key],.ptiles[data-k]'), r=smoRun(); if(!box||!r||!r.c||r.t1)return;
  const o=plrNow(), s=pltSrc(r,o), pages=pltPages(r,o,s), dots=document.querySelectorAll('.plt-dots button').length, edit=box.classList.contains('ptiles');
  if(r.tp)pltPut('plt_pzm',fmtClock(pltPzSec(r)));
  if(!edit&&(box.dataset.key!==pltKey(snowTiles(plfTiles(r.c.k,'main',s,pltCan(r)),s))||(pages.length>1?pages.length:0)!==dots))return void renderBg();
  document.querySelectorAll('[data-plt][data-st="on"]').forEach(function(e){
    const i=e.id.slice(4), g=pltFig(e.dataset.plt,s), v=document.getElementById('plt_v'+i); if(!v)return;
    const was=v.textContent+'|'+v.parentNode.className;pltPut('plt_v'+i,g.n||'—');pltPut('plt_u'+i,g.u);pltPut('plt_s'+i,g.sub); v.parentNode.className='plt-v'+pltLong(g.n);
    if(was!==v.textContent+'|'+v.parentNode.className)pltFit(e);
    if(e.dataset.at!==g.at){e.dataset.at=g.at;document.getElementById('plt_m'+i).innerHTML=pltMark(g.at)}
    const z=document.getElementById('plt_z'+i); if(z.dataset.z!==String(g.z)){z.dataset.z=g.z;z.innerHTML=g.z?pltPips(g.z):''}
  });
  if(!edit)snowDraw(s);
  if(box.dataset.page==='extra'&&PLT_EXTRA&&PLT_EXTRA.draw)PLT_EXTRA.draw(r,o,s);
  const x=pltStateOf(r), st=document.getElementById('plt_state'); if(st&&x)pltStatePut(st,r,x);else if(!edit&&!!st!==!!x)return void renderBg();
  const h=document.getElementById('plt_hv'); if(h){const g=pltFig(h.dataset.id,s);pltPutH('plt_hv',g.n||'—');pltPut('plt_hs',g.n?pltBeside(h.dataset.id,s,g):t('ptile.noSignal'))}
  if(document.getElementById('plt_h_hr')){
    const v=plfVal('hr',s), m=hrOn(s.date).max, z=plfZones(s), top=Math.max(60,z.reduce((a,b)=>a+b,0)), on=v.v!=null;
    pltPut('plt_h_hr',on?fmtNum(Math.round(v.v)):'—'); pltPut('plt_h_z',on?t('ptile.zoneName',{n:v.z,name:t(PLT_ZN[v.z])}):t('ptile.noSignal')); pltPut('plt_h_p',on?t('ptile.ofMax',{n:Math.round(v.v/m*100)}):t('ptile.again'));
    z.forEach((n,i)=>{pltPut('plt_zt'+(i+1),fmtClock(n));const b=document.getElementById('plt_zb'+(i+1));b.style.width=(n/top*100).toFixed(1)+'%';b.closest('.plt-zl').dataset.on=on&&v.z===i+1});
    ['hrAvg','hrMax','tAll'].forEach(id=>pltPut('plt_h_'+id,pltFig(id,s).n||'—'));
  }
  if(document.getElementById('plt_l_lapT'))pltPutH('plt_l_lapT',pltFig('lapT',s).n||'—');
  if(document.getElementById('plt_l_distLap'))['distLap','spdLap','paceLap','hrLap'].forEach(id=>pltPut('plt_l_'+id,pltFig(id,s).n||'—'));
  document.querySelectorAll('.plt-bigs>[data-plt]').forEach(function(e){const i=e.id.slice(5),g=pltFig(e.dataset.plt,s);if(e.dataset.at!==g.at){e.dataset.at=g.at;document.getElementById('plt_bm'+i).innerHTML=pltMark(g.at)}pltPutH('plt_bv'+i,g.n||'—');pltPut('plt_bs'+i,g.n?g.sub:t('ptile.noSignal'))});
  if(o&&document.getElementById('plt_bt')){const w=plrWords(o);pltPutH('plt_bt',w.pl_big);pltPut('plt_bn',w.pl_name);pltPut('plt_br',w.pl_round)}
}
/* Other words under the title are another width: the line is replaced and fades in where it stands, instead of its light and words sliding aside. */
function pltStatePut(st,r,x){
  if(st.lastChild.textContent===x[1]){st.firstChild.className='trn-l '+x[0];return}
  st.outerHTML=pltState(r); document.getElementById('plt_state').classList.add('new');
}

/* ---------- while it runs: the pause at a stop, laps by distance, the dark ---------- */
const pltAutoOn=k=>pltMoves(k)&&viewOf('ride.auto.'+plfKey(k),k==='ride'?'1':'0')==='1';
const pltLapKm=k=>pltMoves(k)?+viewOf('ride.lapkm.'+plfKey(k),0)||0:0;
let PLTSEEN=0, PLTSTEP='', PLTLOCK=false;
const pltEditing=()=>{const x=NAV.length&&NAV[NAV.length-1];return!!x&&(x.screen==='ptiles'||x.screen==='pset'||x.screen==='search'&&(x.params||{}).id==='ptile')};
function pltBeat(){
  const r=smoRun(), now=Date.now(); if(!r||!r.c||r.t1){PLTLOCK=false;pltDark(false);if(typeof rideLiveEnd==='function')rideLiveEnd();return}
  pltLiveBeat(r);
  const o=plrNow(now), step=o?o.pos.i+(o.pos.end?'e':''):''; if(step!==PLTSTEP){PLTSTEP=step;PLTSEEN=now}
  if(pltAutoOn(r.c.k)&&!(swimIs(r)&&r.c.plan)){        // at the wall a planned swim rests by its own clock
    const live=gpsJoin(trnNowLive(),gpsLive(now)), x=gpsAuto(GPSM.S,r,live.kmh,now);
    if(x==='pause'&&gpsAutoPause(GPSM.S.since)||x==='go'&&cardioGo(now)){PLTSEEN=now;pltPauseSay(x==='pause');if(document.querySelector('.plr'))renderBg();return}
  }
  if(pltRoute(r)&&typeof rideTurn==='function'){
    const w=GPSM.G&&GPSM.G.win, f=w&&w[w.length-1], x=f?rideTurn({lat:f.lat,lon:f.lon,acc:f.acc}):null;
    if(pltTurnKey(x)!==pltTurnKey(PLTTURN)){const had=!!PLTTURN;PLTTURN=x;const b=document.getElementById('plt_turn');
      if(b)b.innerHTML=x?rideBanner(x):''}
  }
  if(snowOn(r))snowBeat(r,pltSrc(r,null));
  if(!o){const m=pltLapKm(r.c.k)&&lapDue(r,pltSrc(r,null).live.m,pltLapKm(r.c.k));if(m)pltLap(m)}
  pltDark(!!document.querySelector('.plr')&&plfScreenNow(r.c.k,PLTSEEN,now).dim);
  pltDraw();
}
/* Each fix of an outdoor ride goes to the live map's line; the first one brings the map onto the page, a new point turns it. */
function pltLiveBeat(r){
  if(typeof rideLiveFix!=='function'||!gpsOut(r.c.k)||snowOn(r)||swimIs(r))return;
  const w=GPSM.G&&GPSM.G.win, f=w&&w[w.length-1]; if(!f)return;
  const had=pltLiveOn(r), n=RL&&RL.key===r.t0?RL.n:0; rideLiveFix(r.t0,{lat:f.lat,lon:f.lon,acc:f.acc});
  if(!had&&pltLiveOn(r)&&document.querySelector('.plr'))renderBg();
  else if(RL&&RL.n!==n&&document.querySelector('.plr :is(.plt-mapc,.plt-mapp) .rlv-map'))try{rideLiveDraw()}catch(e){}
}
/* The page cannot turn the light of the phone down, so it covers itself in black, the time shining through faintly. The touch that
   wakes it does nothing else. */
function pltDark(on){document.documentElement.classList.toggle('plr-dark',!!on)}
function pltLockSet(on){PLTLOCK=!!on;haptic(on?'tap':'success');render()}
/* Held for most of a second, or Enter on a keyboard. */
let PLTHOLD=0;
function pltHold(on){clearTimeout(PLTHOLD);PLTHOLD=on?setTimeout(function(){pltLockSet(false)},800):0}
const pltLockHtml=()=>PLTLOCK?'<div class="plt-lockw"><button type="button" class="k-btn" id="plt_unlock" onpointerdown="pltHold(true)" onpointerup="pltHold(false)" onpointercancel="pltHold(false)" onkeydown="if(event.key===\'Enter\')pltLockSet(false)">'+icon('lock',18)+' '+esc(t('ptile.unlock'))+'</button></div>':'';
function pltMount(){
  gpsKeep();                                            // off with the session, not a second after it
  const old=document.querySelector('.plt-lockw'), on=PLTLOCK&&document.querySelector('.plr'); if(old)old.remove();
  if(on)document.body.insertAdjacentHTML('beforeend',pltLockHtml());
  if(!document.querySelector('.plr'))pltDark(false);
  if(document.querySelector('.plr :is(.plt-mapc,.plt-mapp) .rlv-map'))try{rideLiveDraw()}catch(e){}
  else if(document.querySelector('.plr :is(.plt-mapc,.plt-mapp)')&&typeof rideMapDraw==='function')try{rideMapDraw()}catch(e){}
  const on1=document.querySelector('#view .plt-gs .k-chip.on'), box=on1&&on1.closest('.plt-gs'); if(box)box.scrollLeft+=on1.getBoundingClientRect().left-box.getBoundingClientRect().left-24;   // the group chosen is in sight
}
if(typeof setInterval==='function')setInterval(function(){if(typeof document!=='undefined'&&!document.hidden)pltBeat()},500);
if(typeof document!=='undefined'&&document.addEventListener){
  ['touchstart','mousedown','click'].forEach(e=>document.addEventListener(e,function(v){
    PLTSEEN=Date.now(); if(!document.documentElement.classList.contains('plr-dark'))return;
    v.stopPropagation(); if(e==='click'||e==='touchstart')v.preventDefault(); if(e!=='mousedown')pltDark(false);
  },{capture:true,passive:false}));
  /* A page is turned by a swipe. Not from the left edge, where the finger means Back, and not where the shape of a workout scrolls. */
  let from=null;
  document.addEventListener('touchstart',function(e){const p=e.touches&&e.touches[0];from=p&&e.touches.length===1&&p.clientX>28&&document.querySelector('.plr .plt-dots')&&!document.querySelector('#scrim.on')&&!e.target.closest('.k-bar')?[p.clientX,p.clientY]:null},{passive:true});
  document.addEventListener('touchend',function(e){
    const p=from&&e.changedTouches&&e.changedTouches[0]; if(!p){from=null;return} const dx=p.clientX-from[0], dy=p.clientY-from[1]; from=null; if(Math.abs(dx)<60||Math.abs(dy)>Math.abs(dx)/2)return;
    const l=[...document.querySelectorAll('.plt-dots button')], i=l.findIndex(b=>b.getAttribute('aria-pressed')==='true')+(dx<0?1:-1); if(l[i])pltGo(l[i].dataset.page);
  },{passive:true});
}

/* ---------- the screen 'ptiles' ---------- */
const pltTop=()=>{const x=NAV.length&&NAV[NAV.length-1];return x&&(x.screen==='ptiles'||x.screen==='pset')?x.params:{}};
const pltK=()=>{const r=smoRun(),p=pltTop();return p.k||r&&r.c&&r.c.k||'bike'}, pltPg=()=>pltTop().page==='big'?'big':'main';
const PLT_GROUPS=['snow','speed','pace','dist','time','hr','power','effort','cad','climb','lap','step','phone'];
/* Pace belongs to feet and water, watts to the bike; the rest to everybody. Outdoors only: the climb and the GPS. */
/* On snow the way and the climb are the lifts', and a lap is a run. */
const PLT_SNOW=['snow','speed','time','hr','effort','climb','phone'], pltHere=(f,k)=>!(plfSport(k)==='snow'&&/^(up|upLap|upRate|wThr|tLeft|tEnd)$/.test(f.id));
const pltGroups=k=>{const m=plfSport(k);return PLT_GROUPS.filter(g=>m==='snow'?PLT_SNOW.indexOf(g)>=0&&(gpsCan()||g!=='snow'&&g!=='climb'):g==='snow'?false:g==='pace'?m!=='bike':g==='speed'?m!=='swim':g==='power'?m==='bike'||m==='other':g==='climb'?gpsOut(k)&&gpsCan():true)};
/* What only the phone's GPS can say is offered while it may be read. */
const pltOffers=f=>gpsCan()||!/^(acc|gap|set|alt|up|down|grade|snow)$/.test(f.from);
/* Speed comes from GPS or a sensor: with neither there is no stop to see and no kilometre to count. */
const pltMoves=k=>gpsOut(k)&&plfSport(k)!=='snow'&&(gpsCan()||!!trnLink());
function pltPick(i){if(PLTDRAG)return;const p=pltTop();p.i=i;p.g='';haptic('tap');render()}
function pltGroup(g){pltTop().g=g;haptic('tap');render()}
function pltChoose(id){plfPut(pltK(),pltPg(),pltTop().i||0,id);haptic('tap');render()}
function pltN(n){if(plfSize(pltK(),pltPg(),+n)){const p=pltTop();if(p.i>=+n)p.i=0;haptic('tap');render()}}
function pltMoveTo(i,to){const p=pltTop();if(plfMove(pltK(),pltPg(),i,to)){p.i=to;haptic('tap');render()}}
/* A ready set chosen during a ride puts the ride in front again at once, to see it (Ivan, 29 Dec: «логічніше, щоб воно відразу викидало
   мене на екран заїзду»): no Back after Back and no Done. */
function pltSet(set){const k=pltK();if(plfUse(k,'main',set)){haptic('success');if(pltRunOf(k))while(pltEditing())back();render()}}
function pltBack(){plfReset(pltK(),pltPg());pltTop().i=0;haptic('tap');render()}
function pltFavTap(id){plfFav(id);haptic('tap');render()}
function pltScr(v){plfScreenSet(pltK(),v);haptic('tap');render()}
function pltAuto(v){viewSet('ride.auto.'+plfKey(pltK()),v);haptic('tap');render()}
function pltLapBy(v){viewSet('ride.lapkm.'+plfKey(pltK()),+v);haptic('tap');render()}
function gpsSet(v){viewSet('ride.gps',v);haptic('tap');render()}
/* The tiles as they stood when the screen was opened, to come back to in one tap. */
const pltKept=(k,page)=>String(((ST.settings||{}).tiles||{})[plfKey(k,page)]||'');
function pltEdit(k,page){page=page==='big'?'big':'main';go('ptiles',{k:k,page:page,was:pltKept(k,page)})}
function pltAsWas(){const p=pltTop();plfKeep(plfKey(pltK(),pltPg()),p.was||'');p.i=0;haptic('tap');render()}
/* A figure to choose. In its own group the time it is over is name enough; everywhere else its name comes first. */
const pltCap=x=>x.charAt(0).toUpperCase()+x.slice(1);
function pltRow(id,cur,s,act,full){
  const g=s?pltFig(id,s):{n:'',u:''}, two=pltWin(plfDef(id)), short=two&&!full;
  return uiRow({raw:true,label:esc(short?pltCap(pltSaysOf(id)):pltName(id)),sub:short?'':esc(pltSaysOf(id)),end:(id===cur?'<span class="plt-ck">'+icon('check',20)+'</span>':'')+(g.n?'<span class="plt-val num">'+esc(g.n)+(g.u?' <small>'+esc(g.u)+'</small>':'')+'</span>':''),
    onclick:act+"('"+id+"')",attr:'data-fid="'+id+'"'+(id===cur?' aria-current="true"':'')});
}
const pltRunOf=k=>{const r=smoRun();return r&&r.c&&!r.t1&&r.c.k===k?r:null};
const pltPauseBar=run=>run?pltBtn(run.tp?'play':'pause',uiBtn(t(run.tp?'cardio.go':'cardio.pause'),'cardioTurn()','grow',' id="cd_pause"')):'';
function viewPtiles(){
  const p=pltTop(), k=pltK(), pg=pltPg(), run=pltRunOf(k), o=run?plrNow():null, s=run?pltSrc(run,o):null, L=plfLayout(k,pg), ids=L.ids.slice(0,L.n), i=Math.min(p.i||0,L.n-1), id=ids[i],
    groups=pltGroups(k), favs=plfFavs(), g=p.g||(groups.indexOf(plfDef(id).g)>=0?plfDef(id).g:groups[0]), list=g==='fav'?favs:PLF_LIST.filter(f=>f.g===g&&pltHere(f,k)).map(f=>f.id), was=p.was||'';
  const n=pg==='big'?[1,2,3]:[2,4,6,8], ns=n.indexOf(L.n)>=0?n:n.concat(L.n).sort((a,b)=>a-b), w=o&&!o.pos.end?plrWords(o):null, gr=w&&o.x.src==='stw'?calGraph(o.x,56):'', m=w?plrMark(o).toFixed(2)+'%':'';
  const btn=(l,on,to,bid,ml)=>'<button type="button" class="iconbtn" id="'+bid+'" aria-label="'+esc(t(l))+'"'+(on?'':' disabled')+(ml?' data-ml':'')+' onclick="pltMoveTo('+i+','+to+')">'+icon('fwd',20)+'</button>';
  return uiScreen({compact:true,title:t(pg==='big'?'ptile.p.big':'ptile.tiles'),left:'<button type="button" class="plt-hb" id="plt_was" onclick="pltAsWas()"'+(pltKept(k,pg)===was?' disabled':'')+'>'+esc(t('ptile.asWas'))+'</button>',
    right:'<span'+sportAttr(cardioDef(k).fam)+'><button type="button" class="plt-hb go" id="plt_done" data-back onclick="navBack()">'+esc(t('ptile.done'))+'</button></span>',
    body:sportIn(cardioDef(k).fam,'<div class="k-stack ptiles" data-k="'+k+'">'+
      (gr?'<div class="plr-g plt-dim" aria-hidden="true">'+gr+'<em id="pl_done" style="width:'+m+'"></em><i id="pl_mark" style="left:'+m+'"></i></div>':'')+
      (w?'<div><div class="plr-n"><b id="pl_name">'+esc(w.pl_name)+'</b><span id="pl_round">'+esc(w.pl_round)+'</span></div><b class="plr-big'+(w.pl_big.length>5?' long':'')+'" id="pl_big">'+esc(w.pl_big)+'</b></div>':'')+
      '<div class="plt-cnt" role="group" aria-label="'+esc(t('ptile.count'))+'"><span>'+esc(t('ptile.count'))+'</span>'+ns.map(x=>'<button type="button" data-cn="'+x+'" aria-pressed="'+(x===L.n)+'" onclick="pltN('+x+')">'+x+'</button>').join('')+'</div>'+
      pltGrid(ids.map(x=>({id:x,st:s&&plfHasOf(x,s)!=='on'?'off':'on'})),s,i)+
      '<div class="plt-sh"><div class="hstrip plt-gs">'+uiChips((favs.length?[['fav',t('ptile.favs')]]:[]).concat(groups.map(x=>[x,pltT('ptile.g.'+x)])),g,'pltGroup')+'</div>'+
        '<div class="plt-rows">'+list.map(x=>pltRow(x,id,s,'pltChoose',g==='fav')).join('')+uiRow({raw:true,pic:uiPic('search'),label:esc(t('ptile.all')),chev:true,onclick:"openSearch('ptile',{})",attr:'id="plt_all"'})+'</div>'+
        '<div class="plr-l"><span>'+esc(t('ptile.pickOne'))+'</span>'+btn('ptile.earlier',i>0,i-1,'plt_left',true)+btn('ptile.later',i<L.n-1,i+1,'plt_right')+
          '<button type="button" class="iconbtn" id="plt_fav" aria-label="'+esc(t('ptile.fav'))+'" aria-pressed="'+(favs.indexOf(id)>=0)+'" onclick="pltFavTap(\''+id+'\')">'+icon('heart',20)+'</button></div>'+
        '<div class="plt-rows">'+uiRow({raw:true,pic:uiPic('sliders'),label:esc(t(gpsOut(k)&&gpsCan()?'ptile.set2':'ptile.set2in')),chev:true,onclick:"go('pset',{k:'"+k+"'})",attr:'id="plt_set2"'})+'</div>'+
        (L.own?uiBtn(t('ptile.reset'),'pltBack()','',' id="plt_reset"'):'')+'</div></div>'),bar:pltPauseBar(run)});
}
/* A tile dragged by its head to the place of another; from anywhere else the page scrolls. */
let PLTDRAG=null, PLTGRAB=null;
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('pointerdown',function(e){const h=e.target.closest&&e.target.closest('.ptiles .plt[data-n] .plt-l');PLTGRAB=h?{n:+h.closest('.plt[data-n]').dataset.n,x:e.clientX,y:e.clientY,el:h.closest('.plt[data-n]'),id:e.pointerId}:null});
  document.addEventListener('pointermove',function(e){
    const d=PLTGRAB; if(!d||e.pointerId!==d.id)return; const dx=e.clientX-d.x, dy=e.clientY-d.y;
    if(!PLTDRAG){if(Math.abs(dx)+Math.abs(dy)<8)return;PLTDRAG=d;d.el.classList.add('drag');haptic('tap')}
    d.el.style.transform='translate('+dx+'px,'+dy+'px)';
    const x=document.elementFromPoint(e.clientX,e.clientY), to=x&&x.closest('.ptiles .plt[data-n]'); document.querySelectorAll('.plt.drop').forEach(y=>y.classList.remove('drop')); if(to&&to!==d.el)to.classList.add('drop');
  });
  const end=function(e){
    const d=PLTDRAG; PLTGRAB=null; if(!d)return; d.el.style.transform='';d.el.classList.remove('drag');
    const to=e.type==='pointerup'&&document.querySelector('.plt.drop'); if(to)to.classList.remove('drop');
    setTimeout(function(){PLTDRAG=null},0); if(to)pltMoveTo(d.n,+to.dataset.n);
  };
  document.addEventListener('pointerup',end); document.addEventListener('pointercancel',end);
}

/* ---------- the screen 'pset' ---------- */
/* The ready sets of a kind: its own two or three first, then the others that suit it; snow has its own. */
const PLT_ALL=['simple','speed','hills','steps','full'], PLT_FOOT=['easy','tempo','long'];
function pltSetsOf(k){
  const m=plfSport(k), own=PLF_OWN[plfKey(k)]||[], ok=x=>(x!=='hills'||gpsCan())&&(x!=='steps'||m==='bike')&&(m==='run'||PLT_FOOT.indexOf(x)<0);
  if(m==='snow')return['snow','snowAll'];
  return own.concat(PLT_ALL.filter(x=>own.indexOf(x)<0)).filter(ok);
}
/* No ready set is what stands now: it is the person's own, said so after the ready ones. */
const pltOwnChip=cur=>cur?'':'<span class="plt-ownset" aria-current="true"><b>'+esc(t('ptile.ownSet'))+'</b></span>';
const PLT_SCR={on:['ptile.scr_on','ptile.scr_onS'],dim:['ptile.scr_dim','ptile.scr_dimS'],off:['ptile.scr_off','ptile.scr_offWeb']};
/* A small drawing of the set: on a ride without a plan the first figure is the large one. */
const pltMini=(n,hero)=>'<span class="plt-mini" aria-hidden="true">'+(hero?'<i class="x w"></i>':'')+Array.from({length:Math.min(n,6)-(hero?1:0)},(v,i)=>'<i'+(!hero&&i<2?' class="x"':'')+'></i>').join('')+'</span>';
function viewPset(){
  const k=pltK(), d=cardioDef(k), run=pltRunOf(k), L=plfLayout(k), ids=L.ids.slice(0,L.n), scr=plfScreen(k), out=gpsOut(k), sets=pltSetsOf(k), cur=sets.find(x=>PLF_SETS[x].join()===ids.join()), ready=!smoRun()&&NAV.some(x=>x.screen==='cready'), bike=d.mode==='bike';
  const row=(l,sub,on,js,a)=>'<button type="button" class="plt-sc" '+a+' onclick="'+js+'"><span><b>'+esc(l)+'</b><small>'+esc(sub)+'</small></span>'+(on?icon('check',24):'')+'</button>';
  const said=x=>{const f=plfDef(x);return(pltWin(f)&&f.how!=='now'&&f.how!==PLF.NOW?pltName(x)+' ('+pltSaysOf(x)+')':pltName(x)).toLowerCase()};
  return uiScreen({compact:true,title:ready?t(bike?'ptile.beforeRide':'cardio.before'):t('ptile.screen'),body:sportIn(d.fam,'<div class="k-stack pset" data-k="'+k+'">'+
      (pltMoves(k)?uiList([switchRow(t('ptile.auto'),pltAutoOn(k),'pltAuto',{sub:t('ptile.autoSub')}),typeof voiceRow==='function'?voiceRow(k):'',gpsCan()?switchRow(t('ptile.gps'),gpsWanted(),'gpsSet',{sub:t('ptile.gpsSub')}):'',pltExtraCan(k)?switchRow(PLT_EXTRA.name(),pltExtra(k),'pltExtraSet',{sub:PLT_EXTRA.sub?PLT_EXTRA.sub():''}):''].filter(Boolean))+
        '<div class="k-group"><div class="k-sec">'+esc(t('ptile.lapBy'))+'</div>'+uiSeg({id:'plt_lapkm',label:t('ptile.lapBy'),items:[0,1,5,10].map(n=>[String(n),n?t('ptile.lapKm',{n:n}):t('ptile.lapNo')]),cur:String(pltLapKm(k)),act:'pltLapBy({v})',fit:true})+'</div>':'')+
      '<div class="k-group"><div class="k-sec">'+esc(t('ptile.sets'))+'</div><div class="hstrip plt-sets" id="plt_sets">'+sets.map(x=>'<button type="button" aria-pressed="'+(x===cur)+'" data-set="'+x+'" onclick="pltSet(\''+x+'\')">'+pltMini(PLF_SETS[x].length,out)+'<b>'+esc(pltT('ptile.set.'+x))+'</b><small>'+esc(t('ptile.fields',{n:PLF_SETS[x].length}))+'</small></button>').join('')+pltOwnChip(cur)+'</div>'+
        '<p class="sm muted">'+esc(pltCap(ids.map(said).join(', ')))+'</p></div>'+
      '<div class="k-group"><div class="k-sec">'+esc(t('ptile.screen'))+'</div><div class="plt-card" role="radiogroup" aria-label="'+esc(t('ptile.screen'))+'">'+PLF_SCR.map(x=>row(t(PLT_SCR[x][0]),t(x!=='off'?PLT_SCR[x][1]:gpsCan()?storeApp()?'ptile.scr_offApp':'ptile.scr_offWeb':storeApp()?'ptile.scr_offApp0':'ptile.scr_offWeb0'),x===scr,"pltScr('"+x+"')",'role="radio" aria-checked="'+(x===scr)+'" data-scr="'+x+'"')).join('')+'</div></div>'+
      uiList([uiRow({raw:true,pic:uiPic('plSteps'),label:esc(t('ptile.open')),chev:true,onclick:"pltEdit('"+k+"')",attr:'id="plt_edit"'}),uiRow({raw:true,pic:uiPic('heart'),label:esc(t('ptile.sensors')),chev:true,onclick:"go('trn')",attr:'id="plt_trn"'}),typeof liveRunRow==='function'?liveRunRow():''])+(run&&/^(bike|run|swim)$/.test(d.mode)?pltNoteText(run):'')+'</div>'),
    bar:run?pltPauseBar(run):ready?cardioBtn(k,t(bike?'ptile.startRide':'cardio.begin'),'pltStart()','plt_start'):''});
}
/* Start from here is Start of the page before: that one is back on top, then its own start runs. */
function pltStart(){
  while(NAV.length&&NAV[NAV.length-1].screen!=='cready')NAV.pop(); if(!NAV.length)return;
  const p=NAV[NAV.length-1].params||{}; cardioBegin(((p.pick&&p.mode?cardioPicked(p.mode):cardioDef(p.k))||CARDIO[0]).k);
}
/* Every figure: the chosen ones first, then the groups, one open at a time; a search looks through them all (the app's one
   full-screen search). The one tapped takes the place chosen before. */
function pltOpenG(g){viewSet('ptile.open',viewOf('ptile.open','')===g?'':g);haptic('tap');render()}
if(typeof searchDef==='function')searchDef('ptile',{title:()=>t('ptile.all'),placeholder:()=>t('ptile.find'),body:function(q){
  let n=NAV.length-1; while(n>=0&&NAV[n].screen!=='ptiles')n--; const p=n>=0?NAV[n].params:{}, k=p.k||'bike', gs=pltGroups(k), w=q.trim().toLowerCase().split(/\s+/).filter(Boolean), cur=plfLayout(k,p.page).ids[p.i||0], run=pltRunOf(k), s=run?pltSrc(run,plrNow()):null;
  const all=PLF_LIST.filter(f=>gs.indexOf(f.g)>=0&&pltOffers(f)&&pltHere(f,k)), row=f=>pltRow(f.id||f,cur,s,'pltFound',true), wrap=h=>sportIn(cardioDef(k).fam,'<div class="k-stack plt-cat">'+h+'</div>');
  if(w.length){
    const l=all.filter(f=>w.every(x=>(pltName(f.id)+' '+pltSaysOf(f.id)+' '+pltT('ptile.g.'+f.g)).toLowerCase().indexOf(x)>=0));
    return l.length?wrap('<div class="plt-rows">'+l.map(row).join('')+'</div>'):'<p class="sm muted">'+esc(t('ptile.none'))+'</p>';
  }
  const favs=plfFavs(), open=viewOf('ptile.open','');
  return wrap((favs.length?'<div class="k-group"><div class="k-sec">'+esc(t('ptile.favT'))+'</div><div class="plt-rows">'+favs.map(row).join('')+'</div></div>':'')+'<div class="k-group"><div class="k-sec">'+esc(t('ptile.allT'))+'</div><div class="plt-rows">'+
    gs.map(g=>{const l=all.filter(f=>f.g===g), on=open===g;return'<button type="button" class="plt-gh" data-g="'+g+'" aria-expanded="'+on+'" onclick="pltOpenG(\''+g+'\')">'+icon(PLT_IC[g],22)+'<span>'+esc(pltT('ptile.g.'+g))+'</span><i>'+l.length+'</i>'+icon(on?'up':'down',20)+'</button>'+(on?'<div class="plt-in">'+l.map(row).join('')+'</div>':'')}).join('')+'</div></div>');
}});
function pltFound(id){closeSearch();pltChoose(id)}
/* Before the start: one row to the sets, the screen and the tiles. */
const pltReadyRow=d=>uiRow({raw:true,pic:uiPic('sliders'),label:esc(t('ptile.title')),sub:esc(t('ptile.openSub')),chev:true,onclick:"go('pset',{k:'"+d.k+"'})",attr:'id="cd_tiles"'});
