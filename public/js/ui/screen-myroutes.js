/* OVERHUMAN — My routes (Ivan, 29 Dec: the routes kept, «найдовші, найкоротші, найцікавіші», a month and a year,
   «скільки відсотків нової території міста», game marks, «як робиться Strava»; «Місце біля дому враховувати теж окей»)

   The tracks of My map, on this phone only (data/map-store.js), read as routes: the bests, what a month or a year opened,
   the marks of the place, every route, and one route with its line. The sums are domain/my-routes.js; what a track
   opened in the place is what My map counted (domain/explored.js). Home counts in one's own numbers; only a route that
   leaves the phone loses its first and last MYR_HIDE metres (Strava's "hide start and end").

   Opened from My map (ui/screen-explored.js). Nothing here is synced or sent: a shared picture is made on the phone
   and goes where the person sends it. */
let MYR=null;                                         // {wait, err, rows, pts: {id: line}, place: {id, name, share, m, all}}
const myrPer=()=>viewOf('myroutes.period','m')==='y'?'y':'m';
const myrSport=k=>t(EX_SPORT_W[k]||'explored.hike');
const myrDate=at=>at?fmtDate(new Date(String(at).slice(0,10)+'T12:00:00'),{day:'numeric',month:'short'}):'';
const MYR_NEAR=10;                                    // km: a route whose middle is further from its town is "near" it (a trail between towns)
/* The town of a point: the biggest within MYR_NEAR km (Kyiv, not the district the run went through), else the nearest. */
function myrTownAt(rows,lat,lon){
  let big=null;for(const c of rows){if(Math.abs(c[2]-lat)>.2||locKm(lat,lon,c[2],c[3])>MYR_NEAR)continue;if(!big||c[6]>big[6])big=c}
  return big||locNearest(rows,lat,lon);
}
const myrOpen=()=>rtTop('myRoutes')||rtTop('myRoute')||rtTop('myRoutesAll');
async function myrLoad(){
  const M=MYR={wait:true};
  try{
    await trackSweep(ST.extGone);
    const tracks=[], own=photoOwner();
    for(const id of await trackIds()){const r=await mapKv(trackKey(id));if(r)tracks.push({id:id,k:r.k,at:r.at||'',pts:routeUnpack({p:r.p},'',true)||[]})}
    if(own!==photoOwner()||MYR!==M)return;
    /* the place most of them went through, as My map opens it; every other town of My map they went through, with its
       share; without one the routes are still routes */
    let gain={},place=null;const towns={},newN={};
    try{
      const ix=await exploreIndex(), list=(ix&&ix.explore)||[], one=tracks.length&&list.length?await exPick(list,viewOf('explored.place','')):null, boxes=await trackBoxes();
      for(const x of list){
        if(!Object.keys(boxes).some(id=>boxMeet(boxes[id].b,x.box)))continue;
        const d=await exploreJson(x.id+'.json'),P=explorePlace(d),K=await exploredCount(P,d.v),S=exploreSum(P,exploreSee(K,'').passed);
        if(MYR!==M)return;
        towns[x.id]={id:x.id,name:exNameOf(x),share:S.share,box:x.box};
        Object.keys(K.gain||{}).forEach(id=>{newN[id]=(newN[id]||0)+(K.gain[id].n||0)});
        if(one&&x.id===one.id){gain=K.gain||{};if(S.m>0)place={id:one.id,name:exNameOf(one),share:S.share,m:S.m,all:S.all}}
      }
    }catch(e){}
    /* the town each route is in: the nearest of public/data/cities.json to its middle, on the phone (ui/screen-location.js) */
    let cities=null;try{cities=await locLoad()}catch(e){}
    if(MYR!==M)return;
    const pts={},near={};tracks.forEach(x=>{pts[x.id]=x.pts;const c=x.pts.length&&cities?x.pts[x.pts.length>>1]:null, n=c&&myrTownAt(cities,c.lat,c.lon);
      if(n)near[x.id]={id:n[0],name:locRowName(n),cc:n[4],lat:n[2],lon:n[3],far:locKm(c.lat,c.lon,n[2],n[3])>MYR_NEAR}});
    const rows=myrRows(tracks,acts(),gain).sort((a,b)=>a.at<b.at?1:a.at>b.at?-1:0);
    const inBox=(T,b)=>T&&b&&T.lon>=b[0]&&T.lat>=b[1]&&T.lon<=b[2]&&T.lat<=b[3];
    /* mapped: the route is in a town My map has, so its new streets are counted; elsewhere there is nothing to count yet */
    rows.forEach(r=>{if(r.ids.some(id=>newN[id]!=null))r.newN=r.ids.reduce((s,id)=>s+(newN[id]||0),0);r.town=near[r.id]||null;
      r.mapped=r.newN>0||Object.keys(towns).some(k=>inBox(r.town,towns[k].box));r.inPlace=!!place&&(r.newM>0||inBox(r.town,towns[place.id]&&towns[place.id].box))});
    Object.assign(M,{wait:false,rows:rows,pts:pts,place:place,towns:towns});
  }catch(e){if(MYR!==M)return;M.wait=false;M.err=true}
  if(myrOpen())renderBg();
}
/* The line, small, for a row: north up, in the area's hue, nothing else. */
function myrThumb(id){
  const d=myrShape((MYR.pts||{})[id]||[],40,40,5);
  return'<svg class="myr-th" viewBox="0 0 40 40" aria-hidden="true">'+(d?'<path d="'+d+'"/>':'')+'</svg>';
}
const myrKm=m=>exKm(m);
const myrTown=r=>r.town?(r.town.far?t('myroutes.near',{town:r.town.name}):r.town.name):'';
function myrRow(r,label,value){
  const line=t('myroutes.rowS',{sport:myrSport(r.k),date:myrDate(r.at)}), town=myrTown(r);
  return uiRow({pic:myrThumb(r.id),raw:true,label:esc(label||line),
    sub:(label?esc(line)+(town?' · ':''):'')+(town?'<span translate="no">'+esc(town)+'</span>':''),value:value,onclick:"go('myRoute',{id:'"+uiAttr(String(r.id).replace(/'/g,''))+"'})",chev:true});
}
function myrPlaceCard(P){
  const p=P.share*100, next=MYR_MARKS.find(x=>x>p+1e-9), left=next?Math.max(0,next/100*P.all-P.m):0;
  return'<div class="card myr-place"><div class="ex-big"><b>'+esc(exPct(P.share))+'</b><div><span translate="no">'+esc(t('myroutes.open',{place:P.name}))+'</span></div></div>'+
    '<i class="myr-bar" aria-hidden="true"><u style="width:'+Math.min(100,p).toFixed(1)+'%"></u>'+MYR_MARKS.filter(x=>x<100).map(x=>'<s style="left:'+x+'%"></s>').join('')+'</i>'+
    (next?'<span class="dim">'+esc(t('myroutes.next',{pct:exPct(next/100),km:myrKm(left)}))+'</span>':'')+'</div>';
}
function viewMyRoutes(){
  if(!MYR)myrLoad();
  const M=MYR, page=b=>uiScreen({title:t('myroutes.title'),body:b});
  if(M.wait)return page(uiWait(t('myroutes.wait')));
  if(M.err)return page('<p class="muted">'+esc(t('explored.noNet'))+'</p>'+uiBtn(t('explored.again'),'MYR=null;render()',''));
  if(!M.rows.length)return page('<p class="muted">'+esc(t('myroutes.none'))+'</p>');
  const P=M.place, per=myrPer(), now=today(), key=per==='y'?now.slice(0,4):now.slice(0,7), S=myrPeriod(M.rows,key,P?P.all:0), B=myrBest(M.rows);
  const head=per==='y'?now.slice(0,4):fmtDate(new Date(now+'T12:00:00'),{month:'long'});
  const tiles=[{label:t('myroutes.routes',{n:S.n}),value:fmtNum(S.n)},{label:t('myroutes.newSt',{n:S.newN}),value:fmtNum(S.newN)},
    P?{label:t('myroutes.ofCity',{place:P.name}),value:'+'+exPct(S.add)}:{label:t('myroutes.kmLabel'),value:t('myroutes.km',{n:myrKm(S.m)})}];
  const best=[B.long&&myrRow(B.long,t('myroutes.long'),t('myroutes.km',{n:myrKm(B.long.m)})),B.most&&myrRow(B.most,t('myroutes.most'),t('myroutes.newN',{n:B.most.newN})),
    B.climb&&myrRow(B.climb,t('myroutes.climb'),t('myroutes.m',{n:fmtNum(Math.round(B.climb.up))})),B.short&&B.short!==B.long&&myrRow(B.short,t('myroutes.short'),t('myroutes.km',{n:myrKm(B.short.m)}))].filter(Boolean);
  const marks=P?myrMarks(M.rows,P.all):[];
  return page(uiStack(
    P?myrPlaceCard(P):'',
    '<div class="k-stack"><h3 class="sectitle">'+esc(head)+'</h3>'+uiChips([['m',t('myroutes.month')],['y',t('myroutes.year')]],per,'myrPerSet')+'<div class="myr-tiles">'+uiTiles(tiles)+'</div></div>',
    best.length?uiList(best,t('myroutes.best')):'',
    marks.length?'<div class="k-stack"><h3 class="sectitle" translate="no">'+esc(t('myroutes.marks',{place:P.name}))+'</h3><div class="myr-marks">'+
      marks.map(x=>'<div class="myr-mark'+(x.at?' on':'')+'" role="img" aria-label="'+uiAttr(x.at?t('myroutes.markOn',{pct:exPct(x.p/100),date:myrDate(x.at)}):t('myroutes.markOff',{pct:exPct(x.p/100)}))+'"><b>'+esc(exPct(x.p/100))+'</b><span>'+esc(x.at?myrDate(x.at):t('myroutes.ahead'))+'</span></div>').join('')+'</div></div>':'',
    myrPlaces(M),
    uiList([uiRow({pic:uiPic('plRoad'),raw:true,label:esc(t('myroutes.all')),sub:esc(t('myroutes.allS',{n:M.rows.length})),onclick:"go('myRoutesAll')",chev:true})])));
}
/* Every town the routes were in, most routes first: how many and how far, and where My map has the town, its share of the
   streets. A trail between towns stands under the town it is nearest to, as "near …". */
function myrPlaces(M){
  const by={};
  M.rows.forEach(r=>{const k=r.town?r.town.id:'?';const g=by[k]||(by[k]={town:r.town,n:0,m:0,far:true});g.n++;g.m+=r.m;if(r.town&&!r.town.far)g.far=false});
  const list=Object.keys(by).map(k=>by[k]).filter(g=>g.town).sort((a,b)=>b.n-a.n||b.m-a.m);
  if(!list.length)return'';
  const mine=Object.keys(M.towns||{}).map(k=>M.towns[k]), multi=new Set(list.map(g=>g.town.cc)).size>1;
  return uiList(list.map(g=>{const T=g.town, x=mine.find(w=>w.box&&T.lon>=w.box[0]&&T.lat>=w.box[1]&&T.lon<=w.box[2]&&T.lat<=w.box[3]);
    return uiRow({raw:true,pic:uiPic('pin'),label:'<span translate="no">'+esc(g.far?t('myroutes.near',{town:g.town.name}):g.town.name)+'</span>',
      sub:esc(t('myroutes.placeS',{n:g.n,km:myrKm(g.m)})+(x?' · '+t('myroutes.placePct',{pct:exPct(x.share)}):'')),value:multi?locCountryName(g.town.cc):''})}),t('myroutes.places'));
}
function myrPerSet(v){viewSet('myroutes.period',v==='y'?'y':'m');render()}
/* Every route, newest first, under the month it was done. */
function viewMyRoutesAll(){
  if(!MYR)myrLoad();
  const M=MYR, page=b=>uiScreen({title:t('myroutes.all'),body:b});
  if(M.wait)return page(uiWait(t('myroutes.wait')));
  if(M.err||!M.rows.length)return page('<p class="muted">'+esc(t('myroutes.none'))+'</p>');
  const by=[];M.rows.forEach(r=>{const k=r.at.slice(0,7),l=by[by.length-1];if(l&&l.k===k)l.r.push(r);else by.push({k:k,r:[r]})});
  return page(uiStack.apply(null,by.map(g=>uiList(g.r.map(r=>myrRow(r,'',t('myroutes.km',{n:myrKm(r.m)}))),g.k?fmtDate(new Date(g.k+'-15T12:00:00'),{month:'long',year:'numeric'}):''))));
}
/* One route: its line with the stretches that a shared picture leaves out, its numbers, Share, and Delete under ⋯. */
function viewMyRoute(p){
  if(!MYR)myrLoad();
  const M=MYR, r=M.rows&&M.rows.find(x=>x.id===p.id), more='<button type="button" class="iconbtn plain" aria-label="'+uiAttr(t('myroutes.more'))+'" onclick="myrMore()">'+icon('more',22)+'</button>';
  if(M.wait)return uiScreen({title:t('myroutes.title'),body:uiWait(t('myroutes.wait'))});
  if(!r)return uiScreen({title:t('myroutes.title'),body:'<p class="muted">'+esc(t('myroutes.gone'))+'</p>'});
  const pts=M.pts[r.id]||[], P=M.place, W=340,H=260;
  const cut=myrCut(pts), hid=cut.length?[pts.slice(0,myrIdx(pts,cut[0])+1).concat([cut[0]]),[cut[cut.length-1]].concat(pts.slice(myrIdx(pts,cut[cut.length-1],true)))]:[pts];
  const box=pts.length>1, all=myrFrame(pts,W,H,22);
  const line=l=>l.length>1?'<path d="'+all(l)+'"/>':'';
  const tiles=[{label:t('myroutes.kmLabel'),value:t('myroutes.km',{n:myrKm(r.m)})}];
  if(r.mapped)tiles.push({label:t('myroutes.newSt',{n:r.newN}),value:fmtNum(r.newN)});
  if(P&&r.inPlace)tiles.push({label:t('myroutes.ofCity',{place:P.name}),value:exPct(P.all?r.newM/P.all:0)});
  if(r.up&&tiles.length<3)tiles.push({label:t('myroutes.climb'),value:t('myroutes.m',{n:fmtNum(Math.round(r.up))})});
  return uiScreen({title:t('myroutes.head',{sport:myrSport(r.k),date:myrDate(r.at)}),right:more,body:uiStack(
    '<div class="myr-map" role="img" aria-label="'+uiAttr(t('myroutes.pic'))+'"><svg viewBox="0 0 '+W+' '+H+'" aria-hidden="true">'+(box?'<g class="myr-hid">'+hid.map(line).join('')+'</g><g class="myr-on">'+line(cut)+'</g>':'')+'</svg>'+
      (cut.length?'<span class="myr-cap">'+esc(t('myroutes.homeOff'))+'</span>':'')+'</div>',
    '<div class="myr-tiles">'+uiTiles(tiles)+'</div>',
    cut.length?uiBtn(t('myroutes.share'),"myrShare('"+uiAttr(String(r.id).replace(/'/g,''))+"',this)",'primary'):'',
    '<p class="tiny dim ex-note">'+esc(t(cut.length?'myroutes.mine':'myroutes.tooShort',{m:MYR_HIDE}))+'</p>')});
}
/* The point of a line nearest a cut point, from the start or from the end. */
function myrIdx(pts,q,last){let b=0,d=1e18;for(let i=0;i<pts.length;i++){const e=(pts[i].lat-q.lat)**2+(pts[i].lon-q.lon)**2;if(last?e<=d:e<d){d=e;b=i}}return b}
/* One frame for the whole line, so its pieces stand where they belong: → (piece) → 'M x y L …' */
function myrFrame(pts,w,h,pad){
  if(pts.length<2)return()=>'';
  const lat=pts.reduce((s,p)=>s+p.lat,0)/pts.length,kx=Math.cos(lat*Math.PI/180),X=pts.map(p=>p.lon*kx),Y=pts.map(p=>-p.lat);
  const x0=Math.min.apply(null,X),x1=Math.max.apply(null,X),y0=Math.min.apply(null,Y),y1=Math.max.apply(null,Y),s=Math.min((w-2*pad)/((x1-x0)||1e-9),(h-2*pad)/((y1-y0)||1e-9)),ox=(w-(x1-x0)*s)/2,oy=(h-(y1-y0)*s)/2;
  return l=>l.map((p,i)=>(i?'L':'M')+((p.lon*kx-x0)*s+ox).toFixed(1)+' '+((-p.lat-y0)*s+oy).toFixed(1)).join(' ');
}
function myrMore(){
  const e=rtTop('myRoute'); if(!e)return;
  sheet('<div class="k-stack">'+uiList([uiRow({pic:uiPic('trash'),raw:true,label:esc(t('myroutes.del')),onclick:"myrDel('"+uiAttr(String(e.params.id).replace(/'/g,''))+"')"})])+'</div>');
}
/* A route of the phone and a watch is one workout with two tracks: both go (domain/my-routes.js myrRows, ids). */
function myrDel(id){
  const r=MYR&&MYR.rows&&MYR.rows.find(x=>x.id===id), ids=r&&r.ids||[id];
  confirmSheet(t('myroutes.delQ'),t('myroutes.delT'),t('myroutes.delY'),function(){
    Promise.all(ids.map(x=>trackDel(x))).then(function(){ids.forEach(x=>{delete TRACK_BOX[x]});MYR=null;EXP_M=null;EXP_ALL=null;toast(t('myroutes.deleted'),{kind:'ok'});if(rtTop('myRoute'))back();else renderBg()});
  });
}
/* The picture that leaves the phone: the line without its ends, the sport, the day and the distance. Drawn here, sent
   by the phone's own share, or saved where it has none. */
async function myrShare(id,btn){
  const r=MYR&&MYR.rows&&MYR.rows.find(x=>x.id===id); if(!r)return;
  const cut=myrCut(MYR.pts[id]||[]); if(cut.length<2)return;
  await uiBusy(btn,async function(){
    const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
    g.fillStyle='#0B0B0D';g.fillRect(0,0,W,H);
    const f=myrFrame(cut,W,1000,110), d=f(cut).split(/[ML]/).filter(Boolean).map(s=>s.trim().split(' ').map(Number));
    g.strokeStyle='#64D2FF';g.lineWidth=12;g.lineJoin=g.lineCap='round';g.beginPath();d.forEach((q,i)=>i?g.lineTo(q[0],q[1]+40):g.moveTo(q[0],q[1]+40));g.stroke();
    g.fillStyle='#FFFFFF';g.font='700 84px '+getComputedStyle(document.body).fontFamily;g.fillText(t('myroutes.km',{n:myrKm(r.m)}),90,1170);
    g.fillStyle='#A1A1AA';g.font='500 44px '+getComputedStyle(document.body).fontFamily;g.fillText(t('myroutes.head',{sport:myrSport(r.k),date:myrDate(r.at)}),90,1240);
    g.fillStyle='#FFFFFF';g.font='700 40px Unbounded, sans-serif';g.textAlign='right';g.fillText('OVERHUMAN',W-90,1240);
    const blob=await new Promise(ok=>c.toBlob(ok,'image/png')), name='overhuman-route.png';
    const file=typeof File==='function'?new File([blob],name,{type:'image/png'}):null;
    if(file&&navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file]});return}catch(e){if(e&&e.name==='AbortError')return}}
    const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);
    toast(t('myroutes.saved'));
  });
}
