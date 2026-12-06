/* OVERHUMAN — the water card's week: a day with no entry is no data, not a miss.

   What Ivan saw (Sunday 20:21): "0 of 7 days at the goal" under the water card.
   Monday to Wednesday had nothing logged and Sunday was still going, yet all
   seven counted as misses. The bars had no goal line, today was not marked,
   no bar showed its value, and a bar could not be tapped to open its day.

   The week is entered here the way the person enters it — by opening each day
   and tapping the card's own "+ serving" and "+ 500" buttons — in the shape of
   Ivan's week: nothing Monday to Wednesday, taps Thursday to Saturday, a little
   on Sunday so far. The goal is set to 2950 ml.

     Thu  250+250+250+250+500 = 1500
     Fri  500+500+250         = 1250
     Sat  500+500+500         = 1500
     Sun  250+250             =  500  (still going at 20:21; bedtime 23:00)

   Expected, worked out by hand:
     at 20:21 — days with an entry that are over: Thu, Fri, Sat
       average 4250 / 3 = 1416.7 ml → "1,4"; goal 2950 → "2,95"; reached on 0
       "В середньому 1,4 л з 2,95 · ціль 0 з 3 днів"
       "Average 1.4 L of 2.95 · goal met on 0 of 3 days"
     at 23:30 — Sunday's bedtime has passed, Sunday joins:
       average 4750 / 4 = 1187.5 ml → "1,2"; "з 4 днів"
     with bedtime at 00:30 (after midnight), at 23:30 Sunday is still open:
       back to the three-day line.

   Also: tapping Thursday's column opens Thursday on the whole food screen
   (the card reads 1 500 and the column carries aria-current); the macro week
   on the dashboard opens its day the same way; a past day with a supplement
   stack and nothing ticked says "не відмічено" instead of "0 / 1".

   Boots through test/probe.js. Without Playwright it says so and exits 0. */
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const WEEK={'2026-12-03':['s','s','s','s','5'],'2026-12-04':['5','5','s'],'2026-12-05':['5','5','5'],'2026-12-06':['s','s']};
const SEED="setWaterOn(true);setWaterGoal(2950);setWaterServe(250);ST.water.log={};"+
  "ST.supps=ST.supps||{};suppAdd('creatine');";

async function run(lang,clock,bed){
  const p=await boot({lang,seed:'lifter',clock,state:SEED+(bed!=null?"dayEdit().wk.sleep="+bed+";dayEdit().we=null;":"")});
  if(!p)return null;
  const out={lang};
  await p.screen("TAB='food';NAV=[];FDAY=null",'.wweek');
  for(const d of Object.keys(WEEK)){
    await p.page.evaluate('pickDay("'+d+'")');
    await p.page.waitForSelector('.wbtns .btn.primary');
    for(const k of WEEK[d])await p.page.click(k==='s'?'.wbtns .btn.primary':'.wbtns .btn:nth-child(2)');
  }
  await p.page.evaluate('pickDay(today())');
  out.log=await p.value('JSON.stringify(ST.water.log)');
  out.sum=await p.page.evaluate(()=>{const e=document.querySelector('.wsum');return e?e.textContent:null});
  out.cols=await p.page.evaluate(()=>[...document.querySelectorAll('.wweek .wd')].map(b=>({v:b.querySelector('.wdv').textContent,
    today:b.classList.contains('today'),cur:b.getAttribute('aria-current'),fill:!!b.querySelector('.wdf'),goal:b.querySelector('.wdt').classList.contains('goal')})));
  /* tap Thursday's column */
  await p.page.click('.wweek .wd:nth-child(4)');
  await p.page.waitForSelector('.wweek .wd:nth-child(4)[aria-current]');
  out.openDay=await p.value('foodDay()');
  out.readout=await p.page.evaluate(()=>document.querySelector('.readout b').textContent);
  out.supp=await p.page.evaluate(()=>{const e=document.querySelector('.sxready');return e?e.textContent:null});
  /* the macro week on the dashboard opens its day too */
  await p.page.evaluate('pickDay(today())');
  await p.page.waitForSelector('.dwgrid .dwcol');
  await p.page.evaluate(()=>document.querySelector('.dwgrid .dwcol:nth-child(2)').click());
  out.dashDay=await p.value('foodDay()');
  out.clean=p.clean(); out.errors=p.errors;
  await p.close();
  return out;
}

(async function(){
  const a=await run('uk','2026-12-06T20:21:00+01:00');
  if(!a){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const e=await run('en','2026-12-06T20:21:00+01:00');
  const late=await run('uk','2026-12-06T23:30:00+01:00');
  const lateNight=await run('uk','2026-12-06T23:30:00+01:00',30);

  t('the taps went in as the person makes them',function(){
    is(a.log,JSON.stringify({'2026-12-03':1500,'2026-12-04':1250,'2026-12-05':1500,'2026-12-06':500}));
  });
  t('Sunday 20:21: the line counts only Thu–Sat, the days with an entry that are over — not 0 of 7',function(){
    is(a.sum,'В середньому 1,4 л з 2,95 · ціль 0 з 3 днів');
    is(e.sum,'Average 1.4 L of 2.95 · goal met on 0 of 3 days');
  });
  t('a day with nothing logged shows a dash and no bar, not a zero',function(){
    for(let i=0;i<3;i++){is(a.cols[i].v,'—','Mon–Wed value');ok(!a.cols[i].fill,'Mon–Wed bar')}
    is(a.cols[3].v,'1,5 л');is(a.cols[4].v,'1,3 л');is(a.cols[6].v,'0,5 л');
  });
  t('today is marked, the open day is current, every column has the goal line',function(){
    ok(a.cols[6].today&&!a.cols.slice(0,6).some(c=>c.today),'today mark');
    is(a.cols[6].cur,'date','open day');
    ok(a.cols.every(c=>c.goal),'goal line');
  });
  t('tapping Thursday opens Thursday on the whole food screen',function(){
    is(a.openDay,'2026-12-03');is(a.readout.replace(/\s/g,''),'1500');
  });
  t('a past day with a stack and nothing ticked says "not ticked", not "0 / 1"',function(){
    is(a.supp,'не відмічено');is(e.supp,'not ticked');
  });
  t('a column of the macro week opens its day',function(){is(a.dashDay,'2026-12-01')});
  t('after bedtime (23:30, bed 23:00) Sunday joins the count',function(){
    is(late.sum,'В середньому 1,2 л з 2,95 · ціль 0 з 4 днів');
  });
  t('with bedtime after midnight, Sunday stays open at 23:30',function(){
    is(lateNight.sum,'В середньому 1,4 л з 2,95 · ціль 0 з 3 днів');
  });
  [a,e,late,lateNight].forEach(function(r,i){t('no page errors ('+i+')',function(){ok(r.clean,r.errors.join(' | '))})});

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
