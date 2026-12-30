/* OVERHUMAN — My map: the fog lifts where a person has been (Ivan, 23 Dec)

   Streets of a city by district, or the marked trails and the summits of a mountain area. The sums are
   domain/explored.js, the fog ui/map-fog.js, the map ui/map-view.js, the tracks and what was already counted
   data/map-store.js. All of it on this phone: tracks are places, so they are not synced, not shown to friends and
   not given to the AI.

   Ivan said yes to the look on 28 Dec («Так, публікуй»): one quiet row on Run, Ride and the other sports' pages, a fun extra,
   never in the way of a workout. EXPLORED_ON is what those rows read. EXPLORED_FOG is the look. The towns travel with the
   app (data/map-store.js, exploreIndex), so nothing is paid for. */
const EXPLORED_ON=true, EXPLORED_FOG=1;
const EX_SPORT_W={run:'explored.run',bike:'explored.bike',hike:'explored.hike'};
let EXP_M=null;                                       // {id, list, P, hit, tops, open, sample, err}
const exLook=()=>mapDark()?(EXPLORED_FOG===4?1:EXPLORED_FOG):EXPLORED_FOG===4?4:5;      // the light page has a light map and no clouds
const exSport=()=>{const v=viewOf('explored.sport','');return EXPLORED.indexOf(v)>=0?v:''};
const exPct=s=>{const p=s*100;return t('explored.pct',{n:fmtNum(p>0&&p<10?Math.max(.1,Math.round(p*10)/10):Math.round(p))})};
const exKm=m=>fmtNum(m<10000?Math.round(m/100)/10:Math.round(m/1000));
/* The last place seen and its share, for the row on a sport's page; the row never waits for a place to be read. */
let EXP_LAST=null;
function exploredEntry(){
  if(!EXPLORED_ON)return'';
  const L=exploring()&&EXP_LAST, sub=L?t('explored.entryNow',{place:L.place,pct:L.pct})+(L.week?' · '+t('explored.entryWeek',{n:L.week}):''):t(exploring()?'explored.entry':'explored.entryOff');
  return uiRow({pic:uiPic('pin'),raw:true,label:esc(t('explored.title')),sub:esc(sub),onclick:"go('explored')",chev:true});
}
/* A sport's page: the row alone in a list of its own, under everything else on the page. */
const exploredRow=sc=>EXPLORED_ON&&['run','bike','other','hike','walk'].indexOf(sc)>=0?uiList([exploredEntry()]):'';
/* Which place to open: the one asked for, else the town most of the tracks went through, else the town of the profile, else the first. */
async function exPick(list,want){
  if(want){const w=list.find(x=>x.id===want);if(w)return w}
  const n={}; Object.values(await trackBoxes()).forEach(o=>list.forEach(x=>{if(boxMeet(o.b,x.box))n[x.id]=(n[x.id]||0)+1}));
  const best=list.slice().sort((a,b)=>(n[b.id]||0)-(n[a.id]||0))[0];
  if(best&&n[best.id])return best;
  const L=locRec()||{}, c=[L.city,L.cityUk].map(v=>searchFold(v||'')).filter(Boolean);
  return list.find(x=>c.indexOf(searchFold(x.n))>=0||c.indexOf(searchFold(x.uk||''))>=0)||list[0];
}

async function exLoad(want){
  const M=EXP_M={id:want,wait:true};
  try{
    const ix=await exploreIndex(), list=(ix&&ix.explore)||[]; await trackSweep(ST.extGone); const one=list.length?await exPick(list,want):null; if(EXP_M!==M)return;
    if(!one){M.wait=false;M.err='none';if(rtTop('explored')||rtTop('exploredMap'))renderBg();return}      // no places in the app
    const d=await exploreJson(one.id+'.json'), P=explorePlace(d), K=await exploredCount(P,d.v);
    if(EXP_M!==M)return;
    Object.assign(M,{id:one.id,list:list,P:P,kind:d.kind,K:K,n:Object.keys(K.ids).filter(x=>K.ids[x]).length,wait:false,sum:{}}); M.sample=M.n>0&&!K.own;
    exRemember();
  }catch(e){if(EXP_M!==M)return;M.wait=false;M.err=/ 404$/.test(e&&e.message||'')?'none':true}     // a place not in this build is not a lost connection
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
  mapWant({key:'ex/'+M.id+cls,sport:exSport(),box:b,pad:{top:10,bottom:10,left:6,right:6},max:16,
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
  return page(exMap('ex-map','<button type="button" class="ohm-btn ohm-tr" aria-label="'+uiAttr(t('explored.big'))+'" onclick="go(\'exploredMap\')">'+icon('expand',20)+'</button>')+
    (exploring()?'':exIntro())+(exploring()||M.n?'<div class="ex-big"><b>'+esc(exPct(S.share))+'</b><div><span>'+esc(city?t('explored.streets',{place:exPlaceName()}):t('explored.trails'))+'</span>'+
      '<span class="dim">'+esc(t('explored.km',{n:exKm(S.m),all:exKm(S.all)}))+'</span></div>'+uiInfo({label:t('explored.how'),onclick:'exHow()'})+'</div>':'')+
    (M.sample?'<p class="tiny dim ex-note">'+esc(t('explored.sample'))+'</p>':M.n||!exploring()?'':'<p class="muted ex-note">'+esc(t('explored.none'))+'</p>')+
    (have.length>1?uiChips([['',t('explored.all')]].concat(have.map(k=>[k,t(EX_SPORT_W[k])])),s,'exSportSet'):'')+
    (S.tops.length?exBar(t('explored.tops'),S.topsN/S.tops.length,t('explored.topsN',{n:fmtNum(S.topsN),all:fmtNum(S.tops.length)}),true):'')+
    (exploring()&&M.n&&S.all?exGoal(S):'')+
    (rows.length>1&&(exploring()||M.n)?'<div class="k-stack"><h3 class="endname">'+esc(t('explored.parts'))+'</h3>'+rows.filter(u=>u.share>0).map(u=>exBar(u.n,u.share,exPct(u.share))).join('')+
      (rows.some(u=>!(u.share>0))?'<p class="tiny dim ex-note">'+esc(t('explored.partsFog',{n:rows.filter(u=>!(u.share>0)).length}))+'</p>':'')+'</div>':'')+
    (Object.keys(M.K.ids).length?uiList([uiRow({pic:uiPic('plRoad'),raw:true,label:esc(t('myroutes.title')),sub:esc(t('myroutes.entryS',{n:Object.keys(M.K.ids).length})),onclick:"go('myRoutes')",chev:true})]):'')+
    (exploring()?uiList([uiRow({pic:uiPic('download'),raw:true,label:esc(t('mapreg.title')),sub:esc(t('mapreg.entryS')),onclick:"go('mapRegions')",chev:true})]):'')+
    (exploring()?uiList([uiRow({pic:uiPic('pin'),raw:true,label:esc(t('explored.allPlaces')),sub:esc(t('explored.allPlacesS',{n:M.list.length})),onclick:"go('exploredAll')",chev:true})]):'')+
    (Object.keys(M.K.ids).length?uiList([uiRow({pic:uiPic('trash'),raw:true,label:esc(t('explored.drop')),sub:esc(t('explored.dropS',{n:Object.keys(M.K.ids).length})),onclick:'exDrop()'})]):'')+
    (exploring()?'<div class="ex-sw">'+switchRow(t(city?'explored.sw':'explored.swHills'),true,'exSwitch',{sub:t('explored.swS')})+'</div>':''));
}
/* The next mark and how far it is (Streets does this best: «Next milestone 38 %, 34 streets left»): a whole per cent under
   5 %, then every 5 %. */
function exGoal(S){
  const p=S.share*100, next=p<5?Math.floor(p)+1:Math.floor(p/5)*5+5, left=Math.max(0,next/100*S.all-S.m);
  if(next>100)return'';
  return'<div class="ex-goal"><div><b>'+esc(t('explored.goal',{pct:exPct(next/100)}))+'</b><span class="dim">'+esc(t('explored.goalLeft',{n:exKm(left)}))+'</span></div>'+
    '<i aria-hidden="true"><u style="width:'+Math.min(100,(S.m/(next/100*S.all))*100).toFixed(1)+'%"></u></i></div>';
}
/* What the last place seen says, for the row on a sport's page: its share and this week's new streets. */
function exRemember(){
  const M=EXP_M; if(!M||!M.P)return;
  const S=exploreSum(M.P,exploreSee(M.K,'').passed), wk=weekStart(today());
  EXP_LAST={place:exPlaceName(),pct:exPct(S.share),week:Object.values(M.K.gain||{}).filter(g=>String(g.at).slice(0,10)>=wk).reduce((n,g)=>n+g.n,0)};
}
function exBar(name,share,val,own){
  return'<div class="ex-row"><span'+(own?'':' translate="no"')+'>'+esc(name)+'</span><b>'+esc(val)+'</b><i aria-hidden="true"><u style="width:'+Math.min(100,share*100).toFixed(1)+'%"></u></i></div>';
}
function exPlace(id){viewSet('explored.place',id);EXP_M=null;if(rtTop('exploredAll'))back();else render()}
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

/* ---------- All places: every town in the app, the ones your tracks reached first, and the ground opened elsewhere ---------- */
let EXP_ALL=null;                                     // {wait, rows:[{id, share, m, all}], km2, seq}
async function exAllLoad(){
  const A=EXP_ALL={wait:true,rows:[],km2:0};
  try{
    const ix=await exploreIndex(), list=(ix&&ix.explore)||[], boxes=await trackBoxes(), ids=Object.keys(boxes);
    for(const x of list){
      if(!ids.some(id=>boxMeet(boxes[id].b,x.box)))continue;
      const d=await exploreJson(x.id+'.json'), P=explorePlace(d), K=await exploredCount(P,d.v), S=exploreSum(P,exploreSee(K,'').passed);
      if(EXP_ALL!==A)return; A.rows.push({id:x.id,share:S.share,m:S.m,all:S.all});
    }
    /* outside every town: the squares of the index a track went through (EXPLORE_CELL, about 110 m by 55) */
    const cells=new Set(); let km2=0;
    for(const id of ids){
      if(!boxes[id].b||list.some(x=>boxMeet(boxes[id].b,x.box)))continue;
      const r=await mapKv(trackKey(id)); if(!r)continue;
      (routeUnpack({p:r.p},'',true)||[]).forEach(q=>{const k=exploreKey(q.lat,q.lon);if(!cells.has(k)){cells.add(k);const m=exploreM(q.lat);km2+=m.y*EXPLORE_CELL*m.x*EXPLORE_CELL/1e6}});
    }
    if(EXP_ALL!==A)return; A.km2=km2;
  }catch(e){if(EXP_ALL!==A)return;A.err=true}
  A.wait=false; if(rtTop('exploredAll'))renderBg();
}
function viewExploredAll(){
  if(!EXP_ALL)exAllLoad();
  const A=EXP_ALL, list=(EXP_M&&EXP_M.list)||[], page=b=>uiScreen({title:t('explored.allPlaces'),body:b});
  if(A.wait)return page(uiWait(t('explored.wait')));
  const got={}; A.rows.forEach(r=>{got[r.id]=r});
  const row=x=>{const r=got[x.id];return uiRow({raw:true,label:'<span translate="no">'+esc(exNameOf(x))+'</span>',sub:esc(r?t('explored.streetsPct',{pct:exPct(r.share)}):t('explored.notBeen')),
    end:r?'<i class="ex-mini" aria-hidden="true"><u style="width:'+Math.max(3,Math.min(100,r.share*100)).toFixed(0)+'%"></u></i>':'',onclick:"exPlace('"+x.id+"')",chev:true,cls:EXP_M&&EXP_M.id===x.id?'on':''})};
  const been=list.filter(x=>got[x.id]).sort((a,b)=>got[b.id].share-got[a.id].share), rest=list.filter(x=>!got[x.id]);
  return page((been.length?'<h3 class="sectitle">'+esc(t('explored.been'))+'</h3>'+uiList(been.map(row)):'')+
    (A.km2>=.01?'<h3 class="sectitle">'+esc(t('explored.wide'))+'</h3>'+uiList([uiRow({raw:true,label:esc(t('explored.wideKm',{n:fmtNum(A.km2<10?Math.round(A.km2*10)/10:Math.round(A.km2))})),sub:esc(t('explored.wideS'))})]):'')+
    (rest.length?'<h3 class="sectitle">'+esc(t('explored.more'))+'</h3>'+uiList(rest.map(row)):'')+
    '<p class="tiny dim ex-note">'+esc(t('explored.howMine'))+'</p>');
}

/* ---------- a finished workout: what it opened (Streets: «18 new streets») ---------- */
const EXP_GAIN={};                                    // the track's id → {place, n, m, share, add} or null; worked out once
async function exGainLoad(ext){
  EXP_GAIN[ext]={wait:true};
  try{
    const ix=await exploreIndex(), list=(ix&&ix.explore)||[], o=(await trackBoxes())[ext], x=o&&list.find(p=>boxMeet(o.b,p.box));
    if(!x){EXP_GAIN[ext]=null;return}
    const d=await exploreJson(x.id+'.json'), P=explorePlace(d), K=await exploredCount(P,d.v), g=(K.gain||{})[ext], S=exploreSum(P,exploreSee(K,'').passed);
    EXP_GAIN[ext]=g?{place:exNameOf(x),id:x.id,n:g.n,m:g.m,share:S.share,add:S.all?g.m/S.all:0}:null;
  }catch(e){EXP_GAIN[ext]=null}
  renderBg();
}
/* The card under a workout, or nothing: no place, nothing new, My map off, or a workout with no kept track. */
function exGainCard(a){
  if(!EXPLORED_ON||!exploring()||!a||!a.ext)return'';
  if(!(a.ext in EXP_GAIN)){exGainLoad(a.ext);return''}
  const g=EXP_GAIN[a.ext]; if(!g||g.wait)return'';
  return'<div class="card ex-gain"><div class="ex-gain-h"><b>'+esc(t('explored.gainN',{n:g.n}))+'</b><span class="dim">'+esc(t('explored.gainKm',{n:exKm(g.m)}))+'</span></div>'+
    '<div class="ex-gain-f"><span class="dim" translate="no">'+esc(t('explored.gainNow',{place:g.place,pct:exPct(g.share),add:exPct(g.add)}))+'</span>'+
    uiBtn(t('explored.gainOpen'),"viewSet('explored.place','"+g.id+"');EXP_M=null;go('explored')",'')+'</div></div>';
}
