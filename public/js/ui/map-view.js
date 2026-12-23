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
       tap    function(id) a line was tapped;  still: true, the map does not take the finger
     mapMe({lat, lon}, follow)     where the person is; drawn on the phone, sent nowhere

   Without WebGL 2, or with no network and nothing kept, the place says so (or draws the line alone, ui/route-map.js). */
const MAP_JS='/js/vendor/maplibre-6.23.1/maplibre-gl.js', MAP_WORKER='/js/vendor/maplibre-6.23.1/maplibre-gl-worker.js',
  MAP_CSS='/js/vendor/maplibre-6.23.1/maplibre-gl.css', MAP_REST=30000;
let MAPME=null, MAPV=null, MAPWANT=null, MAPOFF=0, MAPDEAD='';

function mapSlot(o){
  return'<div class="ohm'+(o.cls?' '+o.cls:'')+'" data-ohm role="group" aria-label="'+uiAttr(o.label)+'"><div class="ohm-in" id="ohmap"></div>'+(o.over||'')+
    '<button type="button" class="ohm-by" translate="no" onclick="go(\'mapBy\')"><span>'+MAP_CREDIT+'</span></button></div>';
}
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
      const g=/^ohm:\/\/fog\/(\d+)\/(\d+)\/(\d+)/.exec(p.url); if(g)return{data:await fogPicture(+g[1],+g[2],+g[3])};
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
function mapFull(dark){
  const s=mapStyle(dark,{base:'ohm://base/{z}/{x}/{y}',dem:'ohm://dem/{z}/{x}/{y}',world:'ohm://world/{z}/{x}/{y}'},{m:t('map.m')},!!(MAPWANT&&MAPWANT.fog)), C=MAP_INK[dark?'dark':'light'];
  const edge=dark?'#FFFFFF':'#1A1A1D', hue=mapHue((MAPWANT&&MAPWANT.sport)||'hike'), on=['==',['get','on'],1], at=s.layers.findIndex(l=>l.type==='symbol');
  s.sources.rt={type:'geojson',data:mapLines(),promoteId:'id'};
  const line=(id,f,c,w,o)=>({id:id,type:'line',source:'rt',filter:f,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':c,'line-width':w,'line-opacity':o||1}});
  s.layers.splice(at<0?s.layers.length:at,0,
    line('rtE',['!',on],edge,mapW(8,4,15,8),.8),line('rt',['!',on],hue,mapW(8,2.6,15,5.5)),
    line('rtOnE',on,edge,mapW(8,6,15,10)),line('rtOn',on,hue,mapW(8,4,15,7)));
  if(MAPWANT&&MAPWANT.fog)mapFogOn(s,dark,C);
  return s;
}
/* My map: the fog over everything but the big names, then what the person passed, each in its sport's colour, and the
   summits, bright where they have been. w.fog {key, v, lines, lat}; w.lit [{s, c}]; w.tops [{n, h, lat, lon, on}] */
const mapFogUrl=()=>'ohm://fog/{z}/{x}/{y}?'+FOG.rev;
const mapLit=()=>({type:'FeatureCollection',features:((MAPWANT&&MAPWANT.lit)||[]).map(l=>({type:'Feature',properties:{s:l.s},geometry:{type:'LineString',coordinates:l.c}}))});
const mapTops=()=>({type:'FeatureCollection',features:((MAPWANT&&MAPWANT.tops)||[]).map(p=>({type:'Feature',properties:{n:p.n,e:p.h,on:p.on?1:0},geometry:{type:'Point',coordinates:[p.lon,p.lat]}}))});
function mapFogOn(s,dark,C){
  fogSet(Object.assign({dark:dark},MAPWANT.fog));
  s.sources.fog={type:'raster',tiles:[mapFogUrl()],tileSize:256,minzoom:4,maxzoom:16};
  s.sources.lit={type:'geojson',data:mapLit()}; s.sources.tops={type:'geojson',data:mapTops()};
  const hue=['match',['get','s'],'run',mapHue('run'),'bike',mapHue('bike'),mapHue('hike')], on=['==',['get','on'],1];
  const lit=(id,c,w,o)=>({id:id,type:'line',source:'lit',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':c,'line-width':w,'line-opacity':o}});
  const names=s.layers.find(l=>l.id==='alongT');                     // of the opened ground only, and whole: mapLineNames puts them
  names.paint['text-color']=['match',['get','k'],'e',C.contT,'w',C.waterT,C.text];
  s.layers=s.layers.filter(l=>['peak','alongT','waterT','fallT','minorT'].concat(FOG.open>1?[]:['hutT']).indexOf(l.id)<0);
  s.layers.splice(s.layers.findIndex(l=>l.type==='symbol'),0,{id:'fog',type:'raster',source:'fog',paint:{'raster-fade-duration':0,'raster-resampling':'linear'}},
    lit('litE',dark?'#0B0B0D':'#FFFFFF',mapW(10,2.4,13,4.6,16,11),.75),lit('lit',hue,mapW(10,1.4,13,2.8,16,7),1),names);
  const top=(id,f,p,z)=>({id:id,type:'symbol',source:'tops',filter:f,minzoom:z,layout:{'text-field':['format','\u25B2\n',{'font-scale':.8},['get','n'],{},'\n',{},['concat',['to-string',['get','e']],' '+t('map.m')],{'font-scale':.86}],
    'text-font':['Onest SemiBold','sans-serif'],'text-size':14,'text-anchor':'top','text-offset':[0,-.5],'text-max-width':8,'text-line-height':1.15,'text-padding':6,'symbol-sort-key':['-',0,['get','e']]},paint:p});
  const tri=(id,f,c,z,o)=>({id:id,type:'symbol',source:'tops',filter:f,maxzoom:z,layout:{'text-field':'\u25B2','text-font':['Onest SemiBold','sans-serif'],'text-size':['interpolate',['linear'],['zoom'],8,8,11,12],'text-allow-overlap':true,'text-ignore-placement':true},paint:{'text-color':c,'text-opacity':o,'text-halo-color':C.halo,'text-halo-width':1}});
  s.layers.push(tri('triOff',['!',on],C.sub,10.5,.45),top('topOff',['!',on],{'text-color':C.sub,'text-opacity':.6},10.5),top('topOn',on,{'text-color':C.peak,'text-halo-color':C.halo,'text-halo-width':1.8},7));
  s.layers.forEach(function(l){if(l.id==='placeT'||l.id==='hutT'||l.id==='townT')l.paint['text-opacity']=.8});
}
function mapLines(){
  const w=MAPWANT||{};
  return{type:'FeatureCollection',features:(w.routes||[]).map(r=>({type:'Feature',properties:{id:r.id,on:r.id===w.on?1:0},geometry:{type:'LineString',coordinates:r.pts.map(p=>[p.lon,p.lat])}}))};
}
const mapBoxOf=pts=>pts.reduce((b,p)=>[Math.min(b[0],p.lon),Math.min(b[1],p.lat),Math.max(b[2],p.lon),Math.max(b[3],p.lat)],[180,90,-180,-90]);
function mapLook(anim){
  const w=MAPWANT, v=MAPV; if(!w||!v||!v.map)return;
  const pad=w.pad||{top:58,bottom:w.ends?66:44,left:w.ends?70:44,right:w.ends?70:44};
  if(w.box)v.map.fitBounds([[w.box[0],w.box[1]],[w.box[2],w.box[3]]],{padding:pad,maxZoom:w.max||15,duration:anim?500:0});
  else if(w.at)v.map.jumpTo({center:[w.at.lon,w.at.lat],zoom:w.at.z||12});
}
function mapMark(cls,word){const e=document.createElement('div');e.className='ohm-mk '+cls;if(word)e.innerHTML='<b>'+esc(word)+'</b><i></i>';return e}
function mapEnds(){
  const v=MAPV,w=MAPWANT; if(!v||!v.G)return;
  v.ends.forEach(m=>m.remove()); v.ends=[];
  const r=w&&w.ends&&(w.routes||[]).find(x=>x.id===w.on); if(!r)return;
  const a=r.pts[0], z=r.pts[r.pts.length-1], add=(p,w)=>v.ends.push(new v.G.Marker({element:mapMark('end',w),anchor:'bottom',offset:[0,6]}).setLngLat([p.lon,p.lat]).addTo(v.map));
  add(a,t('map.start')); if(locKm(a.lat,a.lon,z.lat,z.lon)>.15)add(z,t('map.finish'));
}
function mapMe(p,follow){
  MAPME=p; const v=MAPV; if(!v||!v.map)return;
  if(!p){if(v.me){v.me.remove();v.me=null}return}
  if(!v.me)v.me=new v.G.Marker({element:mapMark('me')}).setLngLat([p.lon,p.lat]).addTo(v.map);
  v.me.setLngLat([p.lon,p.lat]);
  if(follow)v.map.easeTo({center:[p.lon,p.lat],zoom:Math.max(v.map.getZoom(),follow===true?14:follow),duration:600});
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
  if(fog&&z>=10.5){          // lakes, parks and quarters, which the map itself would draw cut by the fog
    const had={};
    m.querySourceFeatures('base',{sourceLayer:'name'}).forEach(function(f){
      const n=f.properties.n, k=f.properties.k; if(!n||had[n]||['water','park','place'].indexOf(k)<0||(k==='place'&&(+f.properties.r||0)<30000000)||out.length>=36)return;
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
  mapSay(slot,(r?routeMap({route:{pts:r.pts,km:0},w:358,h:Math.max(180,Math.round(358*slot.offsetHeight/Math.max(1,slot.offsetWidth))),bare:true}):'')+'<p>'+esc(t(MAPDEAD==='gl'?'map.noGl':'map.noNet'))+'</p>');
}
/* After every draw of the app (app.js). */
function mapAfterRender(){
  const slot=document.querySelector('[data-ohm]');
  clearTimeout(MAPOFF);
  if(!slot){if(MAPV)MAPOFF=setTimeout(function(){if(MAPV&&!document.querySelector('[data-ohm]')){MAPV.map.remove();MAPV=null}},MAP_REST);return}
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
  let G=null,ix=null;
  try{const r=await Promise.all([mapLib(),mapIndex().catch(()=>null)]);G=r[0];ix=r[1]}catch(e){}
  mapShow.busy=false;
  const now=document.querySelector('[data-ohm]'); if(!now)return;
  if(!G){MAPDEAD='net';mapPlain(now);return}
  MAPDEAD=ix?'':'net';
  const el=document.createElement('div'); el.className='ohm-el'; now.querySelector('#ohmap').replaceChildren(el);
  const dark=mapDark(), map=new G.Map({container:el,style:mapFull(dark),center:[10,61.5],zoom:6,minZoom:4,maxZoom:17,attributionControl:false,fadeDuration:mapShow.still?0:200,pitchWithRotate:false,dragRotate:false});
  map.touchZoomRotate.disableRotation(); map.touchPitch.disable();
  MAPV={G:G,map:map,el:el,dark:dark,ends:[],own:{},me:null,key:null,sport:mapFace()};
  map.on('click',function(e){
    const w=MAPWANT; if(!w||!w.tap||!map.getLayer('rt'))return;
    const f=map.queryRenderedFeatures([[e.point.x-14,e.point.y-14],[e.point.x+14,e.point.y+14]],{layers:['rt','rtOn']})[0];
    if(f)w.tap(f.properties.id);
  });
  map.on('dragstart',function(){if(MAPWANT&&MAPWANT.drag)MAPWANT.drag()});
  const rest=()=>{if(MAPV){MAPV.dirty=true;mapNamesIn();if(MAPWANT&&MAPWANT.fog)exRest(MAPV.map)}}; map.on('moveend',rest); map.on('resize',rest); map.on('idle',mapLineNames);
  map.on('style.load',function(){if(MAPV)MAPV.own={};rest()});
  map.on('error',function(){});
  map.on('idle',function(){MAPV&&(MAPV.idle=(MAPV.idle||0)+1)});
  mapSay(now,'');
  if(!ix)mapPlain(now);
  mapUpdate();
}
/* What the style itself is made for: the sport's colour, and whether there is fog. */
const mapFace=()=>((MAPWANT||{}).sport||'')+((MAPWANT||{}).fog?'/fog':'');
function mapUpdate(){
  const v=MAPV,w=MAPWANT; if(!v||!w)return;
  const slot=document.querySelector('[data-ohm]'), dark=mapDark();
  if(slot&&MAPDEAD!=='net')mapSay(slot,'');
  if(dark!==v.dark||mapFace()!==v.sport){v.dark=dark;v.sport=mapFace();v.map.setStyle(mapFull(dark),{diff:false})}
  else{
    const s=v.map.getSource('rt');if(s)s.setData(mapLines());
    if(w.fog&&v.map.getSource('lit')){
      const was=FOG&&FOG.rev; fogSet(Object.assign({dark:dark},w.fog));
      if(FOG.rev!==was){v.map.getSource('fog').setTiles([mapFogUrl()]);v.map.getSource('lit').setData(mapLit());v.map.getSource('tops').setData(mapTops())}
    }
  }
  if(v.key!==w.key){v.key=w.key;mapLook(false)}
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
