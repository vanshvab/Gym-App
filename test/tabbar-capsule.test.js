/* OVERHUMAN — the beta's tab bar: a floating capsule, the live tab a pill

   Ivan, 11 Dec: no names under the icons (Q8 reversed); the bar a floating
   glass capsule, lower than before (V2); the live tab a pill with its icon
   filled and its name, which slides and changes width to the next tab
   (his "Expandable Tab Bar" example). Every tab keeps its name for
   VoiceOver; nothing of a page hides under the capsule; reduce-motion moves
   nothing.

   The running app (test/probe.js) on SE / 13 / Pro Max, Ukrainian and
   English, every tab live in turn; taps through the browser's own input.

     node test/tabbar-capsule.test.js                                        */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}
const DEVICES=[['SE',375,667],['13',390,844],['Pro Max',430,932]];
const TABS=['health','train','food','prog','me'];

/* What the bar shows with one tab live. */
const READ=()=>{const n=document.getElementById('tabbar'),nr=n.getBoundingClientRect();
  const btn=[...n.querySelectorAll('button[data-tab]')].map(b=>{const r=b.getBoundingClientRect(),l=b.querySelector('.tlbl'),ls=getComputedStyle(l);
    return{tab:b.dataset.tab,name:b.getAttribute('aria-label'),live:b.getAttribute('aria-current')==='page',w:r.width,h:r.height,l:r.left,r:r.right,
      shown:ls.display!=='none',cut:l.scrollWidth>l.clientWidth+1}});
  const p=n.querySelector('.tpill'),pr=p.getBoundingClientRect(),a=n.querySelector('[aria-current="page"]').getBoundingClientRect();
  const z=document.createElement('div');z.style.cssText='position:fixed;height:var(--nav-h)';document.body.appendChild(z);const navh=z.getBoundingClientRect().height;z.remove();
  return{btn,top:nr.top,h:innerHeight,W:innerWidth,navh,pill:{l:pr.left,w:pr.width,dl:Math.abs(pr.left-a.left),dw:Math.abs(pr.width-a.width),op:getComputedStyle(p).opacity}}};

(async()=>{
  const A=await boot({lang:'uk',seed:'lifter',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}});
  if(!A){console.log('SKIP: playwright is not installed here');process.exit(0)}
  const pg=A.page;
  await pg.evaluate(()=>{ST.settings.newDesign=true;save();NAV=[];TAB='health';render()});

  for(const [dev,w,h] of DEVICES)for(const lang of ['uk','en']){
    await pg.setViewportSize({width:w,height:h});
    await t(dev+' '+lang+': each tab in turn — named for VoiceOver, the pill under it, only its name shown and whole, taps ≥ 44',async function(){
      const names=[];
      for(const tab of TABS){
        const r=await pg.evaluate(a=>{ST.settings.lang=a.lang;NAV=[];TAB=a.tab;render();return null},{lang,tab});
        await A.settled();
        const m=await pg.evaluate(READ);
        m.btn.forEach(b=>{ok(b.name&&b.name.length>1,tab+': '+b.tab+' has no name for VoiceOver');
          ok(b.w>=44&&b.h>=44,tab+': '+b.tab+' is '+Math.round(b.w)+'x'+Math.round(b.h)+', under 44');
          ok(b.shown===b.live,tab+': '+b.tab+(b.shown?' shows its name though not live':' hides its name though live'));
          ok(!b.cut,tab+': the name of '+b.tab+' is cut');
          ok(b.l>=0&&b.r<=m.W,tab+': '+b.tab+' is past the edge')});
        ok(m.btn.filter(b=>b.live).map(b=>b.tab).join()===tab,'live tab is not '+tab);
        ok(m.pill.op==='1'&&m.pill.dl<1&&m.pill.dw<1,tab+': the pill is not under the live tab ('+JSON.stringify(m.pill)+')');
        ok(Math.abs((m.h-m.top)-m.navh)<1,tab+': the bar takes '+(m.h-m.top)+' px but pages keep '+m.navh+' px for it');
        names.push(m.btn.map(b=>b.name).join('|'));
      }
      ok(new Set(names).size===1,'the names change with the live tab');
      ok(names[0]===(lang==='uk'?'Здоровʼя|Спорт|Їжа|Аналітика|Інше':'Health|Sport|Food|Analytics|More'),'names: '+names[0]);
    });
  }

  await pg.setViewportSize({width:390,height:844});
  await pg.evaluate(()=>{ST.settings.lang='uk';NAV=[];TAB='health';render()});await A.settled();
  await t('lower than the bar it replaces: 56 px capsule + 8 px, against 58 px before (no home indicator here)',async function(){
    const m=await pg.evaluate(READ);
    ok(Math.round(m.h-m.top)===64,'the bar takes '+Math.round(m.h-m.top)+' px');
  });
  await t('the end of a page is above the capsule, not under it',async function(){
    await pg.evaluate(()=>{NAV=[];TAB='me';render();window.scrollTo(0,1e6)});await A.settled();
    const r=await pg.evaluate(()=>{const v=document.getElementById('view'),k=[...v.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().height>0);
      const last=Math.max(...k.map(e=>e.getBoundingClientRect().bottom));return{last,top:document.getElementById('tabbar').getBoundingClientRect().top}});
    ok(r.last<=r.top+1,'the page ends at '+Math.round(r.last)+', the bar starts at '+Math.round(r.top));
  });
  await t('a tap moves the pill on a spring, the same buttons slide (not redrawn), the new icon is filled',async function(){
    await pg.evaluate(()=>{NAV=[];TAB='health';render();window.scrollTo(0,0)});await A.settled();
    await pg.evaluate(()=>{window.__b=document.querySelector('#tabbar button[data-tab="prog"]')});
    await pg.tap('#tabbar button[data-tab="prog"]');
    const r=await pg.evaluate(()=>{const p=document.querySelector('#tabbar .tpill'),b=document.querySelector('#tabbar button[data-tab="prog"]');
      return{pill:p.getAnimations().length,same:b===window.__b,cur:b.getAttribute('aria-current'),fill:getComputedStyle(b.querySelector('svg')).fill,
        moved:[...document.querySelectorAll('#tabbar button')].filter(x=>x.getAnimations().length).length}});
    ok(r.same,'the bar was redrawn, so nothing can slide');
    ok(r.cur==='page','prog is not live after the tap');
    ok(r.pill===1,'the pill did not animate ('+r.pill+')');
    ok(r.moved>=3,'only '+r.moved+' buttons slid');
    ok(r.fill&&r.fill!=='none','the live icon is not filled ('+r.fill+')');
  });
  /* Ivan, 20 Dec, on the supplement screens: the Food pill stood beside its icon, half off it, and stayed there.
     A second draw while the pill and the buttons were still sliding (a stacked screen opened with the tab, a sync
     arriving) measured the live tab with the slide's transform still on it, and nothing moved afterwards to put it right. */
  await t('the pill settles under its tab when a second draw comes during the slide (the Food pill stood beside its icon)',async function(){
    await pg.evaluate(()=>{ST.settings.newDesign=true;save();NAV=[];TAB='health';render()});await A.settled();
    await pg.evaluate(()=>{TAB='food';render();render()});
    await pg.waitForTimeout(900);
    const d=await pg.evaluate(()=>{const p=document.querySelector('#tabbar .tpill').getBoundingClientRect(),a=document.querySelector('#tabbar [aria-current="page"]').getBoundingClientRect();
      return{l:Math.abs(p.left-a.left),w:Math.abs(p.width-a.width),n:document.querySelector('#tabbar [aria-current="page"]').dataset.tab}});
    ok(d.n==='food','food is not live');
    ok(d.l<1&&d.w<1,'the pill is '+Math.round(d.l)+' px off its tab and '+Math.round(d.w)+' px wider or narrower');
  });
  /* Ivan, 11 Dec 14:27 (T-bar3): black, rounded rectangles. The pill is the text colour with the page colour on it
     (black / white in light, the inverse in dark), no glow; the panel has the kit's card corner and the pill that
     corner less its inset, so the curves run parallel. Since Ivan's area hues (14 Dec, «Можна calm», then «N1, Сланець») this holds on
     More, the one tab with no area hue; the four areas are the next test. */
  for(const th of ['light','dark'])await t(th+': on More the live pill is the text colour with the page colour on it, no glow; panel 20 px corner, pill 14 px',async function(){
    await pg.emulateMedia({colorScheme:th});
    const r=await pg.evaluate(a=>{ST.settings.theme=a;applyTheme();NAV=[];TAB='me';render();
      const n=document.getElementById('tabbar'),p=n.querySelector('.tpill'),b=n.querySelector('[aria-current]'),cs=getComputedStyle(p),root=getComputedStyle(document.documentElement);
      const col=v=>{const d=document.createElement('i');d.style.color=v;document.body.appendChild(d);const c=getComputedStyle(d).color;d.remove();return c};
      return{bg:cs.backgroundColor,bgimg:cs.backgroundImage,shadow:cs.boxShadow,fg:col(root.getPropertyValue('--fg')),page:col(root.getPropertyValue('--bg')),
        text:getComputedStyle(b.querySelector('.tlbl')).color,icon:getComputedStyle(b).color,
        panel:getComputedStyle(n.querySelector('.tglass')).borderTopLeftRadius,pill:cs.borderTopLeftRadius,btn:getComputedStyle(b).borderTopLeftRadius,
        inset:Math.round(p.getBoundingClientRect().bottom),panelBottom:Math.round(n.querySelector('.tglass').getBoundingClientRect().bottom)}},th);
    ok(r.bg===r.fg&&r.bgimg==='none','pill '+r.bg+' / '+r.bgimg+', text colour '+r.fg);
    ok(r.text===r.page&&r.icon===r.page,'name '+r.text+', icon '+r.icon+', page '+r.page);
    ok(r.shadow==='none','the pill glows: '+r.shadow);
    ok(r.panel==='20px'&&r.pill==='14px'&&r.btn==='14px','corners: panel '+r.panel+', pill '+r.pill+', button '+r.btn);
    ok(r.panelBottom-r.inset===6,'the pill sits '+(r.panelBottom-r.inset)+' px inside the panel, not 6');
  });
  /* Slate (Ivan, 14 Dec: «N1, Сланець»): in an area the pill is the area's hue tinted over the card — 20 % in dark, 12 % in light —
     and the icon and name are the hue itself. Food's hue is #90C7DD in dark, #2C5E7A in light (N1); the card
     is #141417 / #FFFFFF. The tint is worked out by hand: round(hue·a + card·(1−a)) per channel. */
  const TINT={dark:{hue:'rgb(144, 199, 221)',pill:[Math.round(144*.2+20*.8),Math.round(199*.2+20*.8),Math.round(221*.2+23*.8)]},
              light:{hue:'rgb(44, 94, 122)',pill:[Math.round(44*.12+255*.88),Math.round(94*.12+255*.88),Math.round(122*.12+255*.88)]}};
  for(const th of ['light','dark'])await t(th+': in Food the live pill is Food\'s hue tinted over the card, its icon and name in the hue',async function(){
    await pg.emulateMedia({colorScheme:th});
    const r=await pg.evaluate(a=>{ST.settings.theme=a;applyTheme();NAV=[];TAB='food';render();
      const n=document.getElementById('tabbar'),p=n.querySelector('.tpill'),b=n.querySelector('[aria-current]');
      const c=document.createElement('canvas').getContext('2d');c.fillStyle=getComputedStyle(p).backgroundColor;c.fillRect(0,0,1,1);
      return{px:[...c.getImageData(0,0,1,1).data].slice(0,3),text:getComputedStyle(b.querySelector('.tlbl')).color,icon:getComputedStyle(b).color,shadow:getComputedStyle(p).boxShadow}},th);
    ok(r.px.every((v,i)=>Math.abs(v-TINT[th].pill[i])<=1),'pill '+r.px+', expected '+TINT[th].pill);
    ok(r.text===TINT[th].hue&&r.icon===TINT[th].hue,'name '+r.text+', icon '+r.icon+', hue '+TINT[th].hue);
    ok(r.shadow==='none','the pill glows: '+r.shadow);
  });
  await pg.emulateMedia({colorScheme:'dark'});await pg.evaluate(()=>{ST.settings.theme='dark';applyTheme()});
  if(A.errors.length){fail++;console.log('FAIL page errors: '+A.errors.slice(0,3).join(' | '))}
  await A.close();

  const B=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'}});
  const q=B.page;
  await q.evaluate(()=>{ST.settings.newDesign=true;save();NAV=[];TAB='health';render()});await B.settled();
  await t('reduce-motion: the pill and the icons stand in their new place at once',async function(){
    const r=await q.evaluate(async()=>{document.querySelector('#tabbar button[data-tab="food"]').click();await new Promise(z=>setTimeout(z,80));
      if(document.querySelector('#tabbar [data-tab="food"]').getAttribute('aria-current')!=='page')throw new Error('food is not live 80 ms after the tap');return{n:document.getAnimations().filter(a=>a.effect&&a.effect.target&&a.effect.target.closest&&a.effect.target.closest('#tabbar')).length,
      d:Math.abs(document.querySelector('#tabbar .tpill').getBoundingClientRect().left-document.querySelector('#tabbar [aria-current]').getBoundingClientRect().left)}});
    ok(r.n===0,r.n+' animations in the bar');ok(r.d<1,'the pill is '+r.d+' px off');
  });
  /* One design for everyone since 15 Dec (Ivan: «старого дизайну не повинно бути взагалі ні в кого»): a
     newDesign false kept from the days of the switch no longer brings the classic 58 px bar back */
  await t('a stored newDesign false still gets the capsule: the pill, the live name, 64 px',async function(){
    await q.evaluate(()=>{ST.settings.newDesign=false;save();NAV=[];TAB='train';render()});await B.settled();
    const r=await q.evaluate(()=>{const n=document.getElementById('tabbar');return{cap:n.classList.contains('tcap')||document.documentElement.classList.contains('tcap'),
      pill:!!n.querySelector('.tpill'),names:[...n.querySelectorAll('.tlbl')].filter(e=>getComputedStyle(e).display!=='none').length,h:Math.round(innerHeight-n.getBoundingClientRect().top)}});
    ok(r.cap&&r.pill&&r.names===1&&r.h===64,JSON.stringify(r));
  });
  if(B.errors.length){fail++;console.log('FAIL page errors: '+B.errors.slice(0,3).join(' | '))}
  await B.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
