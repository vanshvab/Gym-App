/* OVERHUMAN — the session bar and its tab are one object: opened from the top of the edge, the bar comes out of the tab
   there and glides to its place; folding is the same way back (ui/workout-bar.js wkbMorph).
   Ivan, 22 Dec: «цікаво, як працює анімація, коли я його протягую наверх і відкриваю його зверху. Воно з'являється
   знизу?»; «зроби, щоб воно було плавно, красиво відбувалося».
   @serial: the last frames are read as the screen draws them, so the machine must not be busy with other tests.

   What is expected is geometry, not the code's own output: the first frame lies on what stood there before, the last
   on what stands there after, nothing goes back on its way, the width and the height keep one ratio (no stretch), and
   the two contents are never both readable (0.15 of full strength is under what the eye reads over the other).

     node test/bar-motion.test.js                                                                              */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const t=async(n,f)=>{try{await f();pass++;console.log('  ok   '+n)}catch(e){fail++;console.log('  FAIL '+n+'\n       '+e.message)}};
const near=(a,b,d)=>Math.abs(a-b)<=(d||1);
(async function(){
  const p=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const pg=p.page, E=js=>pg.evaluate(js), wait=ms=>pg.waitForTimeout(ms);
  await pg.emulateMedia({reducedMotion:'no-preference'});
  /* What is seen: the box that carries the look, and how strongly each content shows. */
  await E(`window.SEE=function(){const e=document.querySelector('#wkbar');if(!e)return null;const k=e.querySelector('.wkskin'),g=e.querySelector('.wkgh'),
    fold=e.classList.contains('fold'),b=(k||e).getBoundingClientRect(),op=n=>n?+getComputedStyle(n).opacity:0,tab=fold?e.querySelector('.wktab'):g,bar=k||(fold?null:e),
    c=tab&&tab.querySelector('b'),w=c?c.getBoundingClientRect().width/c.offsetWidth:1;
    return{l:b.left,r:b.right,t:b.top,h:b.height,ratio:b.width/b.height,whole:!!bar,tab:op(tab),bar:bar?op(bar.querySelector('.wkmain')):0,txt:w,n:document.querySelectorAll('#wkbar').length}}`);
  const place=(at,fold,th)=>E("ST.draft=null;ST.settings.theme='"+(th||'dark')+"';applyTheme();ST.settings.sportRun='yoga@'+(Date.now()-754000);NAV=[];TAB='food';viewSet('bar.at','"+at+"');viewSet('bar.fold',"+fold+");save();render()").then(()=>wait(120));
  const run=fold=>E("wkbFold("+fold+");window.AN=document.querySelector('#wkbar').getAnimations({subtree:true});AN.forEach(a=>a.pause())");
  const at=T=>E("AN.forEach(a=>a.currentTime="+T+");SEE()"), land=()=>E("AN.forEach(a=>a.play())").then(()=>p.settled());
  const inner=(s,left)=>left?s.r:s.l, str=x=>JSON.stringify(x);

  for(const [name,pos,th] of [['top right, dark','r@0.8','dark'],['middle left, light','l@0.45','light'],['bottom right, light','r@0','light']]){
    const left=pos[0]==='l';
    for(const fold of [0,1])await t((fold?'folding into the tab ':'opening from the tab ')+name+': one object all the way',async()=>{
      await place(pos,1-fold,th); const a=await E('SEE()'); await run(fold); const f=[]; for(let T=0;T<380;T+=10)f.push(await at(T)); f.push(await at(379.9)); await land(); const z=await E('SEE()');
      ok(z.whole===!fold,'it did not end as the '+(fold?'tab':'bar'));
      const s=f[0], e=f[f.length-1];
      ok(near(inner(s,left),inner(a,left))&&near(s.t,a.t)&&near(s.h,a.h),'the first frame is elsewhere: '+str([a,s]));
      ok(near(inner(e,left),inner(z,left))&&near(e.t,z.t)&&near(e.h,z.h),'it jumps at the end: '+str([e,z]));
      const sx=Math.sign(inner(z,left)-inner(a,left)), sy=Math.sign(Math.round(z.t-a.t)), way=Math.abs(inner(z,left)-inner(a,left)), far=Math.abs(z.t-a.t);
      f.forEach((x,i)=>{
        ok(x.whole&&x.n===1,'the bar is not there at '+i*10+' ms: '+str(x));
        ok(near(x.ratio,f[0].ratio,.02),'stretched at '+i*10+' ms: '+x.ratio);
        ok(Math.min(x.tab,x.bar)<=.15,'both contents at once at '+i*10+' ms: '+str(x));
        if(x.tab>.02)ok(near(x.txt,1,.02),'the time is stretched at '+i*10+' ms: '+x.txt);
        if(!i)return; const q=f[i-1], mx=(inner(x,left)-inner(q,left))*sx, my=(x.t-q.t)*sy;
        ok(mx>=-.1&&(sy===0||my>=-.1),'it goes back at '+i*10+' ms');
        ok(mx<=way*.14&&(my<=far*.14||!sy),'it jumps at '+i*10+' ms by '+str([mx,my]));
      });
    });
  }
  await t('only transform and opacity move',async()=>{
    for(const fold of [0,1]){await place('r@0.8',1-fold); await run(fold);
      const k=await E("[...new Set(AN.flatMap(a=>a.effect.getKeyframes().flatMap(k=>Object.keys(k))))].filter(k=>!['offset','computedOffset','easing','composite'].includes(k)).sort().join()"); await land(); ok(k==='opacity,transform',k)}
  });
  await t('a new tap on the way turns it round from where it is, both ways, and it lands clean',async()=>{
    for(const fold of [0,1]){await place('r@0.8',1-fold); await run(fold); const a=await at(90); await run(1-fold); const b=await at(0);
      ok(near(a.l,b.l)&&near(a.t,b.t)&&near(a.h,b.h)&&near(a.tab,b.tab,.05)&&near(a.bar,b.bar,.05),str([a,b])); await land();
      ok(await E("!document.querySelector('.wkskin,.wkgh')&&!document.querySelector('#wkbar').getAnimations({subtree:true}).length&&wkbFolded()==="+(fold?'false':'true')),'something was left behind')}
  });
  const cdp=await pg.context().newCDPSession(pg);
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  await t('caught by the finger on its way into the edge it is taken from where it is, and follows 1:1',async()=>{
    await place('r@0.8',0); await run(1); const a=await at(120), x=a.l+30, y=a.t+20;
    await touch('touchStart',x,y); await touch('touchMove',x-10,y+4); let b=await E('SEE()'); ok(near(b.l,a.l-10,1.5)&&near(b.t,a.t+4,1.5),'caught elsewhere: '+str([a,b]));
    await touch('touchMove',x-20,y+90); b=await E('SEE()'); ok(near(b.l,a.l-20,1.5)&&near(b.t,a.t+90,1.5),'not with the finger: '+str([a,b]));
    await wait(150); await touch('touchEnd'); await p.settled(); b=await E('SEE()'); ok(near(b.r,390)&&near(b.t,a.t+90,2),str(b));
  });
  await t('let go, it keeps the finger\'s speed: thrown, it is further on its way after 60 ms than put down',async()=>{
    const go=async fast=>{await place('r@0.5',1); const a=await E('SEE()'), x=a.l+40, y=a.t+20;
      await E("window.AN=null;addEventListener('pointerup',()=>{AN=document.querySelector('#wkbar').getAnimations({subtree:true});AN.forEach(a=>a.pause())},{once:true})");
      await touch('touchStart',x,y); const n=fast?3:12; for(let i=1;i<=n;i++)await touch('touchMove',x-i*200/n,y); if(!fast)await wait(200); await touch('touchEnd');
      const s=await at(0), m=await at(60); await land(); const z=await E('SEE()'); ok(near(z.l,0),'it did not reach the left edge: '+str(z)); return(s.l-m.l)/(s.l-z.l)};
    const slow=await go(false), quick=await go(true); ok(quick>slow+.1,'share of the way: put down '+slow+', thrown '+quick);
  });
  await t('a real tap at the top: every frame the screen draws has it, each further on than the last, no focus ring',async()=>{
    await place('r@0.8',1); const a=await E('SEE()');
    await E("window.FR=[];(function f(){const s=SEE();if(s)FR.push(s);if(FR.length<60)requestAnimationFrame(f)})()"); await wait(60);
    await touch('touchStart',a.l+30,a.t+20); await touch('touchEnd'); await wait(700); const f=await E('FR'), m=f.filter(x=>x.t>a.t+1&&x.t<f[f.length-1].t-1);
    ok(m.length>=4,'only '+m.length+' frames between the two places');
    f.forEach((x,i)=>{if(i)ok(x.t>=f[i-1].t-.1&&x.l<=f[i-1].l+.1,'back at frame '+i+': '+str([f[i-1],x]))});
    ok(await E("(()=>{const n=document.querySelector('#wkbar :focus-visible');return!n||getComputedStyle(n).outlineStyle==='none'})()"),'a focus ring after a finger\'s tap');
  });
  await t('with reduce-motion it is a short fade in the new place',async()=>{
    await pg.emulateMedia({reducedMotion:'reduce'}); await place('r@0.8',1); await run(0);
    const k=await E("AN.map(a=>[a.effect.getComputedTiming().endTime,a.effect.getKeyframes().map(k=>k.opacity+(k.transform||'')).join()])"); await land(); await pg.emulateMedia({reducedMotion:'no-preference'});
    ok(k.length===1&&k[0][0]<=200&&k[0][1]==='0,1',str(k));
  });
  await t('nothing threw',async()=>ok(!p.errors.length,p.errors.join(' ; ')));
  console.log('\n'+pass+' passed, '+fail+' failed');
  await p.close(); process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
