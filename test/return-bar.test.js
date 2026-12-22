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
    const anim=()=>E("(()=>{wkbFold(0);wkbFold(1);return getComputedStyle(document.querySelector('#wkbar')).animationName})()");
    await pg.emulateMedia({reducedMotion:'no-preference'}); const a=await anim();
    await pg.emulateMedia({reducedMotion:'reduce'}); const b=await anim();
    ok(a!=='none'&&b==='none',a+' / '+b);
  });
  await t('nothing threw',async()=>ok(!p.errors.length,p.errors.join(' ; ')));
  console.log('\n'+pass+' passed, '+fail+' failed');
  await p.close(); process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
