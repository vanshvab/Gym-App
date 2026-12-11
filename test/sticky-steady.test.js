/* OVERHUMAN — nothing pinned shakes while the page scrolls, anywhere

   What Ivan saw (12 Dec 00:10, iPhone, beta, light, Sport › Gym, a screen recording): «why does it SHAKE when
   scrolling? NOTHING may shake». The pinned mode switch (c9ceb4c) was a second position:sticky layer under the
   sticky app bar, 8 px below it: an iPhone composites two sticky layers apart and they drift 1–3 px against each
   other while the page scrolls (the logger's totals shook the same way on 7 Dec, index.html), and the 8 px between
   them showed the page scrolling through above the switch. Now the switch is a row OF the app bar (segDock).

   Every tab of both designs (each mode of the beta's switches), the logger, on iPhone SE / 13 / Pro Max, English
   (the main language) and Ukrainian on the 13:
     1. one pinned layer at the top: nothing in the page is position:sticky to the top but the app bar — a second
        one is the iPhone drift itself, which a desktop browser does not show (the rule that blocks it);
     2. nothing shows through between the header and what is pinned under it: points in the band between the
        app bar's bottom and the top of any other top-pinned element hit only the bar, that element or the page
        background, never content;
     3. steady while scrolled: small steps (one frame each) and a touch fling (Input.synthesizeScrollGesture, the
        compositor's own scroll) — every pinned or fixed element's top, read every animation frame once it is
        pinned, never moves more than 0.5 px; the app bar's height never changes.
   Put back the switch as its own sticky layer (c9ceb4c) and 1 and 2 are red.

     node test/sticky-steady.test.js                                                                     */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}

const BETA="ST.settings.newDesign=true;NAV=[];";
const OLD="ST.settings.newDesign=false;NAV=[];";
const SCREENS=[
  ['beta health',BETA+"TAB='health'"],
  ...['gym','bike','run','swim','other'].map(s=>['beta sport '+s,BETA+"viewSet('sport.scope','"+s+"');TAB='train'"]),
  ...['log','strategy','recipes'].map(s=>['beta food '+s,BETA+"viewSet('food.scope','"+s+"');TAB='food'"]),
  ...['all','gym','bike','run','swim','other'].map(s=>['beta analytics '+s,BETA+"viewSet('stats.scope','"+s+"');TAB='prog'"]),
  ['beta more',BETA+"TAB='me'"],
  ['training',OLD+"TAB='train'"],['food',OLD+"TAB='food'"],['progress',OLD+"TAB='prog'"],['more',OLD+"TAB='me'"],
  ['logger',OLD+"ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m))"]
];
const RUNS=[['SE',375,667,'en'],['13',390,844,'en'],['Pro Max',430,932,'en'],['13',390,844,'uk']];

/* In the page: what is pinned, and the checks that need no scrolling */
function layers(){
  const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden'};
  const inLayer=e=>e.closest('#scrim,.srch,nav.tabbar,#tabbar');
  const all=[...document.querySelectorAll('body *')].filter(e=>!inLayer(e)&&vis(e));
  const top=all.filter(e=>{const c=getComputedStyle(e);return c.position==='sticky'&&c.top!=='auto'});
  const fixed=[...document.querySelectorAll('body *')].filter(e=>vis(e)&&getComputedStyle(e).position==='fixed');
  const name=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\s+/).join('.'):'');
  return{top,fixed,name};
}
function staticChecks(){
  const {top,name}=layers();
  const bar=document.querySelector('.appbar');
  const barOn=bar&&getComputedStyle(bar).display!=='none';
  const extra=top.filter(e=>e!==bar).map(name);
  /* the band between the header and each other top-pinned element, after scrolling so they are pinned */
  const max=document.documentElement.scrollHeight-innerHeight;
  window.scrollTo(0,Math.min(max,900));
  const bb=barOn?bar.getBoundingClientRect().bottom:0, seen=[];
  top.filter(e=>e!==bar).forEach(function(e){
    const et=e.getBoundingClientRect().top;
    for(let y=Math.ceil(bb)+0.5;y<et-0.5;y+=2)for(const x of [12,innerWidth/4,innerWidth/2,innerWidth*3/4,innerWidth-12]){
      const h=document.elementFromPoint(x,y);
      if(h&&h!==document.documentElement&&h!==document.body&&!(bar&&bar.contains(h))&&!e.contains(h)){seen.push(name(h)+' at y '+Math.round(y));return}
    }
  });
  window.scrollTo(0,0);
  return{extra,seen,barH:barOn?bar.getBoundingClientRect().height:0};
}
/* records every pinned or fixed element's top every animation frame while fn scrolls the page */
function recordStart(){
  const {top,fixed,name}=layers();
  const els=top.concat(fixed), log=els.map(()=>[]), bar=document.querySelector('.appbar'), bh=[];
  const pinAt=els.map(e=>{const c=getComputedStyle(e);return c.position==='sticky'?parseFloat(c.top):null});
  window.__rec={stop:false};
  (function tick(){if(window.__rec.stop)return;
    els.forEach((e,i)=>log[i].push(e.getBoundingClientRect().top));
    if(bar)bh.push(bar.getBoundingClientRect().height);
    requestAnimationFrame(tick)})();
  window.__rec.done=function(){window.__rec.stop=true;
    const bad=[];
    els.forEach(function(e,i){
      /* from the first frame it is pinned (at its sticky top; a fixed element always is), it may not move */
      const L=log[i], k=pinAt[i]==null?0:L.findIndex(v=>Math.abs(v-pinAt[i])<=0.5);
      if(k<0)return;
      for(let j=k+1;j<L.length;j++)if(Math.abs(L[j]-L[j-1])>0.5){bad.push(name(e)+' moved '+(L[j]-L[j-1]).toFixed(2)+' px at frame '+j);break}
    });
    const hb=bh.length?Math.max(...bh)-Math.min(...bh):0;
    return{bad,hb,frames:log[0]?log[0].length:0,n:els.length};
  };
}

(async()=>{
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true}});
    if(!P){console.log('SKIP no browser');process.exit(1)}
    const pg=P.page, cdp=await pg.context().newCDPSession(pg);
    await pg.addScriptTag({content:layers.toString()+staticChecks.toString()+recordStart.toString()});
    for(const [dev,w,h,l] of RUNS){
      if(l!==lang)continue;
      await pg.setViewportSize({width:w,height:h});
      for(const [nm,go] of SCREENS){
        const at=lang+' · '+dev+' · '+nm;
        await pg.evaluate(function(go){if(SHEET)closeSheet();eval(go);render();window.scrollTo(0,0);
          /* a page too short to scroll gets room at its end, so what is pinned is measured pinned */
          const v=document.getElementById('view');if(document.documentElement.scrollHeight-innerHeight<1200)v.insertAdjacentHTML('beforeend','<div id="steadypad" style="height:1400px"></div>')},go);
        await pg.waitForTimeout(150);
        const s=await pg.evaluate(()=>staticChecks());
        await t(at+': one pinned layer at the top (the app bar), nothing shows through under the header',async()=>{
          ok(!s.extra.length,'a second sticky layer: '+s.extra.join(', '));
          ok(!s.seen.length,'content between the header and a pinned element: '+s.seen.join('; '));
        });
        await t(at+': steady while scrolling — small steps and a touch fling, nothing pinned moves > 0.5 px',async()=>{
          await pg.evaluate(()=>recordStart());
          for(let i=0;i<24;i++){await pg.evaluate(()=>new Promise(r=>{window.scrollBy(0,23);requestAnimationFrame(()=>r())}))}
          await cdp.send('Input.synthesizeScrollGesture',{x:Math.round(w/2),y:Math.round(h*0.6),yDistance:-900,speed:2400,gestureSourceType:'touch'});
          await cdp.send('Input.synthesizeScrollGesture',{x:Math.round(w/2),y:Math.round(h*0.4),yDistance:500,speed:1800,gestureSourceType:'touch'});
          await pg.waitForTimeout(250);
          const r=await pg.evaluate(()=>window.__rec.done());
          ok(r.frames>20,'ASSUMPTION BROKEN: only '+r.frames+' frames recorded');
          ok(!r.bad.length,r.bad.join('; '));
          ok(r.hb<=0.5,'the app bar changed height by '+r.hb.toFixed(2)+' px');
        });
        await pg.evaluate(()=>{const p=document.getElementById('steadypad');if(p)p.remove();window.scrollTo(0,0)});
      }
    }
    if(P.errors.length){fail++;console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '))}
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
