/* OVERHUMAN — a route to follow
   One shape, whoever drew it: an official marked trail, OpenStreetMap, a file
   the person added, or a track of their own. The screens and the watch file
   never ask which source it was, only show its credit.

     {src, ext, kind:'run'|'hike'|'bike', name, by, pts:[{lat, lon, alt}],
      km, up, down, top, low}

   Nothing here is stored or sent. Pure: no DOM, no network. */

const ROUTE_UP_M=5;   /* @source S281 — metres up before it counts as climb, not noise of the height */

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
  const a=pts.filter(routeAlt).map(p=>+p.alt), climb=s=>{let base=null,sum=0;
    a.forEach(v=>{v*=s;if(base==null||v<base)base=v;else if(v-base>=ROUTE_UP_M){sum+=v-base;base=v}});return Math.round(sum)};
  return{km:km,up:a.length?climb(1):null,down:a.length?climb(-1):null,
    top:a.length?Math.round(a.reduce((x,y)=>x>y?x:y)):null,low:a.length?Math.round(a.reduce((x,y)=>x<y?x:y)):null};
}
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
