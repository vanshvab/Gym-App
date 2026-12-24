/* OVERHUMAN — nothing readable or tappable stands under the status bar's fade, and the Sport switch shows several sports.

   Ivan, 22 Dec: «всі верхнє меню… треба це все опустити трошки нижче, тому що воно розмивається… Якщо я зайду на food,
   буде Diary/Strategy/Recipes, вони будуть розмиті. Так само статистика overall, gym, bike… Так само з Health, верхні
   поля… Всього треба перевірити все». And, of the Sport switch: «ти повинен бачити кілька спортів, а не тільки 2, як це
   було раніше».

   The safe area is set through the browser itself (CDP Emulation.setSafeAreaInsetsOverride), so env() in the
   stylesheet answers as on the phone: 62 px on a 402×874 screen (Dynamic Island, the 6.3-inch iPhones), 59 px on
   393×852, 47 px on the iPhone 13 (390×844). The fade is about 45 px deep and the search starts 24 px under the safe
   area (#330), so the first clear line is inset + 24: 86, 83, 71 — worked out here, not read off the stylesheet.

   WHAT THIS CHECKS
     1. every screen and sheet of the layout lint, and the first run: no text and no control that can be seen starts
        above the clear line, at rest and scrolled (three depths);
     2. each tab on each phone, in both languages, the same; and the bar keeps its place and height while it scrolls;
     3. the logger with the keyboard up: its totals row under the clear line;
     4. with no safe area nothing moved: each bar's height as it was before;
     5. with his modes (Ski & snowboard from Garmin): at least three sports whole and a part of the next, 44 px high,
        and the chosen one, the long name included, whole and not cut.

     node test/top-clear.test.js                                                                             */
const {boot}=require('./probe.js');
const path=require('path'),fs=require('fs');
const {SCREENS,SHEETS,CREW_SCREENS,CREW_SHEETS,CREW_OFF,LINT_CLOCK}=require('./layout-lint.test.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}
const TABS=['train','food','prog','health','me'];

/* What a person sees or can tap above y: text by its own line boxes, controls by their box; seen = the browser's own
   hit test finds it there (what a solid bar or a sheet covers is not seen). */
const ABOVE=function(y){
  document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}});
  const out=[], W=innerWidth;
  const seen=(e,r)=>{const x0=Math.max(r.left,0)+1,x1=Math.min(r.right,W)-1,a=Math.max(r.top,0)+1,b=Math.min(r.bottom,y)-1;
    if(x1<x0||b<a)return false;
    for(const x of [x0,(x0+x1)/2,x1])for(const q of [a,(a+b)/2,b]){const h=document.elementFromPoint(x,q);if(h&&(h===e||e.contains(h)))return true}
    return false};
  const solid=e=>{for(let p=e;p;p=p.parentElement)if(+getComputedStyle(p).opacity<0.05)return false;return getComputedStyle(e).visibility==='visible'};
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  for(let n=w.nextNode();n;n=w.nextNode()){
    if(!n.data.trim()||/^(SCRIPT|STYLE)$/.test(n.parentElement.tagName))continue;
    const g=document.createRange();g.selectNodeContents(n);
    for(const r of g.getClientRects())if(r.width&&r.top<y-1&&r.bottom>1&&seen(n.parentElement,r)&&solid(n.parentElement)){out.push('"'+n.data.trim().slice(0,24)+'" at '+Math.round(r.top));break}
  }
  document.querySelectorAll('button,a[href],input,select,textarea,[role=tab]').forEach(function(e){const r=e.getBoundingClientRect();
    if(r.width&&r.top<y-1&&r.bottom>1&&seen(e,r)&&solid(e))out.push((e.getAttribute('aria-label')||e.className||e.tagName)+' at '+Math.round(r.top))});
  return out;
};
const inset=async(P,top)=>{const c=P.__cdp||(P.__cdp=await P.page.context().newCDPSession(P.page));
  await c.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,bottom:top?34:0}});await P.page.waitForTimeout(60);
  const got=await P.page.evaluate(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;height:env(safe-area-inset-top)';document.body.appendChild(d);const h=d.offsetHeight;d.remove();return h});
  if(got!==top)throw new Error('ASSUMPTION BROKEN: the page sees a safe area of '+got+', not '+top)};
/* At rest and at three depths; at 30 px a header half gone shows first. */
const sweep=async(P,y)=>{const bad=[];
  for(const d of [0,30,220,700]){
    await P.page.evaluate(d=>window.scrollTo(0,d),d);
    const got=await P.page.evaluate(ABOVE,y);if(got.length)bad.push('scrolled '+d+': '+got.slice(0,3).join(', '))}
  await P.page.evaluate(()=>window.scrollTo(0,0));
  return bad};
const phone=(w,h)=>({viewport:{width:w,height:h},deviceScaleFactor:1,isMobile:true,hasTouch:true});

(async()=>{
  await t('one definition: index.html reads the top safe area in one line, --topfree',async()=>{
    const l=fs.readFileSync(path.join(__dirname,'..','public','index.html'),'utf8').split('\n').filter(x=>x.includes('env(safe-area-inset-top'));
    ok(l.length===1&&/^:root\{--topfree:/.test(l[0]),l.length+' lines: '+l.join(' | ').slice(0,300))});
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',page:phone(402,874)});
    if(!P){console.log('FAIL playwright is not installed here');process.exit(1)}
    const pg=P.page, tab=x=>pg.evaluate(function(x){NAV=[];TAB=x;render();
      /* a short page (Profile) is lengthened by a copy of its own lines, so it scrolls on every phone */
      const v=document.getElementById('view'), own=[...v.children];
      while(v.scrollHeight<innerHeight+900)own.forEach(e=>v.appendChild(e.cloneNode(true)));
      window.scrollTo(0,0)},x);
    /* More asks for the friends once and draws again with the answer, which would take the added lines away: first let it. */
    await pg.evaluate(()=>{NAV=[];TAB='me';render()});await pg.waitForFunction(()=>FRM.at>0&&!FRM.busy);
    const bar=()=>pg.evaluate(()=>{const r=document.querySelector('.appbar').getBoundingClientRect();return[r.top,r.height]});
    for(const [w,h,top] of [[402,874,62],[393,852,59],[390,844,47]]){
      await pg.setViewportSize({width:w,height:h});await inset(P,top);
      for(const x of TABS)await t(lang+' · '+w+'×'+h+' · '+x+': nothing under the status bar\'s fade, at rest and scrolled; the bar does not jump',async()=>{
        await tab(x);
        const b0=await bar(), bad=await sweep(P,top+24);
        ok(!bad.length,bad.join(' | '));
        await pg.evaluate(()=>window.scrollTo(0,300));const b1=await bar();await pg.evaluate(()=>window.scrollTo(0,0));
        ok(await pg.evaluate(()=>document.documentElement.scrollHeight-innerHeight>300),'ASSUMPTION BROKEN: the page is too short to scroll');
        ok(Math.abs(b0[0]-b1[0])<0.5&&Math.abs(b0[1]-b1[1])<0.5,'the bar '+b0+' → '+b1);
      });
    }
    /* 4. No safe area: the heights the bars had before the change (title 75; switch 60; days 64; the switch alone 8 above it). */
    await inset(P,0);
    await t(lang+': no status bar over the page — every bar stands as it did',async()=>{
      const got={};for(const x of TABS){await tab(x);got[x]=await pg.evaluate(()=>{const a=document.querySelector('.appbar');
        return a.classList.contains('hide')?'main '+getComputedStyle(document.getElementById('view')).paddingTop:a.offsetHeight+' '+getComputedStyle(a).paddingTop})}
      ok(JSON.stringify(got)===JSON.stringify({train:'135 16px',food:'132 8px',prog:'68 8px',health:'main 14px',me:'main 14px'}),JSON.stringify(got));
      ok(await pg.evaluate(()=>getComputedStyle(document.body,'::before').height)==='0px','the strip at the top has a height');
    });
    /* 5. Ivan's modes: Gym and the four first sports, and what his Garmin brought. */
    await inset(P,59);
    for(const w of [393,375])await t(lang+' · '+w+': several sports in the switch, not two',async()=>{
      await pg.setViewportSize({width:w,height:852});
      await pg.evaluate(function(){ST.settings.sportModes='bike,run,swim,other,snow,meditate,tabletennis';save();viewSet('sport.scope','gym')});
      for(const [x,key] of [['train','sport.scope'],['prog','stats.scope']]){
        await pg.evaluate(k=>viewSet(k,k==='sport.scope'?'gym':'all'),key);await tab(x);
        const look=()=>pg.evaluate(function(){const s=document.querySelector('.appbar .k-segstrip'),R=s.getBoundingClientRect();
          const b=[...s.querySelectorAll('.k-segrow>button')].map(e=>{const r=e.getBoundingClientRect(),l=e.querySelector('.k-slb');
            return{v:e.getAttribute('data-v'),on:e.getAttribute('aria-selected')==='true',whole:r.left>=R.left-1&&r.right<=R.right+1,part:Math.min(r.right,R.right)-Math.max(r.left,R.left),h:r.height,cut:l.scrollWidth>l.clientWidth+0.5||e.scrollWidth>e.clientWidth+0.5}});
          return b});
        const b=await look(), whole=b.filter(z=>z.whole).length, next=b.find(z=>!z.whole);
        ok(b.some(z=>z.v==='snow'),'ASSUMPTION BROKEN: no Ski & snowboard in the switch');
        ok(whole>=3,x+': only '+whole+' whole');
        ok(next&&next.part>=20,x+': '+(next?Math.round(next.part)+' px of the next one':'no next one'));
        ok(b.every(z=>z.h>=44&&!z.cut),x+': a name is cut or a target is under 44 px');
        for(const v of ['snow','tabletennis','other']){
          await pg.evaluate(a=>viewSet(a[0],a[1]),[key,v]);await tab(x);
          const on=(await look()).find(z=>z.on);
          ok(on&&on.v===v&&on.whole&&!on.cut,x+': the chosen '+v+' is not whole: '+JSON.stringify(on));
        }
        await pg.evaluate(k=>viewSet(k,k==='sport.scope'?'gym':'all'),key);
      }
    });
    if(!P.clean())await t(lang+': no page errors',async()=>{throw new Error(P.errors.slice(0,3).join(' | '))});
    await P.close();
  }

  /* 1 and 3. Every screen and sheet the lint walks, on the 402×874 screen. */
  const P=await boot({lang:'en',seed:'lifter',clock:LINT_CLOCK,page:phone(402,874)});
  await P.page.addScriptTag({content:'window.__OFF='+fs.readFileSync(path.join(__dirname,'fixtures','real','off-products.json'),'utf8')});
  await inset(P,62);
  const bad=[];let n=0;
  for(const S of SCREENS.concat(CREW_SCREENS)){
    await P.page.evaluate(function([go,off]){eval(off);if(typeof SEARCH_ID!=='undefined'&&SEARCH_ID)try{closeSearch()}catch(e){}if(SHEET)closeSheet();/* eslint-disable no-eval */eval(go);render()},[S.go,CREW_OFF]);
    await P.page.waitForTimeout(60);n++;
    const b=await sweep(P,86);if(b.length)bad.push(S.id+' — '+b[0]);
  }
  await t('every screen ('+n+'): nothing readable or tappable above inset + 24, at rest and scrolled',async()=>{
    ok(n>80,'ASSUMPTION BROKEN: '+n+' screens');ok(!bad.length,bad.length+' screens:\n  '+bad.join('\n  '))});
  await t('the logger with the keyboard up: its totals under the fade',async()=>{
    await P.page.evaluate(function(){NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));render()});
    await P.keyboard(300);
    const r=await P.page.evaluate(()=>{document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}});return document.querySelector('.logbar').getBoundingClientRect().top});
    const b=await P.page.evaluate(ABOVE,86);await P.keyboard(0);
    ok(Math.abs(r-86)<=1,'the totals row at '+r);ok(!b.length,b.join(', '))});
  await t('every sheet: nothing of it above inset + 24',async()=>{
    const worse=[];let k=0;
    for(const S of SHEETS.concat(CREW_SHEETS)){
      await P.page.evaluate(function([go,off]){eval(off);if(SHEET)closeSheet();eval(go)},[S.go,CREW_OFF]);
      await P.page.waitForTimeout(60);k++;
      const b=await P.page.evaluate(ABOVE,86);if(b.length)worse.push(S.id+' — '+b.slice(0,2).join(', '));
    }
    ok(k>10,'ASSUMPTION BROKEN: '+k+' sheets');ok(!worse.length,worse.join('\n  '))});
  await P.close();

  const F=await boot({lang:'en',seed:'none',onboarded:false,page:phone(402,874)});
  await inset(F,62);
  await t('the first run: its top row under the fade',async()=>{const b=await sweep(F,86);ok(!b.length,b.join(' | '))});
  await F.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
