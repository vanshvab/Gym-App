/* OVERHUMAN — my dishes (Ivan, 7 Dec: "мені треба функція зі створенням
   власних страв / тарілок")

   A dish is made of several foods with their weights, the weight once cooked
   and the number of servings; it is logged whole or in part, changed,
   duplicated, deleted, saved from what was already eaten, and it syncs
   without coming back after a delete.

   Real data: the app's USDA base rows (as in food-recipe.test.js):
     white rice, raw 365 kcal / 100 g; chicken breast, raw 120 kcal / 100 g.
   150 g rice + 300 g chicken = 547.5 + 360 = 907.5 kcal; cooked 750 g in
   3 servings → one serving 250 g, the whole dish 750 g.

     node test/food-dish.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-06T19:30:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(300);
  pg.on('pageerror',e=>console.log('PAGEERR '+String(e.stack).split('\n').slice(0,3).join(' | ')));
  const dishes=()=>ev(()=>dishList().map(d=>({id:d.id,name:d.name,at:typeof d.at})));
  await ev(()=>{ST.food.custom=[];ST.food.log=[];ST.gone={};save();NAV=[];setTab('food');render()});

  /* Since Ivan's variant C (20 Dec, «Сі давай») a dish is made through Own → Own dish, not a row in the list. */
  await t('Add food shows "My dishes" under the favourites, and Own offers Own dish',async()=>{
    await ev(()=>addFoodSheet());await settle();
    await ev(()=>foodOwnSheet());await settle();
    eq(await ev(()=>!!document.querySelector('#scrim .k-row[onclick="openRecipe()"]')),true,'Own dish in Own');
    await ev(()=>closeSheet());await settle();
    eq(await ev(()=>/My dishes/.test(document.querySelector('#sres').textContent)),true,'section');
  });
  await t('a dish of rice and chicken, 750 g cooked in 3 servings, is saved with an id and a decision stamp',async()=>{
    await ev(()=>{openRecipe();const r=FOOD_BASE.find(x=>x.base==='rice-w-r'),c=FOOD_BASE.find(x=>x.base==='chk-raw');
      RC.items=[{name:r.en,g:150,per:r.per},{name:c.en,g:300,per:c.per}];render()});await settle();
    await pg.fill('#rc_n','Rice bowl');await pg.fill('#rc_w','750');await pg.fill('#rc_s','3');await settle();
    await ev(()=>rcSave());await settle();
    const d=await dishes();
    eq(d.length,1); eq(d[0].name,'Rice bowl'); eq(d[0].at,'number'); eq(typeof d[0].id,'string');
    eq(await ev(()=>foodUnits(dishList()[0]).map(u=>[u.n,u.g])),[['г',1],['уся страва',750],['порція',250]]);
  });
  await t('its page opens on one serving: 250 g, and 907.5 / 3 = 302.5 kcal',async()=>{
    eq(await ev(()=>NAV[NAV.length-1].screen),'portion');
    eq(await ev(()=>pfGrams()),250);
    eq(await ev(()=>PF.per.kcal*2.5),302.5);
  });
  await t('the whole dish is one tap on its unit: 750 g',async()=>{
    await ev(()=>pfPickUnit(foodUnits(PF).findIndex(u=>u.n==='уся страва')));await settle();
    eq(await ev(()=>pfGrams()),750);
  });
  await t('renaming keeps the one dish (same id)',async()=>{
    const id=(await dishes())[0].id;
    await ev(()=>pfEditDish());await settle();
    await pg.fill('#rc_n','Chicken rice bowl');await settle();
    await ev(()=>rcSave());await settle();
    const d=await dishes();
    eq(d.length,1); eq(d[0].id,id); eq(d[0].name,'Chicken rice bowl');
  });
  await t('Duplicate makes a second dish with its own id',async()=>{
    await ev(()=>pfDupDish());await settle();
    const d=await dishes();
    eq(d.length,2); eq(d[0].id!==d[1].id,true); eq(d[0].name,'Chicken rice bowl (copy)');
  });
  await t('Delete takes it out with a tombstone, and a reload does not bring it back',async()=>{
    const id=(await dishes())[0].id;
    await ev(()=>pfDelDish());await settle();
    await pg.tap('#scrim .btn.danger');await settle();
    eq((await dishes()).map(x=>x.id).includes(id),false,'gone');
    eq(await ev(i=>!!(ST.gone||{})['foodCustom:'+i],id),true,'tombstone');
    await pg.reload({waitUntil:'load'});await pg.waitForTimeout(900);
    eq((await dishes()).length,1,'after reload');
  });
  await t('the quick + on a dish never eaten logs one serving (250 g)',async()=>{
    await ev(()=>{ST.food.log=[];save();addFoodSheet();if(!dishOpened())dishFold()});await settle();
    await ev(()=>{const i=FPICK.findIndex(x=>isDish(x));quickFood(i)});await settle();
    eq(await ev(()=>ST.food.log.map(x=>x.g)),[250]);
  });
  await t('"Save the meal as a dish" in a meal\'s menu opens a dish with what was eaten in it',async()=>{
    await ev(()=>{ST.food.log=[];const r=FOOD_BASE.find(x=>x.base==='rice-w-r'),c=FOOD_BASE.find(x=>x.base==='chk-raw');
      addFood({date:today(),t:13*60+5,name:r.en,g:150,per:r.per,mid:'l'});addFood({date:today(),t:13*60+20,name:c.en,g:300,per:c.per,mid:'l'});
      NAV=[];setTab('food');render()});await settle();
    await ev(()=>mealMenu('l'));await settle();
    const b=await ev(()=>[...document.querySelectorAll('#scrim .btn')].filter(x=>/dish/.test(x.textContent)).length);
    eq(b,1,'offered in the menu');
    await ev(()=>{closeSheet();dishFromMeal(today(),'l')});await settle();
    eq(await ev(()=>[NAV[NAV.length-1].screen,RC.items.map(x=>x.g)]),['recipe',[150,300]]);
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close();process.exit(fail?1:0);
})();
