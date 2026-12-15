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
      t.map(({id:k,label:l,icon:ic})=>
      '<button onclick="setTab(\''+k+'\')" data-tab="'+k+'" aria-label="'+esc(tabLabel(l))+'" title="'+esc(tabLabel(l))+'">'+
      icon(ic,cap?24:26,0,false)+'<span class="tlbl" aria-hidden="true">'+esc(tabLabel(l))+'</span></button>').join('');
    tabsMark(bar,t,cap,true);
  }else tabsMark(bar,t,cap,false);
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
    if(x.badge&&typeof pulseTotal==='function')b.insertAdjacentHTML('beforeend',badge(pulseTotal()));
  });
  if(!pill)return;
  const a=bar.querySelector('button[aria-current="page"]');
  if(!a){pill.style.opacity='0';return}
  const nr=bar.getBoundingClientRect(), ar=a.getBoundingClientRect();
  const to='translateX('+Math.round(ar.left-nr.left)+'px)', w=Math.round(ar.width)+'px';
  pill.style.opacity='1';pill.style.width=w;pill.style.transform=to;
  if(!anim||!moved||!pw||pw.width<1)return;
  const spring={duration:460,easing:'cubic-bezier(.34,1.3,.5,1)'};
  pill.animate([{transform:'translateX('+Math.round(pw.left-nr.left)+'px)',width:Math.round(pw.width)+'px'},{transform:to,width:w}],spring);
  btns.forEach(function(b,i){const dx=was[i]-b.getBoundingClientRect().left;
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
