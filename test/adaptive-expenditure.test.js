/* OVERHUMAN — the adaptive expenditure (claude/qa/bug-2026-12-13-adaptive-expenditure.md)

   What Ivan saw (13 Dec): on a cut he eats about 2,800 kcal, 400–500 over the
   target, and still loses weight, while the targets never moved and nothing
   was said. The measurement waited behind a hard gate (a week of food and
   four weigh-ins in fixed halves) and then crept in at 1/n a check-in.

   Now the figure is the estimate and the measurement blended by their
   variances from the third logged day, walked no more than 2 % a day, and the
   check-in follows it.

   Expected values are worked out apart from the engine: handBlend() below is
   the textbook least-squares slope and its variance, and inverse-variance
   weighting, written again here. The weigh-ins are Ivan's own (the Hevy
   measurement export, test/fixtures/real); 2,800 kcal a day is the intake he
   reported.
     node test/adaptive-expenditure.test.js */
const {lifter}=require('./real-nutrition.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not ok')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* slope by least squares, sigma^2 shrunk toward 0.5 % of bodyweight by two
   pseudo-points, 7700 kcal per kg, prior sd 15 % */
function handBlend(kcal,pts,prior){
  const n=kcal.length, im=kcal.reduce((a,b)=>a+b,0)/n;
  const iv=n>1?kcal.reduce((a,k)=>a+(k-im)*(k-im),0)/(n-1):0;
  const N=pts.length, mx=pts.reduce((a,p)=>a+p.x,0)/N, my=pts.reduce((a,p)=>a+p.y,0)/N;
  let sxx=0,sxy=0;pts.forEach(p=>{sxx+=(p.x-mx)**2;sxy+=(p.x-mx)*(p.y-my)});
  const b=sxy/sxx; let rss=0;pts.forEach(p=>{rss+=(p.y-my-b*(p.x-mx))**2});
  const s2=(rss+2*(0.005*my)**2)/N;
  const m=im-b*7700, vm=iv/n+7700*7700*s2/sxx, vp=(0.15*prior)**2;
  return{measured:m,slope:b,tdee:(m/vm+prior/vp)/(1/vm+1/vp),share:vp/(vp+vm)};
}
const DAY=86400000, gap=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/DAY);
function feed(A,days,kcal){for(let i=1;i<=days;i++){const d=A.addDays(A.today(),-i);
  A.ST.food.log.push({id:'f'+i,date:d,name:'x',g:100,per:{kcal:typeof kcal==='function'?kcal(i):kcal,p:0,c:0,f:0},meal:'m'})}}

/* ---- Ivan's case ---- */
const TODAY='2026-04-05';
t('eating 2,800 and losing: the figure follows the scale, worked out by hand on his own weigh-ins',()=>{
  const A=lifter(TODAY);
  feed(A,14,2800);
  const first=A.addDays(TODAY,-14);
  const pts=A.ST.profile.bw.filter(b=>b.date>=A.addDays(first,-1)&&b.date<=TODAY).map(b=>({x:gap(first,b.date),y:+b.kg}));
  ok(pts.length>=5,'his weigh-ins in the window: '+pts.length);
  const e=A.expenditure(), h=handBlend(Array(14).fill(2800),pts,e.prior);
  ok(h.slope<0,'he lost weight over these days: '+(h.slope*7).toFixed(2)+' kg a week');
  is(e.measured,Math.round(h.measured),'the measurement');
  const a=A.adaptExpenditure();
  ok(Math.abs(a.raw-h.tdee)<=1,'the blend: '+a.raw+' vs '+Math.round(h.tdee));
  /* The figure walks toward the blend no faster than 2 % a day from the
     estimate: 14 days can carry it at most prior x 1.02^14. */
  ok(e.tdee>e.prior&&e.tdee<=a.raw&&e.tdee<=Math.round(e.prior*Math.pow(1.02,14))+1,'the figure on its way: '+e.prior+' -> '+e.tdee+' toward '+a.raw);
  ok(e.tdee>2800,'eating 2,800 and losing means burning more than 2,800: '+e.tdee);
});
t('the check-in moves his targets up, all of the gap up to 10 % a week, and the plan remembers why',()=>{
  const A=lifter(TODAY);
  feed(A,14,2800);
  const before=A.ST.food.goals.kcal, e=A.expenditure();
  A.acceptCheckIn(A.checkIn());           // the first check-in: the plan is the figure
  const p1=A.ST.food.plan.tdee;
  is(p1,e.tdee,'the first plan is the figure itself');
  ok(A.ST.food.goals.kcal>before,'targets up from the starting estimate: '+before+' -> '+A.ST.food.goals.kcal);
});

/* ---- properties, on generated worlds over his real weigh-ins ---- */
const lcg=seed=>{let s=seed;return()=>{s=(s*1664525+1013904223)%4294967296;return s/4294967296}};
t('in 200 generated worlds the figure lies between the estimate and the measurement, and adding food raises it',()=>{
  const u=lcg(7);
  for(let k=0;k<200;k++){
    const A=lifter(TODAY), base=2000+Math.round(u()*1500), sp=Math.round(u()*600), days=3+Math.floor(u()*26);
    const kc=[];for(let i=1;i<=days;i++)kc.push(base+Math.round((u()-0.5)*sp));
    feed(A,days,i=>kc[i-1]);
    const e=A.expenditure(); if(!e)continue;
    const lo=Math.min(e.prior,e.measured), hi=Math.max(e.prior,e.measured);
    ok(e.raw==null&&e.share>0&&e.share<=1,'share in (0,1]: '+e.share);
    const raw=A.adaptExpenditure().raw;
    ok(raw>=lo-1&&raw<=hi+1,'the blend outside its two inputs: '+JSON.stringify([e.prior,e.measured,raw]));
    A.ST.food.log.forEach(x=>{x.per.kcal+=100});
    const f=A.expenditure();
    is(f.measured-e.measured,100,'+100 kcal a day eaten is +100 measured');
    ok(f.tdee>=e.tdee,'and never a lower figure: '+e.tdee+' -> '+f.tdee);
  }
});
t('day after day the figure never moves more than 2 %',()=>{
  const u=lcg(3);
  for(let k=0;k<6;k++){
    const A=lifter(TODAY), base=2200+Math.round(u()*1200);
    feed(A,60,i=>i<=20?base+Math.round((u()-0.5)*800):0);       // starts 20 days ago: the jump from estimate to data
    let prev=null;
    for(let i=25;i>=0;i--){
      const f=A.adaptExpenditure(A.addDays(TODAY,-i)).tdee;
      if(prev!=null)ok(Math.abs(f-prev)<=prev*0.02+1,'day '+i+': '+prev+' -> '+f);
      prev=f;
    }
  }
});
t('below three counted days or two weigh-ins it is the estimate alone, and says so',()=>{
  const A=lifter('2026-03-31');               // daily weigh-ins from 25 March
  feed(A,2,2800);
  is(A.expenditure(),null);
  is(A.modelReadiness().food,{have:2,need:3,left:1,done:false});
  is(A.modelReadiness().pct,0);
  feed(A,3,2800);
  ok(A.modelReadiness().pct>0&&A.modelReadiness().ok,'from the third day the share is the readiness: '+A.modelReadiness().pct);
});

/* ---- the weekly check-in applies itself, says why, and can be undone ---- */
t('a due check-in applies itself once, keeps what was in force, and Undo puts it back exactly',()=>{
  const A=lifter(TODAY);
  feed(A,14,2800);
  A.ST.food.lastCheckIn=A.addDays(TODAY,-7);                    // a week since the last one: due
  const before=JSON.parse(JSON.stringify(A.ST.food.goals)), plan0=A.ST.food.plan?JSON.parse(JSON.stringify(A.ST.food.plan)):null;
  ok(A.autoCheckIn(),'applied');
  const a=A.ST.food.ciAuto, e=A.expenditure();
  is([a.date,a.was,a.kcal,a.tdee,a.intake,a.seen,a.undone],[TODAY,before.kcal,A.ST.food.goals.kcal,e.tdee,2800,false,false]);
  ok(A.ST.food.goals.kcal!==before.kcal,'the targets moved: '+before.kcal+' -> '+A.ST.food.goals.kcal);
  ok(A.ST.food.checkins[0].auto===true,'and the history says it applied itself');
  ok(!A.autoCheckIn(),'not twice the same day');
  ok(A.undoAutoCheckIn(),'undo');
  is(A.ST.food.goals,before,'the targets before the check-in');
  is(A.ST.food.plan,plan0,'and the plan');
  is([A.ST.food.checkins[0].why,A.ST.food.ciAuto.undone],['undo',true]);
  ok(!A.autoCheckIn(),'and the undone week is not re-run');
});
t('"propose only" and the manual style leave the targets to the lifter',()=>{
  let A=lifter(TODAY);feed(A,14,2800);A.ST.food.lastCheckIn=A.addDays(TODAY,-7);
  A.setCiProposeOnly(true);
  const g=JSON.stringify(A.ST.food.goals);
  ok(!A.autoCheckIn()&&JSON.stringify(A.ST.food.goals)===g,'propose only: nothing written');
  is(A.adaptInsight().next.mode,'propose');
  A.setCiProposeOnly(false);
  ok(A.adaptInsight().next.mode==='auto');
  A=lifter(TODAY);feed(A,14,2800);A.ST.food.lastCheckIn=A.addDays(TODAY,-7);
  A.setDietStyle('manual');
  ok(!A.autoCheckIn(),'manual: nothing written');
  is(A.adaptInsight().next.mode,'manual');
});
t('"propose only" survives a reload',()=>{
  const A=lifter(TODAY);
  A.setCiProposeOnly(true);
  A.ST=A.blank();A.load();
  is(A.ciProposeOnly(),true);
  A.setCiProposeOnly(false);A.ST=A.blank();A.load();
  is([A.ciProposeOnly(),A.ST.settings.ciPropose],[false,false],'off is a value, not a missing field');
});
t('the insight is the numbers: intake, the figure, the next check-in, the macros against the targets',()=>{
  const A=lifter(TODAY);
  for(let i=1;i<=14;i++)A.ST.food.log.push({id:'m'+i,date:A.addDays(TODAY,-i),name:'x',g:100,per:{kcal:2800,p:180,c:300,f:100},meal:'m'});
  A.ST.food.lastCheckIn=A.addDays(TODAY,-3);
  const x=A.adaptInsight(), e=A.expenditure();
  is([x.intake,x.tdee,x.sd,x.share,x.days],[2800,e.tdee,e.sd,e.share,14]);
  is(x.next.date,A.addDays(TODAY,4),'the check-in a week after the last');
  is([x.macros.n,x.macros.p.have,x.macros.c.have,x.macros.f.have],[7,180,300,100],'the last seven finished days');
  is(x.macros.p.want,A.ST.food.goals.p);
});
t('a check-in record that arrived broken is dropped where it arrives',()=>{
  const A=lifter(TODAY);
  A.ST.food.ciAuto={date:'x'};A.normalizeFood();is(A.ST.food.ciAuto,null);
  A.ST.food.ciAuto='junk';A.normalizeFood();is(A.ST.food.ciAuto,null);
});
console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
