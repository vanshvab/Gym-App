/* OVERHUMAN — planning a route ahead: where from, where to, by bike or on foot (Ivan, 29 Dec: «я не можу завчасно
   підготувати якийсь маршрут»; «так само, як ти обираєш, куди ти їдеш в Garmin, чи в Strava»). Pictures approved
   29 Dec («виглядає окей»), made by the review in project files route-plan-2026-12-29/review-1.md.

   One screen, routePlan: the map on top, From and To under it, the sport, and once the route is laid its length and
   turns, with Start and Save. To is chosen on its own search screen (searchDef 'routeTo'): an address of Norway, a town,
   a link pasted from Google Maps or Apple Maps (domain/route-link.js), a GPX file, or a tap on the map.

   A laid route becomes an own route (domain/routes.js routeOf → data/map-store.js mapOwnPut): kept on this phone,
   saved for no connection, shared as GPX and followed by the screens that already do it (ui/screen-routes.js). The
   places stay in memory while planning and go nowhere; only a route the person keeps is written, on the phone.

   Off with the rest of routes: ROUTES_ON (ui/screen-routes.js). */
let RP=null;      // {a:{lat,lon,n,me}, b, r: laid route, busy, err, pick: 'a'|'b'|''}
const RP_KINDS=['bike','run','hike'];
/* where the planning map opens with no place chosen yet (Oslo), and what a search is nearer to until the map has gone there */
const RP_AT={lat:59.91,lon:10.75,z:11};
const rpKind=()=>{const v=viewOf('routes.plan','bike');return RP_KINDS.indexOf(v)>=0?v:'bike'};
const rpProfile=k=>k==='bike'?'bike':'run';
function rpOpen(k){
  if(k&&RP_KINDS.indexOf(k)>=0)viewSet('routes.plan',k);
  if(!RP)RP={a:{me:true,n:t('rplan.here')},b:null,r:null,busy:false,err:'',pick:''};
  go('routePlan');
}
/* "My location" is not asked while planning (Ivan, 24 Dec 2026: GPS only from "Start" to "Finish"): it is where the
   person is when they tap Start, and the route is laid from there in that tap. */
const rpMeA=()=>!!(RP&&RP.a&&RP.a.me);
async function rpGoNow(btn){
  const P=RP; if(!P||!P.b)return;
  let p=null;
  try{p=await uiBusy(btn,()=>locPosition())}catch(e){toast(t('rplan.noGps'),{kind:'warn'});return}
  P.a={lat:p.lat,lon:p.lon,n:t('rplan.here'),me:true,at:1};
  await uiBusy(btn,()=>rpLay()); if(RP===P&&P.r)rpKeep(btn,1);
}
function rpSet(end,place){
  if(!RP)return; RP[end]=place; RP.pick=''; RP.r=null; rpLay();
}
async function rpLay(){
  const P=RP; if(!P||!P.a||!P.b||P.a.lat==null){renderBg();return}
  const seq=(rpLay.n=(rpLay.n||0)+1); P.busy=true; P.err=''; P.r=null; renderBg();
  let r=null, err='';
  try{r=await rtfLay([P.a,P.b],rpProfile(rpKind()));if(!r)err='none'}catch(e){err=e&&/^(far|none)$/.test(e.message)?e.message==='far'?'far':'out':'net'}
  if(seq!==rpLay.n||RP!==P)return;
  P.busy=false; P.err=err;
  if(r){
    /* heights where the map's squares carry them (scripts/maps/add_heights.py): the climb is counted as for any route (routeSums) */
    const pts=r.pts.map((p,i)=>r.ele?{lat:p[0],lon:p[1],alt:r.ele[i]}:{lat:p[0],lon:p[1]}), sum=routeSums(pts);
    P.r={pts:pts,km:r.m/1000,steps:r.steps,up:sum.up,down:sum.down,top:sum.top,low:sum.low};
  }
  renderBg();
}
function rpKindSet(k){viewSet('routes.plan',k);if(RP&&RP.a&&RP.b)rpLay();else render()}
function rpSwap(){if(!RP)return;const a=RP.a;RP.a=RP.b;RP.b=a;rpLay()}
function rpPickOn(end){if(!RP)return;RP.pick=end;const i=document.getElementById('sq');if(i)i.blur();if(rtTop('search'))NAV.pop();render()}
function rpPicked(p){if(!RP||!RP.pick)return;haptic('tap');rpSet(RP.pick,{lat:p.lat,lon:p.lon,n:t('rplan.onMap')})}
/* From and To: a row each; the start goes back to "my location" from its own search. */
function rpEnd(end){
  const P=RP, x=P[end], pic=end==='a'?(x&&x.me?'locate':'pin'):'target';
  const label=x?x.n:t(end==='a'?'rplan.fromAsk':'rplan.toAsk'), sub=end==='a'&&x&&x.me&&x.lat==null?t('rplan.hereS'):t(end==='a'?'rplan.from':'rplan.to');
  return uiRow({pic:uiPic(pic),raw:true,label:'<span translate="no">'+esc(label)+'</span>',sub:esc(sub),
    onclick:"openSearch('routeTo',{end:'"+end+"'})",chev:true,cls:x?'':'rp-ask'});
}
const rpTurns=r=>r.steps.filter(s=>s.dir!=='arrive'&&s.dir!=='straight').length;
/* The height along the route, as a line under the figures; nothing where the map carries no heights. Distance across,
   height up, between the route's own lowest and highest point (never from zero, or a hill in Oslo looks flat). */
function rpHeights(r){
  if(!r||r.up==null||r.top==null)return'';
  const P=r.pts, n=P.length, W=320, H=40, step=Math.max(1,Math.floor(n/96)), span=Math.max(10,r.top-r.low);
  const pts=[], km=[0];
  for(let i=1;i<n;i++)km.push(km[i-1]+locKm(P[i-1].lat,P[i-1].lon,P[i].lat,P[i].lon));
  const all=km[n-1]||1;
  for(let i=0;i<n;i+=step)pts.push([km[i]/all*W,H-2-(P[i].alt-r.low)/span*(H-4)]);
  pts.push([W,H-2-(P[n-1].alt-r.low)/span*(H-4)]);
  return'<svg class="rp-prof" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" role="img" aria-label="'+esc(t('rplan.prof',{low:r.low,top:r.top}))+'">'+
    '<polyline fill="none" stroke="var(--acc)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" points="'+pts.map(p=>Math.round(p[0]*10)/10+','+Math.round(p[1]*10)/10).join(' ')+'"/></svg>';
}
function rpState(){
  const P=RP;
  if(P.pick)return'<p class="rp-say" role="status">'+icon('pin',20)+'<span>'+esc(t(P.pick==='a'?'rplan.pickA':'rplan.pickB'))+'</span></p>'+uiBtn(t('rplan.pickStop'),'rpPickOff()','ghost');
  if(P.busy)return uiWait(t('rplan.laying'));
  if(P.err)return'<p class="muted">'+esc(t({far:'rplan.far',out:'rplan.out',none:'rplan.none',net:'rplan.net'}[P.err]))+'</p>'+(P.err==='net'?uiBtn(t('rplan.again'),'rpLay()',''):'');
  if(!P.r)return P.b&&rpMeA()?'<p class="rp-say">'+icon('locate',20)+'<span>'+esc(t('rplan.atStart'))+'</span></p>':'';
  return'<p class="rp-sum"><b>'+esc(t('trails.km',{n:rtKm(P.r.km)}))+'</b>'+(P.r.up!=null?'<span>'+esc(t('rplan.up',{n:P.r.up}))+'</span>':'')+
    '<span>'+esc(t('rplan.turnsN',{n:rpTurns(P.r)}))+'</span></p>'+rpHeights(P.r);
}
/* Choosing a point on the map is called off: the screen as it was. */
function rpPickOff(){RP.pick='';render()}
function viewRoutePlan(){
  if(!RP)RP={a:null,b:null,r:null,busy:false,err:'',pick:''};
  const P=RP, k=rpKind(), ends=[P.a,P.b].filter(x=>x&&x.lat!=null);
  mapWant({key:'plan/'+(P.r?P.r.km:'')+'/'+ends.map(x=>x.lat+','+x.lon).join('/')+'/'+P.pick,sport:rtSport(k),
    routes:P.r?[{id:'plan',pts:P.r.pts}]:[],on:'plan',ends:!!P.r,
    box:P.r?mapBoxOf(P.r.pts):ends.length>1?mapBoxOf(ends):null,at:ends.length===1?{lat:ends[0].lat,lon:ends[0].lon,z:13}:RP_AT,
    pick:P.pick?rpPicked:null});
  const ready=!!(P.r&&!P.busy);
  return sportIn(rtSport(k),'<div class="rt rt-plan'+(ready?' rp-ready':'')+'">'+uiScreen({title:t('rplan.title'),compact:true,
    body:mapSlot({cls:'rt-map rp-map'+(P.pick?' rp-picking':''),label:t('rplan.map')})+
      rpState()+
      uiSeg({key:'routes.plan',items:RP_KINDS.map(x=>[x,t(RT_KIND_W[x]),smoIc(x)]),cur:k,label:t('rplan.kinds'),act:'rpKindSet({v})'})+
      uiList([rpEnd('a'),rpEnd('b'),P.a&&P.b?uiRow({pic:uiPic('repeat'),raw:true,label:esc(t('rplan.swap')),onclick:'rpSwap()'}):'',
        ready?uiRow({pic:uiPic('watch'),raw:true,label:esc(t('rplan.watch')),sub:esc(t('rplan.watchS')),onclick:'rpWatch()'}):''].filter(Boolean)),
    bar:ready?uiBtn(t('rplan.save'),'rpKeep(this,0)','')+uiBtn(t('trails.go'),'rpKeep(this,1)','primary wkstart'):
      P.b&&rpMeA()&&P.a.lat==null&&!P.pick?uiBtn(t('trails.go'),'rpGoNow(this)','primary wkstart'):''})+'</div>');
}
/* To the watch: the route as a GPX course with its heights, through the phone's own share sheet (Garmin Connect, Coros,
   Suunto and Wahoo each open one as a course); a file to save where there is no share sheet. Nothing goes to our server. */
async function rpWatch(){
  const P=RP; if(!P||!P.r||!P.b)return;
  const r={name:t('rplan.name',{to:P.b.n}),pts:P.r.pts}, gpx=routeGpx(r);
  const file=typeof File==='function'?new File([gpx],rtFile(r),{type:'application/gpx+xml'}):null;
  if(navigator.share&&file&&navigator.canShare&&navigator.canShare({files:[file]})){
    try{await navigator.share({files:[file]});return}catch(e){if(e&&e.name==='AbortError')return}
  }
  rtDown(new Blob([gpx],{type:'application/gpx+xml'}),rtFile(r));
}
/* Kept as an own route, named after where it goes; then the route's own screen, or straight to following it. */
async function rpKeep(btn,go1){
  const P=RP; if(!P||!P.r)return;
  const name=t('rplan.name',{to:P.b.n});
  const r=routeOf({src:'own',ext:'own:'+uid(),kind:rpKind(),name:name,pts:P.r.pts}); if(!r){toast(t('trails.addBad'),{kind:'warn'});return}
  const row=routePack(r); row.st=P.r.steps;      // the turns with their streets, for the voice on the way (kept on the phone with the route)
  try{await uiBusy(btn,()=>mapOwnPut(row))}catch(e){toast(t('trails.addBad'),{kind:'warn'});return}
  trailSet(row.id,{own:true},row); haptic('ok');
  rideRouteSet(row,r.pts);      // the next ride follows it (ui/ride-route.js; the ride's pages read routeForRide)
  RP=null; NAV.pop();
  if(go1)rtGo(row.id,''); else{toast(t('rplan.kept'),{kind:'ok'});rtShow(row.id,'')}
}

/* ---------- where to: the shared search ---------- */
function rpTake(end,place){const i=document.getElementById('sq');if(i)i.blur();if(rtTop('search'))NAV.pop();rpSet(end,place)}
function rpMe(){if(rtTop('search'))NAV.pop();rpSet('a',{me:true,n:t('rplan.here')})}
const rpEndNow=()=>{const e=rtTop('search');return e&&e.params&&e.params.end==='a'?'a':'b'};
function rpStreet(i){
  const s=(rpStreet.rows||[])[i]; if(!s)return;
  const end=rpEndNow(), name=s.name+(s.nr?' '+s.nr:'')+', '+s.town;
  if(!s.nr){rpTake(end,{lat:s.lat,lon:s.lon,n:name});return}
  rtfNumber(s,s.nr).then(p=>rpTake(end,{lat:p?p[0]:s.lat,lon:p?p[1]:s.lon,n:p?name:s.name+', '+s.town}),()=>rpTake(end,{lat:s.lat,lon:s.lon,n:s.name+', '+s.town}));
}
function rpTown(id){const c=(LOC_CITIES||[]).find(x=>x[0]===id);if(c)rpTake(rpEndNow(),{lat:c[2],lon:c[3],n:locRowName(c)})}
function rpLinkTake(){const l=rpLinkTake.l;if(l&&l.kind==='point')rpTake(rpEndNow(),{lat:l.lat,lon:l.lon,n:l.name||t('rplan.fromLink')})}
/* iOS lets a page read the clipboard only inside a tap, and asks; the field takes a paste without asking. */
async function rpPaste(){
  let s=''; try{s=await navigator.clipboard.readText()}catch(e){}
  const i=document.getElementById('sq');
  if(!s){toast(t('rplan.pasteNone'),{kind:'warn'});if(i)i.focus();return}
  if(i){i.value=s;searchTyped()}
}
searchDef('routeTo',{
  get placeholder(){return t('rplan.find')}, label:()=>t('rplan.find'), focus:true,
  get title(){return t('rplan.where')},
  head:function(){
    const end=rpEndNow();
    return uiList([end==='a'?uiRow({pic:uiPic('locate'),raw:true,label:esc(t('rplan.here')),onclick:'rpMe()'}):'',
      uiRow({pic:uiPic('clipboardPlus'),raw:true,label:esc(t('rplan.paste')),sub:esc(t('rplan.pasteS')),onclick:'rpPaste()'}),
      uiRow({pic:uiPic('pin'),raw:true,label:esc(t('rplan.onMapPick')),onclick:"rpPickOn('"+end+"')"}),
      uiRow({pic:uiPic('folderPlus'),raw:true,label:esc(t('rplan.gpx')),onclick:'NAV.pop();rtAdd()'})].filter(Boolean));
  },
  body:function(q){
    const s=String(q||'').trim(), link=routeLinkRead(s);
    if(link){
      rpLinkTake.l=link;
      if(link.kind==='point')return uiList([uiRow({pic:uiPic('pin'),raw:true,label:'<span translate="no">'+esc(link.name||t('rplan.fromLink'))+'</span>',sub:esc(t('rplan.linkAt',{lat:fmtFix(link.lat,5),lon:fmtFix(link.lon,5)})),onclick:'rpLinkTake()',chev:true})],t('rplan.link'));
      if(link.kind==='short')return'<p class="muted">'+esc(t('rplan.short'))+'</p>';
      if(link.kind==='query'){const i=document.getElementById('sq');if(i&&i.value!==link.q){setTimeout(()=>{i.value=link.q;searchTyped()},0)}return''}
    }
    if(routeFindFold(s).length<2)return'';
    const ix=rtfStreets.r;
    if(ix===undefined){rtfStreets().then(d=>{rtfStreets.r=d||null;if(SEARCH_ID==='routeTo')searchTyped()},()=>{rtfStreets.r=null;if(SEARCH_ID==='routeTo')searchTyped()});rtfStreets.r=false}
    if(!LOC_CITIES&&!LOC_LOADING&&!LOC_LOADERR)Promise.resolve(locLoad()).then(()=>{if(SEARCH_ID==='routeTo')searchTyped()});
    if(rtfStreets.r===false)return uiWaitIn(t('rplan.finding'));
    /* nearer first: to the start, or else to what the planning map shows, the place it opens on until it is there (never the phone's position: that waits for Start) */
    const c=MAPV&&MAPV.map&&String(MAPV.key||'').startsWith('plan/')?MAPV.map.getCenter():{lat:RP_AT.lat,lng:RP_AT.lon}, near=RP&&RP.a&&RP.a.lat!=null?[RP.a.lat,RP.a.lon]:c?[c.lat,c.lng]:null, st=ix?routeFind(ix,s,near):[]; rpStreet.rows=st;
    const towns=LOC_CITIES?locFind(LOC_CITIES,s.split(',')[0],'',3):[];
    const rows=st.map((x,i)=>uiRow({pic:uiPic('pin'),raw:true,label:'<span translate="no">'+esc(x.name+(x.nr?' '+x.nr:''))+'</span>',sub:'<span translate="no">'+esc(x.town+(x.muni&&x.muni!==x.town?', '+x.muni:''))+'</span>',onclick:'rpStreet('+i+')',chev:true}));
    const tw=towns.map(c=>uiRow({pic:uiPic('pin'),raw:true,label:'<span translate="no">'+esc(locRowName(c))+'</span>',sub:esc(locCountryName(c[4])),onclick:'rpTown('+(+c[0])+')',chev:true}));
    if(!rows.length&&!tw.length)return'<p class="muted">'+esc(t(ix?'rplan.noFind':'rplan.net'))+'</p>';
    return uiStack(rows.length?uiList(rows,t('rplan.addr')):'',tw.length?uiList(tw,t('trails.places')):'');
  }
});
