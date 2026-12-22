/* OVERHUMAN — a watch's heart-rate zones are read against the watch's own maximum

   What was wrong (A3 audit, D1): loadZones counted the watch's five zones at
   55/65/75/85/95 % of the APP's maximum heart rate (the third highest seen,
   174–192 on the owner's history). A Garmin counts its zones against the
   maximum set on the watch. On the owner's real history (fixture
   garmin-ivan-anon.json, 770 activities, dates moved back 210 days) every
   zone Load came out 12–23 % under the same activity's Load from its average
   heart rate, and 633 of the 770 activities take the zone path.

   The independent reference, written here from the fixture JSON alone (no
   app code): on an activity whose zones cover its duration (within 2 %),
   10 min or more, with an average heart rate, the zones' time-weighted
   mid-point equals the average heart rate, so
       base = avgHR / (Σ zone_s × mid / Σ zone_s),  mid = .55 .65 .75 .85 .95
   The watch's base on a date is the median of those of the 24 months up to
   it (at least 5). The figures named in the test titles (178, 199.3, 108.9)
   are what this reference gives on the fixture. Typed anchors as in train-load-real: max 190, threshold 169;
   rest = the mean of the 30 mornings to the date (one decimal).

     node test/train-load-zone-base.test.js                                 */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/lang.js','core/private.js','domain/muscles.js','domain/catalog.js',
  'data/ex-images.js','domain/exercise-names.js','domain/load.js','domain/stimulus.js','domain/meso.js',
  'domain/activities.js','domain/endur-stats.js','domain/thresholds.js','domain/train-load.js'];
const FIX=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','garmin-ivan-anon.json'),'utf8'));

function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,navigator:{languages:['en-US']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+': '+e.message)}}
function ok(c,label){if(!c)throw new Error(label||'assertion failed')}
function near(got,want,label,tol){tol=tol==null?0.05:tol;if(typeof got!=='number'||!(Math.abs(got-want)<=tol))throw new Error((label||'')+' got '+got+', want '+want)}

const A=boot(), clone=x=>JSON.parse(JSON.stringify(x));
function load(){
  A.ST=A.blank(); A.ST.sessions=[]; A.ST.mesos=[];
  A.ST.activities=clone(FIX.acts).map((a,i)=>Object.assign({id:'r'+i},a));
  A.ST.daily=clone(FIX.days);
  A.ST.thr={m:{id:'m',kind:'max',sport:'all',v:190,from:'2023-01-01',at:1,src:'typed',off:false},
            h:{id:'h',kind:'hr',sport:'all',v:169,from:'2023-01-01',at:1,src:'typed',off:false}};
}

/* ---------- the independent reference ---------- */
const MID=[0.55,0.65,0.75,0.85,0.95];
const day=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const gap=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5);
const covered=FIX.acts.filter(a=>{
  if(!(a.hr>0)||!(a.dur>=10)||!Array.isArray(a.zones))return false;
  const s=a.zones.reduce((x,z)=>x+(z>0?z:0),0); return s>0&&Math.abs(s-a.dur*60)<=0.02*a.dur*60;
}).map(a=>{const s=a.zones.reduce((x,z)=>x+(z>0?z:0),0), m=a.zones.reduce((x,z,i)=>x+(z>0?z*MID[i]:0),0);return{a,date:a.date,v:a.hr/(m/s)}});
function base(date){
  const v=covered.filter(x=>x.date<=date&&gap(x.date,date)<730).map(x=>x.v).sort((x,y)=>x-y), n=v.length;
  return n<5?null:n%2?v[(n-1)/2]:(v[n/2-1]+v[n/2])/2;
}
const rest=date=>{let s=0,n=0;for(let i=0;i<30;i++){const x=FIX.days[day(date,-i)];if(x&&x.rhr!=null){s+=x.rhr;n++}}return n>=3?Math.round(s/n*10)/10:60};
const w=(hr,r)=>{const x=Math.max(0,(hr-r)/(190-r));return x*0.64*Math.exp(1.92*x)};
const rate=(hr,r)=>w(hr,r)/w(169,r)*100;
const zoneLoad=(a,B)=>{const r=rest(a.date);let L=0;a.zones.forEach((z,i)=>{if(z>0)L+=z/3600*rate(MID[i]*B,r)});return L};
const hrLoad=a=>a.dur/60*rate(a.hr,rest(a.date));

load();
t('the fixture holds 178 activities whose zones cover their whole duration',()=>{
  ok(covered.length===178,'got '+covered.length);
});
t('the watch\'s base at the end of the history is the median of its own records, 199.3 (the app\'s maximum is 192)',()=>{
  const want=base(FIX.to);
  near(want,199.3,'reference',0.1);
  near(A.loadZoneBase(FIX.to),want,'app',1e-9);
});
t('the 75-min hard run of 2025-01-05 counts its zones on the watch\'s base: 108.9, not 97.2',()=>{
  const a=A.ST.activities.find(x=>x.date==='2025-01-05'&&x.type==='run');
  const want=zoneLoad(a,base(a.date));
  near(A.loadOfAct(a).load,want,'',1e-9);
  near(want,108.9,'reference',0.1);
});
t('zone Load and average-heart-rate Load agree within 3 % over the 178 covered activities (they were 9.6 % apart)',()=>{
  let z=0,h=0;
  covered.forEach(x=>{const a=A.ST.activities.find(y=>y.ext===x.a.ext);const r=A.loadOfAct(a);if(r.src==='zones'){z+=r.load;h+=hrLoad(x.a)}});
  ok(Math.abs(z/h-1)<=0.03,'zones '+z.toFixed(0)+' vs heart rate '+h.toFixed(0)+' ('+((z/h-1)*100).toFixed(1)+' %)');
});
t('every zone activity matches the reference walk',()=>{
  let n=0;
  A.ST.activities.forEach(a=>{
    if(a.type==='strength'||!(a.dur>0)||!Array.isArray(a.zones)||!a.zones.some(z=>z>0))return;
    const B=base(a.date)||190;
    near(A.loadOfAct(a).load,zoneLoad(a,B),a.date+' '+a.type,1e-9); n++;
  });
  ok(n>=600,'only '+n+' checked');
});
t('fewer than 5 covered activities: the person\'s maximum stands, as before',()=>{
  const first=covered.map(x=>x.date).sort()[0];
  ok(A.loadZoneBase(first)===null,'one record is not a base');
  const a=A.ST.activities.find(x=>x.date===first&&Array.isArray(x.zones)&&x.hr>0);
  near(A.loadOfAct(a).load,zoneLoad(a,190),'',1e-9);
});
for(const [src,what] of [['ble','recorded by this app over Bluetooth'],['file','read from a workout file']])
t('a session '+what+' keeps the app\'s maximum and never shifts the base',()=>{
  const before=A.loadZoneBase(FIX.to);
  const ble={id:'b1',type:'bike',date:FIX.to,t:'07:00',dur:60,hr:150,zones:[0,0,3600,0,0],source:src,ext:src+':1'};
  for(let i=0;i<40;i++)A.ST.activities.push(Object.assign({},ble,{id:'b'+i,ext:src+':'+i,hr:110}));
  A.ST=Object.assign({},A.ST);
  near(A.loadZoneBase(FIX.to),before,'base moved by '+src+' records',1e-9);
  const P=A.hrOn(FIX.to,'bike');
  near(A.loadOfAct(Object.assign({},ble)).load,A.loadZones(ble.zones,60,P),'',1e-9);
  load();
});
t('reading writes nothing',()=>{
  const s=JSON.stringify(A.ST); A.loadZoneBase(FIX.to); A.loadDays(FIX.from,FIX.to); ok(JSON.stringify(A.ST)===s);
});
console.log('\n'+pass+' passed, '+fail+' failed');
if(fail)process.exit(1);
