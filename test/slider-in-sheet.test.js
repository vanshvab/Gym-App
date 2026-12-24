/* OVERHUMAN — a slider in a sheet moves the answer, not the sheet

   Ivan, 23 Dec, a recording of «What is still sore?»: «Ці стрибки теж виправити треба». Every sideways drag that
   drifted a few pixels down took the whole sheet with it, and it jumped back when the finger lifted.

   A real finger (the DevTools touch pipeline) on the slider of a muscle:
     1. sideways, drifting 60 px down on the way: the sheet does not move by a pixel, the answer follows the finger;
     2. straight down from the slider: the sheet follows and springs back, and the answer is the one it was;
     3. far enough down from the slider: the sheet still closes.

     node test/slider-in-sheet.test.js                                        */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const is=(got,want,what)=>{if(JSON.stringify(got)===JSON.stringify(want)){pass++;console.log('PASS '+what)}
  else{fail++;console.log('FAIL '+what+' — got '+JSON.stringify(got)+', want '+JSON.stringify(want))}};
(async()=>{
  const P=await boot({lang:'en',seed:'none',clock:'2026-12-07T08:00:00',state:"activateMeso(programMeso('fb3',null,3));",
    page:{viewport:{width:402,height:874},isMobile:true,hasTouch:true}});
  if(!P){console.log('0 passed, 1 failed (no browser)');process.exit(1)}
  const p=P.page, cdp=await p.context().newCDPSession(p);
  const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts});
  const look=()=>p.evaluate(()=>{const s=document.querySelector('.sheet'),e=s&&s.querySelector('.k-step');
    return s&&{top:s.getBoundingClientRect().top,cur:e.getAttribute('data-cur')}});
  const open=async()=>{await p.evaluate(()=>{TAB='train';NAV=[];render();soreSheet(1)});await p.waitForSelector('.sheet .k-step');await p.waitForTimeout(500);
    return p.evaluate(()=>{const r=document.querySelector('.sheet .k-steptrack').getBoundingClientRect();return{x:r.left,y:r.top+r.height/2,w:r.width}})};
  /* The finger is up: read the sheet once its own movement has ended, not after a fixed half second. On a busy machine
     the 220 ms spring back was read half way (39 px off, back in place 100 ms later; CI, 24 Dec). A sheet that never
     comes back runs out the wait and is then read where it hangs. */
  const still=()=>p.waitForFunction(()=>{const s=document.querySelector('.sheet');
    return!s||!s.classList.contains('dragging')&&!s.getAnimations().length},null,{timeout:5000}).catch(()=>{});
  /* the finger's way in ten moves; the sheet's furthest shift on the way */
  const go=async(x0,y0,x1,y1,ms)=>{const at=(await look()).top;let far=0;
    await touch('touchStart',[{x:x0,y:y0}]);
    for(let i=1;i<=10;i++){await touch('touchMove',[{x:x0+(x1-x0)*i/10,y:y0+(y1-y0)*i/10}]);await p.waitForTimeout(ms||20);far=Math.max(far,Math.abs((await look()).top-at))}
    await touch('touchEnd',[]);await p.waitForTimeout(500);await still();return Math.round(far)};

  let r=await open(), a=await look();
  is(await go(r.x+4,r.y,r.x+r.w-4,r.y+60),0,'a sideways drag that drifts 60 px down: the sheet stands still');
  let b=await look();
  must(b,'the sheet closed under a sideways drag');
  is([+b.cur>+a.cur,b.top===a.top],[true,true],'…and the answer went where the finger did');

  a=await look();
  const far=await go(r.x+r.w*.2,r.y,r.x+r.w*.2+8,r.y+56,60);      // slower than a flick, which closes it
  b=await look();
  is([far>20,b&&b.top===a.top,b&&b.cur===a.cur],[true,true,true],'a pull down that starts on the slider moves the sheet, springs back and leaves the answer alone');

  await go(r.x+r.w*.2,r.y,r.x+r.w*.2,r.y+420).catch(()=>{});
  await p.waitForFunction(()=>!document.querySelector('#scrim .sheet'),null,{timeout:5000}).catch(()=>{});
  is(await p.evaluate(()=>!!document.querySelector('#scrim .sheet')),false,'a long pull from the same place closes the sheet');
  is(P.errors,[],'no error on the page');
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message+'\n0 passed, 1 failed');process.exit(1)});
