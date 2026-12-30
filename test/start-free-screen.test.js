/* OVERHUMAN — running with no start and a start on a trail, as a person walks it (Ivan, 28 Dec, of the picture
   nostart-trail-2026-12-28: «Так, напевно, роби професійно»). The data is test/start-plan-seed.js: a week is 5 + 6 + 9 = 20 km
   on Tuesday, Thursday and Sunday; the day is Monday 7 December 2026. By hand:
     from nothing, week 1 of the NHS plan is 1 min run / 1:30 walk seven times and one more minute: 8 min of running a run,
     three runs a week on the three days used so far, nine weeks, the last ending Sunday 7 February 2027;
     doing week 1 again makes ten weeks, the last ending a week later, 14 February;
     a trail of 21 km and 800 m up weighs 21 + 800 / 100 = 29 km on the flat (ITRA).
     node test/start-free-screen.test.js                                                                        */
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
  const text=sel=>ev(s=>{const e=document.querySelector(s);return e?e.innerText.replace(/\s+/g,' ').trim():null},sel);
  const nav=()=>ev(()=>NAV.map(x=>x.screen+((x.params||{}).step?':'+x.params.step:'')));

  await t('the programs have a tab with no start: from nothing, a run of one\'s own of 5 and 10 km, running regularly, one\'s own goal',async()=>{
    await run(S.FILL+';'+S.ZERO+"viewSet('splan.prog','race');NAV=[];splanOpen('run')");await tap('.k-bar .k-btn');
    await tap('#seg-splprog [data-v="free"]');is(await ev(()=>viewOf('splan.prog')),'free');
    /* the seed runs 20 km a week, so the program on top is to keep that */
    is(await text('#stmkeep h3'),'Keep your form');ok(await pg.$('#stfc25k'),'no From zero to 5 km');ok(await pg.$('#stfbase'),'no Run regularly');
    is(await ev(()=>[...document.querySelectorAll('.spw-g2 .spw-p b')].map(b=>b.textContent.replace(/\u00a0/g,' '))),['Run faster','Stronger hills','From zero to 5 km','Your own 5 km run','Your own 10 km run','Run regularly','Your own goal']);
  });
  await t('from nothing: the three days used so far, then the plan; nine weeks of minutes, eight of running in week 1',async()=>{
    await tap('#stfc25k');is(await nav(),['splan','splanSet:dist','splanSet:days']);
    is(await ev(()=>[...document.querySelectorAll('.spl-days [aria-pressed="true"]')].map(b=>b.textContent)),['Tue','Thu','Sun']);
    await tap('.spl-days button:nth-child(2)');ok(await ev(()=>document.getElementById('sp_go').disabled),'two days make a plan of three');
    await tap('.spl-days button:nth-child(2)');await tap('#sp_go');is(await nav(),['splan']);
    const p=await ev(()=>{const p=stpOn('run');return{free:p.free,n:p.weeks.length,to:p.to,days:p.days,km:p.weeks[0].slots.map(s=>s.km)}});
    is(p,{free:'c25k',n:9,to:'2027-02-07',days:[1,3,6],km:[0,0,0]});
    is(await text('.spl-hero > b'),'9');ok(/^From zero to 5 km/.test(await text('.spl-hero h2')),await text('.spl-hero h2'));
    /* the gym days stand between them with their exercises */
    is(await ev(()=>[...document.querySelectorAll('.spl-wk .spl-r .v b')].map(b=>b.textContent).filter(v=>/running/.test(v))),['8 min running','8 min running','8 min running']);
    ok(/1 min run, 1:30 min walk, 8 times/.test(await text('.spl-wk')),await text('.spl-wk'));
  });
  await t('doing the week again adds a week and moves the end by seven days; the start is never asked about',async()=>{
    await run("splMore('run')");await tap('.sheet [onclick^="stfAgainDo"]');
    is(await ev(()=>{const p=stpOn('run');return[p.weeks.length,p.to,p.weeks[1].again,stpAsk(p)]}),[10,'2027-02-14',true,null]);
  });
  await t('the card on Sport: a run with walks, its minutes and the walk before and after, weeks by minutes of running',async()=>{
    await run("NAV=[];TAB='train';viewSet('sport.scope','run')");
    ok(/Minutes of running in a row/.test(await text('#spdprog')),await text('#spdprog'));ok(/From zero to 5 km/.test(await text('#spdprog')),await text('#spdprog'));
  });
  await t('a trail: distance and climb, what they weigh together as typed, then the day',async()=>{
    await run(S.FILL+';'+S.ZERO+"viewSet('splan.prog','race');NAV=[];splanOpen('run')");await tap('.k-bar .k-btn');await tap('#stftrail');
    is(await nav(),['splan','splanSet:dist','splanSet:trail']);
    await pg.fill('#sp_km','21');await pg.fill('#sp_up','800');ok(/About 29 km of flat running/.test(await text('#stfeff')),await text('#stfeff'));
    await tap('.k-bar .k-btn');is(await nav(),['splan','splanSet:dist','splanSet:trail','splanSet:date']);
    is(await ev(()=>{const D=splDraft('run');return[D.km,D.up,D.free]}),[21,800,'']);
  });
  await t('a trail plan: the climb in its name, the long runs with metres up, never the race kilometres in a week',async()=>{
    await run(S.FILL+';'+S.ZERO+S.TRAIL+"NAV=[{screen:'splan',params:{sc:'run'}}]");
    ok(/^Trail 21 km/.test(await text('.spl-hero h2')),await text('.spl-hero h2'));ok(/D\+ 800 m/.test(await text('.spl-hero')),await text('.spl-hero'));
    is(await ev(()=>document.querySelector('.spl-k3 b').textContent),'800 m');
    ok(await ev(()=>stpOn('run').weeks.some(w=>w.slots.some(s=>s.k==='long'&&s.up>0))),'no long run climbs');
  });
  /* 21 km with 800 m typed, the scale moved to 30 km: 30 + 8 = 38 km on the flat */
  await t('the scale under a number moves the number, what it weighs together and the drawing; where the climbs are is kept in the plan',async()=>{
    await run(S.SCREENS.find(x=>x.id==='splanSet trail').go);const d=await ev(()=>document.querySelector('.stm-c path').getAttribute('d'));
    await ev(()=>{const r=document.getElementById('sp_km_r');r.value=30;r.dispatchEvent(new Event('input',{bubbles:true}))});await wait();
    is(await ev(()=>document.getElementById('sp_km').value),'30');await pg.waitForFunction(()=>splDraft('run').km===30,null,{timeout:5000});ok(/About 38 km of flat running/.test(await text('#stfeff')),await text('#stfeff'));
    ok(await ev(()=>document.querySelector('.stm-c path').getAttribute('d'))!==d,'the drawing stood still');
    await pg.fill('#sp_km','21');is(await ev(()=>document.getElementById('sp_km_r').value),'21');
    await ev(()=>stmPut('run',{ground:'flat'}));await wait();is(await ev(()=>splDraft('run').ground),'flat');ok(await ev(()=>/Climbs are on the treadmill/.test(document.body.innerText)),'nothing said about flat land');
    is(await ev(()=>splQ(splDraft('run')).ground),'flat');
  });
  /* 20 km a week, two thirds of it 13.4 → two runs a week on two days */
  await t('Keep your form: two days, how much and which fast run, then a plan of eight weeks that says its name',async()=>{
    await run(S.SCREENS.find(x=>x.id==='splanSet keep').go);is(await text('.spw-hd span'),'Easier than now');
    const need=parseFloat(await text('.spw-f b'));ok(need<=13.6&&need>=12,'two thirds of 20.3 km is 13.6, shown '+need);await tap('#seg-stmamt [data-v="now"]');ok(parseFloat(await text('.spw-f b'))>need,'as now is no more than enough');await tap('#seg-stmamt [data-v="need"]');
    await tap('.k-bar .k-btn');is(await nav(),['splan']);
    is(await ev(()=>{const p=stpOn('run');return[p.mode,p.amt,p.weeks.length,p.race,Math.max(...p.weeks.map(w=>w.slots.length)),calList().filter(x=>x.kind==='race').length]}),['keep','need',8,'',2,0]);
    ok(/Keep your form/.test(await text('.spl-hero h2')),await text('.spl-hero h2'));
  });
  await t('a trail near hills: the long run is by effort with its climb, the downhill run has its pieces, the whole plan shows time and climb',async()=>{
    await run(S.SCREENS.find(x=>x.id==='nd-sport-run-climb').go);ok(/m climb/.test(await text('#spdcard'))&&/even effort, not pace/.test(await text('#spdgoal')),await text('#spdcard'));
    await run(S.SCREENS.find(x=>x.id==='nd-sport-run-down').go);ok(/\d × 2 min down/.test(await text('#spdgoal')),await text('#spdgoal'));
    await run(S.SCREENS.find(x=>x.id==='splanWeeks climb').go);is(await ev(()=>document.querySelectorAll('#stmtw .stm-w').length===stpOn('run').weeks.length),true);
  });
  await t('running regularly: eight weeks, no start in the calendar',async()=>{
    await run(S.FILL+';'+S.ZERO+S.BASE+"NAV=[{screen:'splan',params:{sc:'run'}}]");
    is(await ev(()=>{const p=stpOn('run');return[p.free,p.weeks.length,p.race,calList().filter(x=>x.kind==='race').length]}),['base',8,'',0]);
    is(await text('.spl-hero > b'),'8');
  });
  await t('too few runs for any plan: from nothing is offered, and it opens on the days',async()=>{
    await run(S.FILL+';'+S.ZERO+S.SPS_UNDO+';'+"NAV=[{screen:'splan',params:{sc:'run'}}]");
    await tap('.k-stack [onclick^="stfFew"]');is(await nav(),['splan','splanSet:days']);ok(/Which three days/.test(await text('.spl-qh')),await text('.spl-qh'));
  });
  await t('a ride: the programs as tiles with the same three tabs; with no start, a ride of one\'s own of 50 and 100 km, riding regularly',async()=>{
    await run(S.SCREENS.find(x=>x.id==='splanSet bike').go);ok(await pg.$('#seg-splprog'),'no tabs on the ride');ok(await pg.$('.spw-top'),'no lead tile');
    await tap('#seg-splprog [data-v="free"]');ok(!/5 km/.test(await text('#stfc25k')),'from nothing to 5 km is a run');
    /* Ivan, 30 Dec, of the picture velo-programy («Так, будуй усі»): the threshold on top, four more programs before the old ones */
    is(await text('#bkflift h3'),'Raise your threshold');
    is(await ev(()=>[...document.querySelectorAll('.spw-g2 .spw-p b')].map(b=>b.textContent.replace(/\u00a0/g,' '))),['Little time','Stronger uphill','Keep your form','Start riding','Your own 50 km ride','Your own 100 km ride','Ride regularly','Your own goal']);
  });
  await t('the ride of the day on Sport > Bike: outside starts a ride, the smart trainer starts the smart trainer and the start screen opens on it; the choice is the ride\'s own',async()=>{
    await run(S.SCREENS.find(x=>x.id==='nd-sport-bike-day').go+"viewSet('run.place','out');viewSet('bike.place','out')");
    ok(await pg.$('#spdcard #spdstart'),'no Start on the ride');ok(/Outside/.test(await text('#spdplace')),await text('#spdplace'));
    ok(/k:'ride'/.test(await ev(()=>document.getElementById('spdstart').getAttribute('onclick'))),'outside is not a ride');
    await tap('#spdplace');ok(/Where you ride/.test(await text('.sheet h3')),await text('.sheet h3'));await tap('.sheet [role="radio"][aria-checked="false"]');
    is(await ev(()=>[viewOf('bike.place'),viewOf('run.place')]),['trainer','out']);ok(/Smart trainer/.test(await text('#spdplace')),await text('#spdplace'));
    ok(/k:'trainer'/.test(await ev(()=>document.getElementById('spdstart').getAttribute('onclick'))),'the trainer is not the smart trainer');
    is(await ev(()=>cardioPicked('bike').k),'trainer');
    ok(!await pg.$('#cd_entry'),'a second Start on the page');
  });
  /* the swim (Ivan, 28 Dec, of the picture swim-2026-12-28). By hand: a critical swim speed of 1.0 m/s is 1:40 per 100 m; a
     piece at 95–100 % of it takes 100 to 105 s, 1:40–1:45 per 100 m; 20 s at the wall between pieces. */
  await t('a swim: the programs as tiles with the three tabs; to a race the four triathlon swims, with no start from nothing to 1 km and swims of one\'s own',async()=>{
    await run(S.SCREENS.find(x=>x.id==='splanSet swim').go);ok(await pg.$('#seg-splprog'),'no tabs on the swim');
    const all=await ev(()=>[...document.querySelectorAll('.spw-top h3, .spw-g2 .spw-p b')].map(b=>b.textContent.replace(/\u00a0/g,' ')));
    ok(['750 m','1.5 km','1.9 km','3.8 km'].every(x=>all.indexOf(x)>=0),JSON.stringify(all));
    await tap('#seg-splprog [data-v="free"]');is(await text('#swfsfast h3'),'Swim faster');
    /* since 30 Dec the programs of the approved picture stand first; from nothing is a tile among them */
    is(await ev(()=>[...document.querySelectorAll('.spw-g2 .spw-p b')].map(b=>b.textContent.replace(/\u00a0/g,' '))),['Cleaner technique','Open water','Keep your form','Little time','From zero to 1 km','Your own 1 km swim','Your own 2 km swim','Swim regularly','Your own goal']);
  });
  await t('the swim of the day on Sport > Swim: every 100 m in 1:40, the next one starts at 1:55, a pool starts a pool swim, open water an open-water one',async()=>{
    await run(S.SCREENS.find(x=>x.id==='nd-sport-swim-day').go+"viewSet('swim.place','pool');viewSet('run.place','out')");
    ok(await pg.$('#spdcard #spdstart'),'no Start on the swim');ok(/Pool 25 m/.test(await text('#spdplace')),await text('#spdplace'));
    ok(/every 100 m in 1:40/.test(await text('#spdgoal')),await text('#spdgoal'));ok(/Start every 1:55, so 15 s of rest/.test(await text('#spdgoal')),await text('#spdgoal'));
    ok(/k:'pool'/.test(await ev(()=>document.getElementById('spdstart').getAttribute('onclick'))),'the pool is not a pool swim');
    await tap('#spdplace');ok(/Where you swim/.test(await text('.sheet h3')),await text('.sheet h3'));await tap('.sheet [role="radio"][aria-checked="false"]');
    is(await ev(()=>[viewOf('swim.place'),viewOf('run.place')]),['open','out']);ok(/Open water/.test(await text('#spdplace')),await text('#spdplace'));
    ok(/k:'openwater'/.test(await ev(()=>document.getElementById('spdstart').getAttribute('onclick'))),'open water is not an open-water swim');
  });
  await t('from nothing to 1 km: the week\'s three pool sessions are 8 × 25 m with 40 s rest, the chart goes to 1000 m',async()=>{
    await run(S.SCREENS.find(x=>x.id==='splan swim0').go);
    is(await ev(()=>[...document.querySelectorAll('.spl-wk .spl-r')].filter(r=>/Pool session/.test(r.innerText)).length),3);
    ok(/8 × 25 m, 40 s rest/.test(await text('.spl-wk')),await text('.spl-wk'));{const a=await ev(()=>document.querySelector('.spl-svg').getAttribute('aria-label'));ok(/from 25 to 1,000 m/.test(a),a)}
  });
  await t('no page errors',async()=>{is(errs,[])});
  await run(S.SPS_UNDO);
  console.log('\n'+pass+' passed, '+fail+' failed');await P.close?.();process.exit(fail?1:0);
})();
