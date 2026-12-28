/* OVERHUMAN — "you can't type a number into your own dish" (28 Dec)

   What the person saw on an iPhone: in Food → Add → Own, tapping a number
   field gave only iOS's Paste and the Save button; no keys to type with.
   The cause: the search that Add food is (screen-search.js) lifts every sheet
   over it to z-index 70 (index.html, .search-open .scrim), and the app's own
   number pad stood at 61, so it came up under the sheet's scrim. A real tap
   on a key landed on the scrim.

   Each case here opens a form the way its own screen does, taps a number
   field and then the keys 1 and 2 with real taps (Playwright hit-tests a tap,
   so a key under another layer fails), and expects "12" in the field. Put the
   pad back at 61 and the sheet cases fail.

     node test/food-pad-over-sheet.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exitCode=1;return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=(ms)=>pg.waitForTimeout(ms||350);
  pg.on('pageerror',e=>console.log('PAGEERR '+String(e.stack).split('\n').slice(0,3).join(' | ')));
  /* tap the field, then 1 and 2 on the pad; the field must read "12" */
  const type12=async(sel)=>{
    await pg.tap(sel);await settle();
    eq(await ev(()=>!!document.getElementById('kpad')),true,sel+': the pad is up');
    const top=await ev(()=>{const b=document.querySelector('#kpad [data-k="1"]').getBoundingClientRect();
      const e=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return!!(e&&e.closest('#kpad'))});
    eq(top,true,sel+': nothing covers the pad');
    await pg.tap('#kpad [data-k="1"]',{timeout:3000});await pg.tap('#kpad [data-k="2"]',{timeout:3000});await settle(150);
    eq(await ev(s=>document.querySelector(s).value,sel),'12',sel);
  };
  const fresh=async()=>{await ev(()=>{if(typeof padClose==='function')padClose();if(SHEET)closeSheet();NAV=[];setTab('food');render()});await settle()};
  const ownSheet=async(row)=>{
    await fresh();
    await ev(()=>addFoodSheet());await settle(600);
    eq(await ev(()=>document.body.classList.contains('search-open')),true,'Add food is the search');
    await ev(()=>foodOwnSheet());await settle(600);
    await pg.tap('#scrim .k-row[onclick="'+row+'"]');await settle(700);
  };

  await t('Own food from Add food: calories, protein and a serving are typed on the pad',async()=>{
    await ownSheet('newFoodSheet()');
    for(const id of ['#nf_k','#nf_p','#nf_s'])await type12(id);
  });
  await t('Quick add over the search: calories are typed on the pad',async()=>{
    await fresh();await ev(()=>addFoodSheet());await settle(600);
    await ev(()=>quickAddSheet());await settle(600);
    await type12('#qa_k');
  });
  await t('A barcode typed by hand over the search',async()=>{
    await fresh();await ev(()=>addFoodSheet());await settle(600);
    await ev(()=>codeSheet());await settle(600);
    await type12('#bc');
  });
  await t('Own dish from Add food: cooked weight, servings and an ingredient\'s grams',async()=>{
    await ownSheet('openRecipe()');
    eq(await ev(()=>NAV[NAV.length-1].screen),'recipe','the dish page');
    await ev(()=>{const r=FOOD_BASE.find(x=>x.base==='rice-w-r');RC.items=[{name:r.uk||r.en,g:150,per:r.per}];render()});await settle(500);
    for(const id of ['#rc_w','#rc_s','#rc_g0'])await type12(id);
  });

  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exitCode=1;
})();
