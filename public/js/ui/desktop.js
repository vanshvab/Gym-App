/* OVERHUMAN — the wide-screen layer (behaviour)

   The looks are CSS, in the desktop block at the end of <head> in index.html:
   from 768 px a sheet is a centred dialog and things answer the mouse; from
   1024 px the tab bar is a sidebar; from 1280 px the tab dashboards lay their
   sections out in two columns. This file holds the few things CSS cannot do,
   and does nothing at all under 768 px, so a phone is exactly what it was.

     a dialog is a dialog   role, aria-modal, its title as its name; focus goes
                            into it, the page behind is inert, Escape closes it
                            and focus returns to what opened it.
     Escape on the search   the same as its Back button.
     two columns            a tab's own screen (not a pushed one) is cut into
                            its sections — a section title and what follows it
                            up to the next — and the sections flow in two
                            balanced columns. Nothing is redrawn and nothing is
                            cloned: the screen's own nodes are moved into
                            wrappers, in their order, so ids, handlers and
                            the reading order stay as they were.

   Screens are never edited for the desktop. A screen that should not be split
   says so with data-desk="1" on its root. */

const DESK_WIDE='(min-width:768px)', DESK_COLS='(min-width:1280px)';
/* Tabs whose own screen is a dashboard of independent cards. */
const DESK_COL_TABS=tabIds(x=>x.desk);   // the registry, ui/tabs.js
/* What opens a section, and what stays above the columns at full width. */
const DESK_SEC='.sectitle,.sechead,.k-sec';
const DESK_HEAD='.k-tgroup,.daystrip,.mehead,.mestats,.backlink';

let DESKVIEW=null, DESKFOCUS=null, DESKBUSY=false, DESKINERT=false, DESKNAME=null;

function deskOn(q){return typeof window!=='undefined'&&window.matchMedia&&window.matchMedia(q||DESK_WIDE).matches}

/* ---- dialogs ---- */
const DESK_INERT=['#view','#dkside','.appbar','#tabbar','#wbar'];
function deskInert(on){
  DESKINERT=!!on;
  DESK_INERT.forEach(function(s){const e=document.querySelector(s);if(e)e.inert=!!on});
}
function deskSheetOpened(scrim){
  const sh=scrim.querySelector('.sheet'); if(!sh)return;
  sh.setAttribute('role','dialog');sh.setAttribute('aria-modal','true');sh.tabIndex=-1;
  deskSheetName(sh);
  /* sheet() replaces the content of an open sheet in place: name it again. */
  if(DESKNAME)DESKNAME.disconnect();
  const c=sh.querySelector('.sheetc');
  if(c){DESKNAME=new MutationObserver(function(){deskSheetName(sh)});DESKNAME.observe(c,{childList:true})}
  if(!DESKFOCUS){const a=document.activeElement;DESKFOCUS=(a&&a!==document.body)?a:null}
  deskInert(true);
  /* The dialog itself takes focus, not its first field: Tab goes on from
     there, and nothing is typed into or pressed by accident. */
  try{sh.focus({preventScroll:true})}catch(e){}
}
/* The sheet's first heading names it; a sheet whose content is replaced in
   place (sheet() keeps the scrim) is named again. */
function deskSheetName(sh){
  const h=sh.querySelector('.sheetc h3,.sheetc h2,.sheetc .k-title');
  if(h){if(!h.id)h.id='dlgt';sh.setAttribute('aria-labelledby',h.id)}else sh.removeAttribute('aria-labelledby');
}
function deskSheetClosed(){
  if(DESKNAME){DESKNAME.disconnect();DESKNAME=null}
  if(!DESKINERT&&!DESKFOCUS)return;
  deskInert(false);
  const f=DESKFOCUS;DESKFOCUS=null;
  if(typeof deskLogDraw==='function'&&!(f&&f.isConnected))deskLogDraw();   // the workout finds its place again (desk-log.js)
  if(f&&f.isConnected&&typeof f.focus==='function'){try{f.focus({preventScroll:true})}catch(e){}}
}

function deskKey(e){
  if(e.key!=='Escape'||!deskOn())return;
  if(document.getElementById('scrim')&&typeof closeSheet==='function'){e.preventDefault();(typeof sheetSoftClose==='function'?sheetSoftClose:closeSheet)();return}
  const b=document.querySelector('.srch .srchback');
  if(b){e.preventDefault();b.click()}
}

/* ---- two columns ---- */
function deskColsWanted(){
  return deskOn(DESK_COLS)&&typeof NAV!=='undefined'&&!NAV.length&&
    typeof TAB!=='undefined'&&DESK_COL_TABS.indexOf(TAB)>=0&&
    !(typeof onboardStep==='function'&&onboardStep());
}
/* Put the screen's own nodes back where they were: the wrappers out, the
   nodes in their order. */
function deskUncols(v){
  const w=[].slice.call(v.children).filter(function(c){return c.classList.contains('dkcols')||c.classList.contains('dkhead')});
  w.forEach(function(c){
    if(c.classList.contains('dkcols'))[].slice.call(c.children).forEach(function(s){while(s.firstChild)v.insertBefore(s.firstChild,c)});
    else while(c.firstChild)v.insertBefore(c.firstChild,c);
    c.remove();
  });
}
function deskCols(){
  const v=document.getElementById('view'); if(!v)return;
  DESKBUSY=true;
  try{
    deskUncols(v);
    const want=deskColsWanted()&&!v.querySelector('[data-desk="1"]');
    document.body.classList.toggle('dk2',!!want);
    if(!want)return;
    const nodes=[].slice.call(v.childNodes);
    const isEl=function(n){return n.nodeType===1};
    /* The head: leading nodes that describe the whole screen. */
    let i=0; const head=[];
    while(i<nodes.length&&(!isEl(nodes[i])||nodes[i].matches(DESK_HEAD))){head.push(nodes[i]);i++}
    const secs=[]; let cur=null;
    for(;i<nodes.length;i++){
      const n=nodes[i];
      if(!cur||(isEl(n)&&n.matches(DESK_SEC))){cur=[];secs.push(cur)}
      cur.push(n);
    }
    /* One section is no layout to split. */
    if(secs.filter(function(s){return s.some(isEl)}).length<2){document.body.classList.remove('dk2');return}
    if(head.some(isEl)){
      const h=document.createElement('div');h.className='dkhead';
      v.insertBefore(h,head[0]);head.forEach(function(n){h.appendChild(n)});
    }
    const cols=document.createElement('div');cols.className='dkcols';
    v.appendChild(cols);
    secs.forEach(function(s){
      const d=document.createElement('div');d.className='dksec';
      s.forEach(function(n){d.appendChild(n)});
      cols.appendChild(d);
    });
  }finally{
    /* Its own moves are not news: drop the records they queued, or the
       observer would answer them by cutting the screen again, for ever. */
    if(DESKVIEW)DESKVIEW.takeRecords();
    DESKBUSY=false}
}

function deskInit(){
  if(typeof document==='undefined'||typeof MutationObserver==='undefined')return;
  document.addEventListener('keydown',deskKey);
  /* A sheet coming and going: #scrim is added to and removed from body. */
  new MutationObserver(function(ms){
    if(!deskOn()){deskSheetClosed();return}
    ms.forEach(function(m){
      [].forEach.call(m.addedNodes,function(n){if(n.id==='scrim')deskSheetOpened(n)});
      [].forEach.call(m.removedNodes,function(n){if(n.id==='scrim'&&!document.getElementById('scrim'))deskSheetClosed()});
    });
  }).observe(document.body,{childList:true});
  const v=document.getElementById('view');
  if(v)DESKVIEW=new MutationObserver(function(){
    /* Under 1280 px there is nothing to undo unless the window just narrowed. */
    if(!DESKBUSY&&(deskOn(DESK_COLS)||document.body.classList.contains('dk2')))deskCols()});
  if(DESKVIEW)DESKVIEW.observe(v,{childList:true});
  if(window.matchMedia){
    const mq=window.matchMedia(DESK_COLS);
    const re=function(){deskCols()};
    if(mq.addEventListener)mq.addEventListener('change',re);else if(mq.addListener)mq.addListener(re);
    const mw=window.matchMedia(DESK_WIDE);
    const rw=function(){const s=document.getElementById('scrim');if(mw.matches&&s)deskSheetOpened(s);else deskSheetClosed()};
    if(mw.addEventListener)mw.addEventListener('change',rw);else if(mw.addListener)mw.addListener(rw);
  }
}
deskInit();
