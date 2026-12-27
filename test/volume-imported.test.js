/* OVERHUMAN — imported training has to show up in the weekly volume.

   Ivan's wife imported her Hevy history. The sessions were in the history
   and nothing was in "Обʼєм за тиждень" when she paged back. I said the
   screen worked, because my probe printed what looked like a working screen
   — it had searched for the Ukrainian heading while the app was rendering
   in English, found nothing either way, and I read the nothing as the
   answer.

   So this is the claim, made properly: an imported week shows its sets, in
   the week it belongs to, in both languages, on the screen a person looks
   at. It boots through test/probe.js, which refuses to measure anything
   until the language, the screen and the seeded state are each verified.

   The rows below are a Hevy export's own shape and its own English exercise
   names — the ones her file used — with nothing of hers in them. */
const path=require('path');
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(a!==b)throw new Error((m||'')+' got '+JSON.stringify(a)+' want '+JSON.stringify(b))}

/* Two sessions, three weeks apart, so paging back has to reach them. Their days are counted back from today, in the
   export's own way of writing a date: written as 10 November and 20 October 2026, the older one left the ten weeks
   this test pages through on Monday 28 December, and the test went red on every branch that day. */
const hevyDay=function(back){
  const d=new Date();d.setDate(d.getDate()-back);
  return d.getDate()+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()]+' '+d.getFullYear()+', 17:00';
};
const CSV=(function(){
  const head='"title","start_time","end_time","description","exercise_title","superset_id",'+
    '"exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"\n';
  const row=function(title,when,ex,i,w,r){
    return'"'+title+'","'+when+'","'+when+'","","'+ex+'",,"",'+i+',"normal",'+w+','+r+',,,';
  };
  const out=[];
  ['Lat Pulldown','Seated Cable Row','Lateral Raise'].forEach(function(ex){
    for(let i=0;i<3;i++)out.push(row('Upper',hevyDay(14),ex,i,20,10));
  });
  ['Romanian Deadlift','Seated Leg Curl'].forEach(function(ex){
    for(let i=0;i<3;i++)out.push(row('Lower',hevyDay(35),ex,i,40,10));
  });
  return head+out.join('\n');
})();

(async function(){
  const p=await boot({lang:'uk',seed:'none',state:"ST.sessions=[];ST.customEx=[];ST.imports=[];"});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}

  /* Import it the way the app does, then read the app's own numbers — not
     its words, which is where the last probe went wrong. */
  const r=await p.page.evaluate(function(text){
    const f=importInspect('workout_data.csv',text);
    if(f.status!=='ready')return{err:'the file was not read: '+f.status+' '+(f.err||'')};
    importCommit([f],{});
    const weeks=[];
    for(let w=0;w<10;w++){
      const ws=addDays(weekStart(today()),-7*w), v=weeklyVol(ws);
      weeks.push({w:w,ws:ws,sets:Object.keys(v).reduce(function(a,k){return a+v[k]},0)});
    }
    return{sessions:ST.sessions.length,
      exercises:ST.sessions.reduce(function(a,s){return a+s.entries.length},0),
      noMuscle:ST.sessions.reduce(function(a,s){
        return a+s.entries.filter(function(e){const x=exById(e.exId);return !x||!x.pri.length}).length},0),
      weeks:weeks};
  },CSV);

  t('the export is read and its sessions are stored',function(){
    ok(!r.err,r.err||'');
    is(r.sessions,2,'both workouts should be in the history');
    is(r.exercises,5,'every exercise in the file');
  });
  t('and every exercise it names is matched to a muscle',function(){
    is(r.noMuscle,0,'an imported exercise with no muscle contributes nothing to volume, however many sets it holds');
  });
  t('the weeks that hold training report their sets',function(){
    const live=r.weeks.filter(function(x){return x.sets>0});
    is(live.length,2,'expected two weeks with sets, got: '+JSON.stringify(live));
    /* Three exercises of three sets in the later week, two of three in the earlier.
       The first version of this test asked for nine in both and the harness
       stopped it — which is the whole point of the harness: an expectation
       I had not thought through failed loudly instead of printing a number
       I would have read out as the app's. */
    is(live.map(function(x){return x.sets}).sort().join(','),'6,9',
      'the weeks do not hold what the file put in them: '+JSON.stringify(live));
  });
  t('and the weeks between them are empty rather than wrong',function(){
    ok(r.weeks.some(function(x){return x.sets===0}),'every week reported sets, which cannot be true');
  });

  /* Now the screen itself, in both languages, asserted by selector. */
  for(const lang of ['uk','en']){
    const q=await boot({lang:lang,seed:'none',
      state:"ST.sessions=[];ST.customEx=[];ST.imports=[];"});
    await q.page.evaluate(function(text){
      const f=importInspect('workout_data.csv',text); importCommit([f],{});
      /* page back to the week that holds the later session, fourteen days ago */
      const want=weekStart(addDays(today(),-14));
      VWK=0; for(let i=0;i<20;i++){ if(addDays(weekStart(today()),-7*VWK)===want)break; VWK++ }
      TAB='prog';NAV=[];render();
    },CSV);
    const shown=await q.page.evaluate(function(){
      const el=document.querySelector('.vcweek');
      const card=el&&el.closest('.card');
      const bars=card?card.querySelectorAll('[class*=vcb],[class*=bar]').length:0;
      return{hasChart:!!el, bars:bars, text:card?card.innerText.replace(/\n/g,' '):''};
    });
    t('the weekly volume is drawn and carries its numbers ('+lang+')',function(){
      ok(shown.hasChart,'the weekly volume block is not on the progress screen at all');
      /* The nine sets: 6 for the back (pulldown and row) and 3 for the side delts, each number drawn
         before its muscle's name. The card has no total: an earlier "9" here was the count of muscles
         that need more, and it moved to 10 once rows also count toward the traps (S24). */
      ok(/(^|\s)6 (Back|Спина)(\s|$)/.test(shown.text),'the back\'s six sets of that week are not shown: '+shown.text.slice(0,160));
      ok(/(^|\s)3 (Side delts|Середні дельти)(\s|$)/.test(shown.text),'the side delts\' three sets of that week are not shown: '+shown.text.slice(0,160));
    });
    t('the screen reports no errors ('+lang+')',function(){ok(q.clean(),q.errors.join(' ; '))});
    await q.close();
  }

  t('the import ran without page errors',function(){ok(p.clean(),p.errors.join(' ; '))});
  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
