/* OVERHUMAN — the running workout, outside the logger
   A workout is never interrupted by looking at something else. While one is
   open, every screen but the logger carries a bar above the tabs: what is
   being trained, the clock, the rest countdown, one tap back — and, apart
   from all that, a control to throw the workout away. A yoga, breathing or
   any other session with a clock has the same bar, and it folds to the side.
*/

/* Where the person was. Kept outside the app state on purpose: it is not
   data, it is the position of a finger, and it must not travel with an export.
   iOS kills a web app in the background without warning, so this is written
   as it changes — every navigation, every stop of a scroll, and the moment the
   page is hidden — not on the way out. Where to go with it on the next start
   is decided in core/resume.js (resumeTarget); this file only reads and
   writes it. */
const UIKEY='overhuman.ui';
let LOGY=0;
let UIYS=[];              // the scroll of each level of the stack: [tab page, first screen, …]
let RESUMED=false;        // this start came back to a recorded place (rule 3): no "carry on?" about forms
let RESUME_Y=null;        // the scroll to put back once the first draw is on screen
let RESUMED_BY='';        // which rule decided this start: first-run, link, place, workout, cold
function saveUI(){
  try{
    UIYS.length=NAV.length+1;
    for(let i=0;i<UIYS.length;i++)UIYS[i]=Math.max(0,Math.round(+UIYS[i]||0));
    localStorage.setItem(UIKEY,JSON.stringify({v:2,tab:TAB,nav:NAV.map(function(x){return {screen:x.screen,params:x.params||{}}}),
      ys:UIYS,logY:Math.round(LOGY),at:Date.now()}));
  }catch(e){}
}
/* Whether the address carries a link that decides where the app opens:
   a pulse action, Claude's request, Garmin's return, a friend's invitation,
   or the way back from signing in. */
function uiLinked(){return typeof location!=='undefined'&&/[?&](open|claude|garmin|add|signin|signin_error)=/.test(location.search||'')}
/* Whether the app can draw a screen of this name (the routes of viewFor). */
function uiKnownScreen(name){
  return /^[A-Za-z]+$/.test(name)&&viewFor.toString().indexOf("cur.screen==='"+name+"'")>=0;
}
function restoreUI(){
  let raw=null;try{raw=localStorage.getItem(UIKEY)}catch(e){}
  const to=resumeTarget(resumeRead(raw),Date.now(),{
    onboarding:!!onboardStep(),link:uiLinked(),draft:!!ST.draft,
    tab:tabResolve,
    cold:TABS[0].id,   // a cold start opens the first tab, Health (Ivan, 11 Dec)
    screen:uiKnownScreen});
  if(!to){RESUMED_BY=uiLinked()?'link':'first-run';return}
  RESUMED_BY=to.fresh?'place':ST.draft?'workout':'cold';
  TAB=to.tab;
  NAV=to.nav.map(function(x){return {screen:x.screen,params:Object.assign({},x.params)}});
  LOGY=to.logY||0;
  RESUMED=!!to.fresh;
  UIYS=(to.ys||[]).slice();
  /* Back from a restored screen returns to where the tab's own page was. */
  if(to.fresh&&NAV.length&&UIYS[0]!=null)ROOTY[TAB]=UIYS[0];
  const top=NAV.length?NAV[NAV.length-1].screen:null;
  RESUME_Y=top==='log'||top==='finish'?null:(to.y||0);
}
/* After the first draw: the scroll back where it was, and once more when
   photos have filled in and the page has grown — unless the person has
   scrolled in the meantime. */
function resumeScroll(){
  if(RESUME_Y==null)return;
  const y=RESUME_Y;RESUME_Y=null;
  window.scrollTo(0,y);
  const at=window.scrollY;
  setTimeout(function(){if(Math.abs(window.scrollY-at)<2&&Math.abs(window.scrollY-y)>=1)window.scrollTo(0,y)},450);
}
let UISCROLL=0;
window.addEventListener('scroll',function(){
  UIYS[NAV.length]=window.scrollY;
  if(ST.draft&&onLog())LOGY=window.scrollY;
  clearTimeout(UISCROLL);UISCROLL=setTimeout(saveUI,300);
},{passive:true});
/* iOS gives a page a last word when it is hidden, and often nothing after. */
document.addEventListener('visibilitychange',function(){if(document.hidden){UIYS[NAV.length]=window.scrollY;if(ST.draft&&onLog())LOGY=window.scrollY;saveUI();if(ST.draft)save()}});
window.addEventListener('pagehide',function(){UIYS[NAV.length]=window.scrollY;if(ST.draft&&onLog())LOGY=window.scrollY;saveUI();if(ST.draft)save()});

/* ---------- the bar ----------
   One bar for whatever runs with a clock: the gym workout (ST.draft) and a session of any other mode, breathing
   included (ST.settings.sportRun: domain/sport-modes.js, domain/breath.js). Ivan, 22 Dec: «коли ти виходиш з йоги
   в інше меню… повинна бути така ж логіка, як і на тренуваннях залом. Що ти можеш по кліку повернутися».
   When both run, the bar is about the one started last, the one being done now, and its first key opens the
   other, so neither is ever more than a tap away. A session that is stopped and not saved gives way to the gym.
   Folded (Ivan, 22 Dec: «плашка… мала б згортатися на сторону») it is a tab at a side edge with the clock
   alone: the rest while there is one. One choice for both kinds, kept as the view choice 'bar.fold'.
   The tab stands where the person put it (Ivan, 22 Dec: «По правій стороні або по лівій стороні тягати
   вверх-вниз»): 'bar.at' is the edge and how far up it is, a share of the way and never pixels, so another
   screen or a turned phone keeps it inside. The CSS (.wkbar.fold) turns the share into a place. */
ICON.toside='<path d="M4 12h11M10.5 7.5 15 12l-4.5 4.5M20 5v14"/>';      // to the edge, not «open»
const wkbFolded=()=>viewOf('bar.fold',0)===1;
function wkbPlace(){
  const m=/^([lr])@(0|1|0\.\d+)$/.exec(viewOf('bar.at',''));
  return m?{left:m[1]==='l',up:+m[2]}:{left:false,up:0};
}
function wkbPlaceSet(left,up){viewSet('bar.at',(left?'l':'r')+'@'+(Math.round(Math.max(0,Math.min(1,up))*1000)/1000))}
function wkbStand(el){
  const at=wkbPlace(); el.classList.toggle('atl',at.left); el.style.setProperty('--wkup',at.up);
}
/* What runs, the first one first: 'gym', 'run'. */
function wkbKinds(){
  const d=ST.draft, r=smoRun(), k=[]; if(d)k.push('gym'); if(r)k.push('run');
  return d&&r&&!r.t1&&r.t0>new Date(d.started).getTime()?k.reverse():k;
}
function workoutBarShown(){
  const kinds=wkbKinds(); if(!kinds.length)return false;
  const top=NAV.length?NAV[NAV.length-1].screen:null;
  if(top==='log'||top==='finish'||top==='srun')return false;
  /* The logger's own steps (the swap screen, the search reached from it) are
     part of the logger: the bar would cover their last rows (Ivan, 7 Dec). */
  if(top==='swap'||document.body.classList.contains('search-open'))return false;
  /* A step with its own bottom bar (a portion, a new exercise) owns the bottom
     edge until it is left: the bar would otherwise lie on top of its button. */
  return !document.querySelector('.k-screen.has-bar');
}
/* What the bar says of the session at this moment. Every figure is read from stored timestamps. A breathing
   session whose last breath has closed reads as finished; its own screen is what ends it (ui/breath.js). */
function wkbRun(now){
  const r=smoRun(); if(!r)return null;
  const br=r.br, T=br?brTotal(br.sec,br.min).sec:0, over=!!r.t1||breathDue(r,now), s=breathSec(r,now);
  return{title:br?breathName(br.k):smoName(r.k),calm:over||!!r.tp,
    clock:over?fmtClock(br?Math.min(T,s):s):fmtClock(br?Math.ceil(T-s):s),note:br&&!over?t('wkb.left'):'',
    sub:over?t('wkb.toSave'):r.tp?t('breath.paused'):br?t(BR_WORD[brAt(br.sec,s).k])+' · '+t('breath.title'):t('smode.since',{t:smoHM(r.t0)})};
}
/* A name the app made (a catalogue movement, a day of a ready plan) is stored in Ukrainian and read through tr(),
   as on every screen. One tr() would change only in part is the person's own wording: it stays as typed. */
function wkbName(s){const x=tr(s);return/\p{Script=Cyrillic}/u.test(x)?s:x}
function wkbGym(){
  const d=ST.draft, c=draftCursor(d);
  return{title:wkbName(c?exTitle(c.exId):draftTitle(d)),
    sub:(c?(c.si<0?t('wkb.allDone'):c.warm?t('wkb.warm'):t('wkb.setOf',{n:c.n,of:c.work})):t('wkb.none'))+' · '+wkbName(draftTitle(d))};
}
/* Back to the session's own screen: the one already open further down, or on top of where the person is. */
function openRun(){
  if(!smoRun())return;
  const i=NAV.map(x=>x.screen).lastIndexOf('srun');
  if(i>=0)NAV.length=i+1;else NAV.push({screen:'srun',params:{}});
  render();
}
function cancelRun(){
  const r=smoRun(); if(!r)return;
  confirmSheet(t('smode.discardT'),t('wkb.dropB'),t('smode.discardOk'),function(){
    uiFormDone('srun:'+r.t0); smoRunClear(); NAV=NAV.filter(x=>x.screen!=='srun'); render();
  });
}
function renderWorkoutBar(){
  let el=$('#wkbar');
  const show=workoutBarShown(), fold=show&&wkbFolded();
  document.body.classList.toggle('haswk',show);
  document.body.classList.toggle('wkfold',fold);
  if(!show){if(el)el.remove();return}
  const kinds=wkbKinds(), gym=kinds[0]==='gym', o=gym?wkbGym():wkbRun(Date.now());
  if(!el){el=document.createElement('div');el.id='wkbar';el.className='wkbar';document.body.appendChild(el);wkbSwipe(el)}
  if(el.held&&fold&&el.classList.contains('fold'))return tickWorkoutBar();   // under the finger: not redrawn
  el.classList.toggle('fold',fold); wkbStand(el);
  const btn=(cls,fn,label,body)=>'<button type="button" class="'+cls+'" onclick="'+fn+'" aria-label="'+esc(label)+'">'+body+'</button>';
  const open=k=>k==='gym'?'openLog()':'openRun()', back=k=>t(k==='gym'?'wkb.back':'wkb.backRun');
  const dot='<span class="wkdot" aria-hidden="true"></span>';
  if(fold)el.innerHTML=btn('wktab','wkbFold(0)',t('wkb.unfold'),
    dot+'<span class="wkt" aria-hidden="true">'+icon('timer',16)+'</span><b class="num" id="wkclock"></b>');
  else el.innerHTML=
    (kinds[1]?btn('wkalt',open(kinds[1]),back(kinds[1]),icon(smoIc(gym?smoRun().k:'gym'),20)):'')+
    btn('wkmain',open(kinds[0]),back(kinds[0]),(kinds[1]?'':dot)+
      '<span class="wktxt"><b>'+esc(o.title)+'</b><i id="wksub">'+esc(o.sub)+'</i></span>'+
      '<span class="wktime"><b class="num" id="wkclock"></b><i class="num" id="wkrest"></i><i class="num wkset" id="wkset"></i></span>')+
    btn('wkfoldb','wkbFold(1)',t('wkb.fold'),icon('toside',18))+
    btn('wkx',gym?'cancelDraft()':'cancelRun()',t(gym?'wkb.discard':'wkb.discardRun'),icon('trash',18));
  tickWorkoutBar();
}
/* Folding is the person's own tap or swipe; only then does anything slide (and not with reduce-motion).
   side: the edge it was thrown at (-1 left, 1 right); with none it goes back to the edge it stood at. */
function wkbFold(on,side){
  if(on&&side)wkbPlaceSet(side<0,wkbPlace().up);
  viewSet('bar.fold',on?1:0); haptic('tap'); renderWorkoutBar();
  const el=$('#wkbar'); if(!el)return;
  el.style.transform=''; el.style.transition='';
  el.classList.remove('wkmv'); void el.offsetWidth; el.classList.add('wkmv');
  const b=el.querySelector(on?'.wktab':'.wkmain'); if(b)b.focus({preventScroll:true});
}
/* The room the tab has: the lowest and the highest top on this screen, and the whole way the share is taken of
   (longer than the room where a screen's bar is taller). Read off the CSS itself, so there is one rule. */
function wkbRoom(el){
  const top=u=>{el.style.setProperty('--wkup',u);return el.getBoundingClientRect().top};
  const low=top(0), high=top(1), way=(low-top(.25))*4;
  el.style.setProperty('--wkup',wkbPlace().up);
  return{low:low,high:high,way:Math.max(1,way)};
}
/* The bar: a sideways throw folds it to that edge; a drag up or down on it is the page's own scroll
   (touch-action in the CSS).
   The tab: it is picked up and goes wherever the finger goes. Let go, it glides to the nearer side, a throw
   counting for where it was heading, at the height it was let go. A short quick flick inward still opens it.
   Under 8 px of travel either one is a tap. */
const WKB_FLICK=300;                     // ms: longer than this in the hand is carrying, not a flick
function wkbSwipe(el){
  if(!el.addEventListener)return;
  let x0=null,y0=0,dx=0,dy=0,t0=0,id=null,on=false,at=0,fold=false,from=null,room=null,trail=[];
  /* The left edge: the screen's, or the sidebar's on a wide window. */
  const wall=()=>{const s=document.querySelector('nav.tabbar'),r=s&&s.getBoundingClientRect();return r&&r.left<=0&&r.width<innerWidth/2?r.right:0};
  el.addEventListener('pointerdown',function(e){
    if(x0!=null||(e.pointerType==='mouse'&&e.button!==0))return;
    x0=e.clientX;y0=e.clientY;dx=dy=0;t0=e.timeStamp;id=e.pointerId;on=false;at=0;fold=wkbFolded();trail=[]});
  el.addEventListener('pointermove',function(e){
    if(x0==null||e.pointerId!==id)return;
    dx=e.clientX-x0;dy=e.clientY-y0;
    if(!on){
      if(fold?Math.hypot(dx,dy)<8:Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy))return;
      on=true;try{el.setPointerCapture(id)}catch(_){}
      el.classList.remove('wkmv');el.style.transition='none';el.style.transform='';
      if(fold){el.held=true;room=wkbRoom(el);from=el.getBoundingClientRect();el.classList.add('held')}
    }
    if(!fold){el.style.transform='translateX('+dx+'px)';return}
    trail.push([e.timeStamp,e.clientX]);while(trail.length>2&&e.timeStamp-trail[0][0]>100)trail.shift();
    const L=wall(), x=Math.max(L,Math.min(innerWidth-from.width,from.left+dx)), y=Math.max(room.high,Math.min(room.low,from.top+dy));
    el.style.transform='translate('+(x-from.left)+'px,'+(y-from.top)+'px)';
  });
  const end=function(e){
    if(x0==null||e.pointerId!==id)return;
    x0=null; const up=e.type==='pointerup';
    /* Its touch is kept from the browser (below), so a finger's tap is answered here. */
    if(!on){if(fold&&up&&e.pointerType==='touch'){at=Date.now();wkbFold(0)}return}
    on=false; at=Date.now(); el.held=false; el.classList.remove('held');
    if(!fold){
      if(up&&Math.abs(dx)>=48)return wkbFold(1,dx);
      el.style.transition=islandCalm()?'none':'transform .2s ease-out'; el.style.transform='';return;
    }
    const was=el.getBoundingClientRect(), L=wall(), mid=(L+innerWidth)/2, c=was.left+was.width/2, left=wkbPlace().left;
    if(up&&(left?dx:-dx)>=24&&Math.abs(dx)>Math.abs(dy)&&e.timeStamp-t0<WKB_FLICK&&(c<mid)===left)return wkbFold(0);
    if(up){
      const a=trail[0], z=trail[trail.length-1], v=z&&z[0]>a[0]&&e.timeStamp-z[0]<80?(z[1]-a[1])/(z[0]-a[0]):0;
      wkbPlaceSet(c+v*120<mid,(room.low-was.top)/room.way); haptic('tap');
    }
    /* From where the finger left it to where it now stands. */
    el.style.transform='';renderWorkoutBar();
    if(islandCalm())return;
    const to=el.getBoundingClientRect();
    el.style.transform='translate('+(was.left-to.left)+'px,'+(was.top-to.top)+'px)';void el.offsetWidth;
    el.style.transition='transform .32s cubic-bezier(.2,.9,.25,1)';el.style.transform='';
  };
  el.addEventListener('pointerup',end); el.addEventListener('pointercancel',end);
  /* The tab stands at the very edge, where iOS starts its own swipe back: the touch is the tab's alone. */
  el.addEventListener('touchstart',function(e){if(wkbFolded()&&e.cancelable)e.preventDefault()},{passive:false});
  /* The click that follows a flick belongs to the flick. */
  el.addEventListener('click',function(e){if(at&&Date.now()-at<400){at=0;e.preventDefault();e.stopPropagation()}},true);
}
/* A rest that has just run out, for a folded bar: the sound and the haptic are the timer's own on every screen
   (screen-train.js restCue); the tab turns over and says it for a few seconds. */
let WKBREST=0;
const WKB_SAY=5000;
function tickWorkoutBar(){
  const c=$('#wkclock'); if(!c)return;
  const now=Date.now(), el=$('#wkbar'), fold=el.classList.contains('fold'), gym=wkbKinds()[0]==='gym', dot=el.querySelector('.wkdot');
  const put=(e,x)=>{if(e&&e.textContent!==x)e.textContent=x};
  if(!gym){
    const o=wkbRun(now); if(!o)return;
    put(c,o.clock); put($('#wksub'),o.sub); put($('#wkset'),o.note);
    const r=$('#wkrest'), se=$('#wkset'); if(r)r.hidden=true; if(se)se.hidden=!o.note;
    if(dot)dot.classList.toggle('calm',o.calm); el.classList.remove('resting','restend');
    return;
  }
  const d=ST.draft, left=restLeft(d.rest,now), r=$('#wkrest');
  /* A set timer that runs or stands paused (screen-train.js stim*). */
  const st=d.stimer, sl=st?stimLeft(st,now):0, se=$('#wkset');
  if(left)WKBREST=d.rest.end;
  const say=fold&&!left&&WKBREST>0&&now>=WKBREST&&now-WKBREST<WKB_SAY;
  if(!left&&!say)WKBREST=0;
  put(c,say?t('wkb.restOver'):fmtClock(fold&&left?left:fold&&sl?sl:elapsedSec(d.started,now)));
  el.classList.toggle('resting',fold&&!!left); el.classList.toggle('restend',say);
  if(r){put(r,left?t('wkb.rest',{t:fmtClock(left)}):'');r.hidden=!left}
  if(se){put(se,sl?t('stim.bar',{t:fmtClock(sl)}):'');se.hidden=!sl}
}
/* The gym's clock is moved by tickWorkout (screen-train.js), which stands still without a workout. */
setInterval(function(){if(!ST.draft||wkbKinds()[0]!=='gym')tickWorkoutBar()},1000);
