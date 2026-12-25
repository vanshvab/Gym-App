/* OVERHUMAN — My gym and equipment groups.

   The sheet asked one question twice, in opposite directions, and answered
   it in the wrong language.

   The equipment row lit up what the gym HAS. Under it, headed "Тренажерів
   немає", a second row lit up in red what it does NOT — so the same tap
   meant "yes" above and "no" below, and a row that was not lit meant
   "present" in one list and "absent" in the other. The machines themselves
   were printed in English — Hack Squat, Seated Leg Curl — on a Ukrainian
   screen, because the row used the catalogue's own id name instead of the
   Ukrainian one the app has carried all along.

   And nothing on the screen said what any of it cost. A person switching
   off four machines could not tell whether they had narrowed the plan or
   gutted it.

*/
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  const P=await boot({lang:'uk',seed:'lifter'});must(P,'browser');
  const p=P.page,errs=P.errors;
  const draw=function(js){
    return p.evaluate(function(code){
      ST.onboard={done:true,auth:true,imp:true,you:true};ST.settings.lang='uk';
      if(!ST.mesos||!ST.mesos.length)seedDemo();
      /* eslint-disable no-eval */ eval(code);
      save(); NAV=[];go('gyms');
      const sh=document.querySelector('#view');
      const rows=[].map.call(sh.querySelectorAll('.gymrow'),function(x){
        return{name:x.querySelector('.k-label').textContent.trim(),
          on:x.getAttribute('aria-pressed')==='true'}});
      const txt=sh.innerText;go('gymMiss',{id:'main'});return{txt,rows,
        eqOff:[].filter.call(sh.querySelectorAll('.gp'),function(x){
          return x.classList.contains('off')}).map(function(x){return x.textContent.trim()}),
        eqOn:[].filter.call(sh.querySelectorAll('.gp'),function(x){
          return x.classList.contains('on')}).length};
    },js);
  };

  const a=await draw("gymEdit().no=['s_hack_squat'];gymEdit().eq={}");

  t('the machines are named in the language of the screen',function(){
    ok(a.rows.length>3,'the machine list is empty: nothing to check');
    const en=a.rows.filter(function(r){return !/[а-яіїєґА-ЯІЇЄҐ]/.test(r.name)});
    ok(!en.length,'English names on a Ukrainian screen: '+en.map(function(r){return r.name}).join(', '));
  });
  t('both lists answer the same question the same way',function(){
    /* Equipment and machines alike: lit means the gym has it. */
    ok(a.eqOn>0,'no equipment reads as present');
    /* «Гак-присідання», not the Russian «Гакк-»: catalogue audit, 14 Dec */
    const hack=a.rows.filter(function(r){return /^Гак-присідання/.test(r.name)})[0];
    ok(hack,'the machine marked absent is not in the list');
    is(hack.on,false,'a machine marked absent still reads as present');
    ok(a.rows.some(function(r){return r.on}),'nothing reads as present in the machine list');
  });
  t('and what is missing is at the top, where the answers already given are',function(){
    is(a.rows[0].on,false,'the one answer given is buried in the list');
  });
  t('the screen says what the answers cost',function(){
    ok(/Недоступних вправ:/.test(a.txt),'nothing on the screen says how many exercises are being avoided: '+a.txt);
    ok(/Недоступних вправ: 1\b/.test(a.txt),'the count is wrong or missing: '+a.txt);
  });

  /* Switching a whole class off. */
  const noMach=await draw("gymEdit().no=[];gymEdit().eq={machine:false}");
  t('an equipment class switched off reads as switched off',function(){
    ok(noMach.eqOff.some(function(x){return /Тренажери/.test(x)}),
      'machines are off but nothing shows it: '+JSON.stringify(noMach.eqOff));
  });
  t('and the list under it says it no longer applies',function(){
    ok(/вимкнено/.test(noMach.txt),
      'the machine list is still offered as a live choice while every machine is already excluded');
  });
  t('switching a class off costs more than one machine',function(){
    const one=+(a.txt.match(/Недоступних вправ: (\d+)/)||[])[1];
    const many=+(noMach.txt.match(/Недоступних вправ: (\d+)/)||[])[1];
    ok(many>one,'turning off every machine avoided no more exercises than one machine did: '+many+' vs '+one);
  });

  const all=await draw("gymEdit().no=[];gymEdit().eq={}");
  t('a gym with everything says so plainly',function(){
    ok(/Усе є/.test(all.txt),'a complete gym is reported as avoiding something: '+all.txt);
  });

  /* The line says "через зал", so it counts what the GYM rules out and
     nothing else. A broken arm removes a great many exercises and belongs to
     the section below, not to this number — counting it here would tell
     somebody their gym was the problem when their arm was. */
  const hurt=await draw("gymEdit().no=[];gymEdit().eq={};ST.profile.limb=[{limb:'arm',side:'l',since:today()}]");
  t('the cost is the gym\'s doing only, not everything that is ruled out',function(){
    ok(/Усе є/.test(hurt.txt),
      'an injury was counted against the gym: '+hurt.txt.split('\n').filter(function(l){
        return /Недоступних вправ:|на місці/.test(l)}).join(' | '));
  });
  await p.evaluate(function(){ST.profile.limb=[];save()});

  t('the gym and equipment screens draw without errors',function(){ok(!errs.length,errs.join(' ; '))});

  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
