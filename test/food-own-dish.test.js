/* OVERHUMAN — an own dish can still be created, through Own → Own dish

   Ivan, 20 Dec, variant C of the food search («Сі давай»): the wide
   "Create a dish" row left the search, and making a dish became a choice
   inside Own («додавання страви додати як опцію в стилі «своя страва»»).
   Moved, not removed: this walks it with real taps on an iPhone 13 —
   Own, Own dish, a name typed, Add ingredient, the ingredient found by
   typing its name, its +, Save — and reads the dish back from the state and
   from the search's My dishes.

   The expected numbers, by hand: a dish of one food with no cooked weight
   given is that food, so its kcal per 100 g are the food's own (the base
   list's cooked white rice: 130 kcal per 100 g), and its one part weighs
   what the + logs for a food never eaten before, 100 g.

     node test/food-own-dish.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-20T13:00:00',page:{viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
  await ev(()=>{ST.food.custom=(ST.food.custom||[]).filter(x=>!isDish(x));ST.food.recent=[];ST.food.fav=[];ST.food.view='meals'; /* the meals' own + is under By meal: the strip above the hours is gone (Ivan, 22 Dec) */save();NAV=[];setTab('food');render()});
  await P.settled();
  const rice=await ev(()=>{const x=FOOD_BASE.find(f=>f.en==='Rice, white, cooked');return x?{name:baseName(x),kcal:x.per.kcal}:null});
  if(!rice||rice.kcal!==130)throw new Error('ASSUMPTION BROKEN — the base list has no cooked white rice at 130 kcal: '+JSON.stringify(rice));

  await P.tap('#view button[onclick^="addToMeal"]');
  if(!(await ev(()=>SEARCH_ID==='food'&&NAV[NAV.length-1].screen==='search')))throw new Error('ASSUMPTION BROKEN — the food search did not open');

  /* Ivan, 22 Dec: «my dishes, це повинно бути прям по кліку лише… Навіщо мені оця штука, яка розказує, як мені його зробити» */
  await t('with no dish saved My dishes is one line with no words about how, and a tap on it goes straight to making one',async()=>{
    eq(await ev(()=>{const c=document.querySelector('.dishx');return[c.textContent.trim(),c.querySelectorAll('button').length,c.getBoundingClientRect().height<=48,c.querySelector('button').getBoundingClientRect().height>=44]}),['My dishes',1,true,true]);
    await P.tap('.dishx .dfxhead');
    eq(await ev(()=>[NAV[NAV.length-1].screen,RC.items.length]),['recipe',0],'the screen after the tap');
    await P.tap('#view .backlink, :is(#view,#pinhost) .k-back');
    eq(await ev(()=>SEARCH_ID==='food'&&NAV[NAV.length-1].screen),'search','Back returns to Add food');
  });

  await t('an own dish can still be created through Own → Own dish',async()=>{
    await P.tap('.fways button[onclick="foodOwnSheet()"]');
    await P.tap('#scrim .k-row[onclick="openRecipe()"]');
    eq(await ev(()=>NAV[NAV.length-1].screen),'recipe','the screen after Own dish');
    await pg.tap('#rc_n'); await pg.keyboard.type('Rice bowl');
    await P.tap('#view button[onclick="rcAdd()"]');
    eq(await ev(()=>SEARCH_ID==='food'&&NAV[NAV.length-1].screen),'search','Add ingredient opens the search');
    await pg.keyboard.type(rice.name); await P.settled();
    const plus=await ev(n=>{const r=[...document.querySelectorAll('#slocal .frow')].find(x=>x.querySelector('.nm').textContent===n);
      return r?r.querySelector('.addic').getAttribute('onclick'):null},rice.name);
    if(!plus)throw new Error('the rice is not in the results');
    await P.tap('#slocal .addic[onclick="'+plus+'"]');
    eq(await ev(()=>NAV[NAV.length-1].screen),'recipe','back on the dish after +');
    await P.tap('#view [data-save]');
    const d=await ev(()=>dishList().map(x=>({name:x.name,parts:x.parts.map(p=>p.g),kcal:Math.round(x.per.kcal)})));
    eq(d,[{name:'Rice bowl',parts:[100],kcal:130}],'the dishes saved');
  });

  await t('the dish is listed under My dishes, with no create row there',async()=>{
    await ev(()=>{NAV=[];setTab('food');render()});await P.settled();
    await P.tap('#view button[onclick^="addToMeal"]');
    /* the query typed for the ingredient is kept (it survives leaving the search); ✕ empties it */
    if(await ev(()=>!!document.querySelector('#sq').value))await P.tap('.srchclr');
    eq(await ev(()=>[...document.querySelectorAll('#slocal .frow .nm')].map(x=>x.textContent).indexOf('Rice bowl')),-1,'the dishes are out only after a tap');
    await P.tap('.dishx .dfxhead');
    const names=await ev(()=>[...document.querySelectorAll('#slocal .frow .nm')].map(x=>x.textContent));
    eq(names.indexOf('Rice bowl')>=0,true,'Rice bowl among '+JSON.stringify(names.slice(0,6)));
    eq(await ev(()=>!!document.querySelector('.fnodish')),false,'the empty line with a dish saved');
    /* its row opens the dish, as before */
    await P.tap('.dishx .fmain');
    eq(await ev(()=>[NAV[NAV.length-1].screen,PF.name]),['portion','Rice bowl'],'the row of the dish');
  });

  if(P.errors.length){fail++;console.log('FAIL page errors: '+P.errors.join(' | '))}
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close();process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
