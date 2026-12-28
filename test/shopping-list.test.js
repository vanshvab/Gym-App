/* OVERHUMAN — the shopping list (Ivan, 28 Dec: «давай додавати її, виглядає прикольно»; of the second picture «за
   рецептами зверху в слайдері»; «ціну можна прибрати… як звичайні апки… для походу в магазин»; «має бути професійний,
   як найкращих апок»).

   Food's switch has a fourth mode, Shopping, right after Recipes. A recipe goes on the list with the portions chosen on
   its page; the same food of two recipes is one line with the grams added; water is not bought. Anything can be added
   from one field: a food of the catalogue, or words for something that is no food (paper towels). A line can say how much
   in grams or in pieces. A tick sends it to "In the bag" at the bottom and the toast offers it back. Every choice is a
   value that travels: a tick off is 0, a line taken off is on:0 with its time, never a missing key.

   Expected figures from data/recipes.js by hand:
     chicken-rice-broccoli: chk-raw 180, rice-b-r 50, broc-raw 150, pepper-red 80, olive-oil 5, lemon-j 10, water 110
     cod-greens: cod-r 250, broc 200, spinach 50, tomato 150, cucumber 100, olive-oil 6, lemon-j 10
     two portions of the first and one of the second: olive oil 5×2+6 = 16 g, lemon juice 10×2+10 = 30 g,
     chicken 180×2 = 360 g, no water; 6 bought foods + 7 − 2 shared = 11 lines.

     node test/shopping-list.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-06T19:30:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('FAIL no browser\n\n0 passed, 1 failed');process.exitCode=1;return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=ms=>pg.waitForTimeout(ms||300);
  const open=async id=>{await ev(i=>{NAV=[];TAB='food';render();rcpOpen(i)},id);await settle(500)};
  const shop=async()=>{await ev(()=>{if(SHEET)closeSheet();NAV=[];TAB='food';viewSet('food.scope','shop');render()});await settle()};
  const titles=()=>ev(()=>[...document.querySelectorAll('#view .sectitle')].map(x=>x.textContent));
  const tick=k=>ev(k=>{const i=recipeShopItems().findIndex(x=>x.key===k);document.querySelector('#view .rcp-tick[onclick^="rcpShopGot('+i+',"]').click()},k);

  await t('Shopping stands on Food\'s switch right after Recipes',async()=>{
    await shop();
    eq(await ev(()=>FOOD_SCOPES.slice()),['log','strategy','recipes','shop']);
    eq(await ev(()=>!!document.querySelector('.rcp-shopadd')),true,'the field to add');
  });
  await t('two portions of one recipe and one of another: the same foods are one line, grams added, no water',async()=>{
    await ev(()=>{ST.food.rshop={};ST.food.rgot={};ST.food.rswap={};ST.food.rshopx={};save()});
    await open('chicken-rice-broccoli');
    eq(await ev(()=>document.getElementById('rcp_shop').textContent),'Add to shopping list');
    await pg.tap('[data-k=rcp1]');await settle(150);
    await pg.tap('#rcp_shop');await settle();
    eq(await ev(()=>document.getElementById('rcp_shop').textContent),'In the shopping list · 2 servings','the button says it is done');
    await open('cod-greens');await pg.tap('#rcp_shop');await settle();
    const it=await ev(()=>Object.fromEntries(recipeShopItems().map(x=>[x.key,[x.g,x.from.length]])));
    eq(it['olive-oil'],[16,2],'olive oil');eq(it['lemon-j'],[30,2],'lemon juice');eq(it['chk-raw'],[360,1],'chicken');
    eq(it.water,undefined,'water');eq(Object.keys(it).length,11,'lines');
  });
  await t('the list by the shop\'s sections; a tick goes to the bag at the bottom, is a value, and Undo brings it back',async()=>{
    await shop();
    eq(await titles(),['Vegetables and fruit','Meat and fish','Grains, bread and beans','Oils, nuts and sweet','Recipes']);
    await tick('olive-oil');await settle();
    eq(await ev(()=>ST.food.rgot['olive-oil']),1);
    eq(await titles(),['Vegetables and fruit','Meat and fish','Grains, bread and beans','In the bag · 1','Recipes'],'the oil left its section');
    eq(await ev(()=>document.querySelector('.rcp-shopsum').textContent),'10 of 11 left to buy');
    await ev(()=>document.querySelector('#island .iact').click());await settle();
    eq(await ev(()=>ST.food.rgot['olive-oil']),0,'Undo: 0, not a missing key');
  });
  await t('anything can be added from one field: words for paper towels, and a banana from the catalogue',async()=>{
    await pg.tap('.rcp-shopadd');await settle(400);
    eq(await ev(()=>NAV[NAV.length-1].screen+':'+NAV[NAV.length-1].params.id),'search:shop');
    await pg.fill('#sq','Paper towels');await settle();
    await pg.tap('#slocal .k-row >> nth=0');await settle();
    eq(await ev(()=>{const r=ST.food.rshopx['txt:paper towels'];return[r.on,r.t,r.at>0]}),[1,'Paper towels',true]);
    eq(await ev(()=>document.getElementById('sq').value),'','the field is empty for the next one');
    await pg.fill('#sq','banana');await settle();
    await ev(()=>{const i=SHOPHITS.findIndex(f=>f.base==='banana');document.querySelector('#slocal [onclick="rcpShopHit('+i+')"]').click()});await settle();
    eq(await ev(()=>ST.food.rshopx.banana.on),1);
    await shop();
    eq(await titles(),['Vegetables and fruit','Meat and fish','Grains, bread and beans','Oils, nuts and sweet','For the home and other','Recipes'],'the banana joins the vegetables, the towels a section of their own');
  });
  await t('how much, in pieces: ten eggs',async()=>{
    await ev(()=>{shopAdd(baseById('egg-raw'),0)});
    await ev(()=>{go('shopitem',{k:'egg-raw'})});await settle();
    await ev(()=>{const c=[...document.querySelectorAll('#view .k-chips .k-chip')];c[1].click()});
    await ev(()=>{const q=document.getElementById('si_q');q.value='10';q.dispatchEvent(new Event('input',{bubbles:true}))});
    eq(await ev(()=>!document.querySelector('#view [data-save]').classList.contains('k-idle')),true,'Save shows after a change');
    await ev(()=>document.querySelector('#view [data-save]').click());await settle();
    eq(await ev(()=>[ST.food.rshopx['egg-raw'].n,ST.food.rshopx['egg-raw'].g]),[10,0]);
    eq(await ev(()=>/10 pcs/.test(document.querySelector('#view').textContent)),true,'the list says 10 pcs');
  });
  await t('a line taken off asks first, stays as on:0, and is offered again among the recent ones',async()=>{
    await ev(()=>{go('shopitem',{k:'txt:paper towels'})});await settle();
    await ev(()=>document.querySelector('#view [onclick^="rcpShopOff"]').click());await settle();
    eq(await ev(()=>!!document.querySelector('#scrim .btn.danger')),true,'asks');
    await pg.tap('#scrim .btn.danger');await settle();
    eq(await ev(()=>ST.food.rshopx['txt:paper towels'].on),0);
    eq(await ev(()=>shopRecent().map(x=>x.t)),['Paper towels']);
    await ev(()=>rcpShopAgain('txt:paper towels'));
    eq(await ev(()=>ST.food.rshopx['txt:paper towels'].on),1,'back with one tap');
  });
  await t('what one usually eats: logged on 3 of the last 28 days, with a week\'s grams',async()=>{
    /* 6 days of 150 g of cod in the 28 days before 6 Dec: 900 g ÷ 4 = 225 g a week; 2 days of tofu is not enough */
    const u=await ev(()=>{ST.food.log=ST.food.log.filter(e=>!/^(cod-r|tofu)$/.test(e.base||''));
      [2,5,9,12,20,27].forEach(i=>addFood(Object.assign(foodCore(baseById('cod-r')),{name:baseName(baseById('cod-r')),date:addDays(today(),-i),g:150,meal:'Прийом'})));
      [3,4].forEach(i=>addFood(Object.assign(foodCore(baseById('tofu')),{name:baseName(baseById('tofu')),date:addDays(today(),-i),g:100,meal:'Прийом'})));
      recipeShopSet('cod-greens',0);return shopUsual().find(x=>x.base==='cod-r')||null});
    eq(u&&[u.n,u.g],[6,225]);
    eq(await ev(()=>shopUsual().some(x=>x.base==='tofu')),false,'two days is not usual');
  });
  await t('a product of one\'s own in place of the chicken is its own line, the chicken is gone from the list',async()=>{
    await ev(()=>{ST.food.rswap={'chicken-rice-broccoli/chk-raw':{at:Date.now(),f:foodCore(baseById('beef90-r'))}};save()});
    const keys=await ev(()=>recipeShopItems().map(x=>x.key));
    eq(keys.includes('chk-raw'),false);eq(keys.some(k=>/^own:/.test(k)),true);
    await ev(()=>{ST.food.rswap={};save()});
  });
  await t('one recipe taken off asks first, then only what it alone needed goes',async()=>{
    await ev(()=>recipeShopSet('cod-greens',1));await shop();
    await ev(()=>document.querySelector('#view .rcp-shoprc [onclick="rcpShopDrop(\'cod-greens\')"]').click());await settle();
    await pg.tap('#scrim .btn.danger');await settle();
    eq(await ev(()=>[ST.food.rshop['cod-greens'],recipeShopIds()]),[0,['chicken-rice-broccoli']]);
    eq(await ev(()=>recipeShopItems().find(x=>x.key==='olive-oil').g),10,'the oil of the first alone');
  });
  await t('a new list: every recipe, tick and line written as a value, and the empty list says how to fill it',async()=>{
    await ev(()=>document.querySelector('#view [onclick="rcpShopClear()"]').click());await settle();
    await pg.tap('#scrim .btn.danger');await settle();
    eq(await ev(()=>Object.values(ST.food.rshop).every(v=>v===0)&&Object.values(ST.food.rgot).every(v=>v===0)&&Object.values(ST.food.rshopx).every(r=>r.on===0&&r.at>0)),true);
    eq(await ev(()=>!!document.querySelector('#view .rcp-none')),true);
  });
  await t('the screen stays on in the shop only when asked, and lets go on leaving the list',async()=>{
    await pg.addInitScript(()=>{window.__wl={req:0,rel:0};Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:function(){window.__wl.req++;return Promise.resolve({release:function(){window.__wl.rel++;return Promise.resolve()}})}}})});
    await ev(()=>{shopAddText('Soap');viewSet('shop.awake',0)});
    await pg.reload({waitUntil:'load'});await settle(900);await shop();
    eq(await ev(()=>window.__wl.req),0,'not asked for');
    await pg.tap('#shop_awake');await settle();
    eq(await ev(()=>window.__wl.req>=1),true,'asked for');
    await ev(()=>{viewSet('food.scope','recipes');render()});await settle();
    eq(await ev(()=>window.__wl.rel>=1),true,'released');
  });
  await t('no page errors',async()=>{if(!P.clean())throw new Error(P.errors.join(' | '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exitCode=1;
})();
