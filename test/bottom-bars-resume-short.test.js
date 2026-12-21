/* OVERHUMAN — what stands on the bottom edge hung in the middle of the screen after returning to the app

   The sibling of tabbar-resume-short.test.js. Ivan, 21 Dec: «Часом коли заходжу в апку меню зависає»,
   «А потім падає» — the tab bar drawn mid-screen while iOS handed the home-screen app back its short
   (keyboard-sized) window, then dropping. #249 put the tab bar back on the screen's bottom edge; everything
   else that stands there hung the same way: the island (a toast) and the workout bar during a live
   workout, the food pick bar, and a screen's own bottom bar (whose screen kitFit sized to the short window).

   On SE and 13, as a home-screen app (navigator.standalone, the screen the device's), each one is
   measured at full height, then the app is brought back the iOS way — a field focused, the window
   shrunk by a keyboard, the page hidden, the field blurred with no resize, the page shown with the window
   still short — and measured again: it stands where it stood at full height. Then iOS gives the height
   back and it is still there (nothing corrected twice).
   Red on #249's code: every "window still short" step (each bar drawn by the short window's edge).
   And the island never covers what it stands on: the workout bar, the food pick bar, a screen's bottom
   bar. Red before the fix on 13: toastFit looked for '#wbar', the workout bar is '#wkbar', so the
   island sat on the workout bar during a live workout (found during #274).

     node test/bottom-bars-resume-short.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}

const DEVICES=[['SE',375,667,260],['13',390,844,336]];
const SCREEN=([w,h])=>{Object.defineProperty(navigator,'standalone',{configurable:true,value:true});
  Object.defineProperty(screen,'width',{configurable:true,get:()=>w});Object.defineProperty(screen,'height',{configurable:true,get:()=>h})};
/* Where each thing's bottom is drawn, its entrance finished. */
const BOTTOMS=sels=>{document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}});
  const o={};for(const s of sels){const e=document.querySelector(s);o[s]=e?Math.round(e.getBoundingClientRect().bottom):null}
  o.win=innerHeight;return o};
/* A view that ends with its content, so the bottom bar's place is the screen's, not the scroll's. */
async function shortReturn(pg,w,h,kbd){
  await pg.evaluate(()=>{const f=document.createElement('input');f.id='probe-kbfield';f.type='text';f.setAttribute('aria-label','probe');
    f.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:0';document.body.appendChild(f);f.focus({preventScroll:true})});
  await pg.setViewportSize({width:w,height:h-kbd});
  await pg.waitForTimeout(150);
  const kb=await pg.evaluate(()=>document.documentElement.classList.contains('kb'));
  if(!kb)throw new Error('ASSUMPTION BROKEN — the keyboard did not register in the home-screen app');
  await pg.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});
    document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('pagehide'));
    const f=document.getElementById('probe-kbfield');f.blur();f.remove();
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});
    window.dispatchEvent(new Event('pageshow'));document.dispatchEvent(new Event('visibilitychange'));
  });
  await pg.waitForTimeout(300);
}
/* The island over a bar: the island's bottom edge against the bar's top edge (null when either is missing). */
const OVER=sel=>{document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}});
  const i=document.getElementById('island'),b=document.querySelector(sel);if(!i||!b)return null;
  const ir=i.getBoundingClientRect(),br=b.getBoundingClientRect();
  return{island:Math.round(ir.bottom),bar:Math.round(br.top),win:innerHeight}};
const clear=o=>o&&o.island<=o.bar;
const near=(a,b)=>a!=null&&b!=null&&Math.abs(a-b)<=1;

(async()=>{
  for(const [dev,w,h,kbd] of DEVICES){
    const P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:w,height:h},isMobile:true,hasTouch:true}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page;
    await pg.evaluate(SCREEN,[w,h]);

    /* 1. A live workout, seen from the Me tab: the workout bar, and the island over it. */
    await pg.evaluate(async()=>{const m=ST.mesos.find(x=>x.active)||ST.mesos[0];beginDay(m,0,mesoWeek(m));
      await new Promise(r=>setTimeout(r,200));NAV=[];TAB='me';render()});
    await P.screen("NAV=[];TAB='me'",'#wkbar');
    const SELS=['#wkbar','#island','#tabbar'];
    await pg.evaluate(()=>toast('Saved',{kind:'ok'}));
    const full=await pg.evaluate(BOTTOMS,SELS);
    await t(dev+': a live workout, full height: the workout bar, the island and the tab bar are drawn',async()=>{
      ok(full['#wkbar']&&full['#island']&&full['#tabbar']===h,JSON.stringify(full));
    });
    /* Seen during #274: toastFit looked for '#wbar', the bar is '#wkbar', so the island sat on it. */
    const wkOver=await pg.evaluate(OVER,'#wkbar');
    await t(dev+': the island does not cover the workout bar during a live workout',async()=>{
      ok(clear(wkOver),'island bottom '+(wkOver&&wkOver.island)+', workout bar top '+(wkOver&&wkOver.bar));
    });
    await shortReturn(pg,w,h,kbd);
    await pg.evaluate(()=>toast('Saved',{kind:'ok'}));
    const back=await pg.evaluate(BOTTOMS,SELS);
    await t(dev+': back in the app with the window still short, the workout bar stands where it stood',async()=>{
      ok(near(back['#wkbar'],full['#wkbar']),'workout bar at '+back['#wkbar']+', at full height '+full['#wkbar']+' (window '+back.win+')');
    });
    await t(dev+': back in the app with the window still short, the island stands where it stood',async()=>{
      ok(near(back['#island'],full['#island']),'island at '+back['#island']+', at full height '+full['#island']+' (window '+back.win+')');
    });
    await pg.setViewportSize({width:w,height:h});await pg.waitForTimeout(150);
    const again=await pg.evaluate(BOTTOMS,SELS);
    await t(dev+': the height given back, the workout bar and the island are where they were, nothing moved twice',async()=>{
      ok(near(again['#wkbar'],full['#wkbar'])&&near(again['#island'],full['#island'])&&again['#tabbar']===h,JSON.stringify({full,again}));
    });
    await pg.evaluate(()=>{const i=document.getElementById('island');if(i)i.remove();ST.draft=null;save();render()});

    /* 2. The food pick bar: one entry picked on the Food tab. */
    await P.screen("NAV=[];TAB='food';FSEL={probe:true};render()",'#fselbar');
    const fFull=await pg.evaluate(BOTTOMS,['#fselbar']);
    await shortReturn(pg,w,h,kbd);
    const fBack=await pg.evaluate(BOTTOMS,['#fselbar']);
    await t(dev+': back in the app with the window still short, the food pick bar stands where it stood',async()=>{
      ok(fFull['#fselbar']&&near(fBack['#fselbar'],fFull['#fselbar']),'pick bar at '+fBack['#fselbar']+', at full height '+fFull['#fselbar']+' (window '+fBack.win+')');
    });
    await pg.setViewportSize({width:w,height:h});await pg.waitForTimeout(150);
    const fAgain=await pg.evaluate(BOTTOMS,['#fselbar']);
    await t(dev+': the height given back, the food pick bar is where it was',async()=>{
      ok(near(fAgain['#fselbar'],fFull['#fselbar']),JSON.stringify({fFull,fAgain}));
    });
    await pg.evaluate(()=>toast('Saved',{kind:'ok'}));
    const fOver=await pg.evaluate(OVER,'#fselbar');
    await t(dev+': the island does not cover the food pick bar',async()=>{
      ok(clear(fOver),'island bottom '+(fOver&&fOver.island)+', pick bar top '+(fOver&&fOver.bar));
    });
    await pg.evaluate(()=>{const i=document.getElementById('island');if(i)i.remove();FSEL={};render()});

    /* 3. A screen with its own bottom bar (a plan folder): the bar, and the screen filling down to the screen's bottom. */
    await P.screen("NAV=[{screen:'planFolder',params:{}}];render();window.scrollTo(0,0)",'.k-screen.has-bar .k-bar');
    const KREAD=()=>{document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}});
      const b=document.querySelector('.k-screen.has-bar .k-bar'),k=document.querySelector('.k-screen.has-bar');
      return{bar:Math.round(b.getBoundingClientRect().bottom),screen:Math.round(k.getBoundingClientRect().bottom),win:innerHeight}};
    const kFull=await pg.evaluate(KREAD);
    await shortReturn(pg,w,h,kbd);
    await pg.evaluate(()=>window.scrollTo(0,0));
    const kBack=await pg.evaluate(KREAD);
    await t(dev+': back in the app with the window still short, a screen\'s bottom bar stands where it stood',async()=>{
      ok(near(kBack.bar,kFull.bar),'bottom bar at '+kBack.bar+', at full height '+kFull.bar+' (window '+kBack.win+')');
    });
    await t(dev+': back in the app with the window still short, the screen still fills down to the screen\'s bottom',async()=>{
      ok(kBack.screen>=kFull.screen-1,'screen ends at '+kBack.screen+', at full height '+kFull.screen+' (window '+kBack.win+')');
    });
    await pg.setViewportSize({width:w,height:h});await pg.waitForTimeout(150);
    const kAgain=await pg.evaluate(KREAD);
    await t(dev+': the height given back, the screen\'s bottom bar is where it was',async()=>{
      ok(near(kAgain.bar,kFull.bar),JSON.stringify({kFull,kAgain}));
    });
    await pg.evaluate(()=>toast('Saved',{kind:'ok'}));
    const kOver=await pg.evaluate(OVER,'.k-screen.has-bar .k-bar');
    await t(dev+': the island does not cover a screen\'s bottom bar',async()=>{
      ok(clear(kOver),'island bottom '+(kOver&&kOver.island)+', bottom bar top '+(kOver&&kOver.bar));
    });
    await t(dev+': no page errors',async()=>ok(!P.errors.length,P.errors.join(' | ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
