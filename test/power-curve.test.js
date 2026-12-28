/* OVERHUMAN — best power and the curve through it (domain/endur-records.js)
   Files real devices wrote (test/fixtures/rides): two Garmin, a Wahoo and a Zwift ride with power. The bests they are held
   to were found without the app, by a slow search through another decoder (expected.py).
     node test/power-curve.test.js */
process.env.TZ='Europe/Kyiv';
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib');
const JS=path.join(__dirname,'..','public','js'), FX=path.join(__dirname,'fixtures','rides');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js',
  'domain/load.js','domain/stimulus.js','domain/meso.js','domain/activities.js','domain/snow-runs.js','domain/act-merge.js','domain/sport-map.js','domain/endur-stats.js','domain/thresholds.js','domain/train-load.js',
  'domain/ble-session.js','domain/fit.js','domain/garmin.js','domain/imports.js','domain/import-tracks.js','domain/ride-trace.js','domain/import-rides.js','domain/endur-records.js'];
const mem={}, ctx={console,Math,Date,JSON,Object,Array,String,Number,DataView,Uint8Array,Int16Array,Uint16Array,Uint32Array,Float64Array,RegExp,isFinite,parseFloat,parseInt,Set,Map,WeakMap,Intl,navigator:{languages:['en-US']},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
vm.createContext(ctx);
const A=vm.runInContext(FILES.map(f=>fs.readFileSync(path.join(JS,f),'utf8')).join('\n;\n')+
  '\n;({fitActivity,rideParcel,pwrCurve,pwrCompare,pwrNew,blank,save,get ST(){return ST},set ST(v){ST=v}})',ctx);
const E=JSON.parse(fs.readFileSync(path.join(FX,'expected.json'),'utf8')), FIT=Object.keys(E).filter(f=>E[f].best);
let pass=0,fail=0;
const t=(n,f)=>{try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
const read=f=>A.rideParcel([{name:f,o:A.fitActivity(new Uint8Array(zlib.gunzipSync(fs.readFileSync(path.join(FX,f)))))}],()=>190).acts[0];
const rides=FIT.map((f,i)=>Object.assign({},read(f),{id:f}));
const fresh=list=>{A.ST=A.blank();A.ST.activities=list.map(x=>Object.assign({},x));A.save()};
const all=()=>A.pwrCurve('1990-01-01','2099-01-01');

t('four real rides: at every length the curve is the highest of them, and names the ride',()=>{
  if(FIT.length<4)throw new Error('files with power: '+FIT.length);
  fresh(rides);const want=[];
  [5,15,30,60,120,300,600,1200,1800,3600].forEach(s=>{let top=null;FIT.forEach(f=>{const w=E[f].best[s];if(w!=null&&(!top||w>top[0]))top=[w,f]});if(top)want.push([s,Math.round(top[0]),top[1]])});
  if(new Set(want.map(x=>x[2])).size<2)throw new Error('one ride holds everything, nothing is compared');
  is(all().map(x=>[x.s,x.w,x.id]),want)});
t('a span of days takes its rides only, its first and last day included',()=>{
  fresh(rides);rides.forEach(r=>is([...new Set(A.pwrCurve(r.date,r.date).map(x=>x.id))],rides.filter(q=>q.date===r.date).map(q=>q.id)));is(A.pwrCurve('1990-01-01','1990-02-01'),[])});
t('an e-bike, a run with a power meter and a ride with no bests are not in it',()=>{
  const b={5:2000,300:900};fresh(rides.concat([{id:'e',type:'bike',gtype:'e_bike_fitness',date:'2025-01-01',best:b},{id:'e2',type:'bike',ebike:true,date:'2025-01-01',best:b},{id:'r',type:'run',date:'2025-01-01',best:b},{id:'n',type:'bike',date:'2025-01-01',pw:900}]));
  if(all().some(x=>['e','e2','r','n'].includes(x.id)))throw new Error('in the curve')});
const R=(id,date,best,x)=>Object.assign({id,type:'bike',date,best},x);
t('watts per kilogram by the weigh-in nearest the ride; with no weight, none',()=>{
  fresh([R('a','2026-01-10',{300:300}),R('b','2026-06-10',{1200:280})]);A.ST.profile.bw=[{date:'2026-06-01',kg:70},{date:'2026-01-01',kg:75}];A.save();
  is(all().map(x=>[x.s,x.wkg]),[[300,4],[1200,4]]);A.ST.profile.bw=[];A.save();is(all().map(x=>x.wkg),[null,null])});
t('the same watts again: the first time stands; a ride deleted is gone from the curve',()=>{
  fresh([R('b','2026-02-01',{60:400}),R('a','2026-01-01',{60:400})]);is(all()[0].id,'a');A.ST.activities=A.ST.activities.filter(x=>x.id!=='a');A.save();is(all()[0].id,'b')});
t('two spans: 330 over 300 is a tenth more; a length one of them lacks is left open',()=>{
  fresh([R('a','2026-01-01',{60:400,300:300}),R('b','2026-02-01',{300:330,1200:250})]);
  is(A.pwrCompare(A.pwrCurve('2026-02-01','2026-02-28'),A.pwrCurve('2026-01-01','2026-01-31')).map(x=>[x.s,x.a&&x.a.w,x.b&&x.b.w,x.d==null?null:Math.round(x.d*1000)/1000]),[[60,null,400,null],[300,330,300,0.1],[1200,250,null,null]])});
t('a first ride is no record, nor is a length not ridden before; a real one says what it beat, and when the meter changed',()=>{
  fresh([R('a','2026-01-01',{60:400,300:300},{dev:'Garmin'}),R('b','2026-02-01',{60:390,300:310,1200:250},{dev:'Garmin'}),R('c','2026-03-01',{300:340},{dev:'Wahoo'}),R('d','2026-04-01',{300:341})]);
  is([A.pwrNew('a'),A.pwrNew('zzz')],[[],[]]);is(A.pwrNew('b'),[{s:300,w:310,was:300,date:'2026-01-01',meter:false}]);
  is(A.pwrNew('c'),[{s:300,w:340,was:310,date:'2026-02-01',meter:true}]);is(A.pwrNew('d')[0].meter,false)});
t('reading writes nothing',()=>{fresh(rides);const s=JSON.stringify(A.ST);all();A.pwrNew(FIT[0]);is(JSON.stringify(A.ST)===s,true)});
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
