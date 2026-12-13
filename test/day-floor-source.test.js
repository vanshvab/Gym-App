/* OVERHUMAN — which floor a cut day is held to (claude/qa/algo-audit-nutrition.md N2, N3).

   N2. dayFloor() asked profile.goal whether this is a cut. The decision is the
   phase (ST.food.phase.kind); profile.goal is a second copy of it that can lag
   behind after a sync (curPhase only puts it right when something calls it).
   With the phase on a cut and the copy still saying "maintain", the floor
   was 0 and the rest days of the owner's real week fell to 2 064 kcal.

   N3. Once a plan was written, its stored floor was the floor for good. The
   owner's real plan of 12 Jul 2025 (fixture dates) stored 2 192 kcal; four
   weeks later, with more training measured, the floor is 2 415 and the days
   were held to the old 2 192.

   Real data: test/real-nutrition.js (Hevy, Garmin, weigh-ins), clock on 9 Aug
   2025. The floor today is worked out by hand in test/cut-floor-training.test.js
   (25 × 0.85 × 86.89 + 569 = 2 415 on the per-day trend); it is asserted again here from its parts.

     node test/day-floor-source.test.js                                        */
const {lifter}=require('./real-nutrition.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const DAY='2025-08-09', FLOOR=Math.round(25*0.85*86.89+569);    // 2 415 (per-day trend, 0f0bfbf)
const week=A=>{const ws=A.weekStart(A.today()),o=[];for(let i=0;i<7;i++)o.push(A.dayTargets(A.addDays(ws,i)));return o};

t('N2: the phase is a cut and profile.goal still says maintain — the days are still held to the floor',()=>{
  const A=lifter(DAY);
  A.ST.profile.goal='maintain';
  ok(A.ST.food.phase.kind==='cut','precondition: the phase is a cut');
  ok(A.dayFloor()===FLOOR,'floor '+A.dayFloor()+' want '+FLOOR);
  week(A).forEach((d,i)=>ok(d.kcal>=FLOOR,'day '+i+' '+d.kcal+' under '+FLOOR));
});

t('N2: the phase is a bulk and profile.goal still says cut — no cut floor',()=>{
  const A=lifter(DAY,{goal:'bulk'});
  A.ST.profile.goal='cut';
  ok(A.dayFloor()===0,'a bulk has no cut floor: '+A.dayFloor());
});

t('N3: a plan written four weeks ago stored a lower floor — the days are held to today\'s',()=>{
  const then=lifter('2025-07-12');
  then.ST.food.plan={tdee:2890,n:1,held:0,date:then.today(),kcal:then.ST.food.goals.kcal,floor:null};
  then.retarget();
  const stored=then.ST.food.plan.floor, goals=Object.assign({},then.ST.food.goals);
  ok(stored>0&&stored<FLOOR,'precondition: the stored floor '+stored+' is under today\'s '+FLOOR);
  const A=lifter(DAY);
  A.ST.food.plan=Object.assign({},then.ST.food.plan);A.ST.food.goals=goals;
  ok(A.dayFloor()===FLOOR,'floor '+A.dayFloor()+' want '+FLOOR);
  week(A).forEach((d,i)=>ok(d.kcal>=FLOOR,'day '+i+' '+d.kcal+' under '+FLOOR));
});

t('N3: a stored floor higher than today\'s still holds (the plan is the decision)',()=>{
  const A=lifter(DAY);
  A.ST.food.plan={tdee:2900,n:2,held:0,date:A.addDays(DAY,-3),kcal:2500,floor:2500};
  ok(A.dayFloor()===2500,'floor '+A.dayFloor());
});

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
