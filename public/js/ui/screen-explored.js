/* OVERHUMAN — My map: the fog lifts where a person has been (Ivan, 23 Dec)

   Streets of a city by district, or the marked trails and the summits of a mountain area. The sums are
   domain/explored.js, the fog ui/map-fog.js, the map ui/map-view.js, the tracks and what was already counted
   data/map-store.js. All of it on this phone: tracks are places, so they are not synced, not shown to friends and
   not given to the AI.

   Off until Ivan has chosen the look: EXPLORED_ON is what the entry on Routes reads. EXPLORED_FOG is the look. */
const EXPLORED_ON=false, EXPLORED_FOG=1;
const EX_SPORT_W={run:'explored.run',bike:'explored.bike',hike:'explored.hike'};
let EXP_M=null;                                       // {id, list, P, hit, tops, open, sample, err}
const exLook=()=>mapDark()?(EXPLORED_FOG===4?1:EXPLORED_FOG):EXPLORED_FOG===4?4:5;      // the light page has a light map and no clouds
const exSport=()=>{const v=viewOf('explored.sport','');return EXPLORED.indexOf(v)>=0?v:''};
const exPct=s=>{const p=s*100;return t('explored.pct',{n:fmtNum(p>0&&p<10?Math.max(.1,Math.round(p*10)/10):Math.round(p))})};
const exKm=m=>fmtNum(m<10000?Math.round(m/100)/10:Math.round(m/1000));
function exploredEntry(){return EXPLORED_ON?uiRow({pic:uiPic('eye'),raw:true,label:esc(t('explored.title')),sub:esc(t(exploring()?'explored.entry':'explored.entryOff')),onclick:"go('explored')",chev:true}):''}

async function exLoad(want){
  const M=EXP_M={id:want,wait:true};
  try{
    const ix=await mapIndex(), list=(ix&&ix.explore)||[], one=list.find(x=>x.id===want)||list[0]; if(EXP_M!==M)return;
    if(!one){M.wait=false;M.err='none';if(rtTop('explored')||rtTop('exploredMap'))renderBg();return}      // no maps on the server yet
    const d=await mapJson('explore/'+one.id+'.json'), P=explorePlace(d), K=(await trackSweep(ST.extGone),await exploredCount(P,d.v));
    if(EXP_M!==M)return;
    Object.assign(M,{id:one.id,list:list,P:P,kind:d.kind,K:K,n:Object.keys(K.ids).filter(x=>K.ids[x]).length,wait:false,sum:{}}); M.sample=M.n>0&&!K.own;
  }catch(e){if(EXP_M!==M)return;M.wait=false;M.err=true}
  if((rtTop('explored')||rtTop('exploredMap')))renderBg();
}
/* What one choice of sport shows: its pieces, its sums and the ground it opened. Worked out once. */
function exSee(){
  const M=EXP_M, s=exSport(); if(M.sum[s])return M.sum[s];
  const got=exploreSee(M.K,s), on={}; got.tops.forEach(i=>{on[i]=1});
  return M.sum[s]=Object.assign(exploreSum(M.P,got.passed),{lit:exploreLines(M.P,got.passed),todo:exploreRest(M.P,got.passed),open:got.open,tops:M.P.tops.map((p,i)=>Object.assign({on:!!on[i]},p)),topsN:got.tops.length});
}
function exMap(cls,over){
  const M=EXP_M, S=exSee(), P=M.P, b=S.box||(S.box=exploreBox(P,S.lit));
  mapWant({key:'ex/'+M.id+cls,box:b,pad:{top:10,bottom:10,left:6,right:6},max:16,
    fog:{key:M.id+'/'+exSport()+'/'+M.n,v:exLook(),open:M.kind==='hills'?6:1,lines:S.open,lat:(P.box[1]+P.box[3])/2},lit:S.lit,todo:S.todo,tops:S.tops});
  return mapSlot({cls:cls,label:t('explored.map',{place:exPlaceName(),pct:exPct(S.share)}),over:over});
}
/* The switch. Off is how everybody starts: Routes never carries the fog, and no track is kept. */
function exSwitch(v){ST.settings.explore=v==='1';save();render()}
function exIntro(){
  const hills=EXP_M.kind==='hills';
  return'<div class="k-stack"><h2 class="ex-h">'+esc(t(hills?'explored.offHHills':'explored.offH'))+'</h2><p class="muted ex-note">'+esc(t(hills?'explored.offTHills':'explored.offT'))+'</p></div>'+uiBtn(t('explored.on'),"exSwitch('1')",'primary')+'<p class="tiny dim ex-note">'+esc(t('explored.offMine'))+'</p>';
}
/* A place's name in the reader's language, when the open data has it. */
const exNameOf=x=>x?x[LANGUAGE()]||x.n:'', exPlaceName=()=>exNameOf(EXP_M.list.find(x=>x.id===EXP_M.id));
function viewExplored(){
  const want=viewOf('explored.place','');
  if(!EXP_M||(want&&EXP_M.id!==want&&!EXP_M.wait&&!EXP_M.err))exLoad(want);
  const M=EXP_M, page=b=>'<div class="rt ex'+(mapDark()?' ex-in':' ex-paper')+(M.wait||M.err||exploring()?'':' ex-off')+'">'+uiScreen({title:t('explored.title'),compact:true,body:b})+'</div>';
  if(M.err)return page('<p class="muted">'+esc(t(M.err==='none'?'explored.notYet':'explored.noNet'))+'</p>'+uiBtn(t('explored.again'),'EXP_M=null;render()',''));
  if(M.wait)return page(uiWait(t('explored.wait')));
  const S=exSee(), s=exSport(), have=EXPLORED.filter(k=>Object.keys(M.K.ids).some(x=>M.K.ids[x]===k)), city=M.kind==='city';
  const rows=city?S.units.slice().sort((a,b)=>b.share-a.share):[];
  return page((M.list.length>1?uiSeg({key:'explored.place',items:M.list.map(x=>[x.id,exNameOf(x)]),cur:M.id,label:t('explored.places'),act:'exPlace({v})'}):'')+
    exMap('ex-map','<button type="button" class="ohm-btn ohm-tr" aria-label="'+uiAttr(t('explored.big'))+'" onclick="go(\'exploredMap\')">'+icon('expand',20)+'</button>')+
    (exploring()?'':exIntro())+(exploring()||M.n?'<div class="ex-big"><b>'+esc(exPct(S.share))+'</b><div><span>'+esc(city?t('explored.streets',{place:exPlaceName()}):t('explored.trails'))+'</span>'+
      '<span class="dim">'+esc(t('explored.km',{n:exKm(S.m),all:exKm(S.all)}))+'</span></div>'+uiInfo({label:t('explored.how'),onclick:'exHow()'})+'</div>':'')+
    (M.sample?'<p class="tiny dim ex-note">'+esc(t('explored.sample'))+'</p>':M.n||!exploring()?'':'<p class="muted ex-note">'+esc(t('explored.none'))+'</p>')+
    (have.length>1?uiChips([['',t('explored.all')]].concat(have.map(k=>[k,t(EX_SPORT_W[k])])),s,'exSportSet'):'')+
    (S.tops.length?exBar(t('explored.tops'),S.topsN/S.tops.length,t('explored.topsN',{n:fmtNum(S.topsN),all:fmtNum(S.tops.length)}),true):'')+
    (rows.length&&(exploring()||M.n)?'<div class="k-stack"><h3 class="endname">'+esc(t('explored.parts'))+'</h3>'+rows.map(u=>exBar(u.n,u.share,exPct(u.share))).join('')+'</div>':'')+
    (Object.keys(M.K.ids).length?uiList([uiRow({pic:uiPic('trash'),raw:true,label:esc(t('explored.drop')),sub:esc(t('explored.dropS',{n:Object.keys(M.K.ids).length})),onclick:'exDrop()'})]):'')+
    (exploring()?'<div class="ex-sw">'+switchRow(t(city?'explored.sw':'explored.swHills'),true,'exSwitch',{sub:t('explored.swS')})+'</div>':''));
}
function exBar(name,share,val,own){
  return'<div class="ex-row"><span'+(own?'':' translate="no"')+'>'+esc(name)+'</span><b>'+esc(val)+'</b><i aria-hidden="true"><u style="width:'+Math.min(100,share*100).toFixed(1)+'%"></u></i></div>';
}
function exPlace(id){viewSet('explored.place',id);EXP_M=null;render()}
function exSportSet(s){viewSet('explored.sport',s);render()}
function exDrop(){
  const K=EXP_M.K, n=Object.keys(K.ids).length;
  confirmSheet(t('explored.dropQ',{n:n}),t('explored.dropT',{mb:fmtNum(Math.max(.1,Math.round((K.bytes||0)/1e5)/10))}),t('explored.dropY'),function(){trackWipe().then(function(){EXP_M=null;toast(t('explored.dropped'),{kind:'ok'});renderBg()})});
}
function exHow(){
  const p=(k,o)=>'<p>'+esc(t(k,o))+'</p>';
  sheet('<h2>'+esc(t('explored.how'))+'</h2>'+(EXP_M&&EXP_M.kind==='hills'?p('explored.howHills',{m:EXPLORE_TOP})+p('explored.howNearHills',{m:EXPLORE_WILD}):p('explored.howCity')+p('explored.howOut')+p('explored.howNear',{m:EXPLORE.near}))+p('explored.howMine'));
}
/* The map alone, to look at one street; the district under its middle is named with its share. */
function viewExploredMap(){
  if(!EXP_M||EXP_M.wait||EXP_M.err)return viewExplored();
  return'<div class="rt rt-go ex'+(mapDark()?'':' ex-paper')+'">'+exMap('rt-full','<button type="button" class="ohm-btn ohm-tl" aria-label="'+uiAttr(t('explored.back'))+'" onclick="back()">'+icon('back',22)+'</button>')+
    '<div class="rt-panel ex-panel" id="rtpanel" role="status">'+exPanel()+'</div></div>';
}
function exPanel(){
  const S=exSee(), u=EXP_M.kind==='city'&&EXP_M.unit!=null?S.units[EXP_M.unit]:null, x=u||{m:S.m,all:S.all,share:S.share};
  return'<div class="ex-big"><b>'+esc(exPct(x.share))+'</b><div><span'+(u||EXP_M.kind!=='city'?' translate="no"':'')+'>'+esc(u?u.n:exPlaceName())+'</span><span class="dim">'+esc(t('explored.km',{n:exKm(x.m),all:exKm(x.all)}))+'</span></div></div>'+
    (EXP_M.sample?'<p class="tiny dim">'+esc(t('explored.sample'))+'</p>':'');
}
/* The district of the street nearest the middle of the map (ui/map-view.js calls it when the map comes to rest). */
function exRest(map){
  if(!EXP_M||!EXP_M.P||!rtTop('exploredMap'))return;
  const c=map.getCenter(), u=map.getZoom()>=12?exploreUnit(EXP_M.P,{lat:c.lat,lon:c.lng}):null;
  if(u!==EXP_M.unit){EXP_M.unit=u;const e=document.getElementById('rtpanel');if(e)e.innerHTML=exPanel()}
}
