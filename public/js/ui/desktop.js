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

     a page's own plan      the tabs in DESK_PLANS (ui/desk-pages.js) are laid
                            out by their plan instead: the same moving of the
                            screen's own nodes, into named places of a grid.

   Screens are never edited for the desktop. A screen that should not be split
   says so with data-desk="1" on its root. */

const DESK_WIDE='(min-width:768px)', DESK_COLS='(min-width:1280px)';
/* Tabs whose own screen is a dashboard of independent cards. */
const DESK_COL_TABS=tabIds(x=>x.desk);   // the registry, ui/tabs.js
/* What opens a section, and what stays above the columns at full width. */
const DESK_SEC='.sectitle,.sechead,.k-sec';
const DESK_HEAD='.k-tgroup,.daystrip,.mehead,.mestats,.backlink';

/* A tab's plan: given the screen's root it answers what stands where, or null
   when this drawing has nothing to lay out (ui/desk-pages.js fills it in). */
const DESK_PLANS={};

let DESKLAID=null, DESKBACK=null, DESKVIEW=null, DESKFOCUS=null, DESKBUSY=false, DESKINERT=false, DESKNAME=null;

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
/* The plan of what is on screen: a tab's own, or an opened screen's ('go:' and its name). */
function deskPlan(){const n=NAV[NAV.length-1];return DESK_PLANS[n?'go:'+n.screen:TAB]||null}
function deskColsWanted(){
  return deskOn(DESK_COLS)&&typeof NAV!=='undefined'&&typeof TAB!=='undefined'&&
    (NAV.length?!!deskPlan():DESK_COL_TABS.indexOf(TAB)>=0)&&
    !(typeof onboardStep==='function'&&onboardStep());
}
/* Moving a node takes the focus off it and a strip back to its first card:
   both are put back when the moving is over. */
function deskKeep(v){
  const f=document.activeElement, in_=f&&f!==document.body&&v.contains(f)?f:null;
  const x=[].filter.call(v.querySelectorAll('.hstrip,.dashrow,.daystrip,.weeks,[id]'),function(e){return e.scrollLeft>0}).map(function(e){return[e,e.scrollLeft]});
  return function(){
    x.forEach(function(p){if(p[0].isConnected&&p[0].scrollLeft!==p[1])p[0].scrollLeft=p[1]});
    const f=in_&&(in_.isConnected?in_:in_.id&&document.getElementById(in_.id));   // a place's own button is drawn anew: the same one by its id
    if(f&&document.activeElement!==f)try{f.focus({preventScroll:true})}catch(e){}
  };
}
/* Put the screen's own nodes back where they were: the wrappers out, the
   nodes in their order. */
function deskUncols(v){
  const L=DESKLAID; DESKLAID=null;
  if(L&&L.undo)L.undo();
  if(L&&L.root.isConnected){
    L.root.querySelectorAll('.dkown').forEach(function(e){e.remove()});   // what the plan itself added
    L.order.forEach(function(n){if(L.root.contains(n))L.root.appendChild(n)});
    L.inner.forEach(function(b){b[1].forEach(function(n){if(L.root.contains(n))b[0].appendChild(n)})});
    /* What something else put into a place meanwhile is the screen's too. */
    L.root.querySelectorAll(':scope>.dkx').forEach(function(w){
      [].slice.call(w.querySelectorAll('.dkx')).reverse().concat(w).forEach(function(x){while(x.firstChild)x.parentNode.insertBefore(x.firstChild,x);x.remove()});
    });
  }
  const w=[].slice.call(v.children).filter(function(c){return c.classList.contains('dkcols')||c.classList.contains('dkhead')});
  w.forEach(function(c){
    if(c.classList.contains('dkcols'))[].slice.call(c.children).forEach(function(s){while(s.firstChild)v.insertBefore(s.firstChild,c)});
    else while(c.firstChild)v.insertBefore(c.firstChild,c);
    c.remove();
  });
}
/* The screen by its plan: {root, tree, open, after, undo}. A place is {c: its class, n: what stands
   in it, places or the screen's own nodes, in reading order}. What the plan
   did not name goes under everything at full width, so nothing is ever lost. */
function deskLay(plan){
  const root=plan.root, order=[].slice.call(root.childNodes);
  const inner=(plan.open||[]).map(function(b){return[b,[].slice.call(b.childNodes)]});   // a box whose own cards take places of their own
  const make=function(p){const d=document.createElement('div');d.className='dkx '+p.c;p.n.filter(Boolean).forEach(function(x){d.appendChild(x.nodeType?x:make(x))});return d};
  const built=plan.tree.map(make);   // takes the named nodes out of the root
  const rest=order.filter(function(n){return n.parentNode===root});
  rest.filter(function(n){return n.nodeType!==1}).forEach(function(n){root.appendChild(n)});   // the marks of a pinned row
  built.forEach(function(d){root.appendChild(d)});
  const left=rest.filter(function(n){return n.nodeType===1});
  if(left.length)root.appendChild(make({c:'dkrestof',n:left}));
  DESKLAID={root:root,order:order,inner:inner,after:plan.after,undo:plan.undo};
  if(plan.after)plan.after();   // what is drawn to the size of its place
}
/* Before a drawing is compared with the last one (viewPut, app.js) its nodes stand in their own order again. */
function deskUndo(){
  if(!DESKLAID&&!deskOn(DESK_COLS))return;   // nothing was laid and nothing will be: a phone
  const v=document.getElementById('view');
  if(!v||!(DESKLAID||v.querySelector(':scope>.dkcols,:scope>.dkhead')))return;
  DESKBACK=deskKeep(v);   // the focus and the strips, until the places are laid again (deskCols)
  DESKBUSY=true;try{deskUncols(v)}finally{if(DESKVIEW)DESKVIEW.takeRecords();DESKBUSY=false}
}
function deskCols(){
  const v=document.getElementById('view'); if(!v)return;
  const was=!!(DESKLAID||v.querySelector(':scope>.dkcols')), wide=deskColsWanted();
  const owed=DESKBACK; DESKBACK=null;
  if(!was&&!wide){document.body.classList.remove('dk2','dkp');return}
  DESKBUSY=true;
  const back=owed||deskKeep(v);
  try{
    deskUncols(v);
    const want=wide&&!v.querySelector('[data-desk="1"]');
    const make=want&&deskPlan(), plan=make?make(v):null;
    document.body.classList.toggle('dkp',!!plan);
    document.body.classList.toggle('dk2',!!want&&!plan&&!NAV.length);
    if(plan){deskLay(plan);return}
    if(!want||NAV.length)return;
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
    back();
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
    if(!DESKBUSY&&(deskOn(DESK_COLS)||document.body.classList.contains('dk2')||document.body.classList.contains('dkp')))deskCols()});
  if(DESKVIEW)DESKVIEW.observe(v,{childList:true});
  if(window.matchMedia){
    const mq=window.matchMedia(DESK_COLS);
    const re=function(){deskCols()};
    if(mq.addEventListener)mq.addEventListener('change',re);else if(mq.addListener)mq.addListener(re);
    let rs=null;window.addEventListener('resize',function(){clearTimeout(rs);rs=setTimeout(function(){if(DESKLAID&&DESKLAID.after&&DESKLAID.root.isConnected)DESKLAID.after()},120)});
    const mw=window.matchMedia(DESK_WIDE);
    const rw=function(){const s=document.getElementById('scrim');if(mw.matches&&s)deskSheetOpened(s);else deskSheetClosed()};
    if(mw.addEventListener)mw.addEventListener('change',rw);else if(mw.addListener)mw.addListener(rw);
  }
}
deskInit();
