/* OVERHUMAN — the fastest times of a runner and a swimmer (domain/import-rides.js rideFast/lapFast, domain/endur-records.js)
   and the swim threshold from ordinary swims (domain/thresholds.js thrPropose).
   Files real watches wrote (test/fixtures/rides). The times they are held to are found here by a slow search of every pair
   of seconds in the file, or by taking the laps straight off it — not by the code under test.
     node test/run-swim-bests.test.js */
process.env.TZ='Europe/Kyiv';
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib');
const JS=path.join(__dirname,'..','public','js'), FX=path.join(__dirname,'fixtures','rides');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js',
  'domain/load.js','domain/stimulus.js','domain/meso.js','domain/activities.js','domain/snow-runs.js','domain/act-merge.js','domain/sport-map.js','domain/endur-stats.js','domain/thresholds.js','domain/train-load.js',
  'domain/ble-session.js','domain/fit.js','domain/garmin.js','domain/imports.js','domain/import-tracks.js','domain/ride-trace.js','domain/import-rides.js','domain/endur-records.js'];
const mem={}, ctx={console,Math,Date,JSON,Object,Array,String,Number,DataView,Uint8Array,Int16Array,Uint16Array,Uint32Array,Float64Array,RegExp,isFinite,parseFloat,parseInt,Set,Map,WeakMap,Intl,navigator:{languages:['en']},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
vm.createContext(ctx);
const A=vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n')+
  '\n;({fitActivity,rideParcel,rideFast,fastBest,fastNew,fastSeasons,thrPropose,RUN_TOP,blank,save,get ST(){return ST},set ST(v){ST=v}})',ctx);
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
const fit=f=>A.fitActivity(new Uint8Array(zlib.gunzipSync(fs.readFileSync(path.join(FX,f)))));
const parcel=f=>A.rideParcel([{name:f,o:fit(f)}],()=>190).acts;
const fresh=list=>{A.ST=A.blank();A.ST.activities=list.map(x=>Object.assign({},x));A.save()};
/* every pair of seconds: the fewest seconds over d metres, scaled from the first point past d */
const slow=(recs,d)=>{const r=recs.filter(x=>x.km!=null&&x.t!=null);let b=0;
  for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++){const dm=(r[j].km-r[i].km)*1000;if(dm>=d){const s=(r[j].t-r[i].t)*d/dm;if(!b||s<b)b=s;break}}
  return b?Math.round(b):null};

t('a Garmin triathlon run: the fastest 1 km, mile, 5 and 10 km inside it are the slow search of its own seconds',()=>{
  const o=fit('garmin-triathlon.fit.gz'), runs=parcel('garmin-triathlon.fit.gz').filter(a=>a.type==='run');
  const long=runs.reduce((b,a)=>!b||a.dist>b.dist?a:b,null);
  const want={};[1000,1609,5000,10000].forEach(d=>{const s=slow(o.legs.find(l=>Math.abs(Math.max(...l.recs.filter(x=>x.km!=null).map(x=>x.km))-long.dist)<0.05).recs,d);if(s)want[d]=s});
  if(Object.keys(want).length<4)throw new Error('the run is shorter than 10 km');
  is(long.fast,want)});
t('an old Forerunner with a foot pod and no distance per second: the fastest 1 km is its fastest 1 km lap',()=>{
  const o=fit('garmin-fr70-run.fit.gz'), a=parcel('garmin-fr70-run.fit.gz')[0];
  if(o.legs[0].recs.some(x=>x.km!=null))throw new Error('the file has distances after all');
  const laps=o.legs[0].laps.filter(x=>Math.abs(x.km*1000-1000)<=15).map(x=>Math.round(x.s));
  is(a.fast,{1000:Math.min(...laps)})});
t('a pool swim: the fastest 100 m is its fastest 100 m length pair, off its laps',()=>{
  const o=fit('garmin-pool.fit.gz'), a=parcel('garmin-pool.fit.gz')[0];
  const l100=o.legs[0].laps.filter(x=>Math.abs(x.km*1000-100)<=1.5).map(x=>Math.round(x.s));
  if(!l100.length)throw new Error('no 100 m laps');is(a.type,'swim');is(a.fast[100],Math.min(...l100))});
t('a GPS jump of half a kilometre in a second is no world record: that kilometre is not counted',()=>{
  const r=[];for(let i=0;i<=600;i++)r.push({t:i,km:i*0.003});              // 3 m/s, 1.8 km
  r.splice(300,0,{t:300.5,km:0.9+0.5});r.slice(301).forEach(x=>{x.km+=0.5});
  is(A.rideFast(r)[1000],undefined,'the jump was counted:');                       // 0.9 km either side of it
  is(A.rideFast(r.filter((x,i)=>i!==300).map((x,i)=>({t:x.t,km:i*0.003})))[1000],333)});      // 1000 / 3 m/s by hand
const run=(id,date,km,min,fast)=>({id,type:'run',date,dist:km,dur:min,fast});
t('a 10 km race with no trace stands with its whole time; the best of a span is its own days only',()=>{
  fresh([run('a','2025-05-01',10.05,50),run('b','2026-03-01',8,40,{1000:270,5000:1500}),run('c','2026-06-01',5.02,24)]);
  is(A.fastBest('run','2020-01-01','2030-01-01').map(x=>[x.m,x.sec,x.how,x.id]),[[1000,270,'trace','b'],[5000,1440,'whole','c'],[10000,3000,'whole','a']]);
  is(A.fastBest('run','2026-01-01','2026-05-31').map(x=>[x.m,x.sec]),[[1000,270],[5000,1500]]);is(A.fastBest('swim','2020-01-01','2030-01-01'),[])});
t('a first run beats nothing; a faster 5 km says what it beat and when; seasons are calendar years, newest first',()=>{
  fresh([run('a','2025-05-01',6,32,{1000:300,5000:1500}),run('b','2026-03-01',6,30,{1000:310,5000:1380})]);
  is(A.fastNew('a'),[]);is(A.fastNew('b'),[{m:5000,sec:1380,was:1500,date:'2025-05-01'}]);
  is(A.fastSeasons('run').map(x=>[x.y,x.best.length]),[['2026',2],['2025',2]])});
const swim=(id,date,km,min,fast)=>({id,type:'swim',date,dist:km,dur:min,fast});
t('the swim threshold from the fastest 400 and 200 of ordinary swims: (400 − 200) / (t400 − t200)',()=>{
  fresh([swim('a','2026-12-01',2,45,{100:95,200:200,400:420}),swim('b','2026-12-10',1.5,33,{200:190})]);
  const o=A.thrPropose('2026-12-20').find(x=>x.kind==='css');is(!!o,true,'no offer');
  is(Math.round(o.v*1000)/1000,Math.round(200/(420-190)*1000)/1000);is(o.act,'a')});
t('a 400 no slower than two 200s is not a pair of efforts: no threshold from it',()=>{
  fresh([swim('a','2026-12-01',2,45,{200:220,400:430})]);is(A.thrPropose('2026-12-20').filter(x=>x.kind==='css'),[])});
t('reading writes nothing',()=>{fresh([run('a','2025-05-01',6,32,{1000:300})]);const s=JSON.stringify(A.ST);A.fastBest('run','2020-01-01','2030-01-01');A.fastNew('a');A.fastSeasons('run');is(JSON.stringify(A.ST)===s,true)});
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
