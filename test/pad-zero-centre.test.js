/* OVERHUMAN — the 0 of the number pad stands under the 8.

   Ivan, 20 Dec, on the logger's pad (bottom row ⌄ . 0 Next): «Замінити
   місцями», then «Нуль має бути по центру». On a phone's keypad the 0 is in
   the middle column, under the 8. Both pads (the set pad in the logger, the
   food pad), on iPhone 13: the 0 key's column is the 8 key's, and the
   separator stands beside it, not under the 8.
     node test/pad-zero-centre.test.js                                       */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
(async()=>{
  let P;
  try{P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}})}
  catch(e){console.log('boot failed: '+e.message);P=null}
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  const cols=()=>pg.evaluate(()=>{const x=k=>{const b=document.querySelector('#kpad [data-k="'+k+'"]').getBoundingClientRect();return Math.round(b.left+b.width/2)};
    return{z:x('0'),e:x('8'),d:x('.')}});
  for(const S of [
    {n:'the logger\'s set pad',go:()=>{ST.settings.autoWarm=false;ST.draft=null;const m=ST.mesos.find(x=>x.active);beginDay(m,0,mesoWeek(m));
      save();TAB='train';NAV=[{screen:'log',params:{}}];render()},f:'#sw_0_0'},
    {n:'the food pad',go:()=>{if(typeof padClose==='function')padClose();NAV=[];setTab('food');render();quickAddSheet()},f:'#qa_k'}]){
    await pg.evaluate(S.go);await pg.waitForTimeout(400);
    await pg.tap(S.f);await pg.waitForTimeout(700);
    ok(await pg.evaluate(()=>!!document.getElementById('kpad')),'ASSUMPTION BROKEN: the pad did not open on '+S.f);
    const c=await cols();
    await t('the 0 stands under the 8 on '+S.n+' (Ivan: «Нуль має бути по центру»)',async()=>{
      ok(Math.abs(c.z-c.e)<=1,'0 at x '+c.z+', 8 at x '+c.e);
      ok(Math.abs(c.d-c.e)>10,'the separator is under the 8');
    });
  }
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
