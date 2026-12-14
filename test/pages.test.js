/* Flows that are places of their own open as full-screen pages with a back
   step, not as cards over the screen (Ivan, 4 Dec: "these must not be
   popups", "they need a step back"). Each case drives the real app through
   test/probe.js on an iPhone 13 viewport. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
(async()=>{
  let P;
  try{P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844}}})}catch(e){P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, has=s=>pg.$(s).then(Boolean), run=async c=>{await pg.evaluate(c);await pg.waitForTimeout(150)};

  await t('the exercise picker is a full screen with its search, not a sheet',async()=>{
    await run(()=>pickExercise(function(id){window.__got=id}));
    ok(await has('#sq'),'no search screen');
    ok(!(await has('#scrim')),'the picker opened as a sheet');
  });
  await t('filters are two buttons; one opens a sheet of groups, and choosing one narrows the list behind it',async()=>{
    ok((await pg.$$('#pchips .flt')).length===2,'expected two filter buttons');
    ok(!(await has('#pchips .pill')),'old chip rows are still drawn');
    await run(()=>fltOpen('pick','m'));
    ok(await has('#scrim .fltgrid'),'the groups did not open in a sheet');
    ok(!(await has('#slocal .fltpanel')),'the options are drawn over the results again');
    const all=await pg.evaluate(()=>exFilter('', '', '').length);
    await run(()=>fltTile('back'));
    ok(await has('#scrim .fltparts'),'a group with parts shows them in the same sheet');
    ok(await has('#scrim'),'a choice closed the sheet: it must wait for Show');
    await run(()=>fltApply());
    await pg.waitForTimeout(400);
    ok(!(await has('#scrim')),'the sheet stayed open after Show');
    const n=await pg.evaluate(()=>exFilter('','back','').length);
    ok(n>0&&n<all,'back filter did not narrow: '+n+' of '+all);
    ok(await pg.$eval('#pchips .flt.on',e=>/Спина/.test(e.textContent)),'the button does not say what it is set to');
  });
  await t('own exercise is one screen of its own: every choice on it, nothing chosen for the lifter, Save once complete',async()=>{
    await run(()=>newExSheet({cb:pickTake}));
    ok(await has('#nx_name'),'own-exercise screen did not open');
    ok(!(await has('#scrim')),'own exercise opened as a popup');
    ok(!(await has('#nx_track .k-chip.on'))&&!(await has('#nx_type .k-chip.on'))&&!(await has('#nx_eq .k-chip.on')),'a kind, type or equipment was chosen before the lifter chose one');
    await pg.fill('#nx_name','Тест-тяга');
    ok(await pg.$eval('#nx_save',e=>e.closest('.k-bar').hidden),'Save shows before the form is complete');
    await run(()=>nxTrack('wr'));await run(()=>nxType('compound'));await run(()=>nxEq('dumbbell'));await run(()=>nxPri('back'));
    ok(await pg.$eval('#nx_name',e=>e.value)==='Тест-тяга','the typed name was lost on a redraw');
    ok(!(await pg.$eval('#nx_save',e=>e.closest('.k-bar').hidden)),'Save did not appear once the form was complete');
    await run(()=>saveNewEx());
    ok(!(await has('#nx_name'))&&!(await has('#sq')),'saving did not leave the form and the picker');
    ok(await pg.evaluate(()=>{const e=ST.customEx.find(x=>x.name==='Тест-тяга');return !!e&&e.eq==='dumbbell'&&e.pri[0]==='back'&&e.t==='compound'&&window.__got===e.id}),'the exercise was not saved with its choices or not handed to the caller');
  });
  await t('a portion is a screen of its own; Back returns to the food search',async()=>{
    await run(()=>{NAV=[];render();addFoodSheet()});
    ok(await has('#sq'),'food search did not open');
    await run(()=>openPortion({name:'Яйце',src:'usda',per:{kcal:143,p:12.6,f:9.5,c:0.7},nut:{},units:[{n:'шт',g:50}]}));
    ok(await has('.k-screen #pf_q')&&!(await has('#scrim')),'portion is not a screen of its own');
    ok(await has('.k-bar #pf_q')&&await has('.k-bar .k-btn'),'amount and Add are not on the one bottom bar');
    /* A redraw (a sync landing, a timer) must not throw away what was typed. */
    await run(()=>pfPickUnit(1));   // choosing a unit starts it at 1, so the amount is typed after
    await pg.fill('#pf_q','3');
    await run(()=>render());
    ok(await pg.$eval('#pf_q',e=>e.value)==='3'&&await pg.$eval('#pf_ul',e=>e.textContent)==='шт','a redraw lost the typed amount or the unit');
    await run(()=>back());
    ok(!(await has('#pf_q'))&&await has('#sq'),'Back from the portion did not return to the search');
  });
  /* Since Ivan's option A (14 Dec) the unit sits at the end of the amount and opens the Unit sheet. */
  await t('the unit is at the end of the amount and opens the Unit sheet, never a system menu; grams alone shows no control',async()=>{
    await run(()=>openPortion({name:'Яйце',src:'usda',per:{kcal:143,p:12.6,f:9.5,c:0.7},nut:{},units:[{n:'шт',g:50}]}));
    ok(!(await has('select#pf_u')),'the unit is still a <select>');
    await run(()=>pfUnitSheet());
    ok((await pg.$$('#scrim [data-u]')).length===2,'expected г and шт');
    await run(()=>closeSheet());
    await run(()=>pfPickUnit(1));
    ok(await pg.$eval('#pf_ul',e=>e.textContent)==='шт','unit label did not follow');
    const g=await pg.evaluate(()=>pfGrams());
    ok(g===50,'1 шт should be 50 g, got '+g);   // 1 × 50 g, the unit's own weight
    await run(()=>openPortion({name:'Рис білий, варений',src:'usda',per:{kcal:130,p:2.7,f:0.3,c:28.2},nut:{}}));
    ok(!(await has('#pf_ub')),'a one-unit food shows a unit control');
    /* A drink: millilitres first, grams one tap away. */
    await run(()=>openPortion({name:'Tine · Lettmelk 0,5% fett',src:'off',per:{kcal:37,p:3.6,f:0.5,c:4.7},nut:{}}));
    ok(await pg.$eval('#pf_ul',e=>e.textContent)==='мл','milk does not open in ml');
  });
  await t('with a workout running, the portion keeps the bottom edge: no workout bar over Add',async()=>{
    /* The lifter fixture's own mesocycle, started the way the train tab starts it. */
    await run(()=>{const m=ST.mesos.find(x=>x.id===ST.activeMeso)||ST.mesos[0];beginDay(m,0,1);NAV=[];render()});
    ok(await has('#wkbar'),'the workout bar is not showing on a plain screen, so this proves nothing');
    await run(()=>openPortion({name:'Яйце',src:'usda',per:{kcal:143,p:12.6,f:9.5,c:0.7},nut:{},units:[{n:'шт',g:50}]}));
    ok(!(await has('#wkbar')),'the workout bar lies over the portion bar');
    /* The portion opens with the app's number pad up: the bar stands on it.
       The pad opens on the next task and slides in (kpadin, 180 ms); it is
       measured where it ends up. */
    await pg.waitForSelector('#kpad');
    await P.settled();
    const k=await pg.evaluate(()=>[document.querySelector('.k-bar').getBoundingClientRect().bottom,document.getElementById('kpad').getBoundingClientRect().top]);
    ok(Math.abs(k[0]-k[1])<=1.5,'the portion bar is not on the number pad: '+k);
    await run(()=>padClose());
    await P.settled();
    /* Since option A (Ivan, 14 Dec) the tab bar stays hidden on the food page with the pad away: the bar is on the bottom edge. */
    const r=await pg.evaluate(()=>[document.querySelector('.k-bar').getBoundingClientRect().bottom,innerHeight,getComputedStyle(document.getElementById('tabbar')).display]);
    ok(Math.abs(r[0]-r[1])<=1.5&&r[2]==='none','the portion bar is not on the bottom edge with the tab bar away: '+r);
    await run(()=>back());
    ok(await has('#wkbar'),'the workout bar did not come back after leaving the portion');
    await run(()=>{ST.draft=null;render()});
  });
  console.log('errors',P.errors.length?P.errors:'none');
  if(P.errors.length){console.log('FAIL page errors');fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
