/* OVERHUMAN — what leaves the phone says nothing about the body.
   Ivan, 25 Dec: «Особисті дані по дефолту закриті у всіх».

   The same training is sent twice: by a person of 60 kg and by the same person at 110 kg, with other measurements, body
   fat, height, age, food, sleep, cycle, pains and an e-mail. Whatever goes out has to be the same to the last character.
     1. the post (feed, profile, comparison and competitions all read it);
     2. the record card;
     3. the photo and fact cards;  4. a program sent to a friend or by a link;
     5. the month and the year pictures as they first open;  6. a workout file for another app.
     node test/personal-data-out.test.js                                          */
const {boot}=require('./probe.js');
const S=require('./recap-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
(async()=>{
  const P=await boot({lang:'en',seed:'lifter'});
  if(!P){console.log('FAIL playwright is not installed');process.exit(1)}
  const ev=(f,a)=>P.page.evaluate(f,a);
  await ev(s=>{(0,eval)(s);
    const set=(w,r)=>({w,reps:r,rir:0,done:true}), one=(id,d,w)=>({id,date:d,dayName:'Pull',durationMin:50,entries:[{exId:'s_pull_up',sets:[set(w,5),set(w,5)]},{exId:'s_push_up',sets:[set(0,20)]},{exId:'s_bench_press',sets:[set(80,5)]}]});
    window.__A=one('pdA',addDays(today(),-7),10);window.__B=one('pdB',today(),20);ST.sessions.unshift(__B,__A);
    window.__body=(kg,k)=>{const p=ST.profile,d=today();
      p.bw=[{date:d,kg},{date:addDays(d,-7),kg}];p.h=150+k;p.height=150+k;p.born=1970+k;p.bf=10+k;
      p.ms=[{id:'pm'+k,date:d,at:1,waist:70+k,chest:90+k,bf:10+k}];
      p.injuries=k>20?[{id:'i1',part:'shoulder',on:true,at:1}]:[];
      ST.daily=[{date:d,sleep:300+k,hrv:40+k}];if(ST.cloud&&ST.cloud.user)ST.cloud.user.email='m'+k+'@example.com';};
  },S.FILL).catch(async e=>{throw e});
  /* the two bodies, one after the other */
  const both=async f=>{const o=[];for(const [kg,k] of[[60,5],[110,40]]){await ev(([kg,k])=>{__body(kg,k);save()},[kg,k]);o.push(await ev(f))}return o};
  const same=async(name,f,has)=>t(name,async()=>{const [a,b]=await both(f);ok(a&&a!=='null'&&a!=='undefined','nothing was made');
    ok(!has||has.test(a),'the case is empty: '+a.slice(0,200));
    if(a!==b){let i=0;while(a[i]===b[i])i++;throw new Error('differs: '+a.slice(Math.max(0,i-60),i+40)+'  |  '+b.slice(Math.max(0,i-60),i+40))}});
  await t('the two bodies really are read by the app',async()=>{const [a,b]=await both(()=>bwOn(today()));ok(a===60&&b===110,a+' '+b)});
  await same('a post is the same whatever the body',()=>JSON.stringify([toPayload(__A),toPayload(__B)]),/s_pull_up/);
  await same('the record card is the same whatever the body',()=>{const d=shareWorkout(__B);return JSON.stringify(d.hero)+shareCanvas({kind:'best',fmt:'story',data:d}).toDataURL()},/s_pull_up/);
  await t('a barbell record keeps its estimate',async()=>{
    const est=await ev(()=>{const s=(id,d,w)=>({id,date:d,entries:[{exId:'s_bench_press',sets:[{w,reps:5,rir:0,done:true}]}]});ST.sessions=ST.sessions.filter(x=>!(x.entries||[]).some(e=>e.exId==='s_bench_press'));ST.sessions.unshift(s('bA',addDays(today(),-7),80));const h=shareWorkout(s('bB',today(),90)).hero;ST.sessions.unshift(__B,__A);return h.est});
    ok(est===105,'90 kg × 5 to the limit is 90 × (1 + 5/30) = 105 by Epley, the card says '+est)});
  await same('the photo and fact figures are the same whatever the body',()=>{const d=shareWorkout(__B);delete d.hero;return JSON.stringify([d,shareFact(__B)])},/"vol":\d/);
  await same('a program is the same whatever the body',()=>JSON.stringify(sharePackOf('meso',ST.mesos[0].id,true)||sharePackOf('program',ST.mesos[0].id,true)),/slots/);
  await same('the month picture is the same until a figure is turned on',()=>JSON.stringify(recapShareSpec(recapMonth('2026-11'),[],'post')),/items/);
  await same('the year picture is the same until a figure is turned on',()=>JSON.stringify(recapYPoster(recapYear('2026'),[],'post')),/items/);
  await same('a workout file is the same whatever the body',()=>{
    ST.thr={p:{id:'p',kind:'power',sport:'bike',v:250,from:'2026-01-01',at:1,src:'typed',off:false}};
    const w={id:'w',name:'Test',sport:'bike',steps:[{id:'a',k:'work',dur:{t:'time',v:600},tgt:{m:'power',lo:90,hi:100}}]}, z=wofZwo(w), f=wofFit(w,today(),{now:1.7e12});
    return JSON.stringify([z.text||z,f.bytes?Array.from(f.bytes):f])},/workout_file/);
  ok(P.errors.length===0,'page errors: '+P.errors.join(' | '));
  await P.close();
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
