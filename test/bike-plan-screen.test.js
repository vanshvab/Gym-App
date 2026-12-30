/* OVERHUMAN — the hard rides of a cycling plan as the rider reads them on Sport > Bike (ui/bike-plan.js)
   A plan to 100 km, 220 W at the threshold; the watts are worked out here by hand: 88–93 % is 194–205, 106–115 % is 233–253.
     node test/bike-plan-screen.test.js */
const {boot,must}=require('./probe.js'), S=require('./start-plan-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
const WANT={
  ss:/Sweet spot .*2 × 10 min at 194–205 W/, thr:/Threshold ride .*3 × 8 min at 209–220 W/, vo2:/Hard intervals .*5 × 3 min at 233–253 W/,
  ou:/Over-unders .*3 × 9 min in turns: 2 min at 194–202 W, 1 min at 224–233 W/, micro:/Intervals 30\/15 .*2 × \(10 × 30 s at 253–268 W, 15 s easy\)/,
  test:/Threshold test .*20 min as hard as you can hold evenly Before it 15 min easy, 5 min hard and 5 min easy\. Your threshold is 95%/,
  open:/Sharp before the start .*3 × 3 min at 224–238 W/, far:/Long ride .*easy, in it 2 × 10 min at 167–185 W/};
/* warm-up and cool-down, and every piece with its rest: 3 × (3 × (2 + 1) + rest) is 3 × 7 */
const BARS={ss:2+2*2,thr:2+3*2,vo2:2+5*2,ou:2+3*7,micro:2+2*21,test:5,open:2+3*2};
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-07T09:00:00+01:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('FAIL playwright is not installed');process.exit(1)}
  const pg=P.page, errs=[];pg.on('pageerror',e=>errs.push(e.message));
  const run=async js=>{await pg.evaluate(j=>{(0,eval)(j);render()},js);await P.settled()};
  await run(S.FILL+';'+S.ZERO+"for(let w=0;w<14;w++)ST.activities.push({id:'spbx'+w,type:'bike',date:addDays(weekStart(today()),3-7*(w+1)),t:'17:30',dist:30,dur:72,hr:135,source:'manual'});ST.activities.sort((a,b)=>a.date<b.date?1:-1);stpMake({sport:'bike',km:100,date:addDays(weekStart(today()),118),days:[1,3,5,6],size:'mid',name:''});");
  const D=await pg.evaluate(()=>{const o={};stpOn('bike').weeks.forEach(w=>w.slots.forEach(s=>{const f=s.k==='long'&&s.hard?'far':s.f;if(f&&!o[f])o[f]=addDays(w.from,s.d)}));return o});
  for(const f in WANT)await t('the day of '+f+': its name, what is hard in it and the watts',async()=>{
    must(D[f],'no '+f+' in the plan: '+JSON.stringify(D));await pg.clock.setFixedTime(new Date(D[f]+'T09:00:00+01:00'));
    await run("{const p=stpOn('bike');p.weeks.forEach(w=>w.slots.forEach(s=>{const e=prepEntry(p,w,s);if(!ST.cal[e.id])ST.cal[e.id]=e}))};NAV=[];TAB='train';viewSet('sport.scope','bike');");
    const x=await pg.evaluate(()=>{const e=document.querySelector('#spdcard');return e&&e.innerText.replace(/\s+/g,' ')});
    if(!x||!WANT[f].test(x))throw new Error(WANT[f]+' not in: '+x);
    if(BARS[f]){const n=await pg.evaluate(f=>{for(const w of stpOn('bike').weeks)for(const s of w.slots)if(s.f===f)return bkpProf(s).length},f);if(n!==BARS[f])throw new Error(n+' bars, '+BARS[f]+' by hand')}
  });
  await t('nothing threw',async()=>{if(errs.length)throw new Error(errs.join('; '))});
  console.log('\n'+pass+' passed, '+fail+' failed');await P.close?.();process.exit(fail?1:0);
})();
