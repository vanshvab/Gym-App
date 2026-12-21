/* OVERHUMAN — the Health Today strip stays where it was swiped, and swiping it costs no layout
   (P0, Ivan, 12 Dec 12:17, iPhone recording, English: he swiped to "Check-in" and within a second
   the strip was back at its first card, three times in 18 s; and it stuttered while he swiped).
   Brief: docs/team/p0/today-strip.md (Definition of Done: "the strip keeps its scroll across every
   redraw (sync, background render, timers, theme/lang change)"; "no layout or style work per scroll
   frame … at 4× CPU on iPhone 13 profile").

   The redraws nobody tapped for (the sync, renderBg, a timer) are held in day-strip-weight.test.js
   and background-steady.test.js. Held here, through the running app (test/probe.js), new design,
   English and Ukrainian, iPhone SE / 13 / Pro Max:
   1. the theme changed in Settings and the language changed in Settings each redraw the screen
      whole (render), and the strip still shows the tile it was swiped to;
   2. a real finger swipe across the strip (Chrome's touch input, CPU slowed 4×) moves it and costs
      no layout and no style recalculation while the finger moves — nothing in the page works per
      scroll frame — and lifts no tile.

     node test/today-strip-steady.test.js                                                      */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
function t(name,c,why){if(c){pass++;console.log('PASS '+name)}else{fail++;console.log('FAIL '+name+(why?': '+why:''))}}

const HOME="ST.settings.newDesign=true;if(typeof SHEET!=='undefined'&&SHEET)closeSheet();NAV=[];TAB='health';render();window.scrollTo(0,0);";
/* The tile whose left edge stands at the strip's left edge (the one in view first). */
const SEEN="(function(){const s=document.getElementById('hdaystrip'),b=s.getBoundingClientRect();"+
  "const c=[...s.querySelectorAll('.ht-tile')].find(x=>{const r=x.getBoundingClientRect();return r.left>=b.left-1&&r.right>b.left+20});return c?c.dataset.k:null})()";

(async()=>{
  for(const lang of ['en','uk'])for(const vw of [[375,667],[390,844],[430,932]]){
    const L=lang+' '+vw[0]+': ';
    let P=null;
    try{P=await boot({lang,seed:'lifter',page:{viewport:{width:vw[0],height:vw[1]},isMobile:true,hasTouch:true}})}catch(e){console.log('boot failed: '+e.message)}
    if(!P){fail++;console.log('FAIL '+L+'no browser');continue}
    const pg=P.page;
    try{
      await pg.evaluate(new Function(HOME));await P.settled();
      const n=await pg.evaluate(()=>{const s=document.getElementById('hdaystrip');return s?s.querySelectorAll('.ht-tile').length:0});
      must(n>=4,'the Today strip has '+n+' tiles on Health — nothing about its scroll is measured');

      /* 1. theme and language, changed the way Settings changes them */
      for(const [what,js,back] of [
        ['the theme changed to light','setTheme("light")','setTheme("dark")'],
        ['the theme changed to dark','setTheme("dark")','setTheme("light")'],
        ['the language changed','setLang("'+(lang==='en'?'uk':'en')+'")','setLang("'+lang+'")']]){
        const r=await pg.evaluate(async function(a){
          const s=()=>document.getElementById('hdaystrip'), tiles=()=>[...s().querySelectorAll('.ht-tile')];
          const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          const seen=new Function('return '+a.seen);
          const out=[];
          for(const i of [3,2]){
            s().scrollTo({left:tiles()[i].offsetLeft-tiles()[0].offsetLeft,behavior:'instant'});await frame();
            const before=seen();
            new Function(a.js)();if(typeof closeSheet==='function'&&typeof SHEET!=='undefined'&&SHEET)closeSheet();
            await frame();await new Promise(r=>setTimeout(r,400));
            const after=seen();
            out.push({before:before,after:after,x:Math.round(s().scrollLeft)});
            new Function(a.back)();await frame();
          }
          return out;
        },{js,back,seen:SEEN});
        t(L+'after '+what+' the strip shows the tile it was swiped to ('+r.map(o=>o.before+' → '+o.after).join(', ')+')',
          r.every(o=>o.before&&o.after===o.before),JSON.stringify(r));
      }

      /* 2. a finger swipe at 4× CPU */
      await pg.evaluate(new Function(HOME));await P.settled();
      const cdp=await pg.context().newCDPSession(pg);
      await cdp.send('Performance.enable');
      const y=await pg.evaluate(()=>{const s=document.getElementById('hdaystrip');s.scrollLeft=0;const b=s.getBoundingClientRect();return b.top+b.height/2});
      must(y>0&&y<vw[1],'the strip is not on screen (y '+y+')');
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
      await pg.waitForTimeout(300);
      const m=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
      const touch=(type,pt)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[{x:pt.x,y:pt.y}]:[]});
      const x0=vw[0]-40, a=await m();
      await touch('touchStart',{x:x0,y});
      for(let i=1;i<=20;i++)await touch('touchMove',{x:x0-i*12,y});
      const b=await m();
      await touch('touchEnd');
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
      await pg.waitForTimeout(900);
      const end=await pg.evaluate(()=>({x:Math.round(document.getElementById('hdaystrip').scrollLeft),lift:!!document.querySelector('.ht-lift'),order:ST.settings.todayOrder||null}));
      const lay=b.LayoutCount-a.LayoutCount, sty=b.RecalcStyleCount-a.RecalcStyleCount;
      t(L+'a finger swipe at 4× CPU moves the strip ('+end.x+' px) and lifts no tile',end.x>20&&!end.lift&&!end.order,JSON.stringify(end));
      t(L+'while the finger moves: no layout ('+lay+') and no style recalculation ('+sty+')',lay===0&&sty===0);
      t(L+'no page errors',P.clean(),P.errors.slice(0,3).join(' | '));
    }catch(e){fail++;console.log('FAIL '+L+e.message)}
    finally{await P.close()}
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
