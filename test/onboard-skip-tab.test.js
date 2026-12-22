/* "Skipping the plan in the first-run setup opens Health, not Sport."

   Ivan, 15 Dec, «Згоден з тобою» to: after the first-run setup, "Skip plan"
   lands on Health, because there is no plan and nothing to do on Sport;
   "Start plan" lands on Sport, because the person wants to train.

   Each case is a fresh install (no state, a real page load) in the new
   design, the first run walked to its plan step, the button pressed the way
   a person presses it, and then a real reload: the tab is still the same.
   Since 15 Dec there is one design: a newDesign false left from an old phone
   changes nothing, the skip still opens Health. The expected
   tab ids are written out by hand: Health is 'health', Sport (and the
   classic gym) 'train'. */
const {boot,must}=require('./probe.js');
const VIEW={viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,timezoneId:'Europe/Oslo'};
let pass=0,fail=0;
async function t(n,f){try{await f();pass++;console.log('PASS '+n)}catch(e){fail++;console.log('FAIL '+n+'\n    '+e.message)}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}
/* The tab the bar marks as the one on screen, read off the drawn bar. */
const shown=pg=>pg.evaluate(()=>{const b=document.querySelector('#tabbar > button[aria-current="page"]');return b?b.getAttribute('data-tab'):null});

/* A fresh install with the first run at its plan step: "I have a program" on the first screen (Ivan's A2, 22 Dec),
   opened by its own button. The three steps that used to stand before it are gone. */
async function atPlanStep(classic){
  const F=await boot({lang:'en',seed:'none',onboarded:false,page:VIEW});
  if(!F)return null;
  const pg=F.page;
  await pg.evaluate(c=>{if(c)ST.settings.newDesign=false;save();NAV=[];render()},!!classic);
  await pg.evaluate(()=>document.querySelector('.fs-quiet button[onclick*="own"]').click());
  await pg.waitForTimeout(300);
  const s=await pg.evaluate(()=>({step:onboardStep()&&onboard().at,obNew:typeof obnOn==='function'&&obnOn()}));
  must(s.step==='own','the first run is not at its plan step (step '+s.step+')');
  must(!s.obNew,'the new first run is showing, not the one with the plan step');
  return F;
}
async function reload(pg){
  await pg.reload({waitUntil:'load'});await pg.waitForTimeout(800);
  must(await pg.evaluate(()=>!onboardStep()),'the first run is showing again after the reload');
}

(async function(){
  await t('skipping the plan in the first-run setup opens Health, not Sport',async function(){
    const F=await atPlanStep(false);
    if(!F)throw new Error('no browser');
    const pg=F.page;
    must(await pg.$('button[onclick="obSkipPlan()"]'),'the plan step has no way past');
    await pg.click('button[onclick="obSkipPlan()"]');await pg.waitForTimeout(300);
    must(await pg.evaluate(()=>!onboardStep()),'skipping did not end the first run');
    eq(await pg.evaluate(()=>[TAB,NAV.length]),['health',0],'the tab and the stack after skipping');
    eq(await shown(pg),'health','the tab the bar shows after skipping');
    await reload(pg);
    eq(await pg.evaluate(()=>TAB),'health','the tab after a reload');
    eq(await shown(pg),'health','the tab the bar shows after a reload');
    must(!F.errors.length,'page errors: '+F.errors.join(' | '));
    await F.close();
  });
  await t('skipping the plan from the "how it is run" step opens Health too',async function(){
    const F=await atPlanStep(false);
    const pg=F.page;
    await pg.evaluate(()=>startProgram('ul4'));await pg.waitForTimeout(300);
    eq(await pg.evaluate(()=>NAV.length&&NAV[NAV.length-1].screen),'run','the screen a library program opens on');
    must(await pg.$('button[onclick="obSkipPlan()"]'),'the run step has no way past');
    await pg.click('button[onclick="obSkipPlan()"]');await pg.waitForTimeout(300);
    eq(await pg.evaluate(()=>[TAB,NAV.length,(ST.mesos||[]).length,RUN]),['health',0,0,null],'the tab, the stack, the plans and the run after skipping');
    eq(await shown(pg),'health','the tab the bar shows after skipping');
    must(!F.errors.length,'page errors: '+F.errors.join(' | '));
    await F.close();
  });
  await t('starting a plan in the first-run setup opens Sport',async function(){
    const F=await atPlanStep(false);
    const pg=F.page;
    await pg.evaluate(()=>startProgram('ul4'));await pg.waitForTimeout(300);
    must(await pg.$('button[onclick="runStart()"]'),'the run screen has no Start button');
    await pg.click('button[onclick="runStart()"]');await pg.waitForTimeout(300);
    must(await pg.evaluate(()=>!onboardStep()&&ST.mesos.some(m=>m.active)),'starting did not end the first run with a plan on');
    eq(await pg.evaluate(()=>[TAB,NAV.length]),['train',0],'the tab and the stack after starting');
    eq(await shown(pg),'train','the tab the bar shows after starting');
    await reload(pg);
    eq(await pg.evaluate(()=>TAB),'train','the tab after a reload');
    eq(await shown(pg),'train','the tab the bar shows after a reload');
    must(!F.errors.length,'page errors: '+F.errors.join(' | '));
    await F.close();
  });
  await t('one design: with a newDesign false left from an old phone, skipping the plan still opens Health',async function(){
    const F=await atPlanStep(true);
    const pg=F.page;
    await pg.click('button[onclick="obSkipPlan()"]');await pg.waitForTimeout(300);
    eq(await pg.evaluate(()=>[TAB,NAV.length,ST.settings.newDesign]),['health',0,false],'the tab, the stack and the stored field');
    eq(await shown(pg),'health','the tab the bar shows after skipping');
    must(!F.errors.length,'page errors: '+F.errors.join(' | '));
    await F.close();
  });
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
