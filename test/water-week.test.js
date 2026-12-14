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

   Since 14 Dec (option A, Ivan: «Цей, але з відкатом назад … і налаштовувати») the week is on the water screen
   behind the card's gear; the taps are still made on the card. The card's figure is in litres: Thursday's 1 500 мл
   reads "1,50".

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
  /* the week, on the water screen */
  const week=()=>p.screen("TAB='food';NAV=[{screen:'water',params:{}}]",'.wweek');
  await week();
  out.sum=await p.page.evaluate(()=>{const e=document.querySelector('.wwk div.wsum');return e?e.textContent.replace(/\s/g,' '):null});
  /* each day: its ring (the share of the goal drawn, read off the arc's dash), the date in it, the share under it */
  const C=2*Math.PI*13;
  out.cols=await p.page.evaluate(C=>{const share=a=>a?Math.round(parseFloat(a.getAttribute('stroke-dasharray'))/C*1000)/1000:0;
    return[...document.querySelectorAll('.wweek .wd')].map(b=>({lab:b.getAttribute('aria-label'),
    today:b.classList.contains('today'),cur:b.getAttribute('aria-current'),fill:!!b.querySelector('.wrf'),hit:b.classList.contains('hit'),
    share:share(b.querySelector('.wrf')),date:b.querySelector('.wdr b').textContent,pct:b.querySelector('.wdp').textContent.replace(/\s/g,'')}))},C);
  /* a day at the goal, and one past it: the ring closed in the ok tone; past it a second lap */
  await p.page.evaluate('ST.water.log[addDays(today(),-6)]=2950;ST.water.log[addDays(today(),-5)]=3300;render()');
  out.hitDay=await p.page.evaluate(C=>{const share=a=>a?Math.round(parseFloat(a.getAttribute('stroke-dasharray'))/C*1000)/1000:0;
    const b=document.querySelectorAll('.wweek .wd');
    return[0,1].map(i=>({hit:b[i].classList.contains('hit'),ok:!!b[i].querySelector('.wrf.hit'),share:share(b[i].querySelector('.wrf')),
      over:share(b[i].querySelector('.wro')),pct:b[i].querySelector('.wdp').textContent.replace(/\s/g,'')}))},C);
  await p.page.evaluate('delete ST.water.log[addDays(today(),-6)];delete ST.water.log[addDays(today(),-5)];render()');
  /* One selected day for the whole screen (Ivan, 14 Dec 14:04, "not in sync": the diary had Sunday open, the water week
     had its own pick on Monday). The chip sits on the diary's open day; a tap on Thursday's ring opens Thursday in the
     diary — the strip, the card's header and the chip all move together. */
  out.onBefore=await p.page.evaluate(()=>[...document.querySelectorAll('.wweek .wd')].map(b=>b.classList.contains('on')));
  await p.page.click('.wweek .wd:nth-child(4)');
  await p.page.waitForSelector('.wweek .wd:nth-child(4)[aria-pressed="true"]');
  out.openDay=await p.value('foodDay()');
  const chips=await p.page.evaluate(()=>[...document.querySelectorAll('.wweek .wd.on')].length);
  await p.screen("NAV=[]",'.wcard');
  out.readout=await p.page.evaluate(()=>document.querySelector('.wfig b').textContent);
  out.sync={chips:chips,strip:await p.page.evaluate(()=>(document.querySelector('#daystrip .dcell.on')||{getAttribute:()=>''}).getAttribute('onclick')||'')};
  /* a day picked on the strip moves the water chip with it */
  await p.page.evaluate("pickDay(addDays(today(),-1))");await p.page.waitForTimeout(200);
  out.supp=await p.page.evaluate(()=>{const e=document.querySelector('.sxready');return e?e.textContent:null});
  await week();
  out.fromStrip=await p.page.evaluate(()=>[...document.querySelectorAll('.wweek .wd')].map(b=>b.classList.contains('on')));
  await p.screen("NAV=[]",'.wcard');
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
    is(a.sum,'У середньому 1 417 мл · Ціль 0 з 3 днів');
    is(e.sum,'Avg 1,417 ml · Goal 0 of 3 days');
  });
  t('a day with nothing logged has no bar and says so, not a zero',function(){
    for(let i=0;i<3;i++){ok(/nothing logged|нічого не записано/.test(a.cols[i].lab),'Mon–Wed label '+a.cols[i].lab);ok(!a.cols[i].fill,'Mon–Wed ring');is(a.cols[i].pct,'·','Mon–Wed share')}
    ok(/1500/.test(a.cols[3].lab.replace(/\s/g,''))&&/1250/.test(a.cols[4].lab.replace(/\s/g,''))&&/500/.test(a.cols[6].lab),'labels');
  });
  t('each day shows its date and its share of the goal: Thursday 1 500 of 2 950 мл is 51 %',function(){
    is(JSON.stringify(a.cols.map(c=>c.date)),JSON.stringify(['30','1','2','3','4','5','6']));
    is(JSON.stringify(a.cols.slice(3).map(c=>c.pct)),JSON.stringify(['51%','42%','51%','17%']));
  });
  t('today is marked, the open day is current, no column carries a goal line',function(){
    ok(a.cols[6].today&&!a.cols.slice(0,6).some(c=>c.today),'today mark');
    is(a.cols[6].cur,'date','open day');
  });
  t('a ring is drawn as far as the share of the goal drunk: 1500, 1250, 1500, 500 of 2950',function(){
    is(JSON.stringify(a.cols.slice(3).map(c=>c.share)),JSON.stringify([0.508,0.424,0.508,0.169]));
    ok(!a.cols.some(c=>c.hit),'nothing reached the goal this week');
  });
  t('a day at the goal is a closed ring in the ok tone; 3300 of 2950 adds a second lap of 0.119',function(){
    const [g,o]=a.hitDay;
    ok(g.hit&&g.ok&&g.share===1&&g.over===0&&g.pct==='100%',JSON.stringify(g));
    ok(o.hit&&o.ok&&o.share===1&&o.over===0.119&&o.pct==='112%',JSON.stringify(o));
  });
  t('one open day for the whole screen: the chip is on today, a tap on Thursday opens Thursday in the diary and the strip',function(){
    is(JSON.stringify(a.onBefore),JSON.stringify([false,false,false,false,false,false,true]),'chip before the tap');
    is(a.openDay,'2026-12-03');is(a.readout.replace(/\s/g,''),'1,50');
    is(a.sync.chips,1,'chips in the water week'); ok(a.sync.strip.indexOf('2026-12-03')>=0,'the strip has another day open: '+a.sync.strip);
    is(JSON.stringify(a.fromStrip),JSON.stringify([false,false,false,false,false,true,false]),'a day picked on the strip did not move the water chip');
  });
  t('a past day with a stack and nothing ticked says "not ticked", not "0 / 1"',function(){
    is(a.supp,'не відмічено');is(e.supp,'not ticked');
  });
  t('a column of the macro week opens its day',function(){is(a.dashDay,'2026-12-01')});
  t('after bedtime (23:30, bed 23:00) Sunday joins the count',function(){
    is(late.sum,'У середньому 1 188 мл · Ціль 0 з 4 днів');
  });
  t('with bedtime after midnight, Sunday stays open at 23:30',function(){
    is(lateNight.sum,'У середньому 1 417 мл · Ціль 0 з 3 днів');
  });
  [a,e,late,lateNight].forEach(function(r,i){t('no page errors ('+i+')',function(){ok(r.clean,r.errors.join(' | '))})});

  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
