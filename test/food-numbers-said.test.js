/* OVERHUMAN — every number on the food screens says what it is
   (design audit V6, V7)

   What Ivan saw: with food logged but no target yet, the day's headline and
   its ring were a bare "—" and the 1,194 kcal actually eaten were a small grey
   line; on a food's page the four target rings were "—" with no word on why,
   the macros had no units ("3.6 Protein"), and the 38/12/50 % badges were
   unexplained, fat's in the warning colour.

   The food is the real Open Food Facts reply 7622202249785 (per 100 g: 552
   kcal, protein 7.6, fat 33, carbohydrate 55). Worked by hand:
   250 g eaten → 552 × 2.5 = 1380 kcal; at 100 g the shares of energy are
   protein 4·7.6 = 30.4, fat 9·33 = 297, carbohydrate 4·55 = 220 of 547.4
   → 6 %, 54 %, 40 %; against a 2500 kcal target 552 is 22 %.

     node test/food-numbers-said.test.js
*/
const {boot}=require('./probe.js');
const RAW=require('./fixtures/real/off-products.json')['7622202249785'];
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  for(const lang of ['en','uk']){
    let P;
    try{P=await boot({lang,seed:'lifter'})}catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 0 failed');return}
    const pg=P.page, v=e=>P.value(e);
    const unitG=lang==='en'?'g':'г';

    /* No target: goals cleared the way a fresh account has them. */
    await pg.evaluate(r=>{ST.food.goals={kcal:0,p:0,c:0,f:0,fib:0};ST.settings.cycleCarbs=false;
      ST.food.log=ST.food.log.filter(x=>x.date!==today());
      addFood({date:today(),t:600,name:'Oreo',g:250,per:offFood(r).per});NAV=[];setTab('food')},RAW);
    await pg.waitForTimeout(300);

    await t(lang+': no target — the headline is what was eaten, 1380 kcal',async()=>{
      eq(await v("+dayTargets(today()).kcal||0"),0,'no target in this state');
      eq(await v("($('#day_eaten')||{}).textContent.replace(/\\D/g,'')"),'1380');
      eq(await v("[...document.querySelectorAll('.dbig,.dringbox b')].some(e=>e.textContent.trim()==='—')"),false,'a dash left');
    });
    await t(lang+': no target — macro tiles say grams, no "/ —"',async()=>{
      const tiles=await pg.evaluate(()=>[...document.querySelectorAll('.mtile b')].map(b=>b.textContent));
      eq(tiles.length,3,'tiles');
      if(tiles.some(x=>/—/.test(x)||!x.trim().endsWith(unitG)))throw new Error(JSON.stringify(tiles));
    });

    const open=async()=>{await pg.evaluate(r=>{const f=offFood(r);f.name='Oreo';ST.food.recent=ST.food.recent.filter(x=>x.code!==f.code);openPortion(f)},RAW);await pg.waitForTimeout(300)};
    await open();
    await t(lang+': portion with no target — one line says why, no day bar',async()=>{
      eq(await v("!!$('#pf_notarget')"),true,'line'); eq(await v("!!document.querySelector('.pfdaybar')"),false,'day bar');
    });
    await t(lang+': macros carry their unit, kcal its label',async()=>{
      const cols=await pg.evaluate(()=>[...document.querySelectorAll('.fdn b')].map(b=>b.textContent.trim()));
      eq(cols.slice(1).map(x=>x.endsWith(unitG)),[true,true,true],'units on '+JSON.stringify(cols));
      eq(cols[0].replace(/\D/g,''),'552','kcal at 100 g');
    });
    /* Ivan, 7 Dec: the three % pills over the numbers were noise. One bar now
       splits the energy 6 / 54 / 40 (worked out in the header), said in words. */
    await t(lang+': one bar splits the energy 6 / 54 / 40 and says so in words',async()=>{
      eq(await pg.evaluate(()=>[...document.querySelectorAll('#pf_ratio i')].map(e=>e.style.flexGrow||e.style.flex.split(' ')[0])),['6','54','40']);
      eq(await v("/6\\D+54\\D+40/.test($('#pf_ratio').getAttribute('aria-label'))"),true,'spoken');
      eq(await v("document.querySelectorAll('.fdpill,.fdring').length"),0,'no pills, no rings');
    });

    /* With a target: one line on what is left. The day's target here is the
       rest-day figure dayTargets gives (2332 of a 2500 base); 1380 kcal are
       already logged (250 g above), so 2332 − 1380 − 552 = 400 left. */
    await pg.evaluate(()=>{ST.food.goals={kcal:2500,p:160,c:300,f:80,fib:30};render()});await pg.waitForTimeout(200);
    await t(lang+': with a target one line says what is left after this food',async()=>{
      eq(await v("!!$('#pf_notarget')"),false,'line gone');
      const tg=await v("dayTargets(foodDay()).kcal");
      const left=tg-1380-552;
      eq(await v("$('#pf_left').textContent.replace(/\\D/g,'')"),String(left),'left of '+tg);
    });
    await t(lang+': no page errors',async()=>{if(P.errors.length)throw new Error(P.errors.join(' | '))});
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');
  if(fail)process.exitCode=1;
})();
