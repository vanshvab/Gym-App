/* OVERHUMAN — tab bar
   
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ---------- tab bar ---------- */
const ICONS={
 train:'<path d="M4 9v6M20 9v6M7 6v12M17 6v12M7 12h10"/>',
 food:'<path d="M5 3v8a3 3 0 0 0 6 0V3M8 11v10M19 3c-1.5 2-2 4-2 6s.5 3 2 3v9"/>',
 prog:'<path d="M4 19V5M4 19h16M8 16v-5M12 16V8M16 16v-7"/>',
 crew:'<circle cx="9" cy="8" r="3"/><path d="M2.5 19c0-3 2.9-5.5 6.5-5.5s6.5 2.5 6.5 5.5"/><path d="M16 5.5a3 3 0 0 1 0 5.6M18 19c0-2.2-.9-4-2.3-5.1"/>',
 me:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.3 3.1-6 7-6s7 2.7 7 6"/>'
};
function renderTabs(){
  const t=[['train','Тренування'],['food','Їжа'],['crew','Разом'],['prog','Прогрес'],['me','Профіль']];
  $('#tabbar').innerHTML=t.map(([k,l])=>
    '<button onclick="setTab(\''+k+'\')" '+(TAB===k?'aria-current="page"':'')+'>'+
    '<svg viewBox="0 0 24 24">'+ICONS[k]+'</svg>'+tr(l)+'</button>').join('');
}
