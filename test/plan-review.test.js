/* OVERHUMAN — her plan, read against her days (Ivan, 14 Dec).

   A target the person set is her plan: the app never changes it by itself.
   It reads what happened around it and, when the numbers back it, offers ONE
   figure — Apply, or Keep mine.

   The data: the weigh-ins of test/real-nutrition.js, clock on 7 Nov 2025, a man
   of 176 cm on the recommended cut (0.6 % a week); 2 800 kcal a day logged for
   14 days. By hand:
     pace       the 21 days hold 80.6, 81, 79.9, 80.7, 79.5, 79 and 78.6 kg on
                days 1, 4, 7, 9, 13, 17 and 20; the median of the slopes between
                every pair (Theil–Sen, so one bad reading cannot tip it) is
                −0.1167 kg a day = −0.82 kg a week; the cut's band at 78.91 kg
                is −0.60 … −0.40, aim −0.6 % of the weight = −0.48 kg; off the band
                by more than the scale's noise → 'fast'
     expenditure (measured over 28 days): 2 800 + 2.2 kg × 7 700 / 28 = 3 405
     figure     3 405 − 0.48 × 7 700 / 7 = 2 877 → 2 880 kcal

     node test/plan-review.test.js                                           */
const {lifter}=require('./real-nutrition.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const DAY='2025-11-07', MINE={kcal:2300,p:180,c:230,f:60};
function her(){
  const A=lifter(DAY);
  for(let i=1;i<=14;i++)A.ST.food.log.push({id:'q'+i,date:A.addDays(DAY,-i),name:'x',g:100,per:{kcal:2800,p:180,c:300,f:100},meal:'m'});
  A.setManualTargets(MINE);
  return A;
}

t('the app\'s own targets get no review: the check-in follows them',()=>{
  const A=her();A.autoTargets();
  is(A.planReview(),null);
});
t('losing 0.82 kg a week against an aim of 0.48: "fast", and the figure 2 880 by hand',()=>{
  const A=her(), r=A.planReview();
  /* Theil–Sen by hand: every pair of the 21 days' weigh-ins, the median slope */
  const pts=A.ST.profile.bw.filter(b=>b.date>=A.addDays(DAY,-21)&&b.date<=DAY).map(b=>[A.dayGap(A.addDays(DAY,-21),b.date),+b.kg]);
  const sl=[];pts.forEach((p,i)=>pts.slice(i+1).forEach(q=>{if(q[0]!==p[0])sl.push((q[1]-p[1])/(q[0]-p[0]))}));
  sl.sort((a,b)=>a-b);const med=sl.length%2?sl[(sl.length-1)/2]:(sl[sl.length/2-1]+sl[sl.length/2])/2;
  is(Math.round(med*7*100)/100,-0.82,'the median slope, kg a week');
  is([r.pace.status,r.pace.got,r.pace.aim,r.pace.lo,r.pace.hi],['fast',-0.82,-0.48,-0.6,-0.4]);
  is(r.tdee,Math.round(2800+2.2*7700/28),'measured expenditure');
  is(r.full,Math.round((3405-0.48*7700/7)/10)*10,'the figure the rate needs');
  /* one weekly step: a tenth of 2 300 = 230 kcal, under the 250 cap (S143) */
  is(r.sugg,2300+230,'this week\'s step');is(r.weeks,Math.ceil(580/230),'weeks to the full figure');
  is(r.kcal,2300,'her own target, as she set it');
});
t('reading never changes her target',()=>{
  const A=her(), before=JSON.stringify(A.ST.food.goals);
  A.planReview();A.reviewShown();
  is(JSON.stringify(A.ST.food.goals),before);
  is(A.dietStyle(),'manual');
});
t('Apply: the figure becomes her target and stays hers (carbohydrate takes the difference)',()=>{
  const A=her();
  ok(A.applyReview());
  is([A.ST.food.goals.kcal,A.ST.food.goals.p,A.ST.food.goals.c,A.ST.food.goals.f],[2530,180,230+Math.round(230/4),60]);
  is(A.dietStyle(),'manual');
  is(A.planReview().sugg,2530+250,'the next step: a tenth of 2 530 is over the 250 cap');
});
t('Keep mine: the same offer is not made again; a reload keeps the answer',()=>{
  const A=her();
  ok(A.reviewShown(),'offered');
  A.keepMineReview();
  is(A.reviewShown(),null);
  A.ST=A.blank();A.load();
  is(A.reviewShown(),null,'after a reload');
  is(A.ST.food.goals.kcal,2300,'her number untouched');
});
t('the macros style is hers too: Apply keeps it macros',()=>{
  const A=her();A.setDietStyle('macros');
  ok(A.planReview(),'reviewed');
  A.applyReview();
  is(A.dietStyle(),'macros');
});
t('too little data: no weigh-ins in three weeks → silence',()=>{
  const A=her();A.ST.profile.bw=[];
  is(A.planReview(),null);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
