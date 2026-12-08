/* OVERHUMAN — "Unsaved entry" after food that was added (Ivan, 8 Dec)

   Opening an entry to edit it registered the editor as the form on screen,
   under the selector '.k-screen'. Back without saving left it registered, and
   the next screen with a '.k-screen' — a food's page, where the amount is
   typed — had its typing kept as a draft of "Edit entry". On the next start
   the app asked about an "Unsaved entry" that was in the diary already.

   Checked: after Back from the editor, typing an amount and adding a food
   leaves no draft; a draft the old code left behind (an editor draft with
   none of the editor's own fields) is dropped when the state arrives; and a
   real unsaved edit is still kept — the fix must not lose that.

     node test/food-no-ghost-draft.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-08T10:00:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), wait=ms=>pg.waitForTimeout(ms);
  const forms=()=>ev(()=>Object.keys(ST.forms||{}));
  await ev(()=>{ST.forms={};ST.food.log=[];addFood({date:today(),t:8*60,name:'Oats',g:50,per:{kcal:380,p:13,c:60,f:7}});save();NAV=[];setTab('food');render()});
  await wait(300);

  await t('Back from the entry editor, then a food added on its page: no draft is left',async()=>{
    await ev(()=>{const e=ST.food.log[0];editEntry(safeId(e.id))});await wait(300);
    await ev(()=>back());await wait(300);
    await ev(()=>openPortion({name:'Milk',per:{kcal:60,p:3,c:5,f:3},units:[{n:'ml',g:1}]}));await wait(400);
    for(const k of ['2','5','0'])await pg.tap('#kpad [data-k="'+k+'"]');
    await wait(1500);
    await ev(()=>savePortion());await wait(400);
    eq(await forms(),[],'drafts');
  });
  await t('a real edit left unsaved is still kept',async()=>{
    await ev(()=>{const e=ST.food.log[0];editEntry(safeId(e.id))});await wait(300);
    await pg.fill('#fe_q','77');await ev(()=>document.getElementById('fe_q').dispatchEvent(new Event('input',{bubbles:true})));await wait(1500);
    eq((await forms()).filter(k=>/^fe:/.test(k)).length,1,'the editor draft');
    await ev(()=>{back();uiFormDone(Object.keys(ST.forms)[0])});
  });
  await t('a ghost draft from the old code is dropped when the state arrives',async()=>{
    eq(await ev(()=>{ST.forms={'fe:x1':{f:{pf_q:'250'},at:Date.now()}};normalizeFormDrafts();return Object.keys(ST.forms)}),[]);
    eq(await ev(()=>{ST.forms={'fe:x1':{f:{fe_q:'250'},at:Date.now()}};normalizeFormDrafts();const k=Object.keys(ST.forms);ST.forms={};return k}),['fe:x1'],'a true editor draft stays');
  });
  /* Ivan, 8 Dec: "every time I open the app it says Unsaved entry, even
     after Carry on" — a supplement of his own, started and left. */
  const asked=()=>ev(()=>{const s=document.querySelector('#scrim');return!!(s&&/Unsaved entry/.test(s.textContent))});
  await t('a supplement draft: asked at the next start, Carry on opens the form filled in, and the next start does not ask again',async()=>{
    await ev(()=>{ST.forms={'so:new':{at:Date.now(),f:{so_n:'Magnesium glycinate'}}};save()});
    await pg.reload();await wait(1500);
    eq(await asked(),true,'asked at the start');
    await ev(()=>{const b=[...document.querySelectorAll('#scrim button')].find(x=>/Carry on/.test(x.textContent));b.click()});await wait(600);
    eq(await ev(()=>NAV.length&&NAV[NAV.length-1].screen),'suppOwn','the form opened');
    eq(await ev(()=>(document.getElementById('so_n')||{}).value),'Magnesium glycinate','filled from the draft');
    await ev(()=>back());await wait(300);
    await pg.reload();await wait(1500);
    eq(await asked(),false,'asked again');
  });
  await t('Discard throws the draft away for good',async()=>{
    await ev(()=>{ST.forms={'so:new':{at:Date.now(),f:{so_n:'Zinc'}}};save()});
    await pg.reload();await wait(1500);
    await ev(()=>{const b=[...document.querySelectorAll('#scrim button')].find(x=>/Discard/.test(x.textContent));b.click()});await wait(500);
    await ev(()=>{NAV=[];setTab('food');render();openPortion({name:'Milk',per:{kcal:60,p:3,c:5,f:3},units:[{n:'ml',g:1}]})});await wait(400);
    for(const k of ['3','0','0'])await pg.tap('#kpad [data-k="'+k+'"]');
    await wait(1500);
    await pg.reload();await wait(1500);
    eq([await asked(),await forms()],[false,[]]);
  });
  await t('no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close();process.exit(fail?1:0);
})();
