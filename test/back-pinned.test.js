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
   Since it moved out of the page into a layer of its own (#pinhost; why, and the frames of a scroll: back-steady):
     4. it leaves with its page and comes with the next one, in every frame of a slide, one button to a page;
     5. a redraw, the background's and a tap's, keeps the very button; another screen's Back has its own action;
     6. a sheet over the screen, and gone again, and the phone turned on its side leave it at its place;
     7. a keyboard and VoiceOver meet it before the page, and a screen without a Back has none.

     node test/back-pinned.test.js                                                                           */
const {boot}=require('./probe.js');
const {SCREENS,CREW_SCREENS,CREW_OFF,LINT_CLOCK}=require('./layout-lint.test.js');
let pass=0,fail=0;
function ok(c,m){if(!c)throw new Error(m)}
const Q=':is(#view,#pinhost) .k-back,:is(#view,#pinhost) .fs-back:not(.lk-del),.srchback,.chatback';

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
      const r=await pg.evaluate(()=>{const b=document.querySelector(':is(#view,#pinhost) .k-back,:is(#view,#pinhost) .fs-back'),sp=document.querySelector(':is(#view,#pinhost) .k-backsp');
        return b&&sp?[Math.round(b.getBoundingClientRect().top),Math.round(sp.getBoundingClientRect().top),Math.round(b.getBoundingClientRect().left),Math.round(sp.getBoundingClientRect().left)]:null});
      ok(r,id+': no Back or no room kept for it in its row');
      ok(Math.abs(r[0]-r[1])<=1&&Math.abs(r[2]-r[3])<=1,id+': at rest Back is at '+r[0]+','+r[2]+', its room in the row at '+r[1]+','+r[3]);
      pass++;
    }catch(e){fail++;console.log('FAIL rest '+id+': '+e.message)}
  }

  /* 4–7. The layer beside the page */
  const T=async(n,f)=>{try{await f();pass++}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}};
  const eq=(a,b,m)=>ok(JSON.stringify(a)===JSON.stringify(b),(m||'')+' '+JSON.stringify(a)+', not '+JSON.stringify(b));
  const at=()=>pg.evaluate(()=>{const b=document.querySelectorAll('#pinhost>*');if(b.length!==1)return b.length+' buttons';const r=b[0].getBoundingClientRect();return[r.left,r.top,r.width,r.height]});
  const open=async nav=>{await pg.evaluate(function(n){if(SHEET)closeSheet();ntFinish();TAB='me';NAV=n;render();window.scrollTo(0,0)},nav);await pg.waitForTimeout(120)};
  const PLACE=[18,CLEAR,44,44];
  /* every frame of a move: each page and the Back that is on it */
  const film=async act=>{
    await pg.evaluate(()=>{window.__film={on:true,f:[]};(function tick(){if(!__film.on)return;
      const v=document.getElementById('view'),g=document.querySelector('main.nt-ghost'),n=document.querySelector('#pinhost>*'),o=g&&g.querySelector('.pinhost>*'),x=e=>e?Math.round(e.getBoundingClientRect().left*10)/10:null;
      __film.f.push({v:x(v),n:x(n),nt:n&&n.getBoundingClientRect().top,g:x(g),o:x(o),ot:o&&o.getBoundingClientRect().top,all:document.querySelectorAll('.k-back').length});requestAnimationFrame(tick)})()});
    await act();await pg.waitForTimeout(450);
    return pg.evaluate(()=>{__film.on=false;return __film.f});
  };
  for(const [n,act,had] of [['a screen opened from a scrolled one',()=>pg.evaluate(()=>{const b=document.createElement('button');b.setAttribute('onclick',"go('setTrain')");document.body.append(b);b.click();b.remove()}),true],
    ['Back to it, at the scroll it had',()=>pg.tap('#pinhost>.k-back'),true]])
    await T(n+': each page keeps its own Back through the slide',async()=>{
      if(n[0]==='a'){await open([{screen:'settings'}]);await pg.evaluate(()=>window.scrollTo(0,240));await pg.waitForTimeout(80)}
      const F=await film(act), slid=F.filter(x=>x.g!=null);
      ok(slid.length>3,'ASSUMPTION BROKEN: '+slid.length+' frames of a slide');
      F.forEach((x,i)=>{ok(x.n!=null&&Math.abs(x.n-x.v-18)<=0.3&&Math.abs(x.nt-CLEAR)<=0.1,'frame '+i+': the page at '+x.v+', its Back at '+x.n+','+x.nt);
        if(x.g!=null)ok(x.o!=null&&Math.abs(x.o-x.g-18)<=0.3&&Math.abs(x.ot-CLEAR)<=0.1,'frame '+i+': the old page at '+x.g+', its Back at '+x.o+','+x.ot);
        ok(x.all===(x.g!=null?2:1),'frame '+i+': '+x.all+' Backs')});
      eq(await at(),PLACE,'after it');
      if(n[0]==='B')ok(await pg.evaluate(()=>NAV.length===1&&Math.abs(scrollY-240)<=1),'not back at the scroll');
    });
  /* The page that leaves carries a copy of its app bar: the new page's Back must not take its place from the copy. */
  for(const tab of ['train','food','prog'])await T('from the '+tab+' tab, which has an app bar, and back: Back stands at its place in every frame',async()=>{
    await pg.evaluate(function(x){if(SHEET)closeSheet();ntFinish();TAB=x;NAV=[];render();window.scrollTo(0,0)},tab);await pg.waitForTimeout(120);
    ok(await pg.evaluate(()=>!document.querySelector('body>.appbar').classList.contains('hide')),'ASSUMPTION BROKEN: no app bar here');
    const F=await film(()=>pg.evaluate(()=>{const b=document.createElement('button');b.setAttribute('onclick',"go('setTrain')");document.body.append(b);b.click();b.remove()}));
    ok(F.some(x=>x.g!=null),'ASSUMPTION BROKEN: nothing slid');
    /* The film starts before the tap: until it lands the tab stands there, with no Back and nothing leaving. */
    F.slice(F.findIndex(x=>x.n!=null||x.g!=null)).forEach((x,i)=>ok(x.n!=null&&Math.abs(x.nt-CLEAR)<=0.1&&Math.abs(x.n-x.v-18)<=0.3,'opened, frame '+i+': Back at '+x.n+','+x.nt+', the page at '+x.v));
    const G=await film(()=>pg.tap('#pinhost>.k-back')), H=G.filter(x=>x.g!=null);
    ok(H.length>3,'ASSUMPTION BROKEN: '+H.length+' frames of the way back');
    H.forEach((x,i)=>ok(x.o!=null&&Math.abs(x.ot-CLEAR)<=0.1&&Math.abs(x.o-x.g-18)<=0.3,'closed, frame '+i+': Back at '+x.o+','+x.ot));
  });
  await T('a redraw keeps the very button, focus and all; another screen brings its own action',async()=>{
    await open([{screen:'settings'},{screen:'setTrain'}]);
    const r=await pg.evaluate(()=>{const b=document.querySelector('#pinhost>*');b.focus();render();const a=document.querySelector('#pinhost>*')===b;renderBg();
      return[a,document.querySelector('#pinhost>*')===b,document.activeElement===b,document.querySelectorAll('.k-back').length]});
    eq(r,[true,true,true,1]);
    /* each screen's own markup says what its Back does: the docked one must do that and nothing else */
    const r2=await pg.evaluate(function(list){return list.map(function(n){NAV=n;const want=(viewFor(NAV[NAV.length-1],null).match(/class="k-pin[^>]*><button[^>]*onclick="([^"]*)"/)||[])[1];render();return[n[0].screen,want,document.querySelector('#pinhost>*').getAttribute('onclick')]})},
      [[{screen:'settings'}],[{screen:'lib'}],[{screen:'acts'}],[{screen:'crew'}]]);
    r2.forEach(x=>ok(x[1]&&x[1]===x[2],x[0]+': does '+x[2]+', the screen says '+x[1]));
  });
  await T('a sheet over the screen covers Back; closed, it stands where it stood',async()=>{
    await open([{screen:'settings'}]);await pg.evaluate(()=>window.scrollTo(0,200));
    await pg.evaluate(()=>sheet('<h3>One</h3><p>Two</p>'));await pg.waitForTimeout(500);
    ok(await pg.evaluate(()=>{const r=document.querySelector('#pinhost>*').getBoundingClientRect(),h=document.elementFromPoint(r.left+22,r.top+22);return!!h&&!!h.closest('#scrim')}),'Back can be tapped through the veil');
    await pg.evaluate(()=>closeSheet());await pg.waitForTimeout(700);eq(await at(),PLACE)});
  await T('turned on its side and back, it keeps to the content\'s edge',async()=>{
    await open([{screen:'settings'}]);
    const edge=()=>pg.evaluate(()=>[document.querySelector('#pinhost>*').getBoundingClientRect().left,document.querySelector('#view .k-screen').getBoundingClientRect().left].map(Math.round));
    for(const [w,h] of [[844,390],[390,844]]){await pg.setViewportSize({width:w,height:h});await pg.waitForTimeout(250);const e=await edge();ok(Math.abs(e[0]-e[1])<=1,w+' wide: Back at '+e[0]+', the content at '+e[1])}
    eq(await at(),PLACE)});
  await T('first for a keyboard and VoiceOver; a tab of its own has no Back',async()=>{
    await open([{screen:'settings'}]);
    ok(await pg.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>b.getClientRects().length)[0]===document.querySelector('#pinhost>*')),'something comes before Back');
    await open([]);eq(await at(),'0 buttons')});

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
