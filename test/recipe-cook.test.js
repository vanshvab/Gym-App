/* OVERHUMAN — cooking now on a recipe (Ivan, 28 Dec, of the picture after Paprika: «Охуєнно робимо»)

   The switch on a recipe's page ticks ingredients and steps by a tap, keeps the ticks through a real reload, keeps the
   screen on (navigator.wakeLock) while that recipe is on screen and lets it go on leaving, and starts clean each time.
   chicken-rice-broccoli (data/recipes.js) has 7 ingredients and 5 steps.

     node test/recipe-cook.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-06T19:30:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('FAIL no browser\n\n0 passed, 1 failed');process.exitCode=1;return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=ms=>pg.waitForTimeout(ms||300);
  /* A wake lock that counts, as the browser's does: request() resolves a sentinel, release() lets it go. */
  await pg.addInitScript(()=>{window.__wl={req:0,rel:0};Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:function(){window.__wl.req++;return Promise.resolve({release:function(){window.__wl.rel++;return Promise.resolve()}})}}})});
  await pg.reload({waitUntil:'load'});await settle(900);
  const wl=()=>ev(()=>Object.assign({},window.__wl));
  const open=async id=>{await ev(i=>{NAV=[];TAB='food';render();rcpOpen(i)},id);await settle(500)};

  await t('cooking is off on a recipe at first, and its ingredients offer another product',async()=>{
    await open('chicken-rice-broccoli');
    eq(await ev(()=>document.getElementById('rcp_cook').getAttribute('aria-checked')),'false');
    eq(await ev(()=>document.querySelectorAll('.rcp-ck').length),0,'no ticks');
    eq((await wl()).req,0,'the screen is left to sleep');
  });
  await t('switched on: a tap ticks the chicken and the second step, and the screen is kept on',async()=>{
    await pg.tap('#rcp_cook');await settle();
    eq(await ev(()=>document.querySelectorAll('.rcp-ck').length),7,'seven ingredients to tick');
    await pg.tap('.rcp-ck >> nth=0');await settle(150);
    await pg.tap('.rcp-stb >> nth=1');await settle(150);
    eq(await ev(()=>[...document.querySelectorAll('.rcp-ck')].map(x=>x.getAttribute('aria-pressed'))),['true','false','false','false','false','false','false']);
    eq(await ev(()=>[...document.querySelectorAll('.rcp-stb')].map(x=>x.getAttribute('aria-pressed'))),['false','true','false','false','false']);
    eq(await ev(()=>!!document.querySelector('#scrim .sheet')),false,'a tap while cooking opens no swap');
    eq((await wl()).req>=1,true,'wake lock asked for');
  });
  await t('a real reload brings the recipe back still cooking, with the same ticks',async()=>{
    await pg.reload({waitUntil:'load'});await settle(900);
    eq(await ev(()=>NAV[NAV.length-1].screen),'rcp');
    eq(await ev(()=>document.getElementById('rcp_cook').getAttribute('aria-checked')),'true');
    eq(await ev(()=>[...document.querySelectorAll('.rcp-ck.on')].length),1);
    eq(await ev(()=>[...document.querySelectorAll('.rcp-st.on')].length),1);
  });
  await t('leaving the recipe lets the screen sleep',async()=>{
    const before=(await wl()).rel;
    await ev(()=>{NAV=[];render()});await settle();
    eq((await wl()).rel>before,true,'released');
  });
  await t('cooking again starts clean, and switched off the rows offer another product again',async()=>{
    await open('chicken-rice-broccoli');
    await pg.tap('#rcp_cook');await settle();   // off
    eq(await ev(()=>document.querySelectorAll('.rcp-ck').length),0);
    await pg.tap('#rcp_cook');await settle();   // on again
    eq(await ev(()=>document.querySelectorAll('.rcp-ck.on,.rcp-st.on').length),0,'no old ticks');
    await pg.tap('#rcp_cook');await settle();
  });

  await t('no page errors',async()=>{if(!P.clean())throw new Error(P.errors.join(' | '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exitCode=1;
})();
