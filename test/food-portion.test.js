/* OVERHUMAN — the portion amount box (design audit K3)

   What Ivan saw: the amount box opens holding "100"; tapping it and typing
   250 gave "100250 г" and logged 100 kilograms, there was no upper limit
   (1234567 → "370 456 790 ккал"), and the numbers ran off the screen.

   The food is a real Open Food Facts reply (test/fixtures/real): Mondelez,
   code 7622202249785, 552 kcal per 100 g. Expected figures are worked out by
   hand from that label: 250 g → 552 × 2.5 = 1380 kcal; the cap, 5000 g, is
   552 × 50 = 27 600 kcal.

     node test/food-portion.test.js
*/
const {boot}=require('./probe.js');
const OFF=require('./fixtures/real/off-products.json');
const RAW=OFF['7622202249785'];
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, v=e=>P.value(e);
  const nLog=()=>v('ST.food.log.length');

  await t('the label really says 552 kcal per 100 g',async()=>eq(await pg.evaluate(r=>offFood(r).per.kcal,RAW),552));

  await t('the limit: 5000 g goes in, 5000.1 g and nothing do not',async()=>{
    eq(await pg.evaluate(()=>[foodAmountOk(5000),foodAmountOk(5000.1),foodAmountOk(0),foodAmountOk(-5),foodAmountOk(NaN),foodAmountOk(250)]),
      [true,false,false,false,false,true]);
  });
  await t('the diary refuses 100 250 g even when asked directly',async()=>{
    const n=await nLog();
    const r=await pg.evaluate(r=>addFood({name:'x',g:100250,per:offFood(r).per}),RAW);
    eq(r,false); eq(await nLog(),n,'entries');
  });

  const open=async()=>{
    await pg.evaluate(r=>{const f=offFood(r);f.name='Oreo';ST.food.recent=ST.food.recent.filter(x=>x.code!==f.code);NAV=[];setTab('food');openPortion(f)},RAW);
    await pg.waitForTimeout(300);
    eq(await v("NAV.length&&NAV[NAV.length-1].screen"),'portion','screen');
  };

  await open();
  await t('opens on 100 g, never eaten before',async()=>eq(await v("$('#pf_q').value"),'100'));
  await t('tapping the box and typing 250 makes 250, not 100250',async()=>{
    await pg.tap('#pf_q'); await pg.waitForTimeout(100);
    await pg.keyboard.type('250'); await pg.waitForTimeout(150);
    eq(await v("$('#pf_q').value"),'250','box');
    eq(await v('pfGrams()'),250,'grams');
    eq(await v("$('.fdn b').textContent.replace(/\\D/g,'')"),'1380','kcal shown');
  });
  await t('Add logs 250 g',async()=>{
    const n=await nLog();
    await pg.evaluate(()=>savePortion()); await pg.waitForTimeout(200);
    eq(await nLog(),n+1,'entries');
    eq(await v('ST.food.log[ST.food.log.length-1].g'),250,'grams logged');
  });

  await open();
  await t('the old slip, typed after the 100: told, not logged',async()=>{
    /* A tap now selects the whole box (kit.js, Ivan 7 Dec), so the slip needs
       the caret moved there on purpose, after the tap has done its selecting. */
    await pg.tap('#pf_q'); await pg.waitForTimeout(450);
    /* Under a loaded run the tap's focus can land late: wait until kit.js's
       350 ms window for the tap's own caret is truly over. */
    await pg.waitForFunction(()=>typeof SELAT==='number'&&Date.now()-SELAT>400);
    await pg.evaluate(()=>{const q=$('#pf_q');q.setSelectionRange(3,3)});   // the person put the caret at the end
    await pg.waitForTimeout(60);                                             // (its selectionchange arrives before the keys)
    await pg.keyboard.type('250'); await pg.waitForTimeout(150);
    eq(await v("$('#pf_q').value"),'100250','box');
    eq(await v("!!$('#pf_over')"),true,'warning shown');
    const txt=await v("$('#pf_over').textContent");
    if(!/5,000\s*g/.test(txt))throw new Error('warning does not name the limit: '+txt);
    eq(await pg.evaluate(()=>[...document.querySelectorAll('.fdn b')].map(b=>b.textContent)),['—','—','—','—'],'no made-up totals');
    const n=await nLog();
    await pg.evaluate(()=>savePortion()); await pg.waitForTimeout(200);
    eq(await nLog(),n,'entries');
    eq(await v("NAV.length&&NAV[NAV.length-1].screen"),'portion','stays on the portion');
  });
  await t('the box takes at most 8 characters',async()=>{
    await pg.fill('#pf_q','123456789012'); eq((await v("$('#pf_q').value")).length<=8,true);
  });
  await t('at the limit the numbers stay inside their columns (en and uk)',async()=>{
    for(const lang of ['en','uk']){
      await pg.evaluate(l=>{ST.settings.lang=l;save();render()},lang); await pg.waitForTimeout(200);
      await pg.fill('#pf_q','5000'); await pg.evaluate(()=>pfCalc()); await pg.waitForTimeout(100);
      eq(await v("$('.fdn b').textContent.replace(/\\D/g,'')"),'27600',lang+' kcal at 5000 g');
      const out=await pg.evaluate(()=>[...document.querySelectorAll('.fdn b')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent));
      eq(out,[],lang+' overflowing');
      eq(await v("!!$('#pf_over')"),false,lang+' 5000 g is allowed');
    }
    await pg.evaluate(()=>{ST.settings.lang='en';save();render()});
  });
  await t('a piece unit: the limit is said in pieces',async()=>{
    await pg.evaluate(()=>{PFU=[{n:'г',g:1},{n:'шт',g:200}];render()}); await pg.waitForTimeout(150);
    await pg.evaluate(()=>pfPickUnit(1)); await pg.fill('#pf_q','26'); await pg.evaluate(()=>pfCalc());
    // 5000 g / 200 g = 25 pieces
    const txt=await v("$('#pf_over')&&$('#pf_over').textContent");
    if(!txt||!/\b25\b/.test(txt))throw new Error('expected the limit as 25 pieces, got '+txt);
  });
  /* Design recheck N1: on an SE, 500 g of rice showed "17…" for its
     calories. The base catalogue's dry white rice is 365 kcal/100 g, so
     500 g is 365 × 5 = 1825 kcal — all four digits, at every width. */
  await t('N1: 500 g of rice shows all of 1825 kcal on SE, 13, Pro Max and a 320 px phone',async()=>{
    for(const w of [320,375,390,430]){
      await pg.setViewportSize({width:w,height:740});
      await pg.evaluate(()=>{const f=FOOD_BASE.find(x=>x.name==='Рис білий, сухий');if(!f)throw new Error('no rice in the base');NAV=[];openPortion(f)});
      await pg.waitForTimeout(200); await pg.fill('#pf_q','500'); await pg.evaluate(()=>pfCalc()); await pg.waitForTimeout(100);
      eq(await v("$('.fdn b').textContent.replace(/\\D/g,'')"),'1825',w+' px kcal (digits; the group separator is the locale\'s)');
      const cut=await pg.evaluate(()=>[...document.querySelectorAll('.fdn b')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent));
      eq(cut,[],w+' px cut');
    }
    await pg.setViewportSize({width:390,height:844});
  });
  await t('no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exitCode=1;
})();
