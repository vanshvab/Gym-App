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
     Add caffeine's back arrow → the newest coffee of the day goes, with its tombstone, and stays gone on reload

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
  const coffeeBtn="#cafcard .cafbtns .cafq[onclick^=\"cafQuick('coffee'\"]";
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

  /* Ivan, 20 Dec, of the Add caffeine list: «немає змоги мінуснути останнє додане… каву з цього меню»; variant W,
     «Одобряю»: the Water card's back arrow on each drink logged today. Two coffees (95 mg each, 237 g × 40/100);
     one tap on the arrow → one coffee, 95 mg less, the entry's tombstone, and still one after a real reload.
     And + keeps the list on screen. */
  await t('on Add caffeine, the back arrow takes one coffee of two away, and it stays away after a reload',async()=>{
    await p.page.evaluate("ST.food.log=ST.food.log.filter(function(e){return e.date!==today()});save()");
    await p.screen("TAB='food';NAV=[];FDAY=null;cafMoreOpen()",'.cafmore');
    const row="#view .cafrow:has(.cafadd[onclick=\"cafMoreAdd('coffee')\"])";
    is(await p.page.$(row+' .cafback'),null,'no arrow before anything is logged');
    await p.page.click(row+' .cafplus'); await p.page.waitForTimeout(120);
    is(await p.page.evaluate("NAV.length&&NAV[NAV.length-1].screen"),'cafmore','+ keeps the list on screen');
    await p.page.click(row+' .cafadd'); await p.page.waitForTimeout(120);
    is(await mg(),190,'two coffees, 95 + 95');
    is(await p.page.evaluate("(cafDrinkDay(today()).coffee||[]).length"),2,'two coffees today');
    must(/2/.test(await p.page.$eval(row+' .k-sub',e=>e.textContent)),'the row did not count today\'s two');
    const g0=await gone();
    await p.page.click(row+' .cafback'); await p.page.waitForTimeout(150);
    is(await mg(),95,'one coffee taken back: 190 − 95');
    is(await p.page.evaluate("(cafDrinkDay(today()).coffee||[]).length"),1,'one coffee left');
    is(await gone(),g0+1,'its tombstone');
    is(await p.page.evaluate("NAV.length&&NAV[NAV.length-1].screen"),'cafmore','the arrow keeps the list on screen');
    await p.page.reload({waitUntil:'load'}); await p.page.waitForTimeout(700);
    is(await mg(),95,'still one coffee after a real reload');
    is(await p.page.evaluate("(cafDrinkDay(today()).coffee||[]).length"),1,'one entry after the reload');
    await p.page.evaluate("ST.food.log.filter(function(e){return e.date===today()}).forEach(function(e){rmFood(safeId(e.id))})");
  });

  await t('the switch hides the card, and that survives a reload',async()=>{
    await card();
    await p.page.evaluate("cedStart('food')"); await p.page.click('#cafcard .ced-set'); await p.page.evaluate("viewSet('cards.edit','')"); await p.page.waitForSelector('#scrim [role=switch]');
    await p.page.click('#scrim [role=switch]'); await p.page.waitForTimeout(120);
    await p.page.evaluate('closeSheet()'); await p.page.waitForTimeout(250);
    is(await p.page.$('#cafcard'),null,'gone at once');
    await p.page.reload({waitUntil:'load'}); await p.page.waitForTimeout(700);
    await p.screen("TAB='food';NAV=[];FDAY=null",'.spcard');
    is(await p.page.$('#cafcard'),null,'still gone after a real reload');
    is(await p.page.evaluate('ST.settings.cafCard'),false,'stored as a value');
  });

  await t('nothing threw',async()=>{if(!p.clean())throw new Error(p.errors.join(' ; '))});
  /* A tester, 21 Dec: "here should be what you drink most often". By hand, in the 60 days before 20 Dec: black tea 4,
     a Red Bull found by search 3 (250 g × 32 mg = 80), espresso 1, an old latte 9 times but 61+ days ago. */
  await t('the quick drinks are what is drunk most: black tea, the Red Bull from search, espresso, then the usual ones',async()=>{
    await p.page.evaluate(()=>{
      const add=(name,g,n,back)=>{for(let i=0;i<n;i++)ST.food.log.push({id:'q'+name.slice(0,3).replace(/ /g,'')+i,date:addDays(today(),-back-i),t:600,name:name,g:g,per:{kcal:45,p:0,c:11,f:0},meal:'Прийом',code:null})};
      ST.food.log=ST.food.log.filter(e=>!cafOfEntry(e));add('Black tea',237,4,1);add('Red Bull',250,3,2);add('Espresso',30,1,1);add('Latte',240,9,61);ST.settings.cafCard=true;save()});
    await card();
    const names=()=>p.page.$$eval('#cafcard .cafbtns .cafq b',b=>b.map(x=>x.textContent));
    is(await names(),['Black tea','Red Bull','Espresso','Coffee','Energy']);
    await p.page.click('#cafcard .cafbtns .cafq:nth-child(2)');await p.page.waitForTimeout(80);
    is(await mg(),80,'one tap logs the Red Bull again');
    is(await p.page.evaluate("ST.food.log.filter(e=>e.date===today()&&e.name==='Red Bull').map(e=>[e.g,e.per.kcal])"),[[250,45]],'the same can');
    is(await names(),['Black tea','Red Bull','Espresso','Coffee','Energy'],'the buttons did not move under the finger');
  });
  /* Ivan, 22 Dec: «Тут в тебе три варіанти, і вони всі дуже обрізають текст. Я би краще зробив би один, може півтора
     варіанти. І зробив би це слайдером». Three phones, both languages, a long name among them: the whole name is on
     the card (nothing cut in the one it opens on), the amount and the mg with it, and the next card shows its edge. */
  await t('the quick drinks cut their names: one card whole and the next one\'s edge, SE to Pro Max, both languages',async()=>{
    for(const lang of ['en','uk'])for(const w of [375,390,430]){
      await p.page.setViewportSize({width:w,height:760});
      await p.page.evaluate(l=>{ST.settings.lang=l;ST.food.log=ST.food.log.filter(e=>!cafOfEntry(e));cafDrinkAdd('energy02',addDays(today(),-1));cafDrinkAdd('energy02',addDays(today(),-2));cafDrinkAdd('pepsi0',addDays(today(),-1));save()},lang);
      await card();
      const r=await p.page.evaluate(()=>{const s=document.querySelector('#cafcard .cafbtns'),v=s.getBoundingClientRect(),c=[...s.children];
        const box=c.map(e=>e.getBoundingClientRect()), cut=c.filter(e=>{const b=e.querySelector('b'),m=e.querySelector('small');return b.scrollHeight>b.clientHeight+1||m.scrollWidth>m.clientWidth+1}).map(e=>e.textContent);
        return{whole:box[0].right<=v.right,edge:v.right-box[1].left,w1:box[1].width,cut:cut,txt:c[0].textContent,page:document.documentElement.scrollWidth<=innerWidth}});
      if(!r.whole||!(r.edge>=r.w1*.2&&r.edge<=r.w1*.7))throw new Error(lang+' '+w+': not one and a half cards '+JSON.stringify(r));
      is(r.cut,[],lang+' '+w+': cut names');is(r.page,true,'the page scrolls sideways');
      if(!/500 (ml|мл) · 160 (mg|мг)/.test(r.txt))throw new Error('the first card does not say its amount and mg: '+r.txt);
    }
    await p.page.evaluate(()=>{ST.settings.lang='en';save()});await p.page.setViewportSize({width:390,height:844});
  });
  /* Ivan, 22 Dec: «own dish… еспресо з 200 грам апельсинового соку… Bumblebee… щоб тобі додавався і як останнє, що ти
     пив в кофеїн». The whole way with taps: Add caffeine → make your own drink → two parts → Save → Add. */
  await t('Bumblebee made from an espresso and orange juice is in the caffeine card, its strip and Add caffeine, after a reload too',async()=>{
    await p.page.evaluate(()=>{ST.food.log=ST.food.log.filter(e=>!cafOfEntry(e));ST.food.custom=[];ST.food.recent=[];ST.food.fav=[];save()});
    await p.screen("TAB='food';NAV=[];FDAY=null;cafMoreOpen()",'.cafmore');
    await p.page.click('.cafmore [onclick="openDrink()"]');await p.page.waitForTimeout(200);
    is(await p.page.$('#rc_w'),null,'nothing to cook in a drink');
    await p.page.fill('#rc_n','Bumblebee');
    for(const q of ['','orange juice']){
      await p.page.click('#view button[onclick="rcAdd()"]');await p.page.waitForTimeout(250);
      if(q){await p.page.fill('#sq',q);await p.page.waitForTimeout(250)}
      await p.page.click('#slocal .flist .addic');await p.page.waitForTimeout(250);
    }
    is(await p.page.$$eval('.rcing input',a=>a.map(i=>i.value)),['30','200'],'millilitres of each');
    const sum=await p.page.$eval('#rc_sum',e=>e.textContent);
    /* espresso 2.7 + juice 200 ml × 1.05 × 45/100 = 94.5 → 97 kcal; 230 ml; 63.6 → 64 mg */
    if(!/230 ml · 97 kcal/.test(sum)||!/Caffeine: 64 mg/.test(sum))throw new Error('the sum says: '+sum);
    await p.page.click('#view [data-save]');await p.page.waitForTimeout(300);
    is(await p.page.evaluate("NAV[NAV.length-1].screen"),'portion');
    await p.page.evaluate('savePortion()');await p.page.waitForTimeout(200);
    is(await mg(),64,'the day');
    await p.page.reload({waitUntil:'load'});await p.page.waitForTimeout(700);
    await card();
    is(await mg(),64,'after a reload');
    is(await p.page.$eval('#cafcard .cafbtns .cafq',e=>e.querySelector('b').textContent+' '+e.querySelector('small').textContent),'Bumblebee 230 ml · 64 mg','first in the strip');
    await p.page.click('#cafcard .cafbtns .cafq');await p.page.waitForTimeout(150);
    is(await mg(),128,'one tap adds another'); 
    await p.page.click('#island .iact');await p.page.waitForTimeout(150);is(await mg(),64,'Undo');
    await p.screen("TAB='food';NAV=[];FDAY=null;cafMoreOpen()",'.cafmore');
    await p.page.click(".cafrow .cafplus[onclick^='cafMoreAdd(null']");await p.page.waitForTimeout(150);is(await mg(),128,'from Add caffeine');
    await p.page.click(".cafrow .cafback[onclick^='cafMoreBack(null']");await p.page.waitForTimeout(150);is(await mg(),64,'and back');
  });
  /* Ivan, 22 Dec: «Вони всі мають значок кави… Бо Battery Original вони показують як кава. А це енергетик» */
  await t('Battery Original shown as coffee: the strip and the day\'s list draw each drink as what it is, the unknown as a bottle',async()=>{
    await p.page.evaluate(()=>{ST.food.log=ST.food.log.filter(e=>!cafOfEntry(e));ST.food.custom=[];ST.food.recent=[];
      const A=(name,g,caf,n)=>{for(let i=0;i<n;i++)ST.food.log.push({id:'ic'+name.replace(/\W/g,'')+i,date:addDays(today(),-i),t:500+n,name,g,qty:g,unit:'мл',per:{kcal:20,p:0,c:5,f:0},nut:{caffeine:caf},meal:'Прийом',code:null})};
      A('Battery Original',330,32,6);A('Beverages, coffee, brewed, espresso, restaurant-prepared',30,212,5);A('Better Fresh',330,20,4);A('Beverages, carbonated, cola, regular',330,10,3);save()});
    const seen=sel=>p.page.evaluate(sel=>{const by={};['cafBolt','cafCup','cafMug','glass','bottle','pill'].forEach(k=>{const d=document.createElement('div');d.innerHTML=icon(k,20);by[d.querySelector('svg').innerHTML]=k});
      return [...document.querySelectorAll(sel)].slice(0,4).map(e=>by[e.querySelector('svg').innerHTML])},sel);
    await card();is(await seen('#cafcard .cafqi'),['cafBolt','cafCup','bottle','glass'],'the strip');
    await p.page.evaluate('caffeineInfo()');await p.page.waitForTimeout(250);
    is(await seen('#scrim .cafpic'),['glass','bottle','cafCup','cafBolt'],'the day, in the order they were had');
    await p.page.evaluate('closeSheet()');
  });
  await t('nothing threw in the drinks',async()=>{if(!p.clean())throw new Error(p.errors.join(' ; '))});
  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
