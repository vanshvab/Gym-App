/* OVERHUMAN — a route drawn on a map, and its heights
   Drawn here as SVG, with no map library and no tiles: the line, the mountains
   with their names, a scale, and under them whatever vector layers the caller
   has (water, woods, roads, paths, places). With no layers it is the line on a
   plain ground, which is what the app can draw of a person's own track without
   asking anybody. Nothing is loaded from the network.

     routeMap({route, w, h, marks, base, bare})
       route  routeOf(…) (domain/routes.js)
       marks  [{n, lat, lon, h}] mountains to name; the first ones win the room
       base   {wood, water, field: [[{lat, lon}…]…] areas; road, path, river: lines; places: [{n, lat, lon}]}
       bare   true: no scale, for a small picture in a row
     routeHeights({route, w, h})   '' where the route carries no heights */

const RMAP_PAD=34, RMAP_NAME=22;

/* Metres are the same both ways on the drawing: a degree of longitude is
   shorter than one of latitude by the cosine of the place. */
function routeView(pts,w,h,pad,head){
  h-=head||0;                                       // room kept at the top, for a name over the highest mountain
  let s=90,n=-90,l=180,r=-180;
  pts.forEach(p=>{s=Math.min(s,p.lat);n=Math.max(n,p.lat);l=Math.min(l,p.lon);r=Math.max(r,p.lon)});
  const c=Math.max(.01,Math.cos((s+n)/2*Math.PI/180)), dx=(r-l)*c, dy=n-s;
  const k=Math.min(dx>0?(w-2*pad)/dx:Infinity,dy>0?(h-2*pad)/dy:Infinity), z=isFinite(k)?k:1;
  const x0=(w-dx*z)/2, y0=(head||0)+(h-dy*z)/2;
  return{at:p=>[x0+(p.lon-l)*c*z,y0+(n-p.lat)*z],pxKm:z/(LOC_EARTH_KM*Math.PI/180)};
}
const routeD=(pts,at,shut)=>pts.map((p,i)=>{const q=at(p);return(i?'L':'M')+q[0].toFixed(1)+' '+q[1].toFixed(1)}).join('')+(shut?'Z':'');
/* The longest round distance that fits in a third of the width. */
function routeScale(pxKm,w){
  let best=0; for(let e=-2;e<4;e++)[1,2,5].forEach(m=>{const v=m*Math.pow(10,e);if(v*pxKm<=w/3)best=Math.max(best,v)});
  return best;
}
const routeLen=km=>km<1?t('route.m',{n:fmtNum(Math.round(km*1000))}):t('route.km',{n:fmtNum(Math.round(km*10)/10)});

function routeMap(o){
  const r=o.route, w=o.w||358, h=o.h||240, V=routeView(r.pts,w,h,o.bare?10:RMAP_PAD,o.marks&&!o.bare?RMAP_NAME:0), B=o.base||{};
  const area=k=>(B[k]||[]).map(a=>'<path class="rm-'+k+'" d="'+routeD(a,V.at,true)+'"/>').join('');
  const line=k=>(B[k]||[]).map(a=>'<path class="rm-'+k+'" d="'+routeD(a,V.at)+'"/>').join('');
  const d=routeD(r.pts,V.at), a=V.at(r.pts[0]), z=V.at(r.pts[r.pts.length-1]);
  /* a name is written only where it covers no other name and stays on the map */
  const taken=[], names=(list,cls,mark)=>(list||[]).map(p=>{
    const q=V.at(p); if(q[0]<0||q[1]<0||q[0]>w||q[1]>h)return'';
    const sub=mark&&p.h?t('route.m',{n:fmtNum(p.h)}):'', wide=Math.max(String(p.n).length*7.4,sub.length*6.5)+6;
    const x=Math.max(wide/2+4,Math.min(w-wide/2-4,q[0]));
    /* above the mountain, or under it where the map ends or another name stands */
    const box=y=>[x-wide/2,y-12,x+wide/2,y+(sub?18:4)], free=b=>b[1]>=2&&b[3]<=h-2&&!taken.some(c=>b[0]<c[2]&&b[2]>c[0]&&b[1]<c[3]&&b[3]>c[1]);
    const y=(mark?[q[1]-12-(sub?14:0),q[1]+20]:[q[1]]).find(v=>free(box(v))), hit=y==null;
    if(!hit)taken.push(box(y));
    return(mark?'<path class="rm-top" d="M'+q[0].toFixed(1)+' '+(q[1]-7).toFixed(1)+'l7 12h-14z"/>':'')+
      (hit?'':'<text class="'+cls+'" x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'">'+esc(p.n)+(sub?'<tspan class="rm-sub" x="'+x.toFixed(1)+'" dy="14">'+esc(sub)+'</tspan>':'')+'</text>');
  }).join('');
  let ends='<rect class="rm-end" x="'+(a[0]-6).toFixed(1)+'" y="'+(a[1]-6).toFixed(1)+'" width="12" height="12" rx="3"/>';
  if(Math.hypot(a[0]-z[0],a[1]-z[1])>14)ends+='<rect class="rm-end" x="'+(z[0]-6).toFixed(1)+'" y="'+(z[1]-6).toFixed(1)+'" width="12" height="12" rx="3"/>';
  const sc=o.bare?0:routeScale(V.pxKm,w), sw=(sc*V.pxKm).toFixed(1), km=fmtNum(Math.round(r.km*10)/10);
  const credit=r.by&&!o.bare?'<figcaption class="rm-by" translate="no">'+esc(r.by)+'</figcaption>':'';
  return'<figure class="rm"><svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(r.up!=null?t('route.mapUp',{km:km,up:fmtNum(r.up)}):t('route.map',{km:km}))+'">'+
    area('field')+area('wood')+area('water')+line('river')+line('path')+line('road')+
    '<path class="rm-case" d="'+d+'"/><path class="rm-line" d="'+d+'"/>'+ends+names(o.marks,'rm-name',true)+names(B.places,'rm-place')+
    (sc?'<path class="rm-scale" d="M12 '+(h-16)+'v5h'+sw+'v-5"/><text class="rm-sc" x="'+(18+ +sw)+'" y="'+(h-11)+'">'+esc(routeLen(sc))+'</text>':'')+
    '</svg>'+credit+'</figure>';
}

function routeHeights(o){
  const r=o.route, w=o.w||358, h=o.h||120, P=routeProfile(r.pts,Math.round(w/3)).map(p=>({km:p.km-routeBoat(r.boat,0,p.km),alt:p.alt})); if(!P.length)return'';
  /* a ferry takes no room: the foot of the picture is the same length as the figure above it;
     never less than 50 m from bottom to top: a flat run is drawn flat */
  const span=Math.max(r.top-r.low,50), base=h-22, x=p=>(p.km/P[P.length-1].km*w).toFixed(1), y=p=>(base-4-(p.alt-r.low)/span*(base-26)).toFixed(1);
  const d=P.map((p,i)=>(i?'L':'M')+x(p)+' '+y(p)).join('');
  const top=P.reduce((a,b)=>b.alt>a.alt?b:a), tx=Math.max(24,Math.min(w-24,+x(top)));
  return'<svg class="rm-h" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(t('route.profile',{low:fmtNum(r.low),top:fmtNum(r.top)}))+'">'+
    '<path class="rm-fill" d="'+d+'L'+w+' '+base+'L0 '+base+'Z"/><path class="rm-line thin" d="'+d+'"/>'+
    '<text class="rm-name" x="'+tx+'" y="'+(+y(top)-7).toFixed(1)+'">'+esc(t('route.m',{n:fmtNum(r.top)}))+'</text>'+
    '<text class="rm-sc" x="0" y="'+(h-4)+'">0</text><text class="rm-sc end" x="'+w+'" y="'+(h-4)+'">'+esc(routeLen(r.km))+'</text></svg>';
}
