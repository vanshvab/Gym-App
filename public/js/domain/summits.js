/* OVERHUMAN — which named mountains a walk went up
   In: the points of one recorded track, in order, [{lat, lon, alt}] (alt may be
   missing), and the named mountains of the country (public/data/summits-<cc>.json,
   GeoNames, CC BY 4.0; built by docs/redesign/summits-data.py). Out: the mountains
   stood on, and the ones only the person can answer for.

   Being near a mountain is not being on it: a road goes past a hundred of them.
   A mountain is `sure` only when the track itself has a top there — it climbs to
   that place and goes down from it — and the named point is close. Everything
   weaker is `maybe`, and the screen asks. What does not reach even that is not
   mentioned. So a pass that carries a mountain's name and is only walked through
   is no summit, and a real one missing from the list is never replaced by its
   neighbour's name.

   Pure: no DOM, no storage, no network. The points are read and forgotten here. */

const SUMMIT_NEAR_M=100;   /* @source S310 — metres from the named point that are still the top */
const SUMMIT_ASK_M=300;    /* @source S310 — metres within which the person is asked */
const SUMMIT_RISE_M=20;    /* @source S310 — metres up to a top and down from it for it to be one */
const SUMMIT_OFF_M=60;     /* @source S310 — metres the track's height may differ from the registered one */

/* The file's rows → [{n, lat, lon, h, rough}]; h 0 = no registered height. */
function summitRows(d){
  return((d&&d.rows)||[]).map(r=>({n:r[0],lat:r[1]/1e4,lon:r[2]/1e4,h:r[3]||0,rough:!!r[4]}));
}
const summitDist=(a,b)=>locKm(a.lat,a.lon,b.lat,b.lon)*1000;

/* The tops of a track: every place it climbs to by SUMMIT_RISE_M and leaves by as
   much. {i: the highest point, from, to: the stretch within SUMMIT_RISE_M of it,
   open: true where one of the two sides is missing, because the recording
   begins or ends there}. */
function summitTops(pts){
  const p=[]; pts.forEach((x,i)=>{if(x.alt!=null&&isFinite(x.alt))p.push({i:i,a:+x.alt})});
  if(!p.length)return[];
  const tops=[]; let hi=p[0], lo=p[0], way=0;
  p.forEach(x=>{
    if(way>=0&&x.a>hi.a)hi=x;
    if(way<=0&&x.a<lo.a)lo=x;
    if(way>=0&&hi.a-x.a>=SUMMIT_RISE_M){tops.push({i:hi.i,open:way===0});way=-1;lo=x}
    else if(way<=0&&x.a-lo.a>=SUMMIT_RISE_M){way=1;hi=x}
  });
  if(way===1)tops.push({i:hi.i,open:true});
  const cap=(i,step)=>{let k=i;for(let j=i+step;j>=0&&j<pts.length;j+=step){const a=pts[j].alt;
    if(a!=null&&isFinite(a)&&pts[i].alt-a>=SUMMIT_RISE_M)break;k=j}return k};
  tops.forEach(o=>{o.from=cap(o.i,-1);o.to=cap(o.i,1);o.alt=pts[o.i].alt});
  return tops;
}

/* → {sure:[…], maybe:[…]} of {n, lat, lon, h, m, alt, i}: m is how far the
   track's top was from the named point, alt the track's own height there. One
   top gives at most one mountain, one mountain appears once. */
function summitsOn(pts,peaks){
  pts=(pts||[]).filter(p=>p&&isFinite(p.lat)&&isFinite(p.lon));
  const out={sure:[],maybe:[]}; if(!pts.length||!peaks||!peaks.length)return out;
  /* only the mountains round the track are measured point by point */
  let s=90,n=-90,w=180,e=-180;
  pts.forEach(p=>{if(p.lat<s)s=p.lat;if(p.lat>n)n=p.lat;if(p.lon<w)w=p.lon;if(p.lon>e)e=p.lon});
  const dLa=SUMMIT_ASK_M/1000/LOC_EARTH_KM*180/Math.PI, dLo=dLa/Math.max(.01,Math.cos(Math.max(Math.abs(s),Math.abs(n))*Math.PI/180));
  const around=peaks.filter(k=>k.lat>=s-dLa&&k.lat<=n+dLa&&k.lon>=w-dLo&&k.lon<=e+dLo);
  if(!around.length)return out;
  /* with no heights in the file there is no top to see: only standing close to one, and a question */
  const flat=!pts.some(p=>p.alt!=null&&isFinite(p.alt));
  const tops=flat?around.map(()=>({from:0,to:pts.length-1,open:true,i:null,alt:null})):summitTops(pts);
  const found=[];
  tops.forEach((o,j)=>{
    let best=null;
    (flat?[around[j]]:around).forEach(k=>{
      for(let i=o.from;i<=o.to;i++){const m=summitDist(pts[i],k);if(m<=(flat?SUMMIT_NEAR_M:SUMMIT_ASK_M)&&(!best||m<best.m))best={k:k,m:m,i:i}}
    });
    if(!best)return;
    const off=best.k.h&&o.alt!=null&&Math.abs(best.k.h-o.alt)>SUMMIT_OFF_M;
    found.push({sure:!o.open&&!off&&!best.k.rough&&best.m<=SUMMIT_NEAR_M,
      r:{n:best.k.n,lat:best.k.lat,lon:best.k.lon,h:best.k.h,m:Math.round(best.m),alt:o.alt==null?null:Math.round(o.alt),i:o.i==null?best.i:o.i}});
  });
  const seen={}, key=r=>r.n+'|'+r.lat+'|'+r.lon;
  found.sort((a,b)=>(b.sure-a.sure)||a.r.m-b.r.m).forEach(f=>{if(seen[key(f.r)])return;seen[key(f.r)]=1;(f.sure?out.sure:out.maybe).push(f.r)});
  const order=(a,b)=>a.i-b.i; out.sure.sort(order); out.maybe.sort(order);
  return out;
}
