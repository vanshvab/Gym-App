/* OVERHUMAN — the week's analysis is a screen of Strategy (Ivan, 22 Dec)

   Ivan, of the old check-in sheet: «Це статистика, це має бути частина стратегії». The sheet's whole content is
   the screen `weekAn`; its card stands at the top of Strategy, Food calls when new targets wait, and with too
   little data the screen shows how much there is and what to do next.

   Data: the owner's real week of food (food-week-ivan.json) repeated over four weeks. By hand, for the thin case:
   3 logged days of the 7 a 14-day window needs, and 2 weigh-ins of 5 (one in each half, none before the window);
   the first weigh-in was on 7 Dec, so the earliest first number is 7 + 14 = 21 Dec.

   Boots through test/probe.js. */
const fs=require('fs'),path=require('path');
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}
const FOOD=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','real','food-week-ivan.json'),'utf8'));
const DAYS=JSON.stringify(Object.values(FOOD.days));
const log=n=>"(function(){const D="+DAYS+";ST.food.log=[];for(let i=1;i<="+n+";i++){const x=D[i%D.length];ST.food.log.push({id:'w'+i,date:addDays(today(),-i),t:720,name:'day',g:100,per:{kcal:x.kcal,p:x.p,c:x.c,f:x.f},meal:'M'})}})();";
const FULL="ST.profile.sex='m';ST.profile.height=181;ST.food.plan=null;ST.food.checkins=[];ST.food.lastCheckIn=null;ST.food.style=null;"+log(30)+
  "ST.profile.bw=[];for(let i=1;i<=30;i++)if(i%2===0)ST.profile.bw.push({date:addDays(today(),-i),kg:83+i*0.02});"+
  "ST.food.goals="+JSON.stringify(FOOD.goals)+";ST.profile.goal='cut';startPhase({kind:'cut',preset:'rec',start:addDays(today(),-40)});save();";
const THIN="ST.food.plan=null;ST.food.checkins=[];ST.food.lastCheckIn=null;"+log(3)+"ST.profile.bw=[{date:'2026-12-13',kg:61.2},{date:'2026-12-07',kg:61.4}];";
const PAGE={viewport:{width:390,height:844},isMobile:true,hasTouch:true};

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clock:'2026-12-15T12:00:00+01:00',page:PAGE})}catch(e){P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, E=s=>pg.evaluate(s), txt=()=>pg.innerText('#view');
  const STRAT="closeSheet();TAB='food';NAV=[{screen:'strategy'}];render();", FOODT="closeSheet();TAB='food';NAV=[];render();";
  must(await E("today()")==='2026-12-15','the clock is not on 15 December');

  await t('too little data: how much there is, the earliest day, and two things to do',async()=>{
    await E(THIN+STRAT);
    ok(/Collecting data/.test(await pg.innerText('#st_an')),await pg.innerText('#st_an'));
    await pg.click('#st_an');
    const s=await txt();
    ok(/Days with food logged\s*3 of 7/.test(s)&&/Weigh-ins\s*2 of 5/.test(s),s);
    ok(/The earliest is 21 December/.test(s),s);
    await pg.click('.k-screen .k-btn.primary');
    is(await E("NAV.map(x=>x.screen)"),['strategy','weekAn','checkin'],'Log weight');
    await E("navBack();navBack()");
    is(await E("NAV.map(x=>x.screen)"),['strategy']);
  });

  await t('the whole of the old sheet is on the screen: expenditure, verdict, five targets, the arithmetic, both answers',async()=>{
    await E(FULL+STRAT);
    must(await E("!!checkIn()&&checkInDue()&&weekAnReady(checkIn())"),'no new targets in the fixture');
    ok(/New targets are ready/.test(await pg.innerText('#st_an')),await pg.innerText('#st_an'));
    await pg.click('#st_an');
    let s=await txt();
    for(const w of ['kcal expenditure','trend weight','In the plan','New targets','Calories','Protein','Carbs','Fat','Fibre','Accept targets','Keep as is'])ok(s.indexOf(w)>=0,w+' is missing');
    await pg.click('button:has-text("Where these numbers come from")');
    ok(/Protein per meal/.test(await txt())&&/Hide the arithmetic/.test(await txt()),'the arithmetic did not open');
  });

  await t('it survives a reload: the choice waits, nothing was applied by looking',async()=>{
    const before=await E("[ST.food.goals.kcal,ST.food.lastCheckIn]");
    await pg.reload({waitUntil:'load'});await pg.waitForTimeout(800);
    is(await E("[ST.food.goals.kcal,ST.food.lastCheckIn]"),before);
    await E(FOODT);
    ok(await E("weekAnReady(checkIn())"),'the proposal is gone after a reload');
  });

  await t('Food calls when new targets wait; Keep leaves them, comes back to Food and the card goes',async()=>{
    await E(FOODT);
    const g=await E("ST.food.goals.kcal"), card='button.card[onclick="weekAnOpen()"]';
    ok(/New targets are ready/.test(await pg.innerText(card)),await pg.innerText(card));
    await pg.click(card);
    await pg.click('button:has-text("Keep as is")');
    is(await E("[NAV.length,TAB,ST.food.goals.kcal,ST.food.lastCheckIn]"),[0,'food',g,'2026-12-15']);
    is(await pg.locator(card).count(),0,'the card still calls');
  });

  await t('two days after an answer the card says in 5 days (it was seven bars with no words)',async()=>{
    await E("ST.food.lastCheckIn='2026-12-13';"+STRAT);
    ok(/Next targets\s*in 5 days/.test(await pg.innerText('#st_an')),await pg.innerText('#st_an'));
  });

  await t('Accept writes exactly the targets on screen and goes back where it was opened',async()=>{
    await E(FULL+STRAT);
    const want=await E("(c=>[c.kcal,c.p,c.c,c.f].map(Math.round))(checkIn())");
    await pg.click('#st_an');
    await pg.click('button:has-text("Accept targets")');
    is(await E("[ST.food.goals.kcal,ST.food.goals.p,ST.food.goals.c,ST.food.goals.f].map(Math.round)"),want);
    is(await E("[NAV.map(x=>x.screen).join(),ST.food.lastCheckIn]"),['strategy','2026-12-15']);
  });

  await t('the check-in ends with the way to them, and Back comes back to it',async()=>{
    await E(FULL+"addBW(83);closeSheet();TAB='health';NAV=[];render();go('checkin',{done:1})");
    ok(/New targets are ready/.test(await txt()),await txt());
    await pg.click('.k-row:has-text("New targets are ready")');
    is(await E("NAV.map(x=>x.screen)"),['checkin','weekAn']);
    await E("navBack()");
    is(await E("[NAV.length,NAV[0].params.done]"),[1,1]);
  });

  await t('no text of the analysis calls itself a check-in any more',async()=>{
    const bad=await E("Object.keys(STR).filter(k=>/^(food|coach|weekly|wan)\\./.test(k)&&/check-ins?\\b|чек-?ін/i.test(JSON.stringify(STR[k])+''))");
    is(bad,[]);
  });
  is(P.errors||[],[],'page errors');
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
