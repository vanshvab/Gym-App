/* OVERHUMAN — More · Data · «Export as tables»: the sheet and the file (Ivan, 22 Dec, approved with the mockup).
   What is in each table is domain/export-tables.js; here it is offered and handed over. */
/* [table, its name, its rows, its icon] */
const EXT_TABLES=[['sets','nd.xt_sets',extSets,'check'],['workouts','nd.xt_workouts',extWorkouts,'train'],
  ['food','nd.xt_food',function(){return extFood(extMeals())},'food'],['body','nd.xt_body',extBody,'trendUp']];
/* The meal an entry is under in the diary, by the diary's own words. The meals are worked out once a day. */
function extMeals(){
  const days={};
  return function(e){
    if(!(typeof e.t==='number'&&isFinite(e.t))&&!e.mid)return'';
    const ms=days[e.date]||(days[e.date]=foodMeals(e.date)), id=mealOfEntry(e,ms), m=ms.find(function(x){return x.id===id});
    return m?mealName(m):'';
  };
}
/* A comma for the decimal: the app is in Ukrainian, or the phone writes numbers so. */
function extComma(){
  if(LANGUAGE()==='uk')return true;
  try{return new Intl.NumberFormat(navigator.language).format(1.5).indexOf(',')>0}catch(e){return false}
}
function exportTablesSheet(){
  const n=extCounts(), row=function(x){
    const c=n[x[0]], sub=!c?t('nd.xtNone'):t('nd.xtRows',{n:c});
    return uiRow({pic:uiPic(x[3]),raw:true,label:esc(t(x[1])),sub:esc(sub),attr:c?'':'disabled',onclick:"exportTable('"+x[0]+"',this)",end:c?icon('download',18):''})};
  sheet('<h3>'+esc(t('nd.xtT'))+'</h3>'+uiStack('<p class="sm muted">'+esc(t('nd.xtHow'))+'</p>',uiList(EXT_TABLES.map(row)),
    '<p class="tiny muted">'+esc(t('nd.xtNote'))+'</p>'));
}
async function exportTable(k,btn){
  const x=EXT_TABLES.find(function(z){return z[0]===k}); if(!x||(btn&&btn.disabled))return;
  if(btn)btn.disabled=true;
  try{
    const how=await fileSend(new Blob([extCsv(x[2](),extComma())],{type:'text/csv;charset=utf-8'}),'overhuman-'+k+'-'+today()+'.csv');
    if(how==='saved')toast(t('nd.xtSaved'),{kind:'ok'});
  }catch(e){toast(t('nd.xtFail'),{kind:'bad'})}
  if(btn)btn.disabled=false;
}
/* An app on the iPhone home screen has no downloads: there the file goes to the share sheet, whose
   «Save to Files» keeps it. Anywhere else it is a download. */
async function fileSend(blob,name){
  if(isIOS()&&typeof File==='function'&&navigator.share&&navigator.canShare){
    const file=new File([blob],name,{type:'text/csv'});
    if(navigator.canShare({files:[file]})){
      try{await navigator.share({files:[file]});return'shared'}
      catch(e){if(e&&e.name==='AbortError')return'cancelled'}
    }
  }
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(url)},60000);
  return'saved';
}
