/* OVERHUMAN — the check-in is due on the seventh day (claude/qa/algo-audit-nutrition.md, N12).

   The plan may move again seven days after the last check-in
   (DIET.LOOP.minDays, dietCorrect: "soon" below 7). checkInDue() said
   "due" only on the eighth day, so on the seventh the Strategy tile counted
   7 of 7 and read "in 0 days" with nothing due. By hand: last check-in on
   4 Dec, clock on 11 Dec → 7 days → due; on 5 Dec → 6 days → not due.
   The lifter is the owner's real history (test/real-nutrition.js).

     node test/checkin-due.test.js                                            */
const {lifter}=require('./real-nutrition.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
const A=lifter('2025-08-09');
const due=back=>{A.ST.food.lastCheckIn=A.addDays('2025-08-09',-back);return A.checkInDue()};
t('6 days after the last check-in: not due',()=>is(due(6),false));
t('7 days after: due — the day the plan may move again',()=>{
  is(due(7),true);
  is(A.dietCorrect({plan:{tdee:2800,n:3},measured:2700,se:50,daysSince:7,daysIn:60,window:28}).why!=='soon',true,'and the correction agrees');
});
t('8 days after: due',()=>is(due(8),true));
t('never checked in: due',()=>{A.ST.food.lastCheckIn=null;is(A.checkInDue(),true)});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
