/* When to eat.

   The thing worth guarding here is restraint: this file must not grow into
   an anabolic-window machine. Every window it draws has to come from the
   person's own wake, sleep and training time, and the only hour it ever
   discourages is the one at lights-out — and for sleep, not for muscle. */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','public','js','domain','meal-windows.js'),'utf8');
let SAVED=0;
const ST={settings:{}};
const A=new Function('ST','save','mealsPerDay','fnum','return (function(){'+src+
  ';return{MW_LONG,MW_NEAR,mwState,mwEdit,mwOn,setMwOn,setMwTime,setMwBreakfast,mwAwake,mwIsAwake,'+
  'mwAwakeLen,mwMeals,mealWindows,mealGaps,mealReminders,mealAdvice,MW_TIPS,mwTip,mwSleepOk,mwHourProblems,mwMealWord}})()')(
  ST,function(){SAVED++},function(){return 4},function(n){return String(n)});

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);
  if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const mwState2=(f,l,s)=>({first:f,last:l,sleep:s});
const hhmm=m=>(m/60|0)+':'+String(m%60).padStart(2,'0');
/* first meal, last meal, training — the three things a person can answer
   without thinking. Bedtime only places the one discouraged hour. */
function reset(first,last,tr,sleep){ST.settings={meal:{on:true,breakfast:first<11*60,
  first:first,last:last,sleep:sleep===undefined?23*60:sleep,train:tr===undefined?null:tr}}}

t('off until it is asked for: no colours on a timeline nobody configured',()=>{
  ST.settings={};
  ok(!A.mwOn(),'a colour nobody asked for is noise');
  is(A.mealReminders([], '2026-12-03'),[],'and nothing is scheduled either');
});

t('the eating day runs between the two meals the person named, past midnight included',()=>{
  reset(8*60,21*60);
  is(A.mwAwake(A.mwState()),[[480,1260]]);
  is(A.mwAwakeLen(A.mwState()),780,'13 hours');
  reset(12*60,1*60,null,2*60);            // night shift: eats noon to 01:00
  is(A.mwAwake(A.mwState()),[[720,1440],[0,60]]);
  is(A.mwAwakeLen(A.mwState()),780,'the same 13 hours, shifted');
  ok(A.mwIsAwake(A.mwState(),30),'half past midnight is inside this person\'s day');
  ok(!A.mwIsAwake(A.mwState(),8*60),'and eight in the morning is not');
});

t('the hours the person named are kept exactly; the rest are proposed',()=>{
  reset(8*60,21*60);
  const g=A.mwMeals(A.mwState(),4);
  is(hhmm(g[0]),'8:00','breakfast is at the hour he said, not where an even split prefers');
  is(hhmm(g[3]),'21:00','and so is the last one');
  const gaps=[g[1]-g[0],g[2]-g[1],g[3]-g[2]];
  ok(Math.max.apply(null,gaps)-Math.min.apply(null,gaps)<=1,'the proposed ones are even: '+gaps.join(','));
});

t('everyone has a different schedule, so nothing is held to be a good hour',()=>{
  /* The same four meals for three people who live differently: no clock hour
     appears in all three plans by virtue of being a "good" hour. */
  reset(6*60,19*60);          const early=A.mwMeals(A.mwState(),4).map(hhmm);
  reset(12*60,1*60,null,2*60);const night=A.mwMeals(A.mwState(),4).map(hhmm);
  reset(10*60,22*60);         const late =A.mwMeals(A.mwState(),4).map(hhmm);
  is(early[0],'6:00'); is(night[0],'12:00'); is(late[0],'10:00');
  const shared=early.filter(h=>night.indexOf(h)>=0&&late.indexOf(h)>=0);
  is(shared,[],'no hour is special in itself: '+JSON.stringify([early,night,late]));
});

t('skipping breakfast moves the first meal instead of arguing about it',()=>{
  reset(8*60,21*60);
  A.setMwBreakfast(false);
  ok(A.mwState().first>=11*60,'the day now starts at midday, editable');
  const adv=A.mealAdvice({meals:4,bw:80});
  ok(adv.some(a=>/Сніданку немає/.test(a.t)),'and it is not treated as a mistake');
  A.setMwBreakfast(true);
  is(A.mwState().first,8*60,'turning it back on restores a morning hour');
});

t('more meals means shorter gaps, which is the whole point of the setting',()=>{
  reset(7*60,23*60);
  const gap=n=>{const m=A.mwMeals(A.mwState(),n);return m[1]-m[0]};
  ok(gap(6)<gap(4),'six meals sit closer than four');
  ok(gap(3)>gap(5),'and three further apart than five');
  is(A.mwMeals(A.mwState(),99).length,8,'clamped at eight');
  is(A.mwMeals(A.mwState(),1).length,2,'and at two');
});

t('hours outside the eating day are not a bad time to eat',()=>{
  reset(8*60,21*60);
  const w=A.mealWindows({meals:4});
  is(w[3].kind,'off','three in the morning is not "avoid"');
  is(w[4].kind,'off');
  ok(w.filter(h=>h.kind==='off').length>=7,'the night is marked off');
});

t('training moves the best hours, and nothing else does',()=>{
  reset(8*60,21*60);
  const noTrain=A.mealWindows({meals:4,train:null});
  is(noTrain.filter(h=>h.kind==='best').length,0,'no training time, no best hours');
  const w=A.mealWindows({meals:4,train:18*60});
  is(w[17].kind,'best','the hour before');
  /* An 18:00 session runs to about 19:15, and then there is getting out,
     home and something hot — half an hour at the very least. This test used
     to expect 19:00 and so wrote the mistake down: it marked an hour the
     person is still training in. The first hour that is wholly past the
     session and the journey is 20:00. */
  is(w[19].kind==='best',false,'19:00 is still the session and the way home');
  is(w[20].kind,'best','the first hour anybody could really eat');
  is(w[21].kind,'best','and the one after it');
  ok(w[17].why.length>10,'with a reason, not just a colour');
  /* and if he trains in the morning the colours move with him */
  const am=A.mealWindows({meals:4,train:9*60});
  is(am[11].kind,'best','morning training colours the morning');
  is(am[17].kind==='best',false,'and leaves the evening alone');
});

t('the only discouraged hour is lights-out, and it says why',()=>{
  reset(8*60,21*60);
  const w=A.mealWindows({meals:4,train:18*60});
  is(w[22].kind,'avoid','the last waking hour, not the hour spent asleep');
  is(w[23].kind,'off','23:00 with a 23:00 bedtime is an hour nobody is in');
  ok(/сон/i.test(w[22].why),'the reason is sleep, not muscle: '+w[22].why);
  ok(w.filter(h=>h.kind==='avoid').length<=1,'never more than one discouraged hour');
  /* and it follows the bedtime rather than sitting on a fixed clock hour */
  /* his own last meal always wins the hour it is in — being told not to eat
     at the hour you just said you eat is not advice. The discouraged hour is
     the one AFTER it, still awake. */
  reset(12*60,23*60,null,2*60);
  const late=A.mealWindows({meals:4});
  is(late[1].kind,'avoid','to bed at 02:00 puts it at 01:00');
  is(late[23].kind,'good','and leaves his stated last meal alone');
});

t('a long gap between meals is reported, a normal one is not',()=>{
  reset(8*60,21*60);
  const log=[{date:'2026-12-03',min:8*60},{date:'2026-12-03',min:11*60},
             {date:'2026-12-03',min:18*60}];
  const g=A.mealGaps(log,'2026-12-03');
  is(g.length,1,'one gap worth seeing');
  is(g[0].from,11*60); is(g[0].to,18*60); is(g[0].hours,7);
  is(A.mealGaps([{date:'2026-12-03',min:8*60},{date:'2026-12-03',min:11*60}],'2026-12-03').length,0,
    'three hours is not a gap');
});

t('a gap that is mostly sleep is not a gap',()=>{
  reset(8*60,21*60);
  /* last night's late meal to this morning's breakfast crosses the night */
  const log=[{date:'2026-12-03',min:20*60},{date:'2026-12-03',min:1*60}];
  is(A.mealGaps(log,'2026-12-03').length,0,'the night is not a missed meal');
});

t('a reminder is only for a meal that was not eaten near its time',()=>{
  reset(8*60,21*60);
  const plan=A.mwMeals(A.mwState(),4);
  const all=A.mealReminders([],'2026-12-03',{meals:4});
  is(all.length,4,'nothing logged, every meal still due');
  /* eating within the grace period clears it, even half an hour off plan */
  const near=A.mealReminders([{date:'2026-12-03',min:plan[0]+40}],'2026-12-03',{meals:4});
  is(near.length,3,'a meal half an hour off plan is on plan');
  const far=A.mealReminders([{date:'2026-12-03',min:plan[0]+A.MW_NEAR+10}],'2026-12-03',{meals:4});
  is(far.length,4,'and one well outside it is not');
});

t('a reminder never points at an hour the timeline did not mark',()=>{
  reset(12*60,1*60,19*60,2*60);
  const w=A.mealWindows({meals:5,train:19*60});
  A.mealReminders([],'2026-12-03',{meals:5}).forEach(m=>{
    const k=w[Math.floor(m/60)].kind;
    ok(k!=='off'&&k!=='avoid','reminder at '+hhmm(m)+' lands on a "'+k+'" hour');
  });
});

t('a time outside the clock is folded, not stored as nonsense',()=>{
  reset(8*60,21*60);
  A.setMwTime('first',25*60);  is(A.mwState().first,60,'25:00 is 01:00');
  A.setMwTime('first',-60);    is(A.mwState().first,23*60,'-01:00 is 23:00');
  A.setMwTime('train','');    is(A.mwState().train,null,'cleared, not zeroed');
  A.setMwTime('nonsense',5);  ok(!('nonsense' in A.mwState()),'unknown keys are refused');
});

t('a day too short to plan meals in returns none rather than nonsense',()=>{
  reset(8*60,9*60);           // an hour between first and last
  is(A.mwMeals(A.mwState(),4),[],'no plan from an hour');
  is(A.mealReminders([],'2026-12-03',{meals:4}),[]);
});

t('only the two nutrient claims that hold up are drawn',()=>{
  reset(8*60,21*60,18*60);
  const w=A.mealWindows({meals:4,train:18*60});
  const tips=w.filter(h=>h.tip).map(h=>h.hour+':'+h.tip);
  /* dairy last — Res 2012, Snijders 2015 */
  is(w[21].tip,'casein','the last meal is the milk one');
  /* carbs near training — for the session, not for growth */
  ok(w.filter(h=>h.tip==='carbs').length>0,'training hours ask for carbs: '+tips.join(' '));
  /* and the one with no evidence behind it is simply absent */
  ok(!w.some(h=>h.tip==='fat'),'no "fat early in the day" anywhere');
  ok(Object.keys(A.MW_TIPS).sort().join(',')==='carbs,casein,protein','three tips, no more');
});

t('the advice says out loud which timing claim it refused, and why',()=>{
  reset(8*60,21*60,18*60);
  const adv=A.mealAdvice({meals:4,bw:80});
  /* Found by what it SAYS, not by a word in its title: the title used to
     read "nutrient distribution", which is not a phrase anybody says out
     loud, and the text is written for a person in a gym. */
  const nut=adv.filter(a=>/вигадка|доказ/i.test(a.d))[0];
  ok(nut,'the line that names the claim the app refused is gone');
  ok(/зранку|початку дня/i.test(nut.d),'and it names which claim: '+nut.d);
  /* the protein dose is concrete when the weight is known */
  ok(adv.some(a=>/32/.test(a.t)),'0.4 g/kg of 80 kg is 32 g per sitting');
});

t('with no training time the app does not invent one',()=>{
  reset(8*60,21*60,null);
  const w=A.mealWindows({meals:4,train:null});
  ok(!w.some(h=>h.tip==='carbs'),'no training, no carb window');
  ok(A.mealAdvice({meals:4,bw:80}).some(a=>/час тренування/i.test(a.t)),'it asks for it instead');
});

/* ---------- nobody eats while they are training ----------
   Reported from a real day: meals at 08:30 / 13:00 / 17:30 / 22:00 with
   training at 17:30. The spread knows nothing about the session, so the
   third meal landed on the exact minute it started, carrying the words
   "closer to training, so there is something to work with". Eating at the
   moment you begin is not eating before, and the plan contradicted itself
   on screen. */
const hhm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');

t('a meal never sits on top of the session',()=>{
  reset(8*60+30,22*60,17*60+30,23*60+59);
  const plan=A.mwMeals(A.mwState(),4);
  const clash=plan.filter(m=>m>=17*60+30-30&&m<=17*60+30+75);
  is(clash.map(hhm),[],'a meal inside the session, or half an hour before it:');
  is(plan.map(hhm),['08:30','13:00','16:00','22:00'],
     'the colliding meal moves to an hour and a half before: ');
});

t('the hours the person gave are still theirs',()=>{
  /* Their first and last meal are anchors, not suggestions. A session that
     collides with one is left alone: a plan that quietly overrides what
     somebody told it is worse than one that overlaps for an hour. */
  reset(8*60+30,22*60,8*60+30,23*60+59);
  is(A.mwMeals(A.mwState(),4).map(hhm)[0],'08:30','the first meal was moved');
  reset(8*60+30,22*60,22*60,23*60+59);
  const p=A.mwMeals(A.mwState(),4).map(hhm);
  is(p[p.length-1],'22:00','the last meal was moved');
});

t('a session that falls between meals moves nothing',()=>{
  reset(8*60+30,22*60,15*60,23*60+59);
  is(A.mwMeals(A.mwState(),4).map(hhm),['08:30','13:00','17:30','22:00'],
     'meals were shuffled for no reason: ');
});

t('with no training time there is nothing to avoid',()=>{
  reset(8*60+30,22*60,null,23*60+59);
  is(A.mwMeals(A.mwState(),4).map(hhm),['08:30','13:00','17:30','22:00']);
});

t('a day too tight for a good slot still does not say "eat mid-set"',()=>{
  /* Six waking hours of eating, three meals, a session in the middle: there
     is nowhere good. Two meals ninety minutes apart is tight and perfectly
     edible; a meal scheduled inside the session is not a meal at all. */
  reset(12*60,18*60,15*60,23*60);
  const plan=A.mwMeals(A.mwState(),3);
  is(plan.map(hhm),['12:00','13:30','18:00'],'it still moved out of the session: ');
  is(plan.filter(m=>m>=15*60-30&&m<=15*60+75).length,0,'and nothing is left on it: ');
});

t('the carb note lands on the meal that actually comes before training',()=>{
  reset(8*60+30,22*60,17*60+30,23*60+59);
  const w=A.mealWindows({meals:4});
  is(w[16].tip,'carbs','the moved meal carries the reason it was moved');
  is(w[17].kind,'none','and nothing is planned for the hour of the session itself');
});

t('no hour is called a good time to eat while the session is still running',()=>{
  /* Not one case but every session hour of the day, because the grid is
     whole hours and a session is not: the hour holding the earliest
     realistic meal can still have the last sets in it, which is how a 06:00
     session came to recommend eating at 07:00. */
  const SESSION=75, HOME=30;
  for(let t0=0;t0<1440;t0+=30){
    reset(6*60,22*60,t0,23*60+30);
    A.mealWindows({meals:4}).forEach((h,i)=>{
      if(h.kind!=='best')return;
      const s=i*60, e=s+59;
      const clash=(e>=t0&&s<t0+SESSION);
      ok(!clash,'training '+hhm(t0)+': hour '+i+':00 marked best, session runs to '+hhm(t0+SESSION));
      /* and never before the person could be home with food */
      if(s>t0)ok(s>=t0+SESSION+HOME-59,
        'training '+hhm(t0)+': hour '+i+':00 is before anyone could be home and fed');
    });
  }
});

t('the meal moved after a session is not before the person is home',()=>{
  /* Half an hour to get out, travel and put something on. The move and the
     shaded hours read the same number, so they cannot drift apart. */
  reset(7*60,21*60,17*60,23*60);
  const plan=A.mwMeals(A.mwState(),5);
  const after=plan.filter(m=>m>17*60);
  ok(after.length,'there is a meal after training');
  ok(after[0]>=17*60+75+30,'the first one is at '+hhm(after[0])+
     ', before the session has even ended plus the way home');
});

/* ---------- the cards have to be worth reading ----------
   "An even dose of protein, the rest as you like", twice in a row, with no
   number on it — while the app knew the number and printed it three
   centimetres lower on the same screen. Advice nobody can act on is
   decoration. */
t('a meal card says how much, and what that looks like on a plate',()=>{
  const o={bw:82,carbs:380,meals:4};
  const p=A.mwTip('protein',o);
  ok(/≈33 г білка/.test(p.d),'the amount is on the card: '+p.d);
  ok(/курки/.test(p.d)&&/яйц|яєць/.test(p.d),'and at least two ways to hit it: '+p.d);
  const c=A.mwTip('carbs',o);
  ok(/≈95 г вуглеводів/.test(c.d),'carbohydrate too: '+c.d);
  const k=A.mwTip('casein',o);
  ok(/≈33 г/.test(k.d)&&/сиру/.test(k.d),'and the last meal: '+k.d);
});

t('the amounts are right, not just present',()=>{
  /* Chicken breast is 31 g of protein per 100 g, so 33 g of protein is
     about 110 g of chicken. A card that says a number nobody can reach is
     worse than one that says nothing. */
  const d=A.mwTip('protein',{bw:82,carbs:380,meals:4}).d;
  const chicken=+(/([0-9]+) г готової курки/.exec(d)||[])[1];
  ok(Math.abs(chicken*0.31-33)<=4,'about 110 g of cooked chicken is 33 g of protein; the card says '+chicken);
  const light=A.mwTip('protein',{bw:58,carbs:220,meals:5}).d;
  ok(/≈23 г/.test(light),'a lighter person gets their own number: '+light);
});

t('nothing is invented when the person has not said it',()=>{
  /* No weight on record, no carbohydrate goal: the card goes back to what
     is true without numbers rather than guessing a body. */
  const p=A.mwTip('protein',{meals:4});
  ok(!/≈/.test(p.d),'a number appeared from nowhere: '+p.d);
  ok(p.d.length>10,'and it still says something');
});

t('the plate is described the way a person serves it',()=>{
  /* Whole eggs, tens of grams, and no portion that reads as a joke. */
  for(let bw=45;bw<=130;bw+=5)for(let c=100;c<=600;c+=50){
    const d=A.mwTip('carbs',{bw:bw,carbs:c,meals:4}).d;
    const b=+(/([0-9]+) банан/.exec(d)||[])[1];
    if(b)ok(b<=3,bw+' kg, '+c+' g carbs: '+b+' bananas is not a meal — '+d);
    ok(!/[0-9]+\.[0-9]/.test(d),'a fractional serving: '+d);
    const p=A.mwTip('protein',{bw:bw,carbs:c,meals:4}).d;
    ok(!/[0-9]+\.[0-9]/.test(p),'a fractional serving: '+p);
    ok(!/ 1 яйця| 1 яєць|[2-4] яйце/.test(p),'the egg word does not match the number: '+p);
  }
});

/* ---------- the numbers on one screen must agree ----------
   The card said 33 g a meal, worked out as 0.4 g/kg, while the target three
   centimetres below it said 175 g a day. Four meals of 33 g is 132. Somebody
   following the card missed their own goal by 43 g every day, and nothing
   anywhere said which number to believe. 0.4 g/kg is a floor for one
   sitting, not a cap on the day — on a cut the goal goes UP while calories
   come down, and the meals have to carry the goal. */
t('what the cards add up to is the goal the app set',()=>{
  [[82,175,4],[58,130,3],[95,210,5],[70,112,4],[110,260,6]].forEach(([bw,goal,n])=>{
    const d=A.mwTip('protein',{bw:bw,protein:goal,meals:n}).d;
    const per=+(/≈([0-9]+) г білка/.exec(d)||[])[1];
    ok(per,'no amount on the card: '+d);
    ok(Math.abs(per*n-goal)<=n,
      bw+' kg, goal '+goal+' g over '+n+' meals: the card says '+per+
      ' a meal, which is '+per*n+' a day');
  });
});

t('0.4 g/kg is the fallback, not the answer',()=>{
  /* Somebody who has not set a goal yet still gets a number, and it is the
     per-sitting floor — but the moment a goal exists, the goal wins. */
  const noGoal=A.mwTip('protein',{bw:82,meals:4}).d;
  ok(/≈33 г/.test(noGoal),'without a goal, 0.4 g/kg: '+noGoal);
  const withGoal=A.mwTip('protein',{bw:82,protein:175,meals:4}).d;
  ok(/≈44 г/.test(withGoal),'with a goal, the goal: '+withGoal);
  ok(!/≈33 г/.test(withGoal),'the floor overrode the goal');
});

t('a goal below the per-sitting floor is still the goal',()=>{
  /* Not every goal is high. The card follows what the app set rather than
     talking the person up to a number nobody asked for. */
  const d=A.mwTip('protein',{bw:100,protein:100,meals:4}).d;
  ok(/≈25 г/.test(d),'got '+d);
});

/* ---------- no claim stronger than its evidence ----------
   The panel used to end "the dose beyond which protein synthesis no longer
   rises (Schoenfeld, Aragon, 2018)". The paper says no such thing: it
   offers 0.4 g/kg a meal over at least four meals as the arithmetic that
   REACHES a minimum of 1.6 g/kg a day, calls that figure "not ironclad or
   universal", works 2.2 g/kg out to 0.55 g/kg a meal, and closes by saying
   research is still needed "to quantify a specific upper threshold".
   Trommelen 2023 fed 100 g against 25 g and found a larger response lasting
   past twelve hours. A ceiling the cited paper does not claim, contradicted
   by newer work, reads on a screen as settled fact. */
t('the app does not claim a ceiling nobody has found',()=>{
  const all=A.mealAdvice({meals:4,bw:82,protein:175}).map(a=>a.t+' '+a.d).join(' ');
  ok(!/не росте|не зросте|межа засвоєння|більше не засвоїться/.test(all),
     'a ceiling on protein synthesis is back on the screen: '+all);
  /* The meaning, not the citation: the text is written for a person in a
     gym, so a surname and a year earn no space. What has to survive is that
     the app says plainly there is no limit past which extra protein is
     wasted. */
  ok(/ліміту.*немає|немає.*ліміту/.test(all),
     'the absence of a ceiling is no longer said out loud: '+all);
  ok(!/[A-Z][a-z]+,? 20[0-9][0-9]/.test(all),
     'a surname and a year are back in advice meant for a person: '+all);
});

t('what is said about timing carries the confidence its evidence has',()=>{
  const all=A.mealAdvice({meals:4,bw:82,protein:175}).map(a=>a.d).join(' ');
  /* Pre-sleep casein is one borderline acute finding, not a pillar. */
  ok(/виграш малий|дає трохи|малий/i.test(all),'casein is still sold as if it were settled: '+all);
  /* Pre-training carbohydrate helps the session, and only maybe. */
  ok(/можуть додати|можуть допомогти/.test(all),'pre-training carbs are stated too firmly');
  /* And the line that names what was left out is the most useful one here. */
  ok(/вигадка|доказів не має/.test(all),'the deliberately excluded claim is no longer named');
});

t('a spacing is a range of hours, not a decimal',()=>{
  for(let first=5*60;first<=11*60;first+=30)for(let n=3;n<=6;n++){
    reset(first,21*60,null,23*60);
    const w=A.mealWindows({meals:n});
    const line=(w.find(h=>/Рівно через|Рівномірно/.test(h.why))||{}).why||'';
    if(!line)continue;
    ok(!/[0-9]\.[0-9]/.test(line),'a decimal hour reads as a prescription: '+line);
  }
});

t('the last meal and the hour to avoid stop contradicting each other',()=>{
  /* One said eat protein before sleep, the other said do not eat in the
     last waking hour. Res 2012 dosed casein thirty minutes before sleep,
     and a tub of cottage cheese is not a heavy meal: the marker names
     volume now, which is the thing that actually costs sleep. */
  reset(8*60,22*60,null,23*60+59);
  const w=A.mealWindows({meals:4});
  const avoid=(w.find(h=>h.kind==='avoid')||{}).why||'';
  ok(avoid,'there is still a marker');
  ok(/Наїдатися|Великий прийом/.test(avoid),'it is about the size of the meal: '+avoid);
  ok(/сир|йогурт|перекус/i.test(avoid),'and it says a light protein snack is fine');
  ok(!/Щільна їжа перед самим сном псує сон/.test(avoid),'the flat old claim is back');
});

/* A bedtime inside the eating day.

   Ivan set his to 12:00 and asked where that came from. It came from a stray
   tap on the phone's time wheel — midday written where midnight was meant —
   and the engine took it without a murmur, planned the day around it and
   drew "Сон" on the rail between two meals. A clock reading that falls in
   the middle of a person's own eating day is the one thing it cannot be,
   and the app has to say so instead of quietly obeying. */
t('a bedtime in the middle of the eating day is refused',function(){
  ok(!A.mwSleepOk(mwState2(8*60+30,22*60,12*60)),'noon with meals from 08:30 to 22:00 is impossible');
});
t('ordinary bedtimes are left alone',function(){
  ok(A.mwSleepOk(mwState2(8*60+30,22*60,23*60)),'23:00 after a 22:00 last meal');
  ok(A.mwSleepOk(mwState2(8*60+30,22*60,30)),'00:30, past midnight');
  ok(A.mwSleepOk(mwState2(8*60+30,22*60,22*60)),'bed right at the last meal is odd, not impossible');
  ok(A.mwSleepOk(mwState2(8*60,21*60,23*60)),'the defaults');
});
/* Night shift: the eating day itself runs past midnight, and the same
   measurement has to hold — bed at 10:00 after a last meal at 06:00 is
   perfectly possible and must not be flagged. */
t('a day that runs past midnight is judged the same way',function(){
  ok(A.mwSleepOk(mwState2(18*60,6*60,10*60)),'eats 18:00-06:00, sleeps at 10:00');
  ok(!A.mwSleepOk(mwState2(18*60,6*60,22*60)),'22:00 is inside that eating day');
});
t('the warning says which hour and what to do about it',function(){
  /* Setting up the state, so it goes through the record that is attached:
     mwState() reads, mwEdit() is the one you write to. */
  const st=A.mwEdit();
  st.first=8*60+30;st.last=22*60;st.sleep=12*60;st.train=null;
  const w=A.mealAdvice({meals:3}).filter(function(a){return a.k==='warn'&&/сну|Сон/.test(a.t+a.d)});
  is(w.length,1,'exactly one word about it');
  ok(/12:00/.test(w[0].d),'the hour itself is missing: '+w[0].d);
  ok(/AM\/PM/.test(w[0].d),'the likely cause is missing: '+w[0].d);
});
t('nothing is said when the bedtime is fine',function(){
  const st=A.mwEdit();
  st.first=8*60;st.last=21*60;st.sleep=23*60;st.train=null;
  ok(!A.mealAdvice({meals:4}).some(function(a){return /посеред дня/.test(a.t)}),'a sane bedtime must not be flagged');
});

/* The same fault in a different field.

   An impossible bedtime turned out not to be the only hour the engine would
   take without question. Training was accepted at an hour the same settings
   said the person was asleep; first and last meal at the SAME hour were read
   as a day 1440 minutes long, and four meals were laid across it with two on
   the same clock reading and one at four in the morning. One check now
   covers all of them, and it names the field so the screen can mark it. */
const probs=function(f,l,sl,tr){return A.mwHourProblems({first:f,last:l,sleep:sl,train:tr}).map(function(p){return p.f})};
t('training cannot be set for an hour spent asleep',function(){
  is(probs(8*60,22*60,23*60,3*60),['train'],'03:00 between a 23:00 bedtime and an 08:00 breakfast');
});
t('a late session after the last meal is unusual, not impossible',function(){
  is(probs(8*60,20*60,23*60,21*60),[],'training at 21:00 is a choice, not an error');
  is(probs(8*60,22*60,23*60,17*60+30),[],'the ordinary evening session');
});
t('first and last cannot be the same hour',function(){
  is(probs(12*60,12*60,23*60,null),['last'],'a day with no length is not a 24-hour day');
});
t('and that day has no meals laid across it',function(){
  const st={first:12*60,last:12*60,sleep:23*60,train:null};
  is(A.mwAwakeLen(st),0,'the window has no length');
  is(A.mwMeals(st,4).length,0,'four meals were drawn on a day that does not exist');
});
t('a bedtime on the first meal is impossible too',function(){
  is(probs(8*60,22*60,8*60,null),['sleep'],'you do not go to bed at the hour you eat breakfast');
});
t('several wrong hours are all reported, each naming its field',function(){
  const all=probs(12*60,12*60,13*60,null);
  ok(all.indexOf('last')>=0,'the equal hours are missed: '+all);
});

/* The app writes the numbers, so it declines the words that follow them. */
t('meal counts are declined, not glued to one ending',function(){
  is(A.mwMealWord(1),'прийом'); is(A.mwMealWord(3),'прийоми');
  is(A.mwMealWord(5),'прийомів'); is(A.mwMealWord(8),'прийомів');
});

/* 220 g over three meals is twelve eggs in a sitting: the arithmetic is
   right and the plan is not. The objection has to be the honest one — not
   that the protein is wasted, which this file spends a paragraph denying,
   but that nobody eats it. */
t('a sitting nobody could eat is called out',function(){
  const st=A.mwState();
  st.first=8*60+30;st.last=22*60;st.sleep=0;st.train=null;
  const w=A.mealAdvice({meals:3,protein:220}).filter(function(a){return /забагато їжі/.test(a.t)});
  is(w.length,1,'73 g a meal passed without comment');
  ok(/яєць|яйця/.test(w[0].d),'it does not say how much food that is: '+w[0].d);
  ok(!/не засвоїться|пропаде|не засвоюється/.test(w[0].d),'it contradicts the app on absorption: '+w[0].d);
  ok(/ліміту немає/.test(w[0].d),'it should say outright that there is no limit: '+w[0].d);
});
t('an ordinary meal size is left alone',function(){
  const st=A.mwState();
  st.first=8*60;st.last=21*60;st.sleep=23*60;st.train=null;
  ok(!A.mealAdvice({meals:4,protein:180}).some(function(a){return /забагато їжі/.test(a.t)}),
    '45 g a meal is a normal plate');
});
/* One screen, one number: the two warnings that both end in "eat more
   often" must not arrive with different answers. */
t('the spacing and the portion advice agree on how many meals',function(){
  const st=A.mwState();
  st.first=8*60+30;st.last=22*60;st.sleep=0;st.train=null;
  const adv=A.mealAdvice({meals:3,protein:220});
  const nums=adv.filter(function(a){return a.k==='warn'}).map(function(a){
    const m=a.d.match(/(?:Розбий на|Спробуй) (\d+)/); return m?m[1]:null}).filter(Boolean);
  /* Since the portion warning carries the spacing too, the screen states one
     meal count once; if both cards do appear, they must agree. */
  ok(nums.length>=1,'expected a suggested meal count');
  if(nums.length>1)is(nums[0],nums[1],'the screen suggests two different meal counts');
});
/* It used to answer "try 5 meals instead of 5". */
t('it never recommends the number already set',function(){
  const st=A.mwState();
  st.first=8*60;st.last=22*60;st.sleep=23*60;st.train=null;
  [5,6,7].forEach(function(n){
    A.mealAdvice({meals:n,protein:120}).forEach(function(a){
      const m=a.d.match(/Спробуй (\d+) [^ ]+ замість (\d+)/);
      if(m)ok(m[1]!==m[2],'advice at '+n+' meals: '+a.d);
    });
  });
});

console.log('');
console.log(pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
