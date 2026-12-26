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
  /* Since Ivan's option A (14 Dec) Add is one short word; the time it logs at is the Time row's, which stays in
     sight above the bar with the pad up. */
  await t('Add sits in the bottom bar; the time it logs at (19:30 now) is in the Time row, in sight with the pad up',async()=>{
    eq(await ev(()=>!!document.querySelector('.k-bar #pf_add')),true,'in the bar');
    eq(await ev(()=>document.querySelector('#pf_add').textContent),'Add');
    await pg.waitForSelector('#kpad',{state:'attached',timeout:5000}).catch(()=>{});   // a busy machine raises the pad later
    eq(await ev(()=>{const r=document.querySelector('#pf_t').getBoundingClientRect(),b=document.querySelector('.k-bar').getBoundingClientRect();
      return[/19:30/.test(document.querySelector('#pf_tv').textContent),!!document.getElementById('kpad'),r.top>=0&&r.bottom<=b.top]}),[true,true,true]);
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
    eq(await ev(()=>/08:15/.test(document.querySelector('#pf_tv').textContent)),true,'the Time row follows');
    await ev(()=>savePortion());await settle();
    eq(await ev(()=>ST.food.log.map(x=>[x.t,x.mid])),[[495,null]]);
  });
  /* Ivan, 14 Dec: "Має бути відкритим по дефолту завжди" — the full
     composition was closed when the food opened. It now opens every time;
     folding it lasts for that visit only and is never kept. */
  await t('full composition is closed when the food opens — now it is open, every time',async()=>{
    await open();
    eq(await ev(()=>document.querySelector('.pfnut').open),true,'open on the first visit');
    eq(await ev(()=>getComputedStyle(document.querySelector('#pf_more')).display!=='none'),true,'its rows are shown');
    const before=await ev(()=>localStorage.length+':'+JSON.stringify(ST).length);
    await ev(()=>{document.querySelector('.pfnut summary').click()});await settle();
    eq(await ev(()=>document.querySelector('.pfnut').open),false,'folded by a tap');
    await ev(()=>render());await settle();
    eq(await ev(()=>document.querySelector('.pfnut').open),false,'stays folded for this visit when the page redraws');
    eq(await ev(()=>localStorage.length+':'+JSON.stringify(ST).length),before,'folding writes nothing');
    await open();
    eq(await ev(()=>document.querySelector('.pfnut').open),true,'open again on the next visit');
  });
  await t('the Full composition row goes to the section and puts the pad away; a second tap never folds it',async()=>{
    await open();
    await ev(()=>padOpen(document.querySelector('#pf_q')));await settle();
    for(let i=0;i<2;i++){
      await ev(()=>pfFullComp());await settle();
      eq(await ev(()=>[document.querySelector('.pfnut').open,document.documentElement.classList.contains('pad'),
        (r=>r.top>=0&&r.top<innerHeight/2)(document.querySelector('.pfnut').getBoundingClientRect())]),[true,false,true],'tap '+(i+1)+': open, pad away, the section in the top half of the screen');
    }
    await ev(()=>{document.querySelector('.pfnut').open=false});await settle();
    await ev(()=>pfFullComp());await settle();
    eq(await ev(()=>document.querySelector('.pfnut').open),true,'a folded section is opened by the row');
  });
  await t('the daily-reference note sits behind the (i) on the section title, not under the list; the (i) does not fold the section',async()=>{
    await open();
    eq(await ev(()=>/adult daily intakes/.test(document.querySelector('#pf_more').textContent)),false,'not in the list');
    const i=await ev(()=>{const b=document.querySelector('.pfnut summary .k-info');return b&&b.getAttribute('aria-label')});
    eq(i,'About the daily references');
    await ev(()=>{document.querySelector('.pfnut summary .k-info').click()});await settle();
    eq(await ev(()=>[document.querySelector('.pfnut').open,/adult daily intakes \(DRI, US\/Canada\)/.test(document.querySelector('#scrim').textContent)]),[true,true]);
    await ev(()=>closeSheet());await settle();
  });
  /* Ivan, 22:25 (screenshot, Folkets Kjøttdeig): the unit control sat up under
     the name, far from the amount, and "упаковка (400 г)" broke over two
     lines inside its third of a segmented bar. Real OFF reply 4260686521343
     has three units: г, порція (140g), упаковка (400 г). */
  /* Since Ivan's option A (14 Dec) the unit is at the end of the amount, in the bar, and a tap on it lists all of them. */
  await t('the unit sits in the bottom bar with the amount; its sheet lists all three, each label whole on one line, nothing past the edge (SE)',async()=>{
    await pg.setViewportSize({width:375,height:667});
    await ev(r=>{NAV=[];openPortion(offFood(r))},require_OFF);await settle();
    eq(await ev(()=>!!document.querySelector('.k-bar .fdamt #pf_ub')),true,'in the bar, at the end of the amount');
    await pg.tap('#pf_ub');await settle();
    const r=await ev(()=>{const c=[...document.querySelectorAll('#scrim [data-u]')];
      return{n:c.length,
        oneLine:c.every(b=>{const l=b.querySelector('.k-label');return l.scrollWidth<=l.clientWidth+1}),
        inside:c.every(b=>b.getBoundingClientRect().right<=innerWidth)}});
    eq(r,{n:3,oneLine:true,inside:true});
    await ev(()=>closeSheet());
    await pg.setViewportSize({width:390,height:844});
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close();process.exit(fail?1:0);
})();
