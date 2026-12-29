/* OVERHUMAN — Routes: real runs, hikes and rides on a real map

   Four screens: the map with its list (routes), one route (trail), what the person keeps (trailsMine), and following a
   route (trailGo). The data is data/map-store.js, the sums domain/routes.js, the map ui/map-view.js.

   Off until Ivan has seen it: ROUTES_ON is what the entry in Sport reads (routesEntry). */
const ROUTES_ON=false;
const RT_KINDS=['run','hike','bike'], RT_KIND_W={run:'trails.k.run',hike:'trails.k.hike',bike:'trails.k.bike'};
/* Steps of the two filters: [from, to) in km and metres; a ride is longer than a walk. */
const RT_KM={run:[[0,5],[5,10],[10,1e9]],hike:[[0,5],[5,10],[10,20],[20,1e9]],bike:[[0,20],[20,50],[50,1e9]]};
const RT_UP=[[0,100],[100,500],[500,1000],[1000,1e9]];
const RT_PAGE=20;
/* Where the list looks. Never stored and never sent: after a restart the list opens on the best known again. */
let RT_AT=null, RT_ROWS=null, RT_ERR=false, RT_SEQ=0, RT_N=RT_PAGE, RT_GO=null, RT_SEL=null;
const RT_ONE={};

const rtKind=()=>{const v=viewOf('routes.kind','hike');return RT_KINDS.indexOf(v)>=0?v:'hike'};
const rtPick=(k,all)=>{const i=all.findIndex(r=>r.join('-')===String(viewOf('routes.'+k,'')));return i<0?null:all[i]};
const rtFilter=()=>{const k=rtKind();return{kind:k,km:rtPick('km.'+k,RT_KM[k]),up:rtPick('up.'+k,RT_UP)}};
/* An id of the map file goes into a handler: letters, digits, '-', '_' and the ':' between its parts. */
const rtId=s=>String(s==null?'':s).replace(/[^A-Za-z0-9_:-]/g,'');
/* A name as it is read: the places of a route apart by a dash that never starts a line ("Gjendesheim – Besseggen – Memurubu").
   A hyphen inside one word stays ("Jo-stigen", "Nord-Fron"). */
const rtName=n=>String(n||'').replace(/_+/g,' ').replace(/(\p{Ll}{5})(\p{Lu}\p{Ll}{2})/gu,'$1 $2').replace(/\s+[-–—]\s+/g,'\u00a0– ').replace(/([\p{L}.)]{3,})-(?=\p{Lu}\p{L}{2})/gu,(m,a)=>/^(nord|sør|aust|øst|vest|nordre|søndre|indre|ytre|øvre|nedre)$/i.test(a)?m:a+'\u00a0– ');
/* … and the place, where several routes bear one name. */
const rtTitle=o=>rtName(o.n)+(o.at?', '+o.at:'');
const rtKm=v=>fmtNum(Math.round(v*10)/10);
const rtTime=m=>{const h=Math.floor(m/60),r=Math.round(m%60/5)*5,H=r===60?h+1:h,M=r===60?0:r;return!H?t('trails.min',{m:Math.max(5,M)}):M?t('trails.hm',{h:H,m:M}):t('trails.h',{h:H})};
const rtSport=k=>k==='hike'?'hike':k;
function routesEntry(sc){
  const k={run:'run',bike:'bike',hike:'hike',walk:'hike',other:'hike'}[sc];
  return ROUTES_ON&&k?uiList([uiRow({pic:uiPic('locate'),raw:true,label:esc(t('trails.entry')),sub:esc(t('trails.entrySub')),onclick:"rtOpen('"+k+"')",chev:true})]):'';
}
function rtOpen(k){viewSet('routes.kind',k);go('routes')}

/* ---------- 1. the map and the list ---------- */
/* No place chosen yet: the best known of the whole map, each kind, from the names file. */
async function rtLoad(){
  const seq=++RT_SEQ, at=RT_AT; RT_ERR=false; RT_ROWS=null;
  try{
    let rows;
    if(!await mapIndex()){if(seq===RT_SEQ){RT_ERR='none';rtTop('routes')&&renderBg()}return}      // no maps on the server yet
    if(at)rows=await mapRoutes(at);
    else{
      const names=await mapNames(), want={};
      RT_KINDS.forEach(k=>names.filter(o=>routeIs(o,k)).sort((a,b)=>routeKnown(b)-routeKnown(a)||b.km-a.km).slice(0,RT_PAGE*2).forEach(o=>{want[o.id]=o}));
      rows=(await Promise.all(Object.keys(want).map(id=>mapRoute(id,want[id].c)))).filter(Boolean);
    }
    if(seq!==RT_SEQ)return; RT_ROWS=rows;
  }catch(e){if(seq!==RT_SEQ)return;RT_ERR=true}
  rtTop('routes')&&renderBg();
}
const rtTop=s=>{const e=NAV[NAV.length-1];return e&&e.screen===s?e:null};
function rtList(){
  const f=rtFilter(); if(!RT_ROWS)return[];
  if(RT_AT)return routeNear(RT_ROWS,RT_AT,f);
  const inside=(v,r)=>!r||(v!=null&&v>=r[0]&&v<r[1]);
  return routeTwins(RT_ROWS.filter(o=>routeIs(o,f.kind)&&inside(o.km,f.km)&&inside(o.up,f.up))).sort((a,b)=>routeKnown(b)-routeKnown(a)||b.km-a.km).map(o=>({o:o,d:null}));
}
function rtLine(o,d){
  const m=rtKind()==='run'?null:routeTime(o);      // a walker's time says nothing about a run
  return[t('trails.km',{n:rtKm(o.km)}),o.up?t('trails.up',{n:fmtNum(o.up)}):o.up===0?t('trails.flat'):'',m?rtTime(m):'',d!=null&&d>=1?t('trails.away',{n:fmtNum(Math.round(d))}):''].filter(Boolean).slice(0,3).join(' · ');
}
/* … and that it is more than a day's walk, so nobody takes it for one. */
const rtDays=o=>routeDays(o)?'<span class="rt-days">'+icon('calendar',14)+esc(t('trails.days'))+'</span>':'';
const rtSub=(o,d)=>'<span>'+esc(rtLine(o,d))+'</span>'+rtDays(o);
function rtRow(o,d){
  return uiRow({raw:true,cls:'rt-row',label:'<span translate="no">'+esc(rtTitle(o))+'</span>',sub:rtSub(o,d),onclick:"rtShow('"+rtId(o.id)+"','"+rtId(o.c||'')+"')",chev:true});
}
/* A row of the list beside the map: a tap shows which line it is, the arrow (or a second tap) opens its page. */
function rtPickRow(o,d){
  const id=rtId(o.id), on=RT_SEL===o.id;
  return'<div class="k-row rt-row rt-two-way'+(on?' on':'')+'"><button type="button" class="rt-sel"'+(on?' aria-current="true"':'')+' onclick="rtSel(\''+id+'\',\''+rtId(o.c||'')+'\')"><span class="k-label" translate="no">'+esc(rtTitle(o))+'</span><span class="k-sub">'+rtSub(o,d)+'</span></button>'+
    '<button type="button" class="iconbtn" aria-label="'+uiAttr(t('trails.open',{name:rtTitle(o)}))+'" onclick="rtShow(\''+id+'\',\''+rtId(o.c||'')+'\')">'+icon('fwd',18)+'</button></div>';
}
function rtSel(id,c){
  if(RT_SEL===id){rtShow(id,c);return}
  RT_SEL=id; haptic('tap'); render();
  const r=RT_ONE[id], m=document.querySelector('.rt-map'); if(r)mapReach(r);
  if(m&&m.getBoundingClientRect().bottom<m.offsetHeight*.6+60)m.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
}
/* Lines under a tap on the map, the nearest first: the next of them after the one shown, so two that share a path both can be had. */
function rtTap(ids){const i=ids.indexOf(RT_SEL);RT_SEL=ids.length?ids[(i+1)%ids.length]:null;if(RT_SEL)haptic('tap');render()}
/* Under the map, always as tall: the name of the line shown, or how to find one. */
function rtNamed(list){
  const x=list.find(q=>q.o.id===RT_SEL);
  return'<div class="rt-named" role="status">'+(x?rtPickRow(x.o,x.d):'<p>'+icon('hike',20)+'<span>'+esc(t('trails.tapHint'))+'</span></p>')+'</div>';
}
function rtShow(id,c){go('trail',{id:id,c:c})}
/* What of it the map shows round a place: no more than 14 km each way, or a long route would push everything far off. */
function rtView(b){
  if(!RT_AT)return b;
  const y=14/111.2, x=y/Math.max(.2,Math.cos(RT_AT.lat*Math.PI/180));
  return[Math.max(b[0],RT_AT.lon-x),Math.max(b[1],RT_AT.lat-y),Math.min(b[2],RT_AT.lon+x),Math.min(b[3],RT_AT.lat+y)];
}
function viewRoutes(){
  const k=rtKind(), f=rtFilter();
  if(!RT_ROWS&&!RT_ERR&&!viewRoutes.asked){viewRoutes.asked=true;rtLoad().then(()=>{viewRoutes.asked=false})}
  const list=rtList(), show=list.slice(0,RT_N), nf=(f.km?1:0)+(f.up?1:0), filtered=nf>0;
  if(RT_SEL&&!show.some(x=>x.o.id===RT_SEL))RT_SEL=null;
  /* the map shows what the list shows; a place is looked at from its nearest ten */
  const lines=show.map(x=>({id:x.o.id,pts:RT_ONE[x.o.id]||(RT_ONE[x.o.id]=routeUnpack(x.o,'',true))})), look=RT_AT?show.map((x,i)=>[x.d,lines[i]]).sort((a,b)=>a[0]-b[0]).slice(0,6).map(x=>x[1]):lines.slice(0,12);
  mapWant({key:'near/'+k+'/'+(RT_AT?RT_AT.lat+','+RT_AT.lon:'')+'/'+[f.km,f.up].join('/')+'/'+look.length,sport:rtSport(k),routes:lines,
    box:look.length?rtView(mapBoxOf([].concat(...look.map(r=>r.pts)).concat(RT_AT?[RT_AT]:[]))):null,at:RT_AT?{lat:RT_AT.lat,lon:RT_AT.lon,z:11}:{lat:61.5,lon:10,z:6},
    on:RT_SEL,quiet:!!RT_SEL,tap:rtTap});
  const over='<button type="button" class="ohm-btn ohm-tr" aria-label="'+uiAttr(t('trails.near'))+'" onclick="rtNear(this)">'+icon('locate',20)+'</button>';
  const head=RT_AT?t('trails.round',{place:RT_AT.n}):t('trails.best');
  let body='';
  if(RT_ERR)body='<p class="muted">'+esc(t(RT_ERR==='none'?'trails.notYet':'trails.noNet'))+'</p>'+uiBtn(t('trails.again'),'rtAgain()','');
  else if(!RT_ROWS)body=uiWait(t('trails.wait'));
  else if(!list.length)body='<p class="muted">'+esc(t(filtered?'trails.none':'trails.noneAt'))+'</p>'+(filtered?uiBtn(t('trails.clear'),'rtClear()',''):'');
  else body=uiList(show.map(x=>rtPickRow(x.o,x.d)))+(list.length>show.length?uiBtn(t('trails.more'),'RT_N+=RT_PAGE;render()',''):'');
  const kept=['fav','done','own'].reduce((n,w)=>n+trailList(w).length,0);
  return sportIn(rtSport(k),'<div class="rt">'+uiScreen({title:t('trails.title'),compact:true,
    right:'<button type="button" class="iconbtn" aria-label="'+uiAttr(t('trails.search'))+'" onclick="openSearch(\'trail\')">'+icon('search',22)+'</button>',
    body:uiSeg({key:'routes.kind',items:RT_KINDS.map(x=>[x,t(RT_KIND_W[x]),smoIc(x==='hike'?'hike':x)]),cur:k,label:t('trails.kinds'),act:'rtKindSet({v})'})+
      mapSlot({cls:'rt-map',label:t('trails.mapAll',{n:show.length}),over:over})+(show.length?rtNamed(show):'')+
      '<div class="k-stack"><div class="rt-h"><h3 class="endname">'+esc(head)+'</h3>'+uiInfo({label:t('trails.order'),onclick:'rtOrder()'})+
        '<button type="button" class="k-chip rt-f'+(filtered?' on':'')+'" aria-pressed="'+filtered+'"'+(nf?' aria-label="'+uiAttr(t('trails.filterOn',{n:nf}))+'"':'')+' onclick="rtFilters()">'+icon('sliders',18)+esc(t('trails.filter'))+(nf?'<b class="rt-fn">'+nf+'</b>':'')+'</button></div>'+body+'</div>'+
      uiList([kept?uiRow({pic:uiPic('heart'),raw:true,label:esc(t('trails.mine')),onclick:"go('trailsMine')",chev:true}):'',
        uiRow({pic:uiPic('pin'),raw:true,label:esc(t('rplan.entry')),sub:esc(t('rplan.entryS')),onclick:"rpOpen('"+k+"')",chev:true}),
        uiRow({pic:uiPic('folderPlus'),raw:true,label:esc(t('trails.add')),sub:esc(t('trails.addS')),onclick:'rtAdd()'}),exploredEntry()].filter(Boolean))})+'</div>');
}
function rtKindSet(k){RT_N=RT_PAGE;viewSet('routes.kind',k);render()}
function rtAgain(){RT_ERR=false;render()}
function rtClear(){const k=rtKind();viewSet('routes.km.'+k,'');viewSet('routes.up.'+k,'');render()}
function rtOrder(){sheet('<h2>'+esc(t('trails.order'))+'</h2><p>'+esc(t('trails.orderT'))+'</p>'+(rtKind()==='run'?'<p>'+esc(t('trails.runT'))+'</p>':''))}
function rtFilters(){
  const k=rtKind(), f=rtFilter(), name=(r,u)=>{const a=fmtNum(r[0]),b=t(u,{n:fmtNum(r[1])});return r[0]===0?t('trails.upTo',{b:b}):r[1]>=1e9?t('trails.over',{a:t(u,{n:a})}):t('trails.range',{a:a,b:b})};
  const row=(key,all,cur,u,any)=>uiChips([['',t(any)]].concat(all.map(r=>[r.join('-'),name(r,u)])),cur?cur.join('-'):'',"rtFilt.bind(null,'"+key+"')");
  sheet('<div class="k-stack rt-fs"><h2>'+esc(t('trails.length'))+'</h2>'+row('km.'+k,RT_KM[k],f.km,'trails.km','trails.any')+
    '<h2>'+esc(t('trails.climb'))+'</h2>'+row('up.'+k,RT_UP,f.up,'trails.m','trails.anyUp')+uiBtn(t('trails.done'),'closeSheet()','primary')+'</div>');
}
function rtFilt(key,v){RT_N=RT_PAGE;viewSet('routes.'+key,v);render();rtFilters()}
/* The one place the position is asked for the list: on the tap, once, kept in memory only. What is asked of the server
   is the squares of 1° by 0.5° around it. */
/* Round the person's own town, set in the profile; without one, the search by place. The phone's position is not asked for
   here: Ivan, 24 Dec 2026, GPS only from "Start" to "Finish". */
async function rtNear(btn){
  if(locPlace())await uiBusy(btn,()=>locLoad());
  if(!rtTop('routes'))return;
  const c=rtTownOwn(); if(c)rtSet({lat:c[2],lon:c[3],n:locRowName(c)});else openSearch('trail');
}
function rtSet(at){RT_SEL=null;RT_AT=at;RT_ROWS=null;RT_ERR=false;RT_N=RT_PAGE;viewRoutes.asked=false;render()}

/* A route in the search: its own line, small, from the names file ("xxyy…", scripts/maps/build_routes.py), else its sport's icon. */
function rtShape(o){
  const s=/^(\d{4}){2,}$/.test(o.s||'')?'<svg viewBox="-8 -8 115 115" width="28" height="28"><path d="M'+o.s.match(/\d{4}/g).map(p=>+p.slice(0,2)+' '+ +p.slice(2)).join('L')+'"/></svg>':icon(smoIc(rtSport(o.k)),20);
  return'<span class="k-ic rt-shape'+(o.k==='hike'?' hike':'')+'"'+sportAttr(rtSport(o.k))+' aria-hidden="true">'+s+'</span>';
}
/* Where the places are looked at from: the place on the map, else the city the person has set. Read on the phone, sent nowhere. */
function rtTownOwn(){const l=locPlace();return l&&l.city&&(LOC_CITIES||[]).find(x=>x[4]===l.country&&(x[1]===l.city||x[5]===l.city))||null}
function rtFrom(){
  if(RT_AT)return RT_AT;
  const c=rtTownOwn();
  return c?{lat:c[2],lon:c[3]}:null;
}
/* the shared search: routes by name, and places to look around */
searchDef('trail',{
  get placeholder(){return t('trails.find')}, label:()=>t('trails.find'), focus:true,
  body:function(q){
    if(!mapNames.r&&!RT_ERR)mapNames().then(()=>{if(SEARCH_ID==='trail'&&document.getElementById('sq'))searchTyped()},()=>{RT_ERR=true;if(SEARCH_ID==='trail'&&document.getElementById('sq'))searchTyped()});
    if(!LOC_CITIES&&!LOC_LOADING&&!LOC_LOADERR)Promise.resolve(locLoad()).then(()=>{if(SEARCH_ID==='trail'&&document.getElementById('sq'))searchTyped()});
    const s=searchFold(String(q||'').trim()); if(s.length<2)return'';
    if(!mapNames.r&&!RT_ERR)return uiWaitIn(t('trails.wait'));
    const w=o=>((' '+o.key.replace(/[^\p{L}\p{N}]+/gu,' ')).indexOf(' '+s)>=0?3:0)+routeKnown(o)+(o.k===rtKind()?1:0);
    const hit=routeSame((mapNames.r||[]).filter(o=>o.key.indexOf(s)>=0).sort((a,b)=>w(b)-w(a))).slice(0,20), town=LOC_CITIES?locPlaces(LOC_CITIES,q,rtFrom(),'NO',3):[];
    const places=town.map(c=>uiRow({pic:uiPic('pin'),raw:true,label:'<span translate="no">'+esc(locRowName(c))+'</span>',sub:esc(locCountryName(c[4])),onclick:'rtTown('+(+c[0])+')',chev:true}));
    const rows=hit.map(o=>uiRow({raw:true,cls:'rt-row',pic:rtShape(o),label:'<span translate="no">'+esc(rtTitle(o))+'</span>',sub:rtSub(o),onclick:"rtShow('"+rtId(o.id)+"','"+rtId(o.c)+"')",chev:true}));
    if(!rows.length&&!places.length)return'<p class="muted">'+esc(t(RT_ERR&&RT_ERR!=='none'?'trails.noNet':'trails.noFind'))+'</p>';
    const R=rows.length?uiList(rows,t('trails.routes')):'', L=places.length?uiList(places,t('trails.places')):'';
    return town.length&&[town[0][1],locRowName(town[0])].some(n=>searchFold(n)===s)?uiStack(L,R):uiStack(R,L);      // the name of a town: the town first
  }
});
function rtTown(id){const c=(LOC_CITIES||[]).find(x=>x[0]===id);if(!c)return;const i=document.getElementById('sq');if(i)i.blur();NAV.pop();rtSet({lat:c[2],lon:c[3],n:locRowName(c)})}

/* ---------- 2. one route ---------- */
let RT_CUR=null;      // {id, row, r, saved, ph}
async function rtFetch(id,c){
  let row=null, fail=false;
  try{row=await mapRoute(id,c)}catch(e){fail=true}
  const got=await Promise.all([mapKv('off/'+id),rtPhotos(id)]);
  RT_CUR={id:id,row:row,fail:fail,r:row?routeUnpack(row,row.by||''):null,saved:got[0]||null,ph:got[1]};
  if(rtTop('trail')||rtTop('trailGo'))renderBg();
}
const RT_EST=['trails.est.0','trails.est.1','trails.est.2','trails.est.3','trails.est.4'];
const RT_NO={green:'trails.no.green',blue:'trails.no.blue',red:'trails.no.red',black:'trails.no.black'};
const RT_SAC={hiking:'trails.sac.hiking',mountain_hiking:'trails.sac.mountain_hiking',demanding_mountain_hiking:'trails.sac.demanding_mountain_hiking',
  alpine_hiking:'trails.sac.alpine_hiking',demanding_alpine_hiking:'trails.sac.demanding_alpine_hiking',difficult_alpine_hiking:'trails.sac.difficult_alpine_hiking'};
const RT_NONE={fav:'trails.e.fav',done:'trails.e.done',own:'trails.e.own'};
function rtGradeWord(o){
  const g=routeGrade(o); if(!g)return null;
  if(g.by==='est')return{w:t(RT_EST[g.v]),est:true,why:t('trails.estT')};
  if(g.by==='mtb')return{w:t('trails.mtb',{n:g.v.replace(/\D.*$/,'')}),why:t('trails.mtbT')};
  const words=g.by==='no'?RT_NO:RT_SAC; if(!Object.prototype.hasOwnProperty.call(words,g.v))return null;
  return{w:t(words[g.v]),why:t(g.by==='no'?'trails.noT':'trails.sacT')};
}
function viewTrail(p){
  const id=p&&p.id;
  if(!RT_CUR||RT_CUR.id!==id){RT_CUR={id:id,wait:true};rtFetch(id,p.c)}
  const C=RT_CUR, o=C.row, r=C.r;
  if(C.wait)return uiScreen({title:t('trails.title'),compact:true,body:uiWait(t('trails.wait'))});
  if(!r)return uiScreen({title:t('trails.title'),compact:true,body:'<p class="muted">'+esc(t(String(id).indexOf('own:')===0?'trails.goneOwn':'trails.gone'))+'</p>'+uiBtn(t('trails.again'),'RT_CUR=null;render()','')});
  const T=trailOf(id), own=String(id).indexOf('own:')===0, k=rtSport(o.k), time=routeTime(o), g=rtGradeWord(o);
  mapWant({key:'one/'+id,sport:k,routes:[{id:id,pts:r.pts}],on:id,ends:true,box:mapBoxOf(r.pts)});
  const heart='<button type="button" class="iconbtn rt-heart'+(T.fav?' on':'')+'" aria-pressed="'+!!T.fav+'" aria-label="'+uiAttr(t(T.fav?'trails.favOff':'trails.fav'))+'" onclick="rtFav()">'+icon('heart',22,0,!!T.fav)+'</button>';
  const tiles=[{label:t(o.loop?'trails.lenLoop':'trails.lenOne'),value:t('trails.km',{n:rtKm(o.km)})},
    o.up!=null?{label:t('trails.climb'),value:o.up?t('trails.m',{n:fmtNum(o.up)}):t('trails.flatT')}:null,
    time?{label:t('trails.time'),value:rtTime(time)}:null, g?{label:t(g.est?'trails.gradeEst':'trails.grade'),value:g.w}:null].filter(Boolean);
  const L=C.saved, act=(ic,l,s,js,chev)=>uiRow({pic:uiPic(ic),raw:true,label:esc(l),sub:s?esc(s):'',onclick:js,chev:chev});
  return sportIn(k,'<div class="rt rt-one">'+uiScreen({title:rtTitle(o),right:heart,
    body:mapSlot({cls:'rt-map one',label:t('trails.mapOne',{name:o.n})})+
      uiTiles(tiles)+(routeDays(o)?'<p class="rt-long">'+icon('calendar',20)+'<span><b>'+esc(t('trails.days'))+'</b>'+esc(t('trails.daysT',{t:rtTime(time)}))+'</span></p>':'')+rtCare()+uiBtn(t('trails.go'),"rtGo('"+rtId(id)+"','"+rtId(p.c||'')+"')",'primary')+
      '<div class="k-stack">'+(time||g?'<div class="rt-how">'+uiBtn(t('trails.how'),'rtHow()','ghost')+'</div>':'')+'</div>'+
      (r.up!=null?'<div class="card">'+routeHeights({route:r})+'</div>':'')+
      (o.f?'<p class="rt-fame">'+esc(t('trails.passes',{place:o.f[0]}))+'</p>':'')+
      rtPhotoStrip(C)+
      uiList([act('check',T.done?t('trails.marked',{d:fmtD(T.done)}):t('trails.mark'),'','rtDone()'),
        act('download',L?t('trails.savedN',{n:fmtNum(Math.max(.1,Math.round(L.bytes/1e5)/10))}):t('trails.save'),'','rtSave(this)'),
        act('share',t('trails.share'),t('trails.shareS'),'rtShare()'),
        act('download',t('trails.gpx'),t('trails.gpxS'),'rtGpx()'),
        own?act('trash',t('trails.del'),'','rtOwnDel()'):''].filter(Boolean))+
      (own?'':'<p class="tiny dim">'+esc(t('trails.source'))+': <span translate="no">'+esc(o.op?t('trails.bySrc',{by:o.by,op:o.op}):o.by||'')+'</span></p>')})+'</div>');
}
/* What following needs of the phone, said before "Start" and, on the web, again on the way: only there the screen must stay on. */
const rtCare=short=>{
  const i=uiInfo({label:t('trails.safe.i'),onclick:'rtSafeInfo()'});
  return short&&storeApp()?'<p class="rt-safe">'+esc(t('trails.safe.i'))+i+'</p>':
    '<p class="rt-care">'+icon('phoneUp',22)+'<span><b>'+esc(t(storeApp()?'trails.gpsEats':'trails.screen'))+'</b>'+(short?'':esc(t('trails.battery')))+'</span>'+i+'</p>';
};
/* Asked once, here: a route already being followed is never cut off (routeCan, domain/routes.js). */
function rtGo(id,c){
  if(!routeCan('guide'))return;
  if(rtSafeOk())rtBegin(id,c);else go('trailSafe',{id:id,c:c});
}

/* ---------- before the first "Start" ----------
   Ivan, 24 Dec: one short screen about safety, agreed to once. The answer is kept with the version of the text it was given
   to (settings.trailSafe, {v, at}): a text that changes in substance takes the next number and is asked about again. What it
   says of 112 and 113 is from Norwegian authorities (docs/team/specs/run-hike-routes.md, section 10). */
const RT_SAFE_V=1;
const rtSafeOk=()=>{const s=ST.settings.trailSafe;return!!s&&s.v>=RT_SAFE_V};
const rtSafeList=()=>uiList([['locate',t('trails.safe.map')],['warn',t('trails.safe.trail')],['cloud',t('trails.safe.weather')],['note',t('trails.safe.paper')],['phoneUp',t('trails.safe.app')],['pulse',t('trails.safe.call')]].map(x=>uiRow({pic:uiPic(x[0]),raw:true,label:esc(x[1]),cls:'rt-safer'})));
function viewTrailSafe(p){
  return uiScreen({title:t('trails.safe.h'),body:rtSafeList()+uiBtn(t('trails.safe.yes'),"rtSafeYes('"+rtId(p.id)+"','"+rtId(p.c||'')+"')",'primary')});
}
function rtSafeYes(id,c){ST.settings.trailSafe={v:RT_SAFE_V,at:stampAt()};save();NAV.pop();rtBegin(id,c)}
/* The same words later, behind the (i): over the map, so that reading them does not end the way. */
function rtSafeInfo(){sheet('<h2>'+esc(t('trails.safe.h'))+'</h2>'+rtSafeList())}
function rtHow(){
  const o=RT_CUR.row, g=rtGradeWord(o), m=routeTime(o); let back='';
  if(m&&!o.loop)back='<p>'+esc(t('trails.timeOne',{t:rtTime(routeTime({k:o.k,km:o.km,up:o.down,down:o.up}))}))+'</p>';
  sheet('<h2>'+esc(t('trails.how'))+'</h2>'+(m?'<p>'+esc(t('trails.timeT'))+'</p>'+back:'')+(g?'<p>'+esc(g.why)+'</p>':''));
}
const rtCell=()=>{const o=RT_CUR&&RT_CUR.row||{};return o.at?Object.assign({},o,{n:rtTitle(o)}):o};
function rtFav(){const T=trailOf(RT_CUR.id);trailSet(RT_CUR.id,{fav:!T.fav},rtCell());haptic('tap');render()}
function rtDone(){const T=trailOf(RT_CUR.id);trailSet(RT_CUR.id,{done:T.done?'':today()},rtCell());haptic('tap');render()}
async function rtSave(btn){
  const C=RT_CUR;
  if(C.saved){confirmSheet(t('trails.unsave'),t('trails.unsaveB'),t('trails.del'),async function(){await mapDrop(C.id);C.saved=null;renderBg()});return}
  if(!routeCan('offline'))return;
  try{await uiBusy(btn,()=>mapSave(C.row,C.r.pts));C.saved=await mapKv('off/'+C.id);toast(t('trails.saved'),{kind:'ok'})}
  catch(e){toast(t('trails.saveBad'),{kind:'warn'})}
  renderBg();
}
const rtFile=r=>(String(r.name||'route').normalize('NFD').replace(/[^\w-]+/g,'-').replace(/^-+|-+$/g,'')||'route')+'.gpx';
function rtDown(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}
function rtGpx(){const r=RT_CUR.r;rtDown(new Blob([routeGpx(r)],{type:'application/gpx+xml'}),rtFile(r))}
/* An invitation, sent the way the person sends anything: the phone's own share sheet. */
async function rtShare(){
  const r=RT_CUR.r, o=RT_CUR.row, text=t(o.up?'trails.shareT':'trails.shareF',{name:o.n,km:rtKm(o.km),up:fmtNum(o.up||0)});
  const file=typeof File==='function'?new File([routeGpx(r)],rtFile(r),{type:'application/gpx+xml'}):null;
  if(navigator.share){
    const d=file&&navigator.canShare&&navigator.canShare({files:[file]})?{files:[file],text:text}:{text:text};
    try{await navigator.share(d);return}catch(e){if(e&&e.name==='AbortError')return}
  }
  rtGpx();
}
/* own photos of a route: on this phone only, like the workout's (data/photos.js) */
const rtPhKey=id=>'ph/'+(photoOwner()?'@'+photoOwner()+'/':'')+id;
const rtPhotos=async id=>(await mapKv(rtPhKey(id)))||[];
function rtPhotoStrip(C){
  return'<div class="k-stack"><h3 class="endname">'+esc(t('trails.photos'))+'</h3><div class="rt-ph">'+
    (C.ph||[]).map((x,i)=>'<button type="button" class="rt-pt" aria-label="'+uiAttr(t('trails.photoN',{n:i+1}))+'" onclick="rtPhDel(\''+rtId(x)+'\')"><img data-photo="'+esc(x)+'" alt=""></button>').join('')+
    '<button type="button" class="rt-pt add" onclick="rtPhAdd()">'+icon('camera',22)+'<span>'+esc(t('trails.photoAdd'))+'</span></button></div><p class="tiny dim">'+esc(t('trails.photoT'))+'</p></div>';
}
function rtPhAdd(){
  const i=document.createElement('input'), C=RT_CUR; i.type='file'; i.accept='image/'+'*'; i.hidden=true;
  i.onchange=async function(){
    const f=i.files&&i.files[0]; i.remove(); if(!f)return;
    try{const b=await photoShrink(f), id='rt-'+uid(); await photoPut(id,b); C.ph=(await rtPhotos(C.id)).concat([id]); await mapKvPut(rtPhKey(C.id),C.ph)}
    catch(e){toast(t('trails.photoBad'),{kind:'warn'})}
    renderBg();
  };
  document.body.appendChild(i); i.click();
}
function rtPhDel(x){
  const C=RT_CUR;
  sheet('<div class="k-stack"><img class="rt-big" data-photo="'+esc(x)+'" alt="">'+uiBtn(t('trails.del'),"rtPhDelQ('"+rtId(x)+"')",'')+'</div>'); hydratePhotos();
}
function rtPhDelQ(x){
  const C=RT_CUR;
  confirmSheet(t('trails.photoDel'),'',t('trails.del'),async function(){C.ph=(await rtPhotos(C.id)).filter(y=>y!==x);await mapKvPut(rtPhKey(C.id),C.ph);photoDel(x);renderBg()});
}

/* ---------- own GPX files ---------- */
function rtAdd(){
  const i=document.createElement('input'); i.type='file'; i.accept='.gpx,application/gpx+xml,application/xml,text/xml'; i.hidden=true;
  i.onchange=async function(){const f=i.files&&i.files[0];i.remove();if(f)rtTake(await f.text(),f.name)};
  document.body.appendChild(i); i.click();
}
async function rtTake(text,file){
  let g=null; try{g=gpxRoutes(text)[0]}catch(e){}
  if(!g){toast(t('trails.addBad'),{kind:'warn'});return}
  const row=routePack(routeOf({src:'own',ext:'own:'+uid(),kind:rtKind(),name:g.name||String(file||'').replace(/\.gpx$/i,'')||t('trails.noName'),pts:g.pts}));
  try{await mapOwnPut(row)}catch(e){toast(t('trails.addBad'),{kind:'warn'});return}
  trailSet(row.id,{own:true},row); toast(t('trails.added'),{kind:'ok'}); rtShow(row.id,'');
}
function rtOwnDel(){
  const id=RT_CUR.id;
  confirmSheet(t('trails.ownDel'),t('trails.ownDelB'),t('trails.del'),function(){trailSet(id,{own:false,fav:false,done:''});mapOwnDel(id);mapDrop(id);RT_CUR=null;back()});
}

/* ---------- 3. what the person keeps ---------- */
function viewTrailsMine(){
  const w=viewOf('routes.mine','fav'), cur=['fav','done','own'].indexOf(w)<0?'fav':w, list=trailList(cur);
  return uiScreen({title:t('trails.mine'),body:uiSeg({key:'routes.mine',items:[['fav',t('trails.m.fav'),'heart'],['done',t('trails.m.done'),'check'],['own',t('trails.m.own'),'folder']],cur:cur,label:t('trails.mine')})+
    (list.length?uiList(list.map(x=>rtRow(x))):'<p class="muted">'+esc(t(RT_NONE[cur]))+'</p>')});
}

/* ---------- 4. on the way ----------
   Ivan, 24 Dec 2026: GPS only from "Start" to "Finish", and the place stays on the phone. rtBegin is the one start, reached
   from "Start" after the safety text is agreed to; "Finish" and leaving the screen in any way end it, and nothing of where
   the person was is left (rtEnd). Nothing in this part saves or sends (test/location.test.js, test/trails-move.test.js).
   A web page is stopped by the phone when the screen is locked, so the screen is kept on while this one is open, and the
   page says it. */
function rtBegin(id,c){
  rtEnd(); RT_GO={at:null,st:null};
  if(!PLACE_SRC.can())RT_GO.fail=true;
  else{rtAsk();RT_GO.beat=setInterval(rtBeat,5000);rtAwake()}
  if(rtTop('trailGo'))render();else go('trailGo',{id:id,c:c});
}
function rtEnd(){
  const G=RT_GO; if(!G)return;
  RT_GO=null; clearInterval(G.beat); if(G.w)G.w(); if(G.lock)G.lock.release().catch(()=>{});
  for(const k in G)delete G[k];
  rtPut.h=null; mapForget();
}
function viewTrailGo(p){
  const id=p&&p.id;
  if(!RT_CUR||RT_CUR.id!==id){RT_CUR={id:id,wait:true};rtFetch(id,p.c)}
  const C=RT_CUR, r=C.r, o=C.row;
  if(!r)return uiScreen({title:t('trails.title'),compact:true,body:C.wait?uiWait(t('trails.wait')):'<p class="muted">'+esc(t('trails.gone'))+'</p>'});
  mapWant({key:'go/'+id,sport:rtSport(o.k),routes:[{id:id,pts:r.pts}],on:id,ends:true,me:true,went:RT_GO&&RT_GO.st?RT_GO.st.went:[],box:mapBoxOf(r.pts),pad:{top:90,bottom:330,left:36,right:36},drag:()=>{if(RT_GO)RT_GO.free=true}});
  return sportIn(rtSport(o.k),'<div class="rt rt-go">'+mapSlot({cls:'rt-full',label:t('trails.mapOne',{name:o.n}),
      over:'<button type="button" class="ohm-btn ohm-tl" aria-label="'+uiAttr(t('trails.back'))+'" onclick="rtStop()">'+icon('back',22)+'</button>'+
        '<button type="button" class="ohm-btn ohm-tr" aria-label="'+uiAttr(t('trails.centre'))+'" onclick="rtCentre()">'+icon('locate',20)+'</button>'+
        '<div id="rnban">'+rideBanner(RT_GO&&RT_GO.turn)+'</div>'})+
    '<div class="rt-panel" id="rtpanel" role="status">'+rtPanel()+'</div></div>');
}
/* A mistaken tap must not end it half way up a mountain. */
function rtStop(){if(!RT_GO){back();return}confirmSheet(t('trails.stopQ'),t('trails.stopT'),t('trails.stop'),function(){rtEnd();back()})}
const rtMeters=m=>fmtNum(m<100?Math.round(m):Math.round(m/10)*10);
/* One thing at a time, the one that matters most: no position, an old one, an unsure one, off the route, else how much is left. */
function rtPanel(){
  const G=RT_GO, o=RT_CUR&&RT_CUR.row; if(!o)return'';
  if(!G)return rtCare(true)+uiBtn(t('trails.go'),"rtGo('"+rtId(RT_CUR.id)+"','"+rtId(o.c||'')+"')",'primary');      // left and come back to: only "Start" starts
  const S=G.st, say=(cls,ic,h,p)=>'<div class="rt-off '+cls+'">'+icon(ic,26)+'<span><b>'+esc(h)+'</b>'+p.filter(Boolean).map(x=>'<span>'+esc(x)+'</span>').join('')+'</span></div>';
  const was=S&&S.lost?t('trails.wasOff',{n:rtMeters(S.off)}):'';
  let top;
  if(G.fail)top=say('gps','locate',t('trails.lostH'),[t('trails.noPos')]);
  else if(!G.at)top='<div class="rt-say">'+uiWaitIn(t('trails.gps'))+'</div>';
  else if(G.gone)top=say('gps','locate',t('trails.lostH'),[t(was?'trails.lostOff':'trails.lostT',{t:new Date(G.at.at).toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit'}),n:rtMeters(S?S.off:0)}),t('trails.signs')]);
  else if(S&&S.weak)top=say('gps','locate',t('trails.weakH',{n:rtMeters(G.at.acc)}),[was||t('trails.weakT'),t('trails.signs')]);
  else if(S&&S.off>2000)top='<div class="rt-say">'+esc(t('trails.far',{n:fmtNum(Math.round(G.start))}))+'</div>';
  else if(S&&S.lost)top=say('out','warn',t('trails.offH',{n:rtMeters(S.off)}),[t('trails.off')]);
  else{
    const L=routeLeft(o,S.km/Math.max(.001,S.all)), went=S.went.reduce((n,w)=>n+routeRide(o,w[0],w[1],S.all),0);
    const cell=(v,w)=>'<div><b>'+esc(v)+'</b><span>'+esc(t(w))+'</span></div>';
    top=L.km<.05?'<div class="rt-say">'+esc(t('trails.arrived'))+'</div>':'<div class="rt-two">'+cell(t('trails.km',{n:rtKm(L.km)}),'trails.left')+
      (L.min!=null?cell('≈ '+rtTime(L.min),'trails.eta'):'')+(L.up!=null?cell(t('trails.m',{n:fmtNum(L.up)}),'trails.upLeft'):'')+cell(t('trails.km',{n:rtKm(went)}),'trails.walked')+'</div>';
  }
  return top+rtCare(true)+uiBtn(t('trails.stop'),'rtStop()','');
}
function rtPut(){const e=document.getElementById('rtpanel');if(e){const h=rtPanel();if(rtPut.h!==h||!e.firstChild){rtPut.h=h;e.innerHTML=h}}}
function rtCentre(){if(RT_GO&&RT_GO.at){RT_GO.free=false;mapMe(RT_GO.at,true)}}
function rtMoved(p){
  const G=RT_GO, C=RT_CUR; if(!G||!C||!C.r)return;
  const now=Date.now(), was=!!(G.st&&G.st.lost), pts=C.r.pts;
  p=Object.assign({},p,{at:p.at>now-864e5&&p.at<=now?p.at:now});      // a clock that cannot be right: the moment it came
  if(G.at&&p.at<G.at.at)return;
  G.at=p; G.fail=false; G.gone=!routeFresh(p,now);
  if(!G.gone){
    G.fixes=(G.fixes||[]).filter(f=>p.at-f.at<=ROUTE_MOVE.ms).concat([p]); p.dir=routeHead(G.fixes);
    G.st=routeWay(pts,p,G.st); G.start=locKm(p.lat,p.lon,pts[0].lat,pts[0].lon);
    if(G.st.lost&&!was&&G.st.off<=2000)haptic('warn');
    mapWent(G.st.went);
    G.turn=!G.st.lost&&!G.st.weak&&G.st.off<=2000?rideTurnFor(C.row,G.st):null; rideSayTurn(C.id,G.turn);
  }
  const ban=document.getElementById('rnban'); if(ban)ban.innerHTML=rideBanner(!G.gone&&G.turn);
  rtMark(!G.gone&&!G.free&&!G.st.weak&&G.st.off<=2000); rtPut();
}
/* The mark: an old position loses its arrow and its colour. */
/* A route with its turns (one planned here) is followed heading-up and close; any other as before. */
function rtMark(follow){
  const G=RT_GO; if(!G||!G.at)return;
  G.at.old=!!(G.gone||G.fail); if(G.at.old)G.at.dir=null;
  if(follow&&RT_CUR&&RT_CUR.row&&RT_CUR.row.st)mapNav(G.at,G.at.dir,16.5);else mapMe(G.at,follow);
}
/* Every few seconds: silence is not "still here". The phone is asked anew first, and what it gave last is called old in time. */
function rtBeat(){
  const G=RT_GO; if(!G||!G.at)return;
  const now=Date.now(), gone=!routeFresh(G.at,now);
  if(now-G.at.at>ROUTE_FIX_MS/2&&now-(G.asked||0)>ROUTE_FIX_MS/2&&!G.fail)rtAsk();
  if(gone!==!!G.gone){G.gone=gone;if(gone)haptic('warn');rtMark(false)}
  rtPut();
}
function rtAsk(){
  const G=RT_GO; if(G.w)G.w(); G.asked=Date.now();
  G.w=PLACE_SRC.watch(p=>{if(RT_GO===G)rtMoved(p)},denied=>{if(RT_GO===G&&(!G.at||denied)){G.fail=true;rtMark(false);rtPut()}});
}
/* On the web the screen is kept on; the phone lets go of that whenever the app is left, so it is asked again on the way back. */
function rtAwake(){
  if(!RT_GO||storeApp()||!navigator.wakeLock||document.visibilityState!=='visible')return;
  const G=RT_GO; navigator.wakeLock.request('screen').then(l=>{if(RT_GO===G)G.lock=l;else l.release()},()=>{});
}
document.addEventListener('visibilitychange',function(){rtAwake();if(document.visibilityState==='visible')rtBeat()});
/* After every draw (app.js). */
function routesAfterRender(now){
  if(now!=='trailGo')rtEnd();
  document.documentElement.classList.toggle('rt-on',now==='trailGo'||now==='exploredMap');
  mapAfterRender();
  if(now==='trailGo'&&RT_GO&&RT_GO.at)rtMark(!RT_GO.free&&!RT_GO.gone&&!!RT_GO.st&&!RT_GO.st.weak&&RT_GO.st.off<=2000);
}
