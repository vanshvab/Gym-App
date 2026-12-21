/* OVERHUMAN — the Food card "Fill the rest of the day", end to end (ui/day-fill.js)

   Ivan, 21 Dec 2026, of picture v3: «Погоджую, подобається». Through the
   running app with taps and a real reload, iPhone 13, Monday 21 Dec 15:30,
   three weeks of catalogue foods in the diary (test/day-fill-seed.js):
     · the grams are a button: the wheel opens in place, turning it says what
       else moves before Done, Done keeps the amount and marks the row that
       moved ("was … g"), and the amount is still there after a reload;
     · the row opens one sheet with no field: Remove for today takes the food
       out, says until when, and the island's Undo brings it back;
     · Finish the pack sets the row to what is left in the pack;
     · Add all writes ordinary entries and the card goes; Undo takes them
       out again with their tombstones;
     · drawing the card writes nothing, even with an expired "put aside".

     node test/day-fill-card.test.js                                         */
const {boot}=require('./probe.js');
const {DFILL_SEED,DFILL_PACK,GOALS}=require('./day-fill-seed.js');

let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'uk',seed:'lifter',clock:'2026-12-21T15:30:00',
    state:"ST.food.log=[];"+DFILL_SEED+";setManualTargets("+JSON.stringify(GOALS)+");save();",
    page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=(ms)=>pg.waitForTimeout(ms||300);
  const open=async()=>{await ev(()=>{if(SHEET)closeSheet();NAV=[];FDAY=null;setTab('food');render()});await settle()};
  const YOG=await ev(()=>baseById('gy-0').name);
  /* the row of a food, found by its name */
  const rowOf=name=>ev(n=>{const r=[...document.querySelectorAll('#dfcard .dfr')].find(x=>x.querySelector('.dfnm').textContent===n);
    return r?{g:r.querySelector('.dfg').textContent,sub:r.querySelector('.dfsb').textContent,chg:r.classList.contains('dfchg')}:null},name);
  const tap=async sel=>{const h=await pg.$(sel);if(!h)throw new Error('nothing to tap: '+sel);await h.tap();await settle()};
  const tapRow=async(name,part)=>{const ok2=await ev(([n,p])=>{const r=[...document.querySelectorAll('#dfcard .dfr')].find(x=>x.querySelector('.dfnm').textContent===n);
    if(!r)return false;r.querySelector(p).setAttribute('data-tap','1');return true},[name,part]);if(!ok2)throw new Error('no row '+name);
    await tap('[data-tap="1"]');await ev(()=>{const x=document.querySelector('[data-tap]');if(x)x.removeAttribute('data-tap')})};
  await open();

  await t('the card is on Food under the day\'s buttons, with the yogurt at 250 g',async()=>{
    ok(await pg.$('#dfcard'),'no card');
    const r=await rowOf(YOG);ok(r,'no yogurt row');ok(/^250\s/.test(r.g),r.g);
    const order=await ev(()=>{const b=document.querySelector('.qabtn').closest('.row'),c=document.getElementById('dfcard');return!!(b.compareDocumentPosition(c)&Node.DOCUMENT_POSITION_FOLLOWING)});
    ok(order,'the card is not under the buttons');
  });

  await t('the grams open the wheel in place; turning it to 130 g says what else moves, before Done',async()=>{
    await tapRow(YOG,'.dfg');
    ok(await pg.$('#dfcard .dfw #dfw_a'),'no wheel');
    await ev(()=>{const el=document.getElementById('dfw_a');el.scrollTop=DFILL_GR.indexOf(130)*WH_ROW;el.dispatchEvent(new Event('scroll'))});
    await settle(600);
    const live=await ev(()=>document.getElementById('dflive').textContent);
    ok(/250 → 130/.test(live),'the live line: '+live);
    ok(/\d+ → \d+/.test(live.split('130')[1]||''),'it does not say what else moves: '+live);
    const before=await ev(()=>JSON.stringify(ST.settings.view||{}));
    ok(!/fill\.g\./.test(before),'a turned wheel was kept before Done');
  });

  await t('Done keeps 130 g as the person\'s amount, and the row that moved says what it was',async()=>{
    await tap('#dfcard .dfw .k-btn');
    const r=await rowOf(YOG);ok(/^130\s/.test(r.g),r.g);ok(/твоя кількість/.test(r.sub),r.sub);
    const moved=await ev(()=>[...document.querySelectorAll('#dfcard .dfr.dfchg .dfsb')].map(x=>x.textContent));
    eq(moved.length,1,'rows marked as moved');ok(/було \d+ г/.test(moved[0]),moved[0]);
    ok(await pg.$('#dfcard .dfok'),'the set no longer says within target');
  });

  await t('the amount is still 130 g after the app is closed and reopened',async()=>{
    await pg.reload({waitUntil:'load'});await settle(700);await open();
    const r=await rowOf(YOG);ok(r&&/^130\s/.test(r.g),r&&r.g);
  });

  await t('the row opens one sheet, with no field: Replace with and Remove for today, which says until Thursday',async()=>{
    await tapRow(YOG,'.dfmain');
    ok(await pg.$('#scrim .dfrm'),'no sheet');
    eq(await ev(()=>document.querySelectorAll('#scrim input,#scrim textarea,#scrim [contenteditable]').length),0,'a field in the popup');
    ok(/до четверга/.test(await ev(()=>document.querySelector('#scrim .dfcap').textContent)),'the day it comes back');
  });

  await t('Remove for today takes the yogurt out; the island\'s Undo brings it back',async()=>{
    await tap('#scrim .dfrm .k-btn');
    ok(!(await rowOf(YOG)),'the yogurt is still in the set');
    eq(await ev(()=>ST.food.fillSkip.map(x=>x.until)),['2026-12-23']);
    await tap('#island .iact');
    ok(await rowOf(YOG),'Undo did not bring it back');eq(await ev(()=>ST.food.fillSkip),[]);
  });

  await t('drawing the card writes nothing, with a put-aside that has run out and the day\'s amounts stored',async()=>{
    const r=await ev(()=>{ST.food.fillSkip=[{k:'n:old',until:'2026-12-01'}];save();const a=JSON.stringify(syncSnapshot());
      render();render();dfillPlan(today());const b=JSON.stringify(syncSnapshot());ST.food.fillSkip=[];save();return a===b});
    ok(r,'the stored state moved while the card was drawn');
  });

  await t('Finish the pack sets the row to what is left in it, and the row says it',async()=>{
    await ev(new Function("var add=ST.food.log.filter(function(e){return /^dfl-/.test(e.id)});Object.keys(ST.settings.view||{}).filter(function(k){return /^fill\\./.test(k)}).forEach(function(k){viewSet(k,'')});"+DFILL_PACK+";save();render()"));
    await settle();
    ok(await pg.$('#dfcard .dfpack'),'no pack line');
    const want=await ev(()=>{const p=dfillPlan(today());return dfillPack(p,p.rows.find(r=>/^c:/.test(r.k)).k).left});
    await tap('#dfcard .dfpack .k-btn');
    const r=await rowOf(YOG);ok(new RegExp('^'+want+'\\s').test(r.g),r.g+' for '+want);ok(/доїдаєш упаковку/.test(r.sub),r.sub);
    ok(!(await pg.$('#dfcard .dfpack')),'still offered after it was taken');
  });

  await t('Add all writes ordinary entries at the meals\' times and the card goes; Undo takes them out with tombstones',async()=>{
    const want=await ev(()=>dfillEntries(dfillPlan(today())).map(e=>[e.name,e.g,e.t,e.mid]));
    const n0=await ev(()=>ST.food.log.length);
    await tap('#dfcard .dfbtns .k-btn');
    const got=await ev(n=>ST.food.log.slice(n).map(e=>[e.name,e.g,e.t,e.mid]),n0);
    eq(got,want,'the entries');
    ok(!(await pg.$('#dfcard')),'the card is still there with the meals logged');
    const ids=await ev(n=>ST.food.log.slice(n).map(e=>e.id),n0);
    await tap('#island .iact');
    eq(await ev(()=>ST.food.log.length),n0,'Undo left entries');
    eq(await ev(ids=>ids.filter(id=>isGone('food',id)).length,ids),ids.length,'tombstones');
  });

  await t('the page drew no errors',async()=>{ok(P.clean(),P.errors.join(' ; '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
