/* OVERHUMAN — a food's page (Ivan, 7 Dec: "жахливо виглядає і не зручно")

   What he asked for: the amount and Add lead, Add says when it logs and the
   time can be changed, favourite is the star in the header, the odd "Edit as
   my own food" is gone, and a shop product's "…" offers to correct its
   numbers or read its label because it is a different product.

   Real Open Food Facts reply 7622202249785 (552 kcal per 100 g).
   By hand: time 08:15 → 8·60 + 15 = 495 minutes into the day.

     node test/food-page.test.js
*/
const {boot}=require('./probe.js');
const RAW=require('./fixtures/real/off-products.json')['7622202249785'];
const require_OFF=require('./fixtures/real/off-products.json')['4260686521343'];
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-06T19:30:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(300);
  const open=async()=>{await ev(r=>{ST.food.log=[];FHOUR=null;save();NAV=[];setTab('food');render();openPortion(Object.assign(offFood(r),{code:'7622202249785'}))},RAW);await settle()};

  await open();
  await t('Add sits in the bottom bar and says the time it logs at (19:30 now)',async()=>{
    eq(await ev(()=>!!document.querySelector('.k-bar #pf_add')),true,'in the bar');
    eq(await ev(()=>/19:30/.test(document.querySelector('#pf_add').textContent)),true,'time on the button');
  });
  await t('nothing says "Edit as my own food" any more',async()=>{
    eq(await ev(()=>/Edit as my own|Редагувати як свій/.test(document.body.textContent)),false);
  });
  await t('favourite is the star in the header and toggles',async()=>{
    eq(await ev(()=>!!document.querySelector('.k-headr #pf_fav')),true,'in the header');
    await pg.tap('#pf_fav');await settle();
    eq(await ev(()=>isFav({code:'7622202249785'})),true,'favourite');
    await pg.tap('#pf_fav');await settle();
    eq(await ev(()=>isFav({code:'7622202249785'})),false,'and back');
  });
  await t('"…" on a shop product offers to correct the numbers or read the label',async()=>{
    await pg.tap('#pf_menu');await settle();
    const b=await ev(()=>[...document.querySelectorAll('#scrim .btn')].map(x=>x.textContent));
    eq(b.length,2,JSON.stringify(b));
    eq(/correct/i.test(b[0])&&/label/i.test(b[1]),true,JSON.stringify(b));
    await ev(()=>closeSheet());await settle();
  });
  /* The time is set the way a person sets it since 14 Dec: Time → When →
     Another time → the wheels → Done (no keyboard). Same stored values. */
  await t('a time changed to 08:15 is the time the entry gets (495 min), in no meal of its own',async()=>{
    await pg.tap('#pf_t');await settle();
    await pg.tap('#scrim [data-w="time"]');await settle();
    await ev(()=>{document.querySelector('#pfw_h').scrollTop=8*WH_ROW;document.querySelector('#pfw_m').scrollTop=15*WH_ROW});await settle();
    await pg.tap('#pfw_done');await settle();
    eq(await ev(()=>/08:15/.test(document.querySelector('#pf_add').textContent)),true,'button follows');
    await ev(()=>savePortion());await settle();
    eq(await ev(()=>ST.food.log.map(x=>[x.t,x.mid])),[[495,null]]);
  });
  await t('the full composition starts folded',async()=>{
    await open();
    eq(await ev(()=>document.querySelector('.pfnut').open),false);
  });
  /* Ivan, 22:25 (screenshot, Folkets Kjøttdeig): the unit control sat up under
     the name, far from the amount, and "упаковка (400 г)" broke over two
     lines inside its third of a segmented bar. Real OFF reply 4260686521343
     has three units: г, порція (140g), упаковка (400 г). */
  await t('the units sit in the bottom bar with the amount, each label whole on one line, nothing past the edge (SE)',async()=>{
    await pg.setViewportSize({width:375,height:667});
    await ev(r=>{NAV=[];openPortion(offFood(r))},require_OFF);await settle();
    const r=await ev(()=>{const c=[...document.querySelectorAll('.fdunits .k-chip')];
      return{inBar:!!document.querySelector('.k-bar .fdunits'),n:c.length,
        oneLine:c.every(b=>b.getBoundingClientRect().height<=48&&b.scrollWidth<=b.clientWidth+1),
        inside:c.every(b=>b.getBoundingClientRect().right<=innerWidth)}});
    eq(r,{inBar:true,n:3,oneLine:true,inside:true});
    await pg.setViewportSize({width:390,height:844});
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close();process.exit(fail?1:0);
})();
