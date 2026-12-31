/* OVERHUMAN — cardio started in the app: what, before the start, the clock, the result (domain/cardio.js).

   Ivan, 27 Dec, of the mock-ups: the start screen with the machines, the check of what is connected, the live screen
   and the result; «у кожного спорту свій колір»: every button and picture here wears its sport's hue (ui/sport-hue.js).
   Screens (app.js): 'cstart' what to start, 'cready' before the start; the session itself is 'srun' (ui/sport-modes.js),
   which hands over here. What the browser cannot do is said as it is: the pulse comes with the watch's sync, or is typed. */

/* The names written out as whole keys, so the strings test sees each one used. */
const CARDIO_NAME={treadmill:'cardio.n.treadmill',bike:'cardio.n.bike',trainer:'cardio.n.trainer',elliptical:'cardio.n.elliptical',stairs:'cardio.n.stairs',row:'cardio.n.row',
  airbike:'cardio.n.airbike',skierg:'cardio.n.skierg',jumprope:'cardio.n.jumprope',run:'cardio.n.run',trail:'cardio.n.trail',ride:'cardio.n.ride',
  walk:'cardio.n.walk',hike:'cardio.n.hike',snowboard:'cardio.n.snowboard',ski:'cardio.n.ski',pool:'cardio.n.pool',openwater:'cardio.n.openwater'};
const CARDIO_GO={treadmill:'cardio.go.treadmill',bike:'cardio.go.bike',trainer:'cardio.go.trainer',elliptical:'cardio.go.elliptical',stairs:'cardio.go.stairs',row:'cardio.go.row',
  airbike:'cardio.go.airbike',skierg:'cardio.go.skierg',run:'cardio.go.run',walk:'cardio.go.walk',pool:'cardio.go.pool'};
const CARDIO_WHERE={gym:'cardio.gym',home:'cardio.home',out:'cardio.out',pool:'cardio.pool'};
const CARDIO_MODE_GO={run:'cardio.startRun',bike:'cardio.startBike',swim:'cardio.startSwim',other:'cardio.startOther'};   // other: every machine and outdoors to choose from (Ivan, 28 Dec)
const cardioName=k=>t(CARDIO_NAME[k]);
/* What each bike is, in a line under its name, where the names alone left the choice unclear (Ivan, 29 Dec: «Ride — це що? І що
   таке exercise bike?»). */
const CARDIO_SUB={ride:'cardio.sub.ride',bike:'cardio.sub.bike',trainer:'cardio.sub.trainer',airbike:'cardio.sub.airbike'};
const cardioSub=k=>CARDIO_SUB[k]?t(CARDIO_SUB[k]):'';
/* The figure on the machine; outdoors the sport's own figure, drawn in its colour already. */
const CARDIO_SPORT_PIC={run:'run',trail:'run',ride:'bike',walk:'walk',hike:'hike',pool:'swim',openwater:'swim',snowboard:'snow',ski:'snow'};
/* Machines cut out small in their sport's own colour (img/eq/cardio-s, 240 px; <k> on the dark ground of the sports' pictures, <k>-l cut out for the light tile): the violet picture turned by
   a filter took its tile with it, greenish under a bike (30 Dec). */
const CARDIO_OWN=['bike','airbike','trainer','treadmill'];
const cardioSrc=k=>{const s=CARDIO_SPORT_PIC[k];if(CARDIO_OWN.indexOf(k)>=0)return['/img/eq/cardio-s/'+k,'/img/eq/cardio-s/'+k+'-l'];return s?['/img/sport/'+s,'/img/sport/light/'+s]:['/img/eq/cardio/'+k,'/img/eq/cardio/'+k+'-l']};
/* Kinds whose own picture is still being drawn: a plain icon stands in, never another thing's picture (Ivan, 29 Dec: the outdoor
   bike shown for the smart trainer «не відповідає дійсності»). Its file goes to img/eq/cardio/<k>.webp and the line goes. */
const CARDIO_NOPIC={};
function cardioImg(k,cls){
  if(k==='snowboard')return'<span class="cd-emo" aria-hidden="true">🏂</span>';      // the figure of snow is a skier
  if(CARDIO_NOPIC[k])return'<span class="cd-emo cd-ic" aria-hidden="true">'+icon(CARDIO_NOPIC[k],40)+'</span>';
  const s=CARDIO_SPORT_PIC[k], src=cardioSrc(k);
  return['dk','lt'].map((x,i)=>'<img class="'+(cls||'sp-img')+' pic-'+x+(s||CARDIO_OWN.indexOf(k)>=0?'':' cd-hue')+'" src="'+src[i]+'.webp" alt="" width="96" height="96" loading="lazy" decoding="async" onerror="this.remove()">').join('');
}
/* The pictures of every kind, asked for once in a quiet moment after the app opens and only in the theme that is on, so the list
   opens with them. They came only when the list was opened, and again after every new version (Ivan, 28 Dec: «дуже довго
   грузиться, підгружає фотографії»); sw.js now keeps them. */
let CDPICS=null;
function cardioPicsAhead(){
  if(CDPICS)return; CDPICS=[];                          // held, or the browser lets them go and asks the server again
  setTimeout(function(){
    if((navigator.connection||{}).saveData)return;
    const lt=getComputedStyle(document.documentElement).getPropertyValue('--pic-dk').trim()==='none', src=new Set();
    CARDIO.forEach(c=>{const s=cardioSrc(c.k);src.add(s[lt?1:0]+'.webp')});
    src.forEach(u=>{const i=new Image();i.decoding='async';i.src=u;CDPICS.push(i)});
  },1500);
}
const cardioFig=k=>'<span class="cd-fig"'+sportAttr(cardioDef(k).fam)+' aria-hidden="true">'+cardioImg(k,'cd-img')+'</span>';
const cardioHead=(k,sub)=>'<div class="cd-head">'+cardioFig(k)+'<div><b>'+esc(cardioName(k))+'</b><span class="sm muted">'+esc(sub)+'</span></div></div>';
const cardioBtn=(k,label,fn,id)=>uiBtn(label,fn,'primary grow cd-go',sportAttr(cardioDef(k).fam)+' id="'+id+'"');

/* ---------- the ways in ---------- */
/* o: {mode} from a sport's page, {k, draft, ex} from a set of the open workout, {} from anywhere. A session that is
   running is opened, never started over. */
function cardioOpen(o){
  if(smoRun()){openRun();return}
  o=o||{}; const one=o.mode?cardioOf(o.mode):[];
  if(o.k||one.length===1)go('cready',Object.assign({},o,{k:o.k||one[0].k}));
  /* A sport's Start goes straight to the start, with the kind last chosen there (outdoors at first), as Strava and Apple's Workout do;
     the kind is changed on that same screen (store screens, 28 Dec). The pick list stays one tap away. */
  else if(one.length>1)go('cready',Object.assign({},o,{k:cardioPicked(o.mode).k,pick:1}));
  else if(o.plan&&!o.k&&!plrCan(calGet(o.plan)))go('calItem',{id:o.plan});
  else go('cstart',Object.assign(o.mode?{mode:o.mode}:{},o.plan?{plan:o.plan}:{},o.put?{put:o.put}:{}));   // plan: a workout of the calendar started now; put: one of the library, written when its clock starts
}
const cardioTscLabel=()=>t(smoRun()&&smoRun().c?'cardio.running':'cardio.start');
const cardioTscSub=()=>{const r=smoRun();return r&&r.c?cardioName(r.c.k)+' · '+smoClock(r):t('cardio.startSub')};
/* Run, Bike and Swim: the start of a session of that sport, at the top of its page. */
function cardioEntryOf(sc){const r=smoRun();return!CARDIO_MODE_GO[sc]?'':r&&r.c?t('smode.open',{t:smoClock(r)}):t(CARDIO_MODE_GO[sc])}
/* The place beside Start, in one row, so the page keeps its height (the builder stays in sight, test/build-visible). */
const cardioGoRow=(pin,go)=>pin&&go?'<div class="spd-gorow">'+pin+go+'</div>':go;
function cardioEntry(sc){
  const l=cardioEntryOf(sc), r=smoRun(), on=r&&r.c; if(!l)return'';
  return'<div class="k-stack endact">'+uiBtn(l,"cardioOpen({mode:'"+sc+"'})",'primary cd-go',
    sportAttr(on?cardioDef(r.c.k).fam:sc)+' id="cd_entry"')+'</div>';
}
/* Under a treadmill (a bike, a rower) in the gym logger: the clock writes into that very set. */
function cardioLogBtn(en,ei){
  const d=cardioOfEx(exById(en.exId)), r=smoRun(); if(!d||!CARDIO_GO[d.k]||en.pain)return'';
  const mine=r&&r.c&&ST.draft&&r.c.draft===ST.draft.id&&r.c.ex===en.exId;
  if(!mine&&(r||!en.sets.some(s=>!s.done)))return'';
  return'<div class="k-stack cd-log">'+uiBtn(mine?t('smode.open',{t:smoClock(r)}):t(CARDIO_GO[d.k]),'cardioFromLog('+ei+')','primary cd-go',sportAttr(d.fam)+' id="cd_log_'+ei+'"')+'</div>';
}
function cardioFromLog(ei){const en=ST.draft.entries[ei];cardioOpen({k:cardioOfEx(exById(en.exId)).k,draft:ST.draft.id,ex:en.exId})}

/* ---------- what to start ---------- */
const cardioPlaceNow=()=>{const p=viewOf('cardio.place','gym');return CARDIO_PLACES.indexOf(p)<0?'gym':p};
/* What stands chosen: the last one started or picked there, else the first. */
const cardioPickKey=mode=>'cardio.pick.'+(mode||cardioPlaceNow());
function cardioPicked(mode){
  /* never picked here: the place of the sport's today card (an older choice of the trainer there still starts the trainer) */
  const all=mode?cardioOf(mode):cardioAt(cardioPlaceNow()), P=mode&&typeof SPD_PL!=='undefined'&&SPD_PL[mode], v=viewOf(cardioPickKey(mode),'')||(P?P.k[spdPlace(mode)]:'');
  /* nothing chosen yet: «Start a run» means a run outdoors, as Strava and Nike Run Club start one; a machine is one tap away (28 Dec) */
  return all.find(c=>c.k===v)||(mode&&all.find(c=>c.at.indexOf('out')>=0||c.at.indexOf('pool')>=0))||all[0];
}
/* A kind that is one of the sport's places (outside, the smart trainer, the treadmill, the pool) moves the place of its
   today card too (ui/sport-day-card.js SPD_PL), so the card, the start and the tiles say the same. */
function cardioPlaceFollow(mode,k){
  const P=typeof SPD_PL!=='undefined'&&SPD_PL[mode], v=P&&Object.keys(P.k).find(x=>P.k[x]===k);
  if(v)viewSet(mode+'.place',v);
}
function cardioPick(mode,k){viewSet(cardioPickKey(mode),k);cardioPlaceFollow(mode,k);haptic('tap');render()}
/* The kind changed from the start screen: chosen, and back to that start. */
function cardioRePick(mode,k){const up=NAV[NAV.length-2];if(up&&up.params)up.params.k=k;viewSet(cardioPickKey(mode),k);cardioPlaceFollow(mode,k);haptic('tap');back()}
/* ---------- the kind, picked in a popup that slides ----------
   The kinds of one sport as the cards of «Мої зали» (ui/screen-gyms.js): one big picture in the middle, the others behind it
   smaller and dim, the dashes under them, the name and its line, one button (Ivan, 29 Dec: «це має бути попап… слайдер, плюс-мінус
   такий, як ми обираємо зал… подібний дизайн, подібна анімація, подібні слайди, свайпи»). A tap on a picture picks it at once.
   ready: opened from the start screen, which then shows the kind picked; otherwise the page under it redraws. */
function cardioKindSheet(mode,ready){
  const all=cardioOf(mode); if(all.length<2)return;
  const on=cardioPicked(mode).k, at=Math.max(0,all.findIndex(c=>c.k===on));
  sheet('<div class="gy cdk" id="cdk" data-mode="'+mode+'" data-ready="'+(ready?1:'')+'"'+sportAttr(mode)+'><h3>'+esc(t('cardio.kindT'))+'</h3>'+
    '<div class="gy-car cdk-car" id="cdkcar" onscroll="cdkMove()">'+all.map(c=>'<div class="gy-card"><button type="button" class="gy-in cd-tile cdk-s" data-k="'+c.k+'" aria-label="'+uiAttr(cardioName(c.k))+'" onclick="cdkPick(\''+c.k+'\')">'+cdkImg(c.k)+'</button></div>').join('')+'</div>'+
    '<div class="gy-dots" id="cdkdots">'+all.map((c,i)=>'<button type="button" aria-label="'+uiAttr(cardioName(c.k))+'" onclick="cdkSlide('+i+')"><b'+(i===at?' class="on"':'')+'></b></button>').join('')+'</div>'+
    '<div class="gy-now" id="cdknow" aria-live="polite">'+cdkNow(all[at].k)+'</div>'+
    uiBtn(t('cardio.kindGo'),'cdkPick()','primary cd-go block',sportAttr(mode)+' id="cdkgo"')+'</div>');
  const c=document.getElementById('cdkcar'); if(c){c.dataset.at=at;requestAnimationFrame(()=>{c.scrollLeft=at*(c.firstElementChild?c.firstElementChild.offsetWidth:0);cdkMove()})}
}
const cdkNow=k=>'<h2>'+esc(cardioName(k))+'</h2>'+(cardioSub(k)?'<p>'+esc(cardioSub(k))+'</p>':'');
/* the stage takes the big picture: the sport's mannequin, or the machine's (img/eq/cardio-big, 720 px, cut out, one file for both
   themes, in its sport's colour already). The 192 px picture of a list, stretched over the stage, was a blur (Ivan, 30 Dec) */
const cdkImg=k=>{const s=CARDIO_SPORT_PIC[k], big=s&&typeof sportBigSrc==='function'?sportBigSrc(s):'';
  if(big)return'<img class="cdk-img" src="'+big+'" alt="" draggable="false" decoding="async">';
  if(k==='snowboard'||CARDIO_NOPIC[k])return cardioImg(k,'cdk-img');
  return'<img class="cdk-img" src="/img/eq/cardio-big/'+k+'.webp" alt="" draggable="false" decoding="async" onerror="this.remove()">'};
function cdkSlide(i){const c=document.getElementById('cdkcar');if(c&&c.firstElementChild)c.scrollTo({left:i*c.firstElementChild.offsetWidth,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
/* the same motion as gyMove: the card in the middle full size, the others smaller and dim (only dim with reduced motion) */
function cdkMove(){
  const c=document.getElementById('cdkcar'), b=document.getElementById('cdk'); if(!c||!b||!c.children.length)return;
  const w=c.firstElementChild.offsetWidth||1, x=c.scrollLeft/w, calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  [].forEach.call(c.children,function(k,i){
    const d=Math.max(-1,Math.min(1,i-x)), n=k.firstElementChild;
    n.style.opacity=1-Math.abs(d)*.66;
    if(!calm)n.style.transform='translateX('+(d*7)+'%) scale('+(1-Math.abs(d)*.42)+')';
  });
  const all=cardioOf(b.dataset.mode), at=Math.max(0,Math.min(all.length-1,Math.round(x)));
  if(String(at)===c.dataset.at)return; c.dataset.at=at;
  [].forEach.call(document.querySelectorAll('#cdkdots b'),(e,i)=>e.classList.toggle('on',i===at));
  const now=document.getElementById('cdknow'); if(now)now.innerHTML=cdkNow(all[at].k);
}
function cdkPick(k){
  const b=document.getElementById('cdk'), c=document.getElementById('cdkcar'); if(!b)return;
  const mode=b.dataset.mode, all=cardioOf(mode); k=k||(all[+(c&&c.dataset.at)||0]||all[0]).k;
  viewSet(cardioPickKey(mode),k); cardioPlaceFollow(mode,k); haptic('tap');
  const top=NAV[NAV.length-1]; if(b.dataset.ready&&top&&top.params)top.params.k=k;
  closeSheet(); render();
}
function cardioPlaceSet(p){viewSet('cardio.place',p);render()}
function viewCardioStart(p){
  const mode=p&&cardioOf(p.mode).length?p.mode:'', all=mode?cardioOf(mode):cardioAt(cardioPlaceNow()), on=cardioPicked(mode).k;
  return uiScreen({title:t('cardio.title'),body:'<div class="k-stack">'+
      (mode?'':uiSeg({id:'cd_place',label:t('cardio.place'),items:CARDIO_PLACES.map(x=>[x,t(CARDIO_WHERE[x])]),cur:cardioPlaceNow(),act:'cardioPlaceSet({v})'}))+
      '<div class="cd-grid" role="group" aria-label="'+esc(t('cardio.title'))+'">'+all.map(c=>'<button type="button" class="cd-tile"'+sportAttr(c.fam)+' data-k="'+c.k+'" aria-pressed="'+(c.k===on)+
        '" onclick="'+(p&&p.ready?'cardioRePick':'cardioPick')+'(\''+mode+'\',\''+c.k+'\')">'+cardioFig(c.k)+'<b>'+esc(cardioName(c.k))+'</b>'+(cardioSub(c.k)?'<small>'+esc(cardioSub(c.k))+'</small>':'')+'</button>').join('')+'</div></div>',
    bar:p&&p.ready?'':cardioBtn(on,t('cardio.next'),"go('cready',{k:'"+on+"',mode:'"+mode+"'"+(p&&p.plan?",plan:"+calArg(p.plan):'')+(p&&p.put?",put:"+calArg(p.put):'')+"})",'cd_next')});
}

/* ---------- before the start ---------- */
/* Started from a menu while a gym workout is open that has this machine still to do: it is that set. */
function cardioLink(p){
  if(p.draft)return{draft:p.draft,ex:p.ex};
  if(p.plan||p.put)return{};                            // a planned workout is that plan done, not a set of the gym's
  const d=ST.draft; if(!d)return{};
  const en=(d.entries||[]).find(e=>{const c=cardioOfEx(exById(e.exId));return c&&c.k===p.k&&!e.pain&&e.sets.some(s=>!s.done)});
  return en?{draft:d.id,ex:en.exId}:{};
}
const cardioWhere=(k,mode)=>{const at=cardioDef(k).at, p=cardioPlaceNow();return!mode&&at.indexOf(p)>=0?p:at[0]};
/* What an activity's calories are counted by, before it has any: the pulse needs the age and the sex, both the weight. */
function cardioKcalWay(){
  const kg=eaWeight(today()); if(!kg)return'cardio.noKcal';
  return EA_HR[SEX()]&&ageNow()>=EA_HR.ADULT?'cardio.byHr':'cardio.byTime';
}
/* What you ride or run in, chosen before the start (ui/screen-gear.js; Ivan, 29 Dec, as on Garmin: the bike, the shoes or the board picked
   before the start). The thing itself and, where the sport has them, the shoes or boots; nothing while gear is closed. */
function cardioGearRows(d){
  if(typeof gearStartRow!=='function')return'';
  const l=[gearStartRow(d.type),gearStartRow(d.type,'foot')].filter(Boolean); return l.length?uiList(l):'';
}
function viewCardioReady(p){
  p=p||{}; const x=plrOf(p), mode=x?plrMode(x):p.mode, many=x?!mode||cardioOf(mode).length>1:p.pick&&p.mode&&cardioOf(p.mode).length>1, d=(p.pick&&p.mode?cardioPicked(p.mode):cardioDef(p.k))||CARDIO[0], k=d.k, src=smoSource(), link=cardioLink(Object.assign({},p,{k:k})), way=cardioKcalWay();
  const from=(l,v,sub,name)=>uiRow({raw:true,label:esc(t(l)),sub:sub?esc(sub):'',end:v?'<span class="k-value"'+(name?' translate="no"':'')+'>'+esc(v)+'</span>':''});
  return uiScreen({title:t('cardio.before'),body:'<div class="k-stack cd-ready">'+(x?plrHead(x)+uiList([uiRow({raw:true,pic:cardioFig(k),label:esc(cardioName(k)),sub:esc(t(CARDIO_WHERE[cardioWhere(k,p.mode)])),
        attr:'id="cd_kind"',chev:many,onclick:many?"cardioKindSheet('"+mode+"',1)":''})])+(x.src==='stw'?sportIn(x.sport,calSteps(x)):''):
        cardioHead(k,t(link.draft?'cardio.into':CARDIO_WHERE[cardioWhere(k,p.mode)])))+
      (many&&!x?uiList([uiRow({raw:true,pic:uiPic(smoIc(p.mode)),label:esc(t('cardio.kind')),value:cardioName(k),chev:true,attr:'id="cd_kind"',
        onclick:"cardioKindSheet('"+p.mode+"',1)"})]):'')+
      cardioGearRows(d)+(typeof liveRow==='function'?liveRow(d):'')+
      (k==='pool'?'<div class="k-group"><div class="k-sec">'+esc(t('swplay.len'))+'</div>'+swimPoolSeg()+'</div>':'')+
      (p.draft?'':plrOffer(p.mode||d.mode,k,x))+
      uiList([src?uiRow({raw:true,pic:uiPic('watch'),label:'<span translate="no">'+esc(src)+'</span>',sub:esc(garminRowSub()),value:t('cardio.afterSync'),onclick:"go('garmin')"}):
        uiRow({raw:true,pic:uiPic('watch'),label:esc(t('cardio.watch')),sub:esc(t('cardio.watchNo')),end:'<span class="cd-connect">'+esc(t('cardio.connect'))+'</span>',onclick:'connectOpen()'}),trnRow(d),pltReadyRow(d)].filter(Boolean),t('cardio.conn'))+
      uiList([from('cardio.time',t('cardio.phone')),
        trnFrom(['hr'])?from('cardio.hr',trnFrom(['hr']),'',true):from('cardio.hr',src?t('cardio.hrFrom',{src:src}):t('cardio.atEnd'),'',!!src),
        d.mode==='bike'&&trnFrom(['ftms','power'])?from('trn.power',trnFrom(['ftms','power']),'',true):'',
        d.mode==='bike'&&way!=='cardio.noKcal'&&trnFrom(['ftms','power'])?from('cardio.kcal',t('trn.byPower')):from('cardio.kcal',way==='cardio.noKcal'?'':t(way),way==='cardio.byTime'?t('cardio.needProfile'):way==='cardio.noKcal'?t(way):''),
        d.dist?from('cardio.distance',gpsOut(k)&&gpsWanted()&&gpsCan()?t('ptile.gps'):t(d.disp?'cardio.photoAtEnd':'cardio.atEnd')):''].filter(Boolean),t('cardio.from'))+
      (d.disp?uiList([uiRow({raw:true,pic:uiPic('camera'),label:esc(t('cardio.photo')),sub:esc(t('cardio.photoReady')),chev:true,onclick:"cardioFinished('"+k+"')",attr:'id="cd_after"'})]):'')+'</div>',
    bar:cardioBtn(k,t('cardio.begin'),"cardioBegin('"+k+"')",'cd_start')});
}
/* Finished on the machine already, with nothing started here: straight to the result, its figures from the display. */
function cardioFinished(k){cardioBegin(k,true)}
/* ---------- waiting for GPS before an outdoor start ----------
   The clock used to run while the header still said «Шукаю GPS», and the first minutes had no way (usability check, 29 Dec;
   Strava and Garmin wait for the fix or warn). Outdoors, with GPS wanted and allowed, a tap on Start with no fresh fix opens
   this wait: the recording begins by itself at the first fix good enough to count, or at once with «Почати без GPS». With a
   fix in hand there is no step at all; indoors never. The wait keeps only when and how sure, never where: the place is the
   recording's own business once it runs (data/gps.js). */
const CDGPS={id:null,k:'',at:0,acc:0,no:false};      // no: the phone said no to the position; nothing then waits for it
const cardioGpsOk=now=>CDGPS.at>0&&(now||Date.now())-CDGPS.at<=GPS.FRESH*1000*6&&CDGPS.acc<=GPS.ACC;
function cardioGpsWarm(){
  if(CDGPS.id!=null||!gpsCan()||!gpsWanted())return;
  try{CDGPS.id=gpsWatch(function(p){const c=p&&p.coords;if(!c)return;CDGPS.at=Date.now();CDGPS.acc=c.accuracy;
      if(!document.getElementById('cdgps')&&!cardioGpsNear())return cardioGpsCold();          // neither waiting nor about to start: nothing listens on
      if(CDGPS.k&&cardioGpsOk())cardioGpsGo()},
    function(e){if(!(e&&e.code===1))return;CDGPS.no=true;if(CDGPS.k&&document.getElementById('cdgps'))cardioGpsGo()})}catch(e){CDGPS.id=null}
}
function cardioGpsCold(){if(CDGPS.id!=null)gpsUnwatch(CDGPS.id);CDGPS.id=null;CDGPS.k='';CDGPS.at=0;CDGPS.acc=0;CDGPS.no=false}
/* «Перед стартом» of an outdoor kind looks for the signal already, the way a Garmin does on its start screen, so Start mostly finds
   it there; after every draw (smoAfterRender). Leaving the screen with no wait open lets go of it. */
const cardioGpsNear=()=>{const x=NAV.length?NAV[NAV.length-1]:null, p=x&&x.screen==='cready'?x.params||{}:null;if(!p||smoRun())return'';
  const k=p.pick&&p.mode?cardioPicked(p.mode).k:p.k;return k&&cardioDef(k)&&gpsOut(k)?k:''};
function cardioGpsAhead(){
  if(typeof navigator==='undefined'||!navigator.geolocation)return;
  if(cardioGpsNear()){if(!CDGPS.no)cardioGpsWarm();return}
  if(CDGPS.id!=null&&!document.getElementById('cdgps'))cardioGpsCold();
}
function cardioGpsAsk(k){
  if(!gpsOut(k)||!gpsCan()||!gpsWanted()||CDGPS.no||cardioGpsOk())return false;
  CDGPS.k=k; cardioGpsWarm();
  sheet('<div class="k-stack cdgps" id="cdgps"'+sportAttr(cardioDef(k).fam)+'><h3>'+esc(t('cardio.gpsT'))+'</h3>'+uiWait(t('cardio.gpsS'),{start:1})+
    uiBtn(t('cardio.gpsGo'),'cardioGpsGo()','block',' id="cdgps_go"')+'<p class="tiny muted">'+esc(t('cardio.gpsGoS'))+'</p></div>');
  return true;
}
function cardioGpsGo(){const k=CDGPS.k;if(!k)return;CDGPS.k='';closeSheet();cardioBegin(k,false,true);cardioGpsCold()}
function cardioBegin(k,over,bare){
  if(safetyFirst(()=>cardioBegin(k,over,bare)))return;       // before anything is written, the calendar's entry included
  if(!over&&!bare&&!smoRun()&&cardioGpsAsk(k))return;     // outdoors with no fix yet: wait for it, or start without it
  const p=Object.assign({},NAV.length?NAV[NAV.length-1].params||{}:{});
  let own=0;                                            // this start put it on today, so throwing the session away takes it off again
  if(p.put&&!p.plan&&!smoRun()){const had=calList().length, q=calPutOf(p.put);p.plan=calPutNow(p.put)||undefined;own=p.plan&&q&&(q.kind!=='raw'||q.keep)&&calList().length===had+1?1:0}   // a workout of the library: on today only now that it starts (ui/screen-cal.js)
  if(!smoRun()&&!(over?cardioAfter:cardioStart)(k,Object.assign({at:cardioWhere(k,p.mode),plan:p.plan,own:own},cardioLink(Object.assign({},p,{k:k})))))return;
  if(p.plan)sndCtx();                                  // inside the tap: iOS lets the steps' beeps begin only here
  haptic('success'); while(NAV.length&&/^c(start|ready)$/.test(NAV[NAV.length-1].screen))NAV.pop();
  if(typeof liveGo==='function')liveGo(k);            // where you are, to the people picked, if switched on (data/live.js)
  openRun();                                           // Back from the session is the page it was started from
}

/* ---------- the clock and the result ---------- */
function cardioTurn(){const r=smoRun();if(!r)return;const on=!r.tp;if(on)cardioPause();else cardioGo();pltPauseSay(on);render()}  // heard and felt (ui/play-tiles.js)
function viewCardioRun(r){
  const k=r.c.k, d=cardioDef(k), src=smoSource(), a=smoHM(r.c.s0||r.t0);
  if(r.t1)return cardioDone(r);
  const o=plrNow(); if(o)return swimIs(r)&&!o.pos.end?viewSwim(r,o):viewPlay(r,o);          // it follows a workout: step by step (ui/step-play.js)
  if(/^(bike|run|swim)$/.test(d.mode)||pltAny(pltSrc(r,null)))return viewFree(r);   // the figures there are and the laps: time alone too (Ivan, 28 Dec: «Взагалі немає нічого»)
  return uiScreen({title:cardioName(k),body:sportIn(d.fam,'<div class="k-stack smorun">'+
      '<p class="sm muted">'+esc(t(r.tp?'cardio.paused':'cardio.time'))+'</p>'+
      '<b class="num smoclock" id="sr_clock" role="timer" aria-live="off">'+esc(smoClock(r))+'</b>'+
      trnLive(r,null)+
      uiTiles([trnLive(r,null)?null:{label:t('cardio.hr'),value:'—',sub:t(src?'cardio.afterSync':'cardio.atEnd')},{label:t('smode.started'),value:a,sub:t(CARDIO_WHERE[r.c.at]||'cardio.gym')}].filter(Boolean))+
      '<p class="tiny muted">'+esc(t('cardio.bg'))+'</p></div>'+
      (ST.draft?uiList([uiRow({raw:true,pic:sportPic('gym'),label:esc(t('cardio.toWorkout')),chev:true,onclick:'openLog()',attr:'id="cd_gym"'})]):'')),
    bar:uiBtn(t(r.tp?'cardio.go':'cardio.pause'),'cardioTurn()','grow',' id="cd_pause"')+uiBtn(t('cardio.finish'),'smoStopNow()','primary grow',' id="sr_stop"')});
}
/* A workout's own bar: Pause alone while it runs, the way on and Finish once it stands still or its plan is done. */
function cardioRunBar(r,d,stop){
  const main=' primary cd-go', a=sportAttr(d.fam);
  return pltBtn(r.tp?'play':'pause',uiBtn(t(r.tp?'cardio.go':'cardio.pause'),'cardioTurn()','grow'+(stop&&!r.tp?'':main),(stop&&!r.tp?'':a)+' id="cd_pause"'))+
    (stop?uiBtn(t('cardio.finish'),'smoStopNow()','grow'+(r.tp?'':main),(r.tp?'':a)+' id="sr_stop"'):'');
}
/* The watch has the same session already: its record stays, this one adds nothing. A set of the open workout is always
   written (sessBlocks counts it once), and a gym recording of the watch is not this run. */
function cardioWatch(r){const w=cardioSlot(r)?null:smoOverlap(r.t0,r.t1);return w&&w.type!=='strength'?w:null}
const cardioNum=id=>{const v=parseFloat(String(($('#'+id)||{}).value||'').replace(',','.'));return isFinite(v)&&v>0?v:0};
function cardioTyped(d){
  const n=cardioNum('sr_dist'), r=smoRun(), m=cardioNum('sr_min'), disp=cardioDisp();
  /* the field shows minutes; left as it was filled, the seconds behind it are kept */
  const exact=[cardioSec(r),disp&&disp.sec].find(s=>s>0&&cardioMin(s)===cardioMin(m*60));
  const swum=swimIs(r)?swimSum(r):null, sec=(exact||Math.round(m*60))+(+(($('#sr_adj')||{}).value)||0);
  return{sec:sec,pool:d.k==='pool'?swimPool():0,laps:swum&&swum.laps.length>1?swum.laps:null,disp:disp,dist:d.mode==='swim'?n/1000:n,hr:Math.round(cardioNum('sr_hr')),elev:Math.round(cardioNum('sr_elev')),
    rpe:+(($('#sr_rpe')||{}).value||0),note:String(($('#sr_note')||{}).value||'').trim()};
}
function cardioDone(r){
  const k=r.c.k, d=cardioDef(k), sec=cardioSec(r), a=smoHM(r.c.s0||r.t0), w=cardioWatch(r), m=trnMeans(r), head=cardioHead(k,t('smode.todayW')+', '+a);
  if(w)return uiScreen({title:t('cardio.done'),body:'<div class="k-stack">'+head+
      '<div class="card"><b class="sm">'+esc(t('smode.fromWatch'))+'</b><p class="sm muted">'+esc(t('smode.matched',{src:garminSrc(w.dev),a:w.t,b:smoHM(new Date(w.date+'T'+w.t+':00').getTime()+w.dur*60000)}))+'</p></div>'+
      uiList([smoActRow(w,sportOfAct(w))])+'</div>',bar:uiBtn(t('smode.done'),'cardioKeepWatch()','primary grow',' id="sr_done"')});
  /* What came of it, on one card: the time large, under it what is counted from it. A figure is said once (Ivan, 27 Dec):
     the time the clock knows has no field of its own until the pencil is tapped. */
  const line=(l,id)=>'<div class="cd-line" id="'+id+'r"><span class="cd-what"><span>'+esc(t(l))+'</span><span class="sm muted" id="'+id+'s"></span></span><b class="num" id="'+id+'" aria-live="polite"></b></div>';
  const fld=(id,l,mode,v)=>uiField({id:id,label:t(l),value:v,place:id==='sr_min'?'':t('cardio.optional'),mode:mode,oninput:'uiDirty(this);cardioCalc()'});
  return uiScreen({compact:d.mode==='swim',title:t(d.mode==='swim'?'swplay.done':'cardio.done'),body:'<div class="k-stack smoform cd-done">'+
      (d.mode==='swim'?sportIn(d.fam,'<div class="k-stack sw-fin">'+swimFin(r)+'</div>'):'')+sportIn(d.fam,'<section class="card cd-sum">'+head+
        (d.mode==='swim'?'':'<div class="cd-big"><b class="num smoclock" id="cd_time" aria-label="'+esc(t('cardio.time'))+'"></b><button type="button" class="iconbtn plain" id="cd_minedit" aria-label="'+esc(t('cardio.timeEdit'))+'" onclick="cardioMinOpen()">'+icon('edit',20)+'</button></div>')+
        line('cardio.kcal','cd_kcal')+(d.dist&&d.mode!=='swim'?line(cardioFoot(d)?'cardio.d.pace':'cardio.speed','cd_speed'):'')+trnDoneRows(r)+snowDoneRows(r)+'</section>')+
      (sec<CARDIO_SHORT?'<p class="sm muted" id="cd_short" role="note">'+esc(t('cardio.short'))+'</p>':'')+
      (d.disp?uiHidden('sr_disp','')+'<div id="cd_disp"></div>':'')+
      '<div id="cd_min"'+(sec?' hidden':'')+'>'+fld('sr_min','cardio.timeMin','decimal',sec?decBox(cardioMin(sec)):'')+'</div>'+
      (d.dist&&d.mode!=='swim'?fld('sr_dist','cardio.distKm','decimal',m.km?decBox(m.km):''):'')+
      fld('sr_hr','cardio.hrAvg','numeric',m.hr||'')+(d.elev?fld('sr_elev','cardio.climb','numeric'):'')+
      '<div class="k-group"><div class="k-sec">'+esc(t('smode.rpe'))+'</div>'+smoRpeChips('sr')+'<p class="tiny muted">'+esc(t('smode.rpeHint'))+'</p></div>'+
      uiField({id:'sr_note',label:t('smode.note'),place:t('smode.notePh')})+
      '<div class="k-stack endact">'+uiBtn(t('smode.discard'),'smoDiscard()','ghost',' id="sr_discard"')+'</div></div>',
    bar:d.mode==='swim'?uiBtn(t('smode.save'),'cardioSaveRun()','primary grow cd-go sw-back',sportAttr(d.fam)+' id="sr_save"'):uiBtn(t('smode.save'),'cardioSaveRun()','primary grow',' id="sr_save"')});
}
/* On foot the figure is the pace, minutes a kilometre, the way a runner reads it; on wheels the speed (usability check, 29 Dec) */
const cardioFoot=d=>!!d&&/^(run|walk|hike)$/.test(d.mode);
const CARDIO_SHORT=60;      // s: under a minute the result says so, and still keeps it if asked (usability check, 29 Dec)
const cardioSpeed=f=>f.dist&&f.sec?Math.round(f.dist/(f.sec/3600)*10)/10:0;
function cardioMinOpen(){const b=document.getElementById('cd_min');if(!b)return;b.hidden=false;b.dataset.open='1';$('#sr_min').focus()}
/* Calories and speed follow what is typed. */
function cardioCalc(){
  const r=smoRun(), box=document.getElementById('cd_kcal'); if(!box||!r||!r.c||!r.t1)return;
  cardioDispDraw(cardioDef(r.c.k));                     // first: a photo just read fills the fields
  const d=cardioDef(r.c.k), f=cardioTyped(d), kg=eaWeight(today()), bmr=kg?bmrEstimate(kg):0;
  document.getElementById('cd_time').textContent=f.sec?fmtClock(f.sec):'—';
  if(!f.sec)document.getElementById('cd_min').hidden=false;
  if(d.mode==='swim')swimCalc(r,f);else document.getElementById('cd_minedit').hidden=!document.getElementById('cd_min').hidden;
  const x=bmr&&f.sec?eaActKcal(cardioRecord(r,f),kg,bmr/1440):null;
  box.textContent=x?t('cardio.kcalV',{n:fmtNum(Math.round(x.kcal))}):'—';
  document.getElementById('cd_kcals').textContent=x?t(x.src==='power'?'trn.byPower':x.src==='hr'?'cardio.byHr':'cardio.byTime'):kg?'':t('cardio.noKcal');
  const sp=document.getElementById('cd_speed');
  if(sp){const v=cardioSpeed(f);sp.textContent=!v?'—':cardioFoot(cardioDef(r.c.k))&&f.dist&&f.sec?t('cardio.u.pace',{n:fmtClock(Math.round(f.sec/f.dist))}):t('cardio.kmhV',{n:fmtNum(v)})}   // the line is always there: one that came with the first digit pushed the field from under the finger
}
function cardioSaveRun(){
  const r=smoRun(); if(!r||!r.c||!r.t1)return;
  const d=cardioDef(r.c.k), f=cardioTyped(d);
  if(!f.sec){toast(t('cardio.badTime'),{kind:'warn'});cardioMinOpen();return}
  if(f.hr&&(f.hr<30||f.hr>230)){toast(t('cardio.badHr'),{kind:'warn'});$('#sr_hr').focus();return}
  if(f.dist/(Math.max(60,f.sec)/3600)>(d.mode==='bike'?120:45)){toast(t('cardio.badDist'),{kind:'warn'});$('#sr_dist').focus();return}
  /* Not started here, so the watch is looked at once the length is known. */
  const w=cardioSec(r)||cardioSlot(r)?null:smoOverlap(cardioT0(r,f.sec),r.t1);
  if(w&&w.type!=='strength'){if(f.disp)w.disp=f.disp;if(r.c.plan)calFact(r.c.plan,{k:'act',id:w.id});trnRecEnd(r,trnFillWatch(w,r));uiFormDone('srun:'+r.t0);toast(t('cardio.watchHas'),{kind:'ok'});smoRunClear();navBack();return}
  const to=cardioSave(f,cardioName(d.k));
  trnRecEnd(r,to==='act');
  uiFormDone('srun:'+r.t0); toast(t(to==='set'?'cardio.inWorkout':'smode.saved'),{kind:'ok'}); navBack();
}
function cardioKeepWatch(){
  const r=smoRun(), w=r&&cardioWatch(r); if(w&&r.c.plan)calFact(r.c.plan,{k:'act',id:w.id});
  if(w&&trnFillWatch(w,r))trnRecEnd(r,true);
  smoKeepWatch();
}

/* ---------- the photo of the display ----------
   Ivan, 27 Dec: «зробити фотографію екрану з усією статистикою і все необхідне додати туди. Все, що воно дає». The photo
   is read on our server by a model that only copies (worker/import-ai.js, kind "display"), after the same consent as any
   import; the photo itself is not kept. What was read stands in the form's hidden field, so a draft carries it, and is
   shown whole for the person to check. The machine's calories are shown and never counted. */
const cardioMin=s=>Math.round(s/6)/10;
let CD_READ=null;            // the read of now: {id: the session's start, busy, why, got}
const CARDIO_WHY={offline:'cardio.why.offline',signin:'cardio.why.signin',limit:'cardio.why.limit',unset:'cardio.why.limit',burst:'cardio.why.limit',
  empty:'cardio.why.empty',consent:'cardio.why.consent',down:'cardio.why.down'};
const CD_LABEL={sec:'cardio.d.sec',dist:'cardio.d.dist',speed:'cardio.d.speed',speedAvg:'cardio.d.speedAvg',speedMax:'cardio.d.speedMax',pace:'cardio.d.pace',
  incline:'cardio.d.incline',level:'cardio.d.level',hr:'cardio.d.hr',hrAvg:'cardio.d.hrAvg',hrMax:'cardio.d.hrMax',watts:'cardio.d.watts',wattsAvg:'cardio.d.wattsAvg',
  cad:'cardio.d.cad',steps:'cardio.d.steps',floors:'cardio.d.floors',elev:'cardio.d.elev',mets:'cardio.d.mets',laps:'cardio.d.laps',kcal:'cardio.d.kcal'};
function cardioFig1(k,v){
  if(k==='sec')return fmtClock(v);
  if(k==='pace')return t('cardio.u.pace',{n:fmtClock(v)});
  const n=fmtNum(v,{maximumFractionDigits:2}), u=k==='dist'?'cardio.u.km':/^speed/.test(k)?'cardio.kmhV':/^hr/.test(k)?'cardio.hrV':/^watts/.test(k)?'cardio.u.w':
    k==='incline'?'cardio.u.pct':k==='elev'?'cardio.u.m':k==='cad'?'cardio.u.cad':k==='kcal'?'cardio.kcalV':'';
  return u?t(u,{n:n}):n;
}
/* Every figure read, in the domain's order: [[label, value, key]]. */
const cardioDispRows=o=>Object.keys(CD_FIGS).filter(k=>o[k]!=null).map(k=>[t(CD_LABEL[k]),cardioFig1(k,o[k]),k]).concat((o.other||[]).map(x=>[x.label,x.value,'']));
const cardioDispList=(o,skip)=>uiList(cardioDispRows(o).filter(x=>!skip||skip.indexOf(x[2])<0).map(x=>uiRow({raw:true,label:x[2]?esc(x[0]):'<span translate="no">'+esc(x[0])+'</span>',sub:x[2]==='kcal'?esc(t('cardio.notCounted')):'',
  end:'<span class="k-value num"'+(x[2]?'':' translate="no"')+'>'+esc(x[1])+'</span>'})),t('cardio.disp'));
/* On an activity's page and under a set of a past workout. */
const cardioDispCard=a=>a&&a.disp?cardioDispList(a.disp):'';
const cardioDispLine=s=>s&&s.disp?'<p class="tiny muted">'+esc(t('cardio.disp')+': '+cardioDispRows(s.disp).filter(x=>!/^(sec|dist|kcal)$/.test(x[2])).map(x=>x[0]+' '+x[1]).join(' · '))+'</p>':'';
function cardioDisp(){
  const h=document.getElementById('sr_disp'); if(!h||!h.value)return null;
  const c=checkDisplay(h.value); if(!c.ok)return null; delete c.value.kind; return c.value;
}
function cardioDispDraw(d){
  const box=document.getElementById('cd_disp'), r=smoRun(); if(!box||!d.disp||!r)return;
  const st=CD_READ&&CD_READ.id===r.t0?CD_READ:null, o=cardioDisp();
  if(st&&st.got){const g=st.got;CD_READ=null;return cardioDispFill(g)}
  /* What the photo put into a field is not said twice. Decided when the figures arrive, not at each key: the list stands still while the person types. */
  const skip=o?[['sec','sr_min',cardioMin(o.sec||0)],['dist','sr_dist',o.dist],['hrAvg','sr_hr',o.hrAvg]].filter(x=>x[2]&&cardioNum(x[1])===x[2]).map(x=>x[0]):[];
  if(o&&o.speedAvg&&o.speedAvg===cardioSpeed(cardioTyped(d)))skip.push('speedAvg');
  const key=JSON.stringify([st&&st.busy,st&&st.why,o,LANGUAGE()]); if(box.dataset.is===key)return; box.dataset.is=key;
  box.innerHTML=uiStack(st&&st.busy?uiWait(t('cardio.reading')):
      uiList([uiRow({raw:true,pic:uiPic('camera'),label:esc(t(o?'cardio.photoAgain':'cardio.photo')),sub:esc(t('cardio.photoSub')),chev:true,onclick:'cardioShoot()',attr:'id="cd_photo"'})]),
    st&&st.why?'<p class="sm" role="alert">'+esc(t(CARDIO_WHY[st.why]||CARDIO_WHY.down))+'</p>':'',
    o?(cardioDispRows(o).length>skip.length?cardioDispList(o,skip):'')+'<p class="tiny muted">'+esc(t('cardio.dispCheck'))+'</p>'+uiBtn(t('cardio.dispRm'),'cardioDispRm()','ghost',' id="cd_disprm"'):'');
}
/* The figures into the fields: an empty one, or one that still says what the clock or the last photo put there. What the
   person typed stays. A pulse with no «average» beside it is the pulse of that moment and is only shown. */
function cardioDispFill(o){
  const r=smoRun(), was=cardioDisp()||{}, h=document.getElementById('sr_disp'); if(!r||!h)return;
  const put=(id,now,old)=>{const f=document.getElementById(id);if(!f||now==null)return;const v=cardioNum(id);if(!v||old.indexOf(v)>=0){f.value=decBox(now);uiDirty(f)}};
  h.value=o?JSON.stringify(Object.assign({kind:'display'},o)):''; uiDirty(h);
  if(o){
    put('sr_min',o.sec?cardioMin(o.sec):null,[cardioMin(cardioSec(r)),cardioMin(was.sec||0)]);
    const m=document.getElementById('cd_min');if(m&&!m.dataset.open&&cardioNum('sr_min'))m.hidden=true;
    put('sr_dist',o.dist,[was.dist]); put('sr_hr',o.hrAvg,[was.hrAvg]);
  }
  if(typeof uiFormKeep==='function')uiFormKeep();
  cardioCalc();
}
function cardioDispRm(){cardioDispFill(null)}
function cardioShoot(){
  piConsent(function(){
    const i=document.createElement('input');i.type='file';i.accept='image/'+'*';i.hidden=true;
    i.onchange=function(){const f=i.files&&i.files[0];i.remove();if(f)cardioRead1(f)};
    document.body.appendChild(i);i.click();
  });
}
async function cardioRead1(file){
  const r=smoRun(); if(!r||!r.c)return;
  const st=CD_READ={id:r.t0,busy:true}; cardioCalc();
  try{st.got=await cardioAsk(await piImageData(file));haptic('success')}
  catch(e){st.why=e&&e.why||'down'}
  st.busy=false; if(CD_READ===st)cardioCalc();     // the form may be gone: it is filled when it is next drawn
}
async function cardioAsk(img){
  if(typeof navigator!=='undefined'&&navigator.onLine===false)throw new PiReadError('offline');
  let r=null;
  try{r=await api('import/structure',{method:'POST',timeout:PI_WAIT,body:{kind:'display',images:[img]}})}catch(e){throw new PiReadError(piWhyOf(e))}
  if(!r||r.off||!r.ok)throw new PiReadError(piWhyOff(r));
  const c=checkDisplay(r.value); if(!c.ok)throw new PiReadError(c.reason==='empty'?'empty':'down');
  delete c.value.kind; return c.value;
}
