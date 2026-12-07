/* OVERHUMAN — the tab bar stays on the bottom edge when the app comes back

   What Ivan saw on his iPhone (7 Dec, home-screen app): after opening or
   closing the app the bottom menu "levitates" for a few seconds, standing in
   the middle of the screen over the measurements card. The bar was moved by
   script to where visualViewport said the bottom was; on return iOS reports a
   short viewport for a moment and no resize follows, so the translate stuck.

   Checked here the way iOS does it — the window keeps its height and only
   visualViewport changes — on SE / 13 / Pro Max, as a home-screen app:
     1. a short viewport on return (pageshow + visibilitychange): the bar is
        never drawn above the bottom edge (it may step aside, as with the
        keyboard, but never floats);
     2. the viewport back to full with NO resize event, only the app becoming
        visible again: the keyboard state is re-read, the bar is shown and on
        the bottom edge, and nothing is still lifted for a keyboard (--kbh 0);
     3. the keyboard going down with no resize event (focusout only): the same.
   Red on the old code: step 1 (bar translated 200 px up) and step 3 (the
   keyboard state never re-read).

     node test/tabbar-steady.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}

const DEVICES=[['SE',375,667],['13',390,844],['Pro Max',430,932]];
const SCREENS=[['me',"NAV=[];TAB='me'"],['train',"NAV=[];TAB='train'"]];

/* Where the bar is: shown or not, its bottom edge, and what is lifted. */
const READ=()=>{const b=document.getElementById('tabbar'),cs=getComputedStyle(b),r=b.getBoundingClientRect();
  return{shown:cs.display!=='none'&&cs.visibility!=='hidden',bottom:Math.round(r.bottom),h:innerHeight,transform:cs.transform,
    kb:document.documentElement.classList.contains('kb'),
    kbh:getComputedStyle(document.documentElement).getPropertyValue('--kbh').trim()}};
/* iOS's viewport, faked: the window keeps its height, only visualViewport
   shrinks, and the listeners on the real one are not told (no resize). */
const FAKE=px=>{if(!window.__realVV)window.__realVV=window.visualViewport;
  if(px>0)Object.defineProperty(window,'visualViewport',{configurable:true,value:{width:innerWidth,height:innerHeight-px,
    offsetTop:0,offsetLeft:0,pageTop:scrollY,pageLeft:0,scale:1,addEventListener(){},removeEventListener(){}}});
  else Object.defineProperty(window,'visualViewport',{configurable:true,value:window.__realVV})};

(async()=>{
  for(const [dev,w,h] of DEVICES){
    let P;
    try{P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:w,height:h},isMobile:true,hasTouch:true}})}
    catch(e){console.log('boot failed: '+e.message)}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page;
    /* A home-screen app: the old script acted only there. */
    await pg.evaluate(()=>{Object.defineProperty(navigator,'standalone',{configurable:true,value:true});
      const mm=window.matchMedia.bind(window);
      window.matchMedia=q=>/display-mode:\s*standalone/.test(q)?{matches:true,media:q,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}:mm(q)});
    for(const [name,go] of SCREENS){
      await P.screen(go,'#view');
      const at=dev+' '+name;
      await t(at+': before anything, the bar is on the bottom edge',async()=>{
        const s=await pg.evaluate(READ);
        ok(s.shown&&Math.abs(s.bottom-s.h)<=1,'bar bottom '+s.bottom+' of '+s.h);
      });
      await t(at+': coming back with a short viewport, the bar never floats above the bottom edge',async()=>{
        await pg.evaluate(FAKE,200);
        await pg.evaluate(()=>{window.dispatchEvent(new Event('pageshow'));document.dispatchEvent(new Event('visibilitychange'))});
        await pg.waitForTimeout(600);
        const s=await pg.evaluate(READ);
        ok(!s.shown||Math.abs(s.bottom-s.h)<=1,'bar drawn at '+s.bottom+' of '+s.h+' ('+s.transform+')');
      });
      await t(at+': the viewport back to full with no resize, only the app visible again: the bar is shown on the bottom edge, nothing lifted',async()=>{
        await pg.evaluate(FAKE,0);
        await pg.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
        await pg.waitForTimeout(600);
        const s=await pg.evaluate(READ);
        ok(!s.kb,'still in keyboard state');
        ok(s.kbh==='0px','--kbh '+s.kbh);
        ok(s.shown&&Math.abs(s.bottom-s.h)<=1,'bar shown '+s.shown+' at '+s.bottom+' of '+s.h);
      });
      await t(at+': the keyboard going down with no resize (focusout only): the bar comes back on the bottom edge',async()=>{
        await P.keyboard(300);
        ok((await pg.evaluate(READ)).kb,'the faked keyboard did not register (vvSync)');
        await pg.evaluate(FAKE,0);
        await pg.evaluate(()=>window.dispatchEvent(new Event('focusout')));
        await pg.waitForTimeout(600);
        const s=await pg.evaluate(READ);
        ok(!s.kb&&s.kbh==='0px','keyboard state kept: kb '+s.kb+', --kbh '+s.kbh);
        ok(s.shown&&Math.abs(s.bottom-s.h)<=1,'bar shown '+s.shown+' at '+s.bottom+' of '+s.h);
      });
    }
    await t(dev+': no page errors',async()=>ok(!P.errors.length,P.errors.join(' | ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
