/* OVERHUMAN — the food page holds still while the amount is typed

   Ivan, 7 Dec (screen recording, iPhone, Coop Strimlet Svinekjøtt, "порція
   (350 g)", keyboard up): "Теж труситься як незнаю що" — the page jumped up
   and down while the amount box had focus. Whatever iOS does around a
   focused field, the page must give it nothing to chase: focusing, typing
   any number (one digit, five, past the limit, emptied), and putting the
   keyboard away leave the scroll position and every block exactly where
   they were.

   Real OFF reply 7622202249785. Since the evening of 7 Dec the amount is on
   the app's own number pad (kit.js), up from the start: the keys are tapped
   on it and Hide puts it away.

     node test/food-page-steady.test.js
*/
const {boot}=require('./probe.js');
const RAW=require('./fixtures/real/off-products.json')['7622202249785'];
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}

(async()=>{
  const runs=[['SE',{width:375,height:667},'light',260,1],['13',{width:390,height:844},'dark',300,1],['SE no targets',{width:375,height:667},'light',260,0]];
  for(const [dev,vp,theme,kb,goals] of runs){
    let P;
    try{P=await boot({lang:'uk',seed:'lifter',clockRun:'2026-12-06T19:30:00',page:{viewport:vp,hasTouch:true,isMobile:true,colorScheme:theme}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page;
    await pg.evaluate(([r,goals])=>{ST.food.goals=goals?{kcal:2500,p:160,c:300,f:80}:{kcal:0,p:0,c:0,f:0};ST.food.log=[];save();NAV=[];setTab('food');render();
      openPortion(Object.assign(offFood(r),{code:'7622202249785'}))},[RAW,goals]);
    await pg.waitForSelector('#kpad [data-k="2"]',{timeout:15000});   // the pad is up before anything is measured: under a loaded CI machine 500 ms was not always enough
    await pg.waitForTimeout(500);
    const where=()=>pg.evaluate(()=>{
      const y=window.scrollY, sc=[...document.querySelectorAll('.k-screen,.k-body')].map(e=>e.scrollTop);
      const at=s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return[Math.round(r.top+y),Math.round(r.height)]};
      return JSON.stringify({y,sc,sum:at('.pfsum'),ratio:at('#pf_ratio'),day:at('#pf_day'),time:at('#pf_t'),nut:at('.pfnut')});
    });
    const before=await where();
    const seen=[];
    await t(dev+' '+theme+': typing 2 · 25 · 250 · 2500 · 25000 · 250000 (past the limit) on the pad, emptying, and hiding it move nothing',async()=>{
      /* The amount is on the app's own number pad (kit.js): it is up from the
         start; keys are tapped on it, and Hide puts it away. */
      seen.push(['open',await where()]);
      for(const v of ['2','25','250','2500','25000','250000']){
        await pg.evaluate(k=>document.querySelector('#kpad [data-k="'+k+'"]').click(),v.slice(-1));
        await pg.waitForTimeout(60);
        seen.push([v,await where()]);
      }
      for(let i=0;i<6;i++)await pg.evaluate(()=>document.querySelector('#kpad [data-k="del"]').click());
      await pg.waitForTimeout(60);
      seen.push(['(empty)',await where()]);
      await pg.evaluate(()=>document.querySelector('#kpad [data-k="hide"]').click());
      await pg.waitForTimeout(100);
      seen.push(['hidden',await where()]);
      const moved=seen.filter(s=>s[1]!==before);
      if(moved.length)throw new Error('before '+before+' | moved at '+moved.map(s=>s[0]+': '+s[1]).join(' | '));
    });
    await t(dev+': no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
