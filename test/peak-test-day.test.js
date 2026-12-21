/* OVERHUMAN — the record test day through the running app (Ivan, 21 Dec: «всі три мають сенс»)

   A last warm-up answered "Hard" makes the three attempts 2.5 % lighter (120 kg max: 110/115/122.5 →
   107.5/112.5/120), the planned weights stay one tap away and that choice survives a reload; the
   test finished through the finish screen lands on the result: the made single as the new best,
   +2.5 kg on the 120 kg the block began from, and Back to the plan on the Training tab. */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(()=>{console.log('PASS '+n);pass++},e=>{console.log('FAIL '+n+': '+e.message);fail++})}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))}
(async function(){
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-21T10:00:00+01:00'});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  /* the kg of the three attempt rows as drawn */
  const rows=()=>P.page.evaluate(function(){return[...document.querySelectorAll('#pk-test .pk-att .k-label')].map(e=>e.textContent.trim())});
  try{
    await P.screen("NAV=[];ST.draft=null;const m=ST.mesos.find(x=>x.active);"+
      "m.peak={lifts:['s_bench_press'],weeks:4,start:addDays(today(),-25),test:today(),base:{s_bench_press:120},put:{s_bench_press:peakSlot(m,'s_bench_press',[])},reps:1,at:1};"+
      "peakAnyway(today());save();go('peakTest');peakBegin();",'#pk-test');
    must((await rows()).length===3,'three attempt rows are drawn');
    await t('as planned: 110, 115, 122.5 kg (120 × 0.92, 0.96, 1.02 to 2.5 kg)',async function(){is(await rows(),['110 kg','115 kg','122.5 kg'])});
    await P.page.evaluate(function(){document.querySelectorAll('#pk-test .pk-q .k-chip')[2].click()});
    await t('the last warm-up felt hard: 107.5, 112.5, 120 kg (120 × 0.975 × 0.92, 0.96, 1.02 to 2.5 kg), with the line that says why',async function(){
      is(await rows(),['107.5 kg','112.5 kg','120 kg']);
      const line=await P.page.evaluate(function(){return document.querySelector('#pk-test .pk-moved').textContent});
      if(!/2\.5%/.test(line)||!/107\.5, 112\.5, 120/.test(line))throw new Error('the why line: '+line);
    });
    await P.page.evaluate(function(){document.querySelector('#pk-test [onclick^="peakKeepSet"]').click()});
    await t('kept on its button: the planned weights again',async function(){is(await rows(),['110 kg','115 kg','122.5 kg'])});
    await P.page.reload({waitUntil:'load'});await P.page.waitForTimeout(700);
    await P.screen("NAV=[{screen:'peakTest',params:{}}];render()",'#pk-test');
    await t('after a reload the planned weights are still kept',async function(){is(await rows(),['110 kg','115 kg','122.5 kg'])});
    /* the three attempts made, the third a hard 122.5, then finished the way the logger finishes */
    await P.page.evaluate(function(){
      document.querySelectorAll('#pk-test .pk-warm').forEach(r=>r.click());
      peakAttTap('s_bench_press',1,'easy');skipRest();peakAttTap('s_bench_press',2,'easy');skipRest();peakAttTap('s_bench_press',3,'hard');skipRest();
      peakFinishTap();finishSession(false);
    });
    await P.page.waitForSelector('#pk-done',{timeout:5000});
    await t('the result: 122.5 kg, a new best, +2.5 kg on the 120 kg before the block',async function(){
      const r=await P.page.evaluate(function(){return{big:document.querySelector('#pk-done .pk-big').textContent,
        up:document.querySelector('#pk-done .pk-up').textContent,done:!!ST.mesos.find(x=>x.active).peak.done}});
      is(r,{big:'122.5 kg',up:'+2.5 kg on your 120 kg before the block',done:true});
    });
    await P.page.evaluate(function(){document.querySelector('#pk-done .k-bar button, #pk-done [onclick="peakDoneBack()"]').click()});
    await t('Back to the plan opens the Training tab with nothing stacked',async function(){
      is(await P.page.evaluate(function(){return[TAB,NAV.length]}),['train',0]);
    });
    await t('no errors',function(){if(!P.clean())throw new Error(P.errors.join(' ; '))});
  }finally{await P.close()}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
