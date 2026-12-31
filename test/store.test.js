/* OVERHUMAN — the programme library (ui/screen-store.js; Ivan, 29 Dec: «десь треба зробити оце ж магазин програми, як Training
   Peaks»). What is expected is counted from the programmes themselves, by hand:
     the gym has the eight written weeks of domain/programs.js and the focus programme: nine;
     running has four race distances (STP_RUN), the trail, from zero, run regularly, two of one's own (STF_SOLO 5, 10) and the
       four ready workouts of STW_TPL that name running (endurance, recovery, threshold, vo2): thirteen;
     cycling the programmes it had, fifteen, and the six of 30 Dec (Ivan: «Так, будуй усі»): a mountain start, raise the threshold,
       stronger uphill, little time, keep the form, start riding: twenty-one;
     swimming four distances, from zero, swim regularly, two of one's own and four ready workouts (two of them new with the builder, 30 Dec), and the five of 30 Dec (Ivan:
       «Так, будуй усе»): swim faster, technique, open water, keep the form, little time: seventeen.
   At most three days a week leaves the gym's three-day weeks: full body, bars full body, bodyweight.
   The runner of test/start-plan-seed.js runs 5 + 6 + 9 = 20 km a week: the marathon asks 22 (STP_RUN), the rest at most 14.
   A lifter with twelve sessions in the last four weeks trains 12 / 4 = 3 days a week: the three-day full body is for them.
     node test/store.test.js                                                                                         */
const {boot,must}=require('./probe.js'), S=require('./start-plan-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-07T14:00:00+01:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('FAIL playwright is not installed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), wait=()=>P.settled(), errs=[];pg.on('pageerror',e=>errs.push(e.message));
  const run=async js=>{await ev(j=>{(0,eval)(j);render()},js);await wait()};
  const tap=async sel=>{must(await pg.$(sel),'nothing at '+sel);await P.tap(sel);await wait()};
  const cards=()=>ev(()=>[...document.querySelectorAll('#view .st-sec .st-card')].map(b=>b.id));
  const all=()=>ev(()=>[...document.querySelectorAll('#view .st-card')].map(b=>b.id));
  const nav=()=>ev(()=>NAV.map(x=>x.screen));
  const open=sc=>run("viewSet('store.goal','all');viewSet('store.sport','"+(sc||'all')+"');NAV=[{screen:'store',params:{}}];window.scrollTo(0,0)");
  const FILL=S.FILL+S.SWIMF+"ST.sessions=ST.sessions.filter(s=>s.date<addDays(today(),-28));save();";

  await t('each sport lists all of its programmes, counted from the programmes themselves',async()=>{
    await run(FILL);
    for(const [sc,n] of [['gym',9],['run',16],['bike',21],['swim',17]]){await open(sc);const l=await all();is(l.length,n,sc);is(new Set(l).size,n,sc+' twice')}
  });
  await t('under All each sport shows three, and its "All n" opens that sport',async()=>{
    await open();const l=await cards();
    for(const sc of ['gym','run','bike','swim'])is(l.filter(id=>id.indexOf('st_'+sc)===0).length,3,sc);
    await tap('#st_more_bike');is(await ev(()=>storeSport(NAV[NAV.length-1].params)),'bike');is((await cards()).length,21);
  });
  await t('a goal narrows one sport: the gym at home is the four home programmes',async()=>{
    await open('gym');await tap('#st_filt [onclick*="\'home\'"]');is(await cards(),['st_gym_yard3','st_gym_yard4','st_gym_db4','st_gym_bw3']);
    await open('gym');is(await ev(()=>!!document.getElementById('st_filt')),true);await open();is(await ev(()=>!!document.getElementById('st_filt')),false,'a goal over every sport at once');
  });
  await t('the sliders: up to three days a week keeps the three-day gym weeks; up to ten weeks drops the longer race plans',async()=>{
    await run("viewSet('store.days',3)");await open('gym');is(await cards(),['st_gym_fb3','st_gym_yard3','st_gym_bw3']);
    await run("viewSet('store.days',7);viewSet('store.weeks',10)");await open('run');
    const w=await ev(()=>[...document.querySelectorAll('#view .st-card')].map(b=>b.id).filter(id=>/^st_run_(5|10|21_1|42_2)$/.test(id)));
    ok(w.indexOf('st_run_21_1')<0,'a 16-week half marathon under ten weeks: '+w);ok(w.indexOf('st_run_5')>=0,'the 8-week 5 km gone');
    await run("viewSet('store.weeks',20)");
  });
  await t('everything in the library is free: no price and no plan\'s mark on any card',async()=>{
    await open();is(await ev(()=>document.querySelectorAll('#view .st-card .k-pro,#view .st-card .k-probtn').length),0);
  });
  await t('a ready workout opens on its own, on the ready workouts of its sport',async()=>{
    await open('bike');await tap('#st_bike_wsweetspot');is(await ev(()=>[NAV.map(x=>x.screen),NAV[1].params.sport,!!document.querySelector('#scrim.on,#scrim .sheet')]),[['store','calAdd'],'bike',true]);
    await ev(()=>{closeSheet();NAV=[];render()});await wait();
  });
  await t('a 20 km week: every race but the marathon is within reach, the marathon says how much more a week',async()=>{
    await open('run');
    const tags=await ev(()=>['5','10','21_1','42_2'].map(k=>{const e=document.getElementById('st_run_'+k);return e&&(e.querySelector('.st-tag')||{}).innerText}));
    is(tags.slice(0,3),['Ready','Ready','Ready']);ok(/^\d+(\.\d)? km a week more$/.test(tags[3]||''),'marathon: '+tags[3]);
    is(await ev(()=>document.querySelectorAll('#st_run_42_2 .spw-rt').length),0,'a route drawn for a plan not within reach');
  });
  await t('nothing done in four weeks: no programme is called yours',async()=>{
    await run("ST.activities=[];");await open();is(await ev(()=>!!document.getElementById('st_fit')),false);
  });
  await t('twelve gym sessions in four weeks: the three-day full body is for you, with the reason',async()=>{
    await run("ST.activities=[];ST.sessions=ST.sessions.filter(s=>s.date<addDays(today(),-28));for(let i=0;i<12;i++)ST.sessions.push({id:'sto'+i,date:addDays(today(),-2-2*i),exercises:[]});save();");
    await open();ok(await ev(()=>!!document.querySelector('#st_fit #st_gym_fb3')),'not full body');
    ok(/3 days a week/.test(await ev(()=>document.querySelector('#st_fit .st-for').innerText)),'no reason');
    is((await cards()).indexOf('st_gym_fb3'),-1,'the one for you twice on the page');
  });
  await t('a gym card opens its programme, a race card the plan questions; Back comes back to the library',async()=>{
    await open('gym');await tap('#st_gym_ul4');is(await nav(),['store','prog']);is(await ev(()=>NAV[1].params.id),'ul4');await tap('.fs-back');is(await nav(),['store']);
    await run(FILL);await open('run');await tap('#st_run_10');is(await ev(()=>[NAV.map(x=>x.screen),NAV[1].params.step,splDraft('run').km]),[['store','splanSet'],'date',10]);
    await ev(()=>navBack());await wait();is(await nav(),['store']);
  });
  await t('build your own: the gym\'s editor, or the plan questions from the distance',async()=>{
    await open('run');await tap('#st_own_run');is(await ev(()=>[NAV[NAV.length-1].screen,NAV[NAV.length-1].params.step]),['splanSet','dist']);
  });
  await t('the library is a row on My programs and on each sport\'s page',async()=>{
    await run("TAB='train';NAV=[{screen:'plans'}]");await tap('#st_row');is(await nav(),['plans','store']);
    await run("TAB='train';viewSet('sport.scope','swim');NAV=[]");await tap('#st_row_swim');is(await ev(()=>storeSport(NAV[0].params)),'swim');
  });
  is(errs,[],'page errors');
  console.log('\n'+pass+' passed, '+fail+' failed');await P.close();process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
