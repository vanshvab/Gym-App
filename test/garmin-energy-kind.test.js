/* OVERHUMAN — which kind of energy a Garmin activity carries (audit F4, Ivan
   15 Dec: «Виправлення їжі в гармін теж виправляй»).

   Garmin's Health API push names its activity field activeKilocalories: the
   energy above rest. The worker wrote it into `kcal`, which the app reads as a
   TOTAL and takes the resting share off (domain/energy.js). So a pushed ride
   lost its resting share a second time, and when the archive had already given
   the same ride its total, the push overwrote that total with the active number.

   Worked by hand (Mifflin–St Jeor, the formula bmrEstimate uses):
   a man, 180 cm, 75 kg, age a → 10·75 + 6.25·180 − 5a + 5 = 1 880 − 5a kcal a day;
   at a = 30 that is 1 730 a day = 72.08 an hour. A 60-minute ride:
   · push, activeKilocalories 600 → above rest 600 (before: 600 − 72.08 = 527.9,
     the "70 kcal an hour" lost);
   · archive total 672 for the same ride, then the push → still 672 − 72.08 = 599.9
     (before: the push overwrote 672 with 600 → 527.9). */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const DT=fs.readFileSync(path.join(__dirname,'domain.test.js'),'utf8');
const FILES=eval(DT.slice(DT.indexOf('const FILES=')+12,DT.indexOf('];',DT.indexOf('const FILES='))+1)).concat(['domain/snow-runs.js','domain/act-merge.js','ui/screen-garmin.js']);
function boot(){
  const mem={};
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,Intl,Set,navigator:{languages:['en-GB']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  try{ctx.__api.normalizeFood()}catch(e){}
  return ctx.__api;
}
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function near(a,b,tol,m){if(!(Math.abs(a-b)<=tol))throw new Error((m||'')+' got '+a+' want '+b+' ±'+tol)}
function lifter(){
  const A=boot();
  A.ST.profile.sex='m';A.ST.profile.height=180;A.ST.profile.born=1996;A.ST.profile.bw=[];
  for(let i=40;i>=0;i--)A.ST.profile.bw.unshift({date:A.addDays(A.today(),-i),kg:75});
  A.ST.activities=[];A.ST.food.log=[];
  return A;
}
/* The push as Garmin's Health API sends it: field names from the documented summary. */
const RIDE={userId:'G-x',summaryId:'s-ride',activityId:4242,activityType:'CYCLING',startTimeInSeconds:0,startTimeOffsetInSeconds:0,
  durationInSeconds:3600,distanceInMeters:25000,averageHeartRateInBeatsPerMinute:128,activeKilocalories:600,deviceName:'Edge 540'};

(async()=>{
  const W=await import(path.join(__dirname,'..','worker','garmin.js'));
  await t('a pushed ride lost 70 kcal an hour in the food energy',()=>{
    const A=lifter(), d=A.addDays(A.today(),-1);
    const rest=(1880-5*A.ageNow())/24;                 // by hand: Mifflin–St Jeor, an hour
    ok(Math.abs(rest-72.08)<1.5,'precondition: about 72 kcal an hour at rest, got '+rest);
    const r=W.garminNormalize('activity',Object.assign({},RIDE,{startTimeInSeconds:Date.parse(d+'T07:00:00Z')/1000}));
    ok(r&&r.data.akcal===600&&r.data.kcal==null,'the push is stored as active energy: '+JSON.stringify(r&&r.data));
    A.garminApply([Object.assign({source:'garmin_starter'},r)]);
    near(A.exerciseKcal(d).kcal,600,1,'above rest = the active 600, nothing taken off twice');
  });
  await t('the archive gave the ride its total; the push of the same ride does not overwrite it',()=>{
    const A=lifter(), d=A.addDays(A.today(),-1);
    const rest=(1880-5*A.ageNow())/24;
    A.ST.activities.push({id:'arch',type:'bike',date:d,t:'07:00',dur:60,dist:25,kcal:672,ext:'garmin:4242',source:'garmin'});
    near(A.exerciseKcal(d).kcal,672-rest,1,'precondition: total minus rest');
    const r=W.garminNormalize('activity',Object.assign({},RIDE,{startTimeInSeconds:Date.parse(d+'T07:00:00Z')/1000}));
    A.garminApply([Object.assign({source:'garmin_starter'},r)]);
    const a=A.ST.activities.find(x=>x.ext==='garmin:4242');
    ok(a.kcal===672&&a.akcal===600,'both kinds kept, each in its own field: '+JSON.stringify(a));
    near(A.exerciseKcal(d).kcal,672-rest,1,'still the archive total minus rest');
  });
  await t('the Personal API keeps Connect\'s own calories where the archive keeps them',()=>{
    const r=W.garminNormalize('activity',W.fromConnect('activity',{activityId:777,activityType:{typeKey:'running'},startTimeLocal:'2026-12-07 19:10:00',
      startTimeGMT:'2026-12-07 18:10:00',duration:2700,distance:7500,calories:520}));
    ok(r.data.kcal===520&&r.data.akcal==null,JSON.stringify(r.data));
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
