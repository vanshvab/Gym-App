/* OVERHUMAN — the recap's tiles travel smoothly on a slow phone (Ivan, 22 Dec, the monthly recap)
   @serial: measures frames during an animation; beside other tests it would measure them, not the app.

   The processor slowed four times, an iPhone 13. On every step of the story: the tap's own work is done before the
   eye notices a wait (under 100 ms, RAIL), and while the 31 tiles travel the page keeps drawing: no gap between two
   frames over 100 ms after the first, and at least 30 frames a second on average. The tiles move by transform,
   opacity and colour only, so nothing on the page is laid out again on the way: held by counting layouts.
     node test/recap-morph.test.js                                                                          */
const {boot}=require('./probe.js'), {FILL}=require('./recap-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
(async()=>{
  const P=await boot({lang:'uk',seed:'lifter',clockRun:'2026-12-07T14:00:00Z',state:FILL,page:{viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true}});
  if(!P){console.log('FAIL playwright is not installed');process.exit(1)}
  const pg=P.page, cdp=await pg.context().newCDPSession(pg);
  await cdp.send('Performance.enable');
  const layouts=async()=>(await cdp.send('Performance.getMetrics')).metrics.find(m=>m.name==='LayoutCount').value;
  await pg.evaluate(()=>{TAB='prog';NAV=[];render();recapOpen('2026-11')});await pg.waitForTimeout(900);
  const n=await pg.evaluate(()=>RECAP_NOW.R.screens.length);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  /* Three walks through the story; a step is read at its best: another program taking the processor can only slow
     a walk down, never speed it up, so the best one is the app's own cost. */
  const got=[];
  for(let round=0;round<3;round++){
   await pg.evaluate(()=>recapOpen('2026-11'));await pg.waitForTimeout(1500);
   for(let i=1;i<n;i++){
    /* the clock in the page is the test's: frames are timed by the frame's own stamp, read off a trace of rAF */
    const m=await pg.evaluate(()=>new Promise(res=>{
      const t0=performance.now();recapStep(1);const task=performance.now()-t0, f=[];
      const tick=x=>{f.push(x);x-f[0]<480?requestAnimationFrame(tick):res({task,f})};requestAnimationFrame(tick)}));
    const gaps=m.f.slice(1).map((x,k)=>x-m.f[k]);
    const x={k:i,task:Math.round(m.task),worst:Math.round(Math.max(...gaps.slice(1))),fps:Math.round(1000*gaps.length/(m.f[m.f.length-1]-m.f[0]))}, b=got[i-1];
    got[i-1]=b?{k:i,task:Math.min(b.task,x.task),worst:Math.min(b.worst,x.worst),fps:Math.max(b.fps,x.fps)}:x;
    await pg.waitForTimeout(700);
   }
  }
  console.log(JSON.stringify(got));
  await t('a step answers the tap at once',async()=>{const b=got.filter(x=>x.task>100);if(b.length)throw new Error(JSON.stringify(b))});
  await t('the tiles travel without a stall',async()=>{const b=got.filter(x=>x.worst>100||x.fps<30);if(b.length)throw new Error(JSON.stringify(b))});
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
  await t('nothing is laid out again while they travel',async()=>{
    await pg.evaluate(()=>recapOpen('2026-11'));await pg.waitForTimeout(900);
    await pg.evaluate(()=>recapStep(1));await pg.waitForTimeout(60);const a=await layouts();await pg.waitForTimeout(350);const b=await layouts();
    if(b-a>2)throw new Error((b-a)+' layouts in 350 ms of travel');
  });
  await t('no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join('; '))});
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
