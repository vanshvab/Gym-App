/* OVERHUMAN — strategy, "What feeds the model".

   What Ivan saw: five tiles with a dot and cut-off text ("26 sets this week ·
   we…", "kcal · with your…"), "2/5" in the corner, and no answer to "so what do
   I do?". The tiles also counted readiness by their own rules (10 of 14 days of
   food, 4 weigh-ins) that matched nothing the model actually checks.

   Now: one sentence on where the targets stand and what is left, the model's
   readiness as a bar, a row per source with its progress against what the
   engine needs, one sentence on what it gives the model and the action that
   moves it; four cards explain the model the first times.

   The weigh-ins are the owner's real ones (test/fixtures/real/
   hevy-bodyweight-anon.json), last one today; no food is logged. Expected, by
   hand from the engine's rule (measureNeeds, domain/nutrition.js): window 14
   days (days 1–14 back), halves split at 7 days back, food needed max(5, 14/2)
   = 7 days, 2 weigh-ins in each half and one on or before the window's start.
     food:      0 of 7
     first half (14…8 back): days 14, 13, 8 → 3, counted up to 2 → 2
     second half (7…1 back) plus today: day 0 → 1
     before the window: day 14 → 1
     weigh-ins: 2 + 1 + 1 = 4 of 5
     readiness: (0/7 + 4/5) / 2 = 40 %
     sentence:  "Цілі поки стартові. Ще 7 днів їжі і ще 1 зважування — і модель
                 порахує твої витрати."

   Boots through test/probe.js. Without Playwright it says so and exits 0. */
const {boot}=require('./probe.js');
const fs=require('fs'),path=require('path');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const FIX=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','hevy-bodyweight-anon.json'),'utf8'));
const SEED="ST.profile.bw=[];"+JSON.stringify(FIX.weighins)+".forEach(function(w){addBW(w.kg,addDays(today(),-w.daysAgo))});"+
  "ST.food.log=[];ST.food.days={};delete ST.food.modelIntro;";

const WANT={
  uk:{line:'Цілі поки стартові. Ще 7 днів їжі і ще 1 зважування — і модель порахує твої витрати.',pct:'Модель готова на 40%',food:'0 з 7 днів',weigh:'4 з 5'},
  en:{line:'Targets are a starting estimate for now. 7 more days of food and 1 more weigh-in — and the model works out your expenditure.',
      pct:'Model ready: 40%',food:'0 of 7 days',weigh:'4 of 5'}
};

async function run(lang){
  /* Strategy is Food's Strategy mode: the classic Strategy tab went on 15 Dec (Ivan: «старого дизайну не повинно
     бути взагалі ні в кого»), the page is the same viewStrategy(). */
  const p=await boot({lang,seed:'lifter',state:SEED});
  if(!p)return null;
  const o={lang};
  o.n=await p.value('(function(){var n=measureNeeds(usableWindow());return {days:n.days,food:n.food,need:n.needFood}})()');
  await p.screen("TAB='food';NAV=[];viewSet('food.scope','strategy')",'.mcardm');
  const read=()=>p.page.evaluate(()=>({
    line:(document.querySelector('.mline')||{}).textContent,
    pct:(document.querySelector('.mready span')||{}).textContent,
    rows:[...document.querySelectorAll('.mcardm .mrow')].map(r=>({t:r.querySelector('.mrowh b').textContent,v:r.querySelector('.mrowh .num').textContent,
      btn:!!r.querySelector('.k-btn'),bar:!!r.querySelector('.mbar'),done:r.classList.contains('done')})),
    cards:document.querySelectorAll('.mintro .mcard').length,
    cut:[...document.querySelectorAll('.sxtile em,.mrow p,.mline,.mcard p')].filter(e=>getComputedStyle(e).textOverflow==='ellipsis'&&e.scrollWidth>e.clientWidth+1).length
  }));
  o.a=await read();
  /* Got it → the cards go, and stay gone after a reload */
  await p.page.click('.mintro .k-btn.primary');
  o.flag=await p.value('ST.food.modelIntro');
  await p.page.reload();await p.page.waitForFunction('typeof render==="function"');
  await p.screen("TAB='food';NAV=[];viewSet('food.scope','strategy')",'.mcardm');
  o.afterReload=await p.page.evaluate(()=>document.querySelectorAll('.mintro .mcard').length);
  /* (i) brings them back */
  await p.page.click('.mhead .micon');
  o.again=await p.page.evaluate(()=>document.querySelectorAll('.mintro .mcard').length);
  /* the weigh-in row's action opens the weight sheet */
  await p.page.evaluate('STRAT_INTRO=false;render()');
  await p.page.evaluate(()=>{const r=[...document.querySelectorAll('.mcardm .mrow')][1];r.querySelector('.k-btn').click()});
  o.sheet=await p.page.evaluate(()=>!!document.querySelector('#scrim.open, #scrim .sheet'));
  o.clean=p.clean();o.errors=p.errors;
  await p.close();
  return o;
}

(async function(){
  const uk=await run('uk');
  if(!uk){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const en=await run('en');
  t('the seeded state is what the expected values assume: a 14-day window, no food, 7 days needed',function(){
    is(JSON.stringify(uk.n),JSON.stringify({days:14,food:0,need:7}));
  });
  [uk,en].forEach(function(r){
    const w=WANT[r.lang];
    t(r.lang+': one sentence says what is left — 7 days of food and 1 weigh-in — not "2/5"',function(){is(r.a.line,w.line)});
    t(r.lang+': the readiness bar is 40 %, from the engine\'s own thresholds',function(){is(r.a.pct,w.pct)});
    t(r.lang+': food and weigh-ins are rows with a bar, a count against the need and an action',function(){
      const f=r.a.rows[0], g=r.a.rows[1];
      is(f.v,w.food);is(g.v,w.weigh);ok(f.bar&&g.bar&&f.btn&&g.btn,'bar and action');
    });
    t(r.lang+': no text on the block is cut short',function(){is(r.a.cut,0)});
    t(r.lang+': the four cards show the first time, "Got it" keeps them away after a reload, (i) brings them back',function(){
      is(r.a.cards,4);is(r.flag,true);is(r.afterReload,0);is(r.again,4);
    });
    t(r.lang+': "Weigh in" opens the weight sheet',function(){ok(r.sheet)});
    t(r.lang+': no page errors',function(){ok(r.clean,r.errors.join(' | '))});
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
