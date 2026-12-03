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
}
