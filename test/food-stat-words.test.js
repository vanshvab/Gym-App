/* OVERHUMAN — the food numbers say what they were made of (statistics audit, 15 Dec).

   Ivan: «Чи вся статистика правильна і зрозуміла» and «По всіх неточностях і
   помилках - треба все виправити». What he saw, one test each:
   N3  the check-in and Food › Analytics said "over 14 days" while the figure
       was measured over 28.
   N4  the check-in's "where the miss came from" took intake over the model's
       28 days and the target over a fixed 14.
   N5  "it stays at 2.0 g per kilogram" beside a line that multiplies by 2.6 g/kg.
   N6  Strategy's button said "Protein · 2.2 g/kg" beside 190 g at 78.4 kg (2.42).
   N7  the phase card said the targets were "set by hand" when they were the
       app's own estimate.
   N8  four different rules for when the model starts.
   U1  Habits: "3/7 this week" counted the last seven days.
   U2  "about 333 of the 232 kcal a day over": a part bigger than its whole.
   U3  en "the week may be off by ±…" where the code means an allowed band.
   U9  Strategy, today's macros: grams in the share column, read as a percent.
   N14 the energy balance bar was amber for any surplus, whatever the phase.

   Data: the weigh-ins of the lifter in test/real-nutrition.js and a made-up food
   week, 16–20 Nov 2026 (test/fixtures/made/food-week.json). For four weeks of
   food, its four complete days (16–19 Nov: 2 596, 2 415, 2 538, 2 419 kcal) are
   laid in turn over the 28 days — each seven times, so the intake is
   (2 596 + 2 415 + 2 538 + 2 419) / 4 = 2 492 kcal.

     node test/food-stat-words.test.js                                        */
const fs=require('fs'),path=require('path');
const {lifter,weighins}=require('./real-nutrition.js');
const {boot}=require('./probe.js');
const FOOD=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','made','food-week.json'),'utf8'));
const D4=['2026-11-16','2026-11-17','2026-11-18','2026-11-19'].map(d=>FOOD.days[d]);

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* ---------- the domain, booted on the lifter's history ---------- */
function fourWeeks(A,day){
  A.ST.food.log=[];
  for(let i=1;i<=28;i++){const x=D4[i%4];
    A.ST.food.log.push({id:'m'+i,date:A.addDays(day,-i),t:720,name:'day',g:100,per:{kcal:x.kcal,p:x.p,c:x.c,f:x.f},meal:'M'})}
}
t('N4: "food against the target" takes the target over the same 28 days as the intake, not over 14',()=>{
  const DAY='2025-10-25', A=lifter(DAY);
  fourWeeks(A,DAY);
  const f=A.foodState();
  /* the target was 2 300 until ten days ago and 2 050 since (newest first) */
  f.checkins=[{date:A.addDays(DAY,-10),kcal:2050},{date:A.addDays(DAY,-40),kcal:2300}];
  f.plan={tdee:2600,n:2,date:A.addDays(DAY,-10),last:null};
  const c=A.checkIn();
  ok(c&&c.att,'a check-in with the split');
  is(c.measured.days,28,'precondition: the model measured over 28 days');
  is(c.measured.intake,2492,'intake by hand');
  /* by hand: 18 days at 2 300 and 10 at 2 050 → 61 900 / 28 = 2 210.71;
     2 492 − 2 210.71 = 281.29 → 281. Over a fixed 14 days it was
     (4 × 2 300 + 10 × 2 050) / 14 = 2 121.43 → 371. */
  is(c.att.intake,281);
});
t('N5: the protein note names the 2.6 g/kg its own line multiplies by, not a literal 2.0',()=>{
  const A=lifter('2025-10-25');
  /* 78.6 kg at 2.6 g/kg = 204.4 → 204 g; by lean mass at most 3.1 × 60 = 186 g, so bodyweight binds */
  const m=A.dietMacros({kind:'cut',kcal:2300,weight:78.6,ffm:60,bf:15,pct:0.5,sex:'m',perKg:2.6,meals:4});
  is(m.p,204);
  ok(/2\.6 g\/kg × 78\.6 kg = 204/.test(m.why.p.calc.replace('г/кг','g/kg').replace('кг','kg')),m.why.p.calc);
  ok(/stays at 2\.6 g per kilogram/.test(m.why.p.text[0])&&!/2\.0/.test(m.why.p.text[0]),m.why.p.text[0]);
});
t('N8: the start rule is the engine\'s — 7 days of food in the last 14, 2 weigh-ins in each half, 1 before',()=>{
  const A=lifter('2025-10-25');
  /* measureNeeds on its shortest window, 14 days: max(5, round(14 × 0.5)) = 7 food days, 2 weigh-ins a half */
  is(A.DIET.LOOP.minWindow,14);
  is(A.measureRule(),{days:14,food:7,weigh:2});
  is(A.measureRuleText(),'The model starts once the last 14 days hold 7 days of logged food, 2 weigh-ins in each half of them and one more on or before the first day.');
});
t('N8: no screen of this zone carries one of the four old rules any more',()=>{
  const R=path.join(__dirname,'..','public','js');
  ['ui/screen-food.js','ui/screen-strategy.js','ui/screen-wizard.js','data/strings/food.js','domain/nutrition.js'].forEach(f=>{
    const s=fs.readFileSync(path.join(R,f),'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'');   // comments may quote the old rules
    [/two weeks of (logged food|weigh-ins)/,/two of weigh-ins/,/тиждень (записаної )?їжі й (чотири|два тижні)/,/два тижні (записаної їжі|зважувань)/,
     /чотирьох зважувань/,/7\+ днів записаної/].forEach(re=>ok(!re.test(s),f+' still says '+re));
  });
});

/* ---------- the screens, through the running app ---------- */
const DELTA=Math.round((Date.parse('2026-11-24')-Date.parse('2025-10-25'))/864e5);
const shift=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
/* the weigh-ins up to 25 Oct 2025, moved so that day is 24 Nov 2026 */
const W=weighins().filter(([d])=>d<='2025-10-25').map(([d,kg])=>[shift(d,DELTA),kg]);
const BASE="ST.profile.bw=[];"+JSON.stringify(W)+".forEach(function(w){addBW(w[1],w[0])});"+
  "ST.profile.sex='m';ST.profile.height=181;ST.food.log=[];ST.food.plan=null;ST.food.checkins=[];";
const WEEK=BASE+"var FD="+JSON.stringify(FOOD.days)+";Object.keys(FD).forEach(function(d){var x=FD[d];"+
  "ST.food.log.push({id:'f'+d,date:d,t:720,name:'day',g:100,per:{kcal:x.kcal,p:x.p,c:x.c,f:x.f},meal:'M'})});"+
  "ST.food.goals="+JSON.stringify(FOOD.goals)+";ST.food.style='manual';";
const MONTH=BASE+"var D4="+JSON.stringify(D4)+";for(var i=1;i<=28;i++){var x=D4[i%4];"+
  "ST.food.log.push({id:'m'+i,date:addDays(today(),-i),t:720,name:'day',g:100,per:{kcal:x.kcal,p:x.p,c:x.c,f:x.f},meal:'M'})}"+
  "ST.food.goals="+JSON.stringify(FOOD.goals)+";ST.profile.goal='cut';startPhase({kind:'cut',preset:'rec',start:addDays(today(),-40)});";
const text=html=>"(function(){var d=document.createElement('div');d.innerHTML="+html+";return d.textContent.replace(/\\s+/g,' ')})()";

(async function(){
  const tests=[];const T=(n,f)=>tests.push([n,f]);
  let p=await boot({lang:'en',seed:'lifter',clock:'2026-11-24T12:00:00',state:MONTH});
  if(!p){console.log('SKIP: playwright is not installed here');console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0)}
  const m={win:await p.value('usableWindow()'),
    sheet:await p.value("(function(){NAV=[];weekAnOpen();var s=document.querySelector('.k-screen').textContent;navBack();return s})()"),
    an:await p.value(text('insights(checkIn())')),
    /* a surplus: the same weigh-ins turned over about 80 kg, so that they rise as much as they fell */
    up:await p.value("(function(){var w=ST.profile.bw;ST.profile.bw=w.map(function(x){return Object.assign({},x,{kg:Math.round((160-x.kg)*10)/10})});save();"+
      "var d=document.createElement('div');d.innerHTML=insights(checkIn());var b=d.querySelectorAll('.mfill'),r={bar:b[b.length-1].style.background,bal:energyBalance()};ST.profile.bw=w;save();return r})()"),
    spark:await p.value("(function(){var d=document.createElement('div');d.innerHTML=insights(checkIn());return d.querySelector('polyline').getAttribute('points').trim().split(/\\s+/).length})()"),
    due:await p.value("(function(){NAV=[];TAB='food';render();var b=document.querySelector('button[onclick=\"weekAnOpen()\"]');return b?b.textContent:null})()"),
    offer:await p.value('[ST.food.goals.kcal,checkIn().kcal]'),
    phase:await p.value(text('phaseCard(null)')),
    pgms:await p.value("(function(){var d=document.createElement('div');d.innerHTML=stratProgram();return [].map.call(d.querySelectorAll('.pgms'),function(x){return x.textContent})})()")};
  await p.value("(function(){setManualTargets({kcal:2050,p:172,c:205,f:60});return 1})()");
  /* hand-set targets: nothing to accept, so the card says what it was measured from */
  m.dueHand=await p.value("(function(){NAV=[];TAB='food';render();var b=document.querySelector('button[onclick=\"weekAnOpen()\"]');return b?b.textContent:null})()");
  m.phaseHand=await p.value(text('phaseCard(null)'));
  await p.close();

  T('N3: the check-in sheet names the 28 days it measured over',()=>{
    is(m.win,28,'precondition: 28 days of food and the weigh-ins carry a 28-day window');
    ok(/over 28 days, not from a formula/.test(m.sheet)&&!/14 days/.test(m.sheet),m.sheet.slice(0,200));
  });
  T('N3: Food › Analytics: Expenditure and Energy balance say "last 28 days"',()=>{
    ok(/Expenditure ?last 28 days · ±/.test(m.an),m.an);
    ok(/Energy balance ?last 28 days/.test(m.an),m.an);
  });
  T('N3: the analysis card on the diary names the new targets, and with hand-set ones the 28 days it measured',()=>{
    ok(m.due,'precondition: the check-in is due and its card is drawn');
    const n=x=>x.toLocaleString('en-US').replace(/,/g,'[^0-9]?');
    ok(new RegExp('New targets are ready.*'+n(m.offer[0])+' → '+n(m.offer[1])+' kcal a day').test(m.due)&&!/14 days/.test(m.due),m.due+' '+m.offer);
    ok(/from 28 days of expenditure/.test(m.dueHand)&&!/New targets|14 days/.test(m.dueHand),m.dueHand);
  });
  T('N3: the Expenditure chart draws the 28 days its label names, one point per day of food',()=>{
    /* 28 logged days in the 28-day window → 28 points (it drew the last 14) */
    is(m.spark,28);
  });
  T('N14: a surplus is not drawn amber: the balance bar is neutral without a target',()=>{
    ok(m.up.bal&&m.up.bal.diff>0,'precondition: a surplus ('+(m.up.bal&&m.up.bal.diff)+')');
    is(m.up.bar,'var(--cool)');
  });
  T('N7: the app\'s own estimate is called an estimate, not "set by hand"',()=>{
    ok(/starting estimate/.test(m.phase)&&!/set by hand/.test(m.phase),m.phase);
    ok(/set by hand/.test(m.phaseHand),'a target typed in is still "set by hand": '+m.phaseHand);
  });
  T('N8: the phase card says the engine\'s rule',()=>ok(/The model starts once the last 14 days hold 7 days of logged food, 2 weigh-ins in each half/.test(m.phase),m.phase));
  T('U9: the share column holds shares; a difference from the average carries "g"',()=>{
    ok(m.pgms.length===3,JSON.stringify(m.pgms));
    m.pgms.forEach(s=>ok(/^\d+%$|^[+−][\d,]+ g$/.test(s),'"'+s+'"'));
    ok(m.pgms.some(s=>/ g$/.test(s)),'precondition: a day that differs from the average: '+JSON.stringify(m.pgms));
  });

  /* the made-up week alone */
  p=await boot({lang:'en',seed:'lifter',clock:'2026-11-24T12:00:00',state:WEEK});
  const w={card:await p.value(text('weekReportCard()')),hab:await p.value(text('habits()'))};
  await p.close();
  T('U1: Habits says "3/7 in the last 7 days" on Tue 24 Nov — 18, 19 and 20 Nov — not "this week"',()=>{
    ok(/Food logging ?last 30 days ?3\/7 in the last 7 days/.test(w.hab),w.hab);
    ok(!/this week|цього тижня/.test(w.hab),w.hab);
  });
  T('U2: fat 97 g against 60 is 333 kcal on its own and the day 232 over, never "333 of the 232"',()=>{
    /* by hand: fat (113 + 103 + 116 + 88 + 64) / 5 = 96.8 → 97 g; (97 − 60) × 9 = 333 kcal.
       The days have their own targets: 3 training days of 7, carbs shared 3 : 5 between rest and training, 7 × 205 = 1 435 g
       over 4 × 3 + 3 × 5 = 27 parts → 266 g on Tue and Thu, 160 on Mon, 159 on Wed and Fri; 4 kcal a gram either side of 205:
       1 870, 2 294, 1 866, 2 294, 1 866 = 10 190. Eaten 11 352, so +1 162 over 5 days → 232 a day. */
    ok(/about 333 kcal a day over on its own, while the whole day is 232 kcal over/.test(w.card),w.card);
    ok(!/333 of the 232/.test(w.card),w.card);
  });
  T('U3: the week line says the band is what is allowed, as the Ukrainian does',()=>{
    /* wave 2: the day's allowance is named (±5 % of the day's own target), not "the daily range" */
    /* off by 39, 5.3, 36, 5.4 and 26 % of the day's own target: none within 5 % */
    ok(/allowed for the week: ±[\d,]+ kcal · 0 of 5 days within ±5% of their own target/.test(w.card),w.card);
    ok(!/daily range|day range/.test(w.card),w.card);
    ok(!/may be off/.test(w.card),w.card);
  });

  /* N6: 190 g typed in, one weigh-in of 78.4 kg today (its trend is itself) */
  p=await boot({lang:'en',seed:'lifter',clock:'2026-11-24T12:00:00',
    state:"ST.profile.bw=[];addBW(78.4,today());ST.profile.goal='cut';startPhase({kind:'cut',preset:'rec',start:addDays(today(),-20)});setManualTargets({kcal:2050,p:190,c:187,f:60});"});
  const n6={btn:await p.value("(function(){var d=document.createElement('div');d.innerHTML=stratTargets();return d.querySelector('button[onclick=\"protSheet()\"]').textContent})()"),
    lvl:await p.value("protPerKg('cut')")};
  /* N8 on Strategy, before any target: a fresh install with the weigh-ins only */
  await p.value("(function(){ST.food.goals={kcal:0,p:0,c:0,f:0};ST.food.checkins=[];return 1})()");
  n6.prog=await p.value(text('stratProgram()'));n6.cks=await p.value(text('stratCheckins()'));
  n6.wiz=await p.value(text('wizDone()'));
  await p.close();
  T('N6: the protein button shows the ratio in force, 190 / 78.4 = 2.4 g/kg, not the level\'s 2.2',()=>{
    is(n6.lvl,2.2,'precondition: the level on a cut is 2.2');
    is(n6.btn.replace(/\s+/g,' ').trim(),'Protein · 2.4 g/kg');
  });
  T('N8: Strategy\'s empty week, empty check-in list and the wizard\'s last step say the same rule',()=>{
    const r=/The model starts once the last 14 days hold 7 days of logged food, 2 weigh-ins in each half of them and one more on or before the first day\./;
    ok(r.test(n6.prog),n6.prog);ok(r.test(n6.cks),n6.cks);
    ok(r.test(n6.wiz),'the wizard\'s last step: '+n6.wiz);
  });
  tests.forEach(([n,f])=>t(n,f));
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
