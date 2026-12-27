const {boot,must}=require('./probe.js');
const assert=require('node:assert/strict');
(async()=>{
 const P=await boot({lang:'uk',seed:'lifter'});must(P,'browser');
 try{
  const p=P.page;
  await p.evaluate(()=>{const s=ST.sessions.find(s=>s.entries?.some(e=>workSets(e).length));s.date=today();NAV=[];go('learn')});
  await p.locator('.lrn-mus').first().click();
  const k=await p.evaluate(()=>NAV.at(-1).params.k);
  await p.locator('[onclick*=learnJournal]').click();
  const sum=await p.locator('.lrn-day').evaluateAll(days=>days.filter(el=>!el.closest('details')).reduce((n,d)=>n+[...d.querySelectorAll('b')].reduce((a,b)=>a+Number(b.textContent),0),0));
  assert.equal(await p.evaluate(k=>volumeOf(lrnWeekSessions()).dir[k]||0,k),Math.round(sum*100)/100);
  await p.screenshot({path:'/tmp/limits-release-journal.png'});
  await p.evaluate(()=>navBack());assert.equal(await p.evaluate(()=>NAV.at(-1).screen),'learnMuscle');
  await p.evaluate(()=>navBack());await p.screenshot({path:'/tmp/limits-release-week.png'});
  assert.deepEqual(P.errors,[]);console.log('1 passed, 0 failed');
 }finally{await P.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
