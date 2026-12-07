/* OVERHUMAN — adding to the diary does not throw the page to the top

   Ivan, 7 Dec: "Коли я щось додаю сюди, після додавання воно автоскролить
   екран угору. Це незручно." After "+" on an hour, search, the portion and
   Add, the diary comes back where it was (it may only move by the new row's
   own height when that row lands above), the new entry is lit if it is on
   screen, and if it landed out of sight the page stays put and the toast
   says where it went, with "Show".

   Real OFF reply 7622202249785 (552 kcal / 100 g).

     node test/food-stay.test.js
*/
const {boot}=require('./probe.js');
const RAW=require('./fixtures/real/off-products.json')['7622202249785'];
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-06T19:30:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(400);
  pg.on('pageerror',e=>console.log('PAGEERR '+String(e.stack).split('\n').slice(0,3).join(' | ')));
  await ev(()=>{ST.food.log=[];ST.food.view='hours';FSEL={};FOPEN={};for(let i=0;i<24;i++)FOPEN[i]=1;
    addFood({date:today(),t:8*60,name:'Egg, boiled',g:100,per:{kcal:155,p:12.6,c:1.1,f:10.6}});
    addFood({date:today(),t:16*60,name:'Egg, boiled',g:100,per:{kcal:155,p:12.6,c:1.1,f:10.6}});
    save();NAV=[];setTab('food');render()});
  await settle();
  const addVia=async h=>{
    await ev(h=>addAt(h),h);await settle();
    await ev(r=>openPortion(Object.assign(offFood(r),{code:'7622202249785'})),RAW);await settle();
    await ev(()=>savePortion());await settle();
  };

  await t('"+" at 16:00, search, portion, Add: the diary is back where it was and the new entry is lit',async()=>{
    await ev(()=>document.querySelector('.tl .tlr[data-h="16"]').scrollIntoView({block:'center'}));await settle();
    const y0=await ev(()=>window.scrollY);
    await addVia(16);
    eq(await ev(()=>[NAV.length,TAB]),[0,'food'],'back on the diary');
    const y1=await ev(()=>window.scrollY);
    if(Math.abs(y1-y0)>2)throw new Error('page moved from '+y0+' to '+y1);
    eq(await ev(()=>{const e=ST.food.log[ST.food.log.length-1];return document.querySelector('.tlitem[data-id="'+e.id+'"]').classList.contains('flash')}),true,'lit');
  });
  await t('an entry that lands out of sight: the page stays put and the toast offers Show',async()=>{
    await ev(()=>document.querySelector('.tl .tlr[data-h="16"]').scrollIntoView({block:'center'}));await settle();
    const y0=await ev(()=>window.scrollY);
    await addVia(2);
    const y1=await ev(()=>window.scrollY);
    /* a row added ABOVE the place pushes it down by its own height at most */
    if(y1<y0-2||y1>y0+200)throw new Error('page moved from '+y0+' to '+y1);
    eq(await ev(()=>!!document.querySelector('#island .iact')&&/Show/.test(document.querySelector('#island .iact').textContent)),true,'Show');
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close();process.exit(fail?1:0);
})();
