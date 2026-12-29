/* OVERHUMAN — laying a route on the phone (Ivan, 29 Dec: «я не можу встановити старт фініш… не можу завчасно підготувати
   якийсь маршрут»). The way from A to B is worked out here, from the squares of roads, cycle paths and trails that
   scripts/maps/build_route_graph.py makes out of OpenStreetMap (through Overture). No place is sent anywhere: the phone
   fetches whole squares and searches them itself.

   routeGraph()                 an empty graph; routeGraphAdd(g, square) joins one square's file to it
   routePlan(g, a, b, profile)  {pts:[[lat,lon]], m, steps:[{at, dir, street}], ele} or null; a and b are [lat, lon];
                                ele is the height of each point in whole metres, null where the squares carry no heights
                                (the climb is counted where the route is kept, by routeSums in domain/routes.js)
   routeTurnAt(route, done)     the next step after `done` metres along the route: {dir, m, street} or null
   routeMetres(pts)             the length of a line, in metres

   A node is known by its place (1e-5 degrees), so a way that crosses into the next square joins it there.
   Pure: no DOM, no network. */

/* What a metre of each kind of way costs a rider, against a metre of quiet street (1). A bicycle prefers cycle paths and
   quiet streets, pays for busy roads, and walks steps. Kinds in the order of build_route_graph.py's KINDS.
   @source S601 */
const ROUTE_COST={
  bike:{cycleway:.8,residential:1,living_street:1.1,unclassified:1.1,tertiary:1.2,secondary:1.5,primary:2,service:1.3,
    track:1.4,path:1.8,footway:2,pedestrian:1.6,steps:8,bridleway:2.5,unknown:1.5,unpaved:1.3},
  run:{cycleway:1.1,residential:1,living_street:1,unclassified:1.1,tertiary:1.3,secondary:1.6,primary:2,service:1.2,
    track:1,path:1,footway:1,pedestrian:1,steps:1.5,bridleway:1.1,unknown:1.3,unpaved:1}
};
/* A start or a finish further than this from any way is not on the map we have. @source S601 */
const ROUTE_SNAP_M=400;
/* A turn is told when the way bends more than this many degrees, or the street's name changes. @source S601 */
const ROUTE_TURN_DEG=35;
/* A bend of this many degrees is a turn even without a new name; turns closer than ROUTE_TURN_JOIN metres are one. @source S601 */
const ROUTE_TURN_SHARP=60, ROUTE_TURN_JOIN=30;
const ROUTE_KINDS=['cycleway','residential','living_street','unclassified','tertiary','secondary','primary','service','track',
  'path','footway','pedestrian','steps','bridleway','unknown'];

function routeMetres(pts){
  let m=0;
  for(let i=1;i<pts.length;i++)m+=routeDist(pts[i-1],pts[i]);
  return m;
}
function routeDist(a,b){
  const k=Math.PI/180, dl=(b[0]-a[0])*k, dn=(b[1]-a[1])*k, c=Math.cos((a[0]+b[0])/2*k);
  return 6371000*Math.sqrt(dl*dl+dn*dn*c*c);
}
function routeBearing(a,b){
  const c=Math.cos((a[0]+b[0])/2*Math.PI/180);
  return Math.atan2((b[1]-a[1])*c,b[0]-a[0])*180/Math.PI;
}

function routeGraph(){return{id:{},pt:[],adj:[]}}
/* One square's file into the graph. Returns the graph. */
function routeGraphAdd(g,sq){
  if(!sq||!sq.n||!sq.e)return g;
  const local=[], H=Array.isArray(sq.h)&&sq.h.length*2===sq.n.length?sq.h:null; let y=0,x=0,h=0;
  if(!g.ht)g.ht=[];
  for(let i=0;i<sq.n.length;i+=2){
    y+=sq.n[i]; x+=sq.n[i+1]; if(H)h+=H[i/2];
    const key=y+','+x;
    let id=g.id[key];
    if(id===undefined){id=g.pt.length;g.id[key]=id;g.pt.push([y/1e5,x/1e5]);g.adj.push([])}
    if(H&&g.ht[id]==null)g.ht[id]=h;
    local.push(id);
  }
  sq.e.forEach(function(e){
    const a=local[e[0]], b=local[e[1]]; if(a===undefined||b===undefined)return;
    const A=g.pt[a], line=[A];
    for(let i=6;i+1<e.length;i+=2)line.push([A[0]+e[i]/1e5,A[1]+e[i+1]/1e5]);
    line.push(g.pt[b]);
    const w={kind:ROUTE_KINDS[e[2]]||'unknown',surf:e[3],name:e[4]>=0?sq.names[e[4]]:'',m:routeMetres(line),line:line};
    if(e[5]!==2)g.adj[a].push({to:b,w:w,rev:false});
    if(e[5]!==1)g.adj[b].push({to:a,w:w,rev:true});
  });
  return g;
}

function routeNearest(g,p){
  let best=-1,bd=Infinity;
  for(let i=0;i<g.pt.length;i++){
    if(!g.adj[i].length)continue;
    const d=routeDist(p,g.pt[i]); if(d<bd){bd=d;best=i}
  }
  return bd<=ROUTE_SNAP_M?best:-1;
}

/* A* on the cost of each way; the guess is the straight distance at the cheapest cost of the profile. */
function routePlan(g,a,b,profile){
  const C=ROUTE_COST[profile]||ROUTE_COST.bike;
  const s=routeNearest(g,a), t=routeNearest(g,b); if(s<0||t<0)return null;
  const low=Math.min.apply(null,Object.keys(C).map(k=>C[k]));
  const dist=new Map([[s,0]]), from=new Map(), heap=[[routeDist(g.pt[s],g.pt[t])*low,s]], shut=new Set();
  const push=it=>{heap.push(it);let i=heap.length-1;while(i>0){const p=(i-1)>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p}};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let i=0;for(;;){const l=2*i+1,r=l+1;let m=i;
    if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m}}return top};
  while(heap.length){
    const u=pop()[1]; if(u===t)break; if(shut.has(u))continue; shut.add(u);
    const du=dist.get(u);
    g.adj[u].forEach(function(x){
      const w=x.w, c=w.m*(C[w.kind]||C.unknown)*(w.surf===1?C.unpaved:1), d=du+c;
      if(d<(dist.has(x.to)?dist.get(x.to):Infinity)){dist.set(x.to,d);from.set(x.to,{u:u,x:x});push([d+routeDist(g.pt[x.to],g.pt[t])*low,x.to])}
    });
  }
  if(!dist.has(t))return null;
  const legs=[]; for(let v=t;v!==s;v=from.get(v).u)legs.unshift(from.get(v).x);
  const pts=[g.pt[s]], at=[], H=g.ht||[], ele=[H[s]==null?null:H[s]];
  let v=s;
  legs.forEach(function(x){
    const line=x.rev?x.w.line.slice().reverse():x.w.line, ha=H[v], hb=H[x.to], all=routeMetres(line);
    at.push({i:pts.length-1,name:x.w.name});
    let done=0;
    for(let i=1;i<line.length;i++){
      done+=routeDist(line[i-1],line[i]); pts.push(line[i]);
      /* between two joins the height goes in proportion along the way */
      ele.push(ha==null||hb==null?null:i===line.length-1?hb:ha+(hb-ha)*(all?done/all:1));
    }
    v=x.to;
  });
  const hasH=ele.every(e=>e!=null);
  return{pts:pts,m:routeMetres(pts),steps:routeSteps(pts,at),ele:hasH?ele.map(e=>Math.round(e)):null};
}

/* Where to turn: at the joins of ways, when the bend is sharp or the name changes. dir: left, right, slight-left,
   slight-right, sharp-left, sharp-right, straight (a new name only), arrive. */
function routeSteps(pts,at){
  const steps=[], acc=[0];
  for(let i=1;i<pts.length;i++)acc.push(acc[i-1]+routeDist(pts[i-1],pts[i]));
  let prev=at.length?at[0].name:'';
  const look=(i,dir)=>{let j=i;while(j+dir>=0&&j+dir<pts.length&&Math.abs(acc[j]-acc[i])<20)j+=dir;return j};
  for(let k=1;k<at.length;k++){
    const i=at[k].i, name=at[k].name;
    if(at[k-1].name)prev=at[k-1].name;
    const b0=routeBearing(pts[look(i,-1)],pts[i]), b1=routeBearing(pts[i],pts[look(i,1)]);
    const turn=((b1-b0+540)%360)-180, abs=Math.abs(turn);
    const named=name&&name!==prev;
    /* A bend of the same street, or a slight one onto a way with no name (a crossing, a pavement), is not a turn. */
    if(!named&&abs<ROUTE_TURN_SHARP)continue;
    const side=turn>0?'right':'left';
    const dir=abs<ROUTE_TURN_DEG?'straight':abs<ROUTE_TURN_SHARP?'slight-'+side:abs<135?side:'sharp-'+side;
    const last=steps[steps.length-1], here={at:Math.round(acc[i]),dir:dir,street:name||(last&&acc[i]-last.at<ROUTE_TURN_JOIN?last.street:''),abs:abs};
    /* Two bends close together are one turn: the sharper one says where, the later name is the street. */
    if(last&&acc[i]-last.at<ROUTE_TURN_JOIN){if(abs>=last.abs){last.dir=dir;last.abs=abs}if(name&&!last.street)last.street=name;continue}
    steps.push(here);
  }
  steps.push({at:Math.round(acc[acc.length-1]),dir:'arrive',street:'',abs:0});
  return steps.map(x=>({at:x.at,dir:x.dir,street:x.street}));
}

function routeTurnAt(route,done){
  if(!route||!route.steps)return null;
  const s=route.steps.find(x=>x.at>done); if(!s)return null;
  return{dir:s.dir,m:Math.max(0,Math.round(s.at-done)),street:s.street};
}
