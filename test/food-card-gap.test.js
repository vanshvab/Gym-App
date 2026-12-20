/* OVERHUMAN — the day cards on Food keep the kit's gap between text and button

   What the person saw (Ivan, 20 Dec, a screenshot of «Схоже, день записано не
   повністю»): the «Це повний день — рахувати» button sat right on the
   paragraph above it — 0 px between them. «отак не повинно бути … повинен бути
   нормальний відступ». The card's text and its buttons now stand in one kit
   stack, so the stack's gap (--sp-3, 12 px, read off the page) is between them.
   The same card in its other state — a food with no carbs (a real Open Food
   Facts reply, "Ost", 2340379512390) — had the same 0 px over «Доповнити
   продукт» and is measured too.

   Layout-lint has the rule for this ('tight': under --sp-2 between a
   paragraph and a control); it never saw the card because none of its screens
   draws a past day that is out of the totals.

     node test/food-card-gap.test.js
*/
const {boot}=require('./probe.js');
const OFF=require('./fixtures/real/off-products.json');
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
  /* From the paragraph's bottom to the first button's top, and the kit gap. */
  const measure=()=>pg.evaluate(()=>{
    const c=document.querySelector('#fd_clean'); if(!c)return null;
    const p=c.querySelector('p'), b=c.querySelector('button');
    const sp=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sp-3'));
    return{title:c.querySelector('b').textContent,gap:Math.round((b.getBoundingClientRect().top-p.getBoundingClientRect().bottom)*10)/10,sp:sp};
  });

  await t('the partial-day card\'s button touched its text',async()=>{
    /* Two days ago: 87 kcal against a usual 2400 — the rule says the day was logged in part. */
    await pg.evaluate(()=>{const y=addDays(today(),-2);ST.food.log=ST.food.log.filter(x=>x.date!==y);
      addFood({date:y,t:600,name:'Yoghurt',g:100,per:{kcal:87,p:4,c:10,f:3}});
      ST.food.days=ST.food.days||{};ST.food.days[y]={kcal:87,ref:2400,ok:false,n:1,why:null};save();
      NAV=[];FDAY=y;setTab('food');render()});
    await pg.waitForTimeout(250);
    const m=await measure();
    if(!m)throw new Error('the card is not on the day');
    eq(m.title,'Схоже, день записано не повністю','the card Ivan sent');
    eq(m.sp,12,'--sp-3');
    eq(m.gap>=m.sp-0.5,true,'gap '+m.gap+' px under the text, the kit gap is '+m.sp);
  });

  await t('the card for a food with no figures keeps the same gap over «Доповнити продукт»',async()=>{
    await pg.evaluate(r=>{const y=addDays(today(),-3);ST.food.log=ST.food.log.filter(x=>x.date!==y);
      const f=offFood(r);addFood({date:y,t:600,name:f.name,g:100,per:f.per});setDayCounted(y,true);
      NAV=[];FDAY=y;setTab('food');render()},OFF['2340379512390']);
    await pg.waitForTimeout(250);
    const m=await measure();
    if(!m)throw new Error('the card is not on the day');
    eq(m.gap>=m.sp-0.5,true,'gap '+m.gap+' px under the text, the kit gap is '+m.sp);
  });

  await t('no page errors',async()=>eq(errs,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exitCode=fail?1:0;
})();
