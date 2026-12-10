/* OVERHUMAN — the running workout, outside the logger
   A workout is never interrupted by looking at something else. While one is
   open, every screen but the logger carries a bar above the tabs: what is
   being trained, the clock, the rest countdown, one tap back — and, apart
   from all that, a control to throw the workout away.
*/

/* Where the lifter was. Kept outside the app state on purpose: it is not data,
   it is the position of a finger, and it must not travel with an export. iOS
   kills a web app in the background without warning, so this is written as it
   changes, not on the way out. */
const UIKEY='overhuman.ui';
let LOGY=0;
function saveUI(){
  try{
    const top=NAV.length?NAV[NAV.length-1].screen:null;
    localStorage.setItem(UIKEY,JSON.stringify({tab:TAB,at:top==='log'||top==='finish'?top:null,y:LOGY}));
  }catch(e){}
}
/* On start, with a workout still open: back to the tab the lifter was on, and
   into the logger at the same scroll position if that is where they were. A
   workout found with no record of the place opens in the logger. */
function restoreUI(){
  if(!ST.draft)return;
  let u=null;
  try{u=JSON.parse(localStorage.getItem(UIKEY)||'null')}catch(e){}
  if(!u){NAV=[{screen:'log',params:{}}];return}
  /* The registry says which tabs come back and where an alias leads
     (ui/tabs.js). Friends used to be set here and then wiped by the next
     line, so a start from Friends landed on More with nothing open. */
  const r=tabResolve(u.tab);
  if(r)TAB=r.tab;
  LOGY=+u.y||0;
  NAV=u.at?[{screen:'log',params:{}}]:(r?r.nav:[]);
  if(u.at==='finish')NAV.push({screen:'finish',params:{}});
}
let UISCROLL=0;
window.addEventListener('scroll',function(){
  if(!ST.draft||!onLog())return;
  LOGY=window.scrollY;
  clearTimeout(UISCROLL);UISCROLL=setTimeout(saveUI,300);
},{passive:true});
/* iOS gives a page a last word when it is hidden, and often nothing after. */
document.addEventListener('visibilitychange',function(){if(document.hidden&&ST.draft){if(onLog())LOGY=window.scrollY;saveUI();save()}});
window.addEventListener('pagehide',function(){if(ST.draft){if(onLog())LOGY=window.scrollY;saveUI();save()}});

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
      '<span class="wktime"><b class="num" id="wkclock"></b><i class="num" id="wkrest"></i></span>'+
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
}
