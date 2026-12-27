/* OVERHUMAN — holding a tab opens its shortcuts

   Ivan, 20 Dec: «Затискаючи нижні елементи меню хочеться щоб вилітали шорткати до потрібних
   трошки схованих функцій», and of the mockups, variant A — an iOS context menu above the held
   tab. What he would see, checked through the running app (test/probe.js) with a real finger
   (Chrome's touch input, so the browser makes the pointer events itself):

     - a hold of half a second on Food opens Food's shortcuts above it; a quick tap is still just
       the tab; a swipe across the bar opens nothing;
     - sliding the finger onto an item and lifting it runs that item;
     - every shortcut does what it says, through the function the app already has;
     - the menu stays inside the screen on SE, 13 and Pro Max, Ukrainian and English;
     - the hint "Press and hold a tab for shortcuts" comes once, and not again after a reload;
     - Settings → Tab shortcuts lists them and each row opens its shortcut;
     - Escape closes it and gives the focus back to the tab; a right click opens it on a desktop.

     node test/tab-shortcuts.test.js                                                          */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}
const DEVICES=[['SE',375,667],['13',390,844],['Pro Max',430,932]];
const TABS=['health','train','food','prog','me'];
/* Every shortcut and the function the app already had for it, with the arguments it must get. */
const WANT={
  health:{cardio:['cardioOpen'],weight:['bwSheet'],measure:['msSheet'],photos:['go','bpCam'],sore:['soreSheet',1]},
  train:{cardio:['cardioOpen'],today:['startDay'],empty:['planEmptyStart'],act:['actSheet'],exercises:['go','exList']},
  food:{cardio:['cardioOpen'],add:['openSearch','food'],scan:['scanSheet','barcode'],water:['waterTap',250],kcal:['quickAddSheet']},
  prog:{cardio:['cardioOpen'],weekly:['go','weekly'],stats:['go','stats'],cmp:['go','bpCmp'],history:['go','history']},
  me:{cardio:['cardioOpen'],friends:['go','crew'],settings:['setSheet'],io:['go','dataio'],conn:['connectOpen']}
};
const FNS=[...new Set([].concat(...Object.values(WANT).map(x=>Object.values(x).map(a=>a[0]))))];
const RESET="if(typeof SEARCH_ID!=='undefined'&&SEARCH_ID)try{closeSearch()}catch(e){};if(SHEET)closeSheet();if(typeof tscClose==='function')tscClose(false);"+
  "ST.draft=null;NAV=[];TAB='health';render();window.scrollTo(0,0);window.__calls=[];";

(async()=>{
  const P=await boot({lang:'uk',seed:'lifter',clock:'2026-12-20T09:30:00',
    page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true},
    state:"setWaterOn(true);ST.water.serve=250;"});
  if(!P){console.log('SKIP: playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page, cdp=await pg.context().newCDPSession(pg);
  must(await P.value("!!document.querySelector('button[data-tab]')"),'no tab bar is drawn, so there is no bar of Ivan\'s to hold');
  must(await P.value('waterOn()'),'the water tracker did not switch on, so its shortcut cannot be checked');
  must(await P.value('!!healthNextDay()'),'the fixture has no next workout, so Today\'s workout cannot be checked');
  /* Each function a shortcut must call is watched — the real one still runs. */
  const SPY=fns=>{window.__calls=[];fns.forEach(n=>{const f=window[n];if(f.__spy)return;
    const s=function(){window.__calls.push([n].concat([].slice.call(arguments)));return f.apply(this,arguments)};s.__spy=1;window[n]=s})};
  await pg.evaluate(SPY,FNS);
  await pg.evaluate(RESET);await P.settled();

  const centre=sel=>pg.evaluate(s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}},sel);
  const touch=(type,pt)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[{x:pt.x,y:pt.y}]:[]});
  const open=()=>pg.evaluate(()=>!!document.getElementById('tscmenu'));

  await t('holding Food for half a second opens its shortcuts above it, with a heavy tick; the page under it is still Health',async()=>{
    await pg.evaluate(()=>{window.__hap=[];const h=haptic;window.haptic=function(k){window.__hap.push(k);return h.apply(this,arguments)}});
    /* when the finger went down and when the menu came, on the page's own clock (a loaded machine only delays the reading) */
    await pg.evaluate(()=>{window.__t={};window.addEventListener('pointerdown',()=>{window.__t.down=performance.now()},{capture:true,once:true});
      new MutationObserver(function(m,o){if(document.getElementById('tscmenu')){window.__t.open=performance.now();o.disconnect()}}).observe(document.body,{childList:true})});
    const c=await centre('#tabbar button[data-tab="food"]');
    await touch('touchStart',c);await pg.waitForTimeout(700);
    ok(await open(),'no menu after 700 ms of holding Food');
    const tm=await pg.evaluate(()=>window.__t);
    ok(tm.open-tm.down>=440,'the menu came '+Math.round(tm.open-tm.down)+' ms after the finger — a quick tap would open it');
    const r=await pg.evaluate(()=>{const m=document.getElementById('tscmenu'),b=document.querySelector('#tabbar button[data-tab="food"]'),
      mr=m.getBoundingClientRect(),br=b.getBoundingClientRect(),bar=document.getElementById('tabbar');
      return{role:m.getAttribute('role'),items:[...m.querySelectorAll('[role="menuitem"]')].map(x=>x.dataset.k),below:mr.bottom<=bar.getBoundingClientRect().top,
        over:mr.left<=br.right&&mr.right>=br.left,held:b.classList.contains('tsc-held'),exp:b.getAttribute('aria-expanded'),
        dim:getComputedStyle(document.querySelector('#tabbar button[data-tab="health"]')).opacity,
        blur:getComputedStyle(document.querySelector('.tsc-scrim')).backdropFilter,tab:TAB,hap:window.__hap.slice()}});
    touch('touchEnd');await pg.waitForTimeout(100);
    ok(r.role==='menu','the menu is not role=menu');
    ok(r.items.join()==='cardio,add,scan,water,kcal','Food\'s items: '+r.items.join());
    ok(r.below&&r.over,'the menu is not above the held tab');
    ok(r.held&&r.exp==='true','the held tab is not lifted / expanded');
    ok(+r.dim<0.5,'the other tabs are not dimmed ('+r.dim+')');
    ok(/blur/.test(r.blur),'the page behind is not blurred ('+r.blur+')');
    ok(r.tab==='health','holding Food switched the tab: '+r.tab);
    ok(r.hap.indexOf('heavy')>=0,'no heavy haptic: '+r.hap.join());
    ok(await open(),'lifting the finger on the tab closed the menu: it should stay for a tap');
  });
  await t('lifting the finger on the tab did not count as a tap on Food',async()=>{
    ok(await pg.evaluate(()=>TAB)==='health','the lift switched to '+await pg.evaluate(()=>TAB));
  });
  await t('a tap outside the menu closes it, gives the focus back to the tab and taps nothing under it',async()=>{
    await pg.waitForTimeout(500);
    await pg.evaluate(()=>{window.__under=0;document.getElementById('view').addEventListener('click',function f(){window.__under++},{once:true})});
    await touch('touchStart',{x:40,y:120});await touch('touchEnd');await pg.waitForTimeout(150);
    const r=await pg.evaluate(()=>({open:!!document.getElementById('tscmenu'),f:document.activeElement&&document.activeElement.dataset&&document.activeElement.dataset.tab,under:window.__under,tab:TAB}));
    ok(!r.open,'the menu is still open');ok(r.f==='food','the focus went to '+r.f);ok(r.under===0,'the tap went through to the page');ok(r.tab==='health','the tab changed');
  });
  await t('a quick tap on Food is still just Food',async()=>{
    await pg.evaluate(RESET);await P.settled();
    const c=await centre('#tabbar button[data-tab="food"]');
    await touch('touchStart',c);await pg.waitForTimeout(120);await touch('touchEnd');await pg.waitForTimeout(600);
    const r=await pg.evaluate(()=>({tab:TAB,open:!!document.getElementById('tscmenu')}));
    ok(r.tab==='food','the tap did not open Food: '+r.tab);ok(!r.open,'a quick tap opened the menu');
  });
  await t('a swipe across the bar opens nothing, even when the finger then rests',async()=>{
    await pg.evaluate(RESET);await P.settled();
    const a=await centre('#tabbar button[data-tab="train"]'), b=await centre('#tabbar button[data-tab="prog"]');
    await touch('touchStart',a);
    for(let i=1;i<=6;i++){await touch('touchMove',{x:a.x+(b.x-a.x)*i/6,y:a.y});await pg.waitForTimeout(30)}
    await pg.waitForTimeout(700);
    const r=await open();await touch('touchEnd');await pg.waitForTimeout(150);
    ok(!r,'the swipe opened the menu');
  });
  await t('a finger that drifts more than 10 px before the half second is up opens nothing (the start of a swipe)',async()=>{
    await pg.evaluate(RESET);await P.settled();
    const a=await centre('#tabbar button[data-tab="train"]');
    await touch('touchStart',a);await pg.waitForTimeout(100);
    for(let i=1;i<=4;i++){await touch('touchMove',{x:a.x+3*i,y:a.y});await pg.waitForTimeout(20)}
    await pg.waitForTimeout(600);
    const r=await open();await touch('touchEnd');await pg.waitForTimeout(150);
    ok(!r,'a 12 px drift opened the menu');
  });
  await t('sliding the finger from Analytics onto History and lifting it opens History',async()=>{
    await pg.evaluate(RESET);await P.settled();
    const c=await centre('#tabbar button[data-tab="prog"]');
    await touch('touchStart',c);await pg.waitForTimeout(600);
    ok(await open(),'no menu');
    const it=await centre('#tscmenu [data-k="history"]');
    await touch('touchMove',{x:c.x,y:(c.y+it.y)/2});await touch('touchMove',it);await pg.waitForTimeout(60);
    ok(await pg.evaluate(()=>document.querySelector('#tscmenu [data-k="history"]').classList.contains('tsc-hot')),'History is not lit under the finger');
    await touch('touchEnd');await pg.waitForTimeout(500);
    const r=await pg.evaluate(()=>({tab:TAB,nav:NAV.map(x=>x.screen),open:!!document.getElementById('tscmenu'),calls:window.__calls}));
    ok(!r.open,'the menu stayed');ok(r.tab==='prog'&&r.nav.join()==='history','not on History: '+r.tab+' '+r.nav.join());
    ok(r.calls.length===1,'ran '+r.calls.length+' times: '+JSON.stringify(r.calls));
  });

  for(const tab of TABS)await t('every shortcut of '+tab+' runs what it names, on its own tab',async()=>{
    for(const k of Object.keys(WANT[tab])){
      await pg.evaluate(RESET);await P.settled();
      await pg.evaluate(tb=>document.querySelector('#tabbar button[data-tab="'+tb+'"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})),tab);
      ok(await open(),tab+': no menu');
      await P.tap('#tscmenu [data-k="'+k+'"]');await pg.waitForTimeout(150);
      const r=await pg.evaluate(()=>({calls:window.__calls,tab:TAB,open:!!document.getElementById('tscmenu')}));
      const want=WANT[tab][k], got=r.calls.find(c=>c[0]===want[0]);
      ok(got,tab+'/'+k+' did not call '+want[0]+': '+JSON.stringify(r.calls));
      want.slice(1).forEach((a,i)=>ok(got[i+1]===a,tab+'/'+k+': '+want[0]+' got '+JSON.stringify(got.slice(1))));
      ok(r.tab===tab,tab+'/'+k+' ran on '+r.tab);ok(!r.open,tab+'/'+k+' left the menu open');
    }
  });
  await t('the water shortcut adds the person\'s own glass and offers Undo',async()=>{
    await pg.evaluate(RESET+"ST.water.serve=330;save();");
    const before=await pg.evaluate(()=>waterOf(today()));
    await pg.evaluate(()=>document.querySelector('#tabbar button[data-tab="food"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})));
    const lbl=await pg.evaluate(()=>document.querySelector('#tscmenu [data-k="water"]').textContent);
    ok(/\+330/.test(lbl),'the item does not say +330: '+lbl);
    await P.tap('#tscmenu [data-k="water"]');await pg.waitForTimeout(150);
    const r=await pg.evaluate(()=>({ml:waterOf(today()),undo:!!document.querySelector('#island .iact')}));
    await pg.evaluate(()=>{ST.water.serve=250;save()});
    ok(r.ml-before===330,'added '+(r.ml-before)+' ml');ok(r.undo,'no Undo on the island');
  });
  await t('Friends carries its count; Today\'s workout names the day and its exercises',async()=>{
    await pg.evaluate(RESET+"window.__cl=ST.cloud;ST.cloud={token:'mock',user:{handle:'ivan',name:'Ivan'},synced:{},email:''};PULSE.requests=2;PULSE.unread=1;PULSE.invites=0;");
    await pg.evaluate(()=>document.querySelector('#tabbar button[data-tab="me"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})));
    const b=await pg.evaluate(()=>{const x=document.querySelector('#tscmenu [data-k="friends"] .badge');return x&&x.textContent});
    await pg.evaluate(RESET+"ST.cloud=window.__cl;PULSE.requests=0;PULSE.unread=0;");
    ok(b==='3','the Friends badge is '+b);
    await pg.evaluate(()=>document.querySelector('#tabbar button[data-tab="train"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})));
    const r=await pg.evaluate(()=>{const nx=healthNextDay();return{sub:(document.querySelector('#tscmenu [data-k="today"] small')||{}).textContent,name:dayBare(nx.day.name),n:nx.day.slots.length}});
    ok(r.sub===r.name+' · '+r.n+' '+(r.n%10>=2&&r.n%10<=4&&(r.n%100<10||r.n%100>=20)?'вправи':r.n%10===1&&r.n%100!==11?'вправа':'вправ'),'the subtitle is '+r.sub+' for '+r.name+' with '+r.n);
  });

  for(const [dev,w,h] of DEVICES)for(const lang of ['uk','en'])await t(dev+' '+lang+': every tab\'s menu is inside the screen, 262 px wide, rows of 48 px or more, the name left and the icon right',async()=>{
    await pg.setViewportSize({width:w,height:h});
    for(const tab of TABS){
      await pg.evaluate(a=>{eval(a.reset);ST.settings.lang=a.lang;render()},{reset:RESET,lang});await P.settled();
      await pg.evaluate(tb=>document.querySelector('#tabbar button[data-tab="'+tb+'"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})),tab);
      await P.settled();
      const r=await pg.evaluate(()=>{const m=document.getElementById('tscmenu'),mr=m.getBoundingClientRect();
        return{l:mr.left,r:mr.right,t:mr.top,b:mr.bottom,w:mr.width,W:innerWidth,bar:document.getElementById('tabbar').getBoundingClientRect().top,
          rows:[...m.querySelectorAll('[role="menuitem"]')].map(x=>{const r=x.getBoundingClientRect(),tx=x.querySelector('.tsc-tx').getBoundingClientRect(),ic=x.querySelector('.tsc-ic').getBoundingClientRect();
            return{h:r.height,left:tx.left<ic.left,cut:[...x.querySelectorAll('.tsc-tx span,.tsc-tx small')].some(s=>s.scrollWidth>s.clientWidth+1)}})}});
      ok(r.l>=12&&r.r<=r.W-12&&r.t>=0,tab+': the menu runs past the screen ('+Math.round(r.l)+'..'+Math.round(r.r)+' of '+r.W+', top '+Math.round(r.t)+')');
      ok(r.b<=r.bar,tab+': the menu covers the bar');
      ok(Math.abs(r.w-262)<0.5,tab+': '+r.w+' px wide');
      r.rows.forEach((x,i)=>{ok(x.h>=48,tab+' row '+i+' is '+x.h+' px');ok(x.left,tab+' row '+i+': the icon is not on the right');ok(!x.cut,tab+' row '+i+': its text is cut')});
    }
    await pg.evaluate(RESET+"ST.settings.lang='uk';render()");
  });
  await pg.setViewportSize({width:390,height:844});

  await t('the area hue is on the icons only, and More has none',async()=>{
    const hue=tab=>pg.evaluate(tb=>{eval(window.__reset);document.querySelector('#tabbar button[data-tab="'+tb+'"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      const m=document.getElementById('tscmenu'),it=m.querySelector('[role="menuitem"]');
      return{ic:getComputedStyle(m.querySelector('.tsc-ic')).color,tx:getComputedStyle(it).color,bg:getComputedStyle(m).backgroundColor,fg:getComputedStyle(document.body).color}},tab);
    await pg.evaluate(r=>{window.__reset=r},RESET);
    const f=await hue('food'), me=await hue('me');
    ok(f.ic!==f.tx,'Food\'s icons are not in its hue');ok(f.tx===f.fg,'Food\'s names are coloured: '+f.tx);
    ok(me.ic===me.fg,'More\'s icons are coloured: '+me.ic);
  });
  await t('Escape closes the menu and gives the focus back to the tab; arrows move through the items; it opened with the focus on the first',async()=>{
    await pg.evaluate(RESET);
    await pg.evaluate(()=>document.querySelector('#tabbar button[data-tab="prog"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})));
    const f0=await pg.evaluate(()=>document.activeElement.dataset.k);
    await pg.keyboard.press('ArrowDown');const f1=await pg.evaluate(()=>document.activeElement.dataset.k);
    await pg.keyboard.press('ArrowUp');await pg.keyboard.press('ArrowUp');const f2=await pg.evaluate(()=>document.activeElement.dataset.k);
    await pg.keyboard.press('Escape');
    const r=await pg.evaluate(()=>({open:!!document.getElementById('tscmenu'),f:document.activeElement.dataset.tab}));
    ok(f0==='cardio','the focus opened on '+f0);ok(f1==='weekly','ArrowDown went to '+f1);ok(f2==='history','ArrowUp from the top went to '+f2);
    ok(!r.open,'Escape left it open');ok(r.f==='prog','the focus went to '+r.f);
  });
  await t('each tab says it holds a menu (aria-haspopup, a hint for VoiceOver)',async()=>{
    const r=await pg.evaluate(()=>[...document.querySelectorAll('#tabbar button[data-tab]')].map(b=>{const d=document.getElementById(b.getAttribute('aria-describedby')||'-');
      return b.getAttribute('aria-haspopup')+'|'+(d?d.textContent:'')}));
    const hint=await pg.evaluate(()=>t('tabsc.a11yHint'));
    ok(r.length===5&&r.every(x=>x==='menu|'+hint),JSON.stringify(r));
  });
  await t('with a sheet up a hold opens nothing over it',async()=>{
    await pg.evaluate(RESET+"gyPickSheet();");    // a sheet (Settings, the one this opened, is a screen since 20 Dec)
    must(await P.value("!!SHEET&&!!document.querySelector('#scrim .sheetc')"),'no sheet is up');
    await pg.evaluate(()=>document.querySelector('#tabbar button[data-tab="food"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})));
    ok(!(await open()),'the menu opened over the sheet');
  });
  await t('with reduce-motion the menu only fades',async()=>{
    await pg.emulateMedia({reducedMotion:'reduce'});
    await pg.evaluate(RESET);
    await pg.evaluate(()=>document.querySelector('#tabbar button[data-tab="food"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})));
    const r=await pg.evaluate(()=>({a:getComputedStyle(document.getElementById('tscmenu')).animationName,t:getComputedStyle(document.querySelector('#tabbar .tsc-held')).transform}));
    await pg.emulateMedia({reducedMotion:'no-preference'});
    ok(r.a==='tsc-fade','the menu animates '+r.a);ok(r.t==='none','the held tab moves: '+r.t);
  });

  await t('the hint "Press and hold a tab for shortcuts" comes the second time Food is tapped while open — once, and not after a reload',async()=>{
    await pg.evaluate(RESET+"ST.settings.tabscHint=false;save();TAB='food';render();");await P.settled();
    const hint=await pg.evaluate(()=>t('tabsc.hint'));
    const say=()=>pg.evaluate(()=>{const i=document.getElementById('island');return i?i.textContent:''});
    await P.tap('#tabbar button[data-tab="food"]');await pg.waitForTimeout(100);
    ok((await say()).indexOf(hint)<0,'the hint came on the first tap');
    await P.tap('#tabbar button[data-tab="food"]');await pg.waitForTimeout(100);
    ok((await say()).indexOf(hint)>=0,'no hint on the second tap: '+await say());
    ok(await pg.evaluate(()=>ST.settings.tabscHint===true),'the hint is not stored as seen');
    await pg.reload({waitUntil:'load'});await pg.waitForTimeout(900);
    must(await P.value("ST.onboard&&ST.onboard.done"),'the reload came back to the first run');
    ok(await pg.evaluate(()=>ST.settings.tabscHint===true),'after a reload the hint is not seen any more');
    await pg.evaluate(()=>{NAV=[];TAB='food';render();const i=document.getElementById('island');if(i)i.remove()});await P.settled();
    for(let i=0;i<3;i++){await P.tap('#tabbar button[data-tab="food"]');await pg.waitForTimeout(80)}
    ok((await say()).indexOf(hint)<0,'the hint came again after the reload');
  });
  await t('Settings → Tab shortcuts lists every tab\'s shortcuts, and each row opens its own, Back returning to the list',async()=>{
    await pg.evaluate(SPY,FNS);
    await pg.evaluate("setWaterOn(true);"+RESET+"TAB='me';render();setSheet()");await P.settled();
    await P.tap('#p_tabsc');
    must(await P.value("NAV.length&&NAV[NAV.length-1].screen==='tabsc'"),'the Settings row did not open the Tab shortcuts screen');
    const rows=await pg.evaluate(()=>[...document.querySelectorAll('[data-tsc]')].map(x=>x.dataset.tsc));
    await pg.evaluate(()=>navBack());await P.settled();
    /* Settings is a screen since 20 Dec: Back from Tab shortcuts returns to it, its row on screen, no sheet over it */
    ok(await pg.evaluate(()=>NAV.length===1&&NAV[0].screen==='settings'&&!SHEET&&!!document.querySelector('#view #p_tabsc')),'Back from Tab shortcuts did not return to Settings');
    const want=[].concat(...TABS.map(tb=>Object.keys(WANT[tb]).map(k=>tb+':'+k)));
    ok(rows.join()===want.join(),'rows: '+rows.join());
    for(const row of rows){
      const [tab,k]=row.split(':');
      await pg.evaluate("if(typeof SEARCH_ID!=='undefined'&&SEARCH_ID)try{closeSearch()}catch(e){};if(SHEET)closeSheet();ST.draft=null;TAB='me';NAV=[{screen:'tabsc',params:{}}];render();window.__calls=[];");
      await P.settled();
      await P.tap('[data-tsc="'+row+'"]');await pg.waitForTimeout(150);
      const c=await pg.evaluate(()=>window.__calls), w=WANT[tab][k];
      const got=c.find(x=>x[0]===w[0]);
      ok(got,row+' did not call '+w[0]+': '+JSON.stringify(c));
      w.slice(1).forEach((a,i)=>ok(got[i+1]===a,row+': '+JSON.stringify(got)));
      if(w[0]==='go'){
        await pg.evaluate("navBack()");await P.settled();
        const top=await pg.evaluate(()=>NAV.length&&NAV[NAV.length-1].screen);
        ok(top==='tabsc',row+': Back went to '+top);
      }
    }
  });

  if(P.errors.length){fail++;console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '))}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
