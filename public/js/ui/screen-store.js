/* OVERHUMAN — the programme library: every ready programme of every sport on one page, filtered by sport and goal
   (Ivan, 29 Dec: «десь треба зробити оце ж магазин програми, як Training Peaks»).

     store {sc}     the library; sc opens it on one sport (from that sport's page)

   As TrainingPeaks' plan store, Runna's plan list and LADDER's teams do it (their App Store screens, 29 Dec): one list of
   plans, a sport and a goal to narrow it, each plan with its length, days a week and what it asks of you, and the one that
   fits you now on top. Ours are the programmes already in the app, drawn by their own counters: the gym's from
   domain/programs.js, running, cycling and swimming from domain/start-plan.js and domain/start-free.js. Opening one goes
   where its own screen already was (the gym's programme page, the plan-to-a-start questions), so nothing is built twice.

   Where a programme comes from is a shelf. Ours is the one today; a coach's shelf joins STORE_SHELVES once coaches are
   released (their own update, on the coach branch: docs/team/specs/coach-accounts.md) with the same entry shape and its own
   `by`, and the page gains a section. Everything here is free (Ivan, 29 Dec: «вони мають бути безкоштовні… принаймні поки
   що»): no price and no plan's mark on a card. Starting a plan still asks for room as every way into one does (one plan below
   Max, splRoom in ui/screen-start.js), the rule of the plans themselves, not of the library.
   The filters are TrainingPeaks' (sport, goal, length, how much a week) with the app's own sliders: days a week, and weeks.

   Layer rule: a reading does not write. The filters are view choices (viewOf / viewSet). */

const STORE_SPORTS=['all','gym','run','bike','swim'];
const STORE_GOALS=['all','race','fit','work','muscle','home'];
const STORE_IC={gym:'gym',run:'run',bike:'bike',swim:'swim'};
const STORE_SN={all:'store.s_all',gym:'store.s_gym',run:'store.s_run',bike:'store.s_bike',swim:'store.s_swim'};
const STORE_GN={all:'store.g_all',race:'store.g_race',fit:'store.g_fit',work:'store.g_work',muscle:'store.g_muscle',home:'store.g_home'};
const storeSport=p=>{const v=p&&p.sc||viewOf('store.sport','all');return STORE_SPORTS.indexOf(v)>=0?v:'all'};
const storeGoal=()=>{const v=viewOf('store.goal','all');return STORE_GOALS.indexOf(v)>=0?v:'all'};
/* The sliders: at most this many days a week, at most this many weeks; the top stop of each is "any". */
const STORE_DAYS={LO:2,HI:7}, STORE_WKS={LO:4,HI:20,STEP:2};
const storeDays=()=>{const v=viewOf('store.days',STORE_DAYS.HI);return v>=STORE_DAYS.LO&&v<=STORE_DAYS.HI?Math.round(v):STORE_DAYS.HI};
const storeWks=()=>{const v=viewOf('store.weeks',STORE_WKS.HI);return v>=STORE_WKS.LO&&v<=STORE_WKS.HI?Math.round(v):STORE_WKS.HI};
/* named functions, not arrows: the slider finds its words by name on window (splSlider) */
function storeDaysTx(v){return v>=STORE_DAYS.HI?t('store.anyDays'):t('store.daysUp',{n:v})}
function storeWksTx(v){return v>=STORE_WKS.HI?t('store.anyWks'):t('store.wksUp',{n:v})}
/* an entry with no fixed number (a plan without an end, one's own day) is never filtered out by it */
const storeKept=(e,d,w)=>!(e.per&&d<STORE_DAYS.HI&&e.per>d)&&!(e.wks&&w<STORE_WKS.HI&&e.wks>w);

/* ---------- our shelf ---------- */
/* One entry: {id, sc, goal, name, what, meta, tag, max, route, go}. route: the weeks as kilometres, for the small line. */
function storeGym(){
  return PROGRAMS.map(p=>{
    if(p.spec)return{id:'gym:'+p.id,sc:'gym',goal:'muscle',name:t('store.focus'),what:t('store.focusIn'),meta:t('start.nd',{n:p.per}),per:p.per,go:()=>libPick(p.id)};
    const r=programPlan(p.id,null,p.per);
    return{id:'gym:'+p.id,sc:'gym',goal:p.home?'home':'muscle',name:lkName(p.id),what:LK_IN[p.id]?t(LK_IN[p.id]):'',
      meta:t('start.nd',{n:r.n})+' · '+t('time.min',{n:timeRange(r.days)})+' · '+lkFreqS(r),per:r.n,go:()=>libPick(p.id)};
  });
}
function storeEndur(sc){
  const L=[], wk=(n,d)=>t('spown.weeksN',{n})+' · '+t('spown.daysWk',{n:d}), sw=sc==='swim', bk=sc==='bike';
  stpGoals(sc).forEach(row=>{const km=row[0], g=stpGoal(sc,km), r=splProg(sc,km), no=r&&r.need;
    L.push({id:sc+':'+km,sc,goal:'race',name:splWhat(km),what:t('splan.needOk',{w:splN(g.week)}),meta:r&&r.n?wk(r.n,r.days):'',per:r&&r.days,wks:r&&r.n,
      tag:!r||no&&!(r.has>0)?'':!no?t('spown.ready'):no==='week'?t('spown.moreWeek',{v:splN(Math.ceil((r.of-r.has)*10)/10)}):t('spown.moreLong',{v:splN(r.of)}),
      route:r&&r.l,go:()=>splDist(sc,km),km});
  });
  if(sc==='run')L.push({id:'run:trail',sc,goal:'race',name:t('sfree.trail'),what:t('sfree.trailSub'),meta:'',go:()=>stfGo('run','trail')});
  if(bk){
    L.push({id:'bike:mount',sc,goal:'race',name:t('bkfree.mount'),what:t('bkfree.mountSub'),meta:'',go:bkfMountGo});
    BKF_MODES.forEach(m=>L.push({id:'bike:'+m,sc,goal:'fit',name:stmName(m),what:t({lift:'bkfree.liftSub',climb:'bkfree.climbSub',time:'bkfree.timeSub',form:'bkfree.formSub'}[m]),meta:'',tag:stpStop(sc)?t('sfree.baseFew'):'',wks:BKF[m].WEEKS,go:()=>stfGo(sc,m)}));
    L.push({id:'bike:c25k',sc,goal:'fit',name:t('bkfree.zero'),what:t('bkfree.zeroSub2'),meta:t('bkfree.zeroSub'),tag:t('bkfree.zeroTag'),per:BKF_ZERO.DAYS,wks:BKF_ZERO.WEEKS.length,go:()=>stfGo(sc,'c25k')});
  }else L.push({id:sc+':c25k',sc,goal:'fit',name:t(sw?'sfree.swim0':'sfree.c25k'),what:t(sw?'sfree.swim0Sub2':'sfree.c25kSub2'),meta:t(sw?'sfree.swim0Sub':'sfree.c25kSub'),
    tag:stpBase(sc).level==='new'||stpStop(sc)?t(sw?'sfree.swim0Tag':'sfree.c25kTag'):'',per:sw?STF_SWIM0.DAYS:STF_C25K.DAYS,wks:(sw?STF_SWIM0:STF_C25K).WEEKS.length,go:()=>stfGo(sc,'c25k')});
  if(sw)SWF_MODES.forEach(m=>L.push({id:'swim:'+m,sc,goal:'fit',name:stmName(m),what:t(SWF_SUB[m]),meta:'',tag:stpStop(sc)?t('sfree.baseFew'):'',wks:SWF[m].WEEKS,go:()=>stfGo(sc,m)}));
  L.push({id:sc+':base',sc,goal:'fit',name:t(splS(sc,'sfree.base','sfree.base_bike','sfree.base_swim')),what:t('sfree.baseSub'),meta:'',
    tag:sc==='run'&&stpStop(sc)?t('sfree.baseFew'):'',go:()=>stfGo(sc,'base')});
  STF_SOLO[sc].forEach(km=>{const n=stfWks(km,sc);
    L.push({id:sc+':solo'+km,sc,goal:'fit',name:t(splS(sc,'sfree.solo','sfree.solo_bike','sfree.solo_swim'),{what:splWhat(km).replace(' ','\u00a0')}),what:t(splS(sc,'store.soloIn','store.soloIn_bike','store.soloIn_swim')),
      meta:t('sfree.soloSub',{n}),wks:n,go:()=>stfSolo(sc,km)})});
  /* the ready workouts of the sport, one at a time, as on its page (STW_TPL, domain/workout-build.js) */
  calTplKeys(sc).forEach(k=>{const w=calTplOnce(k,sc), x={src:'stw',sport:sc,date:today(),steps:w.steps,name:calTplName(k,sc)};
    L.push({id:sc+':w'+k,sc,goal:'work',name:calTplName(k,sc),what:calLine(x)||'',meta:'',graph:calGraph(x,26),go:()=>{go('calAdd',{sport:sc,only:'ready'});calTplSheet(k)}})});
  /* nothing to a race is within reach yet: the ways to begin come first (Runna's list starts the same way) */
  return L.some(e=>e.route)?L:L.filter(e=>e.goal==='fit').concat(L.filter(e=>e.goal!=='fit'));
}
const storeOurs=()=>storeGym().concat(...STP_SPORTS.map(storeEndur));
/* Where programmes come from: ours now; a coach's shelf is added here on the coach branch. */
const STORE_SHELVES=[{by:'oh',get:storeOurs}];
const storeAll=()=>[].concat(...STORE_SHELVES.map(s=>s.get().map(e=>Object.assign({by:s.by},e))));

/* ---------- the one that fits you now ---------- */
/* The sport done most in the last four weeks: gym sessions against activities of each sport. None: no pick. */
function storeMine(){
  const from=addDays(today(),-28), n={gym:(ST.sessions||[]).filter(s=>s.date>=from&&!s.planned).length};
  (ST.activities||[]).forEach(a=>{if(a.date<from)return;const s=sportOfAct(a);if(STP_SPORTS.indexOf(s)>=0)n[s]=(n[s]||0)+1});
  const best=Object.keys(n).sort((a,b)=>n[b]-n[a])[0];
  return best&&n[best]>=STORE_FIT.MIN?{sc:best,n:n[best]}:null;
}
/* Four weeks, at least four sessions of it: less than one a week says nothing about the days kept. */
const STORE_FIT={MIN:4,WEEKS:4};
/* The gym: the written week with as many days as the person trains a week now, never the weaker split by groups. */
function storeFitGym(L,m){
  const per=Math.max(3,Math.min(6,Math.round(m.n/STORE_FIT.WEEKS))), G=L.filter(e=>e.sc==='gym'&&e.goal==='muscle'&&e.id!=='gym:bro5'&&e.id!=='gym:uls');
  const e=G.slice().sort((a,b)=>Math.abs(a.per-per)-Math.abs(b.per-per))[0];
  return e?{e,why:t('store.whyGym',{n:per})}:null;
}
/* Endurance: the longest race distance the person is ready for now, as the plan screen picks it (splProgs). */
function storeFitEndur(L,sc){
  const R=L.filter(e=>e.sc===sc&&e.goal==='race'&&e.km&&e.route), e=R.filter(x=>x.km>=(sc==='swim'?1.5:10)).pop()||R[0];
  return e?{e,why:t('spown.fits')}:null;
}
function storeFit(L,sc){
  const m=storeMine(); if(!m||sc!=='all'&&sc!==m.sc)return null;
  return m.sc==='gym'?storeFitGym(L,m):storeFitEndur(L,m.sc);
}

/* ---------- drawing ---------- */
const storeDom=id=>String(id).replace(/[^A-Za-z0-9]/g,'_');
function storeCard(e,top){
  const pic=e.graph?'<span class="st-graph">'+e.graph+'</span>':e.sc==='gym'?(e.per?fsWeek({per:e.per}):''):e.route?splRoute(e.route,{w:300,h:32,id:'st'+safeId(e.id)}):'';
  return'<button type="button" class="lk-prog st-card'+(top?' st-top':'')+'"'+sportAttr(e.sc)+' id="st_'+storeDom(e.id)+'" onclick="storeOpen(\''+esc(e.id)+'\')">'+
    (top?'<span class="st-for"><span class="st-tag on">'+esc(t('store.forYou'))+'</span><small>'+esc(top)+'</small></span>':'')+
    '<span class="fs-wt"><b class="fs-t"><span class="st-ic" aria-hidden="true">'+icon(STORE_IC[e.sc],18)+'</span>'+esc(e.name)+'</b>'+
      (e.what?'<small class="lk-what">'+esc(e.what)+'</small>':'')+(e.meta?'<small>'+esc(e.meta)+'</small>':'')+
      (e.tag&&!top?'<span class="st-tag">'+esc(e.tag)+'</span>':'')+'</span>'+pic+'</button>';
}
/* Build one's own: the gym's editor, or the plan questions of that sport with the distance field. */
function storeOwn(sc){
  return uiList([uiRow({raw:true,cls:'st-own',attr:'id="st_own_'+sc+'"',pic:'<span class="k-ic st-plus" aria-hidden="true">'+icon('plus',20)+'</span>',
    label:esc(t('store.own')),sub:esc(t(sc==='gym'?'store.ownGym':'store.ownEnd')),chev:true,onclick:sc==='gym'?'mbQuick()':"storeOwnGo('"+sc+"')"})]);
}
const STORE_FEW=3;   // a sport's first programmes under "All"; the rest are one tap on its chip
function viewStore(p){
  const sc=storeSport(p), goal=storeGoal(), D=storeDays(), W=storeWks(), L=storeAll().filter(e=>storeKept(e,D,W)), inSc=L.filter(e=>sc==='all'||e.sc===sc), has=g=>g==='all'||inSc.some(e=>e.goal===g);
  const g=has(goal)?goal:'all', shown=inSc.filter(e=>g==='all'||e.goal===g), fit=g==='all'?storeFit(L,sc):null;
  /* the sport is the page's mode, the app's one switch pinned under Back; a goal narrows one sport, so it shows with one */
  const seg=uiSeg({id:'store_sc',pin:true,label:t('store.filters'),cur:sc,act:'storeSportSet({v})',items:STORE_SPORTS.map(k=>[k,t(STORE_SN[k]),STORE_IC[k]||''])});
  const goals=STORE_GOALS.filter(has);
  /* one row that slides sideways, the same switch as the sport above it (Ivan, 29 Dec, of the chips in two rows: «Це слайдером») */
  const chips=sc==='all'||goals.length<3?'':uiSeg({id:'store_goal',label:t('store.goal'),cur:g,act:'storeGoalSet({v})',items:goals.map(k=>[k,t(STORE_GN[k])])});
  const secs=(sc==='all'?['gym'].concat(STP_SPORTS):[sc]).map(k=>{
    const E=shown.filter(e=>e.sc===k&&(!fit||e!==fit.e)); if(!E.length)return'';
    const few=sc==='all'&&E.length>STORE_FEW;
    return'<section class="k-group st-sec" id="st_sec_'+k+'">'+(sc!=='all'?'':'<div class="k-sec st-h"><span>'+esc(t(STORE_SN[k]))+'</span>'+
      (few?'<button type="button" class="linkbtn" id="st_more_'+k+'" onclick="storeSportSet(\''+k+'\')">'+esc(t('store.allN',{n:E.length}))+'</button>':'')+'</div>')+
      '<div class="lk-progs">'+(few?E.slice(0,STORE_FEW):E).map(e=>storeCard(e)).join('')+'</div>'+(sc==='all'?'':storeOwn(k))+'</section>';
  }).join('');
  return lkPage('st',lkHead('navBack()')+'<h1 class="fs-h1">'+esc(t('store.title'))+'</h1><p class="fs-sub">'+esc(t('store.sub'))+'</p>'+
    /* days a week and weeks are a programme's; a list of single workouts has neither */
    seg+(g==='work'?'':'<div class="st-sl" id="st_sl"'+(sc==='all'?'':sportAttr(sc))+'>'+splSlider({id:'st_days',label:t('store.days'),lo:STORE_DAYS.LO,hi:STORE_DAYS.HI,step:1,v:D,fmt:'storeDaysTx',sub:'',put:"storeSlide('days',+this.value)"})+
      splSlider({id:'st_wks',label:t('store.wks'),lo:STORE_WKS.LO,hi:STORE_WKS.HI,step:STORE_WKS.STEP,v:W,fmt:'storeWksTx',sub:'',put:"storeSlide('weeks',+this.value)"})+'</div>')+(chips?'<div class="st-filt" id="st_filt">'+chips+'</div>':'')+
    (fit?'<section class="k-group" id="st_fit">'+storeCard(fit.e,fit.why)+'</section>':'')+
    (secs||'<div class="card"><p class="spl-p">'+esc(t('store.none'))+'</p></div>'));
}

/* ---------- taps ---------- */
function storeSportSet(v){
  if(STORE_SPORTS.indexOf(v)<0)return;
  const cur=NAV[NAV.length-1]; if(cur&&cur.screen==='store')cur.params=Object.assign({},cur.params,{sc:''});
  viewSet('store.sport',v);haptic('tap');render();window.scrollTo(0,0);
}
function storeSlide(k,v){if(k!=='days'&&k!=='weeks'||!(v>0))return;viewSet('store.'+k,v);render()}
function storeGoalSet(v){if(STORE_GOALS.indexOf(v)<0)return;viewSet('store.goal',v);haptic('tap');render()}
/* A plan of an endurance sport needs room first (one plan below Max, ui/screen-start.js), as every way into one asks. */
function storeOpen(id){
  const e=storeAll().find(x=>x.id===id); if(!e)return;
  if(e.sc!=='gym'&&!splRoom(e.sc)){proOpen('start');return}
  e.go();
}
function storeOwnGo(sc){if(!splRoom(sc)){proOpen('start');return}splNew(sc)}
/* The way in from another screen: a row, the same everywhere. */
const storeRow=sc=>uiRow({raw:true,attr:'id="st_row'+(sc?'_'+sc:'')+'"',pic:uiPic('diary'),label:esc(t('store.title')),sub:esc(t('store.rowSub')),chev:true,onclick:"go('store'"+(sc?",{sc:'"+sc+"'}":'')+')'});
