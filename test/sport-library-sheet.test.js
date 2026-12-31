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
      await run('run');await ready(2);await pg.click('#calw_now');await pg.click('#cd_kind');await pg.click('.cd-tile[data-k="run"]');await pg.click('#cd_start');
      const r=await E(()=>[calList().map(x=>x.date),smoRun()&&smoRun().c.plan===calList()[0].id]);eq(r,[['2026-12-28'],true]);
      await E(()=>{smoRunClear();NAV=[];render()});
    });
    await t('['+lang+'] Start now and then Back: nothing is written, and Back brings the card again',async()=>{
      await run('run');await ready(2);await pg.click('#calw_now');eq(await top(),'calAdd>cready');
      await E(()=>navBack());await pg.waitForTimeout(400);
      eq(await E(()=>[calList().length,!!document.querySelector('.sheet #calw_now')]),[0,true]);
    });
    await t('['+lang+'] Start now on a workout already on today runs that one: no second copy',async()=>{
      await run('run');await ready(3);await pg.click('.sheet .k-row:nth-child(1)');   // Today
      await E(()=>{NAV=[];render()});await ready(3);await pg.click('#calw_now');await pg.click('#cd_kind');await pg.click('.cd-tile[data-k="run"]');await pg.click('#cd_start');
      eq(await E(()=>[calList().length,smoRun().c.plan===calList()[0].id]),[1,true]);await E(()=>{smoRunClear();NAV=[];render()});
    });
    await t('['+lang+'] every week for 4 weeks holds for Start now too',async()=>{
      await run('run');await pg.click('#sportplan .k-row');await E(()=>calAddRep(4));await pg.click('.cal-tpl:nth-child(1)');
      if(!await E(()=>!!document.querySelector('#calw_rep')))throw new Error('the weeks are not said on the card');
      await pg.click('#calw_now');await pg.click('#cd_kind');await pg.click('.cd-tile[data-k="run"]');await pg.click('#cd_start');
      eq(await E(()=>calList().map(x=>x.date).sort()),['2026-12-28','2027-01-04','2027-01-11','2027-01-18']);await E(()=>{smoRunClear();NAV=[];render()});
    });
    await t('['+lang+'] a saved workout: its card puts it on today; removed meanwhile, the card closes and says so',async()=>{
      await run('run');await E(()=>{stwSave({id:'mine1',name:'Tuesday hills',sport:'run',tpl:'',steps:stwFromTpl('endurance','run').steps});NAV=[];render()});
      await pg.click('#sportplan .k-row:nth-child(2)');await pg.click('.sb-mine .cal-tpl');await pg.click('.sheet .k-row:nth-child(1)');
      eq(await E(()=>calList().map(x=>[x.date,x.stw])),[['2026-12-28','mine1']]);
      await E(()=>{NAV=[];render()});await pg.click('#sportplan .k-row:nth-child(2)');await pg.click('.sb-mine .cal-tpl');
      await E(()=>{ST.stw=[];save()});await pg.click('.sheet .k-row:nth-child(2)');
      eq(await E(()=>[!!document.querySelector('.sheet'),calList().length]),[false,1]);
    });
    await t('['+lang+'] Choose a day ticks no day and leads back to the card',async()=>{
      await run('run');await ready(1);await pg.click('#calw_pick');
      eq(await E(()=>[document.querySelectorAll('.sheet .k-row path[d^="m4.5 12.5"]').length,!!document.querySelector('.sheet .backlink')]),[0,true]);
      await pg.click('.sheet .backlink');eq(await E(()=>!!document.querySelector('.sheet #calw_now')),true);
    });
    await t('['+lang+'] Change a copy opens the builder with the ready workout in it, and plans nothing',async()=>{
      await run('run');await ready(4);await pg.click('.sheet .k-row:has-text("'+W.copy+'")');await pg.waitForTimeout(300);
      eq(await E(()=>[NAV[NAV.length-1].screen,JSON.stringify(SB.steps.map(s=>s.k))===JSON.stringify(stwFromTpl('vo2','run').steps.map(s=>s.k)),calList().length,($('#sb_n').value||$('#sb_n').placeholder)===calTplName('vo2','run')]),['calEdit',true,0,true]);
      await E(()=>navBack());await pg.waitForTimeout(400);eq(await E(()=>!!document.querySelector('.sheet #calw_now')),true,'Back brings the card again');
    });
    await t('['+lang+'] from the calendar’s own day a ready workout is looked at like any other, and its first button puts it on that day',async()=>{
      await run('run');await E(()=>go('calAdd',{sport:'run',date:'2026-12-30'}));await pg.click('.cal-tpl:nth-child(1)');
      eq(await E(()=>[calList().length,!!document.querySelector('.sheet #calw_pick'),!!document.querySelector('.sheet .cal-rep,.sheet .cal-zc')]),[0,true,true],'nothing is added unseen');
      await pg.click('#calw_day');eq(await E(()=>[calList().map(x=>x.date),!!document.querySelector('.sheet #calw_pick')]),[['2026-12-30'],false]);
      await E(()=>{NAV=[];render();go('calAdd',{sport:'run',date:'2026-12-30'})});await pg.click('.cal-tpl:nth-child(1)');
      eq(await E(()=>[document.querySelector('#calw_day').tagName,!!document.querySelector('#calw_day .cal-on'),calList().length]),['BUTTON',true,1],'the same day twice');await E(()=>closeSheet());
    });
    await t('['+lang+'] Other can be started too: every machine and outdoors to choose from',async()=>{
      await run('other');await pg.click('#cd_entry');eq(await top(),'cstart');
      if(await E(()=>document.querySelectorAll('.cd-tile').length)<3)throw new Error('too few to choose from');
    });
    await t('['+lang+'] a ride planned for today: the page’s Start names it and runs it, and so does its own page',async()=>{
      await run('bike');await E(()=>{calPut({date:today()},stwFromTpl('endurance','bike'));NAV=[];render()});
      const name=await E(()=>calName(calList()[0]));
      if(!(await pg.textContent('#cd_entry')).includes(name))throw new Error('Start does not name the plan: '+await pg.textContent('#cd_entry'));
      await pg.click('#cd_entry');eq(await E(()=>[NAV[NAV.length-1].screen,NAV[NAV.length-1].params.plan===calList()[0].id,cardioPicked('bike').k]),['cready',true,'ride']);
      await E(()=>{NAV=[];render();go('calItem',{id:calList()[0].id})});await pg.click('#calitem_go');
      eq(await E(()=>NAV[NAV.length-1].params.plan===calList()[0].id),true);await E(()=>{NAV=[];render()});
    });
    await t('['+lang+'] Start is never offered for a plan done, waiting to be matched, skipped, of tomorrow, or while a session runs',async()=>{
      const gen=lang==='en'?'Start a ride':'Почати поїздку';
      const look=async(make,why)=>{await run('bike');const id=await E(make);await pg.waitForTimeout(150);
        const b=await pg.textContent('#cd_entry');if(!b.startsWith(gen)&&!/·/.test(b))throw new Error(why+': page Start reads '+b);
        if(id){await E(id=>{go('calItem',{id})},id);if(await E(()=>!!document.querySelector('#calitem_go')))throw new Error(why+': its page offers Start')}
        await E(()=>{smoRunClear&&ST.settings.sportRun&&smoRunClear();NAV=[];render()})};
      await look(()=>{const e=calPut({date:today()},stwFromTpl('endurance','bike'));addAct({type:'bike',dist:20,dur:50,date:today()});calFact(e.id,{k:'act',id:acts()[0].id});save();render();return e.id},'done');
      await look(()=>{const e=calPut({date:today()},stwFromTpl('endurance','bike'));addAct({type:'bike',dist:20,dur:50,date:today(),t:'08:00'});addAct({type:'bike',dist:21,dur:52,date:today(),t:'08:00'});save();render();
        return calLink(today()).by[e.id]&&calLink(today()).by[e.id].ask?e.id:'NOASK'},'waiting to be matched');
      await look(()=>{const e=calPut({date:today()},stwFromTpl('endurance','bike'));calSkip(e.id,true);render();return e.id},'skipped');
      await look(()=>{const e=calPut({date:addDays(today(),1)},stwFromTpl('endurance','bike'));render();return e.id},'tomorrow');
      await look(()=>{calPut({date:today()},stwFromTpl('endurance','bike'));smoStart('bike');render();return''},'a session running');
    });
    await t('['+lang+'] on a wide screen the week and the last workouts stand left, the profile right; Start heads the page',async()=>{
      await pg.setViewportSize({width:1440,height:900});
      await E(()=>{DKS_ON=false;closeSheet();ST.cal={};ST.activities=[];for(let i=0;i<8;i++)addAct({type:'bike',dist:20,dur:50,date:addDays(today(),-i*2)});save();viewSet('sport.scope','bike');NAV=[];setTab('train');render()});
      await pg.waitForTimeout(600);
      const r=await E(()=>{const col=s=>{const e=document.querySelector(s);const c=e&&e.closest('.s6');return c?[...c.parentElement.children].indexOf(c):-1};
        return[col('.actlist'),col('[onclick*="go(\'zones\'"]')>col('.actlist'),!!document.querySelector('#sportgo #cd_entry')]});
      if(!(r[0]>=0&&r[1]&&r[2]))throw new Error(JSON.stringify(r));
      await pg.setViewportSize({width:390,height:844});await E(()=>{DKS_ON=true;ST.activities=[];save()});
    });
    /* From the store screens of TrainerRoad, MySwimPro, Garmin Coach and TrainingPeaks (28 Dec, Ivan: «щоб кожна дія… підтверджувалося»). */
    await t('['+lang+'] today’s planned ride has its Start in its own card, and the page has no second Start under it',async()=>{
      await run('bike');await E(()=>{calPut({date:today()},stwFromTpl('endurance','bike'));NAV=[];render()});
      eq(await E(()=>[!!document.querySelector('.cal-head #cd_entry'),document.querySelectorAll('#cd_entry').length,document.querySelectorAll('#sportgo .k-btn.primary').length,document.querySelectorAll('#view .k-btn.primary').length]),[true,1,0,1]);
    });
    await t('['+lang+'] what comes next stands under Start, above planning ahead',async()=>{
      await run('bike');await E(()=>{calPut({date:addDays(today(),2)},stwFromTpl('endurance','bike'));NAV=[];render()});
      const y=await E(()=>{const r=[...document.querySelectorAll('#view .k-row')].find(e=>/calItem/.test(e.getAttribute('onclick')||''));return[r?Math.round(r.getBoundingClientRect().top):null,Math.round(document.querySelector('#sportlog').getBoundingClientRect().top),Math.round(document.querySelector('#sportplan').getBoundingClientRect().top)]});
      if(y[0]==null||!(y[1]<y[0]&&y[0]<y[2]))throw new Error('next row not between Start and planning: '+y);
    });
    await t('['+lang+'] a day done is filled in the week (as Ladder and Runna), with Done in the legend; a day only planned is not',async()=>{
      await run('run');await E(()=>{ST.activities=[];addAct({type:'run',dist:8,dur:45,date:today()});calPut({date:addDays(today(),2)},stwFromTpl('threshold','run'));save();NAV=[];render()});
      eq(await E(()=>{const c=d=>document.querySelector('.calb-c[data-d="'+d+'"]');const b=c(today()).querySelector('b');
        return[c(today()).matches('.done'),getComputedStyle(b).backgroundColor===getComputedStyle(document.querySelector('.calb-dk')).backgroundColor,c(addDays(today(),2)).matches('.done')]}),[true,true,false]);
      await E(()=>{ST.activities=[];save()});
    });
    await t('['+lang+'] once on tomorrow, its card says so in place of Tomorrow and opens that workout: no second copy',async()=>{
      await run('run');await ready(3);await pg.click('#calw_tom');eq(await E(()=>calList().length),1);
      await E(()=>{NAV=[];render()});await ready(3);
      eq(await E(()=>[!!document.querySelector('#calw_tom .cal-on'),!!document.querySelector('#calw_today .cal-on')]),[true,false]);
      await pg.click('#calw_tom');eq([await E(()=>calList().length),await E(()=>NAV[NAV.length-1].screen)],[1,'calItem']);
    });
    await t('['+lang+'] no page errors',async()=>eq(errs,[]));
    await P.close();
  }
  console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
