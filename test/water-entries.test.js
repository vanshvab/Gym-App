/* OVERHUMAN — water: each tap an entry, the back arrow, the island's Undo, the second amount

   What Ivan asked for (14 Dec): «Цей, але з відкатом назад, щоб можна мінусувати було воду і налаштовувати»;
   «Там має бути стрілка назад і 2 варіанти 250 та 500, які можна налаштувати»; «Детальні налаштування по кліку на
   шестерню». The card's row is [250] [500] [back arrow]; the gear opens the water screen with the day's entries.

   Worked out by hand, goal 2950 ml, serving 250, second amount 500, the day empty unless said:
     +250, +500                        → 750; the arrow → 250; again → 0; the arrow is then disabled
     a day logged before entries were kept, 100 ml; the arrow takes one serving at most → 0, never −150
     addWater(−5000) on 750            → 0
     +500, the island's Undo           → 0 (exactly the entry, with its tombstone)
     +500, a real reload, the arrow    → 0 — not 250 (the old in-memory walk-back forgot every tap on a reload)
     9 800 logged before, +500         → 10 000 (the cap); the arrow → 9 800
     the second amount set to 600 on the water screen, a real reload → the card's second button adds 600
     an entry deleted from the water screen (trash, then Delete) → gone, with its tombstone
   Each step taps the real controls. Boots through test/probe.js. */
const {boot}=require('./probe.js');

let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const SEED="setWaterOn(true);setWaterGoal(2950);setWaterServe(250);ST.water.log={};ST.water.ent=[];";

(async()=>{
  const p=await boot({lang:'en',seed:'lifter',state:SEED});
  if(!p){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const card=()=>p.screen("TAB='food';NAV=[];FDAY=null",'.wcard .wbtns');
  await card();
  const ml=()=>p.page.evaluate('waterOf(today())');
  const one='.wcard .wbtns .btn.primary', two='.wcard .wbtns .btn:nth-child(2)', back='.wcard .wbtns .btn.wic';
  const tap=async sel=>{await p.page.click(sel);await p.page.waitForTimeout(30)};
  const reset=v=>p.page.evaluate('ST.water.log={};ST.water.ent=[];'+(v?'ST.water.log[today()]='+v+';':'')+'save();render()');
  const gone=()=>p.page.evaluate("Object.keys(goneAll()).filter(function(k){return k.indexOf('water:')===0}).length");

  await t('the arrow walks back the day one entry at a time, then stands disabled at zero',async()=>{
    await reset(0);
    await tap(one); await tap(two); is(await ml(),750,'after 250 + 500');
    await tap(back); is(await ml(),250,'first arrow');
    await tap(back); is(await ml(),0,'second arrow');
    is(await p.page.$eval(back,b=>b.disabled),true,'the arrow at zero');
  });
  await t('subtracting never goes below zero: 100 ml logged before, the arrow takes 100, not 250',async()=>{
    await reset(100);
    await tap(back); is(await ml(),0,'after the arrow');
    /* what it says it took is what it took: the island reads −100 ml */
    is((await p.page.$eval('#island b',b=>b.textContent)).replace(/\s/g,''),'−100ml','the island');
    is(await p.page.evaluate('ST.water.log[today()]===undefined'),true,'the day holds no negative remainder');
    await reset(100);
    is(await p.page.evaluate('undoWater(today())'),100,'the amount the arrow reports');
    is(await p.page.evaluate('undoWater(today())'),0,'nothing more to take');
    await reset(0); await tap(one); await tap(two);
    is(await p.page.evaluate('addWater(-5000)'),0,'a large minus');
  });
  await t('the island\'s Undo takes back exactly the entry just added, with its tombstone',async()=>{
    await reset(0); const g0=await gone();
    await tap(two); is(await ml(),500,'after +500');
    await p.page.waitForSelector('#island .iact');
    await p.page.click('#island .iact'); await p.page.waitForTimeout(60);
    is(await ml(),0,'after Undo');
    is(await gone(),g0+1,'a tombstone for the entry');
  });
  await t('after a real reload the arrow still takes back exactly the last tap (500, not 250)',async()=>{
    await reset(0); await tap(one); await tap(two);
    await p.page.reload({waitUntil:'load'}); await p.page.waitForTimeout(700);
    await card();
    is(await ml(),750,'the entries survived the reload');
    await tap(back); is(await ml(),250,'after the arrow');
  });
  await t('a tap cut short by the 10 000 cap is taken back by what it really added',async()=>{
    await reset(9800);
    await tap(two); is(await ml(),10000,'capped');
    await tap(back); is(await ml(),9800,'after the arrow');
  });
  await t('the second amount set on the water screen survives a reload and is what the button adds',async()=>{
    await reset(0);
    await p.page.click('.wcard .wgear'); await p.page.waitForSelector('.wscr #w_serve2');
    await p.page.fill('#w_serve2','600'); await p.page.dispatchEvent('#w_serve2','input');
    await p.page.click('.k-screen [data-save]'); await p.page.waitForTimeout(60);
    await p.page.reload({waitUntil:'load'}); await p.page.waitForTimeout(700);
    await card();
    await tap(two); is(await ml(),600,'the second button after the reload');
  });
  await t('an entry deleted from the water screen is gone, with its tombstone',async()=>{
    await reset(0); await tap(one); await tap(two); const g0=await gone();
    await p.page.click('.wcard .wgear'); await p.page.waitForSelector('.wscr .wentry');
    is(await p.page.$$eval('.wscr .wentry',r=>r.length),2,'two entries listed');
    await p.page.click('.wscr .wentry .iconbtn.del');            // the newest first: the 600
    await p.page.waitForSelector('#scrim .sheetc');
    await p.page.evaluate(()=>{const b=[...document.querySelectorAll('#scrim button')].find(x=>/Delete/.test(x.textContent));b.click()});
    await p.page.waitForTimeout(400);
    is(await ml(),250,'after deleting the 600');
    is(await gone(),g0+1,'a tombstone for the entry');
    is(await p.page.$$eval('.wscr .wentry',r=>r.length),1,'one entry left');
  });
  is(p.clean(),true,'page errors: '+p.errors.join(' | '));
  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
