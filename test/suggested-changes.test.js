/* OVERHUMAN — Suggested changes for targets the person set (Ivan, 21 Dec:
   «ти пропонуєш їй зміну… і пропонувати людині застосувати зміни»,
   «періодичність… як MacroFactor», «A — на екрані Їжі»).

   What the person sees: hand-set targets stay as typed; once a week, on the
   check-in day, each change the numbers back is offered with Apply and Not
   now; Not now keeps it quiet for a week; Apply can be taken back; nothing is
   offered between check-ins.

   The weigh-ins, Hevy and watch history of test/real-nutrition.js;
   the food is a flat 2 600 kcal a day so the expected figures are by hand. */
const R=require('./real-nutrition.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const DAY='2025-09-28';
function setup(o){
  const A=R.lifter(DAY,{goal:'cut',phaseStart:'2025-06-29'});
  A.ST.food.log=[];
  for(let i=1;i<=40;i++){const d=A.addDays(DAY,-i);
    A.ST.food.log.push({id:'x'+d,date:d,name:'meal',g:100,per:{kcal:2600,p:180,c:300,f:75}})}
  A.setManualTargets({kcal:2500,p:180,c:300,f:60});
  if(o&&o.flat)A.ST.settings.cycleCarbs=false;
  return A;
}
function later(A,day){const B=R.boot(day+'T12:00:00');B.ST=JSON.parse(JSON.stringify(A.ST));return B}
/* the two that move the person's own numbers (goal and break have their own tests) */
const kinds=A=>A.suggList().filter(s=>s.kind==='kcal'||s.kind==='carb').map(s=>s.kind).join(',');
const all=A=>A.suggList().map(s=>s.kind).join(',');

t('check-in day: the calorie change is the measured burn plus the phase\'s rate, to ten',()=>{
  const A=setup(), r=A.planReview();
  ok(r&&r.tdee>0,'a measured burn');
  const s=A.suggList().find(x=>x.kind==='kcal'); ok(s,'a calorie change on offer');
  /* 7 700 kcal a kg, a week of 7 days; the phase's aim in kg a week */
  const raw=Math.round((r.tdee+r.pace.aim*7700/7)/10)*10, fl=A.dayFloor();
  /* never under the energy floor (dayFloor): on this history the floor binds */
  const want=fl>0&&raw<fl?Math.ceil(fl/10)*10:raw;
  ok(raw<fl,'the floor binds here: '+raw+' < '+fl);
  is(s.full,want,'the full figure');is(s.from,2500,'theirs');
  /* one weekly step: at most a tenth of 2 500 and at most 250 (S143) */
  const step=Math.min(2500-want,250);
  is(s.to,2500-step,'this week\'s step');is(s.weeks,Math.ceil((2500-want)/250),'weeks');
});
/* Ivan, 21 Dec, of 2 500 → 1 980 in one go: «Так ніхто не робить». The hand
   numbers the coordinator gave with his «Так, звісно, додавай таке обмеження». */
t('2 500 with a computed 1 980: 2 250 this week (the 250 cap), the rest in about 3 weeks',()=>{
  const A=setup(), s=A.kcalStep(2500,1980);
  is(s.to,2250);is(s.weeks,3);is(s.full,1980);
});
t('3 000 with a computed 2 400: 2 750 this week — a tenth would be 300, the cap is 250',()=>{
  const A=setup(), s=A.kcalStep(3000,2400);
  is(s.to,2750);is(s.weeks,Math.ceil(600/250));
});
t('1 600 with a computed 1 500: 1 500 at once (100 is under the cap of 160)',()=>{
  const A=setup(), s=A.kcalStep(1600,1500);
  is(s.to,1500);is(s.weeks,1);
});
t('a 40 kcal difference: nothing is suggested',()=>{
  const A=setup();
  is(A.kcalStep(2500,2460),null);is(A.kcalStep(2500,2540),null);
});
t('upwards the same: 2 300 with a computed 3 230 moves 230 (a tenth), five weeks in all',()=>{
  const A=setup(), s=A.kcalStep(2300,3230);
  is(s.to,2530);is(s.weeks,5);
});
t('after Apply the next step waits for the next check-in',()=>{
  const A=setup(); A.suggApply('kcal');
  is(kinds(A).indexOf('kcal'),-1,'not offered again the same week');
  const B=later(A,'2025-10-05');
  ok(kinds(B).indexOf('kcal')>=0,'a week later the next step is offered');
});
t('reading the suggestions writes nothing',()=>{
  const A=setup({flat:true}), before=JSON.stringify(A.ST);
  A.suggList();A.suggApplied();A.suggRoundOpen();A.suggNextDay();
  is(JSON.stringify(A.ST),before,'state');
});
t('targets the app works out (auto) get the check-in, not suggestions',()=>{
  const A=setup({flat:true}); A.ST.food.style='auto';
  is(kinds(A),'','nothing on offer');
});
t('between check-ins nothing is offered; the next round is a week after the check-in',()=>{
  const A=setup({flat:true});
  A.ST.food.lastCheckIn=DAY;
  ok(A.suggList().length>0,'the day the check-in is accepted still shows the round');
  const B=later(A,'2025-10-01');
  is(kinds(B),'','three days later: nothing');
  is(B.suggNextDay(),'2025-10-05','next round');
  const C=later(A,'2025-10-05');
  ok(C.suggRoundOpen(),'a week later the round opens again');
});
t('Not now: quiet for six days, back on the seventh only while the numbers still give it',()=>{
  const A=setup();
  ok(kinds(A).indexOf('kcal')>=0,'offered');
  A.suggNotNow('kcal');
  is(kinds(A).indexOf('kcal'),-1,'gone at once');
  is(kinds(later(A,'2025-10-04')).indexOf('kcal'),-1,'day 6');
  ok(kinds(later(A,'2025-10-05')).indexOf('kcal')>=0,'day 7, still supported');
  const D=later(A,'2025-10-05'); D.ST.food.goals.kcal=D.planReview().full;   // the person typed the full figure themselves
  is(kinds(D).indexOf('kcal'),-1,'day 7, nothing left to change');
});
t('Apply calories: protein and fat stay, the difference goes to carbs, and it can be taken back',()=>{
  const A=setup(), s=A.suggList().find(x=>x.kind==='kcal');
  ok(A.suggApply('kcal'),'applied');
  const g=A.ST.food.goals;
  is(g.kcal,s.to,'calories');is(g.p,180,'protein');is(g.f,60,'fat');
  is(g.c,300+Math.round((s.to-2500)/4),'carbs');
  is(A.dietStyle(),'manual','still theirs');
  is(later(A,'2025-09-29').dayTargetOn('2025-09-28').kcal,s.to,'the journal holds the applied target');
  const a=A.suggApplied(); is(a.length,1,'applied card');is(a[0].back,2500,'undo to');
  ok(A.suggUndo('kcal'),'undone');
  is(A.ST.food.goals.kcal,2500,'calories back');is(A.ST.food.goals.c,300,'carbs back');
  is(kinds(A).indexOf('kcal'),-1,'taken back counts as answered this week');
});
t('a number typed after Apply is theirs: no undo offered',()=>{
  const A=setup(); A.suggApply('kcal');
  A.setManualTargets({kcal:2300,p:180,c:300,f:60});
  is(A.suggApplied().length,0,'no undo');
});
t('carbs: a flat split while training — the change keeps the week\'s total and only moves it',()=>{
  const A=setup({flat:true}), s=A.suggCarb();
  ok(s,'a carb change on offer');
  ok(s.days>0&&s.days<7,'training and rest days: '+s.days);
  ok(s.hi>300&&s.lo<300,'training above, rest below 300 g: '+s.hi+' / '+s.lo);
  /* each day held within 0.75 – 1.75 of the mean (S04, FUEL.LO/HI) */
  ok(s.lo>=Math.ceil(0.75*300)&&s.hi<=Math.floor(1.75*300),'bounds');
  const ws=A.weekStart(DAY); let sum=0, dl=A.weekDeload(ws);
  for(let i=0;i<7;i++)sum+=A.dayTargets(A.addDays(ws,i),true).c;
  if(!dl)is(sum,7*300,'week total');
  ok(A.suggApply('carb'),'applied');
  is(A.ST.settings.cycleCarbs,true,'split on');
  is(A.suggCarb(),null,'not offered again');
  ok(A.suggUndo('carb'),'undone');
  is(A.ST.settings.cycleCarbs,false,'split off again');
});
t('carbs are not offered to someone whose split is already on',()=>{
  const A=setup();
  is(A.suggCarb(),null,'split on by default');
});

/* ---------- the goal changes only knowingly (Ivan, 21 Dec) ---------- */
t('every tap on the card leaves the cut a cut: calories and carbs move, the goal does not',()=>{
  const A=setup({flat:true}), log0=(A.ST.phlog||[]).length;
  A.ST.profile.goalW=60;                                // far below: no goal card
  ok(A.suggApply('carb'),'carbs');ok(A.suggApply('kcal'),'calories');
  ok(A.suggUndo('kcal'));ok(A.suggUndo('carb'));
  A.suggNotNow('kcal');A.suggNotNow('carb');A.suggNotNow('break');
  is(A.curPhase().kind,'cut','phase');is(A.ST.profile.goal,'cut','goal');
  is((A.ST.phlog||[]).slice(log0).filter(x=>/switchGoal|startPhase|planPhase/.test(x.who)).length,0,'no phase written');
});
t('goal weight reached on a cut: the card says so with numbers and offers maintenance, and only the confirmation changes it',()=>{
  const A=setup(), w=A.trendAt(A.trendSeries(30),DAY);
  A.ST.profile.goalW=Math.round((w+0.5)*10)/10;        // the trend is under the goal
  const g=A.suggList().find(x=>x.kind==='goal'); ok(g,'offered');
  is(A.suggList().some(x=>x.kind==='kcal'),false,'no calorie step for the old goal beside it');
  is([g.from,g.to,g.gw],['cut','maintain',A.ST.profile.goalW]);
  is(g.w,Math.round(w*10)/10,'the trend, to 0.1 kg');
  is(A.suggApply('goal'),false,'no Apply for a goal');
  is(A.curPhase().kind,'cut','nothing changed by the card');
  const v=A.goalPreview('maintain'); is([v.from,v.to,v.mine,v.kcalFrom],['cut','maintain',true,2500]);
  A.goalChange('maintain',0);
  is(A.curPhase().kind,'maintain');is(A.ST.food.goals.kcal,2500,'hand-set calories stay theirs');
  ok(A.ST.phlog.some(x=>x.who==='switchGoal'&&x.kind==='maintain'),'in the phase journal');
});
t('weeks to the goal weight at the phase\'s rate, by hand',()=>{
  const A=setup(), w=A.trendAt(A.trendSeries(30),DAY), aim=A.planReview().pace.aim;
  A.ST.profile.goalW=Math.round((w-3)*10)/10;
  is(A.goalWeeks(aim),Math.ceil(Math.abs((A.ST.profile.goalW-w)/aim)));
  A.ST.profile.goalW=w+3; is(A.goalWeeks(aim),0,'the wrong side of the goal: no claim');
});
/* ---------- the maintenance bridge (Ivan, 21 Dec) ---------- */
t('cut → bulk with a 2-week bridge: maintenance 28 Sep – 11 Oct, the bulk from 12 Oct, by hand',()=>{
  const A=setup(), o=A.bridgeOffer('cut','bulk');
  is(JSON.stringify(o.weeks),'[2,4]');is(o.rec,4,'a 13-week cut: 4 weeks marked');
  A.goalChange('bulk',2);
  const ph=A.curPhase(); is([ph.kind,ph.start,ph.weeks],['maintain','2025-09-28',2]);
  is([ph.next.kind,ph.next.start,ph.next.bridge],['bulk','2025-10-12',true]);
  ok(ph.at>0&&ph.next.at>0,'both stamped');
  is(JSON.stringify(A.bridgeNow()),JSON.stringify({week:1,weeks:2,next:'bulk',start:'2025-10-12',last:'2025-10-11'}));
  ok(A.ST.phlog.some(x=>x.who==='startPhase'&&x.kind==='maintain')&&A.ST.phlog.some(x=>x.who==='planPhase'),'journal');
  const B=later(A,'2025-10-05'); is(B.bridgeNow().week,2,'a week later: week 2 of 2');
  const C=later(A,'2025-10-12'); ok(C.phaseDue(),'the day comes');is(C.curPhase().kind,'bulk');
});
t('hand-set calories after a bridge: untouched by the change; any later step at most 250',()=>{
  const A=setup(); A.goalChange('bulk',2);
  is(A.ST.food.goals.kcal,2500,'theirs, untouched by the change');
  const r=A.planReview();
  ok(!r||!r.sugg||Math.abs(r.sugg-2500)<=250,'a step of '+(r&&r.sugg?r.sugg-2500:0));
});
t('«No break» is still stepped: the app\'s own targets move at most one step a week',()=>{
  const A=setup(); A.ST.food.style='auto'; A.retarget();
  const before=A.ST.food.goals.kcal, full=A.goalPreview('bulk').kcalTo;
  ok(full-before>250,'a jump of '+(full-before)+' kcal would have happened');
  A.goalChange('bulk',0);
  is(A.curPhase().kind,'bulk');
  const cap=Math.floor(Math.min(before*0.10,250)/10)*10;
  is(A.ST.food.goals.kcal,before+cap,'one step');
  const B=later(A,'2025-10-05'); B.retarget();
  is(B.ST.food.goals.kcal,Math.min(full,before+2*cap),'a week later, the second step');
});
t('a reload mid-bridge keeps the week',()=>{
  const A=setup(); A.goalChange('bulk',4);
  const B=later(A,'2025-10-19'); B.normalizeFood();
  is(JSON.stringify(B.bridgeNow()),JSON.stringify({week:4,weeks:4,next:'bulk',start:'2025-10-26',last:'2025-10-25'}));
});
t('a diet break from week 8 of a cut: 1 or 2 weeks, then the same cut at the same rate',()=>{
  const A=setup(); const o=A.breakOffer();
  is(o.weeksIn,13);is(JSON.stringify(o.weeks),'[1,2]');is(o.rec,2,'13 weeks: 2 marked');
  const pre=A.curPhase().preset;
  A.dietBreak(1);
  const ph=A.curPhase(); is([ph.kind,ph.next.kind,ph.next.start,ph.next.preset],['maintain','cut','2025-10-05',pre]);
  const B=R.lifter('2025-09-25',{goal:'cut',phaseStart:'2025-08-01'});
  is(B.breakOffer(),null,'week 7: not yet');
});
/* ---------- protein and the trend (Ivan's rules 4 and 5, 21 Dec) ---------- */
t('protein does not drop when calories drop: 84 kg, maintenance 2 600 → cut 2 100, by hand',()=>{
  const A=setup();
  const m=A.dietMacros({kcal:2600,weight:84,kind:'maintain',meals:4});
  const c=A.dietMacros({kcal:2100,weight:84,kind:'cut',pct:0.6,meals:4});
  is(m.p,Math.round(2.0*84),'maintenance: 2.0 g/kg');is(c.p,Math.round(2.2*84),'cut, lean mass unknown: 2.2 g/kg');
  ok(c.f<m.f||c.c<m.c,'fat and carbs take the cut');
});
t('one outlier weigh-in does not make a suggestion',()=>{
  const A=setup(); A.ST.profile.goalW=null;
  const before=A.suggList().map(s=>[s.kind,s.to]);
  A.addBW(A.trendAt(A.trendSeries(30),DAY)-3,A.addDays(DAY,-1));      // one more reading, the day before, 3 kg under the trend
  const after=A.suggList().map(s=>[s.kind,s.to]);
  is(after.map(x=>x[0]),before.map(x=>x[0]),'the same suggestions');
  /* the safe minimum follows the trend weight: read raw, 3 kg are 25 × 0.85 × 3 = 64 kcal; the trend lets through one 10-kcal step at most */
  after.forEach((x,i)=>ok(Math.abs((x[1]||0)-(before[i][1]||0))<=10,x[0]+' '+before[i][1]+' → '+x[1]));
});
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
