/* OVERHUMAN — the first time supplement reminders are turned on, the person chooses what a locked phone shows (Ivan,
   27 Dec: «зроби за варіантом»). Until they answer nothing is named; the answer is a value, asked once.

     node test/supp-names-ask.test.js
*/
const {boot,SIGNBACK}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
(async()=>{
  for(const lang of ['uk','en']){
    let P;
    try{P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},serviceWorkers:'block'}})}catch(e){console.log('boot failed: '+e.message)}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const run=js=>P.page.evaluate(js=>{(0,eval)(js)},js), get=f=>P.page.evaluate(f), N=lang+': ';
    const fresh=SIGNBACK+'ST.settings.lang="'+lang+'";if(!suppHas("creatine"))suppAdd("creatine");suppRemindSet(false);delete ST.settings.suppNames;save();NAV=[];TAB="me";render();';
    await t(N+'turned on for the first time, the reminder asks; nothing is named until the answer',async()=>{
      await run(fresh+'suppPick()');await run("suppRemindS('1')");await P.page.waitForTimeout(300);
      eq(await get(()=>!!document.querySelector('#supp_names_ask')),true,'the question');
      eq(await get(()=>suppNamesOn()),false,'named before the answer')});
    await t(N+'"With names" is kept as a value and leads back to the list',async()=>{
      await run("document.querySelector('#supp_names_1').click()");await P.page.waitForTimeout(300);
      eq(await get(()=>[ST.settings.suppNames,!!document.querySelector('#supp_names_ask'),!!document.querySelector('#scrim')]),[true,false,true])});
    await t(N+'asked once: off and on again goes straight back',async()=>{
      await run("suppRemindS('0')");await run("suppRemindS('1')");await P.page.waitForTimeout(300);
      eq(await get(()=>!!document.querySelector('#supp_names_ask')),false)});
    await t(N+'the same question from Settings → Notifications, and "Without names" is kept as false',async()=>{
      await run(fresh+"go('setNotif')");await run("notifSetSupp('1')");await P.page.waitForTimeout(300);
      eq(await get(()=>!!document.querySelector('#supp_names_ask')),true,'the question');
      await run("document.querySelector('#supp_names_0').click()");await P.page.waitForTimeout(300);
      eq(await get(()=>[ST.settings.suppNames,!!document.querySelector('#supp_names_ask')]),[false,false])});
    await t(N+'no page errors',async()=>eq(P.errors,[]));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
