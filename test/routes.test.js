/* OVERHUMAN — a route's length, climb, profile, drawing and watch file (domain/routes.js, ui/route-map.js)
   Expected values worked out by hand: 0.01 degree of a meridian is 6371.0088 km x pi / 18000 = 1.11195 km.

     node test/routes.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function near(a,b,d,m){if(!(Math.abs(a-b)<=d))throw new Error((m||'')+' got '+a+' want '+b+' ±'+d)}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const ctx={console,Math,JSON,Object,Array,String,Number,isFinite,isNaN,parseFloat,Intl,
  esc:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')};
vm.createContext(ctx);
for(const f of ['public/js/core/lang.js','public/js/data/strings/route.js','public/js/domain/geo.js','public/js/domain/routes.js','public/js/ui/route-map.js'])
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'),ctx,{filename:f});
ctx.setLang?ctx.setLang('en'):vm.runInContext("LANG_FORCE='en'",ctx);
const {routeOf,routeSums,routeProfile,routeGpx,routeView,routeScale,routeMap,routeHeights}=ctx;
const D=6371.0088*Math.PI/18000;
const line=a=>a.map((alt,i)=>({lat:60+i*.01,lon:10,alt:alt}));

t('length, and climb without the wavering of the height',()=>{
  const s=routeSums(line([100,103,98,110,104,104.9,120]));     // up 98→110 and 104→120, down 103→98 and 110→104
  near(s.km,6*D,1e-6); is([s.up,s.down,s.top,s.low],[28,11,120,98]);
});
t('a route with no heights says none, not zero',()=>{
  const r=routeOf({src:'own',pts:[{lat:60,lon:10},{lat:60.01,lon:10}]});
  is([r.up,r.down,r.top,r.low,routeProfile(r.pts,5),routeHeights({route:r})],[null,null,null,null,[],'']);
});
t('heights at even distances, whatever the spacing of the points',()=>{
  const p=[{lat:60,lon:10,alt:0},{lat:60.01,lon:10,alt:50},{lat:60.02,lon:10,alt:100},{lat:60.04,lon:10,alt:0}];
  const q=routeProfile(p,5); q.map(x=>x.alt).forEach((a,i)=>near(a,[0,50,100,50,0][i],1e-6,'point '+i)); near(q[4].km,4*D,1e-6);
});
t('somebody else\'s route without its credit is no route',()=>{
  const pts=line([1,2]);
  is([routeOf({src:'osm',pts}),routeOf({src:'own',pts:pts.slice(0,1)}),!!routeOf({src:'osm',by:'© OpenStreetMap contributors',pts}),!!routeOf({src:'own',pts})],[null,null,true,true]);
});
t('the credit stands on the map and in the watch file',()=>{
  const r=routeOf({src:'osm',by:'© OpenStreetMap contributors',name:'A',pts:line([1,2])});
  ok(routeMap({route:r}).includes('© OpenStreetMap contributors')); ok(routeGpx(r).includes('© OpenStreetMap contributors'));
});
t('the watch file holds every point of a real walk, in order, and no times',()=>{
  const d=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','summits','zbevnica.json'),'utf8'));
  const r=routeOf({src:'own',name:'Up & <down>',pts:d.pts.map(p=>({lat:p[0],lon:p[1],alt:p[2]}))}), x=routeGpx(r);
  const got=[...x.matchAll(/<trkpt lat="([^"]+)" lon="([^"]+)"><ele>([^<]+)<\/ele><\/trkpt>/g)].map(m=>[+m[1],+m[2],+m[3]]);
  is(got.length,871); got.forEach((g,i)=>{near(g[0],d.pts[i][0],6e-7);near(g[1],d.pts[i][1],6e-7);near(g[2],d.pts[i][2],.06)});
  ok(x.includes('Up &amp; &lt;down&gt;')&&!/<time>/.test(x)); near(r.km,27.61,.01);      // 27.61: the Python sum over the file
});
t('at 60 degrees north a kilometre east is as long on the map as a kilometre north',()=>{
  const v=routeView([{lat:59.99,lon:9.98},{lat:60.01,lon:10.02}],300,300,0), o=v.at({lat:60,lon:10}), n=v.at({lat:60.01,lon:10}), e=v.at({lat:60,lon:10.02});
  near(o[1]-n[1],e[0]-o[0],.05); near(o[1]-n[1],D*v.pxKm,.01);     // cos 60° = 1/2
});
t('the scale is the longest round distance within a third of the width',()=>{
  is([routeScale(10,358),routeScale(200,358),routeScale(3,300)],[10,.5,20]);
});
const up=routeOf({src:'own',pts:[{lat:60,lon:10},{lat:60.02,lon:10.04}]}), texts=s=>[...s.matchAll(/<text class="rm-name" x="[^"]+" y="([^"]+)">(\w+)/g)].map(m=>[m[2],+m[1]]);
t('names of mountains on one spot stand above and under it; a third is left out, its mountain stays',()=>{
  const m={lat:60.01,lon:10.02,h:900}, s=routeMap({route:up,marks:['First','Second','Third'].map(n=>Object.assign({n:n},m))});      // the middle under the 22 px kept for names: y 22 + 218/2 = 131
  is([(s.match(/class="rm-top"/g)||[]).length,texts(s)],[3,[['First',105],['Second',151]]]);
});
t('a walk to a mountain at its northern end has the name over the mountain, clear of the line',()=>{
  const s=routeMap({route:up,marks:[{n:'Goal',lat:60.02,lon:10.04,h:900}]});      // its end is at y 22+34 = 56, the two lines need 38 over it
  is(texts(s),[['Goal',30]]);
});
t('a mountain at the very edge of the map keeps its name, under it',()=>{
  const lat=60.0254, y=routeView(up.pts,358,240,34,22).at({lat:lat,lon:10.03})[1]; ok(y>0&&y<38,'y '+y);
  const g=texts(routeMap({route:up,marks:[{n:'Goal',lat:lat,lon:10.03,h:900}]})); is(g.map(x=>x[0]),['Goal']); ok(g[0][1]>y,'over it');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
