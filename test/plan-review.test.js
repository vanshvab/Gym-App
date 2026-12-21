/* OVERHUMAN — her plan, read against her days (Ivan, 14 Dec).

   A target the person set is her plan: the app never changes it by itself.
   It reads what happened around it and, when the numbers back it, offers ONE
   figure — Apply, or Keep mine.

   Real data: the owner's weigh-ins (Hevy measurement export,
   test/real-nutrition.js), clock on 5 Apr 2026 (fixture dates), a man of
   181 cm on the recommended cut (0.6 % a week); 2 800 kcal a day logged for
   14 days — the intake Ivan reported. By hand:
     pace       since 21 Dec the median of the slopes between every pair of the
                21 days' weigh-ins (Theil–Sen, so one bad reading cannot tip
                it): −1.40 kg a week (least squares said −1.35); the cut's band
                at 85.5 kg is −0.64 … −0.43, aim −0.6 % × 85.5 = −0.51 kg;
                off the band by 0.71 kg, more than the scale's noise (0.30)
                → 'fast'
     expenditure (measured): 2 800 + 1.8 kg × 7 700 / 14 days = 3 790
     figure     3 790 − 0.51 × 7 700 / 7 = 3 229 → 3 230 kcal

     node test/plan-review.test.js                                           */
const {lifter}=require('./real-nutrition.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const DAY='2026-04-05', MINE={kcal:2300,p:180,c:230,f:60};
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
t('losing 1.35 kg a week against an aim of 0.51: "fast", and the figure 3 230 by hand',()=>{
  const A=her(), r=A.planReview();
  /* Theil–Sen by hand: every pair of the 21 days' weigh-ins, the median slope */
  const pts=A.ST.profile.bw.filter(b=>b.date>=A.addDays(DAY,-21)&&b.date<=DAY).map(b=>[A.dayGap(A.addDays(DAY,-21),b.date),+b.kg]);
  const sl=[];pts.forEach((p,i)=>pts.slice(i+1).forEach(q=>{if(q[0]!==p[0])sl.push((q[1]-p[1])/(q[0]-p[0]))}));
  sl.sort((a,b)=>a-b);const med=sl.length%2?sl[(sl.length-1)/2]:(sl[sl.length/2-1]+sl[sl.length/2])/2;
  is(Math.round(med*7*100)/100,-1.4,'the median slope, kg a week');
  is([r.pace.status,r.pace.got,r.pace.aim,r.pace.lo,r.pace.hi],['fast',-1.4,-0.51,-0.64,-0.43]);
  is(r.tdee,Math.round(2800+1.8*7700/14),'measured expenditure');
  is(r.full,Math.round((3790-0.51*7700/7)/10)*10,'the figure the rate needs');
  /* one weekly step: a tenth of 2 300 = 230 kcal, under the 250 cap (S143) */
  is(r.sugg,2300+230,'this week\'s step');is(r.weeks,Math.ceil(930/230),'weeks to the full figure');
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
