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
  $('#tabbar').innerHTML=t.map(([k,l,ic])=>
    '<button onclick="setTab(\''+k+'\')" aria-label="'+esc(tr(l))+'" title="'+esc(tr(l))+'" '+
    (TAB===k?'aria-current="page"':'')+'>'+icon(ic,26,0,TAB===k)+
    (k==='me'&&typeof pulseTotal==='function'?badge(pulseTotal()):'')+'</button>').join('');
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(pinTabbar);
}

/* The bar is `position:fixed; bottom:0`, which on a desktop browser is the
   end of it. On an iPhone it is not: Safari positions a fixed element against
   the LAYOUT viewport, and what you can actually see is the VISUAL one. The
   two come apart whenever the browser's own bar is shown or hidden, the
   keyboard opens, or the page is short enough not to scroll — and the tab bar
   ends up floating with a strip of background under it, or sitting below the
   fold. It was doing the first of those on the training tab, about 60px up,
   while the food tab (a page long enough to scroll) was correct.

   So the bar is told where the bottom really is. visualViewport reports the
   visible rectangle and its offset inside the layout viewport; the difference
   between the bottom of that and where the bar actually landed is how far it
   has to move, in either direction. Where there is no visualViewport (every
   desktop browser that matters supports it, but still) the difference is zero
   and nothing happens. */
/* Two failures to steer between. In an iOS home-screen app a short page can
   leave the fixed bar floating above the bottom with a band of background
   under it, so the bar is told where the visible bottom is. But the visible
   rectangle also moves while the page is pulled past its end (the rubber
   band), and following that dragged the bar up the screen. So the bar is
   measured against the visible HEIGHT only — never its offset — and only on
   a resize, a rotation or a redraw, never on scroll. */
function pinTabbar(){
  const n=$('#tabbar'); if(!n||!n.getBoundingClientRect)return;
  const vv=typeof window!=='undefined'&&window.visualViewport;
  /* Only in the home-screen app. In Safari proper the browser's own toolbar
     collapses and expands while scrolling, every step fires a resize, and a
     measurement taken mid-animation left the bar stuck halfway up the page
     (reported again and again). There `bottom:0` is already right. */
  const standalone=(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
  if(!vv||!standalone||n.style.display==='none'){n.style.transform='';return}
  n.style.transform='';
  const d=Math.round(vv.height-n.getBoundingClientRect().bottom);
  if(Math.abs(d)>1&&Math.abs(d)<240)n.style.transform='translateY('+d+'px)';
}
if(typeof window!=='undefined'&&window.visualViewport&&window.addEventListener){
  const again=function(){requestAnimationFrame(function(){requestAnimationFrame(pinTabbar)})};
  window.visualViewport.addEventListener('resize',again);
  window.addEventListener('orientationchange',function(){setTimeout(pinTabbar,300)});
  window.addEventListener('pageshow',again);
}
