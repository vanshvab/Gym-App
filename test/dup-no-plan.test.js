/* OVERHUMAN — Sport with no plan: «Choose a ready-made program» asked the same three things again

   Ivan, 23 Dec: «Тобто нічого зайвого бути не має. Дублікатів також». The tab with no plan offers three ways in: a
   ready programme, your own, one moved from another app. The first of them opened a screen («What are we training?»)
   with those same three. It opens the library itself now; Back returns to the tab.

   Boots through test/probe.js with an account that has neither a plan nor a workout. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

(async()=>{
  const P=await boot({lang:'en',seed:'lifter',page:{viewport:{width:390,height:844}}});
  if(!P){console.log('SKIP no browser');console.log('\n0 passed, 1 failed');process.exit(1)}
  const pg=P.page;
  const home="if(SHEET)closeSheet();ST.mesos=[];ST.sessions=[];ST.planDraft=null;TAB='train';NAV=[];render()";
  const tap=name=>pg.evaluate(([home,name])=>{eval(home);const b=[...document.querySelectorAll('#view button')].filter(x=>x.textContent.trim()===name);
    if(b.length!==1)return name+': '+b.length+' buttons';b[0].click();return NAV.map(x=>x.screen).join('>')},[home,name]);

  await t('a ready programme is one tap away: the library, with its programmes, not the three choices again',async()=>{
    is(await tap('Choose a ready-made program'),'lib');
    is(await pg.evaluate(()=>PROGRAMS.filter(x=>!x.spec).every(x=>document.querySelector('#view').querySelector('[onclick^="libPick(\''+x.id+'\'"]'))),true,'every ready programme is on it');
    is(await pg.evaluate(()=>document.querySelectorAll('#view [onclick*="progImport"],#view [onclick*="go(\'lib\')"]').length),0,'the choice just made is not asked again');
    is(await pg.evaluate(()=>{navBack();return[TAB,NAV.length]}),['train',0],'Back');
  });
  await t('the other two ways are where they were, on the tab itself',async()=>{
    is(await tap('Bring it over from another app'),'progImport');
    await tap('Build your own');is(await pg.evaluate(()=>!!MQ&&!!SHEET),true,'the first question of a plan of your own');
  });
  is(P.errors,[],'page errors');
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
