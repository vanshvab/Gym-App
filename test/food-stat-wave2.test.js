/* OVERHUMAN — the food numbers, second pass of the statistics audit (15 Dec).

   Ivan: «Всі неточності чи помилки теж виправити по всіх аналізах», and on the
   rule changes one by one: N1 «ТАК», N10 «хз. Роби професійно», N11 «так, роби
   професійно», N12 «ок, напевно, треба професійно», N13 «ок». What he saw, one
   test each, on the owner's real food week (test/fixtures/real/food-week-ivan.json:
   7–11 Dec 2026, target 2 310 / 217 / 246 / 51 / 35) and his real weigh-ins.

     node test/food-stat-wave2.test.js                                        */
const fs=require('fs'),path=require('path');
const {lifter,boot}=require('./real-nutrition.js');
const FOOD=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','food-week-ivan.json'),'utf8'));

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* The owner's food week as the state holds it: one entry per day carrying the
   day's totals, his targets in force since before the week (journal entry of
   1 Dec), carbohydrate not cycled so a day's target is the daily goal. */
function ivanWeek(nowIso){
  const A=boot(nowIso||'2026-12-11T15:30:00');
  const f=A.foodState(), G=FOOD.goals;
  f.goals=Object.assign({},G);
  f.checkins=[{date:'2026-12-01',kcal:G.kcal,p:G.p,c:G.c,f:G.f,why:'manual'}];
  A.ST.settings.cycleCarbs=false;
  f.log=Object.keys(FOOD.days).map((d,i)=>{const x=FOOD.days[d];
    return{id:'d'+i,date:d,t:720,name:'day',g:100,per:{kcal:x.kcal,p:x.p,c:x.c,f:x.f},meal:'M'}});
  return A;
}

/* ---------- N1: a past day is judged by the target in force that day ---------- */
t('N1: I changed my target to 2 900 on Friday and Monday turned from "+578 over" into "−12" — it stays +578',()=>{
  const A=ivanWeek();
  /* by hand: 2 888 − 2 310 = +578; against 2 900 it would be −12 */
  is(A.dayEval('2026-12-07').kcal.diff,578,'before the change');
  A.setManualTargets({kcal:2900,p:217,c:395,f:51});
  is(A.dayTargets('2026-12-07').kcal,2310,'Monday\'s target');
  is(A.dayEval('2026-12-07').kcal.diff,578,'Monday after Friday\'s change');
  is(A.dayTargets('2026-12-11').kcal,2900,'today takes the new target');
});
t('N1: dayTargetOn reads the newest journal entry on or before the day, and today\'s targets before the journal begins',()=>{
  const A=ivanWeek();
  A.foodState().checkins=[{date:'2026-12-09',kcal:2500,p:200},{date:'2026-12-01',kcal:2310,p:217,c:246,f:51}];
  is(A.dayTargetOn('2026-12-08'),{kcal:2310,p:217,c:246,f:51,fib:35});
  /* an entry missing c and f takes today's */
  is(A.dayTargetOn('2026-12-10'),{kcal:2500,p:200,c:246,f:51,fib:35});
  is(A.dayTargetOn('2026-11-20').kcal,2310,'older than the journal: the targets in force now');
});
t('N1: the weekly report\'s food line names the targets of its own days, not Friday\'s new one',()=>{
  const A=ivanWeek('2026-12-12T10:00:00');
  A.setManualTargets({kcal:2900,p:217,c:395,f:51});
  const days=['2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11'];
  /* every day of 7–11 Dec was eaten under 2 310 */
  is(days.map(d=>A.dayTargets(d).kcal),[2310,2310,2310,2310,2310]);
  const wf=A.weeklyFood('2026-12-05','2026-12-11');
  ok(wf,'a food line');
  is(wf.goalKcal,2310,'the report\'s target');
});

/* ---------- N10: one protein bar ---------- */
t('N10: the weekly report said "protein on target" while the day card said 0 of 4 days — one bar, 90 % of the target, everywhere',()=>{
  const A=ivanWeek();
  /* the audit's state: protein target 195 g for the week */
  const f=A.foodState(); f.goals.p=195; f.checkins[0].p=195;
  is(A.PROT_NEAR,0.9);
  /* by hand: 183/195 = 93.8 %, 189 = 96.9 %, 150 = 76.9 %, 185 = 94.9 % */
  is(['2026-12-07','2026-12-08','2026-12-09','2026-12-10'].map(d=>A.dayEval(d,'plain').p.ok),[true,true,false,true]);
});
t('N10: Strategy\'s push uses the same bar: 177 of 195 g (90.8 %) is not "consistently under"',()=>{
  const A=ivanWeek('2026-12-11T15:30:00');
  const f=A.foodState(); f.goals.p=195; f.checkins[0].p=195;
  const r=A.realVsPlan(7);
  /* the four finished days 7–10 Dec: (183+189+150+185)/4 = 176.75 → 177 */
  is([r.days,r.p,r.goalP],[4,177,195]);
  is(r.protDays,3,'days reached, the same three as the day card');
  ok(A.realPush(7).t!==A.t('food.rpProtLowT'),'not "consistently under" at 90.8 %');
});

/* ---------- N11: one fibre reference ---------- */
t('N11: the food detail measured fibre against 14 g per 1000 kcal of the day (32 g on 2 310) beside a target of 35 — now the target',()=>{
  const A=ivanWeek();
  const fib=A.NUTRIENTS.find(d=>d.k==='fiber');
  is(A.nutRef(fib,{kcal:2310,fib:35}),35,'the day\'s fibre target');
  /* no target: NNR 2023's daily least, 35 g for a man, 25 g for a woman */
  is(A.nutRef(fib,{kcal:2310}),35);
  is(A.nutRef(fib,{kcal:2310,female:true}),25);
  /* and the explanation names the least that was applied, not a fixed 25:
     2 310 kcal = 9.66 MJ × 3 = 29 g, so the 35 g least binds */
  const m=A.dietMacros({kind:'cut',kcal:2310,weight:83.3,sex:'m',pct:0.5,meals:4});
  is(m.fib,35);
  ok(/never under 35 g a day, so 35 g/.test(m.why.fib.text[0]),m.why.fib.text[0]);
  ok(/^2,310 kcal = 9\.7 MJ × 3 = 29 g$/.test(m.why.fib.calc),m.why.fib.calc);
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
  const A=ivanWeek();
  const mg=A.SUPPS.find(x=>x.id==='magnesium');
  is([mg.dose,A.suppFact(mg)],[undefined,{k:'max',v:'250 mg a day'}]);
  /* the old list's own dose, stored as a key, still reads as it did */
  is(A.suppDoseOn(mg,'supp.cat.mgDose'),'200–250 mg of magnesium');
  /* a stack added from the old catalogue keeps its dose, and the note names the limit */
  A.suppEdit().stack.push({id:'magnesium',dose:'200–400 мг',time:'22:00',days:'all',auto:true});
  const n=A.suppNotes().find(x=>x.id==='magnesium'&&x.k==='warn');
  ok(n&&/up to 400 mg/.test(n.p)&&/250 mg a day/.test(n.p),n&&n.p);
});
t('N13: iron 100 mg with nothing said beside it — the card sends to a doctor first and 100 mg is named above the 21 mg of a Norwegian supplement',()=>{
  const A=ivanWeek();
  const fe=A.SUPPS.find(x=>x.id==='iron');
  is([fe.dose,A.suppFact(fe).k,A.suppDoseOn(fe,'supp.cat.feDose')],[undefined,'max','as a doctor advises']);
  ok(/talk to a doctor before you start.*at most 21 mg/.test(A.suppTx(fe.why)),'the why names the limit');
  A.suppEdit().stack.push({id:'iron',dose:'100 мг (1 таблетка)',time:'07:15',days:'all',auto:true});
  const n=A.suppNotes().find(x=>x.id==='iron');
  ok(n&&n.k==='warn'&&/100 mg is more iron than a supplement may hold in Norway, 21 mg/.test(n.p),n&&n.p);
});
t('N13: caffeine said "3–6 mg per kg" beside a fixed 200 mg — the text says what each figure is: studies, and the limit',()=>{
  const A=ivanWeek();
  const c=A.SUPPS.find(x=>x.id==='caffeine');
  const why=A.suppTx(c.why);
  /* EFSA 2015 (S115): 200 mg at a time, 400 mg a day */
  ok(/In studies 3–6 mg per kg/.test(why)&&/200 mg at a time and 400 mg a day as the limits/.test(why),why);
});

/* ---------- N4: the split is said when the journal covers enough days ---------- */
t('N4: "where the miss came from" vanished when the target journal was shorter than the 28-day window — said over the days that have a target',()=>{
  const DAY='2025-10-25', A=lifter(DAY);
  const D4=['2026-12-07','2026-12-08','2026-12-09','2026-12-10'].map(d=>FOOD.days[d]);
  A.ST.food.log=[];
  for(let i=1;i<=28;i++){const x=D4[i%4];
    A.ST.food.log.push({id:'m'+i,date:A.addDays(DAY,-i),t:720,name:'day',g:100,per:{kcal:x.kcal,p:x.p,c:x.c,f:x.f},meal:'M'})}
  const f=A.foodState();
  /* the journal begins 20 days ago, at 2 310: days 21–28 have no recorded target */
  f.checkins=[{date:A.addDays(DAY,-20),kcal:2310}];
  f.plan={tdee:2600,n:2,date:A.addDays(DAY,-10),last:null};
  is(A.targetOver(A.addDays(DAY,-28),DAY),null,'precondition: the journal does not cover the window');
  const c=A.checkIn();
  is(c.measured.days,28,'precondition: 28-day window');
  /* by hand: days 1–20 hold each of the four real days five times, mean 2 785;
     2 785 − 2 310 = 475 kcal a day over the target in force */
  ok(c.att,'the split is there');
  is(c.att.intake,475);
});
t('N4: with fewer covered days than a measurement needs (14 of 28), the split stays silent',()=>{
  const DAY='2025-10-25', A=lifter(DAY);
  const D4=['2026-12-07','2026-12-08','2026-12-09','2026-12-10'].map(d=>FOOD.days[d]);
  A.ST.food.log=[];
  for(let i=1;i<=28;i++){const x=D4[i%4];
    A.ST.food.log.push({id:'m'+i,date:A.addDays(DAY,-i),t:720,name:'day',g:100,per:{kcal:x.kcal,p:x.p,c:x.c,f:x.f},meal:'M'})}
  const f=A.foodState();
  f.checkins=[{date:A.addDays(DAY,-10),kcal:2310}];
  f.plan={tdee:2600,n:2,date:A.addDays(DAY,-10),last:null};
  is(A.checkIn().att,null);
});

/* ---------- N3: "How the program was designed" names the plan's own window ---------- */
t('N3: "Як складено програму" said "over 14 days" for a plan measured over 28 — the plan keeps its window',()=>{
  const DAY='2025-10-25', A=lifter(DAY);
  const D4=['2026-12-07','2026-12-08','2026-12-09','2026-12-10'].map(d=>FOOD.days[d]);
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
