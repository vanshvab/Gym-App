/* OVERHUMAN — a vertical swipe that starts on the food diary scrolls the page

   What Ivan reported: on the phone the diary "does not scroll". A swipe that
   begins on a diary element must move the page, whatever it lands on: the
   folded range of empty hours, the + of an empty hour, the hour column, the
   rail, a logged item (which also answers a horizontal swipe with delete),
   or the "add more" line under an hour's card.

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
  await t('empty day: the folded range scrolls the page',()=>both('.tlfold'));
  await t('empty day: the + of an empty hour scrolls the page',()=>both('.tlempty'));
  await t('empty day: the hour column scrolls the page',()=>both('.tlt'));
  await t('empty day: the rail scrolls the page',()=>both('.tlrail'));

  await show(`const per=offFood(${JSON.stringify(prod)}).per;
    addFood({date:today(),t:8*60,name:'A',g:120,per});
    addFood({date:today(),t:8*60+5,name:'B',g:60,per});
    addFood({date:today(),t:13*60,name:'C',g:200,per});save()`);
  await room();
  await t('day with food: a logged item scrolls the page',()=>both('.tlitem'));
  await t('day with food: the card scrolls the page',()=>both('.tlcard'));
  await t('day with food: "add more" scrolls the page',()=>both('.tlmore'));
  await t('day with food: the folded range scrolls the page',()=>both('.tlfold'));

  /* What Ivan saw: the folded "00:00 – 21:00" could not be got into. One tap
     on a fold must open every hour it stands for — a real tap, through the
     touch layer. Expected, counted from the clock (19:30) and the food above
     (08:00 and 13:00): before the tap the empty day reads 00–07 folded, 08,
     09–12 folded, 13, 14–18 folded, 19 (now), 20–23 folded. */
  /* One meal in the day here, and it has food: an empty meal stands on the hours at its own time and parts the
     folds (food-diary-strip.test.js); what is counted below is the folds alone. */
  await pg.evaluate(()=>{window.__df=dayFor;dayFor=function(){return Object.assign({},__df.apply(this,arguments),{meals:[480]})}});
  await show(`FOPEN={};window.OFF13=${JSON.stringify(prod)}`);
  await room();
  /* The swipes above leave the page coasting; a tap during that coast only
     stops it (as on a phone) and is not a click. Let it settle. */
  await pg.waitForTimeout(1000);
  await t('one tap on a fold opens all of its hours',async()=>{
    const r=await pg.evaluate(()=>{const b=document.querySelector('.tlfold');b.scrollIntoView({block:'center'});
      const q=b.getBoundingClientRect();return{x:q.left+q.width/2,y:q.top+q.height/2,n:document.querySelectorAll('.tlfold').length}});
    if(r.n!==4)throw new Error('expected 4 folds before the tap, got '+r.n);
    await pg.waitForTimeout(150);
    await pg.touchscreen.tap(r.x,r.y);
    await pg.waitForTimeout(300);
    const after=await pg.evaluate(()=>({n:document.querySelectorAll('.tlfold').length,rows:document.querySelectorAll('.tl .tlr').length}));
    /* 00–07 open: 8 hour rows, then 08, the fold 09–12, 13, the fold 14–18,
       19, the fold 20–23 = 8+1+1+1+1+1+1 = 14 rows, 3 folds. */
    if(after.n!==3||after.rows!==14)throw new Error('after the tap: '+after.n+' folds, '+after.rows+' rows; expected 3 and 14');
  });
  /* Hours a person opened stay open when the food around them goes: open
     14–18, then delete the 13:00 entry. Expected: 09–13 folds again (five
     empty hours in a row), 14–18 stay as five open rows. */
  await t('an opened stretch stays open when the food before it is deleted',async()=>{
    await pg.evaluate(()=>{FOPEN={};for(let i=14;i<=18;i++)FOPEN[i]=1;
      foodState().log.filter(x=>x.date===today()&&x.t===13*60).forEach(x=>rmFood(x.id));render()});
    await pg.waitForTimeout(200);
    const r=await pg.evaluate(()=>[...document.querySelectorAll('.tl .tlr')].map(e=>e.classList.contains('gap')?'F':'R'));
    /* 00–07 F, 08 R, 09–13 F, 14–18 RRRRR, 19 R, 20–23 F */
    if(r.join('')!=='FRFRRRRRRF')throw new Error('rows read '+r.join(''));
    await pg.evaluate(()=>{const per=offFood(OFF13).per;addFood({date:today(),t:13*60,name:'C',g:200,per});FOPEN={};render()});
  });
  await t('every fold tapped: the whole day is open, 24 hours',async()=>{
    for(let k=0;k<6;k++){const r=await pg.evaluate(()=>{const b=document.querySelector('.tlfold');if(!b)return null;b.scrollIntoView({block:'center'});
      const q=b.getBoundingClientRect();return{x:q.left+q.width/2,y:q.top+q.height/2}});
      if(!r)break; await pg.waitForTimeout(100); await pg.touchscreen.tap(r.x,r.y); await pg.waitForTimeout(250)}
    const after=await pg.evaluate(()=>({n:document.querySelectorAll('.tlfold').length,rows:document.querySelectorAll('.tl .tlr').length}));
    if(after.n||after.rows!==24)throw new Error(after.n+' folds, '+after.rows+' rows');
    await pg.evaluate(()=>{dayFor=__df});
  });
  await room();
  await t('opened day: the + of an empty hour scrolls the page',()=>both('.tlempty'));
  /* The meal cards are the other view of the same diary (Ivan, 7 Dec):
     entries there are held to drag too, and a swipe must still scroll. */
  await show(`ST.food.view='meals';save()`);
  await room();
  await t('meal view: a logged item scrolls the page',()=>both('.fmeal .tlitem'));
  await t('meal view: the meal card scrolls the page',()=>both('.fmeal'));
  await pg.evaluate(()=>{ST.food.view='hours';save()});
  await t('no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});

  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exitCode=1;
})();
