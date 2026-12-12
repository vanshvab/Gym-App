/* Every screen of test/sweep.js, with the theme changed over it - part of the one rule in test/scrim-guard.test.js: no blurred, see-through layer is ever left
   without a sheet, and a sheet always has exactly one scrim, in both designs. */
const {must}=require('./probe.js');
const SW=require('./sweep.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
(async function(){
  const {P,pg,settle,look,sane,reset,pull}=await require('./scrim-lib.js').open();
  for(const nd of [true,false]){
    for(const [sn,go] of SW.SCREENS.concat(nd?SW.ND_SCREENS:[])){
      await t((nd?'beta':'old')+' screen '+sn+': nothing blurred, nothing left',async function(){
        await reset(nd,'en');await pg.evaluate(function(g){if(SHEET)closeSheet();(0,eval)(g);render()},go);await pg.waitForTimeout(500);
        await pg.evaluate("setTheme('light')");await pg.waitForTimeout(250);
        await pg.evaluate("setLang('uk')");await pg.waitForTimeout(250);
        await pg.evaluate("setTheme('')");await pg.evaluate("setLang('en')");await settle();
        await sane('screen '+sn);
      });
    }
  }
  await t('no page errors',async function(){must(!P.errors.length,'page errors: '+P.errors.join(' | '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
