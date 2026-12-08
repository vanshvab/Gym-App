/* OVERHUMAN — the iPhone's haptic tick must not count as a tap

   On an iPhone (no navigator.vibrate) haptic() clicks a hidden switch in
   <head>. That click went through every document click handler as a tap
   "outside": the diary's bar of actions dropped the pick before Edit / Copy /
   Move ran (Ivan, 8 Dec: "the menu still does not work"), and the number pad
   closed the moment it opened. Run with an iPhone user agent and no vibrate.

     node test/iphone-haptic.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-06T09:30:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,userAgent:UA}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(300);
  const tap=async sel=>{const p=await ev(s=>{const b=document.querySelector(s);b.scrollIntoView({block:'center',inline:'nearest'});
    const r=b.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]},sel);await pg.touchscreen.tap(p[0],p[1]);await settle()};
  const pick=async()=>{await ev(()=>{if(typeof closeSheet==='function'&&document.getElementById('scrim'))closeSheet();padClose();FSEL={};
    ST.food.log=[];addFood({date:today(),t:8*60,name:'Oats',g:50,per:{kcal:380,p:13,c:60,f:7}});save();NAV=[];setTab('food');render()});
    await settle();await tap('.tlitem .tlopen')};
  await ev(()=>{try{delete Navigator.prototype.vibrate}catch(e){}});

  await t('runs as an iPhone: no vibrate, so haptic() clicks the hidden switch',async()=>eq(await ev(()=>!!navigator.vibrate),false));
  await t('Copy in the bar opens its sheet and the pick stays',async()=>{
    await pick();
    await tap('#fselbar .fselacts .k-chip:nth-child(2)');
    eq(await ev(()=>[!!document.getElementById('scrim'),Object.keys(FSEL).length]),[true,1]);
  });
  await t('Move opens its sheet',async()=>{
    await pick();
    await tap('#fselbar .fselacts .k-chip:nth-child(3)');
    eq(await ev(()=>!!document.getElementById('scrim')),true);
  });
  await t('Edit opens the entry',async()=>{
    await pick();
    await tap('#fselbar .fselacts .k-chip:nth-child(1)');
    eq(await ev(()=>NAV.length>0),true);
  });
  await t('a click on the amount opens the number pad and it stays up',async()=>{
    await ev(()=>{FSEL={};padClose();openPortion({name:'Milk',per:{kcal:60,p:3,c:5,f:3},units:[{n:'ml',g:1}]});padClose()});await settle();
    await ev(()=>document.getElementById('pf_q').dispatchEvent(new MouseEvent('click',{bubbles:true})));await settle();
    eq(await ev(()=>!!document.getElementById('kpad')),true);
  });
  await t('no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});
  console.log('\n'+pass+' passed, '+fail+' failed');
  await P.close();process.exit(fail?1:0);
})();
