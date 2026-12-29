/* OVERHUMAN — the real map on a screen

   One map for the whole app. A screen draws an empty place for it, mapSlot({…}); after every draw mapAfterRender() puts
   the one living map into it, so a redraw never starts it again. The library (public/js/vendor/maplibre-6.23.1, ES
   module, WebGL 2) is fetched only here, the first time a map is shown, and the map is let go half a minute after the
   last screen with one was left.

   What a screen gives:
     mapSlot({id, cls, label})     the place
     mapWant({…})                  what is on it, kept until the next call:
       key    changes when the camera should move (another route, another place)
       box    [w,s,e,n] to show, or at {lat, lon, z}
       routes [{id, pts}] lines;  on: the id drawn strong, the rest quiet
       ends   true: small marks at the start and the end of the strong one
       sport  its colour (ui/sport-hue.js)
       quiet  true: beside the strong one the others fade
       went   [[from km, to km]] of the strong one already passed, drawn paler
       tap    function(ids) the lines under a tap, the nearest first, none on bare ground;  still: true, the map does not take the finger
     mapMe({lat, lon, acc, dir, old}, follow)   where the person is: acc metres of doubt, dir degrees they go to, old: not now.
                                   Drawn on the phone, sent nowhere

   Without WebGL 2, or with no network and nothing kept, the place says so (or draws the line alone, ui/route-map.js). */
const MAP_JS='/js/vendor/maplibre-6.23.1/maplibre-gl.js', MAP_WORKER='/js/vendor/maplibre-6.23.1/maplibre-gl-worker.js',
  MAP_CSS='/js/vendor/maplibre-6.23.1/maplibre-gl.css', MAP_REST=30000;
let MAPME=null, MAPV=null, MAPWANT=null, MAPOFF=0, MAPDEAD='';

function mapSlot(o){
  return'<div class="ohm'+(o.cls?' '+o.cls:'')+'" data-ohm role="group" aria-label="'+uiAttr(o.label)+'"><div class="ohm-in" id="ohmap"></div>'+(o.over||'')+
    '<button type="button" class="ohm-by" translate="no" onclick="go(\'mapBy\')"><span>'+MAP_CREDIT+'</span></button></div>';
}
/* The map's place on the screen that is open, not on the one still sliding away, which has lost its ids (ui/transition.js). */
const mapHere=()=>{const p=document.getElementById('ohmap');return p&&p.closest('[data-ohm]')};
function mapWant(o){MAPWANT=o}
const mapDark=()=>{const c=getComputedStyle(document.documentElement).colorScheme,a=document.documentElement.getAttribute('data-theme');
  return a?a==='dark':!/light/.test(c)||matchMedia('(prefers-color-scheme: dark)').matches};
/* A hike is drawn in orange here (Ivan does not want brown); a run and a ride in their sport's colour. */
const mapHue=k=>{const e=document.createElement('i');e.style.color=k==='hike'?'var(--route-line)':sportHue(k);document.body.appendChild(e);const c=getComputedStyle(e).color;e.remove();return c};

let MAPLIB=null;
function mapLib(){
  if(!MAPLIB)MAPLIB=(async function(){
    if(!document.querySelector('link[data-mapcss]')){const l=document.createElement('link');l.rel='stylesheet';l.href=MAP_CSS;l.dataset.mapcss=1;document.head.appendChild(l)}
    const got=await Promise.all([import(MAP_JS),loadScript(MAP_PMJS,'pmtiles')]), G=got[0];
    G.setWorkerUrl(MAP_WORKER);
    G.addProtocol('ohm',async function(p,abort){
      const m=/^ohm:\/\/(\w+)\/(\d+)\/(\d+)\/(\d+)/.exec(p.url), d=await mapTile(m[1],+m[2],+m[3],+m[4],abort&&abort.signal);
      return{data:d||(m[1]==='dem'?await mapFlat():new ArrayBuffer(0))};
    });
    await Promise.all(['16px "Onest Medium"','16px "Onest SemiBold"'].map(f=>document.fonts.load(f,'A\u044f')).map(p=>p.catch(()=>{})));
    return G;
  })().catch(function(e){MAPLIB=null;throw e});
  return MAPLIB;
}
/* Sea level, for a square with no heights: the relief is then simply flat there. */
function mapFlat(){
  if(!mapFlat.p)mapFlat.p=new Promise(function(ok){
    const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='rgb(128,0,0)';x.fillRect(0,0,256,256);
    c.toBlob(b=>b.arrayBuffer().then(ok),'image/png');
  });
  return mapFlat.p.then(b=>b.slice(0));
}
/* The routes beside the chosen one: a whisper of their colour in the ground's own. One flat colour, not a clear one: where
   several share a path, clear lines add up and are bright again. */
const mapPale=(hue,land)=>{const n=parseInt(land.slice(1),16),a=(hue.match(/[\d.]+/g)||[0,0,0]).map(Number);return'rgb('+[n>>16,n>>8&255,n&255].map((g,i)=>Math.round(g+(a[i]-g)*.17)).join(',')+')'};
function mapFull(dark){
  const at0={base:'ohm://base/{z}/{x}/{y}',dem:'ohm://dem/{z}/{x}/{y}',world:'ohm://world/{z}/{x}/{y}'}, fog=MAPWANT&&MAPWANT.fog;
  /* My map's lines are white (ink on the light page); a sport chosen above the map draws them in that sport's colour (sport-hue.js) */
  if(fog){fogSet(fog);const k=MAPWANT.sport, e=k&&document.createElement('i');let hue=null;if(e){e.style.color=sportHue(k);document.body.appendChild(e);hue=getComputedStyle(e).color;e.remove()}return mapMine(fog.v,fog.open>1,at0,hue)}
  const s=mapStyle(dark,at0,{m:t('map.m')});
  const edge=dark?'#FFFFFF':'#1A1A1D', hue=mapHue((MAPWANT&&MAPWANT.sport)||'hike'), on=['==',['get','on'],1], wen=['==',['get','w'],1], fade=(v,q)=>['case',['==',['get','q'],1],q,v], pale=mapPale(hue,MAP_INK[dark?'dark':'light'].land), at=s.layers.findIndex(l=>l.type==='symbol');
  s.sources.rt={type:'geojson',data:mapLines(),tolerance:0}; s.sources.acc={type:'geojson',data:mapAcc()};
  /* w.streets [[lon, lat]…]: a town's streets from My map's files, where there are no map tiles (the ride's live map) */
  s.sources.st={type:'geojson',data:mapStreets()};
  const line=(id,f,c,w,o)=>({id:id,type:'line',source:'rt',filter:f,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':c,'line-width':w,'line-opacity':o||1}});
  s.layers.splice(at<0?s.layers.length:at,0,
    line('rtE',['!',on],edge,mapW(8,4,15,8),fade(.8,0)),line('rt',['!',on],fade(hue,pale),mapW(8,2.6,15,5.5)),
    line('rtWent',['all',on,wen],hue,mapW(8,4,15,7),.42),
    line('rtOnE',['all',on,['!',wen]],edge,mapW(8,6,15,10)),line('rtOn',['all',on,['!',wen]],hue,mapW(8,4,15,7)),
    {id:'acc',type:'fill',source:'acc',paint:{'fill-color':dark?'#FFFFFF':'#1A1A1D','fill-opacity':.14}},{id:'accE',type:'line',source:'acc',paint:{'line-color':edge,'line-width':1.5,'line-opacity':.6}});
  s.layers.splice(s.layers.findIndex(l=>l.id==='rtE'),0,{id:'st',type:'line',source:'st',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':dark?'#4A4A52':'#C4C4CC','line-width':mapW(12,1,16,4)}});      // under every line of a route
  return s;
}
/* My map (mapMine, ui/map-style.js): what the person passed, by how often, and the summits. w.fog: the clouds (ui/map-fog.js);
   w.lit [{s: 1…3, c}]; w.todo the same, not passed yet; w.tops [{n, h, lat, lon, on}] */
const mapLit=k=>({type:'FeatureCollection',features:((MAPWANT&&MAPWANT[k||'lit'])||[]).map(l=>({type:'Feature',properties:{s:l.s},geometry:{type:'LineString',coordinates:l.c}}))});
/* The summits reached stand over the clouds, which would cut their names; the higher first, none over another or over an edge. */
function mapTops(){
  const v=MAPV,w=MAPWANT; if(!v)return; const key=w&&w.fog?w.fog.key:'';
  if(v.topKey!==key){
    v.topKey=key; (v.tops||[]).forEach(m=>m.remove());
    v.tops=((key&&w.tops)||[]).filter(p=>p.on).sort((a,b)=>b.h-a.h).map(function(p){
      const e=document.createElement('div'); e.className='ohm-top'; e.innerHTML='<i></i><b translate="no">'+esc(p.n)+'</b><span>'+p.h+' '+esc(t('map.m'))+'</span>';
      return new v.G.Marker({element:e,anchor:'top'}).setLngLat([p.lon,p.lat]).addTo(v.map);
    });
  }
  const W=v.el.offsetWidth,H=mapSeen(v.el),put=[],top=mapUnder(v.el)||4;
  v.tops.forEach(function(m){
    const q=v.map.project(m.getLngLat()),e=m.getElement(),x=(e.offsetWidth||90)/2+2,y=e.offsetHeight||44;
    const ok=q.x>x+6&&q.x<W-x-6&&q.y>top&&q.y+y<H-26&&!(q.x+x>W-62&&q.y<top+62)&&!put.some(o=>Math.abs(o.x-q.x)<o.w+x&&Math.abs(o.y-q.y)<y);
    e.style.visibility=ok?'':'hidden'; if(ok)put.push({x:q.x,y:q.y,w:x});
  });
}
function mapLines(){
  const w=MAPWANT||{};
  return{type:'FeatureCollection',features:[].concat(...(w.routes||[]).map(function(r){
    const on=r.id===w.on;
    return(on&&w.went&&w.went.length?routeCut(r.pts,w.went):[{pts:r.pts}]).map(c=>({type:'Feature',properties:{id:r.id,on:on?1:0,q:w.quiet&&!on?1:0,w:c.went?1:0},geometry:{type:'LineString',coordinates:c.pts.map(p=>[p.lon,p.lat])}}));
  }))};
}
/* More of the strong line is passed: only the line is drawn again. */
function mapWent(went){if(!MAPWANT)return;MAPWANT.went=went;const s=MAPV&&MAPV.map.style&&MAPV.map.getSource('rt');if(s)s.setData(mapLines())}
/* The ground the position may be on: a ring as wide as the phone's own doubt. */
function mapAcc(){
  const p=MAPWANT&&MAPWANT.me&&MAPME, r=p&&!p.old&&p.acc>0?p.acc/111195:0, c=r&&Math.cos(p.lat*Math.PI/180);
  return{type:'FeatureCollection',features:r?[{type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[Array.from({length:49},(x,i)=>[p.lon+Math.sin(i%48*Math.PI/24)*r/c,p.lat+Math.cos(i%48*Math.PI/24)*r])]}}]:[]};
}
/* One line brought into view, when half of it or more is not. */
function mapReach(pts){
  const v=MAPV; if(!v||!v.map.style)return; const b=v.map.getBounds();
  if(pts.filter(p=>b.contains([p.lon,p.lat])).length*2>pts.length)return;
  const x=mapBoxOf(pts); v.map.fitBounds([[x[0],x[1]],[x[2],x[3]]],{padding:44,maxZoom:15,duration:matchMedia('(prefers-reduced-motion:reduce)').matches?0:500});
}
const mapBoxOf=pts=>pts.reduce((b,p)=>[Math.min(b[0],p.lon),Math.min(b[1],p.lat),Math.max(b[2],p.lon),Math.max(b[3],p.lat)],[180,90,-180,-90]);
function mapLook(anim){
  const w=MAPWANT, v=MAPV; if(!w||!v||!v.map)return;
  const up=mapUnder(v.el), pad=w.pad?Object.assign({},w.pad,{top:w.pad.top+up}):{top:58,bottom:w.ends?66:44,left:w.ends?70:44,right:w.ends?70:44};
  if(w.box)v.map.fitBounds([[w.box[0],w.box[1]],[w.box[2],w.box[3]]],{padding:pad,maxZoom:w.max||15,duration:anim?500:0});
  else if(w.at)v.map.jumpTo({center:[w.at.lon,w.at.lat],zoom:w.at.z||12});
}
/* How much of the map's top lies under the title of its screen (My map in dark begins at the top of the page). */
function mapUnder(el){const s=el.closest('[data-ohm]'),m=s?parseFloat(getComputedStyle(s).marginTop):0;return m<0?-m:0}
function mapMark(cls,word){const e=document.createElement('div');e.className='ohm-mk '+cls;if(word)e.innerHTML='<b>'+esc(word)+'</b><i></i>';if(cls==='me')e.innerHTML='<u></u><i></i>';return e}
function mapEnds(){
  const v=MAPV,w=MAPWANT; if(!v||!v.G)return;
  v.ends.forEach(m=>m.remove()); v.ends=[];
  const r=w&&w.ends&&(w.routes||[]).find(x=>x.id===w.on); if(!r)return;
  const a=r.pts[0], z=r.pts[r.pts.length-1], add=(p,w)=>v.ends.push(new v.G.Marker({element:mapMark('end',w)}).setLngLat([p.lon,p.lat]).addTo(v.map));
  add(a,t('map.start')); if(locKm(a.lat,a.lon,z.lat,z.lon)>.15)add(z,t('map.finish'));
  mapEndsPut();
}
/* The words "Start" and "Finish" stand beside their marks where they hide nothing: not the line, not each other, not over
   the edge or a button; then, where there is a choice, not over a name of the map. */
function mapEndsPut(){
  const v=MAPV,w=MAPWANT,r=v&&w&&w.ends&&(w.routes||[]).find(x=>x.id===w.on); if(!r||!v.ends.length||!v.map.style)return;
  const W=v.el.offsetWidth,H=mapSeen(v.el),line=[],put=[],q=r.pts.map(p=>v.map.project([p.lon,p.lat]));
  q.forEach(function(b,i){const a=q[i-1]||b,n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/4));for(let k=1;k<=n;k++)line.push([a.x+(b.x-a.x)*k/n,a.y+(b.y-a.y)*k/n])});
  const names=v.map.isStyleLoaded()?v.map.getStyle().layers.filter(l=>l.type==='symbol').map(l=>l.id):[], dot=v.ends.map(m=>v.map.project(m.getLngLat()));
  v.ends.forEach(function(m,me){
    const e=m.getElement(),b=e.querySelector('b'),bw=b.offsetWidth,bh=b.offsetHeight,c=dot[me],g=10; let best=null;
    [[-bw/2,-bh-g],[-bw/2,g],[g,-bh/2],[-bw-g,-bh/2],[g,-bh-4],[-bw-g,-bh-4],[g,4],[-bw-g,4]].forEach(function(o){
      const x=c.x+o[0],y=c.y+o[1],over=(px,py,k)=>px>x-k&&px<x+bw+k&&py>y-k&&py<y+bh+k;
      const bad=line.filter(p=>over(p[0],p[1],5)).length*10+(x<4||y<4||x+bw>W-4||y+bh>H-24||(x+bw>W-62&&y<62)?1000:0)+
        (dot.some((d,i)=>i!==me&&over(d.x,d.y,8))||put.some(p=>p[0]<x+bw+4&&p[0]+p[2]+4>x&&p[1]<y+bh+4&&p[1]+bh+4>y)?500:0);
      const n=bad+(names.length&&bad<(best?best.n:1e9)?[.1,.5,.9].reduce((s,k)=>s+[.1,.9].filter(j=>v.map.queryRenderedFeatures([x+bw*k,y+bh*j],{layers:names}).length).length,0):0);
      if(!best||n<best.n)best={n:n,o:o};
    });
    b.style.transform='translate('+Math.round(best.o[0])+'px,'+Math.round(best.o[1])+'px)'; put.push([c.x+best.o[0],c.y+best.o[1],bw]);
  });
}
const mapStreets=()=>({type:'FeatureCollection',features:((MAPWANT&&MAPWANT.streets)||[]).map(c=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:c}}))});
/* Following: the map turns so the way ahead is up, and comes close. */
function mapNav(p,dir,zoom){
  const v=MAPV, b=dir==null?(v&&v.map?v.map.getBearing():0):dir;
  mapMe(Object.assign({},p,{dir:p.dir==null?null:p.dir-b}),false); if(!v||!v.map)return;      // the arrow on the turned map: ahead is up
  v.map.easeTo({center:[p.lon,p.lat],zoom:zoom,bearing:b,offset:[0,Math.round(v.el.offsetHeight*.18)],duration:700});
}
function mapMe(p,follow){
  MAPME=p; const v=MAPV; if(!v||!v.map)return;
  const ring=v.map.style&&v.map.getSource('acc'); if(ring)ring.setData(mapAcc());
  if(!p){if(v.me){v.me.remove();v.me=null}return}
  if(!v.me)v.me=new v.G.Marker({element:mapMark('me')}).setLngLat([p.lon,p.lat]).addTo(v.map);
  v.me.setLngLat([p.lon,p.lat]);
  const e=v.me.getElement(), dir=p.dir!=null&&!p.old; e.classList.toggle('old',!!p.old); e.classList.toggle('dir',dir); if(dir)e.style.setProperty('--dir',Math.round(p.dir)+'deg');
  if(follow)v.map.easeTo({center:[p.lon,p.lat],zoom:Math.max(v.map.getZoom(),follow===true?14:follow),duration:600});
}
/* Where the person was is taken off the map, which lives on for a while after its screen: the mark, the ring of doubt, the
   part walked, and the view that had followed them. */
function mapForget(){
  const v=MAPV,w=MAPWANT; if(w&&w.went)w.went=[];
  mapMe(null); if(!v||!v.map)return;
  v.map.stop(); if(w&&w.went)mapWent([]);
  if(w&&(w.box||w.at)){v.key=w.key;mapLook(false)}else v.map.jumpTo({center:[10,61.5],zoom:6});
}
function mapSay(slot,html){const o=slot.querySelector('.ohm-say');if(o)o.remove();if(html)slot.insertAdjacentHTML('beforeend','<div class="ohm-say">'+html+'</div>')}
/* How much of the map's height is seen: the panel of a screen may stand over its foot. */
function mapSeen(el){const p=document.getElementById('rtpanel');return p?Math.min(el.offsetHeight,p.getBoundingClientRect().top-el.getBoundingClientRect().top):el.offsetHeight}
/* Only names that stand whole: each name layer is kept to the part of the ground that leaves its names room to the edge
   and to the buttons in the corners. Asked again whenever the map comes to rest. */
function mapNamesIn(){
  const v=MAPV; if(!v||!v.map.style||!v.map.getLayer('placeT'))return;
  const w=v.el.offsetWidth,h=mapSeen(v.el); if(!w||!h)return;
  const slot=v.el.closest('[data-ohm]'), tl=!!(slot&&slot.querySelector('.ohm-tl')), tr=!!(slot&&slot.querySelector('.ohm-tr'));
  Object.keys(MAP_NAMES).forEach(function(id){
    if(!v.map.getLayer(id))return;
    if(!v.own[id])v.own[id]=v.map.getFilter(id)||true;
    const n=MAP_NAMES[id], a=n[0], y=n[1], d=h-n[2], k=62;        // k: the corner a button takes
    const c=(tl?[[a,y+k],[a+k,y+k],[a+k,y]]:[[a,y]]).concat(tr?[[w-a-k,y],[w-a-k,y+k],[w-a,y+k]]:[[w-a,y]],[[w-a,d],[a,d]]); c.push(c[0]);
    const f=['within',{type:'Polygon',coordinates:[c.map(q=>v.map.unproject(q).toArray())]}];
    v.map.setFilter(id,v.own[id]===true?f:['all',v.own[id],f],{validate:false});
  });
}
/* The heights of the height lines and the names of roads and paths: one each on a straight enough piece that is wholly on
   the map, so none is cut by its edge either. Found anew when the map has come to rest with its tiles in. */
function mapLineNames(){
  const v=MAPV; if(!v||!v.dirty||!v.map.getSource('ln')||!v.map.getLayer('contour100'))return;
  v.dirty=false;
  const fog=!!(MAPWANT&&MAPWANT.fog), m=v.map,w=v.el.offsetWidth,h=mapSeen(v.el),z=m.getZoom(),put=[],out=[], P=18, slot=v.el.closest('[data-ohm]'), top=slot&&slot.querySelector('.ohm-tl')?98:P, box=[[P,top],[w-P,h-P-24]];
  if(z>=12.5&&w>90&&h>90)m.queryRenderedFeatures(box,{layers:(z>=13?['contour100']:[]).concat(['big','mid','small','track','path'])}).forEach(function(f){
    const e=f.layer.id==='contour100', n=e?String(f.properties.e):f.properties.n; if(!n||out.length>=24)return;
    const L=n.length*(e?7:6.6)+10, far=e?170:260, g=f.geometry;
    (g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[]).forEach(function(line){
      const q=line.map(c=>m.project(c)); let i=0, a=q[0];
      for(let j=1;j<q.length;j++){
        const b=q[j]; if(Math.hypot(b.x-a.x,b.y-a.y)<L)continue;
        let run=0; for(let k=i+1;k<=j;k++)run+=Math.hypot(q[k].x-q[k-1].x,q[k].y-q[k-1].y);
        /* the piece from a, L long, towards b: straight, and inside */
        const d=Math.hypot(b.x-a.x,b.y-a.y), c={x:a.x+(b.x-a.x)/d*L,y:a.y+(b.y-a.y)/d*L}, x=(a.x+c.x)/2, y=(a.y+c.y)/2, inside=s=>s.x>=P&&s.x<=w-P&&s.y>=top&&s.y<=h-P-24;
        if(run<d*1.03&&inside(a)&&inside(c)&&!put.some(o=>Math.hypot(o.x-x,o.y-y)<(o.n===n?far:46))&&(!fog||(at=>fogClear(at.lat,at.lng,z,L/2))(m.unproject([x,y])))&&!m.queryRenderedFeatures([[x-9,y-9],[x+9,y+9]],{layers:['rtOn']}).length){   // never on the route itself
          
          let r=Math.atan2(c.y-a.y,c.x-a.x)*180/Math.PI; if(r>90)r-=180; if(r<-90)r+=180;
          put.push({x:x,y:y,n:n}); out.push({type:'Feature',properties:{n:n,a:r,k:e?'e':'r'},geometry:{type:'Point',coordinates:m.unproject([x,y]).toArray()}});
        }
        i=j; a=b;
      }
    });
  });
  if(fog&&z>=11){          // lakes, parks and quarters, which the map itself would draw cut by the fog
    const had={};
    m.querySourceFeatures('base',{sourceLayer:'name'}).forEach(function(f){
      const n=f.properties.n, k=f.properties.k; if(!n||had[n]||['water','park','place'].indexOf(k)<0||out.length>=36)return;
      const c=f.geometry.coordinates, q=m.project(c), L=n.length*6.6;
      if(q.x<L/2+P||q.x>w-L/2-P||q.y<P||q.y>h-P-24||put.some(o=>Math.abs(o.x-q.x)<L/2+50&&Math.abs(o.y-q.y)<26)||!fogClear(c[1],c[0],z,L/2))return;
      had[n]=1; put.push({x:q.x,y:q.y,n:n}); out.push({type:'Feature',properties:{n:n,a:0,k:k==='water'?'w':'p'},geometry:f.geometry});
    });
  }
  m.getSource('ln').setData({type:'FeatureCollection',features:out});
}
/* The line alone on plain ground, where the real map cannot be. */
function mapPlain(slot){
  const w=MAPWANT||{}, r=(w.routes||[]).find(x=>x.id===w.on);
  mapSay(slot,(r?routeMap({route:{pts:r.pts,km:0},w:358,h:Math.max(180,Math.round(358*slot.offsetHeight/Math.max(1,slot.offsetWidth))),bare:true}):'')+'<p>'+esc(t(MAPDEAD==='gl'?'map.noGl':MAPDEAD==='none'?'map.none':'map.noNet'))+'</p>');
}
/* After every draw of the app (app.js). */
function mapAfterRender(){
  const slot=mapHere();
  clearTimeout(MAPOFF);
  if(!slot){if(MAPV)MAPOFF=setTimeout(function(){if(MAPV&&!mapHere()){MAPV.map.remove();MAPV=null}},MAP_REST);return}
  mapShow(slot);
}
async function mapShow(slot){
  const place=slot.querySelector('#ohmap');
  if(MAPV){
    if(MAPV.el.parentNode!==place){place.replaceChildren(MAPV.el);MAPV.map.resize()}
    mapUpdate(); return;
  }
  if(!mapShow.gl)try{mapShow.gl=document.createElement('canvas').getContext('webgl2')?1:-1}catch(e){mapShow.gl=-1}
  if(mapShow.gl<0){MAPDEAD='gl';mapPlain(slot);return}
  if(mapShow.busy)return;
  mapShow.busy=true; mapSay(slot,uiWait(t('map.wait')));
  let G=null,ix=null,lost=false;
  try{const r=await Promise.all([mapLib(),mapIndex().catch(()=>{lost=true;return null})]);G=r[0];ix=r[1]}catch(e){}
  mapShow.busy=false;
  const now=mapHere(); if(!now)return;
  if(!G){MAPDEAD='net';mapPlain(now);return}
  MAPDEAD=ix?'':lost?'net':'none';
  const el=document.createElement('div'); el.className='ohm-el'; now.querySelector('#ohmap').replaceChildren(el);
  const dark=mapDark(), map=new G.Map({container:el,locale:{'Map.Title':t('map.title')},style:mapFull(dark),center:[10,61.5],zoom:6,minZoom:4,maxZoom:17,attributionControl:false,fadeDuration:mapShow.still?0:200,pitchWithRotate:false,dragRotate:false});
  map.touchZoomRotate.disableRotation(); map.touchPitch.disable();
  MAPV={G:G,map:map,el:el,dark:dark,ends:[],own:{},me:null,key:null,sport:mapFace()};
  map.on('click',function(e){
    const w=MAPWANT; if(!w||!w.tap||!map.getLayer('rt'))return;
    const f=map.queryRenderedFeatures([[e.point.x-14,e.point.y-14],[e.point.x+14,e.point.y+14]],{layers:['rt','rtOn']}).map(x=>x.properties.id), at={lat:e.lngLat.lat,lon:e.lngLat.lng};
    w.tap((w.routes||[]).filter(r=>f.indexOf(r.id)>=0).map(r=>[routeAt(r.pts,at).off,r.id]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]));
  });
  map.on('dragstart',function(){if(MAPWANT&&MAPWANT.drag)MAPWANT.drag()});
  const rest=()=>{if(MAPV){MAPV.dirty=true;mapNamesIn();mapTops();mapEndsPut();if(MAPWANT&&MAPWANT.fog)exRest(MAPV.map)}}; map.on('moveend',rest); map.on('resize',rest); map.on('idle',mapLineNames); map.on('idle',mapEndsPut);
  map.on('style.load',function(){if(MAPV)MAPV.own={};rest()});
  map.on('error',function(){});
  map.on('idle',function(){MAPV&&(MAPV.idle=(MAPV.idle||0)+1)});
  mapSay(now,'');
  /* My map draws its streets itself (the town's file travels with the app): no tiles is plain ground under them, not an empty map */
  if(!ix&&!(MAPWANT&&(MAPWANT.fog||MAPWANT.live)))mapPlain(now);      // the ride's live map draws without the map's files
  mapUpdate();
}
/* What the style itself is made for: the sport's colour, and whether there is fog. */
const mapFace=()=>{const w=MAPWANT||{};return(w.sport||'')+(w.fog?'/fog'+w.fog.v+(w.fog.open>1?'h':''):'')};
function mapUpdate(){
  const v=MAPV,w=MAPWANT; if(!v||!w)return;
  const slot=mapHere(), dark=mapDark();
  if(slot&&MAPDEAD!=='net'&&MAPDEAD!=='none')mapSay(slot,'');
  if(dark!==v.dark||mapFace()!==v.sport){v.dark=dark;v.sport=mapFace();v.map.setStyle(mapFull(dark),{diff:false})}
  else{
    const s=v.map.getSource('rt');if(s)s.setData(mapLines());
    const q=v.map.getSource('st');if(q&&v.streets!==(MAPWANT.streets||null)){v.streets=MAPWANT.streets||null;q.setData(mapStreets())}
    if(w.fog&&v.map.getSource('lit')){
      const was=FOG&&FOG.rev; fogSet(w.fog);
      if(FOG.rev!==was){v.map.getSource('lit').setData(mapLit());v.map.getSource('todo').setData(mapLit('todo'))}
    }
  }
  if(v.key!==w.key){v.key=w.key;mapLook(false)}
  fogOn(); mapTops();
  ['dragPan','scrollZoom','touchZoomRotate','doubleClickZoom'].forEach(k=>v.map[k][w.still?'disable':'enable']());
  if(!w.still)v.map.touchZoomRotate.disableRotation();
  mapEnds(); mapMe(w.me?MAPME:null);
}
/* Whose map it is: every source, its licence, and a way to it. */
/* Names of the makers, the same in every language. */
const MAP_CREDIT='© OpenStreetMap contributors, Overture, Kartverket';
const MAP_SOURCES=[
  ['OpenStreetMap contributors','map.byS.osm','https://www.openstreetmap.org/copyright','ODbL 1.0'],
  ['Overture Maps Foundation','map.byS.ovt','https://overturemaps.org','ODbL 1.0'],
  ['Kartverket','map.byS.kv','https://www.kartverket.no','CC BY 4.0'],
  ['Terrain Tiles','map.byS.dem','https://github.com/tilezen/joerd/blob/master/docs/attribution.md',''],
  ['ESA WorldCover project 2020','map.byS.esa','https://esa-worldcover.org','CC BY 4.0'],
  ['GeoNames','map.byS.geo','https://www.geonames.org','CC BY 4.0'],
  ['Natural Earth','map.byS.ne','https://www.naturalearthdata.com','Public domain'],
  ['MapLibre, PMTiles','map.byS.gl','https://maplibre.org','BSD 3-Clause']];
function viewMapBy(){
  return uiScreen({title:t('map.byTitle'),body:uiList(MAP_SOURCES.map(s=>uiRow({raw:true,label:'<span translate="no">'+esc(s[0])+'</span>',sub:esc(t(s[1]))+(s[3]?'. <span translate="no">'+esc(s[3])+'</span>':''),onclick:"window.open('"+s[2]+"','_blank','noopener')",chev:true})))});
}
