/* OVERHUMAN — «Доповнити продукт» on a day with a gap completes the food

   What the person saw: a day out of the totals because a food had no number
   for its carbs, and under it «Доповнити продукт» (Complete the food). The
   button opened the entry's editor — amount, day, time — where the missing
   carbs could not be typed anywhere. It now opens the food's own numbers per
   100 g, the known ones filled in, the missing ones marked; saved, the entry
   carries them and the person keeps their own copy of the food.

   The food is a real Open Food Facts reply (test/fixtures/real): "Ost", code
   2340379512390, 354 kcal per 100 g, with no carbohydrate figure at all.
   Expected after typing «1,5» into carbs: per.c = 1.5 (the Ukrainian decimal
   comma read as a point), kcal still 354, the day no longer 'gaps'.

     node test/food-complete-product.test.js
*/
const {boot}=require('./probe.js');
const OFF=require('./fixtures/real/off-products.json');
const RAW=OFF['2340379512390'];
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'uk',seed:'lifter',clockRun:'2026-12-06T19:30:00',
    page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');process.exitCode=1;return}
  const pg=P.page;
  const errs=[];pg.on('pageerror',e=>errs.push(String(e.message)));
  const ev=(f,a)=>pg.evaluate(f,a);
  const settle=()=>pg.waitForTimeout(250);

  await t('the fixture really has no carbs and 354 kcal',async()=>{
    const per=await ev(r=>offFood(r).per,RAW);
    eq([per.kcal,per.c==null],[354,true]);
  });

  /* Yesterday: the cheese alone, the day marked whole, so the only reason it
     is out of the totals is the missing carbs. */
  const d=await ev(r=>{
    const y=addDays(today(),-1);
    ST.food.log=[];ST.gone={};
    const f=offFood(r);
    addFood({date:y,t:12*60,name:f.name,g:100,per:f.per,code:'2340379512390'});
    setDayCounted(y,true);save();
    NAV=[];FDAY=y;setTab('food');render();return y},RAW);
  await settle();

  await t('the day says a food has a gap, with «Доповнити продукт»',async()=>{
    eq(await ev(d=>dayCleanWhy(d),d),'gaps');
    eq(await ev(()=>!!document.querySelector('#fd_clean button')),true,'the card and its first button');
  });

  await t('«Доповнити продукт» opened the amount editor instead of the product',async()=>{
    await pg.tap('#fd_clean button');await settle();
    const r=await ev(()=>({top:NAV[NAV.length-1]&&NAV[NAV.length-1].screen,
      amount:!!document.querySelector('#fe_q'),
      k:(document.querySelector('#fc_k')||{}).value,
      c:(document.querySelector('#fc_c')||{}).value,
      cBad:(document.querySelector('#fc_c')||{getAttribute(){return null}}).getAttribute('aria-invalid'),
      pBad:(document.querySelector('#fc_p')||{getAttribute(){return null}}).getAttribute('aria-invalid'),
      popup:!!document.querySelector('#scrim.on, #scrim.open')}));
    eq(r.amount,false,'the amount editor is not what opened');
    eq(r.top,'foodedit','a screen of its own');
    eq([r.k,r.c],['354',''],'kcal filled in, carbs empty');
    eq([r.cBad,r.pBad],['true',null],'the missing carbs are marked, the known protein is not');
  });

  await t('saved, the entry carries the carbs and the person keeps their own copy',async()=>{
    await pg.fill('#fc_c','1,5');await settle();
    await pg.tap('.k-screen [data-save]');await settle();
    const r=await ev(d=>{const e=ST.food.log.find(x=>x.date===d);
      const own=(ST.food.custom||[]).find(x=>x.code==='2340379512390');
      return{c:e.per.c,k:e.per.kcal,at:+e.at>0,own:own&&[own.src,own.per.c,own.per.kcal],
        why:dayCleanWhy(d),nav:NAV.map(n=>n.screen),draft:formDraftList().length}},d);
    eq(r.c,1.5,'carbs on the entry');
    eq(r.k,354,'kcal unchanged');
    eq(r.at,true,'the entry is stamped as a decision');
    eq(r.own,['custom',1.5,354],'own copy of the food');
    eq(r.why!=='gaps',true,'the day no longer has a gap ('+r.why+')');
    eq(r.nav.includes('foodedit'),false,'back on the day');
    eq(r.draft,0,'no draft left behind');
  });

  await t('no page errors',async()=>eq(errs,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exitCode=fail?1:0;
})();
