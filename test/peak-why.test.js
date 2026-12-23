/* OVERHUMAN — «Peak for a record» when nothing can be picked, through the running app.

   Ivan, 23 Dec: «Не можу нічого обрати… Якщо на сушці неможна чи інша обставина, вказуй причину.» Every lift was grey,
   the reason stood in small print under each row and «Next» was a dead button. Now the card on top names every reason
   that holds, each closed lift shows how far it is, and the button leads on.

   @reaches public/js/ui/plan-peak-screen.js public/js/domain/plan-peak.js */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const t=(n,f)=>Promise.resolve().then(f).then(()=>{console.log('PASS '+n);pass++},e=>{console.log('FAIL '+n+': '+e.message);fail++});
const is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m||'')+' got '+JSON.stringify(a)+', want '+JSON.stringify(b))};
(async function(){
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-21T10:00:00+01:00',page:{viewport:{width:390,height:844}}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  /* n bench sessions in the last weeks, nothing else done; the weight and the phase as told */
  const seed=(n,o)=>P.screen("(function(o){ST.draft=null;ST.sessions=[];for(let i=0;i<"+n+";i++){const d=addDays(today(),-3-i*7);"+
    "ST.sessions.push({id:'pw'+i,date:d,start:new Date(d+'T18:00:00').getTime(),end:new Date(d+'T19:00:00').getTime(),entries:[{exId:'s_bench_press',sets:[{w:100,reps:5,done:true},{w:100,reps:5,done:true}]}]})}"+
    "ST.profile.inj=o.inj||[];ST.daily={};ST.food=ST.food||{};ST.food.phase=o.phase||null;ST.food.weights=[];"+
    "const wp=weightPace;window.weightPace=function(){return o.pace==null?null:{pct:o.pace}};save();NAV=[];go('peak')})("+JSON.stringify(o||{})+")",'#pk-pick');
  const see=()=>P.page.evaluate(()=>({why:[...document.querySelectorAll('#pk-pick .pk-why b')].map(e=>e.textContent.trim()),
    bench:(r=>r&&{txt:r.querySelector('.pk-sofar b')&&r.querySelector('.pk-sofar b').textContent.trim(),on:r.querySelectorAll('.pk-marks .on').length})(document.querySelector('#pk-pick [data-ex="s_bench_press"]')),
    btn:(b=>b&&[b.textContent.trim(),b.disabled])(document.querySelector('#pk-pick .k-bar .k-btn')),picks:document.querySelectorAll('#pk-pick [role=checkbox]').length}));
  try{
    await t('two of six sessions: the card says why, the row says 2 of 6, and the button is alive',async()=>{
      await seed(2);const s=await see();
      is(s.why,['Too few sessions with these lifts']);is(s.bench,{txt:'2 of 6',on:2});is(s.btn,['Add a lift to your plan',false]);is(s.picks,0);
      const near=await P.page.textContent('#pk-pick .pk-why p');if(!/6 sessions in 8 weeks/.test(near)||!/, 4 to go/.test(near))throw new Error(near);
    });
    await t('losing 1.3 % a week, 14 weeks into a cut, too few sessions: all three reasons at once',async()=>{
      const start=await P.value('addDays(today(),-98)');
      await seed(2,{pace:-1.3,phase:{id:'c',kind:'cut',start,weeks:16,at:1}});const s=await see();
      is(s.why,['Weight falls 1.3% a week','On a cut for 14 weeks','Too few sessions with these lifts']);
      /* the cut ends 16 weeks after its start, 14 days from today; the test two weeks later: 21 Dec + 28 = 18 Jan */
      if(!/^Plan the test for .*18/.test(s.btn[0])||s.btn[1])throw new Error('button: '+s.btn);
    });
    await t('the button to the plan opens the plan',async()=>{
      await seed(2);await P.page.click('#pk-pick .k-bar .k-btn');await P.page.waitForTimeout(300);
      is(await P.value('NAV[NAV.length-1].screen'),'mesoEdit');
    });
    await t('six sessions: the lift can be picked, no card, and Next waits for the pick',async()=>{
      await seed(6);let s=await see();is([s.why,s.picks,s.btn],[[],1,['Next',true]]);
      await P.page.click('#pk-pick [data-ex="s_bench_press"]');s=await see();is(s.btn,['Next',false]);
    });
  }catch(e){console.log('FAIL '+e.message);fail++}
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
