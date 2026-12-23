/* OVERHUMAN — the weekly report's food line counts one fixed week, against the
   targets that were in force in it.

   What Ivan saw (statistics audit N2, N1, N10):
   - N2: the report is due Friday 18:00. Its week ended on Friday, but Friday's
     food was left out ("today is not finished") while Friday's sessions
     counted. The next morning the same report recomputed: 4 days → 5,
     2785 → 2547 kcal. Ivan, 15 Dec: «Так» — one set of whole days, the same
     whenever the report is opened.
   - N1: change the target to 2900 on Friday and the report said "target 2900"
     for a week eaten under 2310. Ivan, 15 Dec: «ТАК» — each day by the target
     in force that day.
   - N10: "Protein on target: 177 g a day, target 195" (90.8 %) by the report's
     own 90 % line, while the Food week card asked for 100 % and said the
     target was hit on 0 of 4 days. One bar now for both: the food engine's
     PROT_NEAR (S60), 90 % of the target counts as reached in the simple mode,
     ±1 % (FOOD_PRO_EXACT) in the strict one.

   Real data: the owner's food week (test/fixtures/real/food-week-ivan.json,
   day totals read from the app on Friday 11 Dec 15:3x; Friday is partial).
   By hand:
     Mon–Thu 7–10 Dec kcal 2888 + 2723 + 2823 + 2706 = 11140 → /4 = 2785
     with Friday 11 Dec (1593): 12733 / 5 = 2546.6 → 2547
     protein Mon–Thu 183 + 189 + 150 + 185 = 707 → /4 = 176.75 → 177
     against 195: the bar is 195 × 0.9 = 175.5; 177 ≥ 175.5 → reached. The
       days: 183, 189, 185 ≥ 175.5, 150 < 175.5 → the day card: 3 of 4.
     against 217 (the fixture's own target): 217 × 0.9 = 195.3; 177 < 195.3 →
       below; no day reaches 195.3 → the day card: 0 of 4.
   The report due Friday 11 Dec 18:00 covers Friday 4 – Thursday 10 Dec: the
   four logged days Mon–Thu, the same at Friday 19:00 and Saturday 10:00.

     node test/weekly-food-week.test.js                                       */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
const W=require('./fixtures/real/food-week-ivan.json');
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

const FRI_EVE=new Date(2026,11,11,19,0), SAT_AM=new Date(2026,11,12,10,0);
/* The targets in force: 2310 kcal and 195 g protein from 20 Nov (the owner's
   kcal; 195 g is the protein the audit saw), changed on Friday 11 Dec to 2900. */
function history(A){
  A.ST.food.goals={kcal:2900,p:230,c:330,f:70,fib:35};
  A.ST.food.checkins=[{date:'2026-12-11',kcal:2900,p:230,c:330,f:70,why:'manual'},
                      {date:'2026-11-20',kcal:2310,p:195,c:246,f:51,why:'manual'}];
}

t('the report due Friday 18:00 covers Friday 4 – Thursday 10 Dec, the same at Friday 19:00 and on Saturday morning',()=>{
  is(boot(FRI_EVE).weeklyWindow(FRI_EVE),{from:'2026-12-04',to:'2026-12-10'});
  is(boot(SAT_AM).weeklyWindow(SAT_AM),{from:'2026-12-04',to:'2026-12-10'});
});

t('the food line does not change the next morning: 4 days, 2785 kcal on Friday evening and on Saturday (it read 5 days, 2547 on Saturday)',()=>{
  const read=now=>{const A=boot(now);history(A);const f=A.weeklyFacts(A.weeklyWindow(now).from);return[f.food.days,f.food.kcal,f.food.p]};
  is(read(FRI_EVE),[4,2785,177],'Friday 19:00');
  is(read(SAT_AM),[4,2785,177],'Saturday 10:00');
});

t('a week eaten under 2310 is judged against 2310, not the 2900 set on Friday',()=>{
  const A=boot(SAT_AM); history(A);
  const f=A.weeklyFacts('2026-12-04');
  is([f.food.goalKcal,f.food.goalP],[2310,195]);
  /* The selector itself: the day of the change and after take the new one. */
  is(A.dayTargetOn('2026-12-10').kcal,2310); is(A.dayTargetOn('2026-12-11').kcal,2900);
  is(A.dayTargetOn('2026-11-19').kcal,2900,'older than the journal: the targets in force now (the food engine\'s rule)');
});

/* The summary speaks of food only for a week that was trained (a week with
   none says that first and stops); this file holds no session, so the week is
   marked as trained once. Everything else is the real week's. */
function protein(goalP){
  const A=boot(SAT_AM); history(A);
  A.ST.food.checkins[1].p=goalP;
  const f=A.weeklyFacts('2026-12-04'); f.sessions={done:1,plan:null};
  const s=A.weeklySummary(f,[]), line=s.good.concat(s.bad).filter(x=>/^weekly\.protein/.test(x.k)).map(x=>[x.k,x.p]);
  const days=['2026-12-07','2026-12-08','2026-12-09','2026-12-10'].map(d=>A.dayEval(d).p.ok);
  return{A,line,days};
}
t('the weekly protein line and the day card use one bar: 177 against 195 is reached (bar 175.5), as 3 of the 4 days are',()=>{
  const r=protein(195);
  is(r.line,[['weekly.proteinOk',{v:177,goal:195}]]);
  is(r.days,[true,true,false,true],'the day card on the same days');
});
t('against the real 217 g target, 177 is below (bar 195.3), as the day card says of all 4 days',()=>{
  const r=protein(217);
  is(r.line,[['weekly.proteinLow',{v:177,goal:217}]]);
  is(r.days,[false,false,false,false],'the day card on the same days');
});
t('the bar itself: 90 % of the target in the simple mode, ±1 % in the strict one',()=>{
  const A=boot(SAT_AM);
  ok(!A.weeklyProtLow(175.5,195)&&A.weeklyProtLow(175.4,195),'simple: 175.5 of 195 is reached, 175.4 is not');
  A.ST.settings.foodMode='pro';
  ok(!A.weeklyProtLow(194,195)&&A.weeklyProtLow(193,195),'strict: −0.5 % is reached, −1.03 % is not');
});

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
