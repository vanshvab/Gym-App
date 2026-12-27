/* OVERHUMAN — «What others see»: one's own profile as a preview, with an eye on each block (Ivan, 27 Dec: «Детальний
   вибір і одна кнопка зверху яка приховує або відкриває все»; of the picture: «Гарно»; «ще додай свіч не знайомі люди»;
   «Пронаунси ще додати she hi him та інші»). The rules are domain/profile-vis.js; the blocks are ui/profile-view.js, the
   same ones others get. */
const pvName=k=>t(PV_NAMES[k]);
function pvEyeBtn(k,on,js,dis){
  return'<button type="button" class="pv-eye" data-eye="'+k+'" aria-pressed="'+on+'" aria-label="'+uiAttr(t(on?'profvis.eyeOn':'profvis.eyeOff',{what:pvName(k)}))+'"'+(dis?' disabled':'')+' onclick="'+js+'">'+icon(on?'eye':'eyeOff',22)+'</button>';
}
/* The city and the weekly plan answer to a permission of their own: this screen turns the same one. */
const pvCityOn=()=>pvOn()&&!!locShared();
const pvPlanOn=()=>pvOn()&&cpShareOn();
function pvCount(){return{n:PV_KEYS.filter(k=>!pvEye(k)).length+(locShared()?0:1)+(cpShareOn()?0:1),all:PV_KEYS.length+2}}
function pvRowValue(){const c=pvCount();return!pvOn()?t('access.v.off'):c.n?t('profvis.hidden',c):t('profvis.allOn')}

async function pvSent(){const out=await pvPush();if(out&&out.length)toast(t('profvis.wordsOut'),{kind:'warn'})}
function pvTap(k){
  if(k==='city'){
    if(!locPlace()){go('loc');return}
    locPrefSet('share',!locShared());pvEdit({});VISSENT=false;visPush();
  }else if(k==='plan')cpShareSet(!cpShareOn());
  else pvEyeSet(k,!pvEye(k));
  haptic('tap');render();pvSent();
}
function pvAllTap(on){
  const was=Object.assign({},pvRec()||{on:true,strangers:false,hide:PV_CLOSED.join(','),mine:''}), had=pvHide().length;
  pvAll(on==='1');haptic('tap');render();pvSent();
  if(on==='1'&&had)toast(t('profvis.opened'),{kind:'ok',action:{label:t('profvis.undo'),fn:function(){pvEdit({hide:was.hide});render();pvSent()}}});
}
function pvConfirm(){pvEdit({});haptic('ok');render();pvSent()}
function pvStrTap(on){pvEdit({strangers:on==='1'});haptic('tap');render();pvSent()}
function pvMineTap(id){pvMine(id);haptic('ok');render();pvSent()}

/* One's own profile, from this phone. */
function pvOwn(){
  const u=CL().user||{}, l=locShared()?locPlace():null, S=(ST.sessions||[]).slice().sort((a,b)=>a.date<b.date?1:-1);
  const from=addDays(today(),-371), rows=S.filter(s=>s.date>=from), near=addDays(today(),1-PV_DAYS);
  return{handle:u.handle||'',name:u.name||u.handle||'',bio:pvWords('bio'),pron:pvWords('pron'),city:l,
    stats:pvStats(rows.map(s=>({date:s.date,prs:s.date>=near?toPayloadPrs(s):0})),today()),
    program:pvProgram(),sports:smoShown(),work:S.slice(0,3).map(function(s){const x=toPayload(s);return Object.assign({},x,{fig:SEX()||null,prs:x.payload.prs,exercises:x.payload.exercises})})};
}
/* A workout as the choice cuts it: the same rule as the server's (worker/profile.js profCutPost). */
function pvCut(w){
  return Object.assign({},w,{fig:pvEye('fig')?w.fig:null,meso:pvEye('wprog')?w.meso:'',duration_min:pvEye('wtime')?w.duration_min:0,volume_kg:pvEye('wtime')?w.volume_kg:0,
    prs:pvEye('wpr')?w.prs:0,exercises:pvEye('wex')?w.exercises:[]});
}
function pvCutProg(g){return Object.assign({},g,{week:pvEye('pweek')?g.week:null})}

function viewProfVis(){
  if(!signedIn())return uiScreen({title:t('profvis.title'),body:uiStack('<p class="cl-quiet">'+esc(t('profvis.signIn'))+'</p>',uiBtn(tr(t('morefr.signIn')),'authSheet()','primary'))});
  const on=pvOn(), c=pvCount(), p=pvOwn(), teen=visMinor();
  const eye=k=>pvEyeBtn(k,pvOpen(k),"pvTap('"+k+"')",!on), dim=k=>!pvOpen(k);
  const tile=function(k,v,dis){return'<button type="button" class="pv-tg" data-eye="'+k+'" aria-pressed="'+v+'"'+(dis?' disabled':'')+' onclick="pvTap(\''+k+'\')"><span>'+esc(pvName(k))+'</span>'+icon(v?'eye':'eyeOff',20)+'</button>'};
  const inside=(k,keys,title)=>uiList([uiRow({pic:uiPic(k==='prog'?'meso':'settings'),raw:true,label:esc(t(title)),end:'<span class="k-value">'+esc(t('profvis.ofN',{n:keys.filter(x=>pvEye(x)).length,all:keys.length}))+'</span>',chev:true,onclick:"pvIn('"+k+"')",attr:'id="pv_in_'+k+'"'})]);
  const row=function(k,v,ic,sub,dis){return uiRow({cls:'wk-wrap',pic:uiPic(ic),raw:true,label:esc(pvName(k)),sub:sub?esc(sub):'',end:pvEyeBtn(k,v,"pvTap('"+k+"')",dis)})};
  const needs=pvCompareNeeds();
  const B=[stGroup('',[switchRow(t('profvis.all'),on,'pvAllTap',{sub:on?(c.n?t('profvis.hidden',c):t('profvis.allOn')):t('profvis.allOff')})]),
    /* Not answered yet: others have only what they had before this screen, and it says so. */
    pvRec()?'':'<div class="pv-ask"><p>'+esc(t(teen?'profvis.startTeen':'profvis.start'))+'</p>'+uiBtn(t('profvis.startYes'),'pvConfirm()','primary',' id="pv_yes"')+'</div>',
    '<div class="pv-sec">'+pvHero(Object.assign({},p,{pron:pvOpen('pron')?p.pron:'',bio:pvOpen('bio')?p.bio:'',city:on?p.city:null,sports:pvOpen('sports')?p.sports:[]}))+
      uiList([uiRow({pic:uiPic('edit'),raw:true,label:esc(t('profvis.edit')),chev:true,onclick:"go('profAbout')",attr:'id="pv_about"'})])+
      '<div class="pv-tgs">'+tile('photo',pvOpen('photo'))+tile('bio',pvOpen('bio'))+tile('pron',pvOpen('pron'),!on)+tile('city',pvCityOn(),!on)+tile('online',pvOpen('online'),!on)+tile('fig',pvOpen('fig'),!on)+'</div></div>',
    stGroup('',[teen?uiRow({raw:true,cls:'wk-wrap',pic:uiPic('globe'),label:esc(t('profvis.strangers')),sub:esc(t('profvis.strTeen'))}):
      switchRow(t('profvis.strangers'),on&&pvStrangers(),'pvStrTap',{icon:'globe',sub:t(!pvRec()?'profvis.strWait':on&&pvStrangers()?'profvis.strOn':'profvis.strOff')}).replace('<button ','<button id="pv_str" '+(on?'':'disabled '))],
      on&&pvStrangers()&&!teen&&visOf()==='approve'?t('profvis.strWork'):''),
    pvSec('stats',pvStatsHtml(Object.assign({},p.stats,pvEye('wpr')?{}:{prs:null})),{right:eye('stats'),dim:dim('stats')}),
    pvSec('prog',p.program?pvProgHtml(pvCutProg(p.program)):'<p class="cl-quiet">'+esc(t('profvis.progNone'))+'</p>',{right:eye('program'),dim:dim('program')}),
    pvOpen('program')?(p.program&&!p.program.mine&&pvEye('pdays')?'<div class="pv-ask"><p>'+esc(t('profvis.progMine'))+'</p>'+uiBtn(t('profvis.progMineYes'),"pvMineTap('"+esc(pvPlan().id)+"')",'',' id="pv_mine"')+'</div>':'')+inside('prog',PV_IN.prog,'profvis.inProg'):'',
    pvSec('sports',pvSportsHtml(p.sports),{right:'<button type="button" class="pv-eye" aria-label="'+uiAttr(t('profvis.editSports'))+'" onclick="openSearch(\'smode\')">'+icon('edit',20)+'</button>'+eye('sports'),dim:dim('sports')}),
    pvSec('hist',p.work.length?pvHistHtml(p.work.map(pvCut),false):'<p class="cl-quiet">'+esc(t('profvis.histNone'))+'</p>',{right:eye('history'),dim:dim('history')}),
    pvOpen('history')?inside('work',PV_IN.work,'profvis.inWork'):'',
    uiList([row('compare',pvOpen('compare')&&needs,'crew',needs?'':t('profvis.compareNeeds'),!on||!needs),row('plan',pvPlanOn(),'target','',!on)],t('profvis.comp')),
    '<p class="st-foot">'+esc(t('profvis.never'))+'</p>'];
  return'<div class="cl-root cl-clean pv-own">'+uiScreen({title:t('profvis.title'),body:'<div class="pv-page">'+B.filter(Boolean).join('')+'</div>'})+'</div>';
}

/* What is inside a programme or a workout: the switches under the thing itself, which changes as they do. */
const PV_IN={prog:['pdays','pweek','padd'],work:['wex','wsets','wpr','wtime','wprog']};
function pvIn(k){
  const p=pvOwn(), g=k==='prog', show=g?(p.program?pvProgHtml(pvCutProg(p.program)):''):(p.work[0]?pvWork(pvCut(p.work[0]),false):'');
  sheet('<div class="pv-in"><h3>'+esc(t(g?'profvis.inProg':'profvis.inWork'))+'</h3>'+uiStack(show,
    '<div class="k-list">'+PV_IN[k].map(x=>stSwitch(pvName(x),pvEye(x),'pvInTap',null,null,'data-eye="'+x+'"').replace(/pvInTap\('(\d)'\)/,"pvInTap('"+k+"','"+x+"','$1')")).join('')+'</div>',
    g?'<p class="st-foot">'+esc(t('profvis.progFoot'))+'</p>':'')+'</div>');
}
function pvInTap(k,x,on){pvEyeSet(x,on==='1');haptic('tap');pvIn(k);render();pvSent()}

/* ---------- the description and the pronouns ---------- */
function viewProfAbout(){
  const bio=pvWords('bio'), pr=pvWords('pron'), own=pr.charAt(0)==='~', key=own?'own':pr;
  const chip=(k,label)=>'<button type="button" class="k-chip'+(k===key?' on':'')+'" data-pron="'+k+'" aria-pressed="'+(k===key)+'" onclick="paPick(\''+k+'\')">'+esc(label)+'</button>';
  return uiScreen({title:t('profvis.edit'),body:'<div id="paform" class="k-stack">'+
    '<label class="k-field"><span class="k-flabel">'+esc(t('profvis.bioL'))+'</span><textarea id="pa_bio" rows="3" maxlength="'+PV_BIO+'" placeholder="'+esc(t('profvis.bioPh'))+'" oninput="uiDirty(this)">'+esc(bio)+'</textarea></label>'+
    '<p class="st-foot">'+esc(t('profvis.bioWho'))+'</p>'+
    '<div class="k-group"><div class="k-sec">'+esc(t('profvis.k.pron'))+'</div><div class="k-chips" role="group" aria-label="'+esc(t('profvis.k.pron'))+'">'+
      chip('',t('profvis.pron.none'))+PV_PRON.map(k=>chip(k,t(PV_PRON_NAMES[k]))).join('')+chip('own',t('profvis.pron.own'))+'</div></div>'+uiHidden('pa_k',key)+
    '<div id="pa_ownw"'+(own?'':' hidden')+'><label class="k-field"><input type="text" id="pa_own" maxlength="'+PV_PRON_MAX+'" autocomplete="off" autocapitalize="off" aria-label="'+esc(t('profvis.pron.own'))+'" placeholder="'+esc(t('profvis.pron.ownPh'))+'" value="'+esc(own?pr.slice(1):'')+'" oninput="uiDirty(this)"></label></div>'+
    '<p class="st-foot">'+esc(t('profvis.pronWho'))+'</p></div>',
    bar:uiBtn(t('profvis.save'),'paSave()','primary k-idle',' data-save')});
}
function paPaint(){
  const k=$('#pa_k').value;
  document.querySelectorAll('#paform [data-pron]').forEach(function(b){const on=b.dataset.pron===k;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  $('#pa_ownw').hidden=k!=='own';
}
function paPick(k){const f=$('#pa_k');f.value=k;f.dispatchEvent(new Event('input',{bubbles:true}));paPaint();uiDirty(f);if(k==='own')$('#pa_own').focus()}
function paSave(){
  const k=$('#pa_k').value, own=$('#pa_own').value.trim();
  pvAboutSet($('#pa_bio').value,k==='own'?(own?'~'+own:''):k);
  uiFormDone('profabout');haptic('ok');navBack();pvSent();
}
function profVisAfterRender(now){if(now==='profAbout'&&document.getElementById('paform')){if(uiFormDraft('profabout','#paform'))paPaint();const f=$('#pa_k');if(f)uiDirty(f)}}
if(typeof uiFormDef==='function')uiFormDef('profabout',{get title(){return t('profvis.edit')},open:function(){go('profAbout')}});
