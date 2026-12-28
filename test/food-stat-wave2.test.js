/* OVERHUMAN — the food numbers, second pass of the statistics audit (15 Dec).

   Ivan: «Всі неточності чи помилки теж виправити по всіх аналізах», and on the
   rule changes one by one: N1 «ТАК», N10 «хз. Роби професійно», N11 «так, роби
   професійно», N12 «ок, напевно, треба професійно», N13 «ок». What he saw, one
   test each, on a made-up food week (test/fixtures/made/food-week.json:
   16–20 Nov 2026, target 2 050 / 172 / 205 / 60 / 32) and the lifter of test/real-nutrition.js.

     node test/food-stat-wave2.test.js                                        */
const fs=require('fs'),path=require('path');
const {lifter,boot}=require('./real-nutrition.js');
const FOOD=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','made','food-week.json'),'utf8'));

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* The food week as the state holds it: one entry per day carrying the
   day's totals, the targets in force since before the week (journal entry of
   10 Nov), carbohydrate not cycled so a day's target is the daily goal. */
function madeWeek(nowIso){
  const A=boot(nowIso||'2026-11-20T15:30:00');
  const f=A.foodState(), G=FOOD.goals;
  f.goals=Object.assign({},G);
  f.checkins=[{date:'2026-11-10',kcal:G.kcal,p:G.p,c:G.c,f:G.f,why:'manual'}];
  A.ST.settings.cycleCarbs=false;
  f.log=Object.keys(FOOD.days).map((d,i)=>{const x=FOOD.days[d];
    return{id:'d'+i,date:d,t:720,name:'day',g:100,per:{kcal:x.kcal,p:x.p,c:x.c,f:x.f},meal:'M'}});
  return A;
}

/* ---------- N1: a past day is judged by the target in force that day ---------- */
t('N1: I changed my target to 2 900 on Friday and Monday turned from "+546 over" into "−304" — it stays +546',()=>{
  const A=madeWeek();
  /* by hand: 2 596 − 2 050 = +546; against 2 900 it would be −304 */
  is(A.dayEval('2026-11-16').kcal.diff,546,'before the change');
  A.setManualTargets({kcal:2900,p:172,c:418,f:60});
  is(A.dayTargets('2026-11-16').kcal,2050,'Monday\'s target');
  is(A.dayEval('2026-11-16').kcal.diff,546,'Monday after Friday\'s change');
  is(A.dayTargets('2026-11-20').kcal,2900,'today takes the new target');
});
t('N1: dayTargetOn reads the newest journal entry on or before the day, and today\'s targets before the journal begins',()=>{
  const A=madeWeek();
  A.foodState().checkins=[{date:'2026-11-18',kcal:2300,p:180},{date:'2026-11-10',kcal:2050,p:172,c:205,f:60}];
  is(A.dayTargetOn('2026-11-17'),{kcal:2050,p:172,c:205,f:60,fib:32});
  /* an entry missing c and f takes today's */
  is(A.dayTargetOn('2026-11-19'),{kcal:2300,p:180,c:205,f:60,fib:32});
  is(A.dayTargetOn('2026-11-02').kcal,2050,'older than the journal: the targets in force now');
});
t('N1: the weekly report\'s food line names the targets of its own days, not Friday\'s new one',()=>{
  const A=madeWeek('2026-11-21T10:00:00');
  A.setManualTargets({kcal:2900,p:172,c:418,f:60});
  const days=['2026-11-16','2026-11-17','2026-11-18','2026-11-19','2026-11-20'];
  /* every day of 16–20 Nov was eaten under 2 050 */
  is(days.map(d=>A.dayTargets(d).kcal),[2050,2050,2050,2050,2050]);
  const wf=A.weeklyFood('2026-11-14','2026-11-20');
  ok(wf,'a food line');
  is(wf.goalKcal,2050,'the report\'s target');
});

/* ---------- N10: one protein bar ---------- */
t('N10: the weekly report said "protein on target" while the day card said 0 of 4 days — one bar, 90 % of the target, everywhere',()=>{
  const A=madeWeek();
  /* a protein target of 150 g for the week */
  const f=A.foodState(); f.goals.p=150; f.checkins[0].p=150;
  is(A.PROT_NEAR,0.9);
  /* by hand: 148/150 = 98.7 %, 139 = 92.7 %, 121 = 80.7 %, 152 = 101.3 % */
  is(['2026-11-16','2026-11-17','2026-11-18','2026-11-19'].map(d=>A.dayEval(d,'plain').p.ok),[true,true,false,true]);
});
t('N10: Strategy\'s push uses the same bar: 140 of 150 g (93.3 %) is not "consistently under"',()=>{
  const A=madeWeek('2026-11-20T15:30:00');
  const f=A.foodState(); f.goals.p=150; f.checkins[0].p=150;
  const r=A.realVsPlan(7);
  /* the four finished days 16–19 Nov: (148+139+121+152)/4 = 140 */
  is([r.days,r.p,r.goalP],[4,140,150]);
  is(r.protDays,3,'days reached, the same three as the day card');
  ok(A.realPush(7).t!==A.t('food.rpProtLowT'),'not "consistently under" at 93.3 %');
});

/* ---------- N11: one fibre reference ---------- */
t('N11: the food detail measured fibre against 14 g per 1000 kcal of the day (29 g on 2 050) beside a target of 32 — now the target',()=>{
  const A=madeWeek();
  const fib=A.NUTRIENTS.find(d=>d.k==='fiber');
  is(A.nutRef(fib,{kcal:2050,fib:32}),32,'the day\'s fibre target');
  /* no target: NNR 2023's daily least, 35 g for a man, 25 g for a woman */
  is(A.nutRef(fib,{kcal:2050}),35);
  is(A.nutRef(fib,{kcal:2050,female:true}),25);
  /* and the explanation names the least that was applied, not a fixed 25:
     2 050 kcal = 8.58 MJ × 3 = 26 g, so the 35 g least binds */
  const m=A.dietMacros({kind:'cut',kcal:2050,weight:78.4,sex:'m',pct:0.5,meals:4});
  is(m.fib,35);
  ok(/never under 35 g a day, so 35 g/.test(m.why.fib.text[0]),m.why.fib.text[0]);
  ok(/^2,050 kcal = 8\.6 MJ × 3 = 26 g$/.test(m.why.fib.calc),m.why.fib.calc);
});

/* ---------- N12: one body-fat number from a photo ---------- */
t('N12: the photo screen said 13.2 % while the body card, floor and protein used 15.0 — all use 13.2 now',()=>{
  const A=lifter('2025-10-25');
  const rec={date:'2025-10-25',lo:12,hi:18,pt:13.2,conf:'medium'};
  is(A.pfPoint(rec),13.2);
  is(A.pfRead(rec,'m',null).mid,13.2,'the gap and floor checks read the same number');
  /* the photo alone on its own day: nothing to carry or combine, so bf is its reading */
  const c=A.bfCombine({sex:'m',height:181,ms:[],photos:[rec],entered:[],wt:()=>null,asOf:'2025-10-25'});
  is(Math.round(c.bf*10)/10,13.2);
  /* a record from before pt existed keeps the middle of its range: (12 + 18) / 2 */
  is(A.pfPoint({lo:12,hi:18}),15);
});

/* ---------- N13: supplement doses against their limits ---------- */
t('N13: the magnesium card offered up to 400 mg, above the 250 mg supplemental limit — it offers no dose, says the limit, and an old 400 is said',()=>{
  const A=madeWeek();
  const mg=A.SUPPS.find(x=>x.id==='magnesium');
  is([mg.dose,A.suppFact(mg)],[undefined,{k:'max',v:'250 mg a day from supplements, EFSA'}]);
  /* the old list's own dose, stored as a key, still reads as it did */
  is(A.suppDoseOn(mg,'supp.cat.mgDose'),'200–250 mg of magnesium');
  /* a stack added from the old catalogue keeps its dose, and the note names the limit */
  A.suppEdit().stack.push({id:'magnesium',dose:'200–400 мг',time:'22:00',days:'all',auto:true});
  const n=A.suppNotes().find(x=>x.id==='magnesium'&&x.k==='warn');
  ok(n&&/up to 400 mg/.test(n.p)&&/250 mg a day/.test(n.p),n&&n.p);
});
t('N13: iron 100 mg with nothing said beside it — the card says it does harm with its limit, the note sends to a doctor first, and 100 mg is named above the 21 mg of a Norwegian supplement',()=>{
  const A=madeWeek();
  const fe=A.SUPPS.find(x=>x.id==='iron');
  is([fe.dose,A.suppFact(fe).k,A.suppDoseOn(fe,'supp.cat.feDose')],[undefined,'max','as a doctor advises']);
  ok(/Too much of it does harm/.test(A.suppTx(fe.why)),'the card says it');is(A.suppFact(fe).v,'21 mg a day','and names the limit');
  A.suppEdit().stack.push({id:'iron',dose:'100 мг (1 таблетка)',time:'07:15',days:'all',auto:true});
  const n=A.suppNotes().find(x=>x.id==='iron');
  ok(/talk to a doctor first/.test(n&&n.t),'the note sends to a doctor');
  ok(n&&n.k==='warn'&&/100 mg is more iron than a supplement may hold in Norway, 21 mg/.test(n.p),n&&n.p);
});
t('N13: caffeine said "3–6 mg per kg" beside a fixed 200 mg — the 200 is said as the limit of one time, and nothing is said per kg to an adult',()=>{
  const A=madeWeek();
  const c=A.SUPPS.find(x=>x.id==='caffeine');
  const why=A.suppTx(c.why);
  /* EFSA 2015 (S115): 200 mg at a time */
  is([A.suppFact(c),/per kg/.test(why)],[{k:'max',v:'200 mg at a time'},false]);
  ok(/coffee, tea and energy drinks. They count towards the same limit/.test(why),why);
});

/* ---------- N4: the split is said when the journal covers enough days ---------- */
t('N4: "where the miss came from" vanished when the target journal was shorter than the 28-day window — said over the days that have a target',()=>{
  const DAY='2025-10-25', A=lifter(DAY);
  const D4=['2026-11-16','2026-11-17','2026-11-18','2026-11-19'].map(d=>FOOD.days[d]);
  A.ST.food.log=[];
  for(let i=1;i<=28;i++){const x=D4[i%4];
    A.ST.food.log.push({id:'m'+i,date:A.addDays(DAY,-i),t:720,name:'day',g:100,per:{kcal:x.kcal,p:x.p,c:x.c,f:x.f},meal:'M'})}
  const f=A.foodState();
  /* the journal begins 20 days ago, at 2 050: days 21–28 have no recorded target */
  f.checkins=[{date:A.addDays(DAY,-20),kcal:2050}];
  f.plan={tdee:2600,n:2,date:A.addDays(DAY,-10),last:null};
  is(A.targetOver(A.addDays(DAY,-28),DAY),null,'precondition: the journal does not cover the window');
  const c=A.checkIn();
  is(c.measured.days,28,'precondition: 28-day window');
  /* by hand: days 1–20 hold each of the four days five times, mean 2 492;
     2 492 − 2 050 = 442 kcal a day over the target in force */
  ok(c.att,'the split is there');
  is(c.att.intake,442);
});
t('N4: with fewer covered days than a measurement needs (14 of 28), the split stays silent',()=>{
  const DAY='2025-10-25', A=lifter(DAY);
  const D4=['2026-11-16','2026-11-17','2026-11-18','2026-11-19'].map(d=>FOOD.days[d]);
  A.ST.food.log=[];
  for(let i=1;i<=28;i++){const x=D4[i%4];
    A.ST.food.log.push({id:'m'+i,date:A.addDays(DAY,-i),t:720,name:'day',g:100,per:{kcal:x.kcal,p:x.p,c:x.c,f:x.f},meal:'M'})}
  const f=A.foodState();
  f.checkins=[{date:A.addDays(DAY,-10),kcal:2050}];
  f.plan={tdee:2600,n:2,date:A.addDays(DAY,-10),last:null};
  is(A.checkIn().att,null);
});

/* ---------- N3: "How the program was designed" names the plan's own window ---------- */
t('N3: "Як складено програму" said "over 14 days" for a plan measured over 28 — the plan keeps its window',()=>{
  const DAY='2025-10-25', A=lifter(DAY);
  const D4=['2026-11-16','2026-11-17','2026-11-18','2026-11-19'].map(d=>FOOD.days[d]);
  A.ST.food.log=[];
  for(let i=1;i<=28;i++){const x=D4[i%4];
    A.ST.food.log.push({id:'m'+i,date:A.addDays(DAY,-i),t:720,name:'day',g:100,per:{kcal:x.kcal,p:x.p,c:x.c,f:x.f},meal:'M'})}
  const c=A.checkIn();
  is(c.measured.days,28);
  A.acceptCheckIn(c);
  is(A.foodState().plan.days,28);
  const src=fs.readFileSync(path.join(__dirname,'..','public','js','ui','screen-strategy.js'),'utf8');
  ok(!/measured\.days:14/.test(src),'no fixed 14 left in stratDesign');
});

/* ---------- N9: progress to goal from the weight trend alone ---------- */
t('N9: Food › Analytics "Progress to goal" said "Not enough data" with three weeks of weigh-ins and no food log — it judges the pace now',()=>{
  const A=lifter('2025-10-25'); A.ST.food.log=[];
  ok(A.checkIn()===null,'precondition: no food, no check-in');
  /* by hand, ordinary least squares on the seven weigh-ins of 4–25 Oct
     (x = days since 4 Oct: 7 12 13 17 18 19 20; kg 87.5 86.4 87.5 86.7 86.8 87.0 87.1) */
  const xs=[7,12,13,17,18,19,20], ys=[87.5,86.4,87.5,86.7,86.8,87.0,87.1];
  const mx=xs.reduce((a,b)=>a+b)/7, my=ys.reduce((a,b)=>a+b)/7;
  const b=xs.reduce((a,x,i)=>a+(x-mx)*(ys[i]-my),0)/xs.reduce((a,x)=>a+(x-mx)*(x-mx),0);
  const pc=A.paceNow();
  ok(pc,'a verdict');
  is(pc.got,Math.round(b*7*100)/100,'kg a week');          // −0.21
  /* the recommended cut, 0.5–0.75 % of 87.0 kg: −0.65 … −0.43 */
  is([pc.lo,pc.hi],[-0.65,-0.43]);
  /* −0.21 is 0.22 short of −0.43, inside the slope's own error 0.26 → "edge" */
  is(pc.status,'edge');
});

/* ---------- N21: one assumption for fat-free mass when sex is not stated ---------- */
t('N21: with sex not stated, energy availability assumed 78 % lean while the calorie floor used the whole bodyweight — both use the same mass now',()=>{
  const A=lifter('2025-10-25');
  A.ST.profile.sex='';
  A.ST.profile.bf=[]; if(A.ST.bodyfat)A.ST.bodyfat=[];
  const lean=A.leanMass();
  if(lean&&lean.ffm>0)return;                     // a measured figure wins in both; nothing assumed
  const d='2025-10-25', w=A.eaWeight(d);
  ok(w>0,'a weight on the day');
  /* by hand: the floor's mass with sex not stated is the whole bodyweight (assume 1) */
  is(A.dietFloor({weight:w,sex:''}).mass,Math.round(w*10)/10,'floor mass');
  is(A.eaFfm(d).kg,Math.round(w*10)/10,'EA mass');
  ok(A.eaFfm(d).assumed,'flagged as assumed');
});

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
