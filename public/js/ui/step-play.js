/* OVERHUMAN — a planned workout on the screen: before the start, and step by step while it runs (domain/step-play.js).

   The look is the picture of 28 Dec, made after how Zwift, TrainerRoad, Garmin and Runna show a workout: the time left of the
   step is the largest thing, under it what to aim at and how it should feel, then what comes next. Going on early is on the
   Next row and never beside Pause, where it was hit by accident. Nothing the app cannot know is shown: no live pulse and no
   live watts, and a step by distance waits for the person.

   One layout for every step: the lines keep their places and only their words change (plrDraw), so nothing jumps. */

/* ---------- the workout a start carries ---------- */
/* A planned entry, or one of the library that is put on today when its clock starts (calPutNow, ui/screen-cal.js). */
function plrOf(p){
  if(p&&p.plan)return calGet(p.plan);
  const q=p&&p.put?calPutOf(p.put):null;
  return q?{src:'stw',sport:q.w.sport,date:today(),steps:q.w.steps,name:q.w.name||calTplName(q.kind==='tpl'?q.key:q.w.tpl,q.w.sport)}:null;
}
/* The kinds a workout can be done as: those of its sport, or everything at a place for Other. '' says that. */
const plrMode=x=>x?(x.sub&&cardioOf(x.sub).length?x.sub:cardioOf(x.sport).length?x.sport:''):'';
const plrCan=x=>!!x&&(x.sport!=='gym')&&(!!plrMode(x)||x.sport==='other'&&!x.sub);
/* The workout before its start: its shape, how long, how hard. */
const plrHead=x=>sportIn(x.sport,'<div class="card cal-head"><div class="cal-t"><b>'+(x.name?usr(x.name):esc(calName(x)))+'</b></div>'+(x.src==='stw'?calGraph(x,72):'')+
  '<p class="sm muted">'+esc(calLine(x))+'</p></div>');
/* With no workout: today's own one tap away, and the library (Ivan, 28 Dec: «А де дивитися програми?»). */
function plrOffer(mode,k,x){
  const sp=STW_METRICS[mode]?mode:(m=>STW_METRICS[m]?m:'other')(cardioDef(k).mode), day=x||sp==='other'?null:sportPlanToday(sp);
  return uiList([day&&plrSteps(day).length?uiRow({raw:true,pic:uiPic('calendar'),label:day.name?usr(day.name):esc(calName(day)),sub:esc(t('play.plannedNow')),chev:true,onclick:'plrTake({plan:'+calArg(day.id)+'})',attr:'id="cd_today"'}):'',
    uiRow({raw:true,pic:uiPic('note'),label:esc(t(x?'play.another':'play.choose')),sub:x?'':esc(t('play.chooseSub')),chev:true,onclick:"go('calAdd',{sport:'"+sp+"',only:'pick'})",attr:'id="cd_pick"'})].filter(Boolean),x?'':t('play.workout'));
}
/* The start on screen, or the one under the library, takes this workout (or none). */
function plrTake(o){
  let i=NAV.length-1; while(i>0&&NAV[i].screen!=='cready')i--;
  if(!NAV[i]||NAV[i].screen!=='cready')return false;
  delete NAV[i].params.plan;delete NAV[i].params.put;Object.assign(NAV[i].params,o);
  haptic('tap');NAV.length=i+1;render();return true;
}

/* ---------- the words of a step ---------- */
const PLR_E=[,'play.e1','play.e2','play.e3','play.e4','play.e5'], PLR_T=[,'play.t1','play.t2','play.t3','play.t4','play.t5'],
  PLR_S=[,'play.s1','play.s2','play.s3','play.s4','play.s5'];
const plrLen=s=>s.dur.t==='lap'?t('build.lap'):s.dur.t==='dist'?(s.dur.v%1000?t('build.m',{v:fmtNum(s.dur.v)}):t('cal.km',{v:fmtNum(s.dur.v/1000)})):
  s.dur.v<60?t('cal.sec',{n:s.dur.v}):s.dur.v%60?fmtClock(s.dur.v):t('cal.min',{n:s.dur.v/60});
const plrName=(x,s)=>x.src==='free'?t(CAL_KIND[x.kind]||CAL_KIND.easy):t(CAL_STEP[s.k]||CAL_STEP.work);
/* {v: the figure, p: how it feels}. With a threshold the figure leads; without one the effort does, and the per cent stands
   under it. No target: by feel, and an easy step says that it is easy. */
function plrAim(o,s){
  const g=plrTgt(s.tgt,o.load), z=plrZone(s,o.load)||(s.k==='work'?0:1), a=g?calAbsV(g,o.x.sport,o.x.date):null, sp=o.x.sport,
    cad=s.cad&&SB_CAD[sp]?t(SB_CAD[sp],{v:s.cad.lo===s.cad.hi?s.cad.lo:s.cad.lo+'–'+s.cad.hi}):'', talk=z?t((sp==='swim'?PLR_S:PLR_T)[z]):'';
  if(a&&a.v)return{v:a.v,p:[t(PLR_E[z])+'.',talk,cad].filter(Boolean).join(' ')};
  return{v:z?t(PLR_E[z]):t('play.feel'),p:[talk,a?a.pct:'',cad].filter(Boolean).join(' ')};
}
/* Every word and figure of the player, by the id it stands in. */
function plrWords(o){
  const f=o.flat[o.pos.i], n=o.flat[o.pos.i+1], w={pl_load:o.load+' %',pl_past:fmtClock(plrMs(o.r)/1000)};
  w.pl_left=o.left.open?(o.left.sec>0?t('build.fromV',{v:fmtClock(o.left.sec)}):'—'):fmtClock(Math.ceil(o.left.sec));
  if(!f)return Object.assign(w,{pl_name:t('play.done'),pl_round:'',pl_big:fmtClock(o.pos.sec),pl_aim:'',pl_feel:t('play.doneSub'),pl_nl:'',pl_next:''});
  const a=plrAim(o,f.s), open=o.pos.left==null;
  return Object.assign(w,{pl_name:plrName(o.x,f.s)+(open?' · '+plrLen(f.s):''),pl_round:f.rounds.map(r=>t('play.round',{i:r[0],n:r[1]})).join(' · '),
    pl_big:fmtClock(open?o.pos.sec:Math.ceil(o.pos.left)),pl_aim:a.v,pl_feel:a.p,
    pl_nl:open?f.s.dur.t==='lap'?t('play.nextLap'):t('play.nextAfter',{len:plrLen(f.s)}):t('play.next'),
    pl_next:n?plrName(o.x,n.s)+' · '+plrLen(n.s):t('play.last')});
}
/* Where the line stands on the shape of the workout, in per cent of its width. A step with no known length is not measured,
   so the line waits at its start. */
function plrMark(o){
  const w=calGraphSecs(o.x), T=w.reduce((a,b)=>a+b,0); if(!T)return 0; if(o.pos.end)return 100;
  const s=o.flat[o.pos.i].s; let at=0; for(let i=0;i<o.pos.i;i++)at+=w[i];
  return(at+(s.dur.t==='time'?w[o.pos.i]*o.pos.sec/s.dur.v:0))/T*100;
}

/* ---------- the screen ---------- */
function viewPlay(r,o){
  const d=cardioDef(r.c.k), w=plrWords(o), m=plrMark(o).toFixed(2)+'%', e=(k,cls)=>' id="'+k+'"'+(cls?' class="'+cls+'"':'')+'>'+esc(w[k]), end=o.pos.end, off=end?' plr-off':'', T=pltPlay(r,o);
  const step=(by,ic,l,on)=>'<button type="button" class="iconbtn" aria-label="'+esc(t(l))+'" onclick="plrLoadBy('+by+')" id="pl_'+(by<0?'less':'more')+'"'+(on?'':' disabled')+'>'+icon(ic,20)+'</button>';
  const g=o.x.src==='stw'?calGraph(o.x,56):'';
  const load=plrLoads(o.flat), less=step(-1,'minus','play.less',o.load>PLR.LO), more=step(1,'plus','play.more',o.load<PLR.HI), val='<b aria-live="polite"'+e('pl_load')+'</b>';
  /* What is measured is on tiles (ui/play-tiles.js): the target then stands on one line with its load, and how it should feel stays
     in words only while neither power nor pulse says it in figures. */
  if(T&&T.page!=='main')return uiScreen({compact:true,under:r.tp?'':pltState(r),title:cardioName(r.c.k),right:vcmdBtn('sport')+pltLockBtn(r)+pltOpenBtn(r,T.page==='big'?'big':'main'),
    body:sportIn(d.fam,'<div class="k-stack plr'+(r.tp?' plr-tp':'')+'" data-i="'+o.pos.i+'" data-key="'+T.key+'" data-page="'+T.page+'">'+pltPause(r)+T.html+T.dots+'</div>'),bar:cardioRunBar(r,d,r.tp||end)});
  return uiScreen({compact:true,under:T&&!r.tp?pltState(r):'',title:cardioName(r.c.k),right:vcmdBtn('sport')+(T?pltLockBtn(r)+pltOpenBtn(r,'main'):''),body:sportIn(d.fam,'<div class="k-stack plr'+(r.tp?' plr-tp':'')+'" data-i="'+o.pos.i+'"'+(T?' data-key="'+T.key+'" data-page="main"':'')+'>'+pltPause(r)+
      (g?'<div class="plr-g">'+g+'<em id="pl_done" style="width:'+m+'"></em><i id="pl_mark" style="left:'+m+'"></i></div>':'')+
      '<div class="plt-hero"><div class="plr-n"><b role="status"'+e('pl_name')+'</b><span'+e('pl_round')+'</span><button type="button" class="iconbtn" id="pl_prev" aria-label="'+esc(t('play.prev'))+'" onclick="plrStep(-1)">'+icon('stepback',22)+'</button></div>'+
      '<b role="timer" aria-live="off"'+e('pl_big','plr-big'+(w.pl_big.length>5?' long':''))+'</b></div>'+
      (T&&!T.words?'<div class="plr-tr"><div><span id="pl_tl">'+esc(t('play.target'))+'</span><b'+e('pl_aim')+'</b></div>'+(load?less+val+more:'')+'</div>'+T.html:
      '<div class="plr-t"><div><span id="pl_tl">'+esc(end?'':t('play.target'))+'</span><b'+e('pl_aim')+'</b></div><p'+e('pl_feel')+'</p></div>'+(T?T.html:trnLive(r,o))+
      (load?'<div class="plr-l'+off+'"><span>'+esc(t('play.load'))+'</span>'+less+val+more+'</div>':''))+
      '<button type="button" class="plr-x'+off+'" id="pl_go" onclick="plrStep(1)"><span><small'+e('pl_nl')+'</small><b'+e('pl_next')+'</b></span>'+icon('step',24)+'</button>'+(T?trnLive(r,o,true):'')+
      '<div class="plr-e"><span>'+esc(t('play.passed'))+' <b'+e('pl_past')+'</b></span><span class="'+off.trim()+'">'+esc(t('play.left'))+' <b'+e('pl_left')+'</b></span></div>'+(T?T.dots:'')+
      '<p class="tiny muted">'+esc(t('play.screen'))+(gpsState()&&gpsState()!=='denied'&&!storeApp()?' '+esc(t('ptile.gpsLocked')):'')+'</p>'+(gpsState()==='denied'?pltNotes(r):'')+'</div>')+
      (ST.draft?uiList([uiRow({raw:true,pic:sportPic('gym'),label:esc(t('cardio.toWorkout')),chev:true,onclick:'openLog()',attr:'id="cd_gym"'})]):''),
    bar:cardioRunBar(r,d,r.tp||end)});
}
function plrStep(by){if(!plrHop(by))return;PLRT=null;haptic('tap');render()}
function plrLoadBy(by){if(!plrLoad(by))return;haptic('tap');render()}

/* ---------- while it runs ---------- */
/* Every quarter of a second: the figures on the screen, and the signal. On any screen of the app, as a workout goes on while its
   person looks at the food; silent when the page slept through the change, for then there is nothing to announce. */
const PLR_TICK=250, PLR_SLEPT=2500;
let PLRT=null, PLRON=false;
function plrTick(){
  if(typeof ST==='undefined'||!/@c:/.test(String((ST.settings||{}).sportRun||'')))return void(PLRT=null);
  const o=plrNow(); if(!o){PLRT=null;return}
  plrDraw(o); if(o.r.tp){PLRT=null;return}
  const was=PLRT, now=Date.now(), n=o.pos.left==null?0:Math.ceil(o.pos.left);
  PLRT={at:now,i:o.pos.i,n:n,t0:o.r.t0,go:JSON.stringify(o.r.c.go)};
  if(!was||now-was.at>PLR_SLEPT||was.t0!==PLRT.t0||was.go!==PLRT.go)return;
  if(was.i!==PLRT.i){sndStep(true);haptic('heavy')}
  else if(n!==was.n&&n>=1&&n<=PLR.WARN){sndStep(false);haptic('tap')}
}
function plrDraw(o){
  const box=document.querySelector('.plr'); if(!box)return;
  if(box.classList.contains('swimp')&&!o.pos.end)return swimDraw(o);
  if((box.dataset.i==o.flat.length)!==o.pos.end){renderBg();return}      // the end has other buttons
  box.dataset.i=o.pos.i;
  const w=plrWords(o), m=plrMark(o).toFixed(2)+'%'; Object.keys(w).forEach(k=>brPut(k,w[k]));
  const big=document.getElementById('pl_big'), g=document.getElementById('pl_mark'); if(big)big.classList.toggle('long',w.pl_big.length>5);
  if(g&&g.style.left!==m){g.style.left=m;document.getElementById('pl_done').style.width=m}
}
/* After every draw (smoAfterRender, ui/sport-modes.js): the screen stays on while the player is open, or its tiles' and sets'
   menus over it (pltEditing), unless the person chose otherwise for the sport (plfScreen). The menus once let go of it, and
   iPhone's own Auto-Lock dimmed the phone mid-ride while the tiles were changed (Ivan, 29 Dec). */
function plrMount(){
  const x=smoRun(), r=x&&x.c&&!x.t1&&(document.querySelector('.plr')||typeof pltEditing==='function'&&pltEditing())?x:null, on=!!r&&plfScreen(r.c.k)!=='off'; if(on===PLRON)return;
  PLRON=on; brWake(on);
}
if(typeof setInterval==='function')setInterval(function(){if(typeof document!=='undefined'&&!document.hidden)plrTick()},PLR_TICK);
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('visibilitychange',function(){if(!document.hidden&&PLRON){brWake(true);plrTick()}});
  /* after a reload iOS holds the sound back until a tap: any tap while the workout is on the screen wakes it */
  ['touchend','click'].forEach(e=>document.addEventListener(e,function(){if(PLRON&&sndChoice('rest')!=='none')sndCtx()},true));
}
