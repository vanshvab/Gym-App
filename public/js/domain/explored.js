/* OVERHUMAN — My map: how much of a place somebody has been through

   A place is a file of lines (scripts/maps/build_explore.py): a city's public streets by district, or a mountain area's
   marked trails and its summits. Each line is cut into pieces of at most EXPLORE.piece metres. A piece is passed when one
   track ran along it: both of its ends and its middle lie within P.near metres of steps of that track that go the same way
   as the piece, give or take EXPLORE.turn degrees. So crossing a street, or running one block away, opens none of it.
   P.near is 20 m for a street and 50 m for a mountain trail: two good maps draw the same trail that far apart (S333).
   The share is the length of the passed pieces over the length of all of them.

   Everything is numbers in and numbers out: no DOM, no network, no storage. Positions stay with whoever called. */
const EXPLORE={piece:50,near:20,turn:35,gap:200,step:10};   /* @source S330 */
const EXPLORE_WILD=50;                              /* @source S333 — `near` for marked trails in the mountains */
const EXPLORE_CELL=.001;                            /* @source S330 — degrees: a square of the index, about 110 m by 55 */
const EXPLORE_TOP=100;                              /* @source S331 — metres from the named point of a summit that count as on it */
const exploreM=lat=>({y:111195,x:111195*Math.cos(lat*Math.PI/180)});
const exploreKey=(lat,lon)=>Math.floor(lat/EXPLORE_CELL)*400000+Math.floor(lon/EXPLORE_CELL);

/* The file → {n, unit, m, seg, a: [lat, lon, lat, lon] of each piece, units: [{n, m}], tops, at: index of squares} */
function explorePlace(d){
  const unit=[],m=[],seg=[],a=[],units=d.units.map(u=>({n:u.n,m:0})), at=new Map(), half=exploreM((d.box[1]+d.box[3])/2);
  d.s.forEach(function(q,si){
    let y=q[1],x=q[2];
    for(let i=3;i<q.length;i+=2){
      const y2=y+q[i],x2=x+q[i+1], len=Math.hypot(q[i]/1e5*half.y,q[i+1]/1e5*half.x), k=Math.max(1,Math.ceil(len/EXPLORE.piece));
      for(let j=0;j<k;j++){
        const id=m.length, p=[y+(y2-y)*j/k,x+(x2-x)*j/k,y+(y2-y)*(j+1)/k,x+(x2-x)*(j+1)/k].map(v=>v/1e5);
        unit.push(q[0]);m.push(len/k);seg.push(si);a.push(p[0],p[1],p[2],p[3]);units[q[0]].m+=len/k;
        const c=exploreKey((p[0]+p[2])/2,(p[1]+p[3])/2), l=at.get(c); if(l)l.push(id);else at.set(c,[id]);
      }
      y=y2;x=x2;
    }
  });
  return{id:d.id,near:d.kind==='hills'?EXPLORE_WILD:EXPLORE.near,n:m.length,unit:unit,m:m,seg:seg,a:a,units:units,at:at,mx:half.x,my:half.y,box:d.box,
    tops:(d.p||[]).map(p=>({n:p[0],h:p[1],lat:p[2]/1e5,lon:p[3]/1e5}))};
}
/* Metres from a point to a step of the track, on flat ground. */
function exploreOff(px,py,ax,ay,bx,by){
  const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy, f=l?Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/l)):0;
  return Math.hypot(px-ax-dx*f,py-ay-dy*f);
}
/* A track in steps of at least EXPLORE.step metres, cut where the recording has a hole: a watch writes a point a second,
   and between two such points the wobble of the position is as long as the way, so their direction says nothing. */
function exploreSteps(pts){
  const out=[]; let run=[],last=null,prev=null; const m=(a,b)=>locKm(a.lat,a.lon,b.lat,b.lon)*1000;
  const end=()=>{if(prev&&last&&prev!==last&&m(last,prev)>EXPLORE.step/4)run.push(prev);if(run.length>1)out.push(run);run=[]};
  pts.forEach(function(p){
    if(!p||!isFinite(p.lat)||!isFinite(p.lon))return;
    if(prev&&m(prev,p)>EXPLORE.gap){end();last=null}
    if(!last||m(last,p)>=EXPLORE.step){run.push(p);last=p}
    prev=p;
  });
  end(); return out;
}
/* A track as it is kept: thinned to what leaves the line within EXPLORE_KEEP.off metres of where it was, and to a point at
   least every EXPLORE_KEEP.far metres, so a long straight is not taken for a hole. No times, no heights, no heart rate.
   → [lat, lon, dlat, dlon …] in hundred-thousandths of a degree, or null when it went nowhere. */
const EXPLORE_KEEP={off:4,far:150,least:100};   /* @source S332 */
function exploreKeep(recs){
  const pts=recs.filter(r=>r.lat!=null&&r.lon!=null&&isFinite(r.lat)&&isFinite(r.lon)&&(r.lat||r.lon)&&Math.abs(r.lat)<=85&&Math.abs(r.lon)<=180);
  if(pts.length<2)return null;
  const M=exploreM(pts[0].lat), X=pts.map(p=>p.lon*M.x),Y=pts.map(p=>p.lat*M.y), use=new Uint8Array(pts.length), stack=[[0,pts.length-1]];
  use[0]=use[pts.length-1]=1;
  while(stack.length){
    const [a,b]=stack.pop(); let far=0,k=-1;
    for(let i=a+1;i<b;i++){const d=exploreOff(X[i],Y[i],X[a],Y[a],X[b],Y[b]);if(d>far){far=d;k=i}}
    if(b-a>1&&(far>EXPLORE_KEEP.off||Math.hypot(X[b]-X[a],Y[b]-Y[a])>EXPLORE_KEEP.far)){if(far<=EXPLORE_KEEP.off)k=(a+b)>>1;use[k]=1;stack.push([a,k],[k,b])}
  }
  const out=[]; let py=0,px=0,way=0,last=-1;
  for(let i=0;i<pts.length;i++)if(use[i]){
    const y=Math.round(pts[i].lat*1e5),x=Math.round(pts[i].lon*1e5); if(last>=0){if(y===py&&x===px)continue;way+=Math.hypot(X[i]-X[last],Y[i]-Y[last])}
    out.push(y-py,x-px);py=y;px=x;last=i;
  }
  return way>=EXPLORE_KEEP.least?out:null;
}
/* One track [{lat, lon}] → the numbers of the pieces it passed. What lies in a hole was not seen, so it is not counted. */
function explorePass(P,pts){
  const got=new Map(), out=[], cos=Math.cos(EXPLORE.turn*Math.PI/180), r=P.near+EXPLORE.piece/2;
  exploreSteps(pts).forEach(function(run){for(let i=1;i<run.length;i++){
    const ax=run[i-1].lon*P.mx,ay=run[i-1].lat*P.my,bx=run[i].lon*P.mx,by=run[i].lat*P.my, L=Math.hypot(bx-ax,by-ay); if(!L)continue;
    const y0=Math.floor((Math.min(ay,by)-r)/P.my/EXPLORE_CELL),y1=Math.floor((Math.max(ay,by)+r)/P.my/EXPLORE_CELL),
      x0=Math.floor((Math.min(ax,bx)-r)/P.mx/EXPLORE_CELL),x1=Math.floor((Math.max(ax,bx)+r)/P.mx/EXPLORE_CELL);
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)(P.at.get(y*400000+x)||[]).forEach(function(id){
      const was=got.get(id)||0; if(was===7)return;
      const k=id*4, px=P.a[k+1]*P.mx,py=P.a[k]*P.my,qx=P.a[k+3]*P.mx,qy=P.a[k+2]*P.my, n=Math.hypot(qx-px,qy-py);
      if(n&&Math.abs((qx-px)*(bx-ax)+(qy-py)*(by-ay))<cos*n*L)return;
      const near=(u,v)=>exploreOff(u,v,ax,ay,bx,by)<=P.near;
      const now=was|(near(px,py)?1:0)|(near((px+qx)/2,(py+qy)/2)?2:0)|(near(qx,qy)?4:0);
      if(now!==was){got.set(id,now);if(now===7)out.push(id)}
    });
  }});
  return out;
}
/* The summits a track came to: the numbers of P.tops. */
function exploreTops(P,pts){
  const out=[];
  P.tops.forEach(function(q,i){
    const x=q.lon*P.mx,y=q.lat*P.my;
    for(let j=1;j<pts.length;j++){
      const ax=pts[j-1].lon*P.mx,ay=pts[j-1].lat*P.my,bx=pts[j].lon*P.mx,by=pts[j].lat*P.my;
      if(Math.abs(ay-y)>5000)continue;
      if(Math.hypot(bx-ax,by-ay)<=EXPLORE.gap&&exploreOff(x,y,ax,ay,bx,by)<=EXPLORE_TOP){out.push(i);return}
    }
  });
  return out;
}
/* ---------- what was counted so far ----------
   {v, n, ids: {track: sport, or '' for one outside the place}, hit: Map piece → number, tops: {track: [numbers]}, open: {sport: lines}, own}
   The number of a piece: three bits for each sport, how many of its tracks passed it (7 is seven or more). So
   tracks may come in any order, each is read once in its life, and years of them cost what the newest one costs. */
const EXPLORED=['run','bike','hike'];
const exploreNew=(P,v)=>({v:v,n:P.n,near:P.near,ids:{},hit:new Map(),tops:{},open:{run:[],bike:[],hike:[]},own:false,gain:{}});
function exploreAdd(K,P,row,pts){
  const s=EXPLORED.indexOf(row.k), b=P.box;
  if(s<0||!pts.some(p=>p.lon>=b[0]&&p.lon<=b[2]&&p.lat>=b[1]&&p.lat<=b[3])){K.ids[row.id]='';return K}
  /* What this track opened that no earlier one had: its metres and how many streets (lines of the file) they lie on.
     Tracks are added oldest first (data/map-store.js), so "new" means new on the day it was done. */
  const fresh={m:0,lines:new Set()};
  explorePass(P,pts).forEach(function(id){const was=K.hit.get(id)||0;if(!was){fresh.m+=P.m[id];fresh.lines.add(P.seg[id])}if((was>>3*s&7)<7)K.hit.set(id,was+(1<<3*s))});
  if(fresh.m)(K.gain||(K.gain={}))[row.id]={m:Math.round(fresh.m),n:fresh.lines.size,at:row.at||''};
  const tops=exploreTops(P,pts); if(tops.length)K.tops[row.id]=tops;
  exploreOpen([pts]).forEach(l=>K.open[row.k].push(l));
  K.ids[row.id]=row.k; if(!row.sample)K.own=true;
  return K;
}
/* How often a street was passed, for the strength of its line: 1 once, 2 now and then, 3 often. @source S330 */
const EXPLORE_OFTEN=[2,5];
/* What one choice of sport shows ('' is all of them): pieces → how often, the summits' numbers, the opened ground. */
function exploreSee(K,sport){
  const s=EXPLORED.indexOf(sport), passed=new Map(), tops={};
  K.hit.forEach((x,id)=>{const n=s<0?(x&7)+(x>>3&7)+(x>>6&7):x>>3*s&7;if(n)passed.set(id,n<EXPLORE_OFTEN[0]?1:n<EXPLORE_OFTEN[1]?2:3)});
  Object.keys(K.tops).forEach(id=>{if(s<0||K.ids[id]===sport)K.tops[id].forEach(i=>{tops[i]=1})});
  return{passed:passed,tops:Object.keys(tops).map(Number),open:s<0?[].concat(K.open.run,K.open.bike,K.open.hike):K.open[sport]};
}
/* passed: Map piece → how often → {m, all, share, units: [{n, m, all, share}]} */
function exploreSum(P,passed){
  const u=P.units.map(x=>({n:x.n,m:0,all:x.m})); passed.forEach((s,id)=>{u[P.unit[id]].m+=P.m[id]});
  u.forEach(x=>{x.share=x.all?x.m/x.all:0});
  const m=u.reduce((s,x)=>s+x.m,0), all=u.reduce((s,x)=>s+x.all,0);
  return{m:m,all:all,share:all?m/all:0,units:u};
}
/* The passed pieces as lines for the map, joined where one follows the other: [{s: how often, c: [[lon, lat]…]}] */
function exploreLines(P,passed){
  const out=[]; let last=-2,cur=null;
  [...passed.keys()].sort((a,b)=>a-b).forEach(function(id){
    const k=id*4, s=passed.get(id);
    if(id===last+1&&cur&&cur.s===s&&P.seg[id]===P.seg[last])cur.c.push([P.a[k+3],P.a[k+2]]);
    else out.push(cur={s:s,c:[[P.a[k+1],P.a[k]],[P.a[k+3],P.a[k+2]]]});
    last=id;
  });
  return out;
}
/* What is still to be passed: every other piece, as the same lines. */
function exploreRest(P,passed){const m=new Map();for(let i=0;i<P.seg.length;i++)if(!passed.has(i))m.set(i,0);return exploreLines(P,m)}
/* The ground the tracks opened, for the fog: every stretch once, however often it was run. A step is left out when both its
   ends fall in squares of 15 m that an earlier step joined. → [Float64Array x, y, x, y … in the map's own 0…1 square] */
function exploreOpen(tracks){
  const seen=new Set(), out=[], sq=(lat,lon)=>Math.round(lat*7400)*3000000+Math.round(lon*3700);
  const X=lon=>(lon+180)/360, Y=lat=>{const s=Math.sin(lat*Math.PI/180);return .5-Math.log((1+s)/(1-s))/(4*Math.PI)};
  tracks.forEach(function(pts){
    let run=[], a=pts[0], ka=a&&sq(a.lat,a.lon);
    const end=()=>{if(run.length>=4)out.push(Float64Array.from(run));run=[]};
    for(let i=1;i<pts.length;i++){
      const b=pts[i], kb=sq(b.lat,b.lon); if(kb===ka)continue;
      const key=ka<kb?ka+'|'+kb:kb+'|'+ka, far=locKm(a.lat,a.lon,b.lat,b.lon)*1000>EXPLORE.gap;
      if(far||seen.has(key))end();
      else{seen.add(key);if(!run.length)run.push(X(a.lon),Y(a.lat));run.push(X(b.lon),Y(b.lat));if(run.length>=128){const x=run.slice(-2);end();run=x}}
      a=b;ka=kb;
    }
    end();
  });
  return out;
}
/* What to show first: the passed ground with as much again round it, inside the place; the whole place while nothing is passed. */
function exploreBox(P,lines){
  if(!lines.length)return P.box;
  const xs=[],ys=[]; lines.forEach(l=>l.c.forEach(c=>{xs.push(c[0]);ys.push(c[1])})); xs.sort((a,b)=>a-b);ys.sort((a,b)=>a-b);
  const at=(l,f)=>l[Math.round((l.length-1)*f)], w=at(xs,.02),e=at(xs,.98),s=at(ys,.02),n=at(ys,.98), x=(e-w)*.18+.004,y=(n-s)*.18+.002;
  return[Math.max(P.box[0],w-x),Math.max(P.box[1],s-y),Math.min(P.box[2],e+x),Math.min(P.box[3],n+y)];
}
/* The district of the piece nearest a place, looked for within about 300 m; null when there is none. */
function exploreUnit(P,at){
  const y=Math.floor(at.lat/EXPLORE_CELL),x=Math.floor(at.lon/EXPLORE_CELL); let best=1e9,u=null;
  for(let a=-3;a<=3;a++)for(let b=-5;b<=5;b++)(P.at.get((y+a)*400000+x+b)||[]).forEach(function(id){
    const d=Math.hypot((P.a[id*4]-at.lat)*P.my,(P.a[id*4+1]-at.lon)*P.mx); if(d<best){best=d;u=P.unit[id]}
  });
  return u;
}
