/* OVERHUMAN — boot
   Router and start-up. Loaded last; everything above is already defined.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   router + boot
   ============================================================ */
let SCREEN=null;                                  // the screen drawn last time
function render(){
  const cur=NAV.length?NAV[NAV.length-1]:null;
  const was=SCREEN, now=cur?cur.screen:null;
  /* Leaving the logger remembers how far down it was scrolled. */
  if(was==='log'&&now!=='log')LOGY=window.scrollY;
  const m=ST.mesos.find(x=>x.active);
  const ob=onboardStep();                       // null once the first run is over
  let title='OVERHUMAN',sub='—';
  /* "із", not "з": the bar sets its subtitle in capitals, where З reads as a 3. */
  if(ob)sub='Крок '+(OBSTEPS.indexOf(ob)+1)+' із '+OBSTEPS.length;
  else if(m){const w=viewWeek(m);sub=m.name+' · '+(mesoFinished(m)?'Блок завершено':
    isDeload(m,w)?'Розвантаження':'Тиждень '+w+'/'+m.weeks+' · RIR '+rirLabel(m,w))}
  else sub='Програму не обрано';
  if(cur&&(cur.screen==='log'||cur.screen==='finish')){title='Тренування';sub=ST.draft?ST.draft.dayName:'—'}
  $('#barTitle').textContent=tr(title);$('#barSub').textContent=tr(sub);

  let html='';
  if(cur){
    if(cur.screen==='log')html=viewLog();
    else if(cur.screen==='finish')html=viewFinish();
    else if(cur.screen==='ex')html=viewEx(cur.params);
    else if(cur.screen==='exList')html=viewExList();
    else if(cur.screen==='acts')html=viewActs();
    else if(cur.screen==='how')html=viewHow();
    else if(cur.screen==='lib')html=viewLib();
    else if(cur.screen==='prog')html=viewProgram(cur.params);
    else if(cur.screen==='mesoNew')html=viewMesoNew();
    else if(cur.screen==='mesoEdit')html=viewMesoEdit(cur.params);
  } else if(ob){
    html=viewOnboard(ob);
  } else {
    if(TAB==='train')html=viewTrain();
    else if(TAB==='food')html=viewFood();
    else if(TAB==='crew')html=viewCrew();
    else if(TAB==='prog')html=viewProg();
    else html=viewMe();
  }
  V().innerHTML=tr(html);
  const q=$('#exq'); if(q){q.oninput=function(){window.__exq=this.value;render();const e=$('#exq');if(e){e.focus();e.setSelectionRange(e.value.length,e.value.length)}}}
  /* The first run is one question at a time: no tabs to wander off into. */
  $('#tabbar').style.display=ob?'none':'';
  renderTabs();
  /* The running workout follows the lifter to every screen but its own. */
  renderWorkoutBar();drawRest();hydratePhotos();
  if(now==='log'&&was!=='log')window.scrollTo(0,LOGY);       // back where they were
  else if(now!==was&&(was==='log'||now==='finish'))window.scrollTo(0,0);
  SCREEN=now;saveUI();
}
function applyTheme(){
  const t=ST.settings.theme;
  if(t)document.documentElement.setAttribute('data-theme',t);
  else document.documentElement.removeAttribute('data-theme');
}
window.addEventListener('beforeunload',()=>{if(SCAN)stopScan()});

load();applyTheme();
ST.mesos.forEach(function(m){delete m.viewWeek});   // the glance week used to be saved; see screen-train.js
document.documentElement.lang=LANGUAGE();
if(CL().token)cloudPush();
restoreUI();
render();

if('serviceWorker' in navigator)window.addEventListener('load',function(){
  navigator.serviceWorker.register('./sw.js').then(function(r){
    r.addEventListener('updatefound',function(){
      var w=r.installing; if(!w)return;
      w.addEventListener('statechange',function(){
        if(w.state==='installed'&&navigator.serviceWorker.controller)toast('Оновлення встановлено — перезапусти застосунок');
      });
    });
  }).catch(function(){});
});
