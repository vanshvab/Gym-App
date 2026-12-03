/* OVERHUMAN — tab bar
   
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- tab bar ---------- */
function renderTabs(){
  const t=[['train','Тренування'],['food','Їжа'],['crew','Разом'],['prog','Прогрес'],['me','Профіль']];
  $('#tabbar').innerHTML=t.map(([k,l])=>
    '<button onclick="setTab(\''+k+'\')" '+(TAB===k?'aria-current="page"':'')+'>'+
    icon(k,24,1.9)+tr(l)+'</button>').join('');
}
