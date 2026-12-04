/* OVERHUMAN — a woman is shown a woman's daily references.

   The food page compares each nutrient against a daily reference, and the
   references differ by sex. The comparison asked whether the profile's sex
   was 'female'. Nothing writes 'female': store.js stores 'm' or 'f', and
   has SEX() for exactly this. So the test was never true and every woman
   was shown the male column — iron 8 mg instead of 18, which is less than
   half of what she needs, presented as the reference.

   The numbers below are the DRI figures the catalogue itself carries for an
   adult, taken from the table and not from what the code returns: iron
   8 mg for men and 18 for women, and the check is that the two differ at
   all, so this cannot pass by both columns being the same.

   Boots through test/probe.js, which refuses to measure until the language,
   the screen and the seeded state are each verified. */
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))
  throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const p=await boot({lang:'uk',seed:'lifter'});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}

  const r=await p.page.evaluate(function(){
    const row=NUTRIENTS.filter(function(d){return d.k==='iron'})[0];
    const read=function(sex){
      ST.profile.sex=sex; save();
      return{female:pfFemale(), ref:nutRef?nutRef(row,{female:pfFemale()}):null};
    };
    return{m:read('m'),f:read('f'),blank:read(''),
      table:{male:row.m,fem:row.w}};
  });

  t('the catalogue really does hold two different figures',function(){
    is([r.table.male,r.table.fem],[8,18],'the DRI table changed; this test is out of date, not the app');
  });
  t('a profile that says f is read as a woman',function(){
    ok(r.f.female,"the sex is stored as 'f'; the page asked whether it was 'female', which nothing writes");
  });
  t('and one that says m is not',function(){ok(!r.m.female)});
  t('an unanswered sex is not quietly made a woman either',function(){ok(!r.blank.female)});
  t('nothing threw',function(){ok(p.clean(),p.errors.join(' ; '))});

  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
