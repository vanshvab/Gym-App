/* Sport › Run, Bike, Swim, Other made as the best apps make them (Ivan, 28 Dec: «Зроби їх такими, якими роблять їх, найкращі
   застосунки… Маркери, типу, то збережено, то додано. Якісь швидкі переходи, там, перейти, почати завтра, там, додати в календар,
   обрати день»). Through the running app with real taps.

     node test/sport-library-sheet.test.js                                                     */
const {boot}=require('./probe.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function eq(a,b,m){const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y)throw new Error((m||'')+' got '+x+', expected '+y)}
(async()=>{
  for(const lang of ['en','uk']){
    const P=await boot({lang,seed:'lifter',clock:'2026-12-28T09:00:00',page:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}});
    if(!P){console.log('SKIP: playwright is not installed here');console.log('\n0 passed, 1 failed');process.exit(1)}
    const pg=P.page, E=(f,a)=>pg.evaluate(f,a), W={en:{tom:'Tomorrow',copy:'Change a copy',onCal:'In the calendar: Tue 29 Dec'},uk:{tom:'Завтра',copy:'Змінити копію',onCal:'У календарі: вт, 29 груд'}}[lang];
    const errs=[];pg.on('pageerror',e=>errs.push(e.message));
    const run=sc=>E(sc=>{closeSheet();ST.cal={};ST.stw=[];ST.settings.sportRun='';save();viewSet('sport.scope',sc);NAV=[];setTab('train');render();scrollTo(0,0)},sc);
    const top=()=>E(()=>NAV.map(x=>x.screen).join('>'));
    const ready=async n=>{await pg.click('#sportplan .k-row');await pg.click('.cal-tpl:nth-child('+n+')')};

    await t('['+lang+'] the page leads with what is done now: Start, then logging, then planning ahead, then the week',async()=>{
      for(const sc of ['bike','run','swim','other']){
        await run(sc);
        const y=await E(()=>['#cd_entry','#sportlog','#sportplan','.calb'].map(s=>{const e=document.querySelector(s);return e?Math.round(e.getBoundingClientRect().top):null}));
        if(y.some(v=>v==null)||y.join()!==y.slice().sort((a,b)=>a-b).join())throw new Error(sc+': '+y);
        eq(await E(()=>document.querySelectorAll('#view .k-btn.primary').length),1,sc+': one main button');
      }
    });
    await t('['+lang+'] a ready workout is looked at first: nothing is planned until a day is chosen, and Tomorrow puts it on tomorrow',async()=>{
      await run('run');await ready(3);
      eq(await E(()=>[calList().length,!!document.querySelector('.sheet #calw_now'),!!document.querySelector('.sheet #calw_pick')]),[0,true,true]);
      await pg.click('.sheet .k-row:has-text("'+W.tom+'")');
      eq(await E(()=>calList().map(x=>[x.date,x.sport,x.stw])),[['2026-12-29','run','tpl:threshold']]);eq(await top(),'cal');
    });
    await t('['+lang+'] what is already in the calendar says so, in the list and on its card',async()=>{
      await E(()=>{NAV=[];render()});await pg.click('#sportplan .k-row');
      eq(await E(()=>[...document.querySelectorAll('.cal-tpl .cal-on')].map(e=>e.textContent)),[W.onCal]);
      await pg.click('.cal-tpl:nth-child(3)');eq(await E(()=>document.querySelector('.sheet .cal-on').textContent),W.onCal);
    });
    await t('['+lang+'] Choose a day puts it on the day tapped',async()=>{
      await run('bike');await ready(1);await pg.click('#calw_pick');await pg.click('.sheet .k-row:nth-child(5)');
      eq(await E(()=>calList().map(x=>[x.date,x.sport])),[['2027-01-01','bike']]);
    });
    await t('['+lang+'] Start now: on today, and the run it starts is that workout',async()=>{
      await run('run');await ready(2);await pg.click('#calw_now');await pg.click('.cd-tile[data-k="run"]');await pg.click('#cd_next');await pg.click('#cd_start');
      const r=await E(()=>[calList().map(x=>x.date),smoRun()&&smoRun().c.plan===calList()[0].id]);eq(r,[['2026-12-28'],true]);
      await E(()=>{smoRunClear();NAV=[];render()});
    });
    await t('['+lang+'] Change a copy opens the builder with the ready workout in it, and plans nothing',async()=>{
      await run('run');await ready(4);await pg.click('.sheet .k-row:has-text("'+W.copy+'")');await pg.waitForTimeout(300);
      eq(await E(()=>[NAV[NAV.length-1].screen,JSON.stringify(SB.steps.map(s=>s.k))===JSON.stringify(stwFromTpl('vo2','run').steps.map(s=>s.k)),calList().length]),['calEdit',true,0]);
    });
    await t('['+lang+'] from the calendar’s own day a ready workout still goes there at once',async()=>{
      await run('run');await E(()=>go('calAdd',{sport:'run',date:'2026-12-30'}));await pg.click('.cal-tpl:nth-child(1)');
      eq(await E(()=>[calList().map(x=>x.date),!!document.querySelector('.sheet #calw_pick')]),[['2026-12-30'],false]);
    });
    await t('['+lang+'] Other can be started too: every machine and outdoors to choose from',async()=>{
      await run('other');await pg.click('#cd_entry');eq(await top(),'cstart');
      if(await E(()=>document.querySelectorAll('.cd-tile').length)<3)throw new Error('too few to choose from');
    });
    await t('['+lang+'] no page errors',async()=>eq(errs,[]));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
