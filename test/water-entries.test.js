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
     the gear screen (settings only since Ivan's «Прибери все що не є налаштуваннями», 14 Dec) lists no entries;
       100 logged before, +250, +500 = 850 stays 850, and the arrow then takes 500 → 350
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
  /* the water settings open from the Food screen's edit mode since 21 Dec (Ivan: «Я в кінці сторінки лишив би, мені
     здається»): Edit screen, then the card's «Set up» */
  const openWaterSet=async()=>{await p.page.evaluate("cedStart('food')");await p.page.click('.wcard .ced-set');await p.page.evaluate("viewSet('cards.edit','')")};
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
    await openWaterSet(); await p.page.waitForSelector('.wscr #w_serve2');
    await p.page.fill('#w_serve2','600'); await p.page.dispatchEvent('#w_serve2','input');
    await p.page.click('.k-screen [data-save]'); await p.page.waitForTimeout(60);
    await p.page.reload({waitUntil:'load'}); await p.page.waitForTimeout(700);
    await card();
    await tap(two); is(await ml(),600,'the second button after the reload');
  });
  await t('the gear screen lists no entries, and opening it leaves every entry and the legacy day as they were',async()=>{
    /* Ivan, 14 Dec, of the entries list on the gear screen: «Хєрня яка. Прибери все що не є налаштуваннями».
       The list goes; the data stays: 100 ml logged before entries were kept, then +250 and +500 = 850. */
    await p.page.evaluate('setWaterServe2(500)');   // the test above set it to 600
    await reset(100); await tap(one); await tap(two);
    const before=await p.page.evaluate('JSON.stringify(ST.water)');
    await openWaterSet(); await p.page.waitForSelector('.wscr #w_serve2');
    is(await p.page.$$eval('.wscr .k-row',r=>r.length),0,'rows on the gear screen');
    is(await p.page.$$eval('.wscr .iconbtn.del',r=>r.length),0,'trash buttons on the gear screen');
    is(await p.page.evaluate('JSON.stringify(ST.water)'),before,'ST.water after opening the gear screen');
    await p.page.evaluate('navBack()'); await card();
    is(await ml(),850,'the day still counts 100 + 250 + 500');
    await tap(back); is(await ml(),350,'the arrow still takes the last tap, 500');
  });
  await t('the card carries a drop beside its title and a blue capsule (Ivan, 14 Dec: «І додай краплю біля тексту, і зроби прогрес бар синім»)',async()=>{
    await reset(0); await tap(one); await card();
    const r=await p.page.evaluate(()=>{const i=document.querySelector('.wcard .wbar i'),h=document.querySelector('.wcard .whead');
      const d=h.querySelector('.wdrop svg');const bg=getComputedStyle(i).backgroundImage;
      return{drop:!!d&&d.getAttribute('aria-hidden')==='true'&&d.compareDocumentPosition(h.querySelector('.wttl'))===Node.DOCUMENT_POSITION_FOLLOWING,
        bg:bg,water:getComputedStyle(document.documentElement).getPropertyValue('--water').trim()}});
    is(r.drop,true,'a decorative drop before the title');
    /* the probe's page is light: --water is #1a6fd8 = rgb(26, 111, 216), the top of the capsule's gradient */
    is(r.water,'#1a6fd8','the token'); is(/rgb\(26, 111, 216\)/.test(r.bg),true,'the capsule is drawn in it: '+r.bg);
  });
  await t('the tracker\'s switch row (Ivan, 14 Dec: «Має бути як в налаштуваннях»): Cancel keeps it on, Switch off turns it off as a value',async()=>{
    await card();
    await openWaterSet(); await p.page.waitForSelector('.wscr [role=switch]');
    is(await p.page.$eval('.wscr [role=switch]',b=>b.getAttribute('aria-checked')),'true','on while tracking');
    is(await p.page.$$eval('.wscr .btn.ghost',b=>b.length),0,'the old centred button');
    await p.page.click('.wscr [role=switch]'); await p.page.waitForSelector('#scrim .btn.danger');
    await p.page.evaluate(()=>document.querySelector('#scrim .btn:not(.danger)').click()); await p.page.waitForTimeout(300);
    is(await p.page.evaluate('ST.water.on'),true,'after Cancel');
    await p.page.click('.wscr [role=switch]'); await p.page.waitForSelector('#scrim .btn.danger');
    await p.page.click('#scrim .btn.danger'); await p.page.waitForTimeout(400);
    is(await p.page.evaluate('ST.water.on'),false,'after Switch off: false, not missing');
    is(await p.page.$$eval('.wcard',c=>c.length),0,'the card leaves the food screen');
    await p.page.reload({waitUntil:'load'}); await p.page.waitForTimeout(700);
    is(await p.page.evaluate('ST.water.on'),false,'off after a real reload');
    /* the switch turns it back on where it is drawn with the tracker off */
    await p.page.evaluate("NAV=[{screen:'water',params:{}}];render()"); await p.page.waitForSelector('.wscr [role=switch]');
    is(await p.page.$eval('.wscr [role=switch]',b=>b.getAttribute('aria-checked')),'false','off');
    await p.page.click('.wscr [role=switch]'); await p.page.waitForTimeout(200);
    is(await p.page.evaluate('ST.water.on'),true,'switched back on');
  });
  is(p.clean(),true,'page errors: '+p.errors.join(' | '));
  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL the probe itself: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
