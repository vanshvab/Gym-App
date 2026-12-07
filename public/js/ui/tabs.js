/* OVERHUMAN — tab bar
   
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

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
  const t=[['train','Тренування','train'],['food','Їжа','food'],['strat','Стратегія','meso'],['prog','Прогрес','prog'],['me','Більше','more']];
  /* On a wide screen the same bar is the sidebar (index.html, the desktop
     block): the wordmark heads it and each tab shows its name beside the icon.
     Both are in the markup always and hidden on a phone, so there is one bar
     and one list of tabs, not a second navigation for the desktop. */
  $('#tabbar').innerHTML='<div class="tbrand" aria-hidden="true"><img src="icon-180.png" width="28" height="28" alt=""><span>OVERHUMAN</span></div>'+
    t.map(([k,l,ic])=>
    '<button onclick="setTab(\''+k+'\')" aria-label="'+esc(tr(l))+'" title="'+esc(tr(l))+'" '+
    (TAB===k?'aria-current="page"':'')+'>'+icon(ic,26,0,TAB===k)+'<span class="tlbl" aria-hidden="true">'+esc(tr(l))+'</span>'+
    (k==='me'&&typeof pulseTotal==='function'?badge(pulseTotal()):'')+'</button>').join('');
}

/* The bar is pinned by CSS alone: `position:fixed; bottom:0` with the home
   indicator's inset as padding (index.html). In a home-screen app that is the
   bottom of the screen, whatever the viewport reports. It used to be moved by
   script to where visualViewport said the bottom was; coming back to the app,
   or with the keyboard going down, iOS reports a short viewport for a moment
   and no resize follows, so the bar stayed translated up the screen for
   seconds (Ivan, 7 Dec: the menu "levitates" over the measurements card).
   The keyboard state itself is re-read on return by the kit (vvSync). */
