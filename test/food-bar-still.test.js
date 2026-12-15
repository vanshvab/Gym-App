/* OVERHUMAN — "it still shakes, and a big space at the bottom once scrolled down"

   Ivan, 14 Dec (8 s iPhone recording, English, light, no keyboard): «Досі
   дрижить, і великий простір знизу, коли доскролив вниз». On the food page the
   "100 g ⌄ | Add" bar stood on the bottom edge until the last 80 pt of the
   page; there it left the edge and rode up with the page (in one flick:
   759 → 682 pt in two frames), and at the end it stayed 80 pt up with an empty
   band under it. The band was the body's room for the tab bar
   (padding-bottom: tab height + home-indicator inset), which this screen hides
   (html:has(.k-bar .pfslim){--nav-h:0}); the bar is sticky, so at the end of
   the page it stands where the flow puts it — above that room. 80 pt is the
   capsule tab bar's 56 + max(8, 34 − 12) on an iPhone 13.

   What is held, through the running app (test/probe.js), the pad put away,
   iPhone SE / 13 / Pro Max, English and Ukrainian, Full composition open
   (the long page of the recording) and folded:
   1. the bar's bottom edge is the viewport's bottom edge in every frame of a
      finger flick to the end of the page and back, and at every scroll
      position in between, 7 px at a time;
   2. at the end of the page there is nothing under the bar: its bottom is
      the viewport's bottom, and the page ends there.
   Real Open Food Facts reply 7039010019811 (Grandiosa, a serving of 520 g).

     node test/food-bar-still.test.js
*/
const {boot,must}=require('./probe.js');
const RAW=require('./fixtures/real/off-products.json')['7039010019811'];
let pass=0,fail=0;
function t(n,c,why){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(why?': '+why:''))}}
const PHONES={'iPhone SE':{width:375,height:667},'iPhone 13':{width:390,height:844},'iPhone 15 Pro Max':{width:430,height:932}};

(async()=>{
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'lifter',clockRun:'2026-12-14T23:59:00',page:{viewport:PHONES['iPhone 13'],hasTouch:true,isMobile:true,deviceScaleFactor:2}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
    const cdp=await pg.context().newCDPSession(pg);
    for(const ph of Object.keys(PHONES))for(const open of [true,false]){
      await pg.setViewportSize(PHONES[ph]);
      await ev(r=>{ST.food.log=[];save();if(SHEET)closeSheet();NAV=[];setTab('food');render();
        FMEAL=null;FMEALT=null;FHOUR=null;openPortion(offFood(r))},RAW);
      await pg.waitForTimeout(300);await P.settled();
      await ev(o=>{padClose();const d=document.querySelector('details.pfnut');if(d.open!==o)d.open=o;window.scrollTo(0,0)},open);
      await pg.waitForTimeout(150);
      const tag=ph+', '+lang+', full composition '+(open?'open':'folded');
      const s=await ev(()=>({bar:!!document.querySelector('.k-bar .pfslim'),pad:!!document.getElementById('kpad'),
        tab:getComputedStyle(document.getElementById('tabbar')).display,
        nut:document.querySelector('details.pfnut').open,max:document.documentElement.scrollHeight-innerHeight}));
      must(s.bar&&!s.pad&&s.tab==='none'&&s.nut===open,'the food page, its slim bar, no pad, no tab bar, composition '+open+': '+JSON.stringify(s));
      /* folded on a tall phone the page can fit the screen once nothing is kept under the bar: then only 2. applies */
      if(s.max>40){

      /* 1a. a scroll gesture to the end and back (a wheel: a synthesized touch does not scroll this headless page), the bar measured every frame */
      await ev(()=>{window.__bb=[];const f=()=>{if(!window.__bb)return;const b=document.querySelector('.k-bar').getBoundingClientRect();
        __bb.push(+(innerHeight-b.bottom).toFixed(1));requestAnimationFrame(f)};requestAnimationFrame(f)});
      const left=()=>ev(()=>Math.round(document.documentElement.scrollHeight-innerHeight-scrollY));
      const flick=dy=>cdp.send('Input.synthesizeScrollGesture',{x:Math.round(PHONES[ph].width/2),y:Math.round(PHONES[ph].height*(dy<0?0.7:0.2)),
        yDistance:dy,speed:2400,gestureSourceType:'mouse'}).then(()=>pg.waitForTimeout(200));
      for(let i=0;i<6&&await left()>1;i++)await flick(-Math.round(PHONES[ph].height*0.45));
      const atEnd=await left();
      for(let i=0;i<6&&await ev(()=>scrollY)>1;i++)await flick(Math.round(PHONES[ph].height*0.45));
      const fl=await ev(()=>{const x=__bb;window.__bb=null;return x});
      must(atEnd<=1,'the flick reached the end of the page ('+atEnd+' px left)');
      const off=fl.filter(v=>Math.abs(v)>0.5);
      /* 1b. every scroll position, 7 px at a time */
      const steps=await ev(()=>{const out=[];const max=document.documentElement.scrollHeight-innerHeight;
        for(let y=0;y<=max+7;y+=7){window.scrollTo(0,y);const b=document.querySelector('.k-bar').getBoundingClientRect();
          const d=+(innerHeight-b.bottom).toFixed(1);if(Math.abs(d)>0.5)out.push(Math.round(scrollY)+':'+d)}return out});
      t(tag+': the Add bar on the food card stays still on the bottom edge while scrolling ('+fl.length+' frames of a flick and back, every 7 px)',
        !off.length&&!steps.length,
        'gap under the bar, px — flick frames: '+off.slice(0,12).join(',')+' ('+off.length+' of '+fl.length+'); scroll positions: '+steps.slice(0,8).join(' ')+' ('+steps.length+')');

      }else must(open===false,'Full composition open makes the page scroll ('+s.max+' px)');
      /* 2. the end of the page (a sub-pixel of rounding is not a band) */
      const e=await ev(()=>{window.scrollTo(0,1e7);const b=document.querySelector('.k-bar').getBoundingClientRect();
        return{under:+(innerHeight-b.bottom).toFixed(1),pageEndsAt:Math.round(document.documentElement.scrollHeight-scrollY-b.bottom)}});
      t(tag+': no empty band below the Add bar at the end of the page',Math.abs(e.under)<=0.5&&Math.abs(e.pageEndsAt)<=1,
        'band under the bar '+e.under+' px, page goes on '+e.pageEndsAt+' px past the bar');
    }
    if(!P.clean())t(lang+': no page errors',false,P.errors.join(' | '));
    await P.browser.close().catch(()=>{});
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log(e.stack||e);console.log('\n0 passed, 1 failed');process.exit(1)});
