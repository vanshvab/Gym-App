/* OVERHUMAN — the weekly report's food line counts one fixed week, against the
   targets that were in force in it.

   What a person saw (statistics audit N2, N1, N10; the figures are this file's):
   - N2: the report is due Friday 18:00. Its week ended on Friday, but Friday's
     food was left out ("today is not finished") while Friday's sessions
     counted. The next morning the same report recomputed: 4 days → 5,
     2492 → 2270 kcal. Ivan, 15 Dec: «Так» — one set of whole days, the same
     whenever the report is opened.
   - N1: change the target to 2900 on Friday and the report said "target 2900"
     for a week eaten under 2050. Ivan, 15 Dec: «ТАК» — each day by the target
     in force that day.
   - N10: "Protein on target: 140 g a day, target 150" (93.3 %) by the report's
     own 90 % line, while the Food week card asked for 100 % and said the
     target was hit on 0 of 4 days. One bar now for both: the food engine's
     PROT_NEAR (S60), 90 % of the target counts as reached in the simple mode,
     ±1 % (FOOD_PRO_EXACT) in the strict one.

   Data: a made-up food week (test/fixtures/made/food-week.json, day totals of
   Monday 16 – Friday 20 Nov 2026; Friday is partial).
   By hand:
     Mon–Thu 16–19 Nov kcal 2596 + 2415 + 2538 + 2419 = 9968 → /4 = 2492
     with Friday 20 Nov (1384): 11352 / 5 = 2270.4 → 2270
     protein Mon–Thu 148 + 139 + 121 + 152 = 560 → /4 = 140
     against 150: the bar is 150 × 0.9 = 135; 140 ≥ 135 → reached. The
       days: 148, 139, 152 ≥ 135, 121 < 135 → the day card: 3 of 4.
     against 172 (the fixture's own target): 172 × 0.9 = 154.8; 140 < 154.8 →
       below; no day reaches 154.8 → the day card: 0 of 4.
   The report due Friday 20 Nov 18:00 covers Friday 13 – Thursday 19 Nov: the
   four logged days Mon–Thu, the same at Friday 19:00 and Saturday 10:00.

     node test/weekly-food-week.test.js                                       */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const W=require('./fixtures/made/food-week.json');
const FILES=['core/dates.js','core/store.js','core/drafts.js','core/private.js','core/lang.js','domain/muscles.js','domain/catalog.js','data/ex-images.js','domain/exercise-names.js','domain/exercise-search.js','domain/exercise-detail.js','domain/load.js','domain/stimulus.js',
  'domain/meso.js','domain/plan-edit.js','domain/session.js','domain/validate.js','domain/records.js','domain/training.js','domain/distribution.js','domain/food.js','domain/diet.js','domain/bodyfat.js','domain/nutrition.js','domain/fuel.js','domain/energy.js','domain/endur-stats.js',
  'domain/activities.js','domain/stations.js','domain/gyms.js','domain/avoid.js','domain/programs.js','domain/rebuild.js','domain/coach.js','domain/swap.js','domain/weekly.js','domain/recovery.js','data/strings/weekly.js'];
/* The page's clock, held at `now` (a local time) inside the booted domain. */
function boot(now){
  const mem={}, RealDate=Date, fixed=now.getTime();
  class FakeDate extends RealDate{constructor(...a){if(a.length)super(...a);else super(fixed)}static now(){return fixed}}
  const ctx={console,Math,Date:FakeDate,JSON,Object,Array,String,Number,Set,Map,RegExp,Intl,isNaN,isFinite,Error,render:()=>{},toast:()=>{},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.filter(f=>fs.existsSync(path.join(ROOT,f))).map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+
    ',get ST(){return ST}};',ctx);
  const A=ctx.__api;
  try{A.normalizeFood()}catch(e){}
  A.ST.food.log=[];
  Object.keys(W.days).forEach((d,i)=>A.ST.food.log.push({id:'d'+i,date:d,t:600,name:'day',g:100,per:W.days[d]}));
  return A;
}
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
function ok(c,m){if(!c)throw new Error(m||'not true')}

const FRI_EVE=new Date(2026,10,20,19,0), SAT_AM=new Date(2026,10,21,10,0);
/* The targets in force: 2050 kcal and 150 g protein from 30 Oct, changed on
   Friday 20 Nov to 2900. */
function history(A){
  A.ST.food.goals={kcal:2900,p:230,c:330,f:70,fib:35};
  A.ST.food.checkins=[{date:'2026-11-20',kcal:2900,p:230,c:330,f:70,why:'manual'},
                      {date:'2026-10-30',kcal:2050,p:150,c:205,f:60,why:'manual'}];
}

t('the report due Friday 18:00 covers Friday 13 – Thursday 19 Nov, the same at Friday 19:00 and on Saturday morning',()=>{
  is(boot(FRI_EVE).weeklyWindow(FRI_EVE),{from:'2026-11-13',to:'2026-11-19'});
  is(boot(SAT_AM).weeklyWindow(SAT_AM),{from:'2026-11-13',to:'2026-11-19'});
});

t('the food line does not change the next morning: 4 days, 2492 kcal on Friday evening and on Saturday (it read 5 days, 2270 on Saturday)',()=>{
  const read=now=>{const A=boot(now);history(A);const f=A.weeklyFacts(A.weeklyWindow(now).from);return[f.food.days,f.food.kcal,f.food.p]};
  is(read(FRI_EVE),[4,2492,140],'Friday 19:00');
  is(read(SAT_AM),[4,2492,140],'Saturday 10:00');
});

t('a week eaten under 2050 is judged against 2050, not the 2900 set on Friday',()=>{
  const A=boot(SAT_AM); history(A);
  const f=A.weeklyFacts('2026-11-13');
  is([f.food.goalKcal,f.food.goalP],[2050,150]);
  /* The selector itself: the day of the change and after take the new one. */
  is(A.dayTargetOn('2026-11-19').kcal,2050); is(A.dayTargetOn('2026-11-20').kcal,2900);
  is(A.dayTargetOn('2026-10-29').kcal,2900,'older than the journal: the targets in force now (the food engine\'s rule)');
});

/* The summary speaks of food only for a week that was trained (a week with
   none says that first and stops); this file holds no session, so the week is
   marked as trained once. Everything else is the made-up week's. */
function protein(goalP){
  const A=boot(SAT_AM); history(A);
  A.ST.food.checkins[1].p=goalP;
  const f=A.weeklyFacts('2026-11-13'); f.sessions={done:1,plan:null};
  const s=A.weeklySummary(f,[]), line=s.good.concat(s.bad).filter(x=>/^weekly\.protein/.test(x.k)).map(x=>[x.k,x.p]);
  const days=['2026-11-16','2026-11-17','2026-11-18','2026-11-19'].map(d=>A.dayEval(d).p.ok);
  return{A,line,days};
}
t('the weekly protein line and the day card use one bar: 140 against 150 is reached (bar 135), as 3 of the 4 days are',()=>{
  const r=protein(150);
  is(r.line,[['weekly.proteinOk',{v:140,goal:150}]]);
  is(r.days,[true,true,false,true],'the day card on the same days');
});
t('against the week\'s own 172 g target, 140 is below (bar 154.8), as the day card says of all 4 days',()=>{
  const r=protein(172);
  is(r.line,[['weekly.proteinLow',{v:140,goal:172}]]);
  is(r.days,[false,false,false,false],'the day card on the same days');
});
t('the bar itself: 90 % of the target in the simple mode, ±1 % in the strict one',()=>{
  const A=boot(SAT_AM);
  ok(!A.weeklyProtLow(135,150)&&A.weeklyProtLow(134.9,150),'simple: 135 of 150 is reached, 134.9 is not');
  A.ST.settings.foodMode='pro';
  ok(!A.weeklyProtLow(149,150)&&A.weeklyProtLow(148,150),'strict: −0.67 % is reached, −1.33 % is not');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
