/* OVERHUMAN — adding a food answers back, and can be taken back

   BACKLOG row 14 ("відгук на Add"): tapping + on a food gave a toast with no
   way out, and the portion screen gave nothing. Now both say what was added
   and offer Undo, and Undo leaves the diary exactly as it was, with the entry
   in the tombstones so the other device does not bring it back.

   Real Open Food Facts reply (test/fixtures/real): Mondelez, 7622202249785,
   552 kcal per 100 g. By hand: 100 g -> 552 kcal; after Undo the day is 0.

     node test/food-add-feedback.test.js
*/
const {boot}=require('./probe.js');
const OFF=require('./fixtures/real/off-products.json');
const RAW=OFF['7622202249785'];
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-06T19:30:00',
    page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(300);
  pg.on('pageerror',e=>console.log('PAGEERR '+String(e.stack).split('\n').slice(0,3).join(' | ')));
  const fresh=async()=>{
    await ev(r=>{ST.food.log=[];ST.gone={};FDAY=null;FHOUR=null;const per=offFood(r).per;
      ST.food.recent=[Object.assign(foodCore(Object.assign(offFood(r),{code:'7622202249785'})),{g:100,qty:null,unit:null})];
      save();NAV=[];setTab('food');render()},RAW);
    await settle();
  };
  const log=()=>ev(()=>ST.food.log.map(x=>({g:x.g,code:x.code})));

  await fresh();
  await t('the quick + on a recent food logs 100 g and offers Undo in the toast',async()=>{
    await ev(()=>{FPICK=ST.food.recent;addFoodSheet()});await settle();
    await pg.tap('.favadd, .addic');await settle();
    eq((await log()).map(x=>x.g),[100],'logged');
    eq(await ev(()=>!!document.querySelector('#island .iact')),true,'Undo offered');
    eq(await ev(()=>document.querySelector('#island').textContent.includes('100')),true,'says how much');
  });
  await t('Undo takes it out, leaves its id in the tombstones, and the day is empty again',async()=>{
    const id=await ev(()=>ST.food.log[0].id);
    await pg.tap('#island .iact');await settle();
    eq(await log(),[],'diary empty');
    eq(await ev(i=>JSON.stringify(ST.gone||{}).includes(i),id),true,'tombstone for the undone entry');
  });
  await fresh();
  await t('adding from the portion screen offers Undo too (the new entry in sight)',async()=>{
    /* The diary is scrolled to the hour the food goes into (19:00, the clock),
       so the entry lands on screen; out of sight the toast offers Show
       instead — test/food-stay.test.js. */
    await ev(()=>{FOPEN={};for(let i=0;i<24;i++)FOPEN[i]=1;render();document.querySelector('.tl .tlr[data-h="19"]').scrollIntoView({block:'center'})});await settle();
    await ev(r=>openPortion(Object.assign(offFood(r),{code:'7622202249785'})),RAW);await settle();
    await ev(()=>{const q=document.querySelector('#pf_q');q.value='100';q.dispatchEvent(new Event('input',{bubbles:true}))});
    await ev(()=>savePortion());await settle();
    eq((await log()).map(x=>x.g),[100]);
    eq(await ev(()=>!!document.querySelector('#island .iact')),true,'Undo offered');
    await pg.tap('#island .iact');await settle();
    eq(await log(),[],'diary empty after Undo');
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close&&P.close();process.exit(fail?1:0);
})();
