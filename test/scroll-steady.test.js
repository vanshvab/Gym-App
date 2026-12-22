/* OVERHUMAN — the Training screen does not move or redraw while it scrolls

   Ivan saw the Activity card tremble when the screen was scrolled. Checked
   here by scrolling the Training screen in small steps, with the Activity
   card on 3 mo, on SE / 13 / Pro Max:
     1. nothing in #view is added, removed or restyled by the scroll itself;
     2. the card keeps its place in the page (its top plus the scroll offset
        stays within 0.5 px) and its height does not change;
     3. no strip inside the card was scrolled sideways by the vertical scroll.
   Expected values need no formula: a still page has one position.

     node test/scroll-steady.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}
const DEVICES=[['SE',375,667],['13',390,844],['Pro Max',430,932]];

(async()=>{
  for(const [name,w,h] of DEVICES){
    await t('Statistics scroll is steady on '+name,async()=>{
      const P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:w,height:h},isMobile:true,hasTouch:true,deviceScaleFactor:2}});
      try{
        const pg=P.page;
        await P.screen("viewSet('stats.scope','gym');NAV=[];TAB='prog'",'.tile.act');
        await pg.evaluate(()=>{ST.settings.actRange='q';save();render()});
        await pg.waitForTimeout(600);
        await pg.evaluate(()=>{const a=document.querySelector('.tile.act');a.scrollIntoView({block:'start'});
          window.__log=[];window.__muts=[];
          const rec=()=>{const r=a.getBoundingClientRect();
            window.__log.push({top:r.top+scrollY,h:r.height,sx:[].map.call(a.querySelectorAll('*'),e=>e.scrollLeft).reduce((x,y)=>x+y,0)})};
          window.__rec=rec;
          window.__mo=new MutationObserver(m=>m.forEach(x=>window.__muts.push(x.type+':'+(x.target.className||x.target.id||x.target.tagName))));
          window.__mo.observe(document.getElementById('view'),{childList:true,subtree:true,attributes:true,characterData:true})});
        for(let i=0;i<14;i++){await pg.mouse.wheel(0,i<7?-24:24);await pg.waitForTimeout(70);await pg.evaluate(()=>window.__rec())}
        await pg.waitForTimeout(400);
        const L=await pg.evaluate(()=>({log:window.__log,muts:window.__muts}));
        const tops=L.log.map(x=>x.top),hs=L.log.map(x=>x.h),sx=L.log.map(x=>x.sx);
        ok(L.muts.length===0,'the scroll changed the page: '+L.muts.slice(0,4).join(', '));
        ok(Math.max(...tops)-Math.min(...tops)<=0.5,'card moved in the page by '+(Math.max(...tops)-Math.min(...tops)).toFixed(2)+' px');
        ok(Math.max(...hs)-Math.min(...hs)<=0.5,'card changed height');
        ok(Math.max(...sx)===Math.min(...sx),'a strip inside the card scrolled sideways');
      }finally{await P.close()}
    });
  }
  console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
