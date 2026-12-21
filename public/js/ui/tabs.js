/* OVERHUMAN — tab bar
   
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- the registry ----------
   The one table of tabs (redesign T04, docs/redesign/architecture.md § 2).
   The bar, the swipe between tabs, the desktop's dashboard columns, the start
   with a workout open and viewFor() all read it; no other file lists tab ids
   (test/tabs-registry.test.js fails on one). Loaded before shell.js, which
   builds SWIPE_TABS from it.

     id       the value of TAB — never renamed: saved places on phones and the
              tests name them
     label    the name, as the bar and screen readers say it
     icon     the bar's glyph
     root     draws the tab's own page
     bar      shown in the bar (crew is a tab with no button: Friends opens
              over More)
     swipe    a sideways swipe moves to it (Strategy is reached by a tap only)
     desk     on a wide screen its page flows in two columns
     restore  a start may come back to it
     gym      the tab the logger belongs to
     area     whose hue is in force while it is open (Ivan, 14 Dec, the Calm palette): health,
              train, food, stats or more; html[data-area] carries it and index.html turns it into
              --acc. Strategy and More have none: they span every area, like Apple's Settings */
const TABS_CLASSIC=[
  {id:'train', label:'Тренування', icon:'train', area:'train', root:function(){return viewTrain()},    bar:true,  swipe:true,  desk:true, restore:true, gym:true},
  {id:'food',  label:'Їжа',        icon:'food',  area:'food',  root:function(){return viewFood()},     bar:true,  swipe:true,  desk:true, restore:true},
  {id:'strat', label:'Стратегія',  icon:'meso',  area:'more',  root:function(){return viewStrategy()}, bar:true,  swipe:false, desk:true, restore:true},
  {id:'prog',  label:'Прогрес',    icon:'prog',  area:'stats', root:function(){return viewProg()},     bar:true,  swipe:true,  desk:true, restore:true},
  {id:'me',    label:'Більше',     icon:'more',  area:'more',  root:function(){return viewMe()},       bar:true,  swipe:true,  desk:true, restore:true, badge:true},
  {id:'crew',  label:'Друзі',      icon:'crew',  area:'more',  root:function(){return viewCrew()},     bar:false, swipe:false, desk:true, restore:false}
];
/* The new design (beta, Settings → App; architecture.md § 2): Health first,
   Sport, Food and Analytics with their switches, More. The ids that already
   existed keep their names — saved places and the tests name them — and only
   their root and label change. `caption` puts the name under the icon (Q8). */
const TABS_NEW=[
  {id:'health',label:'nd.tabHealth',icon:'heart', area:'health', root:function(){return viewHealth()},   bar:true,  swipe:true,  desk:true, restore:true, caption:true},
  {id:'train', label:'nd.tabSport', icon:'train', area:'train', root:function(){return viewSport()},    bar:true,  swipe:true,  desk:true, restore:true, gym:true, caption:true},
  {id:'food',  label:'nd.tabFood',  icon:'food',  area:'food',  root:function(){return viewFoodTab()},  bar:true,  swipe:true,  desk:true, restore:true, caption:true},
  {id:'prog',  label:'nd.tabStats', icon:'prog',  area:'stats', root:function(){return viewAnalytics()},bar:true,  swipe:true,  desk:true, restore:true, caption:true},
  {id:'me',    label:'nd.tabMore',  icon:'more',  area:'more',  root:function(){return viewMe()},       bar:true,  swipe:true,  desk:true, restore:true, badge:true, caption:true},
  {id:'crew',  label:'Друзі',       icon:'crew',  area:'more',  root:function(){return viewCrew()},     bar:false, swipe:false, desk:true, restore:false}
];
/* The live table every reader uses. It holds the classic rows until the first
   render() asks ndOn(); tabsApply() swaps the rows in place, so no reader
   keeps a stale copy. */
const TABS=TABS_CLASSIC.slice();
/* Whether the new design is on. It is everyone's design (Ivan, 14 Dec: "Він вже
   має бути у всіх"): on unless the person switched it off — a stored false. A
   false kept from the days it was opt-in is moved once where state arrives
   (ndMoveAll, app.js); a read never writes. */
function ndOn(){return !!(typeof ST!=='undefined'&&ST.settings&&ST.settings.newDesign!==false)}
/* The rows for the setting, and a tab that no longer exists is resolved:
   Strategy becomes Food, Health becomes the cold tab.
   Called at the start of every render(); does nothing when nothing changed. */
let TABS_ND=false;
function tabsApply(){
  const on=ndOn(); if(on===TABS_ND)return false;
  TABS_ND=on; TABS.splice(0,TABS.length,...(on?TABS_NEW:TABS_CLASSIC));
  if(typeof SWIPE_TABS!=='undefined')SWIPE_TABS.splice(0,SWIPE_TABS.length,...tabIds(x=>x.swipe));
  if(typeof TAB!=='undefined'&&!(tabOf(TAB)&&tabOf(TAB).bar)&&TAB!=='crew'){
    TAB=on&&TAB==='strat'?'food':tabGym();     // the Strategy mode itself is chosen by setNdS(), a person's tap — a draw writes nothing
  }
  return true;
}
/* A label is a key of the new design ('nd.…', t()) or a phrase of the old one (tr()). */
const tabLabel=l=>/^nd\./.test(l)?t(l):tr(l);
/* A name that is not a tab of its own and where it leads. */
const TAB_ALIAS={crew:{tab:'me',nav:[{screen:'crew',params:{}}]}};
const tabOf=id=>TABS.find(x=>x.id===id)||null;
const tabIds=pick=>TABS.filter(pick).map(x=>x.id);
const tabGym=()=>(TABS.find(x=>x.gym)||TABS[0]).id;
/* Where a tab name leads: {tab, nav} — the tab and the screens to open over
   it — or null for a name that is no tab. A tab that may be restored is
   itself; a name with an alias goes where the alias says. */
function tabResolve(id){
  const t=tabOf(id);
  if(t&&t.restore)return {tab:t.id,nav:[]};
  if(TAB_ALIAS[id])return {tab:TAB_ALIAS[id].tab,nav:TAB_ALIAS[id].nav.map(x=>Object.assign({},x,{params:Object.assign({},x.params)}))};
  return null;
}

/* ---------- tab bar ---------- */
/* Icons alone. Five labels at 10px across a phone is a row of grey text
   under a row of grey glyphs, and every reference draws this bar as icons
   only — the icons are five, they do not move, and a person learns them in
   a day. The name stays on the button as its accessible label, so nothing
   is lost to a screen reader. */
function renderTabs(){
  /* Five. Four of them are the other session's: friends, history and
     settings moved behind "More", the way MacroFactor and Hevy keep the bar
     for what is done daily. Strategy is the fifth, and it belongs in the bar
     rather than behind More for the reason the question came in: it was
     reachable only through the phase card on the food tab, which is to say
     it was not reachable. */
  const t=TABS.filter(x=>x.bar);
  /* On a wide screen the same bar is the sidebar (index.html, the desktop
     block): the wordmark heads it and each tab shows its name beside the icon.
     Both are in the markup always and hidden on a phone, so there is one bar
     and one list of tabs, not a second navigation for the desktop. */
  const bar=$('#tabbar'), cap=t.some(x=>x.caption);
  bar.classList.toggle('tcap',cap);
  if(typeof document!=='undefined'&&document.documentElement){document.documentElement.classList.toggle('tcap',cap);
    tabsArea(document.documentElement)}
  /* Drawn once, then updated in place: the beta's capsule animates the move
     from one tab to the next, which a bar rebuilt on every render cannot do.
     It is rebuilt only when the tabs or their names change (design, language). */
  const key=(cap?'c|':'o|')+t.map(x=>x.id+':'+tabLabel(x.label)).join(',');
  if(bar.tkey!==key){
    bar.tkey=key;
    bar.innerHTML='<div class="tbrand" aria-hidden="true"><img src="icon-180.png" width="28" height="28" alt=""><span>OVERHUMAN</span></div>'+
      (cap?'<span class="tglass k-glass" aria-hidden="true"></span><span class="tpill" aria-hidden="true"></span>':'')+
      /* The new design's tabs each hold a short menu (tab shortcuts, below): VoiceOver says so. */
      (cap?'<span class="vh" id="tschint">'+esc(tscA11yHint())+'</span>':'')+
      t.map(({id:k,label:l,icon:ic})=>
      '<button onclick="setTab(\''+k+'\')" data-tab="'+k+'" aria-label="'+esc(tabLabel(l))+'" title="'+esc(tabLabel(l))+'"'+
      (cap&&TSC[k]?' aria-haspopup="menu" aria-expanded="false" aria-describedby="tschint"':'')+'>'+
      icon(ic,cap?24:26,0,false)+'<span class="tlbl" aria-hidden="true">'+esc(tabLabel(l))+'</span></button>').join('');
    tabsMark(bar,t,cap,true);
  }else tabsMark(bar,t,cap,false);
  if(!bar.tscWired&&typeof bar.addEventListener==='function'){bar.tscWired=1;tscWire(bar)}
}
/* The area of the live tab on <html>: index.html reads data-area to set --acc, the one hue every
   area-coloured rule uses (Ivan, 14 Dec: «трошки кольорових фокусів … для спрощення навігації»). */
function tabsArea(root){
  if(!root||typeof root.getAttribute!=='function'||typeof root.setAttribute!=='function')return;   // a test's small DOM may have no attributes on <html>
  const x=tabOf(TAB), a=(x&&x.area)||'more';
  if(root.getAttribute('data-area')!==a)root.setAttribute('data-area',a);
}
/* The live tab and the badge, on the buttons already there. In the beta
   (Ivan, 11 Dec: the floating capsule, V2, with the expanding tab of his
   example) the live tab is a pill with its icon filled and its name; the
   pill slides and changes width to the next tab on a spring, and the other
   icons slide to their new places (each animated from where it was: FLIP).
   With reduce-motion everything simply stands in its new place. */
/* The live pill's spring: the tab bar's pill and a screen's mode switch (kit.js segSettle) move on the same one. */
const PILL_SPRING={duration:460,easing:'cubic-bezier(.34,1.3,.5,1)'};
function tabsMark(bar,t,cap,fresh){
  const btns=[].slice.call(bar.querySelectorAll('button[data-tab]'));
  const calm=typeof matchMedia!=='function'||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pill=cap?bar.querySelector('.tpill'):null, anim=!!(pill&&!fresh&&!calm&&pill.animate);
  const was=anim?btns.map(b=>b.getBoundingClientRect().left):null, pw=anim?pill.getBoundingClientRect():null;
  let moved=false;
  btns.forEach(function(b,i){
    const x=t[i], on=TAB===x.id, had=b.getAttribute('aria-current')==='page';
    if(on!==had||fresh){
      if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
      const s=b.querySelector('svg');if(s)s.outerHTML=icon(x.icon,cap?24:26,0,on);
      if(on!==had)moved=true;
    }
    const o=b.querySelector('.badge');if(o)o.remove();
    if(typeof tabNeedN==='function')b.insertAdjacentHTML('beforeend',badge(tabNeedN(x.id)));   // what waits on this tab (ui/pulse-ui.js)
  });
  if(!pill)return;
  const a=bar.querySelector('button[aria-current="page"]');
  if(!a){pill.style.opacity='0';return}
  /* Where the live tab IS in the layout, not where a slide still running from the last draw shows it:
     a rectangle carries the slide's transform, offsetLeft does not (Ivan, 20 Dec: a second draw during the
     slide left the Food pill beside its icon). The pill is placed in the bar, which is its offsetParent. */
  const nr=bar.getBoundingClientRect();
  const to='translateX('+Math.round(a.offsetLeft)+'px)', w=Math.round(a.offsetWidth)+'px';
  pill.style.opacity='1';pill.style.width=w;pill.style.transform=to;
  if(!anim||!moved||!pw||pw.width<1)return;
  const spring=PILL_SPRING;
  pill.animate([{transform:'translateX('+Math.round(pw.left-nr.left)+'px)',width:Math.round(pw.width)+'px'},{transform:to,width:w}],spring);
  btns.forEach(function(b,i){const dx=was[i]-(nr.left+b.offsetLeft);
    if(Math.abs(dx)>0.5)b.animate([{transform:'translateX('+dx+'px)'},{transform:'none'}],spring)});
  const l=a.querySelector('.tlbl');if(l)l.animate([{opacity:0},{opacity:1}],{duration:200,delay:140,fill:'backwards'});
}

/* The bar is pinned by CSS alone: `position:fixed; bottom:0` with the home
   indicator's inset as padding (index.html). In a home-screen app that is the
   bottom of the screen, whatever the viewport reports. It used to be moved by
   script to where visualViewport said the bottom was; coming back to the app,
   or with the keyboard going down, iOS reports a short viewport for a moment
   and no resize follows, so the bar stayed translated up the screen for
   seconds (Ivan, 7 Dec: the menu "levitates" over the measurements card).
   The keyboard state itself is re-read on return by the kit (vvSync). */

/* ---------- tab shortcuts ----------
   Ivan, 20 Dec: «Затискаючи нижні елементи меню хочеться щоб вилітали шорткати до потрібних трошки
   схованих функцій» — and of the mockups, variant A: an iOS context menu. Holding a tab of the new
   design's bar for 450 ms without moving opens a short vertical menu above it; the page behind
   blurs, the held tab lifts, the others dim. Lifting the finger on an item runs it (one gesture,
   as on iOS); lifting it anywhere else leaves the menu open for a tap, and a tap outside closes it.
   A shorter press or a swipe is the plain tap it always was. Every item calls what the app already
   has, and each one stays in its usual place too. Settings → Tab shortcuts lists them all as rows
   (viewTabsc), for whoever never holds a tab. The area hue is on the icons only; More has none. */
const TSC_HOLD=450;    // ms a finger rests on a tab before the menu opens (iOS opens its context menus at about half a second)
const TSC_SLOP=10;     // px it may drift meanwhile: more is a swipe, and a swipe is never a hold
const TSC_W=262;       // the menu's width (variant A), less on a screen too narrow for it
const tscA11yHint=()=>t('tabsc.a11yHint');
/* How long ago a day was, in words: today, yesterday, N days ago. */
function tscAgo(d){
  const n=typeof dayGap==='function'?dayGap(d,today()):0;
  return n<=0?t('tabsc.agoToday'):n===1?t('tabsc.agoYday'):t('tabsc.agoDays',{n:n});
}
/* The last weight and when it was logged, or nothing before the first. */
function tscWeightSub(){
  const b=ST.profile&&ST.profile.bw&&ST.profile.bw[0];
  if(!b||b.kg==null)return'';
  return t('tabsc.weightSub',{v:fmtNum(b.kg,{maximumFractionDigits:1}),when:tscAgo(b.date)});
}
/* The glass the person set on the water screen (domain/water.js), read without writing. */
function tscServe(){const w=ST.water||{}, x=+w.serve;return isFinite(x)&&x>0?Math.round(x):WATER_SERVE}
const tscWaterOn=()=>!!(ST.water&&ST.water.on===true);
/* Today's workout: the open one if there is one, else the day the Sport tab marks as next. */
function tscNext(){return typeof healthNextDay==='function'?healthNextDay():null}
const tscTodayOn=()=>!!ST.draft||!!tscNext();
function tscTodaySub(){
  if(ST.draft)return typeof draftTitle==='function'?draftTitle(ST.draft):'';
  const nx=tscNext(); if(!nx)return'';
  return dayBare(nx.day.name)+' · '+t('tabsc.exN',{n:(nx.day.slots||[]).length});
}
function tscToday(){
  if(ST.draft){openLog();return}
  const nx=tscNext(); if(nx)startDay(nx.m.id,nx.i,nx.w);
}
function tscFriends(){return typeof signedIn==='function'&&signedIn()&&typeof PULSE!=='undefined'?(PULSE.requests||0)+(PULSE.unread||0)+(PULSE.invites||0):0}
/* tab → its shortcuts. k names one (tests, the Settings list), ic its icon, l its name, sub its
   second line, show whether it is offered now, end what sits before the icon (a count). */
const TSC={
  health:[
    {k:'weight',  ic:'weight', l:()=>t('tabsc.logWeight'), sub:tscWeightSub, run:()=>bwSheet()},
    {k:'measure', ic:'ruler',  l:()=>t('tabsc.measure'),
     sub:()=>typeof msIsDue==='function'&&msSet().on&&msIsDue()?t('tabsc.measureDue'):'', run:()=>msSheet()},
    {k:'photos',  ic:'camera', l:()=>t('tabsc.photos'),    run:()=>go('bpCam')},
    {k:'sore',    ic:'effort', l:()=>t('sore.whereTitle'), run:()=>soreSheet(1)}],
  train:[
    {k:'today',   ic:'play',    l:()=>t('tabsc.today'), sub:tscTodaySub, show:tscTodayOn, run:tscToday},
    {k:'empty',   ic:'plus',    l:()=>t('plans.emptyStart'), run:()=>planEmptyStart()},
    {k:'act',     ic:'run',     l:()=>t('tabsc.act'),        run:()=>actSheet()},
    {k:'exercises',ic:'barbell',l:()=>t('tabsc.exercises'),  run:()=>go('exList')}],
  food:[
    {k:'add',     ic:'search', l:()=>t('tabsc.addFood'),  run:()=>openSearch('food')},
    {k:'scan',    ic:'scan',   l:()=>t('tabsc.scan'),     run:()=>scanSheet('barcode')},
    {k:'water',   ic:'drop',   l:()=>t('tabsc.water',{v:fmtNum(waterFrom(tscServe())),u:waterUnitName()}), show:tscWaterOn,
     run:()=>waterTap(tscServe(),today())},
    {k:'kcal',    ic:'flame',  l:()=>t('tabsc.quickKcal'), run:()=>quickAddSheet()}],
  prog:[
    {k:'weekly',  ic:'note',   l:()=>t('weekly.title'),    run:()=>go('weekly')},
    {k:'stats',   ic:'prog',   l:()=>t('stats.title'),     run:()=>go('stats')},
    {k:'cmp',     ic:'image',  l:()=>t('tabsc.cmpPhotos'), run:()=>go('bpCmp')},
    {k:'history', ic:'diary',  l:()=>t('tabsc.history'),   run:()=>go('history')}],
  me:[
    {k:'friends', ic:'crew',     l:()=>t('tabsc.friends'),  end:()=>badge(tscFriends()), run:()=>go('crew')},
    {k:'settings',ic:'settings', l:()=>t('tabsc.settings'), run:()=>setSheet()},
    {k:'io',      ic:'archive',  l:()=>t('nd.io'),          run:()=>go('dataio')},
    {k:'conn',    ic:'repeat',   l:()=>t('nd.conn'),        run:()=>connectOpen()}]
};
const tscItems=tab=>(TSC[tab]||[]).filter(x=>!x.show||x.show());
/* One item, by tab and name: the menu runs it on its tab (moving there first, as a tap on the tab
   would); the Settings list runs it where it is, so Back returns to the list. */
function tscRun(tab,k,here){
  const it=(TSC[tab]||[]).find(x=>x.k===k); if(!it)return;
  tscClose(false);
  if(!here&&TAB!==tab)setTab(tab);
  it.run();
}

let TSC_OPEN=null;     // the open menu: {tab, btn, el, scrim, held} — held while the finger that opened it is still down
let TSC_PRESS=null;    // a press that may become a hold: {tab, btn, x, y, id, timer}
let TSC_EAT=0;         // until when the click that ends a hold is swallowed (it lands on the tab, or on the page once the menu is gone)
/* A moment on the monotonic clock: the wall clock can be set back, or frozen by a test. */
const tscNow=()=>typeof performance!=='undefined'&&performance.now?performance.now():Date.now();
let TSC_SAME=0;        // taps on the tab already open, this run (the one-time hint)

const tscHintSeen=()=>!!(ST.settings&&ST.settings.tabscHint);
function tscPressEnd(){if(TSC_PRESS){clearTimeout(TSC_PRESS.timer);TSC_PRESS=null}}
function tscItemAt(x,y){
  const e=typeof document.elementFromPoint==='function'?document.elementFromPoint(x,y):null;
  return e&&e.closest?e.closest('#tscmenu [role="menuitem"]'):null;
}
function tscWire(bar){
  bar.addEventListener('pointerdown',function(e){
    if(TSC_OPEN||!ndOn()||(e.button!=null&&e.button>0))return;
    const b=e.target&&e.target.closest&&e.target.closest('button[data-tab]'); if(!b||!TSC[b.dataset.tab])return;
    tscPressEnd();
    const p={tab:b.dataset.tab,btn:b,x:e.clientX,y:e.clientY,id:e.pointerId};
    p.timer=setTimeout(function(){if(TSC_PRESS!==p)return;TSC_PRESS=null;tscOpen(p.tab,{held:p.id})},TSC_HOLD);
    TSC_PRESS=p;
  });
  window.addEventListener('pointermove',function(e){
    const p=TSC_PRESS;
    if(p&&e.pointerId===p.id&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>TSC_SLOP)tscPressEnd();
    const o=TSC_OPEN; if(!o||o.held!==e.pointerId)return;
    const it=tscItemAt(e.clientX,e.clientY);
    [].forEach.call(o.el.querySelectorAll('[role="menuitem"]'),function(x){x.classList.toggle('tsc-hot',x===it)});
  },true);
  window.addEventListener('pointerup',function(e){
    if(TSC_PRESS&&e.pointerId===TSC_PRESS.id){tscPressEnd();return}
    const o=TSC_OPEN; if(!o||o.held!==e.pointerId)return;
    o.held=null; TSC_EAT=tscNow()+400;
    const it=tscItemAt(e.clientX,e.clientY);
    if(it)tscRun(o.tab,it.getAttribute('data-k'));
    else [].forEach.call(o.el.querySelectorAll('.tsc-hot'),function(x){x.classList.remove('tsc-hot')});
  },true);
  window.addEventListener('pointercancel',function(e){
    if(TSC_PRESS&&e.pointerId===TSC_PRESS.id)tscPressEnd();
    if(TSC_OPEN&&TSC_OPEN.held===e.pointerId)TSC_OPEN.held=null;
  },true);
  /* While the menu is up the finger slides over it: the page under the blur does not scroll. */
  window.addEventListener('touchmove',function(e){if(TSC_OPEN&&e.cancelable)e.preventDefault()},{passive:false});
  /* The click that ends a hold is not a tap; a tap with the menu up closes it; a second tap on the tab
     already open, the first time, says the menu is there (Ivan: discoverable, once). */
  window.addEventListener('click',function(e){
    if(TSC_EAT&&tscNow()<TSC_EAT){TSC_EAT=0;e.stopPropagation();e.preventDefault();return}
    TSC_EAT=0;
  },true);
  bar.addEventListener('click',function(e){
    const b=e.target&&e.target.closest&&e.target.closest('button[data-tab]');
    if(TSC_OPEN){e.stopPropagation();e.preventDefault();tscClose(true);return}
    if(!b||!ndOn()||b.dataset.tab!==TAB||!TSC[b.dataset.tab])return;
    if(++TSC_SAME>=2&&!tscHintSeen())tscHint();
  },true);
  /* A right click, a long press where the browser reports it as one, the menu key: the same menu. */
  bar.addEventListener('contextmenu',function(e){
    const b=e.target&&e.target.closest&&e.target.closest('button[data-tab]'); if(!b||!ndOn()||!TSC[b.dataset.tab])return;
    e.preventDefault();
    if(TSC_OPEN)return;
    tscPressEnd();tscOpen(b.dataset.tab,{});
  });
}
function tscHint(){
  if(tscHintSeen())return;
  ST.settings.tabscHint=true;save();          // seen, as a value: it is never asked again, on any device
  setTimeout(function(){toast(t('tabsc.hint'),{kind:'info',icon:'info'})},0);   // after the tap's own redraw
}
/* Opens the menu of a tab. -> whether it opened. A popup never opens over another: with a sheet up
   (its scrim covers the bar anyway) the hold does nothing. */
function tscOpen(tab,o){
  o=o||{};
  if(TSC_OPEN||!ndOn()||(typeof SHEET!=='undefined'&&SHEET))return false;
  const bar=$('#tabbar'), btn=bar&&bar.querySelector('button[data-tab="'+tab+'"]'), list=tscItems(tab);
  if(!btn||!list.length)return false;
  const x=tabOf(tab), area=(x&&x.area)||'more';
  const scrim=document.createElement('div');scrim.className='tsc-scrim';scrim.setAttribute('aria-hidden','true');
  const el=document.createElement('div');el.id='tscmenu';el.className='tsc-menu';
  el.setAttribute('role','menu');el.setAttribute('aria-label',btn.getAttribute('aria-label')||'');el.setAttribute('data-area',area);
  el.innerHTML=list.map(function(it){
    const sub=it.sub?it.sub():'';
    return'<button type="button" class="tsc-it" role="menuitem" data-k="'+it.k+'" tabindex="-1">'+
      '<span class="tsc-tx"><span>'+esc(it.l())+'</span>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+
      (it.end?it.end():'')+'<span class="tsc-ic" aria-hidden="true">'+icon(it.ic,22)+'</span></button>';
  }).join('');
  document.body.appendChild(scrim);document.body.appendChild(el);
  TSC_OPEN={tab:tab,btn:btn,el:el,scrim:scrim,held:o.held!=null?o.held:null};
  bar.classList.add('tsc-on');btn.classList.add('tsc-held');btn.setAttribute('aria-expanded','true');
  tscPlace();
  /* A tap outside closes it on the lift, and the click that follows — on whatever is under the veil
     once it is gone — is swallowed: closing is all that tap does. */
  scrim.addEventListener('pointerdown',function(e){e.preventDefault()});   // no compat mousedown: the focus stays where tscClose puts it
  scrim.addEventListener('pointerup',function(){TSC_EAT=tscNow()+400;tscClose(true)});
  scrim.addEventListener('click',function(e){e.stopPropagation();tscClose(true)});
  el.addEventListener('click',function(e){
    const it=e.target.closest&&e.target.closest('[role="menuitem"]'); if(it)tscRun(tab,it.getAttribute('data-k'));
  });
  el.addEventListener('keydown',tscKey);
  document.addEventListener('keydown',tscEsc,true);
  haptic('heavy');
  /* The focus goes to the first item (VoiceOver, a keyboard); a finger sees no ring for it. */
  if(o.held!=null)el.classList.add('tsc-touch');
  const first=el.querySelector('[role="menuitem"]'); if(first)first.focus({preventScroll:true,focusVisible:o.held==null});
  return true;
}
/* Above the held tab, centred on it and kept 12 px inside the screen; on a wide screen, where the
   bar is the sidebar, beside it. Never taller than the room above the bar: it scrolls inside. */
function tscPlace(){
  const o=TSC_OPEN; if(!o)return;
  const el=o.el, br=o.btn.getBoundingClientRect(), nr=$('#tabbar').getBoundingClientRect();
  const W=Math.min(TSC_W,innerWidth-24), side=nr.height>innerHeight*0.6;
  el.style.width=W+'px';
  if(side){
    el.style.left=Math.round(br.right+8)+'px';
    el.style.maxHeight=(innerHeight-24)+'px';
    const h=el.getBoundingClientRect().height;
    el.style.top=Math.round(Math.max(12,Math.min(innerHeight-12-h,br.top)))+'px';
    el.style.transformOrigin='left '+Math.round(br.top+br.height/2-Math.max(12,Math.min(innerHeight-12-h,br.top)))+'px';
    return;
  }
  const cx=br.left+br.width/2, left=Math.round(Math.max(12,Math.min(innerWidth-12-W,cx-W/2)));
  el.style.left=left+'px';
  el.style.bottom=Math.round(innerHeight-nr.top+6)+'px';
  el.style.maxHeight=Math.max(120,Math.round(nr.top-6-12))+'px';
  el.style.transformOrigin=Math.round(cx-left)+'px bottom';
}
function tscClose(back){
  const o=TSC_OPEN; if(!o)return;
  TSC_OPEN=null;
  document.removeEventListener('keydown',tscEsc,true);
  o.el.remove();o.scrim.remove();
  const bar=$('#tabbar'); if(bar)bar.classList.remove('tsc-on');
  o.btn.classList.remove('tsc-held');o.btn.setAttribute('aria-expanded','false');
  if(back&&o.btn.isConnected)o.btn.focus({preventScroll:true});
}
function tscEsc(e){if(e.key==='Escape'&&TSC_OPEN){e.preventDefault();e.stopPropagation();tscClose(true)}}
/* Up and down move through the items, Home and End to the ends, Tab leaves the menu (it closes). */
function tscKey(e){
  const o=TSC_OPEN; if(!o)return;
  const items=[].slice.call(o.el.querySelectorAll('[role="menuitem"]')), i=items.indexOf(document.activeElement);
  let n=-1;
  o.el.classList.remove('tsc-touch');
  if(e.key==='ArrowDown')n=(i+1)%items.length;
  else if(e.key==='ArrowUp')n=(i-1+items.length)%items.length;
  else if(e.key==='Home')n=0;
  else if(e.key==='End')n=items.length-1;
  else if(e.key==='Tab'){e.preventDefault();tscClose(true);return}
  if(n>=0){e.preventDefault();items[n].focus({preventScroll:true})}
}
/* Settings → Tab shortcuts: every tab's shortcuts as rows, for whoever never holds a tab. A row runs
   its shortcut from here, so Back comes back to this list. */
function viewTabsc(){
  const groups=TABS.filter(x=>x.bar&&TSC[x.id]).map(function(x){
    return uiList(tscItems(x.id).map(function(it){
      const sub=it.sub?it.sub():'';
      return uiRow({pic:uiPic(it.ic),raw:true,label:esc(it.l()),sub:sub?esc(sub):'',end:it.end?it.end():'',
        onclick:"tscRun('"+x.id+"','"+it.k+"',1)",attr:'data-tsc="'+x.id+':'+it.k+'"',chev:true});
    }),tabLabel(x.label));
  });
  return uiScreen({title:t('tabsc.settingsRow'),body:uiStack('<p class="k-tsub">'+esc(t('tabsc.settingsIntro'))+'</p>',...groups)});
}
