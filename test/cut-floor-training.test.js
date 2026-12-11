/* OVERHUMAN — on a cut, the target and every day are held to ONE energy floor,
   the one with the measured cost of training in it.

   What was wrong (claude/qa/algo-audit-nutrition.md, N1): the calorie target
   was stopped at the allowance floor (30 kcal × fat-free mass, 5 of them set
   aside for training nobody measured), while every day was held to the floor
   with training measured (25 kcal × fat-free mass + the training). On the
   owner's real history the two differ by 200 kcal: target 2 300, floor 2 428,
   and the day split, finding no room, drew all seven days flat at 2 300 —
   128 kcal a day under the line the app says it never crosses.

   The data: the owner's real Hevy export, Garmin history and weigh-ins
   (test/fixtures/real, test/real-nutrition.js), clock on 9 Aug 2025 (fixture
   date; 7 Mar 2026 on the real calendar), a man of 181 cm, recommended cut.

   The expected floor is worked out here, independently of energy.js:
     trend      t += 0.25 × (kg − t) per weigh-in            (NUTRITION.md)
     resting    Mifflin–St Jeor 1990: 10 kg + 6.25 cm − 5 × 30 + 5, ÷ 1 440 a minute
     training   per activity: watch kcal − resting × minutes; a ride with
                power: W × s ÷ 1 000 − resting; a Hevy session on a day with
                no watch strength activity: (3.5 − 1) × kg × h   (Compendium
                2011, 02054)
     floor      25 × 0.85 × trend + mean of the 7 finished days   (DIET.SEX.m,
                FFM_ASSUME.m; docs/brain-spec.md §5.3)
   On these days: 2025-08-02…08 → 0, 1351, 799, 459, 0, 658, 727 kcal.

     node test/cut-floor-training.test.js                                    */
const {lifter}=require('./real-nutrition.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function near(a,b,d,m){if(!(Math.abs(a-b)<=d))throw new Error((m||'')+' got '+a+' want '+b+' ±'+d)}

const DAY='2025-08-09';
/* The independent side. */
function trendOn(A,day){
  const bw=A.ST.profile.bw.filter(b=>b.date<=day).slice().sort((x,y)=>x.date<y.date?-1:1);
  let tr=null;bw.forEach(b=>{tr=tr==null?b.kg:tr+0.25*(b.kg-tr)});return Math.round(tr*100)/100;
}
function trainingAboveRest(A,day,kg){
  const restMin=(10*kg+6.25*181-5*30+5)/1440;
  const acts=A.ST.activities.filter(a=>a.date===day);
  let k=0;
  acts.forEach(a=>{
    const min=+a.dur, rest=restMin*min;
    if((a.type==='bike'||a.type==='spin')&&+a.pw>0)k+=Math.max(0,a.pw*min*60/1000-rest);
    else k+=Math.max(0,+a.kcal-rest);
  });
  if(!acts.some(a=>a.type==='strength'))
    A.ST.sessions.filter(s=>s.date===day).forEach(s=>{k+=2.5*kg*s.durationMin/60});
  return k;
}
function floorByHand(A){
  const w=trendOn(A,A.today());
  const ex=[];for(let i=1;i<=7;i++){const d=A.addDays(A.today(),-i);ex.push(trainingAboveRest(A,d,trendOn(A,d)))}
  const mean=Math.round(ex.reduce((s,x)=>s+x,0)/7);
  return{w,mean,floor:Math.round(25*0.85*w+mean)};
}
const week=A=>{const ws=A.weekStart(A.today()),o=[];for(let i=0;i<7;i++)o.push(A.dayTargets(A.addDays(ws,i)));return o};

t('the owner\'s real week: the floor by hand is the floor the app holds days to',()=>{
  const A=lifter(DAY), h=floorByHand(A);
  near(h.w,87.38,0.005,'trend weight');
  near(h.mean,571,1,'training above rest, mean of 7 days');
  near(A.dayFloor(),h.floor,1,'floor');
});

t('the calorie target on a cut is not under that floor (it was 2 300 under 2 428)',()=>{
  const A=lifter(DAY), h=floorByHand(A);
  ok(A.ST.food.goals.kcal>=h.floor,'target '+A.ST.food.goals.kcal+' under the floor '+h.floor);
  /* by hand: estimate (10×87.38 + 6.25×181 − 150 + 5) × 1.55 = 2 883 → 2 880;
     asked 2 880 − 0.006 × 87.38 × 7 700/7 = 2 303 < floor → held at the floor,
     rounded up to ten: 2 430 */
  ok(A.ST.food.goals.kcal===Math.ceil(h.floor/10)*10,'target '+A.ST.food.goals.kcal+' want '+Math.ceil(h.floor/10)*10);
});

t('every day of that week is at or over the floor',()=>{
  const A=lifter(DAY), h=floorByHand(A);
  week(A).forEach((d,i)=>ok(d.kcal>=h.floor,'day '+i+' '+d.kcal+' under '+h.floor));
});

t('targets written three weeks earlier, before more training was measured: the days are still held to today\'s floor',()=>{
  const old=lifter('2025-07-12').ST.food.goals;            // the owner's real target that day
  const A=lifter(DAY), h=floorByHand(A);
  A.ST.food.goals=Object.assign({},old);
  ok(old.kcal<h.floor,'precondition: the old target '+old.kcal+' is under today\'s floor '+h.floor);
  const w=week(A);
  w.forEach((d,i)=>ok(d.kcal>=h.floor,'day '+i+' '+d.kcal+' under '+h.floor));
  /* the difference is carbohydrate: protein and fat as set */
  w.forEach(d=>{ok(d.p===old.p&&d.f===old.f,'protein and fat stay');ok((d.kcal-old.kcal)===(d.c-old.c)*4,'kcal and carbs move together')});
});

t('a target typed by hand stays as typed (the check-in says it is under the floor)',()=>{
  const A=lifter(DAY);
  A.setDietStyle('manual');A.setManualTargets({kcal:2000,p:190,c:200,f:60});
  week(A).forEach(d=>ok(d.kcal===2000,'manual day '+d.kcal));
});

t('property: any target from 1 600 to 3 400 kcal, any carbohydrate share — no cut day under the floor',()=>{
  const A=lifter(DAY), fl=A.dayFloor();
  let seed=11;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  for(let i=0;i<400;i++){
    const kcal=1600+Math.round(rnd()*1800), p=150+Math.round(rnd()*80), f=45+Math.round(rnd()*40);
    A.ST.food.goals={kcal,p,f,c:Math.max(0,Math.round((kcal-p*4-f*9)/4)),fib:30};
    week(A).forEach(d=>ok(d.kcal>=fl,'target '+kcal+': day '+d.kcal+' under '+fl));
  }
});

console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
