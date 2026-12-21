/* OVERHUMAN — targets the person typed stay theirs after a check-in (audit B1,
   21 Dec), and Strategy's "protein consistently under plan" counts only the
   days the person called complete (audit B5).

   B1. What the person saw: targets typed by hand (2 500 kcal), a check-in
   accepted — from the check-in sheet or the weekly decision — and from the
   next day on every 2 500-kcal day was reported OVER, because the journal the
   day and week verdicts read (food.checkins → dayTargetOn) took the engine's
   2 000 although the targets in force never moved. Ivan, 21 Dec: «люди, які
   задають свої дані, вони не дуже хочуть підміни».

   B5. What the person saw: three complete days at 180 g of protein and four
   days marked "not complete" (600 kcal each) — Strategy said "Protein is
   consistently under plan … 101 g a day on average instead of 180".

   The owner's real weigh-ins, Hevy and Garmin history (test/real-nutrition.js);
   the food is a flat 2 600 kcal a day so the expected figures are by hand.  */
const R=require('./real-nutrition.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const DAY='2025-10-31';
function feed(A,n,kcal,marked){
  A.ST.food.log=[];A.ST.food.days={};
  for(let i=1;i<=n;i++){const d=A.addDays(DAY,-i), k=typeof kcal==='function'?kcal(i):kcal;
    A.ST.food.log.push({id:'x'+d,date:d,name:'meal',g:100,per:{kcal:k,p:k*180/2600,c:k*300/2600,f:k*75/2600}});
    if(marked&&marked(i))A.ST.food.days[d]={by:'me',ok:false}}
}
/* the same state on the next day: yesterday is then a finished day */
function nextDay(A,day){const B=R.boot(day+'T12:00:00');B.ST=JSON.parse(JSON.stringify(A.ST));return B}

t('hand-set 2 500 kcal: after accepting a check-in the next day is judged against 2 500, not the engine\'s figure',()=>{
  const A=R.lifter(DAY,{goal:'cut',phaseStart:'2025-08-01'});
  feed(A,40,2600);
  A.setManualTargets({kcal:2500,p:180,c:300,f:60});
  const c=A.checkIn(); ok(c&&c.kcal>0,'a check-in to accept');
  ok(c.kcal!==2500,'the engine proposes something else: '+c.kcal);
  ok(!A.checkInWrites(c),'accepting would not change hand-set targets');
  A.acceptCheckIn(c);
  is(A.ST.food.goals.kcal,2500,'the targets in force');
  const B=nextDay(A,'2025-11-02');
  is(B.dayTargetOn('2025-11-01').kcal,2500,'yesterday\'s target');
  is(B.dayTargets('2025-11-01').p,180,'yesterday\'s protein');
});
t('shared targets (macros): the journal holds the protein and fat the person keeps',()=>{
  const A=R.lifter(DAY,{goal:'cut',phaseStart:'2025-08-01'});
  feed(A,40,2600);
  A.setManualTargets({kcal:2500,p:200,c:250,f:70}); A.setDietStyle('macros');
  const c=A.checkIn(); ok(c&&c.kcal>0,'a check-in');
  ok(A.checkInWrites(c),'calories are the engine\'s under shared targets');
  A.acceptCheckIn(c);
  const B=nextDay(A,'2025-11-02'), d=B.dayTargetOn('2025-11-01');
  is(d.p,200,'protein');is(d.f,70,'fat');is(d.kcal,c.kcal,'calories');
  is(d.c,Math.round((c.kcal-200*4-70*9)/4),'carbs take the rest');
});
t('hand-set targets: the weekly report offers no calorie decision that would change nothing',()=>{
  const A=R.lifter(DAY,{goal:'cut',phaseStart:'2025-08-01'});
  feed(A,40,2600);
  A.setManualTargets({kcal:2500,p:180,c:300,f:60});
  const dec=A.weeklyDecisions({to:DAY});
  ok(!dec.some(x=>x.kind==='kcal'),JSON.stringify(dec));
});
t('four days marked incomplete: Strategy does not say protein is consistently under plan',()=>{
  const A=R.lifter(DAY,{goal:'maintain'});
  A.setManualTargets({kcal:2600,p:180,c:300,f:75});
  feed(A,7,i=>i<=3?2600:600,i=>i>3);
  const r=A.realVsPlan();
  is(r.days,3,'only the complete days');is(r.p,180,'their protein');
  const push=A.realPush();
  ok(push&&push.k==='ok',JSON.stringify(push));
});
console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
