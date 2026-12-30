/* OVERHUMAN — cycling programs with no start, a mountain start, a ride explained and cut, a threshold moved, as a person taps
   them (Ivan, 30 Dec, of the picture velo-programy: «Так, будуй усі»). The data is test/start-plan-seed.js: 181 km a week at
   25 km/h, Monday 7 December 2026. By hand: 100 km and 1500 m weigh 100 + 1500 / 45 = 133 flat km, 5:20 at 25 km/h; 2000 m
   make it 144; 95 % of the test's 243 W is 231.
     node test/bike-free-screen.test.js */
const {boot,must}=require('./probe.js'), S=require('./start-plan-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
const ok=(c,m)=>{if(!c)throw new Error(m||'not true')}, is=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))};
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-07T14:00:00+01:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('FAIL playwright is not installed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), wait=()=>P.settled(), errs=[];pg.on('pageerror',e=>errs.push(e.message));
  const show=async id=>{const s=S.SCREENS.find(x=>x.id===id);must(s,'no seed '+id);await ev(j=>{document.querySelectorAll('.toast').forEach(e=>e.remove());closeSheet();(0,eval)(j);render()},s.go);await wait()};
  const tap=async sel=>{must(await pg.$(sel),'nothing at '+sel);await P.tap(sel);await wait()};
  const text=sel=>ev(s=>{const e=document.querySelector(s);return e?e.innerText.replace(/\s+/g,' ').trim():null},sel);
  const undo=async()=>{await ev(()=>[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Undo').click());await wait()};
  const slide=async(id,v)=>{await ev(([i,v])=>{const r=document.getElementById(i);r.value=v;r.dispatchEvent(new Event('input',{bubbles:true}));r.dispatchEvent(new Event('change',{bubbles:true}))},[id,v]);await wait()};

  await t('the threshold on top, the others as tiles; a tap opens the eight weeks; without an answer about pain nothing starts',async()=>{
    await ev(j=>{(0,eval)(j);viewSet('splan.prog','free');NAV=[{screen:'splan',params:{sc:'bike'}},{screen:'splanSet',params:{sc:'bike',step:'dist'}}];render()},S.BIKES);await wait();
    for(const id of['bkftime','bkfclimb','bkfform','stfc25k'])ok(await pg.$('#'+id),'no '+id);
    await tap('#bkflift');is(await ev(()=>document.querySelectorAll('.bkf-w').length),8);await tap('.k-bar .k-btn');is(await ev(()=>stpOn('bike')),null,'made with no answer');
    await tap('#seg-bkfpain [data-v="no"]');await tap('.k-bar .k-btn');is(await ev(()=>{const p=stpOn('bike');return[p.mode,p.weeks.length,p.race]}),['lift',8,'']);
  });
  await t('hours and rides move the week shown, and the plan made holds them',async()=>{
    await show('splanSet bike time');await slide('bkfh',5);await slide('bkfn',4);is(await ev(()=>[splDraft('bike').days.length,document.querySelectorAll('#bkfweek .bkf-d').length]),[4,4]);
    await tap('.k-bar .k-btn');const p=await ev(()=>{const p=stpOn('bike');return{a:+p.amt,m:p.weeks.filter(w=>!w.light).map(bkfMin)}});is(p.a,5);ok(p.m.every(m=>Math.abs(m-300)<=15),JSON.stringify(p.m));
  });
  await t('the plan made is the plan shown: its firm rides and the place chosen, and "both" puts a firm ride on the trainer',async()=>{
    await show('splanSet bike time');await tap('[onclick*="where:\'mix\'"]');await ev(()=>stmPut('bike',{pain:'no'}));await wait();const both=await ev(()=>stmBuild(bkfQ(splDraft('bike'))).b.weeks.map(w=>w.slots.filter(s=>s.hard>0).length));ok(both[0]===2,'ASSUMPTION BROKEN: '+both);
    await tap('.k-bar .k-btn');is(await ev(()=>{const p=stpOn('bike');return[p.where,p.weeks.map(w=>w.slots.filter(s=>s.hard>0).length)]}),['mix',both]);
    await ev(j=>{(0,eval)(j);render()},S.BIKEOF('x.prep.f'));await wait();is(await ev(()=>bkfTodayPlace()),'trainer');
  });
  await t('a mountain start: what it weighs and its time follow the slider under the finger',async()=>{
    await show('splanSet bike mount');is([await text('#bkf_k'),await text('#bkf_m')],['100','≈ 5:20']);ok(/133 km/.test(await text('#splanbody')||await ev(()=>document.body.innerText)),'no 133');
    const id=await ev(()=>[...document.querySelectorAll('input[type=range]')][1].id);await slide(id,2000);is(await ev(()=>+splDraft('bike').up),2000);ok(/144 km/.test(await ev(()=>document.body.innerText)),'no 144');
    await tap('.k-bar .k-btn');is(await ev(()=>{const p=stpOn('bike');return[p.goal.km,p.goal.up,p.ground]}),[100,2000,'hills']);
  });
  await t('from nothing: eight bars from 65 to 150 minutes, and never the word run',async()=>{
    await show('splan bike zero');is(await ev(()=>[...document.querySelectorAll('#bkfzero .bkf-0 b')].map(b=>+b.textContent)),[65,75,85,95,110,125,140,150]);
    for(const id of['splan bike zero','splan bike mount','splanTune bike mount','splanWeeks bike']){await show(id);const x=await ev(()=>document.body.innerText);ok(!/\brun(s|ning)?\b/i.test(x),id+': '+(x.match(/.{20}\brun(s|ning)?\b.{20}/i)||[''])[0])}
  });
  await t('why this ride and the same one in 40 minutes: a tap cuts it, Undo brings it back',async()=>{
    await show('nd-sport-bike-why');ok((await text('#bkdwhy')).length>40);const id=await ev(()=>calList().find(x=>x.prep&&x.date===today()&&x.sport==='bike').id), d=()=>ev(i=>calGet(i).dur,id), was=await d();
    ok(was>50,'ASSUMPTION BROKEN: '+was);await tap('#bkdshort .k-btn');is(await d(),40);ok(!await pg.$('#bkdshort'),'offers it again');await undo();is(await d(),was);
  });
  await t('the threshold after the test: nothing changes until Apply; Keep is not asked about again',async()=>{
    await show('bikeThr');const v=()=>ev(()=>thrAt('power','bike')), was=await v();ok(/231/.test(await ev(()=>document.body.innerText)));is(was,220);
    await tap('[onclick^="bkdApply"]');is(await v(),231);await undo();is(await v(),220,'undone');await show('bikeThr');await tap('[onclick^="bkdKeepGo"]');is(await v(),220);is(await ev(()=>bkdAdvice(stpOn('bike'))),null);
  });
  await t('no script error on the way',async()=>is(errs,[]));
  await P.close();console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log(e.stack);process.exit(1)});
