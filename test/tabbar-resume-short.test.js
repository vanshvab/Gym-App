/* OVERHUMAN — the tab bar hung in the middle of the screen after returning to the app

   What Ivan saw (21 Dec, iPhone, home-screen app, dark, English, the Competition screen):
   «Часом коли заходжу в апку меню зависає» — the tab bar drawn about 45 % down the screen, over
   the Workouts / Streak / Usual week tiles, no field focused, no keyboard; «А потім падає» —
   after a moment it dropped to the bottom edge by itself.

   The home-screen app shrinks its WINDOW with the keyboard (not only visualViewport, as Safari
   does). Brought back after a keyboard, iOS hands the page that short window for a while: no
   field has the focus, the kit rightly says "no keyboard" and shows the tab bar — on the short
   window's bottom edge, where the keyboard's top was. Then iOS gives the height back and the
   bar falls. Checked here on SE / 13 / Pro Max:
     1. the keyboard up in the home-screen app (a field focused, the window shrunk), the page
        hidden while it is up, the field blurred with no resize, the page shown again with the
        window still short: the bar is on the screen's bottom edge from the first read after
        pageshow, not the window's;
     2. iOS gives the height back: the bar is on the bottom edge, moved by nothing (no double
        correction);
     3. the same with the page scrolled down, and on a fresh launch into a short window;
     4. Safari in a tab (not a home-screen app): a short window is the real window, nothing moves.
   Red on the old code at step 1 (bar bottom at the short window's edge, ~45 % up the screen).

     node test/tabbar-resume-short.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}

const DEVICES=[['SE',375,667,260],['13',390,844,336],['Pro Max',430,932,346]];

/* Where the bar is drawn (its slide finished), and the screen's bottom. */
const READ=()=>{const b=document.getElementById('tabbar');
  document.getAnimations().forEach(x=>{const g=x.effect&&x.effect.target;if(g&&g.id==='tabbar')x.finish()});
  const cs=getComputedStyle(b),r=b.getBoundingClientRect();
  return{shown:cs.display!=='none'&&cs.visibility!=='hidden',bottom:Math.round(r.bottom),win:innerHeight,screen:screen.height,
    kb:document.documentElement.classList.contains('kb'),lag:getComputedStyle(document.documentElement).getPropertyValue('--tblag').trim()}};
const HOMESCREEN=()=>{Object.defineProperty(navigator,'standalone',{configurable:true,value:true})};
/* The screen is the device's whatever the window does (Chromium would make it follow the viewport). */
const SCREEN=([w,h])=>{Object.defineProperty(screen,'width',{configurable:true,get:()=>w});Object.defineProperty(screen,'height',{configurable:true,get:()=>h})};
/* The page hidden and shown the way iOS does it: document.hidden flips, the events fire. */
const HIDE=()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});
  Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});
  document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('pagehide'))};
/* Read off the layout, without the bar's slide; while the bar belongs to the page (kit.js lagPlace) its place is the
   page's, so the scroll comes off.
   The first read is taken inside the pageshow handler's turn, before a frame is drawn. */
const SHOW=()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});
  Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'visible'});
  window.dispatchEvent(new Event('pageshow'));document.dispatchEvent(new Event('visibilitychange'));
  const b=document.getElementById('tabbar'),cs=getComputedStyle(b);
  return{shown:cs.display!=='none'&&cs.visibility!=='hidden',bottom:Math.round(b.offsetTop+b.offsetHeight+(parseFloat(cs.translate.split(' ')[1])||0)-(cs.position==='absolute'?scrollY:0))}};

(async()=>{
  for(const [dev,w,h,kbd] of DEVICES){
    let P;
    try{P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:w,height:h},screen:{width:w,height:h},isMobile:true,hasTouch:true}})}
    catch(e){console.log('boot failed: '+e.message)}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page;
    await pg.evaluate(HOMESCREEN);await pg.evaluate(SCREEN,[w,h]);
    await P.screen("NAV=[];TAB='me'",'#view');
    await t(dev+': the screen is the device\'s and the bar is on its bottom edge',async()=>{
      const s=await pg.evaluate(READ);
      ok(s.screen===h,'screen.height '+s.screen+', expected '+h+' (the probe did not set the screen)');
      ok(s.shown&&s.bottom===h,'bar bottom '+s.bottom+' of '+h);
    });
    for(const scrolled of [false,true]){
      const at=dev+(scrolled?' (scrolled)':'');
      await pg.evaluate(s=>window.scrollTo(0,s?400:0),scrolled);
      /* The keyboard in the home-screen app: a field focused, then the window itself shrinks. */
      await pg.evaluate(()=>{const f=document.createElement('input');f.id='probe-kbfield';f.type='text';f.setAttribute('aria-label','probe');
        f.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:0';document.body.appendChild(f);f.focus({preventScroll:true})});
      await pg.setViewportSize({width:w,height:h-kbd});
      await pg.waitForTimeout(150);
      await t(at+': the keyboard registers in the home-screen app (window shrunk)',async()=>{
        const s=await pg.evaluate(READ);ok(s.kb&&!s.shown,'kb '+s.kb+', bar shown '+s.shown);
      });
      /* Hidden with it up; iOS takes the focus away with no resize; shown again, the window still short. */
      await pg.evaluate(HIDE);
      await pg.evaluate(()=>{const f=document.getElementById('probe-kbfield');f.blur();f.remove()});
      const first=await pg.evaluate(SHOW);
      await t(at+': back in the app with the window still short, the bar is on the screen\'s bottom edge from the first frame',async()=>{
        ok(!first.shown||first.bottom===h,'first frame: bar drawn at '+first.bottom+' of a '+h+' px screen (window '+(h-kbd)+')');
      });
      await pg.waitForTimeout(300);
      await t(at+': a moment later, still short, the bar has not floated up',async()=>{
        const s=await pg.evaluate(READ);
        ok(!s.kb,'still in keyboard state with nothing focused');
        ok(s.shown&&s.bottom===h,'bar shown '+s.shown+' at '+s.bottom+' of '+h+' (window '+s.win+', --tblag '+s.lag+')');
      });
      /* iOS gives the height back. */
      await pg.setViewportSize({width:w,height:h});
      await pg.waitForTimeout(150);
      await t(at+': the height given back, the bar is on the bottom edge and nothing is moving it',async()=>{
        const s=await pg.evaluate(READ);
        ok(s.shown&&s.bottom===h,'bar at '+s.bottom+' of '+h+' (--tblag '+s.lag+')');
        ok(s.lag==='0px'||s.lag==='','--tblag '+s.lag);
      });
    }
    await t(dev+': no page errors',async()=>ok(!P.errors.length,P.errors.join(' | ')));
    await P.close();
  }
  /* A fresh launch into a short window, and Safari in a tab. */
  for(const home of [true,false]){
    const [dev,w,h,kbd]=DEVICES[1];
    const P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:w,height:h-kbd},screen:{width:w,height:h},isMobile:true,hasTouch:true}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page;
    if(home)await pg.evaluate(HOMESCREEN);
    await pg.evaluate(SCREEN,[w,h]);
    await P.screen("NAV=[];TAB='me'",'#view');
    await pg.evaluate(()=>{window.dispatchEvent(new Event('pageshow'))});
    await pg.waitForTimeout(200);
    if(home)await t(dev+': launched into a short window, the bar is on the screen\'s bottom edge',async()=>{
      const s=await pg.evaluate(READ);ok(s.shown&&s.bottom===h,'bar at '+s.bottom+' of '+h+' (window '+s.win+')');
    });
    else await t(dev+': Safari in a tab, a short window is the real one: the bar stays on the window\'s edge',async()=>{
      const s=await pg.evaluate(READ);ok(s.shown&&s.bottom===s.win,'bar at '+s.bottom+' of window '+s.win);
    });
    await t(dev+(home?' launch':' tab')+': no page errors',async()=>ok(!P.errors.length,P.errors.join(' | ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
