/* OVERHUMAN — a target typed by hand is the person's own (P0, 14 Dec).

   What was seen (Ivan's wife, live, uk): she typed her own calorie target in
   Food › "Targets by hand", and the Food card went on showing the app's
   "ціль 1 944". setManualTargets wrote the goals but left the style on
   'auto', so dayTargets → dayGoalsFloored raised any cut day under the floor
   to the floor (audit N1), and the next check-in would have replaced her
   number outright. The sheet said "until the next check-in".

   Now typing a target makes the style manual: the day shows the number as
   typed, check-ins and phase changes leave it alone, a reload keeps it, and a
   target under the safe minimum is said so on the card with the minimum —
   never replaced silently. "Back to automatic targets" undoes it.

   Real data: the owner's Hevy / Garmin history and weigh-ins
   (test/real-nutrition.js), clock on 9 Aug 2025, a man of 181 cm on a cut.
   The floor by hand (test/cut-floor-training.test.js, per-day trend):
   25 kcal × 0.85 × 86.89 kg + 569 kcal measured training = 2 415 kcal.
   1 500 typed, raised to the floor: 1 500 + ceil(915 / 4) × 4 = 2 416.

     node test/manual-target-mine.test.js                                    */
const {lifter}=require('./real-nutrition.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const DAY='2025-08-09', FLOOR=Math.round(25*0.85*86.89+569);       // 2 415
const MINE={kcal:1500,p:150,c:120,f:50};

t('precondition: the owner is on a cut with a floor of 2 415, and the app\'s own target is not hers',()=>{
  const A=lifter(DAY);
  is(A.curPhase().kind,'cut');
  ok(Math.abs(A.dayFloor()-FLOOR)<=1,'floor '+A.dayFloor());
});
t('she types 1 500: the day shows 1 500, not the floor (it showed the app\'s target)',()=>{
  const A=lifter(DAY);
  A.setManualTargets(MINE);
  is(A.dietStyle(),'manual');
  const d=A.dayTargets(A.today());
  is([d.kcal,d.p,d.c,d.f],[1500,150,120,50]);
  const ws=A.weekStart(A.today());
  for(let i=0;i<7;i++)is(A.dayTargets(A.addDays(ws,i)).kcal,1500,'every day of the week');
});
t('a check-in and a phase change leave her number alone',()=>{
  const A=lifter(DAY);
  A.setManualTargets(MINE);
  const c=A.checkIn(); if(c)A.acceptCheckIn(c);
  A.retarget();
  is(A.ST.food.goals.kcal,1500);
  is(A.dayTargets(A.today()).kcal,1500);
});
t('a reload keeps it: her number and that it is hers',()=>{
  const A=lifter(DAY);
  A.setManualTargets(MINE);
  A.ST=A.blank();A.load();
  is([A.dietStyle(),A.ST.food.goals.kcal],['manual',1500]);
});
t('under the safe minimum: the card has her number, the minimum and what it is made of',()=>{
  const A=lifter(DAY);
  A.setManualTargets(MINE);
  const u=A.manualUnderFloor();
  ok(u,'said');
  is(u.kcal,1500);
  ok(Math.abs(u.floor-FLOOR)<=1,'floor '+u.floor+' want '+FLOOR);
  is([u.perKg,u.ex],[25,569]);
  A.setManualTargets({kcal:2500,p:150,c:370,f:50});
  is(A.manualUnderFloor(),null,'2 500 is over the minimum: nothing to say');
});
t('the app\'s own targets never carry the note (it is about a number she typed)',()=>{
  const A=lifter(DAY);
  is(A.dietStyle(),'auto');
  is(A.manualUnderFloor(),null);
});
t('"Raise to the minimum" lifts it by carbohydrate and it stays hers',()=>{
  const A=lifter(DAY);
  A.setManualTargets(MINE);
  const fl=A.manualUnderFloor().floor;
  ok(A.raiseToFloor());
  const add=Math.ceil((fl-1500)/4);                        // 2 415: 229 g, 2 416 kcal
  is([A.ST.food.goals.kcal,A.ST.food.goals.c,A.ST.food.goals.p,A.ST.food.goals.f],[1500+add*4,120+add,150,50]);
  is(A.dietStyle(),'manual');
  is(A.manualUnderFloor(),null);
});
t('"Back to automatic targets": the style is auto and the app works the targets out again',()=>{
  const A=lifter(DAY);
  A.setManualTargets(MINE);
  A.autoTargets();
  is(A.dietStyle(),'auto');
  ok(A.ST.food.goals.kcal>=FLOOR,'the engine\'s target, held to the floor: '+A.ST.food.goals.kcal);
});
t('a target typed before this fix (style still auto) is recognised as hers where the state arrives',()=>{
  const A=lifter(DAY);
  A.setManualTargets(MINE);
  A.ST.food.style='auto';                 // what the old code left behind
  A.normalizeFood();
  is(A.dietStyle(),'manual');
  A.ST.food.style='auto';
  A.ST.food.goals.kcal=1600;              // targets changed since by something else
  A.normalizeFood();
  is(A.dietStyle(),'auto','only when the targets in force are the ones typed');
});
t('the note is said once per number: "Keep mine" hides it, a new number brings it back, a reload keeps the answer',()=>{
  const A=lifter(DAY);
  A.setManualTargets(MINE);
  ok(A.floorNoteShown(),'shown');
  A.dismissFloorNote();
  is(A.floorNoteShown(),null,'hidden after "Keep mine"');
  ok(A.manualUnderFloor(),'the fact itself is still known (the number is still under the floor)');
  A.ST=A.blank();A.load();
  is(A.floorNoteShown(),null,'still hidden after a reload');
  A.setManualTargets({kcal:1400,p:120,c:120,f:45});
  ok(A.floorNoteShown(),'a new number: said again');
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
