/* OVERHUMAN — Form and Fitness on the screen, and the plan on a sport's page (ui/screen-form.js).
   Expected figures come from this file's own loop of the published formula: an exponential average with time constants of
   42 and 7 days (Banister; docs/science/sources.md S07), divided by the weight its history has had, 1 − (1 − k)^n; the
   morning's value is the evening before. A ride's load on paper: 60 min at 200 W, threshold 250 W → (200/250)² × 100 = 64.
     node test/form-screen.test.js */
const {boot,must}=require('./probe.js');
let pass=0,fail=0;
const t=(n,f)=>Promise.resolve().then(f).then(()=>{pass++;console.log('PASS '+n)},e=>{fail++;console.log('FAIL '+n+': '+e.message)});
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
/* loads[0] is the first day with a load; the value after the last of them */
const avg=(loads,tau)=>{const k=1-Math.exp(-1/tau);let v=0;loads.forEach(L=>{v+=(L-v)*k});return v/(1-Math.pow(1-k,loads.length))};
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-10T09:00:00+01:00',page:{viewport:{width:390,height:844},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), text=s=>ev(s=>[...document.querySelectorAll(s)].map(e=>e.textContent).join(' | ').replace(/\u00a0/g,' '),s);
  /* a ride every `step` days, the first `days` days ago, the last yesterday or earlier */
  const seed=(days,step)=>ev(([n,s])=>{ST.cal={};ST.sessions=[];ST.activities=[];ST.thr={p:{id:'p',kind:'power',sport:'bike',v:250,from:'2020-01-01',at:1,src:'typed',off:false}};
    for(let k=n;k>0;k-=s)ST.activities.push({id:'r'+k,type:'bike',date:addDays(today(),-k),dur:60,np:200,dist:30,source:'garmin'});save();viewSet('sport.scope','bike');NAV=[];TAB='train';render()},[days,step]);
  const loads=(days,step)=>Array.from({length:days},(_,i)=>i%step?0:64);
  const show=()=>ev(()=>{NAV=[];go('form',{sc:'bike'})});
  /* the open week on the sport's page: the figure under each day, by weekday */
  const week=()=>ev(()=>Object.fromEntries([...document.querySelectorAll('.calb-c')].map(e=>[e.querySelector('small').textContent,(e.querySelector('.calb-n')||{}).firstChild.textContent])));
  try{
    await t('60 days of rides: the tiles and the screen show the Fitness, Fatigue and Form of the formula',async()=>{
      await seed(60,2);const L=loads(60,2),F=avg(L,42),T=avg(L,7),d=Math.round(F-T),sg=d>0?'+'+d:d<0?'−'+-d:'0';
      must((await text('[data-metric=form-fit]')).includes('Fitness'+Math.round(F)+'fatigue '+Math.round(T)),await text('[data-metric=form-fit]'));
      must((await text('[data-metric=form]')).includes(sg+' · this morning'),await text('[data-metric=form]')+' want '+sg);
      await p.click('[data-metric=form]');await p.waitForTimeout(400);
      must((await text('.fm-head')).includes('Fitness '+Math.round(F)+', Fatigue '+Math.round(T)),await text('.fm-head'));
    });
    await t('Fatigue comes on day 14 and Fitness on day 42, not a day sooner',async()=>{
      /* today is day n of the history when the first ride was n − 1 days ago */
      for(const [n,fat,fit] of [[13,false,false],[14,true,false],[41,true,false],[42,true,true]]){
        await seed(n-1,1);await show();const s=await text('.fm-head');
        is([/Fatigue/.test(s),/Fitness/.test(s)],[fat,fit],'day '+n);
      }
    });
    await t('a short history says which day it is and the date Fitness comes',async()=>{
      await seed(2,1);must(/What appears, and when/.test(await text('.fm-card')),'the page does not say what comes when');must(/Day 3 of 42\. Ready on 18 Jan/.test(await text('[data-metric=form-fit]')),await text('[data-metric=form-fit]'));   // 10 Dec + 39 days
    });
    await t('no history: no tiles, no empty chart, and the screen says what comes when',async()=>{
      await seed(0,1);is(await ev(()=>document.querySelectorAll('[data-metric^=form]').length),0);await show();is(await ev(()=>document.querySelectorAll('.fm-ch').length),0);must(/42 days of history/.test(await text('.fm-soon')),'nothing said');
    });
    await t('race day: the figures are the formula run on over the planned load, and the race is named',async()=>{
      await seed(60,2);
      await ev(()=>{calPut({date:'2026-12-12'},{sport:'bike',name:'Hour',steps:[{id:'a',k:'work',dur:{t:'time',v:3600},tgt:{m:'power',lo:100,hi:100}}]});calPut({date:'2026-12-20',sport:'bike',kind:'race',dur:60})});
      await show();
      const L=loads(60,2).concat([0,0,100,0,0,0,0,0,0,0]),F=avg(L,42),T=avg(L,7);   // the morning of the 20th: ten evenings after the 10th began
      const got=await text('.fm-three div'), race=await ev(()=>{const r=loadForecast('2026-12-20','bike').rows.pop();return[Math.round(r.form),Math.round(r.load)]});
      must(/On race day, 20 Dec/.test(await text('.fm-card b')),'the race is not named');
      const own=Math.round(F-T);is(race[0],own,'Form on the morning of the race');must(got.includes((own>0?'+':'−')+Math.abs(own)+'form'),got);must(got.includes(Math.round(F)+'fitness'),'Fitness of that morning, not after the race: '+got+' want '+Math.round(F));
    });
    await t('today: the plan stands first, and the week shows what was planned and what was done',async()=>{
      await seed(60,2);await ev(()=>{calPut({date:'2026-12-10'},stwFromTpl('threshold','bike'));calPut({date:'2026-12-13',sport:'bike',kind:'long',dur:120});render()});
      must(/Today.*Threshold 2 × 20/.test(await text('.cal-head')),await text('.cal-head'));must(/Next: Sun · /.test(await text('.k-row')),'no next workout');
      /* a ride every second day, the last one two days ago: Tuesday the 8th, 64 */
      const w=await week();must(w.Mon==='–'&&w.Tue==='64'&&w.Wed==='–'&&w.Thu!=='–'&&w.Sun!=='–',JSON.stringify(w));
    });
    await t('done today: the card says so and opens the ride, and the ride is not shown twice',async()=>{
      await ev(()=>{ST.activities.push({id:'now',type:'bike',date:today(),dur:70,np:225,dist:33,source:'garmin'});save();render()});
      must(/Done|Partly|Over plan/.test(await text('.cal-head')),await text('.cal-head'));is(await ev(()=>document.querySelectorAll('.hero').length),0,'a second card');
    });
    await t('a finger on the chart reads that day',async()=>{
      await show();const b=await p.locator('.fm-ch').first().boundingBox();await p.mouse.click(b.x+b.width*.6,b.y+40);
      must(/\d+ \w+.*: Fitness .*Fatigue .*Form /.test(await text('.fm-read')),await text('.fm-read'));
    });
    /* what the review of 23 Dec found */
    await t('a ride is in the week strip while the app still asks which plan it was',async()=>{
      await seed(60,2);await ev(()=>{calPut({date:today()},stwFromTpl('threshold','bike'));['a','b'].forEach(k=>ST.activities.push({id:'q'+k,type:'bike',date:today(),dur:60,np:200,dist:30,source:'garmin',name:k}));save();render()});
      const own=await ev(()=>calItems(today(),today(),'bike').some(i=>i.ask));must(own,'nothing is asked here');is((await week()).Thu,'128');
    });
    await t('the figures of one day add up: Form is that Fitness minus that Fatigue, and today reads as the header',async()=>{
      await seed(60,2);await ev(()=>{ST.activities.push({id:'t0',type:'bike',date:today(),dur:120,np:220,dist:50,source:'garmin'});calPut({date:addDays(today(),10),sport:'bike',kind:'race',dur:120});save()});await show();
      const b=await p.locator('.fm-ch').first().boundingBox(), at=await ev(()=>{const l=document.querySelector('.fm-ch line[stroke-opacity=".5"]');return +l.getAttribute('x1')/document.querySelector('.fm-ch').viewBox.baseVal.width});
      await p.mouse.click(b.x+b.width*at,b.y+40);const s=await text('.fm-read'), n=s.replace(/−/g,'-').match(/Thu.*Fitness (\d+), Fatigue (\d+), Form ([+-]?\d+)/);must(n,'today was not read: '+s);
      must(Math.abs(n[1]-n[2]-n[3])<=1,s);must((await text('.fm-head')).includes('Fitness '+n[1]+', Fatigue '+n[2]),s+' against '+await text('.fm-head'));
    });
    await t('a race four months away is still race day, not "the end of the plan"',async()=>{
      await seed(60,2);await ev(()=>calPut({date:addDays(today(),120),sport:'bike',kind:'race',dur:120}));await show();must(/On race day, 9 Apr/.test(await text('.fm-card b')),await text('.fm-card b'));
    });
    await t('a ride without power or pulse is not a rest day',async()=>{
      await seed(60,2);await ev(()=>{ST.activities.push({id:'u',type:'bike',date:addDays(today(),-1),dur:120,dist:50,source:'manual'});save();render()});is((await week()).Wed,'?');must(/without power or heart rate/.test(await text('.calb')),'no reason');
    });
    await t('one ride half a year ago is not a state of today',async()=>{
      await ev(()=>{ST.cal={};ST.activities=[{id:'o',type:'bike',date:addDays(today(),-200),dur:60,np:200,dist:30,source:'garmin'}];save();NAV=[];render()});is(await ev(()=>document.querySelectorAll('[data-metric^=form]').length),0);
    });
    await t('a plan does not take the way to connect a watch away',async()=>{
      await seed(0,1);await ev(()=>{calPut({date:today(),sport:'bike',kind:'easy',dur:60});render()});must(await ev(()=>!!document.querySelector('[onclick*="connectOpen"]')),'gone');
    });
    await t('the chart text is 11 px on a narrow phone',async()=>{
      await seed(60,2);await p.setViewportSize({width:320,height:568});await show();const h=await ev(()=>{const s=document.querySelector('.fm-ch');return s.getBoundingClientRect().width/s.viewBox.baseVal.width*11});must(h>=10.9,h);await p.setViewportSize({width:390,height:844});
    });
    await t('no errors on the page',()=>is(P.errors,[]));
  }finally{await P.close()}
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message+'\n\n'+pass+' passed, '+(fail+1)+' failed');process.exit(1)});
