/* OVERHUMAN — My day: one routine, read once from the two old copies, and the
   times everything else takes from it.

   Ivan's report: the routine lived twice — Settings (meal hours) and
   Supplements → My day (wake 07:30, train 18:00, bed 23:00, his screenshot) —
   and the two did not follow each other. Every expected value below is worked
   out by hand in the comment beside it, never read off the code.

     node test/day.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/water.js','domain/meal-windows.js','domain/day.js','domain/supplements.js'];

function boot(state){
  const mem={};
  if(state)mem['gymapp_v1']=JSON.stringify(state);
  const ctx={console,Math,Date,JSON,Object,Array,String,Number,RegExp,Intl,
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}},LOC:()=>'uk-UA'};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST},set ST(v){ST=v}};',ctx);
  return ctx.__api;
}
let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}

/* ---------- reading the two old copies once ---------- */
t('his supplements "My day" (07:30 / 18:00 / 23:00) becomes the routine',()=>{
  const A=boot();
  A.ST.supps={stack:[],log:{},wake:'07:30',train:'18:00',bed:'23:00',remind:true};
  ok(A.dayMigrate(),'the migration ran');
  const d=A.ST.profile.day;
  is(d.wk.wake,450,'07:30');  is(d.wk.sleep,1380,'23:00');  is(d.train.at,1080,'18:00');
  /* No meal settings: four meals from wake+30 (08:00 = 480) to sleep−120
     (21:00 = 1260), 780 minutes apart in three steps of 260: 480, 740, 1000, 1260. */
  is(d.wk.meals,[480,740,1000,1260]);
  is(d.we,null,'the weekend starts like the weekdays');
  ok(!('at' in d),'the app\'s own guess carries no stamp, so any real answer beats it');
});
t('where both said something, the meal settings (Settings) win; the wake time comes from supplements',()=>{
  const A=boot();
  A.ST.supps={stack:[],log:{},wake:'07:30',train:'18:00',bed:'23:00'};
  A.ST.settings.meal={on:true,breakfast:true,first:510,last:1320,sleep:0,train:1050};
  A.ST.settings.meals=3;
  A.dayMigrate();
  const d=A.ST.profile.day;
  is(d.wk.wake,450); is(d.wk.sleep,0,'midnight, from the meal settings, not the supplements\' 23:00');
  is(d.train.at,1050,'17:30 from the meal settings');
  /* 08:30 to 22:00 is 810 minutes; three meals → 08:30, 15:15 (915), 22:00. */
  is(d.wk.meals,[510,915,1320]);
});
t('a routine already there is never overwritten by the migration',()=>{
  const A=boot();
  A.ST.profile.day={wk:{wake:300,meals:[330],sleep:1200},we:null,train:{days:[6],at:600},at:5};
  A.ST.supps={wake:'07:30',train:'18:00',bed:'23:00'};
  ok(!A.dayMigrate(),'reported as nothing done');
  is(A.ST.profile.day.wk.wake,300);
});

/* ---------- reading does not write ---------- */
t('reading the routine does not create it',()=>{
  const A=boot();
  const before=JSON.stringify(A.ST.profile);
  A.dayState(); A.dayFor('2026-12-07'); A.dayWaterSlots('2026-12-07'); A.mwState(); A.suppState();
  is(JSON.stringify(A.ST.profile),before);
});
t('a change through dayEdit is stamped, so the other device takes it whole',()=>{
  const A=boot();
  const t0=Date.now(); A.dayEdit().wk.wake=400;
  ok(A.ST.profile.day.at>=t0,'no `at` on a change the person made');
});

/* ---------- weekdays and the weekend ---------- */
const ROUTINE={wk:{wake:450,meals:[480,780,1110,1260],sleep:1380},we:{wake:570,meals:[600,900,1200],sleep:0},train:{days:[0,2,4],at:1080},at:1};
t('a Saturday reads the weekend hours, a Monday the weekday ones',()=>{
  const A=boot(); A.ST.profile.day=JSON.parse(JSON.stringify(ROUTINE));
  /* 2026-12-07 is a Monday, 2026-12-12 a Saturday. */
  const mo=A.dayFor('2026-12-07'), sa=A.dayFor('2026-12-12');
  is([mo.wake,mo.sleep,mo.meals.length,mo.train],[450,1380,4,1080],'Monday is a training day (0)');
  is([sa.wake,sa.sleep,sa.meals.length,sa.train],[570,0,3,null],'Saturday is not in [0,2,4]');
});

/* ---------- the times other parts take from it ---------- */
t('water: four glasses spread over the waking day',()=>{
  const A=boot(); A.ST.profile.day=JSON.parse(JSON.stringify(ROUTINE));
  /* Monday: awake 07:30–23:00 = 930 min. First at 07:30+150 = 10:00 (600),
     last at 23:00−180 = 20:00 (1200); thirds of 600 min: 600, 800, 1000,
     1200 → to the half hour: 10:00, 13:30 (800/30 = 26.7 → 27 × 30 = 810),
     16:30 (1000/30 = 33.3 → 990), 20:00. */
  is(A.dayWaterSlots('2026-12-07'),['10:00','13:30','16:30','20:00']);
  /* Saturday: 09:30–00:00 = 870 min → 12:00, then 21:00 last; 540/3 = 180:
     12:00, 15:00, 18:00, 21:00. */
  is(A.dayWaterSlots('2026-12-12'),['12:00','15:00','18:00','21:00']);
});
t('training-day and measurement pushes: an hour after getting up, on the hour',()=>{
  const A=boot(); A.ST.profile.day=JSON.parse(JSON.stringify(ROUTINE));
  is(A.dayMorningHour('2026-12-07'),9,'07:30 + 60 = 08:30 → 09:00');
  is(A.dayMorningHour('2026-12-12'),11,'09:30 + 60 = 10:30 → 11:00');
});
t('supplements: "before training" and "before bed" follow the routine, weekend included',()=>{
  const A=boot(); A.ST.profile.day=JSON.parse(JSON.stringify(ROUTINE));
  const pre=A.SUPPS.find(x=>x.at==='pre'), bed=A.SUPPS.find(x=>x.at==='bed');
  ok(pre&&bed,'the real catalogue has a before-training and a before-bed supplement');
  const hhmm=m=>{m=((m%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
  is(A.suppIdeal(pre.id,'2026-12-07'),hhmm(1080-(pre.pre||45)),'training at 18:00 minus its lead');
  is(A.suppIdeal(bed.id,'2026-12-07'),hhmm(1380-(bed.bed||60)),'weekday bed 23:00 minus its lead');
  is(A.suppIdeal(bed.id,'2026-12-12'),hhmm(0-(bed.bed||60)),'Saturday bed 00:00 minus its lead');
});
t('the meal plan takes the meal times and today\'s training from the routine',()=>{
  const A=boot(); A.ST.profile.day={wk:{wake:450,meals:[480,780,1110,1260],sleep:1380},we:null,train:{days:[0,1,2,3,4,5,6],at:1080},at:1};
  const st=A.mwState();
  is([st.first,st.last,st.sleep,st.train],[480,1260,1380,1080]);
  is(A.mealsPerDay(),4,'meals a day is the routine\'s count');
  /* The named times are kept, except the one that lands on training is moved
     off it by the meal engine (mwClearTraining) — here none does: 18:30 is
     30 minutes after training starts, outside the session. */
  is(A.mwMeals(st,4).length,4);
});
t('the usual training weekdays are the ones named in My day',()=>{
  const A=boot(); A.ST.profile.day={wk:{wake:450,meals:[480,1260],sleep:1380},we:null,train:{days:[1,3,5],at:1080},at:1};
  /* A week in the future so no day is "past": 2027-01-04 is a Monday. */
  const p=A.weekTrainPlan('2027-01-04');
  is(Object.keys(p).filter(d=>p[d]),['2027-01-05','2027-01-07','2027-01-09'],'Tue, Thu, Sat');
});

/* ---------- a meal already in the diary needs no reminder ----------
   Weekday meals 08:00 / 13:00 / 18:30 / 21:00, wake 07:30, sleep 23:00.
   Each meal owns the stretch halfway to its neighbours: meal 2 (13:00) runs
   from 10:30 (halfway 08:00–13:00) to 15:45 (halfway 13:00–18:30); meal 4
   (21:00) from 19:45 to bedtime. */
t('a meal logged in its stretch of the day is done; one outside is not',()=>{
  const A=boot(); A.ST.profile.day=JSON.parse(JSON.stringify(ROUTINE));
  A.ST.food.log=[{id:'a',date:'2026-12-07',t:12*60+20,name:'x',g:100,per:{}},   // 12:20, early lunch
                 {id:'b',date:'2026-12-07',t:22*60,name:'y',g:100,per:{}}];      // 22:00, late dinner
  is([0,1,2,3].map(k=>A.dayMealLogged('2026-12-07',k)),[false,true,false,true]);
  is(A.dayMealLogged('2026-12-08',1),false,'another day\'s diary does not count');
  A.ST.food.log=[{id:'c',date:'2026-12-07',t:10*60+29,name:'z',g:1,per:{}}];      // 10:29 — still breakfast's
  is([A.dayMealLogged('2026-12-07',0),A.dayMealLogged('2026-12-07',1)],[true,false],'10:29 belongs to meal 1, 10:30 starts meal 2');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
