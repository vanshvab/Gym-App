/* OVERHUMAN — the breathing screens on a real iPhone's frame (ui/breath.js). Ivan, 22 Dec, with a screenshot of the
   start screen: «Поламано», «Треба допрацювати, покращити». The light ran through the letters of "Breathe in", the fifth
   length was cut in two by the bar, and the bar floated over the page.

   The safe areas are the browser's own (CDP): 47 px over a 390×844 screen, 62 over 402×874, 59 over 430×932, 34 below
   each; an iPhone SE has none. The path is read off the canvas, not asked of the code: at the end of a breath the light
   has walked all of it, so every solid pixel of the picture is path. The words are measured by their own line boxes.

     node test/breath-fit.test.js                                                                              */
const {boot}=require('./probe.js');
let pass=0,fail=0;
const t=async(n,f)=>{try{await f();pass++;console.log('  ok   '+n)}catch(e){fail++;console.log('  FAIL '+n+'\n       '+e.message)}};
const ok=(c,m)=>{if(!c)throw new Error(m)};
const PHONES=[[390,844,47,34],[402,874,62,34],[430,932,59,34],[375,667,0,0]];
const PATS=['box','slow','478'];
const START=k=>"ST.settings.sportRun='';viewSet('breath.pat','"+k+"');TAB='train';NAV=[{screen:'breath'}]";
const RUN=k=>"ST.settings.sportRun='meditate@'+(Date.now()-70000)+'@0@"+k+"-5';TAB='train';NAV=[{screen:'srun'}]";
/* Every word of the rhythm against every solid pixel of the path, with 8 px of air. In one go, so no frame comes between. */
const TOUCH=function(k){
  const el=document.getElementById('brstage'), cv=el.querySelector('canvas'), sec=breathOf(k).sec, cyc=brCycle(sec), draw=brPainter(el,sec);
  const b=el.querySelector('.brword b'), boxes=[]; let at=0;
  sec.forEach(function(d){if(!d)return;draw(at+d/2);at+=d;
    [b,el.querySelector('.brleft')].forEach(function(e){const g=document.createRange();g.selectNodeContents(e);const r=g.getBoundingClientRect();boxes.push([e.textContent,r.left-8,r.top,r.right+8,r.bottom])})});
  draw(cyc-.02);
  const c=cv.getBoundingClientRect(), s=cv.width/c.width, px=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data; let path=0; const hit={};
  for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++)if(px[(y*cv.width+x)*4+3]>115){path++;
    const X=c.left+x/s,Y=c.top+y/s; boxes.forEach(q=>{if(X>q[1]&&X<q[3]&&Y>q[2]&&Y<q[4])hit[q[0]]=1})}
  return{path:path,words:boxes.length,hit:Object.keys(hit)};
};
/* What the person reads and taps: inside the part of the screen the phone leaves free, and on top where it stands. */
const SEEN=function(a){
  const out=[], lo=a[0], hi=innerHeight-a[1];
  document.querySelectorAll('#view button,#view p,#view .k-flabel,#view .k-prog').forEach(function(e){
    const r=e.getBoundingClientRect(), n=(e.getAttribute('aria-label')||e.textContent).slice(0,24); if(!r.width||!r.height||(e.tagName==='P'&&!e.textContent))return;
    if(r.top<lo-.5||r.bottom>hi+.5)out.push(n+' '+Math.round(r.top)+'–'+Math.round(r.bottom)+' of '+lo+'–'+hi);
    else{const h=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);if(!h||!(h===e||e.contains(h)))out.push(n+' is covered')}});
  return out;
};
(async()=>{
  for(const lang of ['uk','en']){
    const p=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
    if(!p){console.log('SKIP: playwright is not installed here');process.exit(1)}
    const c=await p.page.context().newCDPSession(p.page), E=(f,a)=>p.page.evaluate(f,a);
    for(const [w,h,top,bottom] of PHONES){
      await p.page.setViewportSize({width:w,height:h});
      await c.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,topMax:top,bottom,bottomMax:bottom}}); await p.page.waitForTimeout(80);
      const got=await E(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;height:env(safe-area-inset-top);width:env(safe-area-inset-bottom)';document.body.appendChild(d);const r=[d.offsetHeight,d.offsetWidth];d.remove();return r});
      if(got[0]!==top||got[1]!==bottom)throw new Error('ASSUMPTION BROKEN: the page sees safe areas of '+got);
      const on=lang+' '+w+'×'+h;
      await t(on+': the light never touches a word, in any rhythm, before and during a session',async()=>{
        for(const k of PATS)for(const [n,js] of [['start',START(k)],['session',RUN(k)]]){
          await p.screen(js,'#brstage'); const r=await E(TOUCH,k);
          ok(r.path>400&&r.words>=4,'ASSUMPTION BROKEN: no path or no words read: '+JSON.stringify(r));
          ok(!r.hit.length,n+' '+k+': the path runs through '+r.hit.join(', '));
        }
      });
      await t(on+': everything is on the screen at once, clear of the edges and of each other',async()=>{
        for(const k of PATS)for(const [n,js] of [['start',START(k)],['session',RUN(k)]]){
          await p.screen(js,'#brstage'); await E(()=>scrollTo(0,0));
          const bad=await E(SEEN,[top,bottom]); ok(!bad.length,n+' '+k+': '+bad.slice(0,4).join('; '));
          const s=await E(()=>document.documentElement.scrollHeight-innerHeight); ok(s<=1,n+' '+k+': the page scrolls by '+s);
        }
      });
      await t(on+': the five lengths stand in one row',async()=>{
        await p.screen(START('box'),'#brstage');
        const rows=await E(()=>{const b=[...document.querySelectorAll('#view button')].filter(e=>/^\d+ (min|хв)$/.test(e.textContent));return[b.length,new Set(b.map(e=>Math.round(e.getBoundingClientRect().top))).size]});
        ok(rows[0]===5&&rows[1]===1,'lengths, rows: '+rows);
      });
    }
    await t(lang+': a very short window scrolls, and Start and its last line can still be reached',async()=>{
      await p.page.setViewportSize({width:375,height:520}); await p.screen(START('box'),'#brstage'); await E(()=>scrollTo(0,9999)); await p.page.waitForTimeout(80);
      const y=await E(()=>{const a=document.querySelector('#br_start').getBoundingClientRect(),b=[...document.querySelectorAll('#view p')].pop().getBoundingClientRect();return[a.bottom<=innerHeight,b.bottom<=a.top]});
      ok(y[0]&&y[1],JSON.stringify(y));
    });
    await t(lang+': no errors on the page',async()=>ok(p.clean(),p.errors.join(' ; ')));
    await p.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
