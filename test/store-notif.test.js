/* OVERHUMAN — notifications and the word "browser" in the store apps (Ivan, 24 Dec, the store review's point 11: on an
   iPhone the app told people to "Share in Safari" and to add it to the home screen).

     node test/store-notif.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
function ok(c,m){if(!c)throw new Error(m||'not true')}
const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
const BAD=/safari|chrome|browser|home screen|браузер|головн\S+ екран|початков\S+ екран/i;
(async()=>{
  for(const lang of ['en','uk'])for(const app of [true,false]){
    let P;
    /* an iPhone's web view and an iPhone's Safari tab alike have no PushManager */
    try{P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},userAgent:UA,serviceWorkers:'block'},wire:p=>p.addInitScript(app=>{delete window.PushManager;if(app)window.Capacitor={getPlatform:()=>'ios'}},app)})}
    catch(e){console.log('boot failed: '+e.message)}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), text=()=>ev(()=>[...document.querySelectorAll('#view,#scrim,#island')].map(e=>e.innerText).join(' ')), N=lang+(app?' app: ':' website: ');
    if(!app)await t(N+'Settings still lead to the home screen steps',async()=>{eq(await ev(()=>pushState()),'home');await ev(()=>{NAV=[];TAB='me';go('setNotif')});ok(BAD.test(await text()));await ev(()=>pushOn());
      /* the install steps, or first the step before them on a phone whose records are in this browser alone (inst.onlyT) */
      const x=await text();ok(/Safari/.test(x)||x.includes(await ev(()=>t('inst.onlyT'))),x)});
    else{
      await t(N+'Settings say notifications are not in this version, and nothing there is a dead button',async()=>{
        for(const s of ['settings','setNotif']){await ev(s=>{NAV=[];TAB='me';go(s)},s);const x=await text();ok(!BAD.test(x),x)}
        ok((await text()).includes(await ev(()=>t('set.nNoneApp'))));eq(await ev(()=>document.querySelectorAll('#notifsh button').length),0)});
      await t(N+'the end of the rest and the switch asked for from elsewhere say the same',async()=>{
        const r=await ev(()=>restSignalRow(0));ok(!BAD.test(r),r);ok(r.includes(await ev(()=>t('rest.lock_noneApp'))));ok(!/onclick/.test(r),'a dead tap');
        await ev(()=>pushOn());const x=await ev(()=>document.querySelector('#island').textContent);ok(!BAD.test(x)&&x.includes(await ev(()=>t('set.nNoneApp'))),x)});
      await t(N+'a refused camera points to the phone\'s settings',async()=>{
        await ev(()=>{BPCAM_NO=true;NAV=[];go('bpCam')});const x=await ev(()=>document.querySelector('#bpcam').innerText);ok(!BAD.test(x)&&/OVERHUMAN/.test(x),x)});
    }
    await t(N+'no page errors',async()=>eq(P.errors,[]));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
