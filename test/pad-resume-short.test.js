/* OVERHUMAN — the number pad in the middle of the screen, and a sheet that never showed, after returning to the app

   Ivan, 26 Dec, a recording on an iPhone, jumping between Instagram and a live workout: «Є такий баг / лаг, коли сидиш в
   кількох екранах». A tap on the reps drew the pad half-way up the screen, with the workout going on under it; a tap on
   the effort key drew only a blur, no sheet.

   iOS keeps the home-screen app's window short (by a keyboard) for a while after a return. The recording shows two things
   Chromium does not do by itself: a fixed layer is CUT OFF at the short window's bottom edge (the pad slides in from under
   that line), and the page is drawn below it, down to the screen's. So what is seen here is worked out that way: a layer
   that is fixed, or stands in a fixed one, ends at the window's edge at the latest; one in the page ends where it is.

   On SE and 13, as a home-screen app, in a live workout scrolled down:
     1. the pad is seen whole, on the bottom edge of the screen, and the typed field above it;
     2. the effort sheet is seen whole, on the bottom edge;
     3. the page does not grow as it is scrolled to its end with them in it;
     4. the height given back: they are fixed layers again, on the same edge;
     5. the tab bar and the workout bar stand still while the page scrolls (Ivan, 27 Dec, a recording: «Меню зараз тріпає»:
        moved after the scroll by script, they shook);
     6. a drag of the page puts the pad away at once, so it never shakes with the page.

     node test/pad-resume-short.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}
const DEVICES=[['SE',375,667,260],['13',390,844,336]];

/* Where a thing is, and how much of its height a person sees. */
const SEEN=sel=>{document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}});
  const e=document.querySelector(sel);if(!e)return null;
  const r=e.getBoundingClientRect();let fixed=false;
  for(let p=e;p&&p!==document.documentElement;p=p.parentElement)if(getComputedStyle(p).position==='fixed')fixed=true;
  const low=fixed?innerHeight:screen.height;
  return{top:Math.round(r.top),bottom:Math.round(r.bottom),h:Math.round(r.height),seen:Math.round(Math.max(0,Math.min(r.bottom,low)-Math.max(0,r.top))),fixed,win:innerHeight}};
const whole=(s,h)=>s&&s.h>0&&s.seen===s.h&&Math.abs(s.bottom-h)<=1;

async function shortReturn(pg,w,h,kbd){
  await pg.evaluate(()=>{const f=document.createElement('input');f.id='probe-kbfield';f.type='text';f.setAttribute('aria-label','probe');
    f.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:0';document.body.appendChild(f);f.focus({preventScroll:true})});
  await pg.setViewportSize({width:w,height:h-kbd});await pg.waitForTimeout(150);
  if(!await pg.evaluate(()=>document.documentElement.classList.contains('kb')))throw new Error('ASSUMPTION BROKEN: the keyboard did not register');
  await pg.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});
    document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('pagehide'));
    const f=document.getElementById('probe-kbfield');f.blur();f.remove();
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});
    window.dispatchEvent(new Event('pageshow'));document.dispatchEvent(new Event('visibilitychange'))});
  await pg.waitForTimeout(500);
}

(async()=>{
  for(const [dev,w,h,kbd] of DEVICES){
    const P=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:w,height:h},isMobile:true,hasTouch:true}});
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page;
    await pg.evaluate(([w,h])=>{Object.defineProperty(navigator,'standalone',{configurable:true,value:true});
      Object.defineProperty(screen,'width',{configurable:true,get:()=>w});Object.defineProperty(screen,'height',{configurable:true,get:()=>h})},[w,h]);
    await pg.evaluate(async()=>{const m=ST.mesos.find(x=>x.active)||ST.mesos[0];beginDay(m,0,mesoWeek(m));await new Promise(r=>setTimeout(r,300))});
    await pg.waitForSelector('[data-padgroup="log"]');
    await shortReturn(pg,w,h,kbd);
    await pg.evaluate(()=>window.scrollTo(0,300));await pg.waitForTimeout(100);

    const FIELD='[data-padgroup="log"][data-step="1"]';
    await pg.evaluate(s=>{const f=[...document.querySelectorAll(s)].find(x=>x.getBoundingClientRect().top>150);f.id=f.id||'probe-reps';window.__f='#'+CSS.escape(f.id);f.focus({preventScroll:true});padOpen(f)},FIELD);
    await pg.waitForTimeout(600);
    const pad=await pg.evaluate(SEEN,'#kpad'),f=await pg.evaluate(SEEN,await pg.evaluate(()=>window.__f));
    await t(dev+': the window still short, the number pad is seen whole on the bottom edge of the screen',async()=>ok(whole(pad,h),JSON.stringify(pad)));
    await t(dev+': the field typed into is above the pad',async()=>ok(f.top>0&&f.bottom<=pad.top,JSON.stringify({f,pad})));
    const grown=await pg.evaluate(async()=>{const a=[];for(let i=0;i<6;i++){window.scrollTo(0,1e6);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));a.push(document.documentElement.scrollHeight)}return a});
    await t(dev+': the page scrolled to its end does not grow',async()=>ok(new Set(grown).size===1,grown.join(', ')));

    const drag=await pg.evaluate(()=>{window.scrollTo(0,300);const m=document.querySelector('.setrow'),T=y=>new Touch({identifier:1,target:m,clientX:100,clientY:y});
      m.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[T(200)]}));m.dispatchEvent(new TouchEvent('touchmove',{bubbles:true,touches:[T(180)]}));
      return!!document.getElementById('kpad')});
    await t(dev+': the window still short, a drag of the page puts the pad away at once',async()=>ok(!drag,'the pad is still there'));
    await pg.evaluate(()=>{window.scrollTo(0,300);padClose();rirSet(0,0)});await pg.waitForTimeout(600);
    const sh=await pg.evaluate(SEEN,'#scrim .sheet');
    await t(dev+': the window still short, the effort sheet is seen whole on the bottom edge of the screen',async()=>ok(whole(sh,h),JSON.stringify(sh)));
    await pg.setViewportSize({width:w,height:h});await pg.waitForTimeout(200);
    const sh2=await pg.evaluate(SEEN,'#scrim .sheet');
    await t(dev+': the height given back, the sheet is a fixed layer again on the same edge',async()=>ok(whole(sh2,h)&&sh2.fixed,JSON.stringify(sh2)));

    await pg.evaluate(()=>{closeSheet();NAV=[];TAB='me';render()});await pg.waitForTimeout(200);
    await shortReturn(pg,w,h,kbd);
    /* iOS draws the scrolled page before any script runs. What a person sees in between is the layout right after the
       scroll, read here in the same turn: a bar that waits for a script to follow has gone with the page. */
    await pg.evaluate(()=>window.scrollTo(0,0));await pg.waitForTimeout(100);
    const shake=await pg.evaluate(()=>['#tabbar','#wkbar'].map(s=>{const e=document.querySelector(s),a=e.getBoundingClientRect().top;
      window.scrollBy(0,120);const b=e.getBoundingClientRect().top;window.scrollTo(0,0);return{s,moved:Math.round(b-a),scrolled:document.documentElement.scrollHeight>innerHeight+120}}));
    await t(dev+': the window still short, the tab bar and the workout bar do not move with a scroll',async()=>
      ok(shake.every(x=>x.scrolled&&x.moved===0),JSON.stringify(shake)));
    await pg.setViewportSize({width:w,height:h});await pg.waitForTimeout(200);
    const end=await pg.evaluate(SEEN,'#tabbar');
    await t(dev+': the height given back, the tab bar is a fixed layer on the edge',async()=>ok(whole(end,h)&&end.fixed,JSON.stringify(end)));
    await t(dev+': no page errors',async()=>ok(!P.errors.length,P.errors.join(' | ')));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
