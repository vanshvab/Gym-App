/* OVERHUMAN — the strength forecast on the screen (ui/screen-forecast.js). The numbers of the seed, on paper:
   13 deadlift sessions every five days, sets of three from 125 to 137.5 kg: the last is 137.5 × 1.1 = 151.25 → "151 kg".
   5 % over it is 158.8 → 160, 2 % over it 154.3 → 155, and 155 is the one inside six weeks: 155 − 151 = 4 kg left.
   A set of three for 155: 155 / 1.1 = 140.9 → 140 on the bar; for 160: 145.5 → 145.
   Three sessions: 6 − 3 = 3 more to a forecast.
     node test/strength-screen.test.js

   @reaches public/js/ui/screen-forecast.js public/js/domain/strength-forecast.js */
const {boot,must}=require('./probe.js'), {SFC_SEED}=require('./sweep.js');
let pass=0,fail=0;
const t=(n,f)=>Promise.resolve().then(f).then(()=>{pass++;console.log('PASS '+n)},e=>{fail++;console.log('FAIL '+n+': '+e.message)});
const is=(a,b,m)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+' want '+y)};
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-25T09:00:00+01:00',page:{viewport:{width:320,height:568},timezoneId:'Europe/Oslo'}});
  if(!P){console.log('SKIP no browser\n\n0 passed, 1 failed');process.exit(1)}
  const p=P.page, ev=(f,a)=>p.evaluate(f,a), wait=n=>p.waitForTimeout(n||400), text=s=>ev(s=>[...document.querySelectorAll(s)].map(e=>e.textContent).join(' | ').replace(/[\u00a0\u202f]/g,' '),s);
  const seed=n=>ev(s=>{(0,eval)(s);save()},SFC_SEED(n)), top=()=>ev(()=>NAV.length?NAV[NAV.length-1].screen:''), rows=s=>ev(s=>[...document.querySelectorAll(s)].map(r=>[...r.children].map(c=>c.textContent.replace(/[\u00a0\u202f]/g,' '))),s);
  try{
    await t('from Statistics · Gym, one row, and Back returns there',async()=>{
      await seed(13);await ev(()=>{NAV=[];TAB='prog';viewSet('prog.scope','gym');render()});await wait();
      const n=await ev(()=>[...document.querySelectorAll('.wkopen')].filter(b=>/Strength forecast/.test(b.textContent)).length);
      if(!n)await ev(()=>{const b=[...document.querySelectorAll('[role=tab]')].find(b=>b.dataset.v==='gym');b.click()}).then(()=>wait());
      is(await ev(()=>{const l=[...document.querySelectorAll('.wkopen')].filter(b=>/Strength forecast/.test(b.textContent));if(l[0])l[0].click();return l.length}),1);await wait();
      is(await top(),'strength');await p.click('.k-back');await wait();is(await top(),'');
    });
    await t('the goal, about when, from where, and how sure: 155 kg, now 151, 4 kg left',async()=>{
      await ev(()=>strengthForecastOpen('s_deadlift'));await wait();
      const h=await text('.sf-hero');must(/^About 28 January155 kgnow 151 kgfor one rep$/.test(h),h);
      const k=await rows('.sf-three');is(k[0][1],'Left4 kg5 weeks');is(k[0][2],'Margin±14 kgon that day');must(/^Pace\+\d\.\d kga month$/.test(k[0][0]),k[0][0]);
      is(await rows('.sf-r.st'),[['155 kg','3 × 140 kg','28 January'],['160 kg','3 × 145 kg','no date yet']]);
      must(await ev(()=>/about 28 January, give or take 14 kg/.test(document.querySelector('.sf-ch').getAttribute('aria-label'))&&!/NaN|Infinity|undefined/.test(document.querySelector('.sf').innerHTML)),'the chart');
    });
    await t('a lift that stands still gets no date and says why, with its line only up to today',async()=>{
      await p.click('#seg-sfc button[data-v="s_bench_press"]');await wait();
      const w=await text('.sf-card');must(/No clear change/.test(w)&&!/about/i.test(await text('.sf-hero')),w);is(await ev(()=>document.querySelectorAll('.sf-three,.sf-r.st,.sf-lg .rg').length),0);
    });
    await t('the chosen lift stays after a reload',async()=>{
      await p.reload();await p.waitForFunction(()=>typeof ST!=='undefined'&&ST.sessions.length===13);await wait(600);await ev(()=>strengthForecastOpen());await wait();
      is(await ev(()=>document.querySelector('#seg-sfc [aria-selected=true]').dataset.v),'s_bench_press');
    });
    await t('another lift is opened from the list, at the top of the page',async()=>{
      await ev(()=>window.scrollTo(0,9999));await p.click('.sf-o[data-id="s_overhead_press"]');await wait();
      must(/3 more sessions to a forecast/.test(await text('.sf-card')),await text('.sf-card'));is(await ev(()=>window.scrollY),0);
    });
    await t('a sore back: the forecast waits, no goal is pushed',async()=>{
      await ev(()=>{injuriesEdit().push({area:'back',how:'tear',since:today()});save();strengthForecastOpen('s_deadlift')});await wait();
      const s=await text('.sf');must(/The forecast waits/.test(s)&&!/155 kg|28 January/.test(s),s);await ev(()=>{injuriesEdit().length=0;save()});
    });
    await t('three sessions: how many more it takes, no goal',async()=>{
      await seed(3);await ev(()=>{NAV=[];strengthForecastOpen('s_deadlift')});await wait();
      const s=await text('.sf');must(/3 more sessions to a forecast/.test(s)&&/143 kg/.test(await text('.sf-hero'))&&!/Steps to the goal/.test(s),s);
    });
    await t('no gym session at all: one plain line, and no row in Statistics',async()=>{
      await ev(()=>{ST.sessions=[];save();NAV=[];go('strength')});await wait();must(/Nothing to forecast from yet/.test(await text('.k-body')),await text('.k-body'));is(await ev(()=>sfcOpenRow()),'');
    });
    await t('the menu explains the forecast and says how often dated goals came true',async()=>{
      await seed(13);await ev(()=>{NAV=[];strengthForecastOpen('s_deadlift')});await wait();await p.click('.k-headr button');await wait();await ev(()=>document.querySelector('#scrim .menu button').click());await wait();
      must(/only 3 cases of 10/.test(await text('#scrim')),await text('#scrim'));
    });
    await t('on the smallest iPhone nothing is wider than the page',async()=>{await ev(()=>closeSheet());is(await ev(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.sf-three>div')].every(d=>d.scrollWidth<=d.clientWidth+1)),true)});
  }catch(e){fail++;console.log('FAIL '+e.message)}
  await P.browser.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
