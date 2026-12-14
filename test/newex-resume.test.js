/* OVERHUMAN — opening the app after it was closed on New exercise never shows
   a blank page.

   The cause: the form (screen 'newEx') kept what it was opened with only in
   the page's memory (NX). iOS stops the app in the background; the next start
   put the stack back (rule 3 of core/resume.js) and viewNewEx() had nothing to
   draw: a page with no title and nothing on it. The same bug as Add food
   (test/food-resume.test.js, PR #62). Now the form as opened, and every choice
   made on it, rides in the screen's entry; the typed fields come back through
   the form's draft (uiFormDraft); a record kept before that, with nothing in
   it, opens the screen under the form instead.

   Every reload here is a real one (page.reload), as iOS killing the app is.
   Worked out by hand: the form opened from the exercise list with nothing in
   it is "New exercise"; the built-in s_bench_press opened from its card is
   "Edit exercise" with its name in the field; after the restart the same
   words and the same choices are on screen, and Save makes one new movement.

     node test/newex-resume.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-14T12:20:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,colorScheme:'dark'}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(350);
  const reload=async()=>{await pg.reload();await pg.waitForFunction(()=>typeof ST!=='undefined'&&typeof NAV!=='undefined'&&!!document.querySelector('#tabbar'));await pg.waitForTimeout(700)};
  /* What is on screen, read by selector. */
  const look=()=>ev(()=>{const on=id=>{const b=document.querySelector('#'+id+' .k-chip.on');return b?(b.getAttribute('onclick').match(/\('([^']+)'/)||[])[1]||null:null};
    const save=document.querySelector('#nx_save');
    return {nav:NAV.map(x=>x.screen),tab:TAB,
      title:(document.querySelector('#view .k-title')||{}).textContent||'',
      form:!!document.querySelector('#nx_name')&&!!document.querySelector('#nx_save'),
      name:(document.querySelector('#nx_name')||{}).value,
      note:(document.querySelector('#nx_note')||{}).value,
      track:on('nx_track'),type:on('nx_type'),eq:on('nx_eq'),pri:on('nx_pri'),
      saveShown:!!save&&!save.closest('.k-bar').hidden,
      list:!!document.querySelector('#view button[onclick="newExSheet()"]')}});
  const typeIn=async(sel,txt)=>{await pg.tap(sel);await pg.keyboard.type(txt,{delay:5});await pg.waitForTimeout(400)};

  await t('opening the app after it was closed on New exercise never shows a blank page: the form, the name typed and the choices made',async()=>{
    await ev(()=>{if(SHEET)closeSheet();NAV=[];setTab('train');go('exList')});await settle();
    eq((await look()).list,true,'the exercise list is open');
    await pg.tap('#view button[onclick="newExSheet()"]');await settle();
    const fresh=await look();
    eq([fresh.nav,fresh.title,fresh.name],[['exList','newEx'],'New exercise',''],'the form opened empty');
    await typeIn('#nx_name','Cable crunch kneeling');
    await pg.tap('#nx_track .k-chip[onclick*="\'wr\'"]');await settle();
    await pg.tap('#nx_type .k-chip[onclick*="\'isolation\'"]');await settle();
    await pg.tap('#nx_eq .k-chip[onclick*="\'cable\'"]');await settle();
    await typeIn('#nx_note','Hips still');
    const was=await look();
    eq([was.name,was.track,was.type,was.eq,was.note],['Cable crunch kneeling','wr','isolation','cable','Hips still'],'before');
    await reload();
    const now=await look();
    eq(now.nav,['exList','newEx'],'the stack');
    eq([now.form,now.title],[true,'New exercise'],'the form and its title — not a blank page');
    eq([now.name,now.note],['Cable crunch kneeling','Hips still'],'the typed fields');
    eq([now.track,now.type,now.eq],['wr','isolation','cable'],'the choices made');
  });
  await t('the form put back saves: a target muscle, Save, and the movement is in the catalogue',async()=>{
    const n0=await ev(()=>ST.customEx.length);
    const mus=await ev(()=>{const b=document.querySelector('#nx_pri .k-chip');return b.getAttribute('onclick').match(/\('([^']+)'/)[1]});
    await pg.tap('#nx_pri .k-chip[onclick*="\''+mus+'\'"]');await settle();
    eq((await look()).saveShown,true,'Save shows once the form is complete');
    await pg.tap('#nx_save');await settle();
    const r=await ev(()=>{const e=ST.customEx[ST.customEx.length-1];return [ST.customEx.length,e.name,e.eq,e.t,e.pri,NAV.map(x=>x.screen),ST.forms&&ST.forms['nx:new']?1:0]});
    eq(r,[n0+1,'Cable crunch kneeling','cable','isolation',[mus],['exList'],0],'saved, back on the list, the draft gone');
  });
  await t('Edit exercise on a built-in movement, the name changed; the app is closed and opened: Edit exercise, with the new name',async()=>{
    await ev(()=>{NAV=[];setTab('train');go('ex',{id:'s_bench_press'});newExSheet({id:'s_bench_press'})});await settle();
    const fresh=await look();
    eq([fresh.title,fresh.name.length>0],['Edit exercise',true],'the form opens on the movement');
    await pg.fill('#nx_name','');await typeIn('#nx_name','My bench');
    await reload();
    const now=await look();
    eq([now.nav,now.form,now.title,now.name],[['ex','newEx'],true,'Edit exercise','My bench']);
    eq(now.saveShown,true,'the change can be saved');
    await ev(()=>navBack());await settle();
    eq((await look()).nav,['ex'],'Back: the movement\'s card');
  });
  await t('a start from a record kept before the fix — New exercise with nothing in it — opens the exercise list, never a blank page',async()=>{
    await pg.evaluate(()=>{window.addEventListener('pagehide',function(){TAB='train';NAV=[{screen:'exList',params:{}},{screen:'newEx',params:{}}];saveUI()})});
    await reload();
    const d=await look();
    eq([d.nav,d.list,d.form],[['exList'],true,false]);
    eq(await ev(()=>JSON.parse(localStorage.getItem('overhuman.ui')).nav.map(x=>x.screen)),['exList'],'the record now says the list');
  });
  if(P.errors&&P.errors.length)console.log('page errors: '+P.errors.join(' | '));
  console.log('\n'+pass+' passed, '+fail+' failed');
  await (P.close?P.close():P.browser&&P.browser.close());
  process.exit(fail?1:0);
})();
