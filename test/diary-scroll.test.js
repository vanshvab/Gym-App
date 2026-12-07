/* OVERHUMAN — a vertical swipe that starts on the food diary scrolls the page

   What Ivan reported: on the phone the diary "does not scroll". A swipe that
   begins on a diary element must move the page, whatever it lands on: a
   meal's card or heading, a logged item (which also answers a horizontal
   swipe with delete and a hold with a drag), the "add more" line, or the
   buttons of the empty meals.

   Real touch input, not wheel and not scrollBy: the swipe is sent through the
   browser's input layer (CDP Input.dispatchTouchEvent), so every touchstart /
   touchmove / touchend listener in the app runs exactly as it does under a
   finger, and a preventDefault() or touch-action that steals the gesture
   stops the page from moving here too.

   Limit, stated: Playwright cannot drive native touch scrolling in WebKit
   (it has a tap and no touch move, and desktop WebKit does not scroll on
   touch), so this runs in Chromium's touch emulation. What it proves is that
   nothing in the app blocks the gesture; iOS's own momentum is not measured.

     node test/diary-scroll.test.js
*/
const {boot}=require('./probe.js');
const OFF=require('./fixtures/real/off-products.json');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}

/* A real product from the recorded Open Food Facts replies; what it is does
   not matter here, only that the hour gets a card. */
const prod=OFF['7622202249785'];

(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-06T19:30:00',
    page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:3}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
  const pg=P.page, cdp=await pg.context().newCDPSession(pg);
  const top=()=>pg.evaluate(()=>document.scrollingElement.scrollTop);
  const max=()=>pg.evaluate(()=>document.scrollingElement.scrollHeight-innerHeight);

  /* A finger: down, ten moves over ~160 ms, up. dy>0 moves the finger up,
     which scrolls the page down. */
  async function swipe(x,y,dy){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for(let i=1;i<=10;i++){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-dy*i/10}]});
      await pg.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await pg.waitForTimeout(350);
  }
  /* Bring the element to the middle of the screen with room to scroll both
     ways, then swipe from its centre each way. A direction that is already at
     the page's end is skipped, never counted as a pass. */
  async function both(sel){
    const n=await pg.evaluate(s=>document.querySelectorAll(s).length,sel);
    if(!n)throw new Error(sel+' is not on the screen — the scenario did not draw it');
    let moved=0;
    for(const dy of [180,-180]){
      await pg.evaluate(s=>document.querySelector(s).scrollIntoView({block:'center'}),sel);
      await pg.waitForTimeout(150);
      const b=await top(), m=await max();
      if(dy>0&&b>=m-1)continue;
      if(dy<0&&b<=1)continue;
      const p=await pg.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();
        return{x:Math.round(r.left+Math.min(r.width/2,60)),y:Math.round(r.top+r.height/2)}},sel);
      await swipe(p.x,p.y,dy);
      const a=await top();
      if(dy>0&&!(a>b))throw new Error(sel+': swipe up did not scroll ('+b+' -> '+a+')');
      if(dy<0&&!(a<b))throw new Error(sel+': swipe down did not scroll ('+b+' -> '+a+')');
      moved++;
    }
    if(!moved)throw new Error(sel+': the page had no room to scroll either way — the scenario proves nothing');
  }
  const show=async code=>{await pg.evaluate(code);await pg.evaluate(()=>{NAV=[];setTab('food');window.scrollTo(0,0)});await pg.waitForTimeout(300)};
  /* Room below the diary so that "already at the end" cannot hide a block. */
  const room=()=>pg.evaluate(()=>{const v=document.getElementById('view');v.style.paddingBottom='900px'});

  await show(`ST.food.log=(ST.food.log||[]).filter(x=>x.date!==today());save()`);
  await room();
  await t('empty day: a meal button scrolls the page',()=>both('.mempty .pill'));

  await show(`const per=offFood(${JSON.stringify(prod)}).per;
    addFood({date:today(),t:8*60,name:'A',g:120,per});
    addFood({date:today(),t:8*60+5,name:'B',g:60,per});
    addFood({date:today(),t:13*60,name:'C',g:200,per});save()`);
  await room();
  /* Ivan, 7 Dec: entries can be held and dragged between meals. A swipe that
     does not wait for the hold must still scroll the page. */
  await t('day with food: a logged item scrolls the page (the hold to drag does not take a swipe)',()=>both('.mcard .tlitem'));
  await t('day with food: the meal card scrolls the page',()=>both('.mcard'));
  await t('day with food: the meal heading scrolls the page',()=>both('.mhead'));
  await t('day with food: "add more" scrolls the page',()=>both('.mcard .tlmore'));
  await t('no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});

  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exitCode=1;
})();
