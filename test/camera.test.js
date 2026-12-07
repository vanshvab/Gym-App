/* OVERHUMAN — the camera is off whenever its screen is not on top

   What Ivan saw: minutes after closing the scanner, on other tabs, the
   Dynamic Island still showed the red camera and the green dot. A camera left
   running is a privacy fault, not a cosmetic one.

   getUserMedia is replaced by one that hands out REAL MediaStreams (a canvas's
   captureStream, so <video>.srcObject accepts them and track.stop() is the
   real thing), records every track it ever gave out, and can answer late.
   After every way of leaving a camera — the sheet's ×, another sheet, another
   tab, Back, the app going to the background, the page being hidden — the
   number of live tracks must be 0. Starting twice must never leave two. An
   answer that arrives after the person left is stopped at once.

     node test/camera.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

const FAKE=`(()=>{
  window.__tracks=[];window.__gumDelay=0;window.__gumCalls=0;
  const c=document.createElement('canvas');c.width=64;c.height=48;
  navigator.mediaDevices.getUserMedia=function(){
    window.__gumCalls++;
    return new Promise(ok=>setTimeout(()=>{
      const s=c.captureStream(5); s.getTracks().forEach(tr=>window.__tracks.push(tr)); ok(s);
    },window.__gumDelay));
  };
  window.__live=()=>window.__tracks.filter(tr=>tr.readyState==='live').length;
})()`;

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844}}})}catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, v=e=>P.value(e), wait=ms=>pg.waitForTimeout(ms);
  await pg.evaluate(FAKE);
  const live=()=>v('__live()');
  const home=async()=>{await pg.evaluate(()=>{try{closeSheet()}catch(e){};NAV=[];TAB='food';render()});await wait(100)};
  const scanner=async(mode)=>{await pg.evaluate(m=>scanSheet(m),mode||'barcode');await wait(150)};
  const hide=async(hidden)=>pg.evaluate(h=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});
    Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});document.dispatchEvent(new Event('visibilitychange'))},hidden);

  await t('the scanner opens one camera',async()=>{await home();await scanner();eq(await live(),1)});
  await t('closing the scanner (the close button VoiceOver reads) turns the camera off',async()=>{
    await pg.evaluate(()=>document.querySelector('#scrim .sheetclose').click());await wait(100);eq(await live(),0);
  });
  await t('swiping the sheet down (closeSheet) turns it off',async()=>{await scanner();await pg.evaluate(()=>closeSheet());await wait(100);eq(await live(),0)});
  await t('opening another sheet over it ("enter the code") turns it off',async()=>{await scanner();await pg.evaluate(()=>codeSheet());await wait(100);eq(await live(),0)});
  await t('switching to another tab turns it off',async()=>{await scanner();await pg.evaluate(()=>setTab('progress'));await wait(100);eq(await live(),0)});
  await t('going to another screen (go) turns it off',async()=>{await home();await scanner();await pg.evaluate(()=>{closeSheet();go('foodSearch')});await wait(100);eq(await live(),0)});
  await t('the app going to the background turns it off, and coming back with the scanner still open turns it on again',async()=>{
    await home();await scanner();await hide(true);await wait(100);eq(await live(),0,'hidden');
    await hide(false);await wait(250);eq(await live(),1,'back, the scanner is still there');
    await pg.evaluate(()=>closeSheet());await wait(100);eq(await live(),0);
  });
  await t('pagehide turns it off',async()=>{await scanner();await pg.evaluate(()=>window.dispatchEvent(new Event('pagehide')));await wait(100);eq(await live(),0);await pg.evaluate(()=>closeSheet())});
  await t('starting twice never leaves two cameras',async()=>{
    await home();await pg.evaluate(()=>{scanSheet('barcode');scanSheet('barcode');startScan()});await wait(250);
    eq(await live(),1);await pg.evaluate(()=>closeSheet());await wait(100);eq(await live(),0);
  });
  await t('a slow camera that answers after the sheet was closed is stopped at once',async()=>{
    await home();await pg.evaluate(()=>{window.__gumDelay=600});await scanner();
    await pg.evaluate(()=>closeSheet());await wait(900);eq(await live(),0);
    await pg.evaluate(()=>{window.__gumDelay=0});
  });
  await t('label mode keeps the one camera, and taking the shot turns it off',async()=>{
    await home();await scanner('barcode');await pg.evaluate(()=>scanMode('label'));await wait(100);eq(await live(),1);
    await pg.evaluate(()=>{const vd=document.getElementById('scanvideo');Object.defineProperty(vd,'videoWidth',{get:()=>64});Object.defineProperty(vd,'videoHeight',{get:()=>48});
      window.readLabel=function(){};labelShot()});await wait(150);eq(await live(),0);
  });
  await t('the body photo camera: on on its screen, off on Back, flipping never leaves two, off in the background',async()=>{
    await home();await pg.evaluate(()=>{go('bpCam')});await wait(300);eq(await live(),1,'on');
    await pg.evaluate(()=>bpCamFlip());await wait(300);eq(await live(),1,'flipped: still one');
    await hide(true);await wait(100);eq(await live(),0,'hidden');await hide(false);await wait(300);
    await pg.evaluate(()=>{NAV.pop();render()});await wait(150);eq(await live(),0,'Back');
  });
  await t('no page errors',async()=>eq(P.errors,[]));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
