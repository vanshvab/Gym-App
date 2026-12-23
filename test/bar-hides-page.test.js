/* OVERHUMAN — nothing of the page shows between the bottom button and the tab bar

   What the person saw (Ivan, 23 Dec, a recipe's page on the phone): the blue number of a step stood in the corner
   between «Add to diary» and the rounded tab bar. The bar ended where the tab bar's box begins, and the page went on
   under the tab bar's round corner.

   The strip beside the round corner is photographed at five scroll positions: the page moves, the strip may not.

     node test/bar-hides-page.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'}})}
  catch(e){console.log('boot failed: '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  for(const th of['dark','light'])await t(th+': the page does not show beside the tab bar under a recipe\'s button',async()=>{
    await pg.evaluate(th=>{ST.settings.theme=th;applyTheme();TAB='food';NAV=[];render();rcpOpen('yogurt-berries')},th);
    await pg.waitForTimeout(400);
    const y=Math.round(await pg.evaluate(()=>document.querySelector('#view .k-bar').getBoundingClientRect().bottom));
    const seen=new Set(),tops=new Set();
    for(const s of[300,312,324,336,348,360,372,384]){
      await pg.evaluate(s=>scrollTo(0,s),s);await pg.waitForTimeout(120);
      tops.add(await pg.evaluate(()=>Math.round(scrollY)));
      /* left of the capsule and its corner; from the bar's end to the screen's */
      seen.add((await pg.screenshot({clip:{x:0,y,width:12,height:844-y}})).toString('base64')+
        (await pg.screenshot({clip:{x:18,y,width:6,height:4}})).toString('base64'));
    }
    if(tops.size<8)throw new Error('the page did not scroll: '+[...tops]);
    if(seen.size!==1)throw new Error(seen.size+' different pictures of the strip while the page scrolled');
  });
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
