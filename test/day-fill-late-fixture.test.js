/* The stability sweep measures the meal wheel and row sheet even when CI runs
   after the last meal. Both scenes must really open with the seeded diary. */
const assert=require('node:assert/strict');
const {boot}=require('./probe.js');
const {SCREENS,SHEETS}=require('./layout-lint.test.js');

async function main(){
  const p=await boot({lang:'en',seed:'lifter',clockRun:'2026-12-21T23:20:00+01:00',
    page:{timezoneId:'Europe/Oslo',viewport:{width:375,height:667}}});
  assert.ok(p,'Playwright is required');
  try{
    for(const [list,id,selector] of [[SCREENS,'food-fill-wheel','#dfcard #dfw_a'],
      [SHEETS,'sheet:fill row','#scrim .dfshh']]){
      const scene=list.find(s=>s.id===id);
      await p.page.evaluate(code=>eval(code),scene.go+(list===SCREENS?';render()':''));
      assert.ok(await p.page.locator(selector).isVisible(),id);
    }
    assert.deepEqual(p.errors,[]);
    console.log('2 passed, 0 failed');
  }finally{await p.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
