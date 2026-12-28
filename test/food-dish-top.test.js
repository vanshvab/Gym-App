/* OVERHUMAN — the own dish: one serving's energy big at the top (Ivan, 28 Dec, of the picture after Lose It!:
   «А, да, давай, да»). The old lines stay under the figures.

   By hand (as food-dish.test.js): white rice raw 365 kcal/100 g × 150 g + chicken breast raw 120 × 300 g = 907.5 kcal,
   750 g cooked in 3 servings → one serving 250 g = 302.5 kcal, shown 303.

     node test/food-dish-top.test.js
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

  await t('own dish: one serving\'s energy big at the top — 907.5 kcal in 3 servings of 250 g is 303',async()=>{
    await ev(()=>{if(SHEET)closeSheet();NAV=[];TAB='food';render();openRecipe();const r=FOOD_BASE.find(x=>x.base==='rice-w-r'),c=FOOD_BASE.find(x=>x.base==='chk-raw');
      RC.name='Chicken and rice';RC.items=[{name:r.en,base:r.base,g:150,per:r.per},{name:c.en,base:c.base,g:300,per:c.per}];render()});await settle();
    eq(await ev(()=>NAV[NAV.length-1].screen),'recipe','the dish page');
    await pg.fill('#rc_w','750');await pg.fill('#rc_s','3');await settle();
    eq(await ev(()=>document.querySelector('#rc_top .rcp-kcal b').textContent),'303');
    eq(await ev(()=>document.querySelector('#rc_top .rcp-por').textContent),'1 serving · 250 gof 3');
    eq(await ev(()=>/One serving: 250 g · 303 kcal/.test(document.getElementById('rc_sum').textContent)),true,'the old lines are still there');
  });
  await t('the card waits for a part: an empty dish shows none',async()=>{
    await ev(()=>{RC.items=[];render()});await settle();
    eq(await ev(()=>document.getElementById('rc_top').innerHTML),'');
  });
  await t('no page errors',async()=>{if(!P.clean())throw new Error(P.errors.join(' | '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exitCode=1;
})();
