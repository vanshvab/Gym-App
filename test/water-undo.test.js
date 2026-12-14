/* OVERHUMAN — the water undo button takes back what was added

   What the person saw (Vanshvab, 14 Dec): «I add half a litre, press the back
   button, and it always takes away 250 — even when I added 500.» The button
   took away one serving whatever the last tap had been.

   Worked out by hand, serving 250 ml, the day empty:
     +500, undo                      → 0     (not 250)
     +250, +500, undo                → 250;  undo again → 0
     custom +330, undo               → 0
     log 9 800, +500 (capped at 10 000, so it really added 200), undo → 9 800
   Since 14 Dec the row is [glass] [bottle] [back arrow] (Ivan: «стрілка назад і 2 варіанти 250 та 500»), and
   another amount is a row on the water screen behind the gear.
   Each step taps the real buttons on the card. Boots through test/probe.js. */
const {boot}=require('./probe.js');

let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const SEED="setWaterOn(true);setWaterGoal(2950);setWaterServe(250);ST.water.log={};";

(async()=>{
  const p=await boot({lang:'en',seed:'lifter',state:SEED});
  if(!p){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  await p.screen("TAB='food';NAV=[];FDAY=null",'.wcard .wbtns');
  const ml=()=>p.page.evaluate('waterOf(today())');
  /* the buttons by their place in the row, never by their text: serving, the second amount, the back arrow */
  const tap=async sel=>{await p.page.click(sel);await p.page.waitForTimeout(30)};
  const serve='.wcard .wbtns .btn.primary', five='.wcard .wbtns .btn:nth-child(2)', undo='.wcard .wbtns .btn.wic';
  const reset=v=>p.page.evaluate('ST.water.log={};ST.water.ent=[];'+(v?'ST.water.log[today()]='+v+';':'')+'render()');

  await t('added 500, undo takes away 500 — not 250',async()=>{
    await reset(0);
    await tap(five); is(await ml(),500,'after +500');
    await tap(undo); is(await ml(),0,'after undo');
  });
  await t('250 then 500: undo walks back 500, then 250',async()=>{
    await reset(0);
    await tap(serve); await tap(five); is(await ml(),750,'after +250 +500');
    await tap(undo); is(await ml(),250,'first undo');
    await tap(undo); is(await ml(),0,'second undo');
  });
  await t('a custom 330 is undone by 330',async()=>{
    await reset(0);
    await p.page.click('.wcard .wgear');
    await p.page.waitForSelector('.wscr');
    await p.page.click('.wscr .k-row[onclick^="waterCustom"]');
    await p.page.waitForSelector('#scrim .k-chip');
    await p.page.evaluate(()=>[...document.querySelectorAll('#scrim .k-chip')][3].click()); // 100,150,200,330
    is(await ml(),330,'after +330');
    await p.page.evaluate('navBack()');
    await p.page.waitForSelector(undo);
    await tap(undo); is(await ml(),0,'after undo');
  });
  await t('a tap cut short by the 10 000 cap is undone by what it really added',async()=>{
    await reset(9800);
    await tap(five); is(await ml(),10000,'capped');
    await tap(undo); is(await ml(),9800,'after undo');
  });
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
