/* OVERHUMAN — typing over a selected weight replaces it.

   Ivan's video, 20 Dec (live workout, set 2, kg 80): he selected the whole
   value with iOS's own Select All — the text highlighted, Cut / Copy / Paste
   over it — and typed on the app's pad. The digits went on the end:
   80 → 808 → 8080 → 80805, the highlight stayed. «Дивно працює виділення. Не
   видаляє, після того як все відмітив та вводиш нові значення».

   padKey (kit.js) wrote every key at the end of the value and only replaced
   it right after the pad opened. A key now acts on the field's selection, as
   a keyboard does. On iPhone 13, through the running app:
     - select all of 80, type 7 5: the box shows 75 and the draft holds 75;
     - select the 8 of 80, type 6: 60, and the caret stands after the 6
       (one more 5 makes 650, not 605);
     - ⌫ on a selection removes it; ⌫ with a caret removes the one before it;
     - after a key nothing stays selected;
     - the first key after a tap still replaces the whole value (unchanged);
     - the same on a reps box and on a food field (the pad is one).
   Worked by hand: the expected strings are the value with [start,end)
   replaced by the key.
     node test/pad-selection.test.js                                        */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

const SETUP=()=>{
  ST.settings.autoWarm=false;ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
  ST.draft.entries.forEach(en=>en.sets.forEach(s=>{s.done=false}));
  /* Typed by the lifter (setVal, the box's own oninput), not a suggestion shown dim. */
  setVal(0,0,'w','80');setVal(0,0,'reps','8');
  save();TAB='train';NAV=[{screen:'log',params:{}}];render();window.scrollTo(0,0);
};

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
  const key=async k=>{await pg.tap('#kpad [data-k="'+k+'"]');await pg.waitForTimeout(40)};
  /* iOS's Select All / a drag of the handles: the field keeps the focus, only its selection changes. */
  const select=(id,a,b)=>ev(([id,a,b])=>{const e=document.getElementById(id);e.focus({preventScroll:true});e.setSelectionRange(a,b==null?e.value.length:b)},[id,a,b]);
  const box=id=>ev(id=>{const e=document.getElementById(id);return{v:e.value,s:e.selectionStart,e:e.selectionEnd,focus:document.activeElement===e}},id);
  const draftW=()=>ev(()=>ST.draft.entries[0].sets[0].w);
  const draftR=()=>ev(()=>ST.draft.entries[0].sets[0].reps);

  await ev(SETUP);await pg.waitForTimeout(300);
  is(await ev(()=>!!document.getElementById('sw_0_0')&&document.getElementById('sw_0_0').value),'80','the set does not start at 80 kg');
  await pg.tap('#sw_0_0');await pg.waitForTimeout(700);
  is(await ev(()=>!!document.getElementById('kpad')),true,'the pad did not open');

  await t('the first key after a tap replaces the whole value (as before)',async()=>{
    await key('9');
    is((await box('sw_0_0')).v,'9');
    await key('0');
    is((await box('sw_0_0')).v,'90');
  });
  await t('typing over a selected weight replaces it: select all of 80, type 7 5 → 75 (Ivan saw 80805)',async()=>{
    await select('sw_0_0',0);await key('8');await key('0');   // 80 again, typed over the selection
    is((await box('sw_0_0')).v,'80','select all, 8 0');
    await select('sw_0_0',0);
    await key('7');
    const b=await box('sw_0_0');
    is(b.v,'7','the first key after Select All');
    is([b.s,b.e],[1,1],'the selection stayed (the highlight and the callout)');
    await key('5');
    is((await box('sw_0_0')).v,'75');
    is(await draftW(),75,'the draft holds what the box does not show');
  });
  await t('a part of the value selected is replaced, and the caret ends after the key',async()=>{
    await select('sw_0_0',0);await key('8');await key('0');
    await select('sw_0_0',0,1);   // the 8 of 80
    await key('6');
    let b=await box('sw_0_0');
    is(b.v,'60');is([b.s,b.e],[1,1],'caret');
    await key('5');
    b=await box('sw_0_0');
    is(b.v,'650','the next key goes where the caret is');
    is(await draftW(),650);
  });
  await t('⌫ on a selection removes it; ⌫ with a caret removes the one before it',async()=>{
    await select('sw_0_0',1,3);   // 50 of 650
    await key('del');
    let b=await box('sw_0_0');
    is(b.v,'6');is([b.s,b.e],[1,1],'caret');
    await key('2');await key('5');                 // 625
    await select('sw_0_0',2,2);                    // caret between 2 and 5
    await key('del');
    b=await box('sw_0_0');
    is(b.v,'65');is([b.s,b.e],[1,1],'caret');
    await select('sw_0_0',0);
    await key('del');
    is((await box('sw_0_0')).v,'');
    is(await draftW(),'','an emptied box leaves the weight empty');
  });
  await t('the decimal separator replaces a selection too, one per number',async()=>{
    await key('8');await key('2');                 // 82
    await select('sw_0_0',1);                      // the 2
    await key('.');
    is((await box('sw_0_0')).v,'8.');
    await key('5');
    is((await box('sw_0_0')).v,'8.5');
    await select('sw_0_0',0,0);
    await key('.');
    is((await box('sw_0_0')).v,'8.5','a second separator went into one number');
    is(await draftW(),8.5);
  });
  await t('typing over selected reps replaces them',async()=>{
    await pg.tap('#sr_0_0');await pg.waitForTimeout(700);
    await key('1');await key('2');                 // 12 over the 8
    is((await box('sr_0_0')).v,'12');
    await select('sr_0_0',0);
    await key('9');
    is((await box('sr_0_0')).v,'9');
    is(await draftR(),9);
  });
  await t('the same on a food field: a selected amount is typed over',async()=>{
    await ev(()=>{if(typeof padClose==='function')padClose();NAV=[];setTab('food');render();quickAddSheet()});
    await pg.waitForTimeout(400);
    await pg.tap('#qa_k');await pg.waitForTimeout(700);
    await key('4');await key('5');await key('0');
    is((await box('qa_k')).v,'450');
    await select('qa_k',0);
    await key('3');await key('2');
    is((await box('qa_k')).v,'32');
    await select('qa_k',0,1);
    await key('del');
    is((await box('qa_k')).v,'2');
  });

  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
