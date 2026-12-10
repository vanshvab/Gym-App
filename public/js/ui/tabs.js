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
     gym      the tab the logger belongs to */
const TABS=[
  {id:'train', label:'Тренування', icon:'train', root:function(){return viewTrain()},    bar:true,  swipe:true,  desk:true, restore:true, gym:true},
  {id:'food',  label:'Їжа',        icon:'food',  root:function(){return viewFood()},     bar:true,  swipe:true,  desk:true, restore:true},
  {id:'strat', label:'Стратегія',  icon:'meso',  root:function(){return viewStrategy()}, bar:true,  swipe:false, desk:true, restore:true},
  {id:'prog',  label:'Прогрес',    icon:'prog',  root:function(){return viewProg()},     bar:true,  swipe:true,  desk:true, restore:true},
  {id:'me',    label:'Більше',     icon:'more',  root:function(){return viewMe()},       bar:true,  swipe:true,  desk:true, restore:true, badge:true},
  {id:'crew',  label:'Друзі',      icon:'crew',  root:function(){return viewCrew()},     bar:false, swipe:false, desk:true, restore:false}
];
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
  $('#tabbar').innerHTML='<div class="tbrand" aria-hidden="true"><img src="icon-180.png" width="28" height="28" alt=""><span>OVERHUMAN</span></div>'+
    t.map(({id:k,label:l,icon:ic,badge:b})=>
    '<button onclick="setTab(\''+k+'\')" aria-label="'+esc(tr(l))+'" title="'+esc(tr(l))+'" '+
    (TAB===k?'aria-current="page"':'')+'>'+icon(ic,26,0,TAB===k)+'<span class="tlbl" aria-hidden="true">'+esc(tr(l))+'</span>'+
    (b&&typeof pulseTotal==='function'?badge(pulseTotal()):'')+'</button>').join('');
}

/* The bar is pinned by CSS alone: `position:fixed; bottom:0` with the home
   indicator's inset as padding (index.html). In a home-screen app that is the
   bottom of the screen, whatever the viewport reports. It used to be moved by
   script to where visualViewport said the bottom was; coming back to the app,
   or with the keyboard going down, iOS reports a short viewport for a moment
   and no resize follows, so the bar stayed translated up the screen for
   seconds (Ivan, 7 Dec: the menu "levitates" over the measurements card).
   The keyboard state itself is re-read on return by the kit (vvSync). */
