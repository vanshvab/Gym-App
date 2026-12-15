/* OVERHUMAN — two ways of reading the food day: professional and soft

   Ivan, 8 Dec: a strict mode for contest prep, where every day stands alone
   and every gram of deviation is shown; and a softer one with the same
   arithmetic, a narrow band (±5% a day, ±3% a week) for kcal, fat and carbs,
   protein as strict as ever, and nothing that tells the lifter to "cut
   tomorrow". Plus the hygiene rule: a day logged in part, or with a food
   whose macros the source does not give, stays out of the statistics.

   Every expected number below is worked out by hand from the targets
   2 500 kcal · P 180 · F 70 · C 288 (flat, no carb cycling) — see the
   comments beside each — not read off the code.

     node test/food-mode.test.js
*/
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..','public','js');
/* The same domain files the domain tests boot, read off that test. */
const FILES=eval((fs.readFileSync(path.join(__dirname,'domain.test.js'),'utf8').match(/const FILES=(\[[\s\S]*?\]);/)||[])[1]);

function boot(iso){
  const NOW=new Date(iso).getTime();
  class D extends Date{constructor(...a){if(a.length)super(...a);else super(NOW)}static now(){return NOW}}
  const mem={};
  const ctx={console,Math,Date:D,JSON,Object,Array,String,Number,Intl,navigator:{languages:['uk-UA']},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}};
  vm.createContext(ctx);
  const src=FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');
  const names=[...src.matchAll(/^(?:const|let|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m=>m[1]);
  vm.runInContext(src+'\n;globalThis.__api={'+[...new Set(names)].map(n=>n+':typeof '+n+"!=='undefined'?"+n+':undefined').join(',')+',get ST(){return ST}};',ctx);
  try{ctx.__api.normalizeFood()}catch(e){}
  const A=ctx.__api;
  A.ST.settings.cycleCarbs=false;
  A.ST.food.goals={kcal:2500,p:180,f:70,c:288,fib:30};
  A.ST.food.log=[];
  return A;
}
/* One entry of 100 g whose per-100 g figures are the day's totals. */
const eat=(A,date,kcal,p,f,c)=>A.addFood({date,t:12*60,name:'x',g:100,per:{kcal,p,f,c}});

let pass=0,fail=0;
function t(n,f){try{f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}

/* The week of the examples, Mon 7 – Sun 13 December 2026. */
const WEEK=[['2026-12-07',2480,182,68,289],['2026-12-08',2560,178,74,292],['2026-12-09',2450,185,66,283],
  ['2026-12-10',2850,176,115,280],['2026-12-12',2610,181,75,296],['2026-12-13',2390,179,65,282]];
function week(A){WEEK.forEach(r=>eat(A,...r));eat(A,'2026-12-11',900,40,30,110);A.setDayCounted('2026-12-11',false)}

t('case A, +120 kcal and +15 g carbs: within the soft band for kcal (±125), the carbs 0.6 g over theirs (±14.4); off plan for pro',()=>{
  const A=boot('2026-12-08T12:00:00');eat(A,'2026-12-07',2620,181,72,303);
  const s=A.dayEval('2026-12-07','soft'), p=A.dayEval('2026-12-07','pro');
  is([s.kcal.diff,s.kcal.pct,s.kcal.ok,s.kcal.band],[120,4.8,true,125]);
  is([s.c.diff,s.c.pct,s.c.ok],[15,5.2,false]);
  is([s.p.ok,s.f.ok],[true,true],'protein reached, fat +2 within ±3.5');
  is([p.kcal.ok,p.c.ok,p.f.ok],[false,false,false],'pro: beyond ±1% is off plan');
  is([s.kcal.grade,s.c.grade],[0,1],'the same size in either mode: kcal inside one band, carbs just past it');
});
t('case B, +350 kcal and +45 g fat: out of the band; fat is the largest move (+405 kcal); protein 4 g short in both modes',()=>{
  const A=boot('2026-12-11T12:00:00');eat(A,'2026-12-10',2850,176,115,280);
  const s=A.dayEval('2026-12-10','soft'), p=A.dayEval('2026-12-10','pro');
  is([s.kcal.diff,s.kcal.pct,s.kcal.ok,s.f.diff,s.f.pct],[350,14,false,45,64.3]);
  is([s.top,s.topKcal],['f',405]);
  /* one protein bar since 15 Dec (S60, audit N10; Ivan: «Роби професійно»): 4 g short of 180 is
     within 10 %, so reached in the soft mode; the pro mode keeps ±1 % */
  is([s.p.diff,s.p.ok,p.p.ok],[-4,true,false],'a 4 g shortfall is inside the 10 % protein bar, not inside pro\'s 1 %');
  is([s.kcal.grade,s.f.grade],[2,2],'+350 is past twice ±125; +45 g fat past twice ±3.5');
});
t('protein in the soft mode: down to 90 % of the target is reached (S60), up to +10% over is fine, beyond either is not',()=>{
  const A=boot('2026-12-11T12:00:00');
  /* target 180 g: 0.9 × 180 = 162, 1.1 × 180 = 198 */
  eat(A,'2026-12-05',2500,161,70,288);eat(A,'2026-12-06',2500,162,70,288);
  eat(A,'2026-12-07',2500,179,70,288);eat(A,'2026-12-08',2500,198,70,288);eat(A,'2026-12-09',2500,199,70,288);
  is(['2026-12-05','2026-12-06','2026-12-07','2026-12-08','2026-12-09'].map(d=>A.dayEval(d,'soft').p.ok),[false,true,true,true,false],'161 · 162 (=−10%) · 179 · 198 (=+10%) · 199');
});
t('a small target keeps a band in units: fat 20 g has ±3 g, not ±1 g',()=>{is(Math.round(boot('2026-12-11T12:00:00').foodBand('f',20)*10)/10,3)});

t('the week report: 6 clean days of 7, Friday left out as incomplete; sums and means by hand',()=>{
  const A=boot('2026-12-14T09:00:00');week(A);
  const w=A.weekEval('2026-12-07','soft');
  is([w.n,w.excluded],[6,[{d:'2026-12-11',why:'partial'}]]);
  /* 2480+2560+2450+2850+2610+2390 = 15 340 against 6 × 2 500 = 15 000 */
  is([w.kcal.sum,w.kcal.goal,w.kcal.diff,w.kcal.pct,w.kcal.avg],[15340,15000,340,2.3,2557]);
  is([w.kcal.band,w.kcal.ok],[450,true],'±3% of 15 000');
  /* fat 463 g against 420: +43 g, +10.2% — out of the weekly band */
  is([w.f.sum,w.f.goal,w.f.pct,w.f.ok,w.f.avg],[463,420,10.2,false,77]);
  /* carbs 1 722 against 1 728 */
  is([w.c.sum,w.c.diff,w.c.ok],[1722,-6,true]);
  /* protein: 1 081 g, 180 a day; reached on Mon, Wed, Sat */
  is([w.p.avg,w.pHit,w.pShort.map(x=>x.diff)],[180,['2026-12-07','2026-12-09','2026-12-12'],[-2,-4,-1]]);
  /* |−20|+60+|−50|+350+110+|−110| = 700 → 117 a day, 4.7% of 2 500 */
  is([w.mad,w.madPct],[117,4.7]);
  is(w.inDay,['2026-12-07','2026-12-08','2026-12-09','2026-12-12','2026-12-13'],'soft: 5 of 6 in the day band');
  is(w.big,{d:'2026-12-10',k:'f',g:45,kcal:405});
  is(w.drift,null,'3 up, 3 down: no direction');
  is(A.weekEval('2026-12-07','pro').inDay,['2026-12-07'],'pro: only Monday within ±1%');
});
t('a day with a food that lacks a macro stays out, and says why',()=>{
  const A=boot('2026-12-14T09:00:00');week(A);
  A.addFood({date:'2026-12-13',t:13*60,name:'Brød',g:50,per:{kcal:250,p:9,f:3,c:null}});
  const w=A.weekEval('2026-12-07','soft');
  is([w.n,w.excluded.map(x=>x.why)],[5,['partial','gaps']]);
});
t('four days the same way is named; the band does not hide a direction',()=>{
  const A=boot('2026-12-14T09:00:00');
  ['2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11'].forEach(d=>eat(A,d,2610,180,72,300));
  const w=A.weekEval('2026-12-07','soft');
  is(w.drift,{dir:1,n:5});
  is(w.kcal.ok,false,'+110 × 5 = +550 on 12 500, past ±375: every day in its band, the week out of its own');
});

t('evening out: Mon–Thu +700 → the rest of the week averages 2 440, within 10% of its targets (−58 a day)',()=>{
  const A=boot('2026-12-11T09:00:00');
  eat(A,'2026-12-07',2600,180,70,300);eat(A,'2026-12-08',2600,180,70,300);eat(A,'2026-12-09',2600,180,70,300);eat(A,'2026-12-10',2900,180,70,300);
  /* +700 on Mon–Thu; the week's band is 3% of 17 500 = 525; the rest (Fri–Sun,
     7 500) may come to 7 500 − (700 − 525) = 7 325 → 2 441.7 a day → 2 440 */
  is(A.weekEval('2026-12-07','soft').even,{avg:2440,days:3,over:175});
});
t('evening out is said only when it fits: past 10% of the remaining targets, the overrun is stated and nothing more',()=>{
  const A=boot('2026-12-12T09:00:00');
  ['2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11'].forEach(d=>eat(A,d,2900,180,70,300));
  /* +2 000 by Friday; band 525; Sat–Sun would need 5 000 − 1 475 = 3 525 → 1 762 a day, 30% under */
  is(A.weekEval('2026-12-07','soft').even,{over:1475});
});
t('within the band, and in pro mode, there is no evening-out line at all',()=>{
  const A=boot('2026-12-11T09:00:00');week(A);
  is(A.weekEval('2026-12-07','soft').even,null,'+340 within ±525');
  is(A.weekEval('2026-12-07','pro').even,undefined);
});
t('the mode is a stored value; anything else reads as soft',()=>{
  const A=boot('2026-12-11T09:00:00');
  is(A.foodMode(),'soft');A.ST.settings.foodMode='pro';is(A.foodMode(),'pro');A.ST.settings.foodMode='x';is(A.foodMode(),'soft');
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
