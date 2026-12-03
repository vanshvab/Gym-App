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
  const t=[['train','Тренування'],['food','Їжа'],['crew','Разом'],['prog','Прогрес'],['me','Профіль']];
  $('#tabbar').innerHTML=t.map(([k,l])=>
    '<button onclick="setTab(\''+k+'\')" aria-label="'+esc(tr(l))+'" title="'+esc(tr(l))+'" '+
    (TAB===k?'aria-current="page"':'')+'>'+icon(k,26,0,TAB===k)+'</button>').join('');
  pinTabbar();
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
function pinTabbar(){
  const n=$('#tabbar'); if(!n||!n.getBoundingClientRect)return;
  const vv=typeof window!=='undefined'&&window.visualViewport;
  if(!vv||n.style.display==='none'){n.style.transform='';return}
  n.style.transform='';
  const r=n.getBoundingClientRect();
  const d=Math.round((vv.offsetTop+vv.height)-r.bottom);
  /* A pixel either way is rounding, not a gap, and moving for it would make
     the bar twitch through every scroll. */
  if(Math.abs(d)>1)n.style.transform='translateY('+d+'px)';
}
if(typeof window!=='undefined'&&window.visualViewport&&window.addEventListener){
  /* Both events, because the toolbar changing height fires resize and the
     keyboard opening fires scroll — and iOS reports the new numbers a frame
     late, so the reading is taken after the browser has settled. */
  const again=function(){requestAnimationFrame(pinTabbar)};
  window.visualViewport.addEventListener('resize',again);
  window.visualViewport.addEventListener('scroll',again);
  window.addEventListener('orientationchange',function(){setTimeout(pinTabbar,250)});
}
