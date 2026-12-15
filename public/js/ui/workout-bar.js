/* OVERHUMAN — the running workout, outside the logger
   A workout is never interrupted by looking at something else. While one is
   open, every screen but the logger carries a bar above the tabs: what is
   being trained, the clock, the rest countdown, one tap back — and, apart
   from all that, a control to throw the workout away.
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
    cold:ndOn()?TABS[0].id:RESUME_COLD_TAB,   // the beta opens its first tab, Health (Ivan, 11 Dec)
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

/* ---------- the bar ---------- */
function workoutBarShown(){
  if(!ST.draft)return false;
  const top=NAV.length?NAV[NAV.length-1].screen:null;
  if(top==='log'||top==='finish')return false;
  /* The logger's own steps (the swap screen, the search reached from it) are
     part of the logger: the bar would cover their last rows (Ivan, 7 Dec). */
  if(top==='swap'||document.body.classList.contains('search-open'))return false;
  /* A step with its own bottom bar (a portion, a new exercise) owns the bottom
     edge until it is left: the bar would otherwise lie on top of its button. */
  return !document.querySelector('.k-screen.has-bar');
}
function renderWorkoutBar(){
  let el=$('#wkbar');
  const show=workoutBarShown();
  document.body.classList.toggle('haswk',show);
  if(!show){if(el)el.remove();return}
  const d=ST.draft, c=draftCursor(d);
  if(!el){el=document.createElement('div');el.id='wkbar';el.className='wkbar';document.body.appendChild(el)}
  const where=c?(c.si<0?t('wkb.allDone'):c.warm?t('wkb.warm'):t('wkb.setOf',{n:c.n,of:c.work})):t('wkb.none');
  el.innerHTML=tr(
    '<button class="wkmain" onclick="openLog()" aria-label="Повернутись до тренування">'+
      '<span class="wkdot" aria-hidden="true"></span>'+
      '<span class="wktxt"><b>'+esc(c?exTitle(c.exId):draftTitle(d))+'</b>'+
      '<i>'+where+' · '+esc(draftTitle(d))+'</i></span>'+
      '<span class="wktime"><b class="num" id="wkclock"></b><i class="num" id="wkrest"></i><i class="num wkset" id="wkset"></i></span>'+
    '</button>'+
    '<button class="wkx" onclick="cancelDraft()" aria-label="Відхилити тренування" title="Відхилити тренування">'+
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+
      '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12M9 7V4h6v3"/></svg></button>');
  tickWorkoutBar();
}
/* Both figures are read from stored timestamps each time (domain/session.js). */
function tickWorkoutBar(){
  const d=ST.draft, c=$('#wkclock'); if(!d||!c)return;
  const now=Date.now(), left=restLeft(d.rest,now), r=$('#wkrest');
  c.textContent=fmtClock(elapsedSec(d.started,now));
  if(r){r.textContent=left?tr('Відпочинок')+' '+fmtClock(left):'';r.hidden=!left}
  /* A set timer that runs or stands paused (screen-train.js stim*). */
  const st=d.stimer, sl=st?stimLeft(st,now):0, se=$('#wkset');
  if(se){se.textContent=sl?t('stim.bar',{t:fmtClock(sl)}):'';se.hidden=!sl}
}
