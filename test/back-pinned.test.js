/* OVERHUMAN — Back stays on the screen while the page scrolls, on the tab bar's glass, a rectangle with rounded corners.

   Ivan, 28 Dec: «Всюди всі стрілочки назад мають бути закріплені при скролі … І мають бути вони в цьому в прямокутному
   шейпі з закругленими краями», then «з прозорим бекграундом, таким самим заблюреним, як і меню. Тобто завжди. Один
   стиль всюди». Before this, Back scrolled away with the page on about 250 of the lint's screens.

   WHAT THIS CHECKS, on every screen of the layout lint (and the friends' screens) that has a Back:
     1. scrolled down (600 px, or as far as the page goes), Back is inside the window, under the status bar's clear
        line, and the browser's own hit test finds it in its middle (nothing covers it);
     2. it is the kit's glass: a backdrop blur, a see-through background, a corner radius above 0 and under 45 % of
        its short side (no circle), 44 px to the finger;
     3. at rest it stands where it stood before it was pinned: its top no lower than the first line of the screen's
        title or content after it (the strip that holds it takes no room).
   And on a computer (1440 × 900) the same on Settings and a program page.

     node test/back-pinned.test.js                                                                           */
const {boot}=require('./probe.js');
const {SCREENS,CREW_SCREENS,CREW_OFF,LINT_CLOCK}=require('./layout-lint.test.js');
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m)}
const Q='#view .k-back,#view .fs-back:not(.lk-del),.srchback,.chatback';

const LOOK=function(a){
  const Q=a.q, top=a.clear;
  /* a popup's dimmed veil over the whole screen covers Back on purpose */
  const cover=e=>{for(let p=e;p;p=p.parentElement){const c=getComputedStyle(p),r=p.getBoundingClientRect();
    if((c.position==='fixed'||c.position==='absolute')&&r.width>=innerWidth*0.9&&r.height>=innerHeight*0.9&&!p.contains(document.querySelector(Q)))return true}return false};
  const bs=[...document.querySelectorAll(Q)].filter(b=>b.offsetParent&&getComputedStyle(b).visibility==='visible');
  if(!bs.length)return null;
  const b=bs[0], cs=getComputedStyle(b), r0=b.getBoundingClientRect();
  /* at rest: a title under Back stands at least --sp-2 below it (the lint leaves the pinned layer to this test) */
  let glued='';
  document.querySelectorAll('h1,h2,h3,.ptitle,.k-title,.fs-h1').forEach(function(hd){if(!hd.offsetParent)return;const hr=hd.getBoundingClientRect();
    const hx=Math.min(r0.right,hr.right)-Math.max(r0.left,hr.left);const gap=hr.top-r0.bottom;
    if(hx>=8&&hr.top>r0.top&&gap<7.5&&!glued)glued=hd.tagName+' '+gap.toFixed(1)});
  const max=document.scrollingElement.scrollHeight-innerHeight;
  window.scrollTo(0,Math.min(600,Math.max(0,max)));
  const r=b.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2, h=document.elementFromPoint(x,y);
  const out={cls:b.className,scrolled:Math.round(scrollY),top:Math.round(r.top),bottom:Math.round(r.bottom),
    hit:!!h&&(h===b||b.contains(h)||cover(h)), w:Math.round(r.width), hgt:Math.round(r.height),
    blur:/blur\(/.test(cs.backdropFilter||cs.webkitBackdropFilter||''), bg:cs.backgroundColor,
    rad:parseFloat(cs.borderTopLeftRadius)||0, restTop:Math.round(r0.top), glued};
  window.scrollTo(0,0);
  return out;
};

(async()=>{
  const P=await boot({lang:'uk',seed:'lifter',clock:LINT_CLOCK,page:{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('FAIL playwright missing\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  /* the iPhone 13's safe area, so the clear line is a real one: 47 + 24 (test/top-clear.test.js) */
  const c=await pg.context().newCDPSession(pg);
  await c.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:47,bottom:34}});
  const CLEAR=47+24;
  await pg.evaluate(()=>{window.__ST0=JSON.stringify(ST)});
  let seen=0, scrolledSeen=0;
  const check=async(id,go,clear)=>{
    await pg.evaluate(function(a){eval(a.off);
      if(typeof closeSearch==='function'&&typeof SEARCH_ID!=='undefined'&&SEARCH_ID)try{closeSearch()}catch(e){}
      if(SHEET)closeSheet();ST.settings.lang='uk';ST.settings.newDesign=false;eval(a.go);render();window.scrollTo(0,0)},{go,off:CREW_OFF});
    await pg.waitForTimeout(160);
    const r=await pg.evaluate(LOOK,{q:Q,clear});
    if(!r)return;
    seen++; if(r.scrolled>=100)scrolledSeen++;
    try{
      ok(r.top>=clear-1&&r.bottom<=844,'scrolled '+r.scrolled+' px, Back is at '+r.top+'…'+r.bottom+' (clear line '+clear+')');
      ok(r.hit,'scrolled '+r.scrolled+' px, something covers Back');
      ok(r.blur,'Back has no blur behind it (not the tab bar glass): '+r.cls);
      ok(!/rgba?\([^)]*,\s*1\)$/.test(r.bg)&&!/^rgb\(/.test(r.bg),'Back is not see-through: '+r.bg);
      ok(r.rad>0&&r.rad<0.45*Math.min(r.w,r.hgt),'Back corner '+r.rad+' px on '+r.w+'×'+r.hgt+' (a rectangle with rounded corners, never a circle)');
      ok(!r.glued,'at rest a title sits right under Back: '+r.glued);
      ok(r.w>=44&&r.hgt>=44,'Back is '+r.w+'×'+r.hgt+', under 44 px');
      pass++;
    }catch(e){fail++;console.log('FAIL '+id+': '+e.message)}
  };
  for(const S of SCREENS.concat(CREW_SCREENS||[])){
    if(S.id.startsWith('sheet:'))continue;
    try{await check(S.id,S.go,CLEAR)}catch(e){/* a screen that cannot open on the fixture is the lint's business */}
  }
  /* the sweep itself must have found the screens it claims: a selector gone wrong would pass everything */
  try{ok(seen>=200&&scrolledSeen>=120,'only '+seen+' screens with a Back, '+scrolledSeen+' of them long enough to scroll');pass++}
  catch(e){fail++;console.log('FAIL sweep: '+e.message)}

  /* at rest nothing moved: Back's top equals the screen head's top (the strip holding it has no height) */
  for(const [id,go] of [['settings',"NAV=[{screen:'settings'}]"],['lib',"NAV=[{screen:'lib'}]"],['setTrain',"NAV=[{screen:'settings'},{screen:'setTrain'}]"]]){
    try{
      await pg.evaluate(function(g){if(SHEET)closeSheet();eval(g);render();window.scrollTo(0,0)},go);await pg.waitForTimeout(160);
      const r=await pg.evaluate(()=>{const b=document.querySelector('#view .k-back,#view .fs-back'),sp=document.querySelector('#view .k-backsp');
        return b&&sp?[Math.round(b.getBoundingClientRect().top),Math.round(sp.getBoundingClientRect().top),Math.round(b.getBoundingClientRect().left),Math.round(sp.getBoundingClientRect().left)]:null});
      ok(r,id+': no Back or no room kept for it in its row');
      ok(Math.abs(r[0]-r[1])<=1&&Math.abs(r[2]-r[3])<=1,id+': at rest Back is at '+r[0]+','+r[2]+', its room in the row at '+r[1]+','+r[3]);
      pass++;
    }catch(e){fail++;console.log('FAIL rest '+id+': '+e.message)}
  }

  /* a computer */
  await c.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,bottom:0}});
  await pg.setViewportSize({width:1440,height:900});
  for(const [id,go] of [['desk settings',"NAV=[{screen:'settings'},{screen:'setTrain'}]"],['desk lib',"NAV=[{screen:'lib'}]"],['desk ex',"NAV=[{screen:'ex',params:{id:'s_bench_press'}}]"]]){
    try{
      await pg.evaluate(function(g){if(SHEET)closeSheet();eval(g);render();window.scrollTo(0,0)},go);await pg.waitForTimeout(300);
      const r=await pg.evaluate(LOOK,{q:Q,clear:0});
      ok(r,id+': no Back drawn on a computer');
      ok(r.top>=0&&r.bottom<=900&&r.hit,id+': scrolled '+r.scrolled+', Back at '+r.top+' hit '+r.hit);
      ok(r.blur&&r.rad>0,id+': not the glass rectangle');
      pass++;
    }catch(e){fail++;console.log('FAIL '+id+': '+e.message)}
  }
  await P.close();
  console.log(pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
