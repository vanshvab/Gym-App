/* OVERHUMAN — a route to follow
   One shape, whoever drew it: an official marked trail, OpenStreetMap, a file
   the person added, or a track of their own. The screens and the watch file
   never ask which source it was, only show its credit.

     {src, ext, kind:'run'|'hike'|'bike', name, by, pts:[{lat, lon, alt}],
      km, up, down, top, low}

   Nothing here is stored or sent. Pure: no DOM, no network. */

const ROUTE_UP_M=5;   /* @source S335 — metres up before it counts as climb, not noise of the height */

/* `by` is the credit the source's licence asks for ("© OpenStreetMap contributors").
   A route from anybody but the person has no right to be shown without it, so
   without it there is no route. */
function routeOf(o){
  const pts=((o&&o.pts)||[]).filter(p=>p&&isFinite(p.lat)&&isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180);
  if(pts.length<2||(o.src!=='own'&&!o.by))return null;
  return Object.assign({src:o.src,ext:o.ext||'',kind:o.kind||'hike',name:String(o.name||''),by:o.by||'',pts:pts},routeSums(pts));
}
const routeAlt=p=>p.alt!=null&&isFinite(p.alt);
/* Length in km; climb and descent counted from ROUTE_UP_M on; null where the points carry no heights. */
function routeSums(pts){
  let km=0; for(let i=1;i<pts.length;i++)km+=locKm(pts[i-1].lat,pts[i-1].lon,pts[i].lat,pts[i].lon);
  const a=pts.filter(routeAlt).map(p=>+p.alt);
  return{km:km,up:a.length?Math.round(routeClimb(a,1)):null,down:a.length?Math.round(routeClimb(a,-1)):null,
    top:a.length?Math.round(a.reduce((x,y)=>x>y?x:y)):null,low:a.length?Math.round(a.reduce((x,y)=>x<y?x:y)):null};
}
/* Metres up (s: 1) or down (s: -1) along a row of heights. */
function routeClimb(a,s){let base=null,sum=0;a.forEach(v=>{v*=s;if(base==null||v<base)base=v;else if(v-base>=ROUTE_UP_M){sum+=v-base;base=v}});return sum}
/* n heights at even distances along the route, [{km, alt}], for its profile. */
function routeProfile(pts,n){
  const p=pts.filter(routeAlt); if(p.length<2||!(n>=2))return[];
  const d=[0]; for(let i=1;i<p.length;i++)d.push(d[i-1]+locKm(p[i-1].lat,p[i-1].lon,p[i].lat,p[i].lon));
  const all=d[d.length-1]; if(!(all>0))return[];
  const out=[]; let j=1;
  for(let k=0;k<n;k++){
    const at=all*k/(n-1); while(j<d.length-1&&d[j]<at)j++;
    const w=d[j]-d[j-1], f=w>0?Math.max(0,Math.min(1,(at-d[j-1])/w)):0;
    out.push({km:at,alt:+p[j-1].alt+(p[j].alt-p[j-1].alt)*f});
  }
  return out;
}
/* The route as a .GPX file: a track with no times, which Garmin Connect, COROS,
   Suunto, Polar Flow and Wahoo take by hand. The credit goes into the file. */
function routeGpx(r){
  const x=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  return'<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="OVERHUMAN" xmlns="http://www.topografix.com/GPX/1/1">\n'+
    '<metadata><name>'+x(r.name)+'</name>'+(r.by?'<desc>'+x(r.by)+'</desc>':'')+'</metadata>\n<trk><name>'+x(r.name)+'</name><trkseg>\n'+
    r.pts.map(p=>'<trkpt lat="'+(+p.lat).toFixed(6)+'" lon="'+(+p.lon).toFixed(6)+'">'+(routeAlt(p)?'<ele>'+(+p.alt).toFixed(1)+'</ele>':'')+'</trkpt>').join('\n')+
    '\n</trkseg></trk>\n</gpx>\n';
}

/* ---------- the routes of our map file (scripts/maps/build_routes.py) ----------
   A row of a square: {id, k:'run'|'hike'|'bike', n, km, up, down, top, low, h:[heights at even distances],
   p:[lat, lon, dlat, dlon…] in steps of 0.00001°, lvl: 3 national, 2 regional, 1 local, 0 unsaid,
   g:{no|sac|mtb: the source's own grade}, f:[a known place it passes, in how many languages it is written],
   easy: the share of it on roads and wide ways, loop, boat:[[from km, to km]]: its ferries, along the line. A ferry is in
   the line and not in km: nobody rides or walks it}. The length and the climb are the source line's own,
   measured every 25 m; the line here has every point of the source,
   to 0.6 m, and heights only at even distances, so they are taken, not counted again. */
function routeUnpack(o,by,bare){
  const a=o&&o.p||[]; if(a.length<4)return null;
  const pts=[]; let y=0,x=0;
  for(let i=0;i<a.length;i+=2){y+=a[i];x+=a[i+1];pts.push({lat:y/1e5,lon:x/1e5})}
  if(bare)return pts;
  const h=o.h||[];
  if(h.length>1){
    const d=[0]; for(let i=1;i<pts.length;i++)d.push(d[i-1]+locKm(pts[i-1].lat,pts[i-1].lon,pts[i].lat,pts[i].lon));
    const all=d[d.length-1]||1;
    pts.forEach((p,i)=>{const at=d[i]/all*(h.length-1), j=Math.min(h.length-2,Math.floor(at));p.alt=h[j]+(h[j+1]-h[j])*(at-j)});
  }
  const r=routeOf({src:String(o.id).split(':')[0],ext:o.id,kind:o.k,name:o.n,by:by,pts:pts});
  return r&&Object.assign(r,{km:o.km,up:o.up,down:o.down,top:o.top,low:o.low,boat:o.boat||null,row:o});
}
/* The thinned line and its heights the other way round: a route of the person's own, kept as the map's rows are. */
function routePack(r){
  const out=[]; let py=0,px=0;
  r.pts.forEach(p=>{const y=Math.round(p.lat*1e5),x=Math.round(p.lon*1e5);if(out.length&&y===py&&x===px)return;out.push(y-py,x-px);py=y;px=x});
  const h=routeProfile(r.pts,160).map(p=>Math.round(p.alt)), a=r.pts[0], z=r.pts[r.pts.length-1];
  return{id:r.ext,k:r.kind,n:r.name,km:Math.round(r.km*100)/100,up:r.up,down:r.down,top:r.top,low:r.low,h:h,p:out,loop:r.km>.6&&locKm(a.lat,a.lon,z.lat,z.lon)<.15?1:0};
}

/* How hard it is. The source's own grade first: Norway's marking (green, blue, red, black), the Alpine Club's
   sac_scale, a trail's mtb:scale. Without one, a walk gets an estimate by the formula of Shenandoah National Park,
   the root of (climb in feet × 2 × miles), and the screen calls it an estimate. A ride and a run get none: the
   formula is for walking. → {by:'no'|'sac'|'mtb'|'est', v} or null */
const ROUTE_HARD=[50,100,150,200];   /* @source S336 — the formula's bounds between its five words */
const ROUTE_FT=3.28084, ROUTE_MI=1.609344;   /* @source S336 — feet in a metre, kilometres in a mile */
function routeGrade(o){
  const g=o.g||{};
  if(g.no)return{by:'no',v:g.no};
  if(g.sac)return{by:'sac',v:g.sac};
  if(g.mtb!=null&&g.mtb!=='')return{by:'mtb',v:String(g.mtb)};
  if(o.k!=='hike'||o.up==null||!(o.km>0))return null;
  const n=Math.sqrt(o.up*ROUTE_FT*2*o.km/ROUTE_MI);
  return{by:'est',v:ROUTE_HARD.filter(b=>n>=b).length};
}
/* Minutes on foot by DIN 33466: 4 km an hour on the flat, 300 m of climb and 500 m of descent an hour; the longer of
   the two times and half the shorter. Without stops. Only for a walk. */
const ROUTE_DIN={kmh:4,up:300,down:500};   /* @source S313 */
function routeTime(o){
  if(o.k!=='hike'||o.up==null||!(o.km>0))return null;
  const a=o.km/ROUTE_DIN.kmh, b=o.up/ROUTE_DIN.up+(o.down||0)/ROUTE_DIN.down;
  return Math.round(60*(Math.max(a,b)+Math.min(a,b)/2));
}
/* Longer than a day: more than ROUTE_DAY hours of walking without stops. Only for a walk, whose time has a rule. */
const ROUTE_DAY=10;   /* @source S337 */
const routeDays=o=>{const m=routeTime(o);return m!=null&&m>ROUTE_DAY*60};
/* Which switch a route stands under. Marked running routes are few, so Run also shows the marked walks a run suits:
   mostly on roads and wide ways, not steep, not longer than a long run. */
const ROUTE_RUN={easy:.7,km:25,climb:20};   /* @source S314 — share on wide ways, km, metres of climb a km */
function routeIs(o,kind){
  if(o.k===kind)return true;
  return kind==='run'&&o.k==='hike'&&(o.easy||0)>=ROUTE_RUN.easy&&o.km<=ROUTE_RUN.km&&o.up!=null&&o.up/o.km<=ROUTE_RUN.climb;
}
/* Known first, then near. "Known" is only what an open source says: the way passes a place that has an article in
   Wikipedia (more languages, better known), or its marking is national or regional. Ten kilometres away weigh as
   much as one step of being known. Never a rating, never "people like it". */
const ROUTE_KNOWN={place:2,lang:10,far:10};   /* @source S315 */
/* A name with a year in it is the course of a race that has been: real, and last. */
const routePast=o=>/(^|\D)(19|20)\d\d(\D|$)/.test(o.n||'');
function routeKnown(o){if(routePast(o))return-ROUTE_KNOWN.far;return(o.f?ROUTE_KNOWN.place+Math.min(2,o.f[1]/ROUTE_KNOWN.lang):0)+Math.max(0,(o.lvl||0)-1)}
/* Kilometres from a place to the nearest point of the line. */
function routeFrom(o,at){
  const a=o.p; let y=0,x=0,best=1e9; const c=Math.cos(at.lat*Math.PI/180);
  for(let i=0;i<a.length;i+=2){y+=a[i];x+=a[i+1];const dy=y/1e5-at.lat,dx=(x/1e5-at.lon)*c,d=dy*dy+dx*dx;if(d<best)best=d}
  return Math.sqrt(best)*Math.PI/180*LOC_EARTH_KM;
}
/* rows → the ones to show round a place: [{o, d}] f: {kind, km:[from, to], up:[from, to]} */
const ROUTE_ROUND=40;   /* @source S315 — kilometres round the place that are still "near" */
function routeNear(rows,at,f){
  const inside=(v,r)=>!r||(v!=null&&v>=r[0]&&v<r[1]);
  return routeTwins(rows.filter(o=>routeIs(o,f.kind)&&inside(o.km,f.km)&&inside(o.up,f.up))).map(o=>({o:o,d:routeFrom(o,at)}))
    .filter(x=>x.d<=ROUTE_ROUND).sort((a,b)=>(routeKnown(b.o)-b.d/ROUTE_KNOWN.far)-(routeKnown(a.o)-a.d/ROUTE_KNOWN.far)||a.d-b.d);
}
/* One path drawn by both sources is shown once: the same kind, lengths within a tenth, both ends within 300 m.
   The one with an official grade stays, then the one that passes a known place, then the one whose name says more. */
function routeTwins(rows){
  const ends=o=>{let y=0,x=0;const a=o.p;for(let i=0;i<a.length;i+=2){y+=a[i];x+=a[i+1]}return[a[0]/1e5,a[1]/1e5,y/1e5,x/1e5]};
  const near=(a,b,c,d)=>Math.abs(a-c)<.01&&locKm(a,b,c,d)<=.3, worth=o=>(o.g?2:0)+(o.f?1:0)+String(o.n).length/1000, out=[];
  rows.slice().sort((a,b)=>worth(b)-worth(a)).forEach(o=>{
    const e=ends(o);
    if(!out.some(q=>q.o.k===o.k&&Math.abs(q.o.km-o.km)<=.1*o.km&&
      ((near(e[0],e[1],q.e[0],q.e[1])&&near(e[2],e[3],q.e[2],q.e[3]))||(near(e[0],e[1],q.e[2],q.e[3])&&near(e[2],e[3],q.e[0],q.e[1])))))out.push({o:o,e:e});
  });
  return out.map(x=>x.o);
}
/* The same for rows of the search, which have no line: one name but for its spelling, lengths within a tenth and starts
   within a tenth of the way (or 1 km). The first stays. */
function routeSame(rows){
  const plain=n=>String(n).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,''), out=[];
  rows.forEach(o=>{if(!out.some(q=>q.k===o.k&&plain(q.n)===plain(o.n)&&Math.abs(q.km-o.km)<=.1*o.km&&locKm(q.lat,q.lon,o.lat,o.lon)<=Math.max(1,o.km)))out.push(o)});
  return out;
}
/* The square a place stands in, 1° by 0.5°, and the ones round it that "near" reaches: the phone asks for squares,
   so the server learns at most which 55 km of the world somebody looks at. */
function routeCells(at){
  const out=[], dy=ROUTE_ROUND/111, dx=dy/Math.max(.05,Math.cos(at.lat*Math.PI/180));
  for(let y=Math.floor((at.lat-dy)*2);y<=Math.floor((at.lat+dy)*2);y++)
    for(let x=Math.floor(at.lon-dx);x<=Math.floor(at.lon+dx);x++)out.push(x+'_'+y);
  return out;
}

/* ---------- on the way ----------
   Where a position stands on the line: {off: metres from it, km: how far along}. `from` is how far along the last
   one was: where a route passes the same place twice, the nearer in order wins. */
function routeAt(pts,p,from){
  const kx=Math.cos(p.lat*Math.PI/180)*111195, ky=111195; let run=0,best=null;
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i], bx=(b.lon-a.lon)*kx,by=(b.lat-a.lat)*ky, qx=(p.lon-a.lon)*kx,qy=(p.lat-a.lat)*ky, l=bx*bx+by*by;
    const f=l?Math.max(0,Math.min(1,(qx*bx+qy*by)/l)):0, off=Math.hypot(qx-bx*f,qy-by*f), len=Math.sqrt(l)/1000, km=run+len*f;
    const cost=off+(from==null?0:Math.min(40,Math.abs(km-from)*20));
    if(!best||cost<best.cost)best={off:off,km:km,cost:cost};
    run+=len;
  }
  return best&&{off:best.off,km:best.km,all:run};
}
/* Off the route: further from the line than ROUTE_OFF.m and than twice the phone's own doubt, on ROUTE_OFF.n readings in a
   row, so one wild reading under trees says nothing. A reading the phone doubts by more than ROUTE_OFF.m cannot tell on from
   off: it says `weak` and moves nothing else, neither towards the alarm nor out of it. st is what the last call returned.
   went: the pieces of the line the person was seen to pass, [[from km, to km]]; a way round off the route is not one. */
const ROUTE_OFF={m:50,n:3};   /* @source S316 */
function routeWay(pts,p,st){
  if((p.acc||0)>ROUTE_OFF.m)return Object.assign({km:null,all:null,off:null,n:0,lost:false,went:[],on:false},st||{},{weak:true});
  const at=routeAt(pts,p,st?st.km:null); if(!at)return st||null;
  const far=at.off>Math.max(ROUTE_OFF.m,2*(p.acc||0)), n=far?((st&&st.n)||0)+1:0, went=(st&&st.went)||[];
  return{km:far&&st&&st.km!=null?st.km:at.km,all:at.all,off:at.off,n:n,lost:n>=ROUTE_OFF.n||!!(st&&st.lost&&far),weak:false,on:!far,
    went:far?went:routeWent(went,st&&st.on?st.km:at.km,at.km)};
}
function routeWent(all,a,b){
  const out=[]; all.concat([[Math.min(a,b),Math.max(a,b)]]).map(x=>x.slice()).sort((x,y)=>x[0]-y[0])
    .forEach(x=>{const l=out[out.length-1];if(l&&x[0]<=l[1])l[1]=Math.max(l[1],x[1]);else out.push(x)});
  return out;
}
/* The line in pieces, passed and not: [{went, pts}] */
function routeCut(pts,went){
  const out=[], w=(went||[]).filter(x=>x[1]>x[0]); let run=0,k=0,cur={went:!!(w[0]&&w[0][0]<=0),pts:[pts[0]]};
  const marks=[].concat(...w).filter(x=>x>0);
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],len=locKm(a.lat,a.lon,b.lat,b.lon);
    while(k<marks.length&&marks[k]<run+len){
      const f=len?(marks[k]-run)/len:0,m={lat:a.lat+(b.lat-a.lat)*f,lon:a.lon+(b.lon-a.lon)*f};
      cur.pts.push(m); out.push(cur); cur={went:!cur.went,pts:[m]}; k++;
    }
    cur.pts.push(b); run+=len;
  }
  out.push(cur); return out;
}
/* Kilometres of ferry between two places of the line, a and b km along it. */
const routeBoat=(boat,a,b)=>(boat||[]).reduce((n,x)=>n+Math.max(0,Math.min(b,x[1])-Math.max(a,x[0])),0);
/* Kilometres ridden or walked between two places of the line, in the row's own measure (all: the length of the line drawn). */
function routeRide(o,a,b,all){
  const sea=routeBoat(o.boat,0,Infinity), k=(o.km+sea)/Math.max(.001,all), u=a*k, v=b*k;
  return Math.max(0,v-u-routeBoat(o.boat,u,v));
}
/* What is left from a share of the way on, ferries apart: {km, up, down, min}. The climb is the row's own, shared out by its profile, whose
   few heights would count less of it; the time by the same rule as the whole route's, so none for a ride. */
function routeLeft(o,share){
  const s=Math.max(0,Math.min(1,share)), km=routeRide(o,s,1,1), h=o.h||[], n=h.length-1;
  if(o.up==null||n<1)return{km:km,up:null,down:null,min:null};
  const x=s*n, i=Math.min(n-1,Math.floor(x)), rest=[h[i]+(h[i+1]-h[i])*(x-i)].concat(h.slice(i+1));
  const part=(all,d)=>{const w=routeClimb(h,d);return w?Math.round((all||0)*Math.min(1,routeClimb(rest,d)/w)):0}, up=part(o.up,1), down=part(o.down,-1);
  return{km:km,up:up,down:down,min:routeTime({k:o.k,km:km,up:up,down:down})};
}
/* A position is where the person is only while it is young: at a walker's 4 km an hour, ROUTE_OFF.m are gone in 45 s. */
const ROUTE_FIX_MS=45000;   /* @source S338 */
const routeFresh=(p,now)=>!!p&&now-p.at<ROUTE_FIX_MS;
/* Which way the person goes, degrees from north, or null: standing, unsure or unknown is never guessed. The phone's own
   heading when it moves; else the line from an earlier position, once it is further away than both could be wrong.
   fixes: [{lat, lon, acc, at, head, speed}], the newest last. */
const ROUTE_MOVE={speed:.5,m:10,ms:30000};   /* @source S339 */
function routeHead(fixes){
  const p=fixes[fixes.length-1]; if(!p||(p.acc||0)>ROUTE_OFF.m)return null;
  const v=p.speed!=null&&p.speed>=0?p.speed:null;
  if(v!=null&&v<ROUTE_MOVE.speed)return null;
  if(v!=null&&p.head!=null&&p.head>=0&&p.head<=360)return p.head%360;
  for(let i=fixes.length-2;i>=0;i--){
    const a=fixes[i]; if(p.at-a.at>ROUTE_MOVE.ms)return null;
    const y=(p.lat-a.lat)*111195, x=(p.lon-a.lon)*111195*Math.cos(p.lat*Math.PI/180);
    if((a.acc||0)<=ROUTE_OFF.m&&Math.hypot(x,y)>=Math.max(ROUTE_MOVE.m,(p.acc||0)+(a.acc||0)))return(Math.atan2(x,y)*180/Math.PI+360)%360;
  }
  return null;
}

/* A route out of a .GPX file: its track, or its <rte>. → [{name, pts}] */
function gpxRoutes(text){
  const g=trackKid(trackXml(String(text||'')),'gpx'); if(!g)return[];
  const pt=p=>({lat:parseFloat(trackAttr(p,'lat')),lon:parseFloat(trackAttr(p,'lon')),alt:trackNum(trackKid(p,'ele'))}), good=p=>isFinite(p.lat)&&isFinite(p.lon);
  return trackKids(g,'trk').map(x=>({x:x,pts:[].concat(...trackKids(x,'trkseg').map(s=>trackKids(s,'trkpt').map(pt)))}))
    .concat(trackKids(g,'rte').map(x=>({x:x,pts:trackKids(x,'rtept').map(pt)})))
    .map(r=>({name:trackText(trackKid(r.x,'name'))||trackText(trackKid(trackKid(g,'metadata'),'name')),pts:r.pts.filter(good)})).filter(r=>r.pts.length>1);
}

/* ---------- what the person keeps (ST.trails) ----------
   One record for each answer about a route, under '<what>|<route>': {v, n, k, km, up, c, at}. what: 'fav', 'done' (v is the
   day), 'own' (a file of one's own). Each is a decision of its own stamped with `at` (SYNC_DECISIONS, data/sync.js): a heart
   given on one phone and a "done" on the other are both kept. Nothing is deleted: taking one away writes v:false or ''.
   No coordinates: a route of the map is found again by its square `c`; the line of an own file stays on the phone it
   was added on (data/map-store.js). */
const TRAIL_KEEP=['fav','done','own'];
const trailsAll=()=>{const x=ST.trails;return x&&typeof x==='object'&&!Array.isArray(x)?x:{}};
const trailRec=(what,id)=>{const k=what+'|'+id;return Object.prototype.hasOwnProperty.call(trailsAll(),k)&&trailsAll()[k]||null};
const trailOf=id=>{const o={};TRAIL_KEEP.forEach(w=>{const r=trailRec(w,id);o[w]=r&&r.v||false});return o};
function trailSet(id,o,row){
  if(!id)return;
  const all=trailsAll();
  Object.keys(o).filter(w=>TRAIL_KEEP.indexOf(w)>=0).forEach(w=>{
    all[w+'|'+id]=Object.assign({},trailRec(w,id)||{},row?{n:row.n,k:row.k,km:row.km,up:row.up==null?null:row.up,c:row.c||''}:{},{v:o[w],at:stampAt()});
  });
  ST.trails=all; save();
}
/* what → [{id, …}], the newest decision first */
function trailList(what){
  return Object.keys(trailsAll()).filter(k=>k.indexOf(what+'|')===0&&trailsAll()[k]&&trailsAll()[k].v)
    .map(k=>Object.assign({id:k.slice(what.length+1)},trailsAll()[k])).sort((a,b)=>(b.at||0)-(a.at||0));
}

/* What a plan may one day hold back, asked in one place: 'offline' (keeping a route's map on the phone), 'guide'
   (starting to follow a route), 'length' (a route made to a chosen length from home, not built yet). True for everyone
   now. Asked only BEFORE one of them starts: a map already kept opens and a route already being followed goes on, whatever
   the answer has become meanwhile. The rest of Routes, GPX out included, never asks. */
const ROUTE_CAN=['offline','guide','length'];
function routeCan(what){return ROUTE_CAN.indexOf(what)>=0}
