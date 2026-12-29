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
const DESK_INERT=['#pinhost','#view','#dkside','.appbar','#tabbar','#wbar'];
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
  deskFitSoon();
  if(c){DESKNAME=new MutationObserver(function(){deskSheetName(sh);deskFitSoon()});DESKNAME.observe(c,{childList:true})}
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
/* Moving a node takes the focus off it and a strip back to its first card:
   both are put back when the moving is over. */
function deskKeep(v){
  const f=document.activeElement, in_=f&&f!==document.body&&v.contains(f)?f:null;
  const x=[].filter.call(v.querySelectorAll('.hstrip,.dashrow,.daystrip,.weeks,[id]'),function(e){return e.scrollLeft>0}).map(function(e){return[e,e.scrollLeft]});
  return function(){
    x.forEach(function(p){if(p[0].isConnected&&p[0].scrollLeft!==p[1])p[0].scrollLeft=p[1]});
    if(in_&&in_.isConnected&&document.activeElement!==in_)try{in_.focus({preventScroll:true})}catch(e){}
  };
}
/* Put the screen's own nodes back where they were: the wrappers out, the
   nodes in their order. */
function deskUncols(v){
  const L=DESKLAID; DESKLAID=null;
  if(L&&L.root.isConnected){
    L.root.querySelectorAll('.dkown').forEach(function(e){e.remove()});   // what the plan itself added
    L.order.forEach(function(n){if(L.root.contains(n))L.root.appendChild(n)});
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
/* The screen by its plan: {root, tree}. A place is {c: its class, n: what stands
   in it, places or the screen's own nodes, in reading order}. What the plan
   did not name goes under everything at full width, so nothing is ever lost. */
function deskLay(plan){
  const root=plan.root, order=[].slice.call(root.childNodes);
  const make=function(p){const d=document.createElement('div');d.className='dkx '+p.c;p.n.filter(Boolean).forEach(function(x){d.appendChild(x.nodeType?x:make(x))});return d};
  const built=plan.tree.map(make);   // takes the named nodes out of the root
  const rest=order.filter(function(n){return n.parentNode===root});
  rest.filter(function(n){return n.nodeType!==1}).forEach(function(n){root.appendChild(n)});   // the marks of a pinned row
  built.forEach(function(d){root.appendChild(d)});
  const left=rest.filter(function(n){return n.nodeType===1});
  if(left.length)root.appendChild(make({c:'dkrestof',n:left}));
  DESKLAID={root:root,order:order,after:plan.after};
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
  DESKBUSY=true;try{deskLd(v)}finally{if(DESKVIEW)DESKVIEW.takeRecords();DESKBUSY=false}
  const was=!!(DESKLAID||v.querySelector(':scope>.dkcols')), wide=deskColsWanted();
  const owed=DESKBACK; DESKBACK=null;
  if(!was&&!wide){document.body.classList.remove('dk2','dkp');return}
  DESKBUSY=true;
  const back=owed||deskKeep(v);
  try{
    deskUncols(v);
    const want=wide&&!v.querySelector('[data-desk="1"]');
    const plan=want&&DESK_PLANS[TAB]?DESK_PLANS[TAB](v):null;
    document.body.classList.toggle('dkp',!!plan);
    document.body.classList.toggle('dk2',!!want&&!plan);
    if(plan){deskLay(plan);return}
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
    back();
    if(DESKVIEW)DESKVIEW.takeRecords();
    DESKBUSY=false}
}

/* ---- list and detail (from 1024 px) ----
   Ivan, 28 Dec, of the picture of Settings beside its section: «гарно робимо так» (the layout of docs/team/specs/
   desktop.md 2, approved 24 Dec). A section of a list-and-detail place is drawn by its own screen, as on the phone,
   on the right; the place's list stands on the left the whole time, the open section's row lit. A row of the list
   opens its section in the detail's place instead of over it, so Back still goes to the list in one step. The
   place's root on top: the list on the left, and on the right a quiet word to choose. Under 1024 px nothing changes.
     root     the screen that is the list
     list()   draws the list, its rows carrying ids
     of       the screens that are its sections
     lit(e)   the open section's stack entry → the selector of its row in the list, or '' */
const DESK_LD_W='(min-width:1024px)';
const DESK_LD={settings:{root:'settings',list:function(){return viewSettings()},
  of:function(){return typeof SET_SCREENS!=='undefined'?SET_SCREENS:[]},
  lit:function(e){const r={setTrain:'p_train',setFood:'p_food',setHealth:'p_health',setApp:'p_look',setNotif:'p_notif',setId:'p_me',access:'p_access',accAi:'p_ai',guide:'p_guide'}[e.screen];return r?'#'+r:''},
  rail:{row:'.k-row[id^="p_"]',pic:'.k-pic',nm:'.k-label'},
  pick:function(){return t('set.pick')}},
  /* Activities (Analytics › Overall › All activities): the log on the left, one activity's own page on the right.
     A strength record of a watch is a short sheet, as everywhere. */
  acts:{root:'acts',list:function(){return viewActs()},of:function(){return['act']},
    lit:function(e){const id=e.params&&e.params.id;return id?'.actrow[onclick="actDetail(\''+String(id).replace(/[^\w-]/g,'')+'\')"]':''},
    rail:{row:'.actrow',pic:'.actic',nm:'.grow>b'},
    pick:function(){return t('acts.pick')}},
  /* Recipes (Ivan, 28 Dec, of the picture: «Попереднє питання так»): the catalogue on the left, its rows laid as cards three
     abreast, the open recipe on the right at a phone's width. The catalogue is a mode of the Food tab, or the `recipes`
     route; a recipe opened from anywhere else, or anything opened from a recipe, is the page it always was. */
  recipes:{root:'recipes',cls:'dkld-rcp',of:function(){return['rcp']},
    at:function(){
      const s=NAV.map(function(x){return x.screen}), i=s.lastIndexOf('recipes');
      if(i<0&&(typeof TAB==='undefined'||TAB!=='food'||typeof FOOD_SCOPES==='undefined'||scopeOf('food.scope',FOOD_SCOPES,'log')!=='recipes'))return null;
      const rest=s.slice(i+1);
      return !rest.length?{i:i,sec:null}:rest.length===1&&rest[0]==='rcp'?{i:i,sec:NAV[i+1]}:null;
    },
    list:function(at){return at.i<0?viewFoodTab():viewFoodTab('recipes')},
    lit:function(e){const id=e.params&&e.params.id;return id?'.rcp-card[onclick="rcpOpen(\''+String(id).replace(/[^\w-]/g,'')+'\')"]':''},
    rail:{row:'.rcp-card[onclick^="rcpOpen"]',pic:'.rcp-img',nm:'.rcp-nm'},
    pick:function(){return t('recipes.pick')}},
  /* Chats: the list of conversations on the left, the open one on the right, as a messenger on a computer. */
  chats:{root:'crew',cls:'dkld-chat',of:function(){return['chat']},
    at:function(){
      const s=NAV.map(function(x){return x.screen}), i=s.lastIndexOf('crew');
      if(typeof crewTab!=='function'||crewTab()!=='chats')return null;
      if(i<0&&(typeof TAB==='undefined'||TAB!=='crew'))return null;
      const rest=s.slice(i+1);
      return !rest.length?{i:i,sec:null}:rest.length===1&&rest[0]==='chat'?{i:i,sec:NAV[i+1]}:null;
    },
    list:function(){return viewCrew()},
    lit:function(){const h=typeof CHAT!=='undefined'&&CHAT&&CHAT.handle;return h?'.cl-thrd[onclick="openChat(\''+String(h).replace(/[^\w.-]/g,'')+'\')"]':''},
    rail:{row:'.cl-thrd',pic:'.cl-face',badge:'.cl-unread',nm:'.cl-nm'},
    pick:function(){return t('crewlook.pick')}}};
/* Which place the stack is in, and where its root stands in it, or null. */
function deskLdAt(){
  if(typeof NAV==='undefined'||!deskOn(DESK_LD_W))return null;
  for(const k in DESK_LD){const P=DESK_LD[k];
    if(P.at){const a=P.at();if(a)return{P:P,k:k,i:a.i,sec:a.sec};continue}
    const i=NAV.map(function(x){return x.screen}).lastIndexOf(P.root);
    if(i>=0&&NAV.slice(i).every(function(x){return x.screen===P.root||P.of().indexOf(x.screen)>=0}))return{P:P,k:k,i:i,sec:NAV[i+1]||null}}
  return null;
}
/* body.dkld, and the place's own class beside it where its columns differ. */
function deskLdCls(on,c){
  document.body.dataset.ldk=on?(deskLdAt()||{}).k||'':'';
  const b=document.body.classList;
  for(const k in DESK_LD)if(DESK_LD[k].cls)b.toggle(DESK_LD[k].cls,on&&DESK_LD[k].cls===c);
  b.toggle('dkld',on);
  if(!on){b.remove('dkld-w','dkld-hl','dkld-hd');document.body.style.removeProperty('--ldw')}
}
function deskLdOff(v){
  deskLdTip(null);
  const l=v.querySelector(':scope>.dkld-l'), d=v.querySelector(':scope>.dkld-d');
  const sp=v.querySelector(':scope>.dkld-sp'); if(sp)sp.remove();
  if(!l&&!d){deskLdCls(false);return}
  if(d){while(d.firstChild)v.insertBefore(d.firstChild,d);d.remove()}
  if(l){if(l.classList.contains('own'))l.remove();else{while(l.firstChild)v.insertBefore(l.firstChild,l);l.remove()}}
  deskLdCls(false);
}
/* Is the coming draw the same list and page as the one on screen (another row, a rail icon, a section opened or
   closed)? Then nothing slides: the list and its rail stand still and only the page changes (ui/transition.js). */
function deskLdSame(){
  const b=document.body; if(!b.classList.contains('dkld')||!b.dataset.ldk)return false;
  const a=deskLdAt(); return!!a&&a.k===b.dataset.ldk;
}
function deskLd(v){
  deskLdTip(null);   // a name left up by a button that a redraw took away
  const at=deskLdAt();
  if(!at){deskLdOff(v);return}
  if(v.querySelector(':scope>.dkld-l'))return;          // laid already: a move of its own is no news
  const kids=[].slice.call(v.childNodes);
  const l=document.createElement('div'), d=document.createElement('div');
  l.className='dkld-l';d.className='dkld-d';
  if(at.sec){
    l.classList.add('own');l.innerHTML=typeof tr==='function'?tr(at.P.list(at)):at.P.list(at);   // the render pass every drawing takes (data/i18n.js)
    /* The list's own Back is not the screen's: the section on the right has its Back. */
    l.querySelectorAll('.k-segbar').forEach(function(b){b.style.visibility='hidden';b.tabIndex=-1;b.setAttribute('aria-hidden','true')});   // its room kept: the two titles stay level
    /* The list keeps its Back, and it leaves the place as on the phone (Settings → More). The page beside it has
       none at its first level (a row opens another one), so there is one Back on the screen, at the top left. In
       front of it the fold button, the list's corner, which stays there folded as the rail's first button: one
       button, one place, as the Claude app's side bar. */
    const kb=l.querySelector('.k-back');
    if(kb){kb.removeAttribute('onclick');kb.addEventListener('click',function(e){e.stopPropagation();NAV.splice(at.i+1);navBack()})}
    /* A Back pinned (uiBackPin, ui/kit.js) stands in a strip of no height that takes no tap, and only the screen's
       one goes up to the fixed layer (backDock skips this list): here it comes back into the list's own head, in the
       room its title row keeps for it (.k-backsp), or in the strip's place. */
    const pin=kb&&kb.parentNode&&kb.parentNode.classList.contains('k-pin')?kb.parentNode:null;
    if(at.P.rail){const fb=deskLdFold(false);
      if(pin){const f=document.createElement('div');f.className='dkld-fold-row';fb.classList.add('k-glass');f.appendChild(fb);f.appendChild(kb);pin.appendChild(f);
        /* pinned while the page scrolls, as every Back (backDock, ui/kit.js), the fold button with it */
        pin.classList.add('dkld-pin');const sp=l.querySelector('.k-head>.k-backsp');if(sp)sp.classList.add('dkld-pinsp')}
      else if(kb&&kb.parentNode!==l)kb.parentNode.insertBefore(fb,kb);else if(kb){const f=document.createElement('div');f.className='dkld-fold-row';l.insertBefore(f,kb);f.appendChild(fb);f.appendChild(kb)}else{const f=document.createElement('div');f.className='dkld-fold-row';f.appendChild(fb);l.insertBefore(f,l.firstChild)}}
    else if(pin){const sp=l.querySelector('.k-head>.k-backsp');if(sp){sp.replaceWith(kb);pin.remove()}else{pin.classList.remove('k-pin');pin.classList.add('dkld-fold-row')}}
    const q=at.P.lit(at.sec), r=q&&l.querySelector(q);
    if(r){r.classList.add('dkld-on');r.setAttribute('aria-current','true')}
    /* Swap, not stack: a row opens its section where the open one stands. */
    l.addEventListener('click',function(){
      const now=NAV.length?NAV[NAV.length-1]:null;
      if(!now||NAV.length<=at.i+2||at.P.of().indexOf(now.screen)<0||now.screen===at.P.root)return;
      NAV.splice(at.i+1,NAV.length-at.i-2);render();
    });
    kids.forEach(function(n){d.appendChild(n)});
    /* The page's own Back is put away at its first level while the list stands beside it: a row opens another
       section. Deeper (a section of a section) it stays: it goes up one; and where the list has no Back of its own
       (Recipes, a tab) the page keeps its. Room kept, the title stays where it was. */
    /* A pinned one goes with its strip, so nothing goes up to the fixed layer; its title keeps the room (.k-backsp). */
    if(NAV.length===at.i+2&&l.querySelector('.k-back'))d.querySelectorAll('.k-back,.chatback').forEach(function(b){const p=b.parentNode;if(p&&p.classList.contains('k-pin')&&p.closest('.dkld-d')){p.remove();return}b.style.visibility='hidden';b.tabIndex=-1;b.setAttribute('aria-hidden','true')});
    if(deskLdShown(at)==='det'&&at.P.rail)l.appendChild(deskLdRail(at.P.rail,l));
  }else{
    kids.forEach(function(n){l.appendChild(n)});
    d.innerHTML='<p class="dkld-pick">'+esc(at.P.pick())+'</p>';d.classList.add('own');
  }
  v.appendChild(l);v.appendChild(deskLdSplit(at));v.appendChild(d);
  deskLdCls(true,at.P.cls);
  deskLdSize(at);
}

/* ---- the bar between the two (Ivan, 28 Dec: «мати можливість розтягувати екрани… або згортати його повністю»,
   «як це працює у Claude App… їх можна згортати з кожної сторони») ----
   Dragged, it sets the list's width; its two buttons hide the list or the open page, and bring each back. A double
   click gives the place its own widths again. The width and what is hidden are view choices of each place
   ('desk.ld.<place>.w' in px, 0 = the place's own; '.s' = both | det (list hidden) | list (page hidden)).
   The page is hidden by closing it: Back, and the list takes the window; a row opened brings it back by itself. The
   list is never hidden while nothing is open on the right. */
const DESK_LD_MIN=240, DESK_LD_PAGE=340;   // px: the narrowest list a row still reads in, and the narrowest page
function deskLdView(k){return{w:+viewOf('desk.ld.'+k+'.w',0)||0,s:viewOf('desk.ld.'+k+'.s','both')}}
function deskLdShown(at){
  const o=deskLdView(at.k);
  return o.s==='det'&&at.sec?'det':o.s==='list'&&!at.sec?'list':'both';
}
function deskLdSplit(at){
  const sp=document.createElement('div'), shown=deskLdShown(at);
  sp.className='dkld-sp';
  const btn=function(cls,ic,label,fn){return'<button type="button" class="iconbtn plain dkld-spb '+cls+'" aria-label="'+esc(label)+'" onclick="'+fn+'">'+icon(ic,16)+'</button>'};
  /* The bar is for the width. Folding is the button in the list's corner (deskLdFold). */
  sp.innerHTML='<div class="dkld-grip" role="separator" aria-orientation="vertical" tabindex="0" aria-label="'+esc(t('a11y.ldResize'))+'"></div>'+
    (shown==='list'?'<div class="dkld-spbs">'+btn('show-d','back',t('a11y.ldShowPage'),"deskLdSet('both')")+'</div>':'');
  const g=sp.querySelector('.dkld-grip');
  g.addEventListener('pointerdown',deskLdDrag);
  g.addEventListener('dblclick',function(){const a=deskLdAt();if(a){viewSet('desk.ld.'+a.k+'.w',0);deskLdSize(a)}});
  g.addEventListener('keydown',function(e){
    const a=deskLdAt(); if(!a||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'))return;
    e.preventDefault();
    const l=document.querySelector('#view>.dkld-l'), w=l?l.getBoundingClientRect().width:DESK_LD_MIN;
    viewSet('desk.ld.'+a.k+'.w',Math.round(deskLdClamp(w+(e.key==='ArrowLeft'?-24:24))));deskLdSize(a);
  });
  return sp;
}
function deskLdClamp(w){
  const v=document.getElementById('view'), r=v.getBoundingClientRect(), sp=16+12;   // the bar and the two gaps
  return Math.max(DESK_LD_MIN,Math.min(w,r.width-sp-DESK_LD_PAGE));
}
/* What is stored, laid: the width as --ldw, and what is hidden as a class. */
function deskLdSize(at){
  const b=document.body.classList, o=deskLdView(at.k), shown=deskLdShown(at);
  b.toggle('dkld-hl',shown==='det');b.toggle('dkld-hd',shown==='list');
  if(o.w&&shown==='both'){b.add('dkld-w');document.body.style.setProperty('--ldw',Math.round(deskLdClamp(o.w))+'px')}
  else{b.remove('dkld-w');document.body.style.removeProperty('--ldw')}
  const g=document.querySelector('#view>.dkld-sp .dkld-grip'), l=document.querySelector('#view>.dkld-l');
  if(g&&l)g.setAttribute('aria-valuenow',String(Math.round(l.getBoundingClientRect().width)));
}
/* Hide or bring back a side. The page is hidden by closing it, so Back and the browser's back agree with the screen. */
function deskLdSet(s){
  const a=deskLdAt(); if(!a)return;
  viewSet('desk.ld.'+a.k+'.s',s);
  if(s==='list'&&a.sec){NAV.splice(a.i+1);render();return}
  const v=document.getElementById('view'); if(!v)return;
  const from=getComputedStyle(v).gridTemplateColumns;
  DESKBUSY=true;try{deskLdOff(v);deskLd(v)}finally{DESKBUSY=false}
  deskLdMove(v,from,s);
}
/* Folding and unfolding move, the way the Claude app's side bar does: the list's column slides to its new width while
   the page beside it gives and takes the room, and what comes in (the rail, or the rows) fades in over the end of it.
   Only the columns and opacity move, nothing is redrawn. Reduce-motion: it simply changes. */
const DESK_LD_MS=240;   // ms: long enough to see where the list went, short enough not to wait for it
function deskLdMove(v,from,s){
  const to=getComputedStyle(v).gridTemplateColumns;
  if(typeof v.animate!=='function'||from===to||!/px/.test(from)||(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches))return;
  const ease='cubic-bezier(.22,.8,.3,1)';
  v.animate([{gridTemplateColumns:from},{gridTemplateColumns:to}],{duration:DESK_LD_MS,easing:ease});
  const l=v.querySelector(':scope>.dkld-l'); if(!l)return;
  const inn=s==='det'?l.querySelectorAll(':scope>.dkld-railbox'):l.querySelectorAll(':scope>:not(.dkld-railbox)');
  [].forEach.call(inn,function(n){n.animate([{opacity:0},{opacity:0,offset:.35},{opacity:1}],{duration:DESK_LD_MS+60,easing:'ease-out'})});
  l.animate([{overflow:'hidden'},{overflow:'hidden'}],{duration:DESK_LD_MS});
}
/* The list folded to a rail (Ivan, 28 Dec: «стискай їх до якогось моменту, коли там щось видно… щоб іконки лишилися»):
   each row's own picture — a section's icon, a friend's face with the unread count, a dish — one tap opening it as the
   row does. The rows stay in the list, out of sight, so the rail only clicks them. */
/* A rail icon's name beside it while the pointer is on it: one label on the page, not clipped by the rail's scroll. */
let DESK_TIP_T=0;
function deskLdTip(b,name,below){
  clearTimeout(DESK_TIP_T);
  let tip=document.getElementById('dkld_tip');
  if(!b){if(tip)tip.hidden=true;return}
  /* After a moment, as a computer's tooltips do: a pointer passing over the rail does not cover the page with names. */
  DESK_TIP_T=setTimeout(function(){
    if(!b.isConnected)return;
    if(!tip){tip=document.createElement('div');tip.id='dkld_tip';tip.className='dkld-tip';tip.setAttribute('aria-hidden','true');document.body.appendChild(tip)}
    const r=b.getBoundingClientRect();
    tip.textContent=name;tip.hidden=false;
    tip.classList.toggle('below',!!below);
    tip.style.left=Math.round(below?r.left:r.right+8)+'px';tip.style.top=Math.round(below?r.bottom+6:r.top+r.height/2)+'px';
  },below?500:350);
}
/* The fold button: folds the list to its rail, or unfolds it. The same icon both ways, the side bar's. */
function deskLdFold(folded){
  const b=document.createElement('button'); b.type='button';
  b.className='iconbtn plain dkld-fold '+(folded?'show-l':'hide-l');
  const name=t(folded?'a11y.ldShowList':'a11y.ldHideList');
  b.setAttribute('aria-label',name);b.setAttribute('aria-expanded',folded?'false':'true');
  b.innerHTML=icon('panel',20);
  b.addEventListener('click',function(e){e.stopPropagation();deskLdTip(null);deskLdSet(folded?'both':'det')});
  b.addEventListener('mouseenter',function(){deskLdTip(b,name,true)});b.addEventListener('mouseleave',function(){deskLdTip(null)});
  return b;
}
function deskLdRail(c,l){
  const box=document.createElement('div'); box.className='dkld-railbox';
  box.appendChild(deskLdFold(true));
  [].forEach.call(l.querySelectorAll(c.row),function(r){
    const pic=r.querySelector(c.pic); if(!pic)return;
    const b=document.createElement('button'); b.type='button'; b.className='dkld-rb'+(r.classList.contains('dkld-on')?' dkld-on':'');
    const nm=c.nm&&r.querySelector(c.nm), name=((nm&&nm.textContent)||r.getAttribute('aria-label')||r.textContent||'').replace(/\s+/g,' ').trim().slice(0,80);   // the row's name, not its time and last line glued on
    b.setAttribute('aria-label',name);
    if(r.classList.contains('dkld-on'))b.setAttribute('aria-current','true');
    const k=pic.cloneNode(true); k.removeAttribute('id'); b.appendChild(k);
    const bd=c.badge&&r.querySelector(c.badge); if(bd){const x=bd.cloneNode(true);x.classList.add('dkld-rbn');b.appendChild(x)}
    b.addEventListener('click',function(e){e.stopPropagation();r.click()});
    b.addEventListener('mouseenter',function(){deskLdTip(b,name)});b.addEventListener('mouseleave',function(){deskLdTip(null)});
    b.addEventListener('focus',function(){deskLdTip(b,name)});b.addEventListener('blur',function(){deskLdTip(null)});
    box.appendChild(b);
  });
  return box;
}
function deskLdDrag(e){
  if(e.button!==0)return;
  const a=deskLdAt(), l=document.querySelector('#view>.dkld-l'), v=document.getElementById('view'); if(!a||!l||!v)return;
  e.preventDefault();
  const g=e.currentTarget, x0=e.clientX, w0=l.getBoundingClientRect().width, RAIL=64;
  let w=w0;
  g.setPointerCapture(e.pointerId);document.body.classList.add('dkld-drag');
  /* The list follows the pointer all the way down to its rail: past the narrowest list its rows fade out as it narrows,
     and dragged out of the rail they fade in as it widens. Let go, it settles: to the rail below half way, back to the
     narrowest list above it. */
  const lay=function(x){
    const b=document.body.classList, bs=document.body.style;
    const d=Math.max(a.sec?RAIL:DESK_LD_MIN,Math.min(x,deskLdClamp(x)));
    b.add('dkld-w');b.toggle('dkld-hl',false);bs.setProperty('--ldw',Math.round(d)+'px');
    bs.setProperty('--ldfade',String(Math.max(0,Math.min(1,(d-RAIL-40)/(DESK_LD_MIN-RAIL-40)))));
  };
  const move=function(m){w=w0+m.clientX-x0;lay(w)};
  const up=function(){
    g.removeEventListener('pointermove',move);g.removeEventListener('pointerup',up);g.removeEventListener('pointercancel',up);
    document.body.classList.remove('dkld-drag');document.body.style.removeProperty('--ldfade');
    if(w===w0){deskLdSize(a);return}
    if(w<(DESK_LD_MIN+RAIL)/2&&a.sec){deskLdSet('det');return}
    const from=getComputedStyle(v).gridTemplateColumns;
    viewSet('desk.ld.'+a.k+'.w',Math.round(deskLdClamp(w)));
    if(deskLdView(a.k).s==='det'){deskLdSet('both');return}
    deskLdSize(a);deskLdMove(v,from,'both');
  };
  g.addEventListener('pointermove',move);g.addEventListener('pointerup',up);g.addEventListener('pointercancel',up);
}

/* ---- charts keep a phone's type ----
   A chart is an svg drawn on a box of about 320 units and stretched to its
   card. On a phone that is ×1.1; in a 650 px card of a computer it is ×2, so
   the axis read at 24 px and the line was 4 px thick, louder than the page's
   own headings (Ivan, 28 Dec: «таблиці надто масштабовані»). The drawing still
   fills its card; only its words come back to the size they have on a phone,
   and its lines keep their thickness (non-scaling stroke, the desktop block).
   The svg's own nodes are touched and nothing else: a redraw brings fresh
   ones, and under 768 px nothing here runs. */
const DESK_FIT_MAX=1.15;           // the most a chart's type grows over its drawn size: a phone's 358 px card on a 320 box is ×1.12
let DESKFIT=null, DESKFITQ=0;
function deskFitOne(s){
  const vb=s.viewBox&&s.viewBox.baseVal; if(!vb||!vb.width||!vb.height)return;
  const r=s.getBoundingClientRect(); if(!r.width||!r.height)return;
  const none=(s.getAttribute('preserveAspectRatio')||'').indexOf('none')===0;
  const k=none?r.height/vb.height:Math.min(r.width/vb.width,r.height/vb.height);
  const tx=s.querySelectorAll('text'); if(!tx.length)return;
  const big=deskOn()&&k>DESK_FIT_MAX;
  s.classList.toggle('dkfit',big);
  tx.forEach(function(t){
    if(!t.dataset.dkfs){if(!big)return;t.dataset.dkfs=String(parseFloat(getComputedStyle(t).fontSize)||12)}
    t.style.fontSize=big?(+t.dataset.dkfs*DESK_FIT_MAX/k).toFixed(2)+'px':'';
  });
}
function deskFitCharts(){
  DESKFITQ=0;
  document.querySelectorAll('#view svg[viewBox],#scrim svg[viewBox],#dkside svg[viewBox]').forEach(function(s){
    if(!s.querySelector('text'))return;               // icons and the body map carry no words
    if(DESKFIT&&!s.__dkfit){s.__dkfit=1;DESKFIT.observe(s)}
    deskFitOne(s);
  });
}
function deskFitSoon(){if(!DESKFITQ&&deskOn())DESKFITQ=requestAnimationFrame(deskFitCharts)}

function deskInit(){
  if(typeof document==='undefined'||typeof MutationObserver==='undefined')return;
  if(typeof ResizeObserver!=='undefined')DESKFIT=new ResizeObserver(function(es){es.forEach(function(e){deskFitOne(e.target)})});
  const vf=document.getElementById('view');
  /* Any chart drawn or redrawn anywhere in the page, a card's own redraw included. */
  if(vf)new MutationObserver(deskFitSoon).observe(vf,{childList:true,subtree:true});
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
    if(!DESKBUSY&&(deskOn(DESK_COLS)||deskOn(DESK_LD_W)||document.body.classList.contains('dk2')||document.body.classList.contains('dkp')||document.body.classList.contains('dkld')))deskCols()});
  if(DESKVIEW)DESKVIEW.observe(v,{childList:true});
  if(window.matchMedia){
    const mq=window.matchMedia(DESK_COLS);
    const re=function(){deskCols()};
    if(mq.addEventListener)mq.addEventListener('change',re);else if(mq.addListener)mq.addListener(re);
    const ml=window.matchMedia(DESK_LD_W);
    if(ml.addEventListener)ml.addEventListener('change',re);else if(ml.addListener)ml.addListener(re);
    let rs=null;window.addEventListener('resize',function(){clearTimeout(rs);rs=setTimeout(function(){if(DESKLAID&&DESKLAID.after&&DESKLAID.root.isConnected)DESKLAID.after()},120)});
    const mw=window.matchMedia(DESK_WIDE);
    const rw=function(){const s=document.getElementById('scrim');if(mw.matches&&s)deskSheetOpened(s);else deskSheetClosed();deskFitCharts()};
    if(mw.addEventListener)mw.addEventListener('change',rw);else if(mw.addListener)mw.addListener(rw);
  }
}
deskInit();
