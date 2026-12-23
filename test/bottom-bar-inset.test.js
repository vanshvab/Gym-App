/* OVERHUMAN — "an empty strip under the button of the bottom bar", "the button stands in the middle, then drops"

   Found 23 Dec, sweeping every screen with a bottom bar (kit.js uiBar) with an iPhone's real safe areas (59 pt on top,
   34 pt under), after the owner's report of a bar standing half off the screen:
   - over the tab bar the bar kept the home indicator's 34 pt a second time (--nav-h holds them already), an empty strip
     under Save on every screen;
   - the first run's page was measured while the tab bar was still counted, so its button stood a tab bar's height too
     high, and fell at the next redraw nobody asked for.

   Expected, worked out from the design and not read off the page: under the button there is the bar's own --sp-3, 12 px,
   over the tab bar; 12 + 34 = 46 px where the bar stands on the screen's edge itself; 12 on the keyboard. The bar's
   bottom is the tab bar's top (the screen's edge without one, the keyboard's top with one) in every frame of a
   finger's drag, with a redraw in the middle of it, and scrolled to the end the last row clears it.

     node test/bottom-bar-inset.test.js                                                                            */
const {boot,must}=require('./probe.js');
const {CREW_OFF}=require('./layout-lint.test.js');
const TOP=59, LOW=34, GAP=12;
const PHONES=[['iPhone 15',393,852,336],['iPhone 15 Pro Max',430,932,346]];
let pass=0,fail=0;
const ok=(c,m)=>{if(!c)throw new Error(m)};
const t=async(n,f)=>{try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
/* over: stands over the tab bar; long: the page is longer than the screen, so a finger moves it; field: typed into */
const CASES=[
  {id:'more caffeine',go:"NAV=[{screen:'cafmore',params:{}}]",over:true,long:true},
  {id:'editing a finished workout',go:"NAV=[{screen:'history'},{screen:'sessEdit',params:{id:ST.sessions[0].id}}]",over:true,long:true},
  {id:'the name of a plan',go:"NAV=[{screen:'planLook',params:{id:ST.mesos[0].id}}]",over:true,field:'#pl_note'},
  {id:'what a gym does not have',go:"NAV=[{screen:'gymMiss',params:{id:'main'}}]",over:false,long:true},
];
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:393,height:852},isMobile:true,hasTouch:true}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, E=(f,a)=>pg.evaluate(f,a), cdp=await pg.context().newCDPSession(pg);
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:TOP,bottom:LOW}});await pg.waitForTimeout(80);
  must(await E(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;height:env(safe-area-inset-bottom)';document.body.appendChild(d);const h=d.offsetHeight;d.remove();return h})===LOW,
    'the page does not see a home indicator of '+LOW);
  await E(off=>{eval(off);
    window.AT=()=>{const b=document.querySelector('#view .k-bar'),n=document.getElementById('tabbar'),c=getComputedStyle(n),r=b.getBoundingClientRect(),k=b.querySelector('.k-btn').getBoundingClientRect();
      return{top:r.top,bottom:r.bottom,under:r.bottom-k.bottom,tabs:c.display!=='none'&&c.visibility!=='hidden',edge:c.display!=='none'&&c.visibility!=='hidden'?n.getBoundingClientRect().top:innerHeight}};
    window.WATCH=()=>{window.SEEN=[];const f=()=>{if(!window.SEEN)return;if(document.querySelector('#view .k-bar'))SEEN.push(AT());requestAnimationFrame(f)};requestAnimationFrame(f)}},CREW_OFF);
  const touch=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:y==null?[]:[{x:140,y}]});
  const drag=async(from,to,mid)=>{await touch('touchStart',from);
    for(let i=1;i<=12;i++){await touch('touchMove',from+(to-from)*i/12);await pg.waitForTimeout(16);if(i===6&&mid)await E(mid)}
    await touch('touchEnd');await pg.waitForTimeout(200)};
  const near=(a,b,m)=>ok(Math.abs(a-b)<=1,m+': '+a.toFixed(1)+', should be '+b);
  for(const [phone,w,h,kb] of PHONES){
    await pg.setViewportSize({width:w,height:h});
    for(const C of CASES){
      await E(go=>{eval(go);render();window.scrollTo(0,0)},C.go);await P.settled();
      const at=await E(()=>AT());
      must(at.tabs===C.over,C.id+': the tab bar is '+(at.tabs?'there':'not there'));
      await t(phone+', '+C.id+': no empty strip under the button',async()=>near(at.under,C.over?GAP:GAP+LOW,'room under it'));
      if(C.long)await t(phone+', '+C.id+': the bar stands still under a finger, a redraw in the middle, and hides nothing at the end',async()=>{
        await E(()=>WATCH());
        await drag(h*.7,h*.25,()=>{renderBg()});await drag(h*.3,h*.6);
        const r=await E(()=>{const s=SEEN;window.SEEN=null;return s});
        must(r.length>10,'only '+r.length+' frames were seen');
        const off=Math.max(...r.map(x=>Math.abs(x.bottom-x.edge)));ok(off<=1,'it left its place by '+off.toFixed(1)+' px');
        /* The finger's glide outlives the finger: on a slow machine it carried the page 20 px back off the end after
           scrollTo, and the page was read there (CI, 23 Dec). So the page comes to rest first, and is at its end when read. */
        await E(()=>new Promise((done,no)=>{let y=scrollY,n=0,all=0;const f=()=>{n=scrollY===y?n+1:0;y=scrollY;if(n>=20)return done();if(++all>600)return no(new Error('the page never comes to rest'));requestAnimationFrame(f)};f()}));
        await E(()=>window.scrollTo(0,1e6));await pg.waitForTimeout(80);
        must(await E(()=>window.scrollY)>20,'the page does not scroll');
        must(await E(()=>document.documentElement.scrollHeight-innerHeight-scrollY)<=1,'the page is not at its end');
        const e=await E(()=>{const b=document.querySelector('#view .k-bar');return{at:AT(),last:b.parentElement.querySelector('.k-body').getBoundingClientRect().bottom}});
        near(e.at.bottom,e.at.edge,'the bar at the end of the page');ok(e.last<=e.at.top+0.5,'the page ends at '+e.last+' under the bar at '+e.at.top)});
      if(C.field)await t(phone+', '+C.id+': on the keyboard it keeps the same room, and comes back',async()=>{
        await E(f=>{const e=document.querySelector(f);e.value+='x';e.dispatchEvent(new Event('input',{bubbles:true}))},C.field);
        await P.keyboard(kb,C.field);await P.settled();const up=await E(()=>AT());
        await P.keyboard(0);await pg.waitForTimeout(500);const down=await E(()=>AT());
        near(up.bottom,h-kb,'the bar on the keyboard');near(up.under,GAP,'room under the button on the keyboard');
        near(down.bottom,down.edge,'the bar after it');near(down.under,GAP,'room under the button after it')});
    }
  }
  await t('the first run: its button is in its place at once, not after the next redraw',async()=>{
    await E(()=>{NAV=[];ST.settings.obNew=true;ST.onboard={at:'sports'};render();window.scrollTo(0,0)});
    const a=await E(()=>AT()), H=await E(()=>innerHeight);
    near(a.bottom,H,'the bar as it is drawn');near(a.under,GAP+LOW,'room under the button');
    await E(()=>{render()});near((await E(()=>AT())).bottom,H,'the bar after a redraw')});
  await t('no page errors',async()=>ok(P.clean(),P.errors.slice(0,3).join(' | ')));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
