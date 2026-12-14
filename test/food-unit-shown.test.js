/* OVERHUMAN — "порція (140g)": a Latin g in the Ukrainian food page

   Ivan, 14 Dec (screenshot of the add-portion bar, Ukrainian): the unit chip
   and the amount field read "порція (140g)" next to "упаковка (400 г)". The
   shop's serving comes from Open Food Facts as the shop wrote it
   (serving_size "140g", real reply 4260686521343); the page now says its
   weight the way the language does — "порція (140 г)", "serving (140 g)" —
   and the stored unit name, which entries are matched by, stays as it came.

     node test/food-unit-shown.test.js
*/
const {boot}=require('./probe.js');
const RAW=require('./fixtures/real/off-products.json')['4260686521343'];
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+': '+e.message)}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' expected '+JSON.stringify(b)+', got '+JSON.stringify(a))}

(async()=>{
  for(const lang of ['uk','en']){
    let P;
    try{P=await boot({lang,seed:'lifter',clockRun:'2026-12-14T19:30:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}})}
    catch(e){console.log('boot failed: '+e.message);P=null}
    if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), settle=()=>pg.waitForTimeout(350);
    const serving=lang==='uk'?'порція (140 г)':'serving (140 g)';
    await ev(r=>{ST.food.log=[];save();NAV=[];setTab('food');render();FMEAL=null;FMEALT=null;FHOUR=null;openPortion(offFood(r))},RAW);await settle();
    /* Since Ivan's option A (14 Dec) the units are listed in the Unit sheet, and the amount's own unit button
       names the one in use (its grams on the line under it). */
    await t(lang+': the Unit sheet and the unit button say "'+serving+'", no Latin g after a number in Ukrainian',async()=>{
      await ev(()=>pfUnitSheet());await settle();
      const r=await ev(()=>({rows:[...document.querySelectorAll('#scrim [data-u] .k-label')].map(b=>b.textContent.trim()),unit:document.querySelector('#pf_ub').getAttribute('aria-label')}));
      await ev(()=>closeSheet());await settle();
      eq(r.rows[1],serving,'sheet row');
      eq(r.unit,(lang==='uk'?'Одиниця: ':'Unit: ')+serving,'button');
      if(lang==='uk'&&r.rows.concat(r.unit).some(x=>/\dg\b/.test(x)))throw new Error('Latin g: '+JSON.stringify(r));
    });
    await t(lang+': switching units and back says it the same way',async()=>{
      await ev(()=>{pfPickUnit(0);pfPickUnit(1)});await settle();
      eq(await ev(()=>document.querySelector('#pf_ub').getAttribute('aria-label')),(lang==='uk'?'Одиниця: ':'Unit: ')+serving);
    });
    await t(lang+': the entry keeps the unit as the source named it, and the diary shows it the language\'s way',async()=>{
      await ev(()=>{pfPickUnit(1);savePortion()});await settle();
      eq(await ev(()=>ST.food.log.map(x=>[x.unit,x.qty,x.g])),[['порція (140g)',1,140]]);
      eq(await ev(s=>document.body.textContent.indexOf('1 '+s)>=0,serving),true,'diary row');
    });
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
