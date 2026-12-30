/* OVERHUMAN — swimming programs with no start, a swim step by step, cut short, the pace after a test, as a person taps them
   (Ivan, 30 Dec, of the picture plavannia: «Так, будуй усе»). The data is test/start-plan-seed.js: 1.8, 1.6 and 2.2 km a week
   at 22 minutes a kilometre, 1:45 for 100 m, Monday 7 December 2026. By hand: 1900 m are 76 lengths of 25 m, 38 of 50; a hundred
   at 1:45 with 15 s of rest starts every 2:00; the test of 6:32 and 3:08 is 1:42.
     node test/swim-free-screen.test.js */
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
  const body=()=>ev(()=>document.body.innerText.replace(/\s+/g,' '));

  await t('faster on top, the others as tiles and nothing gone; eight weeks open on a tap; without an answer about pain nothing starts',async()=>{
    await show('splanSet swim list');for(const id of['swfstech','swfsopen','swfsform','swfstime','stfc25k','stfbase'])ok(await pg.$('#'+id),'no '+id);
    await tap('#swfsfast');is(await ev(()=>document.querySelectorAll('.swf-w').length),8);await tap('.k-bar .k-btn');is(await ev(()=>stpOn('swim')),null,'made with no answer');
    await tap('#seg-swfpain [data-v="no"]');await tap('.k-bar .k-btn');is(await ev(()=>{const p=stpOn('swim');return[p.mode,p.weeks.length,p.race]}),['sfast',8,'']);
  });
  await t('swims, minutes and technique move the week shown, and the plan made holds them; the stroke is one tap',async()=>{
    await show('splanSet swim time');await slide('swfmin',60);await slide('swfn',4);await slide('swftech',40);is(await ev(()=>document.querySelectorAll('#swfweek .bkf-d').length),4);
    await tap('[onclick^="swfStySheet"]');await tap('[onclick="swfStyPut(\'back\')"]');
    await tap('.k-bar .k-btn');is(await ev(()=>{const p=stpOn('swim');return[+p.amt,+p.tech,p.sty,p.days.length,p.pain]}),[60,40,'back',4,true]);
  });
  await t('open water: two kilometres in pieces and then whole; the distance and the water are kept',async()=>{
    await show('splanSet swim open');ok(/3 × 600 m, then 2 × 900 m/.test(await body()));ok(/Never swim alone/.test(await body()));
    await slide('swfkm',3);await tap('.spw-t[onclick*="now"]');await tap('#seg-swfpain [data-v="no"]');await tap('.k-bar .k-btn');is(await ev(()=>{const p=stpOn('swim');return[+p.amt,p.where]}),[3,'now']);
  });
  await t('today: lengths follow the pool, the steps add up to the swim, the start of each hundred is every two minutes',async()=>{
    await show('nd-sport-swim-why');ok(/76 lengths/.test(await text('.dc-fig')),await text('.dc-fig'));ok(/every 100 m in 1:45/.test(await text('#spdgoal')));ok(/2:00/.test(await text('#spdgoal')));
    is(await ev(()=>[...document.querySelectorAll('.swy-s .v b')].reduce((a,e)=>{const m=e.textContent.replace(/,/g,'').match(/(?:(\d+)\s×\s)?(\d+)/);return a+(+(m[1]||1))*+m[2]},0)),1900);
    await ev(()=>{viewSet('swim.pool',50);render()});await wait();ok(/38 lengths/.test(await text('.dc-fig')));await ev(()=>{viewSet('swim.pool',25);render()});await wait();
  });
  await t('why this one and the same in 30 minutes: a tap cuts it, Undo brings it back',async()=>{
    await show('nd-sport-swim-why');ok(/8 × 100 m/.test(await text('#swywhy')));const id=await ev(()=>calList().find(x=>x.prep&&x.date===today()&&x.sport==='swim').id), d=()=>ev(i=>calGet(i).dist,id);
    is(await d(),1.9);ok(/9 of 10/.test(await text('#swyshort')),await text('#swyshort'));await tap('#swyshort .k-btn');is(await d(),1.4);ok(!await pg.$('#swyshort'),'offers it again');await undo();is(await d(),1.9);
  });
  await t('strokes are said on the card of their day and stand on the plan',async()=>{
    await show('nd-sport-swim-count');await slide('swfstr',19);ok(/Saved: 19/.test(await text('#swfask')));await ev(()=>{NAV=[{screen:'splan',params:{sc:'swim'}}];render()});await wait();ok(/19/.test(await text('#swfstrokes')));
    await show('splan swim tech');ok(/22/.test(await text('#swfstrokes'))&&/20/.test(await text('#swfstrokes'))&&/week 4 of 6/.test(await text('#swfstrokes')));
  });
  await t('the pace after the test: nothing changes until Apply; Keep is not asked about again',async()=>{
    await show('swimThr');const v=()=>ev(()=>Math.round(100/thrAt('css','swim')));is(await v(),105);ok(/1:42/.test(await body()));
    await tap('[onclick^="swyApply"]');is(await v(),102);await undo();is(await v(),105,'undone');await show('swimThr');await tap('[onclick^="swyKeepGo"]');is(await v(),105);is(await ev(()=>swyAdvice(stpOn('swim'))),null);
  });
  await t('set up: the minutes changed there are in the plan after Save',async()=>{
    await show('splanTune swim time');await slide('swfmin',60);await slide('swftech',0);await tap('#st_go');await ev(()=>{const b=document.querySelector('#sheet [onclick*="splTuneApply"],[onclick*="splTuneDo"],[role=dialog] .primary');b&&b.click()});await wait();
    is(await ev(()=>{const p=stpOn('swim');return[+p.amt,+p.tech,p.sty]}),[60,0,'back']);
  });
  await t('the whole plan: twelve weeks, a tap opens one; the word run is nowhere',async()=>{
    await show('splanWeeks swim');is(await ev(()=>document.querySelectorAll('.swf-w').length),12);
    for(const id of['splanWeeks swim','splan swim fast','splan swim tech','splanTune swim open','nd-sport-swim-why']){await show(id);const x=await ev(()=>(document.querySelector('.k-screen')||document.body).innerText.replace(/^.*Swim\n.*Other/s,''));const m=x.match(/.{0,20}\b(run|ride)(s|ning)?\b.{0,20}/i);ok(!m||/Run\s*$/.test(m[0]),id+': '+(m||[''])[0])}
  });
  await t('no script error on the way',async()=>is(errs,[]));
  await P.close();console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log(e.stack);process.exit(1)});
