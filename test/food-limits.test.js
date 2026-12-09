/* OVERHUMAN — the food day past its limits still fits its shapes

   Ivan, 9 Dec: "when you go over the limits, everything in those fields
   breaks". A day far over target (here 19 997 kcal, five times the macros)
   put "1 555 / 180 г" across two tiles, a five-digit headline past its half
   of the card and "+1375 г понад" under the next tile; and Done on an amount
   over the limit put the pad away with nothing to type the fix on.

     node test/food-limits.test.js
*/
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}
/* Every element of every tile and of the headline inside its own box. */
const OUT=function(){
  const bad=[];
  document.querySelectorAll('.mtile,.dhero>.grow').forEach(function(box){
    const b=box.getBoundingClientRect();
    box.querySelectorAll('*').forEach(function(el){const r=el.getBoundingClientRect();if(!r.width)return;
      if(r.right>b.right+1||r.left<b.left-1)bad.push((el.className||el.tagName)+' "'+el.textContent.trim().slice(0,20)+'"');
      if(!el.children.length&&el.scrollWidth>el.clientWidth+1&&el.clientWidth>0)bad.push('clipped "'+el.textContent.trim().slice(0,20)+'"')});
  });
  return bad;
};
(async()=>{
  for(const [w,lang] of [[320,'uk'],[320,'en'],[375,'uk'],[375,'en']]){
    let P;
    try{P=await boot({lang,seed:'lifter',clockRun:'2026-12-14T10:00:00',page:{viewport:{width:w,height:700},hasTouch:true,isMobile:true}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a);
    await ev(()=>{ST.settings.cycleCarbs=false;ST.food.goals={kcal:2500,p:180,f:70,c:288,fib:30};ST.food.log=[];
      addFood({date:'2026-12-10',t:12*60,name:'Big',g:1000,per:{kcal:1999.7,p:155.5,f:120.2,c:288.8}});
      save();NAV=[];setTab('food');FDAY='2026-12-10';render()});
    await pg.waitForTimeout(300);
    await t(w+' '+lang+': a day eight times its target — every figure stays in its tile and the headline in its half',async()=>eq(await ev(OUT),[]));
    await t(w+' '+lang+': Done on an amount past the limit brings the pad back on the amount',async()=>{
      await ev(()=>openPortion({name:'Oats',per:{kcal:380,p:13,c:60,f:7}}));await pg.waitForTimeout(400);
      for(const k of '99999')await pg.tap('#kpad [data-k="'+k+'"]');
      await pg.tap('#kpad [data-k="done"]');await pg.waitForTimeout(300);
      eq(await ev(()=>[!!document.getElementById('kpad'),NAV.length&&NAV[NAV.length-1].screen]),[true,'portion']);
    });
    await t(w+' '+lang+': no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
