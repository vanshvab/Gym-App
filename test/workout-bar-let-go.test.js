/* OVERHUMAN — "the workout bar stuck half off the screen"

   Ivan, 22 Dec (his iPhone, Statistics): the bar of the running workout stood 150 px to the right, its keys past the
   edge, and nothing brought it back. Two ways there: the app redrew itself (the sync) while the finger was dragging the
   bar, which took the pressed key off the page and the finger's later events with it; or the phone took the finger
   away without a word. Afterwards every new touch was ignored, for the old one never ended.

   Held: a redraw during a drag leaves the pressed key in place and the drag ends as usual; a drag that got no end is
   let go when the app is left, and by the next touch; the bar is then back inside the screen and draws what changed.

     node test/workout-bar-let-go.test.js                                                                         */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const t=async(n,f)=>{try{await f();pass++;console.log('  ok   '+n)}catch(e){fail++;console.log('  FAIL '+n+'\n       '+e.message)}};
(async function(){
  const p=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const pg=p.page, E=js=>pg.evaluate(js), wait=ms=>pg.waitForTimeout(ms);
  await E(`window.PT=(type,x,o)=>{const e=document.querySelector('#wkbar'),n=(o&&o.on)||e.querySelector('.wkmain');
    n.dispatchEvent(new PointerEvent(type,Object.assign({bubbles:true,cancelable:true,pointerType:'touch',isPrimary:true,pointerId:7,clientX:x,clientY:760},o&&o.ev)))};
    window.BOX=()=>{const b=document.querySelector('#wkbar').getBoundingClientRect();return[Math.round(b.left),Math.round(b.right)]}`);
  const start=()=>E("ST.draft=null;ST.settings.sportRun='yoga@'+(Date.now()-754000);NAV=[];TAB='stats';viewSet('bar.fold',0);save();render();");
  const inside=async()=>{const b=await E('BOX()');ok(b[0]>=0&&b[1]<=390,'the bar stands at '+b)};

  await t('a redraw while the finger drags keeps the pressed key, and the throw still folds the bar',async()=>{
    await start();
    ok(await E(`(()=>{const k=document.querySelector('#wkbar .wkmain');window.PRESSED=k;PT('pointerdown',200);PT('pointermove',260);render();return k.isConnected})()`),'the key under the finger was replaced');
    await E("PT('pointermove',350,{on:PRESSED});PT('pointerup',350,{on:PRESSED})"); await wait(700);
    ok(await E("wkbFolded()"),'it did not fold'); await inside();
  });
  await t('a press that has not moved yet survives a redraw too',async()=>{
    await start();
    ok(await E(`(()=>{const k=document.querySelector('#wkbar .wkmain');PT('pointerdown',200);render();const c=k.isConnected;PT('pointerup',200,{on:k});return c})()`),'the key was replaced');
  });
  await t('a finger that vanished: leaving the app puts the bar back, and it draws again',async()=>{
    await start(); await wait(50);
    await E("PT('pointerdown',200);PT('pointermove',350)"); ok((await E('BOX()'))[1]>500,'the drag did not move it');
    await E("window.dispatchEvent(new Event('blur'))"); await wait(700); await inside();
    await E("renderWorkoutBar()"); ok(await E("!document.querySelector('#wkbar').held"),'still in the hand');
  });
  await t('a finger that vanished: the next touch takes the bar over',async()=>{
    await start(); await wait(50);
    await E("PT('pointerdown',200);PT('pointermove',350)");
    await E("PT('pointerdown',100,{ev:{pointerId:9}});PT('pointermove',101,{ev:{pointerId:9}});PT('pointerup',101,{ev:{pointerId:9}})"); await wait(700); await inside();
    ok(!(await E('wkbFolded()')),'a tap is not a throw');
  });
  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
