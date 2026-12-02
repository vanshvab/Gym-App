/* OVERHUMAN — boot
   Router and start-up. Loaded last; everything above is already defined.
   Layer rule: files under domain/ and core/ never touch the DOM.
*/

/* ============================================================
   router + boot
   ============================================================ */
function render(){
  const cur=NAV.length?NAV[NAV.length-1]:null;
  const m=ST.mesos.find(x=>x.active);
  let title='OVERHUMAN',sub='—';
  if(m){const w=m.viewWeek||mesoWeek(m);sub=m.name+' · '+(isDeload(m,w)?'ДЕЛОАД':'Тиждень '+w+'/'+m.weeks)+' · RIR '+rirFor(m,w)}
  else sub='Мезоцикл не створено';
  if(cur&&cur.screen==='log'){title='Тренування';sub=ST.draft?ST.draft.dayName:'—'}
  $('#barTitle').textContent=title;$('#barSub').textContent=tr(sub);

  let html='';
  if(cur){
    if(cur.screen==='log')html=viewLog();
    else if(cur.screen==='ex')html=viewEx(cur.params);
    else if(cur.screen==='exList')html=viewExList();
    else if(cur.screen==='acts')html=viewActs();
    else if(cur.screen==='mesoNew')html=viewMesoNew();
    else if(cur.screen==='mesoEdit')html=viewMesoEdit(cur.params);
  } else {
    if(TAB==='train')html=viewTrain();
    else if(TAB==='food')html=viewFood();
    else if(TAB==='crew')html=viewCrew();
    else if(TAB==='prog')html=viewProg();
    else html=viewMe();
  }
  V().innerHTML=tr(html);
  const q=$('#exq'); if(q){q.oninput=function(){window.__exq=this.value;render();const e=$('#exq');if(e){e.focus();e.setSelectionRange(e.value.length,e.value.length)}}}
  renderTabs();
}
function applyTheme(){
  const t=ST.settings.theme;
  if(t)document.documentElement.setAttribute('data-theme',t);
  else document.documentElement.removeAttribute('data-theme');
}
$('#themeBtn').onclick=function(){
  const o=['','dark','light'],i=o.indexOf(ST.settings.theme||'');
  ST.settings.theme=o[(i+1)%3];save();applyTheme();
};
window.addEventListener('beforeunload',()=>{if(SCAN)stopScan()});

load();applyTheme();
document.documentElement.lang=LANGUAGE();
if(CL().token)cloudPush();
if(ST.draft)NAV=[{screen:'log'}];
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
