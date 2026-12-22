/* OVERHUMAN — the bar back to a session that runs, whatever its sport, and the bar folded to the side
   (ui/workout-bar.js). Ivan, 22 Dec: «коли ти виходиш з йоги в інше меню… повинна бути така ж логіка, як і на
   тренуваннях залом. Що ти можеш по кліку повернутися»; «плашка повернення… мала б згортатися на сторону».

   By hand: the square 4-4-4-4 is 16 s a breath and 5 minutes are 19 of them, 304 s. Ten seconds in it is the
   breath out (4 in + 4 held = 8), and 304 - 10 = 294 s = 4:54 are left. A plain yoga session started 65 s ago
   reads 1:05. The page keeps 58 px for the bar and 46 for the tab (a 44 px target and its border), so folding gives
   12 px back.

     node test/return-bar.test.js                                                                              */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')};
const t=async(n,f)=>{try{await f();pass++;console.log('  ok   '+n)}catch(e){fail++;console.log('  FAIL '+n+'\n       '+e.message)}};
const secs=x=>{const p=String(x).split(':').map(Number);return p[0]*60+p[1]};
const BREATH=(ago,paused)=>"ST.settings.sportRun='meditate@'+(Date.now()-"+ago+")+'@0@box-5'"+(paused?"+'@'+(Date.now()-"+paused+")":'')+";";
const YOGA="ST.settings.sportRun='yoga@'+(Date.now()-65000);";
const GYM="{const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));ST.draft.started=Date.now()-1800000;ST.draft.rest=null}";
const FOOD="NAV=[];TAB='food';";
const CLEAN="ST.draft=null;ST.settings.sportRun='';viewSet('bar.fold',0);";
(async function(){
  const p=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:664},isMobile:true,hasTouch:true}});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const pg=p.page, E=js=>pg.evaluate(js), wait=ms=>pg.waitForTimeout(ms), draw=js=>E(CLEAN+js+"save();render()");
  const bar=()=>E("(()=>{const e=document.querySelector('#wkbar');if(!e)return null;const r=e.getBoundingClientRect(),x=s=>{const n=e.querySelector(s);return n&&!n.hidden?n.textContent:''};"+
    "return{name:x('.wktxt b'),sub:x('#wksub'),clock:x('#wkclock'),rest:x('#wkrest'),note:x('#wkset'),fold:e.classList.contains('fold'),end:e.classList.contains('restend'),"+
    "l:r.left,r:r.right,t:r.top,b:r.bottom,w:r.width,h:r.height}})()");
  const top=()=>E("NAV.length?NAV[NAV.length-1].screen:TAB");
  /* A finger's flick: pointer events along one line, with the click a browser sends after them. */
  const flick=async(dx)=>{const b=await bar(),x=(b.l+Math.min(b.r,390))/2,y=(b.t+b.b)/2;await pg.mouse.move(x,y);await pg.mouse.down();
    for(let i=1;i<=6;i++)await pg.mouse.move(x+dx*i/6,y);await pg.mouse.up();await wait(350)};

  await t('leaving breathing for Food shows the bar: the rhythm, the phase, the time left',async()=>{
    await draw(BREATH(10000)+"NAV=[{screen:'srun'}];");
    ok(!(await bar()),'the bar stands on the session\'s own screen');
    await E("setTab('food')"); const b=await bar();
    ok(b&&b.name==='Square 4-4-4-4','name: '+JSON.stringify(b));
    ok(/^Breathe out · /.test(b.sub),'phase: '+b.sub);
    ok(secs(b.clock)<=294&&secs(b.clock)>=291&&b.note==='left','clock: '+b.clock+' '+b.note);
  });
  await t('the clock and the phase move while the person looks at Food',async()=>{
    const a=await bar(); await wait(3200); const b=await bar();
    ok(secs(a.clock)-secs(b.clock)>=2,'clock stood: '+a.clock+' → '+b.clock);
    ok(/^Hold · /.test(b.sub),'phase stood: '+b.sub);
  });
  await t('one tap goes back to the session, and its Back returns to Food',async()=>{
    await p.tap('#wkbar .wkmain'); ok(await top()==='srun','on '+await top());
    ok(await E("!!document.querySelector('#brstage')"),'not the breathing square');
    await E('navBack()'); await wait(300); ok(await top()==='food'&&await bar(),'Back went to '+await top());
  });
  await t('a paused one says so and stands still',async()=>{
    await draw(BREATH(70000,60000)+FOOD); const a=await bar(); await wait(1300); const b=await bar();
    ok(a.sub==='Paused'&&a.clock==='4:54'&&b.clock==='4:54',JSON.stringify([a.sub,a.clock,b.clock]));
  });
  await t('a plain yoga session has the bar with its own clock, on every tab',async()=>{
    for(const tab of ['health','train','food','prog','me']){
      await draw(YOGA+"NAV=[];TAB='"+tab+"';"); const b=await bar();
      ok(b&&b.name==='Yoga'&&secs(b.clock)>=65&&secs(b.clock)<=68,tab+': '+JSON.stringify(b));
    }
  });
  await t('a reload in the middle keeps the bar and the way back',async()=>{
    await draw(YOGA+FOOD+'saveUI();'); await pg.reload({waitUntil:'load'}); await wait(700);
    const b=await bar(); ok(b&&b.name==='Yoga','no bar after the reload: '+JSON.stringify(b)+' on '+await top());
    await p.tap('#wkbar .wkmain'); ok(await E("!!document.querySelector('#sr_stop')"),'the running session did not open');
  });
  await t('breathing that ended while away waits to be saved, and looking at it writes nothing',async()=>{
    await draw(BREATH(7200000)+FOOD); const was=await E("ST.settings.sportRun"); await wait(1200); const b=await bar();
    ok(b.sub==='Finished, not saved yet'&&b.clock==='5:04',JSON.stringify(b));
    ok(await E("ST.settings.sportRun")===was,'the bar ended the session itself');
    await p.tap('#wkbar .wkmain'); await wait(400); ok(await E("!!document.querySelector('#sr_save')"),'no way to save it');
  });
  await t('gym and yoga at once: the bar is the later one, its first key opens the other',async()=>{
    await draw(GYM+YOGA+FOOD); let b=await bar(); ok(b.name==='Yoga','the bar is '+b.name);
    await p.tap('#wkbar .wkalt'); ok(await top()==='log','the workout did not open: '+await top());
    await draw(GYM+"ST.settings.sportRun='yoga@'+(Date.now()-3600000);"+FOOD); b=await bar();
    ok(b.name!=='Yoga','the older yoga took the bar');
    await p.tap('#wkbar .wkalt'); ok(await top()==='srun','the yoga did not open: '+await top());
  });
  await t('in English the gym bar names a ready plan\'s day in English, and a day the person named as typed',async()=>{
    const sub=async(name)=>{await draw(GYM+"ST.draft.title={n:1,name:'"+name+"',w:1};"+FOOD);return(await bar()).sub};
    const a=await sub('Все тіло A'), b=await sub('Спина Тараса');
    ok(/ · D1 · Full body A · W1$/i.test(a),'the ready day: '+a); ok(/ · D1 · Спина Тараса · W1$/.test(b),'the typed day: '+b);
  });
  await t('discarding asks first, then the session and the bar are gone and Food stays',async()=>{
    await draw(YOGA+FOOD); await p.tap('#wkbar .wkx');
    ok(await E("!!smoRun()&&!!document.querySelector('#scrim')"),'it did not ask');
    await E("document.querySelector('#scrim .btn.danger').click()"); await wait(400);
    ok(await E("smoRun()===null")&&!(await bar())&&await top()==='food','left: '+await top());
  });

  await t('the key folds the bar to the right edge, over the tab bar, and the page gets the room back',async()=>{
    await draw(YOGA+FOOD); const pad=()=>E("parseFloat(getComputedStyle(document.body).paddingBottom)"), was=await pad();
    await p.tap('#wkbar .wkfoldb'); await wait(350); const b=await bar(), tb=await E("document.querySelector('#tabbar .tglass').getBoundingClientRect().top");
    ok(b.fold&&Math.abs(b.r-390)<1&&b.w<130&&await E("document.querySelector('.wktab').clientHeight")>=44&&b.w>=44,JSON.stringify(b));
    ok(b.b<=tb,'it lies on the tab bar: '+b.b+' > '+tb);
    ok(secs(b.clock)>=65,'no clock on the tab: '+b.clock);
    ok(was-await pad()===12,'padding '+was+' → '+await pad());
  });
  await t('a tap on the tab opens the bar again, in the same place',async()=>{
    await p.tap('#wkbar .wktab'); const b=await bar(); ok(!b.fold&&b.name==='Yoga'&&await top()==='food',JSON.stringify(b));
  });
  await t('a flick to the side folds it and opens nothing; a flick inward unfolds it; a short drag does nothing',async()=>{
    await flick(20); ok(!(await bar()).fold&&await top()==='food','a short drag folded it or opened the session');
    await flick(110); ok((await bar()).fold&&await top()==='food','folded: '+(await bar()).fold+', on '+await top());
    await flick(-40); ok(!(await bar()).fold&&await top()==='food','it did not unfold');
  });
  await t('folded, the end of every tab\'s page has no control under it',async()=>{
    for(const tab of ['health','train','food','prog','me']){
      await draw(YOGA+"viewSet('bar.fold',1);NAV=[];TAB='"+tab+"';"); await E("window.scrollTo(0,document.documentElement.scrollHeight)"); await wait(200);
      const hit=await E("(()=>{const b=document.querySelector('#wkbar').getBoundingClientRect();return[...document.querySelectorAll('#view button,#view a,#view input')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>b.left&&r.top<b.bottom-1&&r.bottom>b.top+1}).map(e=>e.outerHTML.slice(0,90))})()");
      ok(!hit.length,tab+': '+hit.join(' | '));
    }
  });
  await t('folded during a gym rest it counts the rest, and says when the rest is over',async()=>{
    await draw(GYM+"ST.draft.rest=restStart(4,Date.now(),0);viewSet('bar.fold',1);window.__snd=0;sndPlay=function(k){if(k==='rest')window.__snd++};"+FOOD);
    let b=await bar(); ok(b.fold&&secs(b.clock)<=4&&secs(b.clock)>=2,'not the rest: '+b.clock);
    await wait(5300); b=await bar();
    ok(b.end&&b.clock==='Rest is over','silent at the end: '+JSON.stringify(b)); ok(await E('window.__snd')===1,'the end sound played '+await E('window.__snd')+' times');
    await wait(5200); b=await bar(); ok(!b.end&&secs(b.clock)>=1800,'the workout clock did not come back: '+b.clock);
  });
  await t('with reduce-motion the fold does not slide',async()=>{
    const anim=()=>E("(()=>{wkbFold(0);wkbFold(1);return document.querySelector('#wkbar').getAnimations().some(a=>a.effect.getKeyframes().some(k=>k.transform&&k.transform!=='none'))})()");
    await pg.emulateMedia({reducedMotion:'no-preference'}); const a=await anim();
    await pg.emulateMedia({reducedMotion:'reduce'}); const b=await anim();
    ok(a===true&&b===false,a+' / '+b);
  });

  /* «я її не можу тягати, я не можу її переносити, вона просто згортається в сторону»; «По правій стороні або по
     лівій стороні тягати вверх-вниз» (Ivan, 22 Dec). A real finger: touch events through the browser's own input
     (CDP), so the scroll, the swipe between tabs and the click after a touch are the browser's too.
     By hand, 390 x 664 with no insets: the app bar is 75 px and the tab 46, so the highest top is 75 + 8 = 83; where
     the finger lets go is where the tab's top stays, to the pixel that a share kept to 1/1000 gives. */
  const cdp=await pg.context().newCDPSession(pg);
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  /* From the tab's middle by dx, dy; slow: held still before letting go, so it is a carry and not a throw. */
  const drag=async(dx,dy,o)=>{o=o||{};const b=await bar(),x=(b.l+b.r)/2,y=(b.t+b.b)/2,N=o.fast?3:12;await touch('touchStart',x,y);
    for(let i=1;i<=N;i++){await touch('touchMove',x+dx*i/N,y+dy*i/N);if(!o.fast)await wait(12)}
    if(!o.fast)await wait(200); const held=await bar(); if(o.keep)return held;
    await touch('touchEnd'); await wait(450); return held};
  const near=(a,b,d)=>Math.abs(a-b)<=(d||1.5), TABBED="viewSet('bar.fold',1);viewSet('bar.at','');", scroll=()=>E('scrollY');
  await t('«я її не можу тягати»: the folded tab goes up the right edge with the finger and stays where it is let go',async()=>{
    await draw(YOGA+FOOD+TABBED); await E('window.scrollTo(0,120)'); await wait(200); const a=await bar(), y=await scroll();
    ok(y===120,'the page is too short to prove that it stays: '+y);
    const h=await drag(-6,-250), b=await bar();
    ok(near(h.t,a.t-250)&&near(h.l,a.l-6),'it did not follow the finger: '+JSON.stringify([a.l,a.t,h.l,h.t]));
    ok(b.fold&&near(b.r,390)&&near(b.t,a.t-250),'let go at '+(a.t-250)+', stands at '+JSON.stringify(b));
    ok(await scroll()===y&&await top()==='food','the page moved: '+await scroll()+', '+await top());
    await drag(0,90); ok(near((await bar()).t,a.t-160,2.5),'and down again: '+(await bar()).t);
  });
  await t('carried across it stands on the left edge, half way up, and is still there after a reload and on every tab',async()=>{
    await draw(YOGA+FOOD+TABBED); const a=await bar(); await drag(-290,-220); const b=await bar();
    ok(b.fold&&near(b.l,0)&&near(b.t,a.t-220),JSON.stringify(b)); ok(await top()==='food','the tabs were swiped: '+await top());
    ok(await E("getComputedStyle(document.querySelector('#wkbar')).borderTopLeftRadius")==='0px','it is not mirrored');
    await E('saveUI()'); await pg.reload({waitUntil:'load'}); await wait(700); const c=await bar();
    ok(c&&c.fold&&near(c.l,0)&&near(c.t,b.t),'after the reload: '+JSON.stringify(c));
    for(const tab of ['health','train','prog','me']){await E("setTab('"+tab+"')"); await wait(250); const d=await bar(); ok(near(d.l,0)&&near(d.t,b.t),tab+': '+JSON.stringify(d))}
    await draw(GYM+FOOD+"viewSet('bar.fold',1);"); ok(near((await bar()).t,b.t)&&near((await bar()).l,0),'the gym has another place');
  });
  await t('a tap with the finger opens it where it stands, folding returns it there; a quick flick inward opens it',async()=>{
    await draw(YOGA+FOOD+TABBED+"viewSet('bar.at','l@0.5');"); const a=await bar();
    await touch('touchStart',a.l+30,a.t+20); await touch('touchEnd'); await wait(350);
    ok(!(await bar()).fold&&await top()==='food','the tap did not open it, or opened more: '+await top());
    await p.tap('#wkbar .wkfoldb'); await wait(350); let b=await bar(); ok(b.fold&&near(b.l,0)&&near(b.t,a.t),JSON.stringify(b));
    await drag(50,4,{fast:1}); ok(!(await bar()).fold&&await top()==='food','the flick did not open it');
  });
  await t('the open bar thrown at the left edge folds there, thrown right it folds on the right',async()=>{
    await draw(YOGA+FOOD); await flick(-120); let b=await bar(); ok(b.fold&&near(b.l,0),JSON.stringify(b));
    await draw(YOGA+FOOD); await flick(120); b=await bar(); ok(b.fold&&near(b.r,390),JSON.stringify(b));
  });
  await t('it is never under the app bar, over the tab bar or off the screen, on a smaller screen and a turned one too',async()=>{
    const inside=async w=>{const b=await bar(), g=await E("({bar:Math.max(0,...[...document.querySelectorAll('.appbar:not(.hide)')].map(e=>e.getBoundingClientRect().bottom)),tabs:document.querySelector('#tabbar').getBoundingClientRect().top,w:innerWidth})");
      ok(b.t>=g.bar&&b.b<=g.tabs&&b.l>=-.5&&b.r<=g.w+.5,w+': '+JSON.stringify([b,g]))};
    await draw(YOGA+FOOD+TABBED); await drag(-20,-640); await inside('to the top of Food, whose bar is the tallest');
    await draw(YOGA+"NAV=[];TAB='me';"+TABBED); await drag(-20,-640); await inside('to the top'); ok(await E("viewOf('bar.at','')")==='r@1'&&near((await bar()).t,83),'not carried up: '+JSON.stringify(await bar()));
    for(const [w,h] of [[320,568],[667,375],[390,664]]){await pg.setViewportSize({width:w,height:h}); await wait(300);
      for(const tab of ['health','train','food','prog','me']){await E("setTab('"+tab+"')"); await wait(150); await inside(w+'x'+h+' '+tab)}}
    await drag(0,640); await inside('to the bottom'); ok(await E("viewOf('bar.at','')")==='r@0','not back at the bottom: '+await E("viewOf('bar.at','')"));
  });
  await t('the keyboard comes and the tab steps aside; it goes and the tab is where it was',async()=>{
    await draw(YOGA+FOOD+TABBED+"viewSet('bar.at','l@0.5');"); const a=await bar(); await p.keyboard(300);
    ok((await bar()).h===0,'it stands over the keyboard'); await p.keyboard(0); const b=await bar(); ok(near(b.t,a.t)&&near(b.l,0),JSON.stringify([a,b]));
  });
  await t('the clock and a redraw in the middle of a drag do not take it off the finger',async()=>{
    await draw(YOGA+FOOD+TABBED); const h=await drag(-150,-200,{keep:1}); await E('render()'); await wait(1200); const b=await bar();
    ok(near(b.t,h.t)&&near(b.l,h.l,3),JSON.stringify([h,b])); await touch('touchEnd'); await wait(450); ok(near((await bar()).t,h.t),'let go: '+(await bar()).t);
  });
  await t('with reduce-motion it is in its place at once',async()=>{
    await draw(YOGA+FOOD+TABBED); await pg.emulateMedia({reducedMotion:'reduce'}); await drag(-60,-150,{keep:1}); await touch('touchEnd'); const b=await bar();
    await pg.emulateMedia({reducedMotion:'no-preference'}); ok(near(b.r,390),'still gliding: '+JSON.stringify(b));
  });
  await t('a message at the bottom stands over the tab where the tab is low, and does not climb after one moved up',async()=>{
    const island=async at=>{await draw(YOGA+FOOD+TABBED+"viewSet('bar.at','"+at+"');"); await E("toast('Saved',{kind:'ok'})"); await p.settled();
      const r=await E("(()=>{const r=document.querySelector('#island').getBoundingClientRect();return[r.top,r.bottom]})()"); await E("document.querySelector('#island').remove()"); return r};
    await draw(FOOD); const low=await island('r@0'), lt=(await bar()).t, up=await island('r@0.7'), ut=(await bar()).b;
    ok(low[1]<=lt,'it lies on the tab: '+low+' / '+lt); ok(up[0]>ut&&up[1]>low[1],'it climbed to '+up+' after the tab at '+ut);
  });
  await t('nothing threw',async()=>ok(!p.errors.length,p.errors.join(' ; ')));
  console.log('\n'+pass+' passed, '+fail+' failed');
  await p.close(); process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
