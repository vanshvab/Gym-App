/* Every sheet of test/sweep.js, left four ways - part of the one rule in test/scrim-guard.test.js: no blurred, see-through layer is ever left
   without a sheet, and a sheet always has exactly one scrim, in both designs. */
const {must}=require('./probe.js');
const SW=require('./sweep.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
(async function(){
  const {P,pg,settle,look,sane,reset,pull}=await require('./scrim-lib.js').open();
  const OPEN=SW.SHEETS.map(([n,fn,a])=>[n,"NAV=[];TAB='train';render();try{"+fn+"("+(a||'')+")}catch(e){}"]);
  const LEAVE=[['pulled down',()=>pull()],['tab switch',()=>pg.evaluate("TAB='food';NAV=[];render()")],
    ['theme change',()=>pg.evaluate("setTheme('dark')")],['language change',()=>pg.evaluate("setLang('uk')")]];
  for(const nd of [true,false])for(const [sn,go] of OPEN)for(const [ln,run] of LEAVE){
    await t((nd?'beta':'old')+' sheet '+sn+' - '+ln,async function(){
      await reset(nd,'en');await pg.evaluate(function(g){(0,eval)(g)},go);await pg.waitForTimeout(450);
      if(!(await pg.evaluate(()=>!!document.getElementById('scrim'))))return;   // needs state it has not got
      await run();await settle();await sane(sn+' / '+ln);
      for(let i=0;i<4&&(await look()).SHEET;i++){await pull();await settle()}
      await sane(sn+' / '+ln+' / left');
    });
  }
  await t('no page errors',async function(){must(!P.errors.length,'page errors: '+P.errors.join(' | '))});
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.log('FAIL '+e.message);console.log('\n0 passed, 1 failed');process.exit(1)});
