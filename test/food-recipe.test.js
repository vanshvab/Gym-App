/* OVERHUMAN — a recipe: one food made of several (BACKLOG row 16)

   Real data: the USDA base foods of this app (domain/food-base.js), read as
   they are listed there. Worked out by hand from those rows:
     white rice, raw     per 100 g  365 kcal, P 7.1, C 80,  F 0.7
     chicken breast, raw per 100 g  120 kcal, P 22.5, C 0,  F 2.6
   150 g rice + 300 g chicken:
     kcal 365×1.5 + 120×3      = 547.5 + 360   = 907.5
     P    7.1×1.5 + 22.5×3     = 10.65 + 67.5  = 78.15
     C    80×1.5               = 120
     F    0.7×1.5 + 2.6×3      = 1.05 + 7.8    = 8.85
   After cooking it weighs 750 g (3 servings of 250 g):
     per 100 g  kcal 907.5/7.5 = 121, P 78.15/7.5 = 10.42 → 10.4, C 16, F 1.18 → 1.2
   Without a cooked weight the dish is the 450 g that went in:
     kcal 907.5/4.5 = 201.67 → 201.7

     node test/food-recipe.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-06T19:30:00',
    page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(250);
  pg.on('pageerror',e=>console.log('PAGEERR '+String(e.stack).split('\n').slice(0,3).join(' | ')));
  const base=id=>ev(i=>FOOD_BASE.find(x=>x.base===i),id);

  await t('the base rows really say what the sums above assume',async()=>{
    eq(await ev(()=>['rice-w-r','chk-raw'].map(i=>{const p=FOOD_BASE.find(x=>x.base===i).per;return[p.kcal,p.p,p.c,p.f]})),[[365,7.1,80,0.7],[120,22.5,0,2.6]]);
  });
  const items=()=>ev(()=>{const r=FOOD_BASE.find(x=>x.base==='rice-w-r'),c=FOOD_BASE.find(x=>x.base==='chk-raw');
    return[{name:r.en,g:150,per:r.per},{name:c.en,g:300,per:c.per}]});

  await ev(a=>{window.__it=a},await items());
  await t('recipeFood with a cooked weight of 750 g and 3 servings',async()=>{
    const r=await ev(()=>recipeFood({name:'Chicken rice',items:window.__it,cookedG:750,servings:3}));
    eq(r.per,{kcal:121,p:10.4,c:16,f:1.2});
    eq(r.units,[{n:'уся страва',g:750},{n:'порція',g:250}]); eq(r.src,'recipe'); eq(r.parts.map(p=>[p.name,p.g]),[['Rice, white, raw',150],['Chicken breast, raw',300]]);
  });
  await t('without a cooked weight the dish weighs what went in (450 g → 201.7 kcal per 100 g)',async()=>{
    const r=await ev(()=>recipeFood({name:'x',items:window.__it}));
    eq(r.per.kcal,201.7); eq(r.units,[{n:'уся страва',g:450}]);
  });
  await t('a macro one ingredient does not give stays unknown for the whole dish',async()=>{
    const r=await ev(()=>{const a=window.__it.map(x=>Object.assign({},x,{per:Object.assign({},x.per)}));a[1].per.p=null;return recipeFood({name:'x',items:a,cookedG:750})});
    eq([r.per.kcal,r.per.p,r.per.c,r.per.f],[121,null,16,1.2]);
  });
  await t('refused: no name, no ingredients, an amount past the limit, a dish heavier than 20 kg',async()=>{
    eq(await ev(()=>[recipeFood({name:'',items:window.__it}),recipeFood({name:'x',items:[]}),
      recipeFood({name:'x',items:window.__it.map(x=>Object.assign({},x,{g:5001}))}),recipeFood({name:'x',items:window.__it,cookedG:20001})]),[null,null,null,null]);
  });

  const tapPick=async(id,g)=>{
    await ev(i=>{openPortion(FOOD_BASE.find(x=>x.base===i))},id);await settle();
    await pg.fill('#pf_q',String(g));await settle();
    eq(await ev(()=>document.querySelector('.k-bar .k-btn.primary').textContent),'Add to recipe','button says what it does');
    await pg.tap('.k-bar .k-btn.primary');await settle();
  };
  await ev(()=>{ST.food.custom=[];ST.food.log=[];NAV=[];setTab('food');render()});await settle();
  /* Own → Own dish since Ivan's variant C of the food search (20 Dec, «Сі давай») */
  await t('Own → Own dish in the add-food search opens a recipe screen',async()=>{
    await ev(()=>addFoodSheet());await settle();
    await pg.tap('.fways button[onclick="foodOwnSheet()"]');await settle();
    await pg.tap('#scrim .k-row[onclick="openRecipe()"]');await settle();
    eq(await ev(()=>NAV[NAV.length-1].screen),'recipe');
    eq(await ev(()=>document.querySelector('[data-save]').classList.contains('k-idle')),true,'nothing to save yet');
  });
  await t('ingredients picked through the portion screen join the recipe, with their grams',async()=>{
    await pg.fill('#rc_n','Chicken rice');await settle();
    await pg.tap('.k-screen .k-btn:not(.primary)');await settle();            /* Add ingredient → search */
    eq(await ev(()=>NAV[NAV.length-1].screen),'search');
    await tapPick('rice-w-r',150);
    eq(await ev(()=>NAV[NAV.length-1].screen),'recipe','back on the recipe');
    eq(await ev(()=>document.querySelector('#rc_n').value),'Chicken rice','the name survived the trip');
    await pg.tap('.k-screen .k-btn:not(.primary)');await settle();
    await tapPick('chk-raw',300);
    eq(await ev(()=>[...document.querySelectorAll('.rcing')].length),2);
    eq(await ev(()=>[...document.querySelectorAll('.rcing input')].map(i=>i.value)),['150','300']);
  });
  await t('the summary is the worked-out figure and Save is offered',async()=>{
    await pg.fill('#rc_w','750');await pg.fill('#rc_s','3');await settle();
    const txt=await ev(()=>document.querySelector('#rc_sum').textContent);
    if(!/121/.test(txt)||!/10[.,]4/.test(txt)||!/250/.test(txt))throw new Error('summary reads: '+txt);
    eq(await ev(()=>document.querySelector('[data-save]').classList.contains('k-idle')),false);
  });
  await t('a half-made recipe survives a real reload: Resume brings the ingredients back',async()=>{
    await pg.reload({waitUntil:'load'});await pg.waitForTimeout(900);
    await ev(()=>uiFormResume('rc'));await settle();
    eq(await ev(()=>NAV[NAV.length-1].screen),'recipe');
    eq(await ev(()=>[...document.querySelectorAll('.rcing input')].map(i=>i.value)),['150','300']);
    eq(await ev(()=>[document.querySelector('#rc_n').value,document.querySelector('#rc_w').value,document.querySelector('#rc_s').value]),['Chicken rice','750','3']);
  });
  await t('editing the grams of an ingredient updates the dish (rice 150 → 100 g)',async()=>{
    await pg.fill('#rc_g0','100');await settle();
    const txt=await ev(()=>document.querySelector('#rc_sum').textContent);
    /* 365×1.0 + 120×3 = 725 kcal over 750 g = 96.67 per 100 g, shown rounded as 97; the whole dish is 725 */
    if(!/97 kcal per 100 g/.test(txt)||!/725 kcal/.test(txt))throw new Error('summary reads: '+txt);
    await pg.fill('#rc_g0','150');await settle();
  });
  await t('Save files an own food of source "recipe" with its parts, and opens its portion screen',async()=>{
    await pg.tap('[data-save]');await settle();
    const c=await ev(()=>ST.food.custom.map(x=>({n:x.name,s:x.src,k:x.per.kcal,u:x.units,parts:x.parts.length})));
    eq(c,[{n:'Chicken rice',s:'recipe',k:121,u:[{n:'уся страва',g:750},{n:'порція',g:250}],parts:2}]);
    eq(await ev(()=>NAV[NAV.length-1].screen),'portion');
    eq(await ev(()=>formDraftOf('rc')),null,'the draft is gone');
  });
  await t('after saving, a pick is a meal again, not an ingredient',async()=>{
    eq(await ev(()=>rcPicking()),false);
  });
  await t('"Edit as my own food" on a recipe opens the recipe with its ingredients',async()=>{
    await ev(()=>{openRecipe(ST.food.custom[0])});await settle();
    eq(await ev(()=>[...document.querySelectorAll('.rcing input')].map(i=>i.value)),['150','300']);
    await pg.fill('#rc_n','Chicken and rice');await settle();
    await pg.tap('[data-save]');await settle();
    eq(await ev(()=>ST.food.custom.map(x=>x.name)),['Chicken and rice'],'replaced, not duplicated');
  });
  await t('no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
