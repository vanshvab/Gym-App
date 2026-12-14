/* OVERHUMAN — the water card's week: a day with no entry is no data, not a miss.

   What Ivan saw (Sunday 20:21): "0 of 7 days at the goal" under the water card.
   Monday to Wednesday had nothing logged and Sunday was still going, yet all
   seven counted as misses. The bars had no goal line, today was not marked,
   no bar showed its value, and a bar could not be tapped to open its day.
   Since 14 Dec (Ivan's pick, variant A) a day is a ring with its date in it and its share of the goal under it.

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
       average 4250 / 3 = 1416.7 ml → 1417; goal 2950; reached on 0
       "У середньому 1 417 мл · Ціль 0 з 3 днів" / "Avg 1,417 ml · Goal 0 of 3 days"
     at 23:30 — Sunday's bedtime has passed, Sunday joins:
       average 4750 / 4 = 1187.5 ml → 1188; "з 4 днів"
     with bedtime at 00:30 (after midnight), at 23:30 Sunday is still open:
       back to the three-day line.

   Since 13 Dec (variant A) a bar shows its figure on a tap, in the line under the bars, and that line opens the
   day. So: tapping Thursday's bar shows 1 500 мл; tapping the line opens Thursday on the whole food screen
   (the card reads 1 500 and the bar carries aria-current); the macro week
   on the dashboard opens its day the same way; a past day with a supplement
   stack and nothing ticked says "не відмічено" instead of "0 / 1".

   Since 14 Dec (option A, Ivan: «Цей, але з відкатом назад … і налаштовувати») the week moved to the water screen
   behind the card's gear; the same day Ivan had it taken off («Хєрня яка. Прибери все що не є налаштуваннями»), so
   the week's count is read from the domain (waterSummary) and the gear screen is checked to hold settings only.
   The card's figure is in litres: Thursday's 1 500 мл reads "1,50".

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
  /* The clocks below are +01:00 times; the page's zone is pinned to match,
     or on a UTC machine 23:30 reads 22:30 and bedtime has not passed. */
  const p=await boot({lang,seed:'lifter',clock,page:{timezoneId:'Europe/Oslo'},state:SEED+(bed!=null?"dayEdit().wk.sleep="+bed+";dayEdit().we=null;":"")});
  if(!p)return null;
  const out={lang};
  await p.screen("TAB='food';NAV=[];FDAY=null",'.wcard .wbtns');
  for(const d of Object.keys(WEEK)){
    await p.page.evaluate('pickDay("'+d+'")');
    await p.page.waitForSelector('.wbtns .btn.primary');
    for(const k of WEEK[d])await p.page.click(k==='s'?'.wbtns .btn.primary':'.wbtns .btn:nth-child(2)');
  }
  await p.page.evaluate('pickDay(today())');
  out.log=await p.value('JSON.stringify(Object.fromEntries(waterDays(7).filter(function(x){return x.ml>0}).map(function(x){return[x.date,x.ml]})))');
  /* the week's line, read from the domain that drew it (waterSummary): since 14 Dec it is no longer on any screen */
  out.sum=await p.value("JSON.stringify((function(s){return s&&{n:s.n,avg:Math.round(s.avg),hit:s.hit}})(waterSummary()))");
  /* the gear screen holds settings only (Ivan, 14 Dec: «Прибери все що не є налаштуваннями») */
  await p.screen("TAB='food';NAV=[{screen:'water',params:{}}]",'.wscr #w_serve2');
  out.gear=await p.page.evaluate(()=>({rings:document.querySelectorAll('.wscr svg circle').length,rows:document.querySelectorAll('.wscr .k-row').length,
    week:/Avg |У середньому|This week|Цей тиждень|Entries|Записи/.test(document.querySelector('.wscr').textContent),
    fields:['#w_goal','#w_serve','#w_serve2','.wscr [role=tab]'].map(s=>!!document.querySelector(s))}));
  /* a day opened on the strip is the day the card counts */
  await p.screen("NAV=[]",'.wcard');
  await p.page.evaluate("pickDay('2026-12-03')");await p.page.waitForTimeout(200);
  out.openDay=await p.value('foodDay()');
  out.readout=await p.page.evaluate(()=>document.querySelector('.wfig b').textContent);
  await p.page.evaluate("pickDay(addDays(today(),-1))");await p.page.waitForTimeout(200);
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
  t('Sunday 20:21: the week counts only Thu–Sat, the days with an entry that are over — not 0 of 7',function(){
    /* 4250 / 3 = 1416.7 → 1417; goal 2950 reached on none */
    is(a.sum,JSON.stringify({n:3,avg:1417,hit:0}));
    is(e.sum,JSON.stringify({n:3,avg:1417,hit:0}));
  });
  t('the gear screen holds settings only: no entries, no week rings, no average line — the fields are there',function(){
    for(const r of [a,e]){is(r.gear.rings,0,'rings');is(r.gear.rows,0,'list rows');is(r.gear.week,false,'week or entries text');
      is(JSON.stringify(r.gear.fields),'[true,true,true,true]','settings fields')}
  });
  t('a day opened on the strip is the day the card counts: Thursday reads 1,50',function(){
    is(a.openDay,'2026-12-03');is(a.readout.replace(/\s/g,''),'1,50');
  });
  t('a past day with a stack and nothing ticked says "not ticked", not "0 / 1"',function(){
    is(a.supp,'не відмічено');is(e.supp,'not ticked');
  });
  t('a column of the macro week opens its day',function(){is(a.dashDay,'2026-12-01')});
  t('after bedtime (23:30, bed 23:00) Sunday joins the count: 4750 / 4 = 1187.5 → 1188',function(){
    is(late.sum,JSON.stringify({n:4,avg:1188,hit:0}));
  });
  t('with bedtime after midnight, Sunday stays open at 23:30',function(){
    is(lateNight.sum,JSON.stringify({n:3,avg:1417,hit:0}));
  });
  [a,e,late,lateNight].forEach(function(r,i){t('no page errors ('+i+')',function(){ok(r.clean,r.errors.join(' | '))})});

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
