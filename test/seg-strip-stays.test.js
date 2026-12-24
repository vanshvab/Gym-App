/* OVERHUMAN — the sports switch stays where it was slid when a sport is tapped

   What Ivan saw (24 Dec, a screen recording of Analytics: «Ти не виправив слайдер… Ось проблема. Вона не зникла»):
   he slid the switch to Run, Swim, Hiking, tapped one, and the strip jumped back to Overall, Gym, Bike and then
   slid again to the one he had tapped. Every tap. On a tab whose header is hidden (Analytics, Food) render() hides
   the app bar until segDock() shows it again with the switch, and a box laid out hidden loses its sideways scroll.
   The second thing in it: after the jump stopped, a tap beside the last item still moved the strip by 16 px and
   back, because the pill, while it slides, is as wide as the item it leaves and the strip snapped to that.

   Checked in the running app (test/probe.js), English and Ukrainian, on Analytics and on Sport:
     slid to its end, a tap on another item in view: the strip does not move on any frame of the slide (±1 px).

     node test/seg-strip-stays.test.js                                                                    */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function ok(c,m){if(!c)throw new Error(m)}

const MODES='bike,snow,run,swim,hike,other';
const TABS=[['prog','stats.scope'],['train','sport.scope']];

(async()=>{
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',page:{viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true}});
    if(!P){console.log('SKIP no browser');process.exit(1)}
    const pg=P.page;
    await pg.emulateMedia({reducedMotion:'no-preference'});
    for(const [tab,key] of TABS){
      /* the tab drawn with six sports on, its switch slid to the end */
      const at=await pg.evaluate(function(a){
        ST.settings.sportModes=a.modes;save();viewSet(a.key,a.key==='stats.scope'?'all':'gym');NAV=[];TAB=a.tab;render();window.scrollTo(0,0);
        const s=document.querySelector('#barSeg .k-segstrip');
        if(!s)return null;
        s.scrollLeft=s.scrollWidth;
        return{x:s.scrollLeft,w:s.clientWidth,sw:s.scrollWidth}},{modes:MODES,key,tab});
      if(!at||at.sw<=at.w+1)throw new Error('ASSUMPTION BROKEN: '+tab+' has no switch that slides ('+JSON.stringify(at)+')');
      if(at.x<=0)throw new Error('ASSUMPTION BROKEN: the strip on '+tab+' could not be slid');
      await pg.waitForTimeout(200);

      await t(lang+' '+tab+': a tap on a sport does not send the switch back to its first item',async function(){
        /* the item in view furthest to the right that is not the live one (the last on the strip: the 16 px case) */
        const v=await pg.evaluate(function(){
          const s=document.querySelector('#barSeg .k-segstrip');
          const b=[...s.querySelectorAll('.k-segrow>button')].filter(e=>e.getAttribute('aria-selected')!=='true'&&
            e.offsetLeft>=s.scrollLeft-0.5&&e.offsetLeft+e.offsetWidth<=s.scrollLeft+s.clientWidth+0.5);
          window.__xs=[];const f=function(){const n=document.querySelector('#barSeg .k-segstrip');window.__xs.push(n?n.scrollLeft:-1);if(window.__xs.length<60)requestAnimationFrame(f)};
          requestAnimationFrame(f);
          return b.length?b[b.length-1].getAttribute('data-v'):null});
        if(!v)throw new Error('ASSUMPTION BROKEN: no other item in view on '+tab);
        await pg.tap('#barSeg .k-segstrip button[data-v="'+v+'"]');
        await pg.waitForTimeout(1300);
        const r=await pg.evaluate(function(k){return{xs:window.__xs,cur:viewOf(k,null)}},key);
        ok(r.cur===v,'the tap did not choose '+v+' (stored '+r.cur+')');
        ok(r.xs.length>=50,'only '+r.xs.length+' frames recorded');
        const bad=r.xs.filter(x=>Math.abs(x-at.x)>1);
        ok(!bad.length,'the strip stood at '+Math.round(at.x)+' px and moved to '+bad.slice(0,8).map(Math.round).join(', ')+' px during the tap');
      });

    }
    await pg.evaluate(function(){delete ST.settings.sportModes;viewSet('stats.scope','all');viewSet('sport.scope','gym');NAV=[];save()});
    if(P.errors.length){fail++;console.log('FAIL page errors: '+P.errors.slice(0,3).join(' | '))}
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
