/* OVERHUMAN — "Чому так і що робити?", on the screen.

   The rules' own explanation is already in the sheet. This button asks for
   the same thing said for this lifter's numbers, and the whole design rests
   on one promise: the figures stay the rules'. So the paths that matter are
   the ones where the model is wrong or missing, not the one where it works.

   Boots through test/probe.js, which refuses to measure until the language,
   the screen and the seeded state are each verified. */
const path=require('path');
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

(async function(){
  /* The verdict explained needs figures. Since the volume review (Ivan, 14-15
     Dec) the seeded lifter's under-MEV muscles all reach 4 fractional sets:
     slow growth, information with no button. So the lifter sets their own
     biceps landmarks low, 2/3/4, and the 5 biceps sets of the week are over
     that MRV: a warning with its figures, 5 against 4. */
  const p=await boot({lang:'uk',seed:'lifter',
    state:"ST.profile.lmSet=Object.assign({},ST.profile.lmSet,{biceps:{mev:2,mav:3,mrv:4,at:Date.now()}});save();"});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}
  await p.screen("TAB='prog';NAV=[]",'.anlist');

  const out=await p.page.evaluate(async function(){
    const wait=function(){return new Promise(function(r){setTimeout(r,60)})};
    const read=function(){const b=document.querySelector('#anwhy');return b?b.innerText.trim():null};
    const res={};

    /* The session ended with the sheet open (without one nothing opens, test/signin-gate.test.js): the model
       cannot be metered, so the rule's own template answers, without a request. */
    let asked=0; const real0=window.api; window.api=async function(){asked++;return{}};
    coachSheet(0); const b0=document.querySelector('#anwhy button'); CL().token=null; CL().user=null;
    if(b0){b0.click(); await wait()}
    res.signedOut=read(); res.signedOutAsked=asked; res.signedOutItems=document.querySelectorAll('#anwhy li').length;
    window.api=real0;

    CL().token='t'; CL().user={handle:'x'}; save();
    closeSheet(); coachSheet(0);
    const btn=document.querySelector('#anwhy button');
    res.label=btn?btn.textContent.trim():null;

    /* What the brief actually carries, and what it must not. */
    const note=COACHLIST[0], brief=explainBrief(note);
    res.brief={code:brief.code,nums:brief.nums.length,carriesProse:/MEV — найменша/.test(JSON.stringify(brief))};

    const real=window.api;

    window.api=async function(){return{off:true,reason:'unset'}};
    coachWhy(0); await wait(); res.off=read();

    /* the Worker's shape (aiRoom): which ceiling, and ms until it frees */
    window.api=async function(){return{off:true,reason:'limit',limit:'burst',retry:5*60*1000}};
    coachWhy(0); await wait(); res.limit=read();

    window.api=async function(){return{text:'Ти на 40% нижче норми.'}};
    coachWhy(0); await wait(); res.invented=read();

    window.api=async function(){throw new Error('network')};
    coachWhy(0); await wait(); res.threw=read();

    const n=brief.nums[0]||{v:1,of:2};
    const good='Мʼяз отримує '+n.v+' сетів замість '+n.of+'. Додай 2 сети.';
    let calls=0;
    /* Only the explain requests count: the app makes its own while this runs
       (signed in, opening the app asks location/guess once, #93), and those
       are not the model being asked again. */
    window.api=async function(u){if(u!=='ai/explain')return{};calls++;return{text:good}};
    coachWhy(0); await wait(); res.good=read();
    /* Asked again with the same numbers: answered from what is already held,
       so the allowance is not spent twice. */
    closeSheet(); coachSheet(0); coachWhy(0); await wait();
    res.second=read(); res.calls=calls;

    window.api=real;
    return res;
  });

  t('signed out the button gives the rule\'s template, without a request',function(){
    ok(out.signedOut&&/Загальна порада/.test(out.signedOut),'signed out, the button led nowhere: '+out.signedOut);
    ok(out.signedOutItems>=1,'the template has no actions');
    is(out.signedOutAsked,0,'a signed-out tap still called the Worker, which can only answer 401');
  });
  t('signed in the button is there and says what it does',function(){
    is(out.label,'Чому так і що робити?');
  });
  t('the brief carries the verdict and its figures, not the rules\' prose',function(){
    is(out.brief.code,'overmrv');
    ok(out.brief.nums>0,'no figures went with the verdict, so there is nothing to explain');
    is(out.brief.carriesProse,false,'the rule\'s own paragraph travelled with the brief');
  });
  t('with no model the rule\'s template answers instead',function(){
    ok(/Загальна порада/.test(out.off),'an unavailable model left the screen empty: '+out.off);
  });
  t('a ceiling says which it is and when to try again',function(){
    ok(/Забагато запитів до AI поспіль\. Спробуй через 5 хвилин\./.test(out.limit),'a ceiling reads like a failure: '+out.limit);
    ok(/Загальна порада/.test(out.limit),'and the rule\'s template still answers: '+out.limit);
  });
  t('an invented number is thrown away',function(){
    ok(!/40/.test(out.invented),'"40%" reached the screen — a number nobody counted');
    ok(/Загальна порада/.test(out.invented),'it was dropped without an answer in its place: '+out.invented);
  });
  t('a failed request does not leave it thinking',function(){
    ok(out.threw&&!/Думаю/.test(out.threw),'the spinner is still there after the request failed: '+out.threw);
  });
  t('an answer that uses only the counted numbers is shown',function(){
    ok(/сетів замість/.test(out.good),'a clean answer was rejected: '+out.good);
  });
  t('and the same question is not paid for twice',function(){
    is(out.second,out.good,'the second ask showed something else');
    is(out.calls,1,'the model was asked again for numbers it had already explained');
  });
  t('the sheet draws without errors',function(){ok(p.clean(),p.errors.join(' ; '))});

  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
