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
    '\n;globalThis.X={get ST(){return ST},set ST(v){ST=v},routeUnpack,routePack,routeOf,routeGrade,routeTime,routeIs,routeKnown,routeNear,routeTwins,routeSame,routeCells,routeWay,routeAt,routeDays,routeLeft,routeHead,routeFresh,routeCut,routeRide,gpxRoutes,routeGpx,trailSet,trailOf,trailList,routeCan,syncMerge,syncKeepDecisions,CL}',ctx);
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
t('the line keeps every point of the source: no straight pieces that the trail does not have',()=>{
  /* read from Overture's own file, before our packing: 1,106 points on 14.12 km, the longest straight piece 153 m. One of the
     points, which a line thinned to 6 m passed at 6.1 m, is on ours */
  const pts=X.routeUnpack(ROW,'x').pts; let long=0; for(let i=1;i<pts.length;i++)long=Math.max(long,Math.hypot((pts[i].lat-pts[i-1].lat)*111195,(pts[i].lon-pts[i-1].lon)*111195*Math.cos(61.5*Math.PI/180)));
  near(pts.length,1106,12); near(long,153,2); near(X.routeAt(pts,{lat:61.5072457,lon:8.8052094},null).off,0,.7);
});
t('more than ten hours on foot is several days; ten is not, and a ride has no such time',()=>{
  /* 60.67 km: 15.2 h, and 2 955 m up take 9.9 h more by themselves. 40 km flat: 10 h; 41 km: 10.25 h */
  is([X.routeDays({k:'hike',km:60.67,up:2955,down:2890}),X.routeDays(ROW),X.routeDays({k:'hike',km:40,up:0,down:0}),X.routeDays({k:'hike',km:41,up:0,down:0}),X.routeDays({k:'bike',km:120,up:900,down:900})],[true,false,false,true,false]);
});
t('what is left: the way, the climb still ahead and not the one behind, and the time for just that',()=>{
  const o={k:'hike',km:2,up:100,down:100,h:[0,50,100,50,0]};
  let l=X.routeLeft(o,.5); is([l.km,l.up,l.down],[1,0,100]); near(l.min,21,1,'1 km .25 h, 100 m down .2 h: .25 + .1');
  l=X.routeLeft(o,.25); is([l.km,l.up,l.down],[1.5,50,100]); near(l.min,33.5,1,'.375 h + half of (50/300 + 100/500) h');
  is(X.routeLeft({...o,up:120},.25).up,60,'shared out of the row\'s own climb'); is([X.routeLeft(o,0).up,X.routeLeft(o,1).km,X.routeLeft(o,1).up],[100,0,0]);
  is(X.routeLeft({...o,k:'bike'},.5).min,null,'the rule is for walking'); is(X.routeLeft({k:'hike',km:4,up:null,h:[]},.5),{km:2,up:null,down:null,min:null});
});
/* a straight trail, 2 km due north; metres along it and beside it, in degrees by hand: 111 195 m a degree */
const DEG=1/111195, LON=DEG/Math.cos(60*Math.PI/180), PATH=[0,500,1000,1500,2000].map(m=>({lat:60+m*DEG,lon:10})), FIX=(along,off,acc)=>({lat:60+along*DEG,lon:10+off*LON,acc:acc});
t('a ferry is not ridden: left, done and the length are without it, the climb after it is kept',()=>{
  /* a line of 10 km: 4 on the road, 2 on a boat, 4 on the road with 100 m up in the last 2.5 km */
  const o={k:'bike',km:8,boat:[[4,6]],up:100,down:0,h:[0,0,0,0,100]};
  is([0,.2,.5,.6,.8,1].map(s=>+X.routeLeft(o,s).km.toFixed(6)),[8,6,4,4,2,0],'the boat itself brings nobody nearer'); is(X.routeLeft(o,.5).up,100);
  is([[0,4],[3,7],[4,6],[0,10]].map(w=>+X.routeRide(o,w[0],w[1],10).toFixed(6)),[4,2,0,8]); near(X.routeRide(o,0,10.1,10.1),8,1e-9,'the drawn line may be a little longer than the row says');
  is(X.routeUnpack(Object.assign({},ROW,{boat:[[4,6]]}),'x').boat,[[4,6]]);
});
t('a walk: on the trail, off it, a bad signal, back. The alarm comes only from positions that can tell',()=>{
  let s=null; const go=(...f)=>{s=X.routeWay(PATH,FIX(...f),s);return[s.lost,s.weak]};
  is(go(0,2,6),[false,false]); is(go(300,-8,8),[false,false]); near(s.km,.3,.005);
  is(go(400,130,120),[false,true],'130 m aside, but the phone may be wrong by 120'); is(go(400,300,200),[false,true]); is(go(400,300,200),[false,true]); is(go(400,300,200),[false,true],'however often'); near(s.km,.3,.005,'and moves nothing');
  is(go(420,70,40),[false,false],'70 m with ±40 m: may still be the trail');
  is(go(500,60,8),[false,false]); is(go(500,80,8),[false,false],'two readings'); is(go(510,95,8),[true,false],'the third'); near(s.off,95,1);
  is(go(520,30,90),[true,true],'a bad reading does not call the alarm off either'); near(s.off,95,1,'the last sure distance stays');
  is(go(900,3,7),[false,false],'back'); near(s.km,.9,.005); go(1000,0,7);
  /* 0–420 m seen on the trail, then a way round, then 900–1000 m */
  is(s.went.map(w=>w.map(x=>Math.round(x*100))),[[0,42],[90,100]]);
});
t('the passed part is cut out of the line where the person was, and nothing of the line is lost',()=>{
  const c=X.routeCut(PATH,[[.25,.75],[1.9,2.5]]), len=p=>Math.round((p[p.length-1].lat-p[0].lat)/DEG);
  is(c.map(x=>[x.went,len(x.pts)]),[[false,250],[true,500],[false,1150],[true,100]]); is(X.routeCut(PATH,[]).length,1); is(X.routeCut(PATH,[[0,1]]).map(x=>x.went),[true,false]);
});
t('the arrow: where the phone says, else where the steps lead; none when standing, unsure or not known',()=>{
  const f=(s,north,east,o)=>Object.assign({at:s*1000,lat:60+north*DEG,lon:10+east*LON,acc:5},o);
  is(X.routeHead([f(0,0,0,{speed:1.2,head:215})]),215); is(X.routeHead([f(0,0,0,{speed:.1,head:215})]),null,'standing'); is(X.routeHead([f(0,0,0)]),null,'one position has no way');
  near(X.routeHead([f(0,0,0),f(15,20,0)]),0,.5); near(X.routeHead([f(0,0,0),f(15,0,20)]),90,.5); near(X.routeHead([f(0,0,0),f(15,-15,-15,{speed:-1,head:-1})]),225,.5,'an iPhone that does not know says -1');
  is(X.routeHead([f(0,0,0),f(15,6,0)]),null,'6 m is less than both can be wrong'); is(X.routeHead([f(0,0,0,{acc:20}),f(15,30,0,{acc:20})]),null); is(X.routeHead([f(0,0,0),f(60,40,0)]),null,'a minute ago is another walk'); is(X.routeHead([f(0,0,0),f(15,90,0,{acc:80,speed:2,head:10})]),null);
});
t('a position 45 seconds old is not where the person is: at 4 km an hour that is 50 m',()=>is([X.routeFresh({at:1000},45000),X.routeFresh({at:1000},46000),X.routeFresh(null,0)],[true,false,false]));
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
