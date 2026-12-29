/* Laying a route on the phone (domain/route-plan.js; Ivan, 29 Dec: «не можу завчасно підготувати якийсь маршрут»).

   The rules are tried on small graphs worked out by hand (on a line due north 0.0001° is 11.1195 m, from the Earth's mean
   radius 6,371 km); the whole is tried on the real streets of Oslo around Grünerløkka and Majorstuen, cut out of the
   Overture release 2026-12-16.0 by scripts/maps/build_route_graph.py (test/fixtures/route-oslo.json.gz, © OpenStreetMap
   contributors, ODbL).

     node test/route-plan.test.js                                                                */
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib');
const ctx={console,Math,JSON,Object,Array,Map,Set,Infinity,String,Number};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','public','js','domain','route-plan.js'),'utf8')+
  '\n;globalThis.R={routeGraph,routeGraphAdd,routePlan,routeTurnAt,routeMetres,ROUTE_KINDS};',ctx);
const R=ctx.R;
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const near=(a,b,d,m)=>{if(Math.abs(a-b)>d)throw new Error((m||'')+' got '+a+' want '+b+' ± '+d)};
const K=k=>R.ROUTE_KINDS.indexOf(k);

/* A square file from points in 1e-5 degrees and edges [a, b, kind, surface, name, one]. */
function sq(points,edges,names){
  const n=[];let y=0,x=0;points.forEach(p=>{n.push(p[0]-y,p[1]-x);y=p[0];x=p[1]});
  return{v:1,sq:'t',names:names||[],n:n,e:edges};
}
const plan=(file,a,b,p)=>R.routePlan(R.routeGraphAdd(R.routeGraph(),file),a,b,p);

t('A metre is measured as on the Earth: 0.0001° north is 11.12 m',()=>near(R.routeMetres([[60,10],[60.0001,10]]),11.1195,0.001));

/* A box 1 km wide: the north side is a cycle path, the south a main road 20 % shorter (a straight line under the arc). */
const BOX=sq([[6000000,1000000],[6000000,1002000],[6000400,1001000],[5999900,1001000]],
  [[0,2,K('cycleway'),0,-1,0],[2,1,K('cycleway'),0,-1,0],[0,3,K('primary'),0,-1,0],[3,1,K('primary'),0,-1,0]]);
t('A bicycle takes the cycle path over a shorter main road',()=>{
  const r=plan(BOX,[60,10],[60,10.02],'bike'); ok(r,'no route');
  ok(r.pts.some(p=>p[0]>60.003),'went by the road');
});
/* The same box with a footway in the south: a runner takes it, a rider keeps to the cycle path. */
const FOOT=sq([[6000000,1000000],[6000000,1002000],[6000400,1001000],[5999900,1001000]],
  [[0,2,K('cycleway'),0,-1,0],[2,1,K('cycleway'),0,-1,0],[0,3,K('footway'),0,-1,0],[3,1,K('footway'),0,-1,0]]);
t('A runner takes the shorter footway, a rider the cycle path',()=>{
  ok(plan(FOOT,[60,10],[60,10.02],'bike').pts.some(p=>p[0]>60.003),'rider on the footway');
  const r=plan(FOOT,[60,10],[60,10.02],'run'); ok(r);
  ok(r.pts.every(p=>p[0]<=60.0001),'took the longer arc');
});
t('A one-way street is not ridden against its direction',()=>{
  /* a short street a -> b only, and a long way round */
  const f=sq([[6000000,1000000],[6000000,1001000],[6000500,1000500]],
    [[0,1,K('residential'),0,-1,1],[1,2,K('residential'),0,-1,0],[2,0,K('residential'),0,-1,0]]);
  const fwd=plan(f,[60,10],[60,10.01],'bike'), back=plan(f,[60,10.01],[60,10],'bike');
  near(fwd.m,557.5,2,'with the street');           // 0.01° east at 60°N: 1111.95 * cos 60° ≈ 556 m
  ok(back.m>1000,'against the street: '+back.m);
});
t('A right angle onto a named street is "right", and the route ends with "arrive"',()=>{
  /* north 200 m on Aveien, then east 200 m on Bveien */
  const f=sq([[6000000,1000000],[6000180,1000000],[6000180,1000360]],
    [[0,1,K('residential'),0,0,0],[1,2,K('residential'),0,1,0]],['Aveien','Bveien']);
  const r=plan(f,[60,10],[60.0018,10.0036],'bike');
  ok(r.steps.length===2,JSON.stringify(r.steps));
  ok(r.steps[0].dir==='right'&&r.steps[0].street==='Bveien',JSON.stringify(r.steps[0]));
  near(r.steps[0].at,200,1); ok(r.steps[1].dir==='arrive');
  const n=R.routeTurnAt(r,150); ok(n.dir==='right'&&n.street==='Bveien'); near(n.m,50,1);
  ok(R.routeTurnAt(r,r.m+1)===null);
});
t('A start far from any way is not on the map',()=>ok(plan(BOX,[60.05,10],[60,10.02],'bike')===null));

const OSLO=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures','route-oslo.json.gz'))));
t('Oslo: Birkelunden to Vigelandsparken by bicycle',()=>{
  const a=[59.9265,10.7600], b=[59.9270,10.7006], r=plan(OSLO,a,b,'bike'); ok(r,'no route');
  const crow=R.routeMetres([a,b]);                    // 3.32 km as the crow flies
  ok(r.m>crow&&r.m<crow*1.5,'length '+Math.round(r.m)+' against '+Math.round(crow));
  ok(r.steps.some(s=>s.street==='Waldemar Thranes gate'),'the way west along Waldemar Thranes gate');
  ok(r.steps[r.steps.length-1].dir==='arrive');
  ok(r.steps.every((s,i)=>!i||s.at>=r.steps[i-1].at),'steps in order');
});
t('Oslo: the same trip on foot is not longer than by bicycle',()=>{
  const a=[59.9265,10.7600], b=[59.9270,10.7006];
  ok(plan(OSLO,a,b,'run').m<=plan(OSLO,a,b,'bike').m+1);
});


/* Heights (scripts/maps/add_heights.py): "h" is each node's height in whole metres, as a difference from the node before. */
t('heights: a way from 10 m to 60 m with a point halfway stands at 35 m at the point between',()=>{
  // three nodes due north, 0.001° apart (111.2 m); the edge a-b has one point exactly halfway, b-c none
  const f=sq([[6000000,1000000],[6000100,1000000],[6000200,1000000]],[[0,1,K('residential'),0,-1,0,50,0],[1,2,K('residential'),0,-1,0]]);
  f.h=[10,50,0];   // 10, 60, 60
  const r=plan(f,[60,10],[60.002,10],'bike');
  ok(r&&r.ele,'no heights'); ok(JSON.stringify(r.ele)==='[10,35,60,60]',JSON.stringify(r.ele));
});
t('heights: a square without them gives a route without a profile, never zeros',()=>{
  const f=sq([[6000000,1000000],[6000100,1000000]],[[0,1,K('residential'),0,-1,0]]);
  const r=plan(f,[60,10],[60.001,10],'bike'); ok(r&&r.ele===null,'made up heights');
});
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
