/* OVERHUMAN — the volume card's states for the sweeps: both looks over another period, a week with nothing in it, the
   counts the radar can be asked for, its three sheets and the weekly report's columns (ui/volchart.js; Ivan, 28 Dec). Used by layout-lint, a11y-lint
   and, through them, ui-inventory. The last screen puts every choice back to what a person has before choosing. */
const at=o=>"(()=>{const v=Object.assign({look:'',per:'w',vs:'prev',met:'sets',assist:0,gym:'',prog:'',own:''},"+JSON.stringify(o)+");"+
  "viewSet('mus.look',v.look);['per','vs','met','assist','gym','prog','own'].forEach(k=>viewSet('vol.'+k,v[k]));VWK=v.off||0;ST.settings.distMode=v.mode||'group';RADAR_OPEN=null;DZ_OPEN=null;"+
  "ST.settings.newDesign=true;viewSet('stats.scope','gym')})();NAV=[];TAB='prog'";
const SCREENS=[
  {id:'nd-vol radar month',root:'#progvol',go:at({look:'radar',per:'m'})},
  {id:'nd-vol radar empty',root:'#progvol',go:at({look:'radar',per:'w'})+";VWK=60"},
  {id:'nd-vol radar kg',root:'#progvol',go:at({look:'radar',per:'q',met:'kg',assist:1,vs:'usual',mode:'muscle'})},
  {id:'nd-vol zones year',root:'#progvol',go:at({look:'zones',per:'y'})},
  {id:'nd-vol zones detail',root:'#progvol',go:at({look:'zones',per:'m',mode:'muscle'})},
  /* the weekly report keeps the columns; before 28 Dec only Analytics drew them for the sweeps, a button per muscle */
  {id:'nd-vol report cols',root:'.ml-cols',go:at({look:'cols'})+";NAV=[{screen:'weekly'}]"},
  {id:'nd-vol first',root:'#progvol',go:at({})}];
const SHEETS=[
  {id:'sheet:vol settings',go:at({look:'radar',per:'m',met:'kg',vs:'usual'})+";render();volSetSheet()"},
  {id:'sheet:vol zones',go:at({look:'zones',per:'m'})+";render();volSetSheet()"},
  {id:'sheet:vol dates',go:at({look:'radar'})+";render();volDatesSheet();VOLD.on=true;volDatesDraw()"},
  {id:'sheet:vol gym',go:at({look:'radar',per:'a'})+";ST.sessions.slice(-2).forEach(s=>{s.gym='g2'});render();volPickSheet('gym');ST.sessions.forEach(s=>{if(s.gym==='g2')delete s.gym});viewSet('mus.look','');viewSet('vol.per','w')"}];
module.exports={SCREENS,SHEETS,at};
