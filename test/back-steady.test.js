/* OVERHUMAN — Back does not move by a hair while the page scrolls, on any screen

   Reported from an iPhone, 28 Dec, the day Back was pinned: «Вона дрижить при скролі. Вона не має дрижати при скролі
   ніколи». The pinned Back was position:sticky inside the page. WebKit scrolls the page's layer on its own thread and
   puts a sticky layer back a moment later, so on the glass it stood 1-3 px off on many frames, while the page itself
   measured the same place on every one of them. (Filmed in WebKitGTK 2.52, the same scrolling thread: sticky, and even
   fixed inside main, shook; fixed beside the page it held as still as the tab bar.)

   So the frame-by-frame half of this test cannot see that fault in Chromium, and the structural half exists for it:
     1. structure: Back stands in a fixed layer that is a child of the body, outside the page that scrolls, in whole
        pixels, and nothing at all in the page is stuck to the top by the scroll;
     2. frames: under a real finger (a slow drag, a flick with its momentum up, a flick back, a pull past the top) the
        button's box, read on every animation frame, is the same to 0 px, and it is one and the same button.
   Every screen of the layout lint with a Back, on an iPhone 13 in the dark theme; the SE and the Pro Max, light, are
   files of their own (back-steady-se, back-steady-max), each walked by four pages side by side.

     node test/back-steady.test.js                                                                                */
const {boot}=require('./probe.js');
const {SCREENS,CREW_SCREENS,CREW_OFF,LINT_CLOCK}=require('./layout-lint.test.js');

const Q='#pinhost>*,#view .k-pin>*,#view .srchback,#view .chatback';
const PLACE=function(q){
  const b=[...document.querySelectorAll(q)].find(e=>e.getClientRects().length); if(!b)return null;
  const bad=[], v=document.getElementById('view'), r=b.getBoundingClientRect(), page=document.scrollingElement;
  const own=b.matches('.srchback,.chatback');       // the search and a chat are full-screen layers with a head of their own
  if(!own){
    let host=b;while(host&&getComputedStyle(host).position!=='fixed'){if(getComputedStyle(host).position==='sticky'){bad.push('Back hangs on a sticky box');break}host=host.parentElement}
    if(!host)bad.push('Back is not in a fixed layer');
    else if(host.parentElement!==document.body)bad.push('the layer of Back is not a child of the body');
    if(v.contains(b))bad.push('Back is inside the page that scrolls');
    v.querySelectorAll('*').forEach(e=>{const c=getComputedStyle(e);if(c.position==='sticky'&&c.top!=='auto'&&e.getClientRects().length)bad.push('stuck to the top by the scroll: '+e.className)});
  }
  if(!own&&(r.left%1||r.top%1))bad.push('not on whole pixels: '+r.left+','+r.top);
  return{bad,room:own?0:page.scrollHeight-innerHeight};
};
const WATCH=function(q){
  const W=window.__bw={at:[],ys:new Set(),on:true,b:null};
  const box=()=>{const b=[...document.querySelectorAll(q)].find(e=>e.getClientRects().length);if(!b)return'gone';if(W.b&&W.b!==b)return'another button';W.b=b;
    const r=b.getBoundingClientRect();return[r.left,r.top,r.width,r.height].join()};
  (function tick(){if(!W.on)return;W.at.push(box());W.ys.add(Math.round(scrollY));requestAnimationFrame(tick)})();
};

async function walk(list,o){
  const out={seen:0,moved:0,frames:0,bad:[]};
  const P=await boot({lang:'en',seed:'lifter',clock:LINT_CLOCK,page:{viewport:{width:o.w,height:o.h},deviceScaleFactor:1,isMobile:true,hasTouch:true,colorScheme:o.theme,timezoneId:'Europe/Oslo'}});
  if(!P){out.bad.push('playwright is not installed here');return out}
  const pg=P.page, c=await pg.context().newCDPSession(pg);
  if(o.top)await c.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:o.top,bottom:34}});
  const touch=(type,x,y)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  const drag=async(x,y,dy,n,ms)=>{await touch('touchStart',x,y);for(let i=1;i<=n;i++){await touch('touchMove',x,y+dy*i/n);await pg.waitForTimeout(ms)}await touch('touchEnd')};
  for(const S of list){
    try{await pg.evaluate(function(a){eval(a.off);
      if(typeof closeSearch==='function'&&typeof SEARCH_ID!=='undefined'&&SEARCH_ID)try{closeSearch()}catch(e){}
      if(SHEET)closeSheet();ST.settings.newDesign=false;eval(a.go);render();window.scrollTo(0,0)},{go:S.go,off:CREW_OFF})}
    catch(e){continue}                         // a screen that cannot open on the fixture is the lint's business
    await pg.waitForTimeout(60);
    const s=await pg.evaluate(PLACE,Q); if(!s)continue;
    out.seen++; s.bad.forEach(b=>out.bad.push(S.id+': '+b));
    if(s.room<60)continue;
    await pg.evaluate(WATCH,Q);
    /* the middle of the page as a thumb does it; where that lands on something that takes the drag for itself, its margin */
    for(const x of [Math.round(o.w/2),6]){
      const y=Math.round(o.h*0.62);
      await drag(x,y,-42,7,10);                // slow
      await drag(x,y,-260,5,6);                // a flick, and its momentum
      await pg.waitForTimeout(150);
      await drag(x,y-200,320,5,6);             // back
      await pg.waitForTimeout(90);
      if(await pg.evaluate(()=>__bw.ys.size>1))break;
    }
    await pg.evaluate(()=>window.scrollTo(0,0));
    await drag(Math.round(o.w/2),Math.round(o.h*0.4),120,5,8);   // pulled past the top
    const r=await pg.evaluate(()=>{__bw.on=false;return{n:__bw.at.length,ys:__bw.ys.size,at:[...new Set(__bw.at)]}});
    out.frames+=r.n; if(r.ys>1)out.moved++;
    if(r.at.length!==1)out.bad.push(S.id+': the box of Back changed while scrolling: '+r.at.slice(0,4).join(' → '));
  }
  if(P.errors.length)out.bad.push('page errors: '+P.errors.slice(0,3).join(' | '));
  await P.close();
  return out;
}
async function main(o){
  const all=SCREENS.concat(CREW_SCREENS||[]).filter(S=>!S.id.startsWith('sheet:')), n=4;
  const R=await Promise.all(Array.from({length:n},(_,i)=>walk(all.filter((x,k)=>k%n===i),o)));
  const sum=k=>R.reduce((a,r)=>a+r[k],0), bad=[].concat(...R.map(r=>r.bad));
  let pass=0,fail=0;
  const t=(n,ok,why)=>{if(ok){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+': '+why)}};
  t(o.name+': every screen with a Back was walked, and scrolled where it is long enough',sum('seen')>=o.seen&&sum('moved')>=o.moved&&sum('frames')>sum('moved')*20,
    sum('seen')+' screens, '+sum('moved')+' scrolled, '+sum('frames')+' frames');
  t(o.name+': Back stands outside the scroll and does not move by a pixel ('+sum('seen')+' screens, '+sum('moved')+' scrolled, '+sum('frames')+' frames)',!bad.length,bad.length+'\n  '+bad.slice(0,30).join('\n  '));
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
}
module.exports={main};
if(require.main===module)main({name:'iPhone 13, dark',w:390,h:844,top:47,theme:'dark',seen:350,moved:220});
