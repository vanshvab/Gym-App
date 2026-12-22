/* OVERHUMAN — routes of the map file: grade, time, order, the way along one, and what is kept of them
   (domain/routes.js, data/sync.js). The rows are real: test/fixtures/maps, OpenStreetMap (ODbL). Expected values are worked
   out by hand from the published formulas.

     node test/trails.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function near(a,b,d,m){if(!(Math.abs(a-b)<=d))throw new Error((m||'')+' got '+a+' want '+b+' ±'+d)}
let NOW=Date.UTC(2026,11,22,9);
class Clock extends Date{constructor(...a){a.length?super(...a):super(NOW)} static now(){return NOW}}
function phone(){
  const mem={}, ctx={console,Math,Date:Clock,JSON,Object,Array,String,Number,parseFloat,parseInt,isNaN,isFinite,RegExp,Promise,Intl,Blob,Response,Uint8Array,btoa,atob,
    setTimeout:()=>0,clearTimeout(){},fetch:()=>Promise.reject(),localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},
    document:{addEventListener(){},visibilityState:'visible',querySelector:()=>null},window:{addEventListener(){}},location:{hash:'',pathname:'/',search:''},history:{replaceState(){}},
    render(){},toast(){},tr:s=>s,esc:s=>String(s),$:()=>null,sheet(){},closeSheet(){},LOC:()=>'en-GB'};
  vm.createContext(ctx);
  vm.runInContext(['core/dates.js','core/store.js','core/private.js','data/api.js','data/sync.js','data/tz-country.js','domain/geo.js','domain/imports.js','domain/import-tracks.js','domain/routes.js']
    .map(f=>fs.readFileSync(path.join(ROOT,'public/js',f),'utf8')).join('\n;\n')+
    '\n;globalThis.X={get ST(){return ST},set ST(v){ST=v},routeUnpack,routePack,routeOf,routeGrade,routeTime,routeIs,routeKnown,routeNear,routeTwins,routeSame,routeCells,routeWay,gpxRoutes,routeGpx,trailSet,trailOf,trailList,routeCan,syncMerge,syncKeepDecisions,CL}',ctx);
  return ctx.X;
}
const X=phone(), ROW=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/maps/routes/osm/8_122.json'),'utf8')).rows[0];

t('Besseggen out of the map file: a line of points with heights, its own length and climb kept',()=>{
  const r=X.routeUnpack(ROW,'© OpenStreetMap contributors');
  is([r.km,r.up,r.top,r.kind,r.by],[14.12,1041,1741,'hike','© OpenStreetMap contributors']);
  near(Math.max(...r.pts.map(p=>p.alt)),1741,15,'the line carries the top');
  near(r.pts[0].lat,61.494,.003); near(r.pts[r.pts.length-1].lon,8.634,.004);
});
t('without its credit it is no route',()=>is(X.routeUnpack(ROW,''),null));
t('walking time by DIN 33466: the longer time and half the shorter',()=>{
  /* 12 km: 3 h; 600 m up 2 h + 500 m down 1 h = 3 h → 3 + 1.5 = 4.5 h.  4 km: 1 h; 900 up 3 h → 3.5 h */
  is([X.routeTime({k:'hike',km:12,up:600,down:500}),X.routeTime({k:'hike',km:4,up:900,down:0})],[270,210]);
  is([X.routeTime({k:'bike',km:12,up:600,down:500}),X.routeTime({k:'hike',km:12,up:null})],[null,null],'no time without a rule for it');
  near(X.routeTime(ROW),441,2,'Besseggen: 14.12/4 = 3.53 h; 1041/300 + 1048/500 = 5.566 h; 5.566 + 1.765 = 7.33 h');
});
t('difficulty: the source\'s own grade first, else an estimate, and none for a ride',()=>{
  is(X.routeGrade({k:'hike',km:5,up:900,g:{no:'red'}}),{by:'no',v:'red'});
  is(X.routeGrade({k:'hike',km:5,up:900,g:{sac:'alpine_hiking'}}),{by:'sac',v:'alpine_hiking'});
  /* 8.04672 km = 5 miles; 304.8 m = 1000 ft: root of 10 000 = 100, the lower bound of the third word */
  is(X.routeGrade({k:'hike',km:8.0468,up:304.81}),{by:'est',v:2}); is(X.routeGrade({k:'hike',km:8.04,up:304.6}),{by:'est',v:1});
  is(X.routeGrade({k:'hike',km:2,up:20}),{by:'est',v:0}); is(X.routeGrade({k:'bike',km:8,up:300}),null);
});
t('Run shows a signed walk only where a run suits it',()=>{
  const w={k:'hike',km:9,up:120,easy:.9};
  is([X.routeIs(w,'run'),X.routeIs({...w,easy:.5},'run'),X.routeIs({...w,up:300},'run'),X.routeIs({...w,km:30},'run'),X.routeIs(ROW,'run'),X.routeIs({k:'bike',km:9},'run')],[true,false,false,false,false,false]);
});
t('near you: known first, then near; nothing past 40 km',()=>{
  const at=(id,lat,o)=>Object.assign({id,k:'hike',n:id,km:5+lat%1,up:100,p:[Math.round(lat*1e5),1000000,900,0]},o);
  const rows=[at('close',60.01),at('known',60.1,{f:['Top',20]}),at('national',60.15,{lvl:3}),at('gone',61),at('Rittet 2016',60.02,{lvl:3,n:'Rittet 2016'})];
  is(X.routeNear(rows,{lat:60,lon:10},{kind:'hike'}).map(x=>x.o.id),['known','national','close','Rittet 2016'],'the course of a past race is last');
  is(X.routeNear(rows,{lat:60,lon:10},{kind:'hike',up:[500,1000]}),[]);
});
t('one path drawn by both sources is shown once, the graded one, also when drawn backwards',()=>{
  const a={id:'osm:1',k:'hike',n:'A',km:10,p:[6000000,1000000,9000,0]}, b={id:'kv:1',k:'hike',n:'A',km:10.4,g:{no:'red'},p:[6009000,1000100,-9000,0]};
  is(X.routeTwins([a,b]).map(o=>o.id),['kv:1']); is(X.routeTwins([a,{...b,km:12}]).length,2);
});
t('one name in the search: two drawings of one path are one row, other pieces of the coast keep their own place',()=>{
  const rows=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/maps/routes/names.json'),'utf8')).rows.map(r=>({id:r[0],n:r[1],k:r[2],km:r[4],lon:r[10],lat:r[11],at:r[13]})), out=X.routeSame(rows);
  is(rows.filter(r=>r.n==='Blekslirunden').length,2); is(out.filter(r=>r.n==='Blekslirunden').length,1);
  const coast=out.filter(r=>/Kyststi/.test(r.n)).map(r=>r.at); is(coast.length,3); is(new Set(coast).size,3,'each has a place of its own'); is(coast.every(Boolean),true);
});
t('the server is asked for whole squares, never for a place',()=>{
  const c=X.routeCells({lat:61.4940,lon:8.8110});
  is(c.includes('8_122'),true); is(c.every(x=>/^-?\d+_-?\d+$/.test(x)),true); is(X.routeCells({lat:61.4943,lon:8.8117}),c,'a step away asks the same');
});
t('off the route after three readings in a row, back on with one',()=>{
  const pts=X.routeUnpack(ROW,'x').pts, a=pts[Math.floor(pts.length/2)], M=1/111195, on={lat:a.lat,lon:a.lon,acc:5}, off={lat:a.lat+90*M,lon:a.lon,acc:5};
  let s=X.routeWay(pts,on,null); is(s.lost,false); near(s.off,0,1);
  s=X.routeWay(pts,off,s); s=X.routeWay(pts,off,s); is(s.lost,false,'two are not enough'); s=X.routeWay(pts,off,s); is(s.lost,true);
  s=X.routeWay(pts,on,s); is([s.lost,s.n],[false,0]);
  let v=null; for(let i=0;i<5;i++)v=X.routeWay(pts,{...off,acc:60},v); is(v.lost,false,'a phone unsure by 60 m says nothing at 90 m');
});
t('a GPX file: a track, a planned route, and what the app itself writes',()=>{
  is(X.gpxRoutes('<gpx><rte><name>Plan</name><rtept lat="60" lon="10"/><rtept lat="60.01" lon="10"><ele>12</ele></rtept></rte></gpx>'),[{name:'Plan',pts:[{lat:60,lon:10,alt:null},{lat:60.01,lon:10,alt:12}]}]);
  const r=X.routeUnpack(ROW,'© OpenStreetMap contributors'), g=X.gpxRoutes(X.routeGpx(r))[0];
  is([g.name,g.pts.length],[ROW.n,r.pts.length]);
  const own=X.routePack(X.routeOf({src:'own',ext:'own:a',kind:'hike',name:g.name,pts:g.pts})); near(own.km,14.12,.3); near(own.up,1041,90);
  is([X.gpxRoutes('no'),X.gpxRoutes('<gpx></gpx>')],[[],[]]);
});
t('a heart on one phone and a "done" on the other are both kept; the later answer to one question wins',()=>{
  const A=phone(),B=phone(), row={n:'A',k:'hike',km:5,up:10,c:'8_122'};
  A.trailSet('osm:1',{fav:true},row); const base=JSON.stringify(A.ST); B.ST=JSON.parse(base);
  NOW+=1000; A.trailSet('osm:1',{done:'2026-12-22'},row); NOW+=1000; B.trailSet('osm:1',{fav:false},row);
  for(const [x,y] of [[A,B],[B,A]]){
    /* as the app does it (data/sync.js): merge, then the newer decision of this device is kept */
    const c=o=>JSON.parse(JSON.stringify(o)); x.CL().rev=1; const m=x.syncKeepDecisions(x.syncMerge(c(y.ST),c(x.ST)),c(x.ST)), P=phone(); P.ST=m;
    is(P.trailOf('osm:1'),{fav:false,done:'2026-12-22',own:false}); is(P.trailList('done').map(r=>[r.id,r.n,r.c]),[['osm:1','A','8_122']]); is(P.trailList('fav'),[]);
  }
});
t('what a plan may hold back is asked in one place, and is open now',()=>is(['offline','guide','length','gpx'].map(X.routeCan),[true,true,true,false]));
console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
