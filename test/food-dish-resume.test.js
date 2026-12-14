/* OVERHUMAN — changing a dish, the app closed and opened again: the same dish
   is on screen, never an empty "New dish" whose Save makes a second one.

   The dish page (screen 'recipe') kept the dish being changed only in the
   page's memory (RC). iOS stops the app in the background; the next start put
   the stack back (core/resume.js) and RC was the empty default: the page said
   "New dish" with no name and no ingredients, and Save would have created a
   second dish. The same shape as the empty Add food page (Ivan, 14 Dec: «Коли
   входжу в апку, у мене висить така хрінь»; test/food-resume.test.js).

   Every reload is a real one (page.reload), as iOS killing the app is.
   Real data: the app's USDA base rows (as in food-dish.test.js):
     white rice, raw 365 kcal / 100 g; chicken breast, raw 120 kcal / 100 g;
     150 g rice + 300 g chicken = 547.5 + 360 = 907.5 kcal, cooked 750 g in 3
     servings → the dish is 907.5 / 750 × 100 = 121 kcal per 100 g.
   A third ingredient picked after the restart: 100 g chicken → 4 parts, and
     the dish is 907.5 + 120 = 1027.5 kcal.

     node test/food-dish-resume.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-14T19:30:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,colorScheme:'light'}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(350);
  const reload=async()=>{await pg.reload();await pg.waitForFunction(()=>typeof ST!=='undefined'&&typeof NAV!=='undefined'&&!!document.querySelector('#tabbar'));await pg.waitForTimeout(700)};
  /* the page, read by selector */
  const look=()=>ev(()=>({nav:NAV.map(x=>x.screen),
    title:(document.querySelector('#view .k-screen h1, #view .k-title')||{}).textContent||'',
    name:(document.querySelector('#rc_n')||{}).value,
    rows:document.querySelectorAll('#rc_list [data-i], #rc_list .k-row, #rc_list input').length,
    items:RC.items.map(x=>[x.name,x.g]),id:RC.id,scrim:!!SHEET}));
  const dishes=()=>ev(()=>dishList().map(d=>({id:d.id,name:d.name,parts:d.parts.map(x=>x.g),kcal:Math.round(d.per.kcal*10)/10})));
  /* one dish, made through the app's own page */
  await ev(()=>{ST.food.custom=[];ST.food.log=[];save();NAV=[];setTab('food');render()});await settle();
  await ev(()=>{openRecipe();const r=FOOD_BASE.find(x=>x.base==='rice-w-r'),c=FOOD_BASE.find(x=>x.base==='chk-raw');
    RC.items=[{name:r.en,g:150,per:r.per},{name:c.en,g:300,per:c.per}];render()});await settle();
  await pg.fill('#rc_n','Rice bowl');await pg.fill('#rc_w','750');await pg.fill('#rc_s','3');await settle();
  await ev(()=>rcSave());await settle();
  const d0=(await dishes())[0];
  const open=async()=>{await ev(()=>{if(SHEET)closeSheet();NAV=[];setTab('food');render()});await settle();
    await ev(id=>openRecipe(dishById(id)),d0.id);await settle()};

  await t('the dish to start from: Rice bowl, 150 g + 300 g, 121 kcal per 100 g',async()=>{
    eq(await dishes(),[{id:d0.id,name:'Rice bowl',parts:[150,300],kcal:121}]);
  });
  await t('a dish being changed, untouched; the app is closed and opened: the same dish, not an empty "New dish"',async()=>{
    await open();
    const was=await look();
    eq([was.title,was.name,was.items.length],['Dish','Rice bowl',2],'before');
    await reload();
    const now=await look();
    eq(now.nav,['recipe'],'the stack');
    eq([now.title,now.name,now.items,now.id],[was.title,'Rice bowl',was.items,d0.id]);
  });
  await t('its name changed by hand; closed and opened: the new name is there, and Save changes the one dish — no second one',async()=>{
    await open();
    await pg.fill('#rc_n','Chicken rice bowl');await settle();
    await reload();
    const now=await look();
    eq([now.title,now.name,now.items.length,now.id,now.scrim],['Dish','Chicken rice bowl',2,d0.id,false]);
    eq(await ev(()=>!document.querySelector('.k-bar [data-save]').classList.contains('k-idle')),true,'Save is offered: something changed');
    await ev(()=>rcSave());await settle();
    const d=await dishes();
    eq(d.length,1,'one dish');
    eq([d[0].id,d[0].name,d[0].parts],[d0.id,'Chicken rice bowl',[150,300]]);
  });
  await t('an ingredient being picked for the dish (its food page open); closed and opened: Add puts it into the same dish',async()=>{
    await open();
    await ev(()=>rcAdd());await settle();
    await ev(()=>openPortion(Object.assign({},FOOD_BASE.find(x=>x.base==='chk-raw'))));await settle();
    eq(await ev(()=>NAV.map(x=>x.screen)),['recipe','search','portion'],'the stack before');
    await ev(()=>{if(typeof padClose==='function')padClose();const q=document.querySelector('#pf_q');q.value='100';pfCalc()});await settle();
    await reload();
    eq(await ev(()=>NAV.map(x=>x.screen)),['recipe','search','portion'],'the stack after');
    const n0=await ev(()=>ST.food.log.length);
    await ev(()=>{if(typeof padClose==='function')padClose();savePortion()});await settle();
    const now=await look();
    eq([now.nav,now.title,now.id,now.items.map(x=>x[1])],[['recipe'],'Dish',d0.id,[150,300,100]]);
    eq(await ev(()=>ST.food.log.length),n0,'nothing went into the diary');
    await ev(()=>rcSave());await settle();
    const d=await dishes();
    eq([d.length,d[0].id,d[0].parts],[1,d0.id,[150,300,100]]);
  });
  await t('a new dish, its name typed; closed and opened: still the new dish, with the name',async()=>{
    await ev(()=>{if(SHEET)closeSheet();NAV=[];setTab('food');render();openRecipe(null)});await settle();
    await pg.fill('#rc_n','Oat pot');await settle();
    await reload();
    const now=await look();
    eq([now.nav,now.title,now.name,now.id],[['recipe'],'New dish','Oat pot',null]);
  });
  if(P.errors&&P.errors.length)console.log('page errors: '+P.errors.join(' | '));
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close();
  process.exit(fail?1:0);
})();
