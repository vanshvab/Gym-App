/* OVERHUMAN — "the animation is not smooth" and the empty room above the pad

   Ivan, 14 Dec (iPhone screen recording of the food card, English, light):
   «Не плавно працює анімація». Measured frame by frame: the number pad slides
   up from below in 180 ms while the "1 serving ⌄ | Add" bar jumped at once to
   where it ends — 248, 211, 177 … 2 px of the page showed between the bar and
   the rising pad; dragging the page put the pad away by sliding it down while
   the bar dropped at once under it (the pad over the bar by 158, 137 … px).
   And with the pad up the field stood 46 pt above the pad on his iPhone, 34 of
   them the home-indicator room the bar keeps on the bottom edge — but the pad
   covers the home indicator. On the before/after pictures, 15 Dec: «Ок».

   What is held, through the running app (test/probe.js), iPhone SE / 13 /
   Pro Max, English and Ukrainian:
   1. every frame of the pad coming up — when the card opens and on a tap on
      the amount — and of the pad dragged away, the bar's bottom is the pad's
      top (±1 px): nothing of the page between them, the pad never over the bar;
   2. with the iPhone's 34 px home-indicator inset (desktop Chromium reports
      0, so the inset is set the way index.html sets it, in --safe-b), the
      amount field stands the bar's own 12 px above the pad; with the pad away
      the bar still keeps the 34 px over the home indicator.
   Real Open Food Facts reply 7039010019811 (Grandiosa, a serving of 520 g).

     node test/food-pad-bar-step.test.js
   @serial: it reads an animation frame by frame; under a parallel run a frame can be dropped, never a gap made
*/
const {boot,must}=require('./probe.js');
const RAW=require('./fixtures/real/off-products.json')['7039010019811'];
let pass=0,fail=0;
function t(n,c,why){if(c){pass++;console.log('PASS '+n)}else{fail++;console.log('FAIL '+n+(why?': '+why:''))}}
const PHONES={'iPhone SE':{width:375,height:667},'iPhone 13':{width:390,height:844},'iPhone 15 Pro Max':{width:430,height:932}};
const INSET=34;

(async()=>{
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'lifter',clockRun:'2026-12-15T08:00:00',page:{viewport:PHONES['iPhone 13'],hasTouch:true,isMobile:true,deviceScaleFactor:2}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
    const cdp=await pg.context().newCDPSession(pg);
    const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
    /* every frame until the pad is still (or gone): pad top − bar bottom */
    await ev(()=>{window.padGaps=()=>new Promise(res=>{const out=[];let n=0;
      const f=()=>{const b=document.querySelector('.k-bar'),p=document.getElementById('kpad');
        if(p&&b)out.push(+(p.getBoundingClientRect().top-b.getBoundingClientRect().bottom).toFixed(1));
        if(++n<40&&p)requestAnimationFrame(f);else res(out)};requestAnimationFrame(f)})});
    const open=async()=>{await ev(r=>{ST.food.log=[];save();if(SHEET)closeSheet();NAV=[];setTab('food');render();
      FMEAL=null;FMEALT=null;FHOUR=null;window.__g=null;openPortion(offFood(r));
      /* the pad comes up in the task after the draw (openPortion's setTimeout) */
      setTimeout(()=>{window.__g=padGaps()},0)},RAW);
      return ev(()=>new Promise(res=>{const w=()=>window.__g?window.__g.then(res):setTimeout(w,5);w()}))};
    for(const ph of Object.keys(PHONES)){
      await pg.setViewportSize(PHONES[ph]);
      const tag=ph+', '+lang;
      /* 1a. the card opens with the pad coming up */
      const g1=await open();
      must(await ev(()=>!!document.querySelector('.k-bar .pfslim')&&!!document.getElementById('kpad')),'the food card with its bar and the pad up');
      must(g1.length>=8,'the pad\'s rise was read frame by frame ('+g1.length+' frames)');
      /* 1b. put away, then a tap on the amount brings it up again */
      await ev(()=>padClose());await pg.waitForTimeout(100);
      await pg.tap('#pf_q');
      const g2=await ev(()=>padGaps());
      /* 1c. a drag of the page takes it down */
      const y=Math.round(PHONES[ph].height*0.3);
      await touch('touchStart',100,y);for(const d of [12,30,50,70]){await touch('touchMove',100,y+d);await pg.waitForTimeout(16)}
      await ev(()=>{window.__g=padGaps()});await touch('touchEnd',100,y+70);
      const g3=await ev(()=>__g);await pg.waitForTimeout(300);
      must(g3.length>=5&&!(await ev(()=>!!document.getElementById('kpad'))),'the drag took the pad away, read for '+g3.length+' frames');
      const off=a=>a.filter(v=>Math.abs(v)>1);
      t(tag+': the Add bar rides on the number pad as it rises with the card, as it rises on a tap and as it is dragged away — no page between them, never under the pad',
        !off(g1).length&&!off(g2).length&&!off(g3).length,
        'pad top − bar bottom, px: opening '+g1.join(',')+' | tap '+g2.join(',')+' | drag '+g3.join(','));

      /* 2. the home-indicator inset */
      await ev(i=>{let s=document.getElementById('t-inset');if(!s){s=document.createElement('style');s.id='t-inset';document.head.appendChild(s)}
        s.textContent=':root{--safe-b:'+i+'px}'},INSET);
      await open();await P.settled();
      const up=await ev(()=>{const f=document.querySelector('.k-bar .fdamt').getBoundingClientRect(),p=document.getElementById('kpad').getBoundingClientRect(),
        b=document.querySelector('.k-bar').getBoundingClientRect();return{field:Math.round(p.top-f.bottom),bar:Math.round(p.top-b.bottom)}});
      await ev(()=>padClose());await pg.waitForTimeout(100);
      const away=await ev(()=>{const f=document.querySelector('.k-bar .fdamt').getBoundingClientRect();return{field:Math.round(innerHeight-f.bottom),barPb:getComputedStyle(document.querySelector('.k-bar')).paddingBottom}});
      t(tag+': no empty room above the number pad — the amount field stands the bar\'s 12 px above it, the home indicator\'s '+INSET+' px kept only with the pad away',
        up.field===12&&up.bar===0&&away.field===12+INSET&&away.barPb===(12+INSET)+'px',
        'pad up: field '+up.field+' px above the pad, bar '+up.bar+'; pad away: field '+away.field+' px above the edge, bar padding '+away.barPb);
      await ev(()=>{const s=document.getElementById('t-inset');if(s)s.remove()});
    }
    if(!P.clean())t(lang+': no page errors',false,P.errors.join(' | '));
    await P.browser.close().catch(()=>{});
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log(e.stack||e);console.log('\n0 passed, 1 failed');process.exit(1)});
