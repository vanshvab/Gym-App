/* OVERHUMAN — My map: what counts as passed (domain/explored.js), worked out by hand, and on real places and real files.
   Places: streets of Torshov in Oslo and trails round Besseggen (test/fixtures/maps/explore, OpenStreetMap and Overture ODbL,
   Kartverket CC BY 4.0). Files: test/fixtures/rides, written by real devices.

     node test/explored.test.js */
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib');
const JS=path.join(__dirname,'../public/js'), FX=path.join(__dirname,'fixtures');
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function near(a,b,d,m){if(!(Math.abs(a-b)<=d))throw new Error((m||'')+' got '+a+' want '+b+' ± '+d)}
const ctx={console}; vm.createContext(ctx);
vm.runInContext(['core/dates.js','domain/activities.js','domain/act-merge.js','domain/sport-map.js','domain/ble-session.js','domain/fit.js','domain/garmin.js','domain/imports.js','domain/import-tracks.js','domain/import-rides.js','domain/ride-trace.js','domain/snow-runs.js','domain/geo.js','domain/explored.js']
  .map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n')+
  '\n;globalThis.X={explorePlace,explorePass,exploreTops,exploreSum,exploreLines,exploreOpen,exploreSteps,exploreNew,exploreAdd,exploreSee,exploreUnit,exploreKeep,exploreOff,fitActivity,tcxActivity,gpxActivity,rideParcel,locKm}',ctx);
const X=ctx.X, read=f=>JSON.parse(fs.readFileSync(path.join(FX,f),'utf8'));
const open=p=>{let y=0,x=0;const o=[];for(let i=0;i<p.length;i+=2){y+=p[i];x+=p[i+1];o.push({lat:y/1e5,lon:x/1e5})}return o};
/* Two streets at 60° N, where a degree is 111 195 m north and 55 597 m east. North Street: 899 steps of 1e-5° north, 999.6 m,
   so 20 pieces of 49.98 m. East Street, in another district: 900 steps east, 500.4 m, 11 pieces of 45.5 m. */
const TOWN=X.explorePlace({id:'t',box:[9.99,59.98,10.03,60.02],units:[{n:'North'},{n:'East'}],s:[[0,6000000,1000000,899,0],[1,6000000,1000200,0,900]],p:[['Top',2100,6000500,1000000]]});
const north=(m,east)=>({lat:60+m/111195,lon:10+(east||0)/55597}), walk=(from,to,step,f)=>{const o=[];for(let m=from;m<=to;m+=step)o.push(f?f(m):north(m));return o};
const sum=pts=>X.exploreSum(TOWN,new Map(X.explorePass(TOWN,pts).map(i=>[i,'run'])));

t('the lengths: two streets, 999.6 and 500.4 m',()=>{is(TOWN.n,31);near(TOWN.units[0].m,999.6,.2);near(TOWN.units[1].m,500.4,.2)});
t('half of one street: ten of its twenty pieces, 499.8 of 1 500 m',()=>{
  /* walked to 500 m: the tenth piece ends at 499.8 m; the end of the eleventh, at 549.8, is 50 m away */
  const s=sum(walk(0,500,10)); near(s.m,499.8,.2); near(s.share,.3332,.0005); near(s.units[0].share,.5,.0005); is(s.units[1].m,0);
});
t('one pass and ten passes are the same share',()=>is(sum([].concat(...Array(10).fill(walk(0,500,10)))).m,sum(walk(0,500,10)).m));
t('19 m beside the street counts, 25 m does not',()=>{
  near(sum(walk(0,1000,10,m=>north(m,19))).units[0].share,1,1e-9); is(sum(walk(0,1000,10,m=>north(m,25))).units[0].m,0);
});
t('crossing a street opens none of it',()=>is(sum(walk(-100,100,10,m=>({lat:60+500/111195,lon:10+m/55597}))).units[0].m,0));
t('cutting across a street at 40° through the middle of a piece opens nothing, though its ends are 16 m away',()=>{
  const a=40*Math.PI/180; is(sum(walk(-150,150,10,s=>north(524.8+s*Math.cos(a),s*Math.sin(a)))).units[0].m,0);
});
t('a hole of 500 m in the recording is not a walk; the two ends of it still are',()=>{
  /* 0–100 m gives two pieces, 600–1000 m: the piece from 599.8 to the end, eight */
  near(sum(walk(0,100,10).concat(walk(600,1000,10))).units[0].m,10*49.98,.2);
});
t('a point a second, wobbling 1.5 m to each side at a walk, still counts as along the street',()=>{
  let i=0; near(sum(walk(0,1000,1.4,m=>north(m,i++%2?1.5:-1.5))).units[0].share,1,1e-9);
});
t('a summit counts from 95 m away and not from 105',()=>{
  const at=e=>X.exploreTops(TOWN,walk(300,800,10,m=>north(m,e))); is(at(95),[0]); is(at(105),[]);
});
t('the sports: each its own share, all of them together, the same whatever the order they came in',()=>{
  const a={id:'a',k:'run',at:'2026-05-01'},b={id:'b',k:'bike',at:'2026-04-01'}, A=walk(0,500,10), B=walk(0,1000,10);
  const see=list=>{const K=X.exploreNew(TOWN,1);list.forEach(([r,p])=>X.exploreAdd(K,TOWN,r,p));return['','run','bike','hike'].map(s=>{const q=X.exploreSee(K,s);return[q.passed.size,[...q.passed].filter(e=>e[1]===2).length]})};
  is(see([[a,A],[b,B]]),[[20,10],[10,0],[20,0],[0,0]]); is(see([[b,B],[a,A]]),see([[a,A],[b,B]]));
});
t('how often: once, now and then from 2, often from 5; one walk up and down a street is once',()=>{
  const K=X.exploreNew(TOWN,1), got=[]; for(let i=1;i<=20;i++){X.exploreAdd(K,TOWN,{id:'r'+i,k:i%2?'run':'hike',at:'2026-05-01'},walk(0,500,10).concat(walk(0,500,10).reverse()));got.push(X.exploreSee(K,'').passed.get(0))}
  is(got.slice(0,6),[1,2,2,2,3,3]); is(got[19],3); is(X.exploreSee(K,'bike').passed.size,0);
});
t('a track outside the place changes nothing, and is not read again',()=>{
  const K=X.exploreNew(TOWN,1); X.exploreAdd(K,TOWN,{id:'far',k:'run',at:'2026-05-01'},walk(9000,9500,10)); is([K.hit.size,K.ids],[0,{far:''}]);
});
/* A drawn line has a point only where it bends; a watch writes one all the way along. */
const metres=(a,b)=>X.locKm(a.lat,a.lon,b.lat,b.lon)*1000;
const along=(p,step)=>{const o=[];p.forEach((b,i)=>{if(i){const a=p[i-1],n=Math.ceil(metres(a,b)/step);for(let j=1;j<n;j++)o.push({lat:a.lat+(b.lat-a.lat)*j/n,lon:a.lon+(b.lon-a.lon)*j/n})}o.push(b)});return o};
t('Torshov: along one real street, that street is open and the ones across it are not',()=>{
  const d=read('maps/explore/oslo.json'), P=X.explorePlace(d); let best=0,at=0; const len=P.m.reduce((o,m,i)=>{o[P.seg[i]]=(o[P.seg[i]]||0)+m;return o},{});
  Object.keys(len).forEach(k=>{if(len[k]>best){best=len[k];at=+k}});
  const got=X.explorePass(P,along(open(d.s[at].slice(1)),10)), own=got.filter(i=>P.seg[i]===at).reduce((s,i)=>s+P.m[i],0), all=got.reduce((s,i)=>s+P.m[i],0);
  near(own,best,.01,'the street itself'); if(all>best*1.5)throw new Error('opened '+all+' m along '+best);
});
const RIDGE=read('maps/routes/osm/8_122.json').rows[0];
/* Mountains: a trail is drawn less exactly than a street, so it counts from 50 m (S333). The same North Street as a trail,
   and a second trail beside it, 60 m to the east. */
const FELL=X.explorePlace({id:'f',kind:'hills',box:[9.99,59.98,10.03,60.02],units:[{n:'Park'}],s:[[0,6000000,1000000,899,0],[0,6000000,1000108,899,0]]});
const fell=east=>{const got=X.explorePass(FELL,walk(0,1000,10,m=>north(m,east)));return[0,1].map(k=>got.filter(i=>FELL.seg[i]===k).length)};
t('a mountain trail counts from 45 m away and not from 55; a street on the same line still not from 25',()=>{
  is(fell(-45),[20,0]); is(fell(-55),[0,0]); is(sum(walk(0,1000,10,m=>north(m,-25))).units[0].m,0);
});
t('a trail 60 m beside the one walked stays closed',()=>{is(fell(0),[20,0]);is(fell(60),[0,20])});
t('round Besseggen: walking any marked trail opens all of it, and of any other no more than the first piece past the fork',()=>{
  const d=read('maps/explore/jotunheimen.json'), P=X.explorePlace(d); is(d.s.length,10);
  d.s.forEach((q,k)=>{const by={};X.explorePass(P,along(open(q.slice(1)),10)).forEach(i=>{by[P.seg[i]]=(by[P.seg[i]]||0)+P.m[i]});
    near(by[k],P.m.reduce((s,m,i)=>s+(P.seg[i]===k?m:0),0),60,'trail '+k); Object.keys(by).forEach(o=>{if(+o!==k&&by[o]>50)throw new Error('trail '+k+' opened '+Math.round(by[o])+' m of trail '+o)})});
});
t('Besseggen walked: what is opened is what lies within 50 m of a marked trail, nine tenths of the way inside the park, and no summit over 2 000 m',()=>{
  /* The independent figure: points every 50 m of the walk, each measured to every piece, no grid, no direction. The route is
     OpenStreetMap's line, 14.12 km in the source, and the trails are Kartverket's. The first 1.6 km, from Gjendesheim, are outside the national park. */
  const d=read('maps/explore/jotunheimen.json'), P=X.explorePlace(d), pts=open(RIDGE.p), q=along(pts,50); let n=0, inside=0;
  const o=open(d.units[0].o), park=z=>o.reduce((s,a,i)=>{const b=o[(i+1)%o.length];return(a.lat>z.lat)!==(b.lat>z.lat)&&z.lon<a.lon+(b.lon-a.lon)*(z.lat-a.lat)/(b.lat-a.lat)?!s:s},false);
  q.forEach(z=>{if(park(z))inside++;for(let i=0;i<P.n;i++)if(X.exploreOff(z.lon*P.mx,z.lat*P.my,P.a[i*4+1]*P.mx,P.a[i*4]*P.my,P.a[i*4+3]*P.mx,P.a[i*4+2]*P.my)<=50){n++;return}});
  const m=X.explorePass(P,along(pts,10)).reduce((s,i)=>s+P.m[i],0)/1000, want=n/q.length*14.12, all=inside/q.length*14.12;
  console.log('  '+m.toFixed(1)+' km opened of 14.1 walked, '+all.toFixed(1)+' of them in the park; '+want.toFixed(1)+' km of it lies by a marked trail'); near(m,want,.7); if(m<all*.9)throw new Error('only '+m+' of '+all);
  is(X.exploreTops(P,pts),[],'the ridge is 1 743 m; Besshøe is not on it');
});
/* The published files had their positions blanked in place (test/fixtures/rides/anon.js). They are put back along a real trail,
   Besseggen, there and back, each point as far along it as the device's own distance says: the device's file, a public place. */
const LINE=(()=>{const p=open(RIDGE.p),at=[0];for(let i=1;i<p.length;i++)at.push(at[i-1]+metres(p[i-1],p[i]));const L=at[at.length-1];
  return m=>{m=m%(2*L);if(m>L)m=2*L-m;let i=1;while(i<at.length-1&&at[i]<m)i++;const f=(m-at[i-1])/((at[i]-at[i-1])||1);return{lat:p[i-1].lat+(p[i].lat-p[i-1].lat)*f,lon:p[i-1].lon+(p[i].lon-p[i-1].lon)*f}}})();
const gz=n=>zlib.gunzipSync(fs.readFileSync(path.join(FX,'rides',n)));
function fitPlaced(b){                       // record = message 20; its fields 0 and 1 are sint32 semicircles, 2^31 of them to 180 degrees
  let p=b[0]; const end=p+b.readUInt32LE(4), defs=[], put=[]; let m=0;
  while(p<end){
    const h=b[p++]; let d;
    if(h&0x80)d=defs[(h>>5)&3];
    else if(h&0x40){const le=b[p+1]===0,g=le?b.readUInt16LE(p+2):b.readUInt16BE(p+2),n=b[p+4],f=[];p+=5;let len=0;for(let i=0;i<n;i++){f.push([b[p],len]);len+=b[p+1];p+=3}
      if(h&0x20){const k=b[p++];for(let i=0;i<k;i++){len+=b[p+1];p+=3}}defs[h&15]={g,le,f,len};continue}
    else d=defs[h&15];
    if(d.g===20){const at=k=>{const x=d.f.find(z=>z[0]===k);return x?p+x[1]:-1},w=(o,x)=>d.le?b.writeInt32LE(x,o):b.writeInt32BE(x,o);
      if(at(5)>=0){const r=d.le?b.readUInt32LE(at(5)):b.readUInt32BE(at(5));if(r!==0xffffffff)m=r/100}
      if(at(0)>=0){const z=LINE(m);w(at(0),Math.round(z.lat/180*2147483648));w(at(1),Math.round(z.lon/180*2147483648));put.push(z)}}
    p+=d.len;
  }
  return put;
}
const tcxPlaced=s=>{const put=[];return{put,s:s.replace(/(<Trackpoint>\s*<Time>[^<]*<\/Time>)([\s\S]*?<DistanceMeters>)([\d.]+)/g,(q,a,c,m)=>{const z=LINE(+m);put.push(z);
  return a+'<Position><LatitudeDegrees>'+z.lat.toFixed(9)+'</LatitudeDegrees><LongitudeDegrees>'+z.lon.toFixed(9)+'</LongitudeDegrees></Position>'+c+m})}};
t('FIT, TCX and GPX from real devices: the place is read right, kept within 5 m of every point, and small',()=>{
  const P=X.explorePlace(read('maps/explore/jotunheimen.json')), jobs=[];
  ['garmin-edge810-power','wahoo-elemnt','coros-pace2'].forEach(n=>{const b=gz(n+'.fit.gz'),put=fitPlaced(b);jobs.push([n,X.fitActivity(new Uint8Array(b)).legs[0],put])});
  const T=tcxPlaced(gz('run.tcx.gz').toString('utf8')); jobs.push(['run.tcx',X.tcxActivity(T.s).legs[0],T.put]); jobs.push(['track.gpx',X.gpxActivity(gz('track.gpx.gz').toString('utf8')).legs[0],null]);
  jobs.forEach(([n,l,put])=>{
    const raw=l.recs.filter(r=>r.lat!=null&&r.lon!=null); if(raw.length<100)throw new Error(n+': '+raw.length+' points');
    if(put){is(raw.length,put.length,n+' points');raw.forEach((r,i)=>{if(metres(r,put[i])>.2)throw new Error(n+' point '+i+' is '+metres(r,put[i])+' m away')})}
    const p=X.exploreKeep(l.recs), k=open(p), my=111195,mx=my*Math.cos(raw[0].lat*Math.PI/180); let worst=0;
    raw.forEach(r=>{let d=1e9;for(let i=1;i<k.length;i++)d=Math.min(d,X.exploreOff(r.lon*mx,r.lat*my,k[i-1].lon*mx,k[i-1].lat*my,k[i].lon*mx,k[i].lat*my));worst=Math.max(worst,d)});
    const len=q=>X.explorePass(P,q).reduce((s,i)=>s+P.m[i],0), a=len(raw), c=len(k);
    console.log('  '+n+': '+raw.length+' points → '+k.length+', '+worst.toFixed(1)+' m off at most, '+(p.length*2/1000).toFixed(1)+' kB; opens '+(c/1000).toFixed(2)+' km, all the points '+(a/1000).toFixed(2));
    if(worst>5)throw new Error(n+' off by '+worst); if(put)near(c,a,a*.03+1,n+' opens');
  });
});
t('the record of a workout never holds a place; the track is given only to a caller that keeps it',()=>{
  const o=X.tcxActivity(tcxPlaced(gz('run.tcx.gz').toString('utf8')).s);
  const off=X.rideParcel([{name:'a',o:o}],null), on=X.rideParcel([{name:'a',o:o}],null,true);
  is(Object.keys(off.tracks),[]); is(JSON.stringify(on.acts),JSON.stringify(off.acts)); if(/"(lat|lon|p|pts|track)"/.test(JSON.stringify(on.acts)))throw new Error('a place in the record');
  is(Object.keys(on.tracks).length,1);
});
console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
