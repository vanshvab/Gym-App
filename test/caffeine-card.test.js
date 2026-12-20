/* OVERHUMAN — the caffeine card on Food, through the running app (ui/screen-supps.js caffeineCard)

   Ivan, 20 Dec, of the pictures, variant C: «Мені подобається найбільший варіант… Оцей найбільше мені подобається
   візуально, дуже гарно»; and «кава є різна… предтрени… кофеїн таблетками… повинен дружити з карточкою кофеїну».
   What a person does with it, each step through the screen's own buttons, the state read back from the app:
     a coffee in one tap  → one food entry of this minute, 95 mg (brewed coffee 237 g × 40 mg/100 g = 94.8)
     the island's Undo    → the entry gone, with its tombstone
     the list's pencil    → the entry's own edit screen
     the list's trash     → asks in the same sheet; Remove takes the entry away, with its tombstone
     a pill ticked in Supplements → on the card's list as a supplement; removed there, the same tick is "not taken"
     the gear's switch    → the card is gone, and still gone after a real reload

     node test/caffeine-card.test.js                                            */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

const DAY='2026-12-20';
(async()=>{
  const p=await boot({lang:'en',seed:'lifter',clockRun:DAY+'T09:30:00',state:"ST.food.log=ST.food.log.filter(function(e){return e.date!=='"+DAY+"'});"});
  if(!p){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const card=()=>p.screen("TAB='food';NAV=[];FDAY=null",'#cafcard .cafbtns');
  const mg=()=>p.page.evaluate('caffeineDay(today()).mg');
  const coffees=()=>p.page.evaluate("ST.food.log.filter(function(e){return e.date===today()&&caffeineDay(today()).items.some(function(x){return x.id===e.id})}).map(function(e){return{g:e.g,t:e.t}})");
  const gone=()=>p.page.evaluate("Object.keys(goneAll()).filter(function(k){return k.indexOf('food:')===0}).length");
  const coffeeBtn="#cafcard .cafbtns .btn[onclick^=\"cafQuick('coffee'\"]";
  await card();
  must((await mg())===0,'the day starts with no caffeine');

  await t('the caffeine card adds a coffee in one tap and it can be undone, edited and removed',async()=>{
    /* one tap */
    await p.page.click(coffeeBtn); await p.page.waitForTimeout(80);
    is(await mg(),95,'one coffee');
    const one=await coffees(); is(one.length,1,'one entry'); is(one[0].g,237,'a cup');
    is(await p.page.$eval('#cafcard .cafnum b',b=>b.textContent),'95','the card says it');
    /* Undo on the island: exactly that entry, with its tombstone */
    const g0=await gone();
    await p.page.waitForSelector('#island .iact'); await p.page.click('#island .iact'); await p.page.waitForTimeout(80);
    is(await mg(),0,'after Undo'); is(await gone(),g0+1,'a tombstone for the entry');
    /* again, then the list's pencil opens the entry's own screen */
    await card(); await p.page.click(coffeeBtn); await p.page.waitForTimeout(80);
    is(await mg(),95,'the second tap');
    await p.page.click('#cafcard .cafmeta'); await p.page.waitForSelector('#scrim .cafed');
    await p.page.click('#scrim .cafed button:not(.del)'); await p.page.waitForTimeout(250);
    is(await p.page.evaluate('NAV.length&&NAV[NAV.length-1].screen'),'foodedit','the pencil opens the entry');
    await p.page.evaluate('back()'); await card();
    /* the trash asks in the same sheet; Remove takes it away with its tombstone */
    await p.page.click('#cafcard .cafmeta'); await p.page.waitForSelector('#scrim .cafed .del');
    await p.page.click('#scrim .cafed .del'); await p.page.waitForTimeout(250);
    is(await mg(),95,'nothing goes before it is confirmed');
    const g1=await gone();
    await p.page.click('#scrim .k-btn.danger'); await p.page.waitForTimeout(250);
    is(await mg(),0,'removed'); is(await gone(),g1+1,'its tombstone');
  });

  await t('a caffeine pill ticked in Supplements is on the card\'s list, and removing it there is the same tick, not taken',async()=>{
    const id=await p.page.evaluate("(function(){var d=suppSaveCustom({n:'Caffeine pill',amount:200,unit:'mg',form:'tablet',sched:{kind:'daily',start:'2026-12-01'},times:['08:00']});save();return d.id})()");
    await card();
    /* the Supplements card's own check, on the pill's row */
    const row=await p.page.evaluateHandle(n=>[...document.querySelectorAll('.spcard .sprow')].find(r=>r.querySelector('.spname b').textContent===n),'Caffeine pill');
    must(row&&await row.evaluate(r=>!!r),'the pill is on the Supplements card');
    await (await row.$('.spck')).click();
    await p.page.waitForTimeout(80);
    is(await p.page.evaluate("suppTaken('"+id+"',today())"),true,'ticked in Supplements');
    is(await mg(),200,'200 mg on the card');
    await card(); await p.page.click('#cafcard .cafmeta'); await p.page.waitForSelector('#scrim .cafed .del');
    await p.page.click('#scrim .cafed .del'); await p.page.waitForTimeout(250);
    await p.page.click('#scrim .k-btn.danger'); await p.page.waitForTimeout(250);
    is(await p.page.evaluate("suppTaken('"+id+"',today())"),false,'not taken, in Supplements');
    is(await mg(),0,'off the card');
    is(await p.page.evaluate("ST.food.log.filter(function(e){return e.date===today()}).length"),0,'nothing was copied into the food log');
  });

  await t('the switch hides the card, and that survives a reload',async()=>{
    await card();
    await p.page.click('#cafcard .whead .wgear:last-child'); await p.page.waitForSelector('#scrim [role=switch]');
    await p.page.click('#scrim [role=switch]'); await p.page.waitForTimeout(120);
    await p.page.evaluate('closeSheet()'); await p.page.waitForTimeout(250);
    is(await p.page.$('#cafcard'),null,'gone at once');
    await p.page.reload({waitUntil:'load'}); await p.page.waitForTimeout(700);
    await p.screen("TAB='food';NAV=[];FDAY=null",'.spcard');
    is(await p.page.$('#cafcard'),null,'still gone after a real reload');
    is(await p.page.evaluate('ST.settings.cafCard'),false,'stored as a value');
  });

  await t('nothing threw',async()=>{if(!p.clean())throw new Error(p.errors.join(' ; '))});
  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
