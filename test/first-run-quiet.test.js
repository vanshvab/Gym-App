/* OVERHUMAN — a new install does not open with a red badge. (Audit D13)

   The "…" tab carried a red 1 from the very first launch, before anything
   had been entered: a reminder that it was time to take measurements, for a
   person who had never taken any and had nothing to compare them with. A
   badge is a thing to deal with. On the first screen there is nothing to
   deal with, so it is noise, and noise on day one teaches people to ignore
   the badge for good.

   The cause was arithmetic, not judgement: with no measurement on record
   the first round was dated six days BEFORE the app was opened, so it was
   overdue before it existed. It is now counted from the first day of
   actual use — the earliest workout or weigh-in — and until there is one
   there is nothing to be late for.

   Boots through test/probe.js, which refuses to measure until the language,
   the screen and the seeded state are each verified. */
const {boot}=require('./probe.js');

let pass=0,fail=0;
function t(n,f){try{f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);
  if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)}

(async function(){
  const p=await boot({lang:'uk',seed:'none',clockRun:'2026-12-08T12:00:00',state:"ST.sessions=[];ST.profile.bw=[];ST.profile.ms=[];"});
  if(!p){console.log('SKIP: playwright is not installed here');process.exit(0)}

  const r=await p.page.evaluate(async function(){
    const w=()=>new Promise(r=>setTimeout(r,80));
    const read=function(){
      const b=document.querySelector('nav.tabbar [data-tab="me"] .badge, nav.tabbar .badge');
      return{badge:b?b.textContent.trim():'', total:typeof pulseTotal==='function'?pulseTotal():null,
        due:typeof msIsDue==='function'?msIsDue():null};
    };
    TAB='train';NAV=[];render(); await w();
    const fresh=read();

    /* A week of real use, and nothing measured yet: now the reminder has
       something to be about. */
    const day=n=>{const d=new Date();d.setDate(d.getDate()-n);return d.toISOString().slice(0,10)};
    ST.sessions=[{id:'s1',date:day(9),name:'Day A',entries:[]}];
    ST.profile.bw=[{d:day(9),kg:84}];
    save(); render(); await w();
    const used=read();

    /* And on the very first day of use it is still quiet. */
    ST.sessions=[{id:'s1',date:day(0),name:'Day A',entries:[]}];
    ST.profile.bw=[{d:day(0),kg:84}];
    save(); render(); await w();
    const dayOne=read();
    return{fresh:fresh,used:used,dayOne:dayOne};
  });

  t('a fresh install carries nothing to deal with',function(){
    is(r.fresh.due,false,'a measurement is overdue on an account that has never had one');
    is(r.fresh.total,0,'the tab bar shows a badge on the first screen: '+r.fresh.badge);
  });
  t('and on the first day of training it is still quiet',function(){
    is(r.dayOne.due,false,'the reminder fires on the day the person starts');
    is(r.dayOne.total,0,'a badge on day one: '+r.dayOne.badge);
  });
  t('but after a week of training it does ask',function(){
    is(r.used.due,true,'the reminder never comes, which is the opposite mistake');
    ok(r.used.total>0,'nothing on the tab bar once the reminder is genuinely due');
  });
  t('the first screen drew without errors',function(){ok(p.clean(),p.errors.join(' ; '))});

  await p.close();
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})();
