/* "Health said −0.6 kg and Body said −0.3 kg/week: two different losses?"
   (audit TRK-9, 15 Dec). The weight tile's change is from the weigh-in before
   today's, whatever the gap: it now says which day it is measured from.
   Weigh-ins 84.0 kg on 13 Dec and 83.4 kg on 15 Dec: 83.4 − 84.0 = −0.6 kg,
   since 13 Dec. Both languages. Since the tiles of variant C (Ivan, 20 Dec) the English
   says "vs 13 Dec": "since" did not fit the tile's one line. */
const {boot}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){return Promise.resolve().then(f).then(function(){console.log('PASS '+n);pass++},function(e){console.log('FAIL '+n+': '+e.message);fail++})}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error(m+': got '+x+', expected '+y)}

async function run(lang,want){
  const P=await boot({lang:lang,seed:'lifter',clock:'2026-12-15T18:00:00',page:{viewport:{width:390,height:664}}});
  if(!P)throw new Error('no browser');
  const pg=P.page;
  await pg.evaluate(function(){
    ST.profile.bw=[{date:'2026-12-15',kg:83.4},{date:'2026-12-13',kg:84.0}];save();
    TAB='health';NAV=[];render();
  });
  await pg.waitForTimeout(300);
  const cap=await pg.evaluate(function(){const c=document.querySelector('.ht-tile[data-k="weight"] .ht-sub');return c?c.textContent:null});
  await P.close();
  eq(cap,want,'weight tile caption ('+lang+')');
}
(async function(){
  await t('en: "−0.6 kg vs 13 Dec"',()=>run('en','−0.6 kg vs 13 Dec'));
  await t('uk: "−0,6 кг з 13 груд."',()=>run('uk','−0,6 кг з 13 груд.'));
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(function(e){console.error(e);console.log('\n0 passed, 1 failed');process.exit(1)});
