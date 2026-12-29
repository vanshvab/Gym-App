/* OVERHUMAN — today of a plan to a start on Sport > Run (Ivan, 27 Dec: «повинен бути видно там наступний день, сьогоднішній
   день, і його там плани, цілі», of the picture bih.png «все виглядає гарно, мені подобається»).
   The data is test/start-plan-seed.js in the sixth week, the first five done. By hand: the threshold is 3.2 m/s, intervals are
   103-108 % of it, 3.296-3.456 m/s: 1000 / 3.456 = 289 s = 4:49, 1000 / 3.296 = 303 s = 5:03 a km; × 3.6 = 11.9-12.4 km/h.
     node test/sport-day-card.test.js                                                                     */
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
  const has=async(sel,re)=>{const x=await text(sel);ok(x!=null&&re.test(x),re+' not in: '+x)};
  const nav=()=>ev(()=>NAV.map(x=>x.screen)), day=x=>run(S.day(x)), T='2026-12-07';

  /* Ivan, 28 Dec, of Bike > Start with no programme: «нічого не змінилося». A day with no programme has its own card (29 Dec,
     «Одразу погоджую»): a ready workout from the library and its Start, with the programmes on the page under it. By hand
     (STW_TPL): endurance on a run is 10 warm + 40 work + 5 cool = 55 minutes; with nothing done in the last four weeks
     it is recovery instead, one 30-minute step, easy the whole way. */
  await t('with no programme the page has a Today card with a workout to start, and the programmes under it',async()=>{
    await run(S.FILL+';'+S.ZERO+S.HOME);await has('#spdcard',/^Today · no programme Endurance Outside 55 minutes/);
    /* the programmes block is the way into a plan now (29 Dec, «без втрати функцій»): its «All» opens the programmes screen, and the
       row that led to the same screen is not said twice */
    ok(await pg.$('#sportprogs .spl'),'the programmes are on the page');is(await ev(()=>document.querySelectorAll('#view [onclick^="splanOpen"]').length),0,'the way in is said twice');
    await tap('#sportprogs_all');is(await nav(),['splanSet'],'All opens the programmes');await ev(()=>{NAV=[];render()});await wait();
    await ev(()=>{const r=document.querySelector('#sportlog');const c=document.getElementById('spdcard');window.__lg=!!(r&&c&&c.compareDocumentPosition(r)&Node.DOCUMENT_POSITION_FOLLOWING&&r.getBoundingClientRect().top<document.getElementById('sportprogs').getBoundingClientRect().top)});
    ok(await ev(()=>window.__lg),'writing down a done workout stands right under today\'s card, above the programmes');is(await pg.$('#cd_entry'),null,'one Start, not two');
    await tap('#spdstart');is([await ev(()=>NAV[NAV.length-1].screen),await ev(()=>NAV[NAV.length-1].params.put)],['cready','tpl|endurance|run|1']);
    is(await ev(()=>Object.keys(ST.cal).length),0,'opening the start writes nothing into the calendar');
    await run(S.FILL+';'+S.ZERO+"ST.activities=[];"+S.HOME);await has('#spdcard',/^Today · no programme Recovery Outside 30 minutes Easy from start to finish/);
  });
  await t('a day of intervals: the week, the name, how far, how long, the goal in the person\'s own pace',async()=>{
    await day(S.TODAY('int'));await has('#spdcard',/^Today · week 6 of 16 Intervals Outside 7\.5 km 47 minutes 4 fast, 600 m each Goal: 4 × 600 m at 4:49–5:03 \/km/);
    is(await ev(()=>document.querySelectorAll('.spl-ask').length),0,'a plan done to the letter is asked about');
  });
  await t('the button is the colour of running, not the violet of the gym',async()=>{
    const c=await ev(()=>{const g=(e,p)=>getComputedStyle(e)[p],b=document.createElement('i');b.style.background='var(--mode-run)';document.body.append(b);const r=[g(document.getElementById('spdstart'),'backgroundColor'),g(b,'backgroundColor')];b.style.background='var(--acc-train)';r.push(g(b,'backgroundColor'));b.remove();return r});
    is(c[0],c[1]);ok(c[0]!==c[2],'still violet');
  });
  await t('next: three days ahead in order with strength among them, none of them today; the plan is named once',async()=>{
    const l=await ev(()=>[...document.querySelectorAll('#spdahead .spl-r')].map(r=>[+r.querySelector('.d').innerText.split('\n')[1],r.dataset.sport||'run']));
    is(l.length,3);ok(l.every((r,i)=>r[0]>(i?l[i-1][0]-1:7)),JSON.stringify(l));ok(l.some(r=>r[1]==='gym')&&l.some(r=>r[1]==='run'),JSON.stringify(l));
    is(await ev(()=>document.querySelectorAll('#view [onclick^="splanOpen"]').length),1);
  });
  await t('six weeks: those behind say what was done, this one is marked, a tap opens the plan on that week',async()=>{
    const l=await ev(()=>{const p=stpOn('run');return[[...document.querySelectorAll('.spd-w')].map(b=>[b.innerText.trim().split(/\s+/)[0],+b.querySelector('b').innerText,!!b.getAttribute('aria-current')]),p.weeks.slice(3,9).map(w=>w.slots.reduce((a,s)=>a+s.km,0)),stpDone('run',p.weeks[3].from,addDays(p.weeks[3].from,6))]});
    is(l[0].map(r=>r[0]),['W4','W5','W6','W7','W8','W9']);is(l[0].map(r=>r[2]),[false,false,true,false,false,false]);is(l[0].map(r=>r[1]),l[1]);is(l[2],l[1][0]);
    await run("ST.activities=ST.activities.filter(a=>a.date!==addDays(stpOn('run').weeks[4].from,6))");ok(await ev(()=>+document.querySelectorAll('.spd-w b')[1].innerText)<l[1][1],'a missed run is shown as done');
    await day(S.TODAY('int'));await tap('.spd-w:nth-child(5)');is(await nav(),['splan']);await has('.spl-wk .spl-hd',/^Week 8/);await tap('.k-back');is(await nav(),[]);
  });
  await t('on the treadmill the goal is a speed, on the rows too (the reload is in test/state-persists.test.js)',async()=>{
    await tap('#spdchange');await has('#scrim',/Run on the treadmill 4 × 600 m at 11\.9–12\.4 km\/h/);await tap('#scrim [onclick*="treadmill"]');
    await has('#spdcard',/Treadmill .*Goal: 4 × 600 m at 11\.9–12\.4 km\/h/);await has('#spdahead',/km\/h/);is(await ev(()=>JSON.parse(JSON.stringify(ST.settings.view))['run.place']),'treadmill');
    await tap('#spdplace');await tap('#scrim [onclick*="\'out\'"]');await has('#spdcard',/4:49–5:03 \/km/);
  });
  await t('Start opens the clock on the chosen place, once on the page, and the run saved is this very workout done',async()=>{
    await day(S.TODAY('int'));is(await ev(()=>document.querySelectorAll('#view .cd-go,#view #spdstart').length),1,'two Starts');
    await tap('#spdgoal');is(await nav(),['calItem']);await ev(()=>{NAV=[];render()});await wait();
    const id=await ev(()=>calList().find(x=>x.kind==='int'&&x.date===today()).id);
    for(const [v,k] of [['treadmill','treadmill'],['out','run']]){
      await run("viewSet('run.place','"+v+"')");await tap('#spdstart');is(await ev(()=>{const n=NAV[NAV.length-1];return[n.screen,n.params.k,n.params.plan]}),['cready',k,id]);await ev(()=>{NAV=[];render()});await wait();
    }
    await tap('#spdstart');await tap('#cd_start');is(await ev(()=>smoRun().c.plan),id);
    await ev(()=>{NAV=[];render()});await wait();ok(!/^Start$/.test(await text('#spdstart')),'a running session is offered as new');
    const n=await ev(()=>smoRun().t0);await tap('#spdstart');is(await ev(()=>smoRun().t0),n,'started over');
    await ev(()=>{const r=smoRun();r.t0-=47*60000;r.c.s0-=47*60000;cardioWrite(r);render()});await wait();await tap('#cd_pause');await tap('#sr_stop');   // a planned one is finished from its pause (28 Dec)
    await pg.fill('#sr_dist','7.5');await tap('#sr_save');
    is(await ev(i=>{const f=calGet(i).fact,a=f&&acts().find(x=>x.id===f.id);return a?[a.source,a.date===today(),a.dist]:f||null},id),['manual',true,7.5]);is(await nav(),[]);await has('#spdcard',/Done/);await day(S.TODAY('int'));
  });
  await t('a swap changes the two days, Undo brings them back',async()=>{
    const d=()=>ev(()=>calList().filter(x=>x.prep&&x.prep.w===6).map(x=>x.kind+x.date).sort()), was=await d();
    await tap('#spdchange');await tap('#scrim [onclick^="spdSwapSheet"]');const n=await ev(()=>document.querySelectorAll('#scrim .k-row').length);is(n,2);await tap('#scrim .k-row');
    ok(JSON.stringify(await d())!==JSON.stringify(was),'nothing moved');is(await ev(()=>new Set(calList().filter(x=>x.prep&&x.prep.w===6).map(x=>x.date)).size),3);await has('#spdcard',/Easy run|Long run/);
    await ev(()=>{[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Undo').click()});await wait();is(await d(),was);
  });
  await t('left out: the card says so and offers it back, nothing is added to the other days',async()=>{
    const km=()=>ev(()=>calList().filter(x=>x.prep&&!x.skip&&x.date>today()).reduce((a,x)=>a+x.dist,0)), was=await km();
    await tap('#spdchange');await tap('#scrim [onclick*="calSkipDo"]');await has('#spdcard',/Left out Next run: /);is(await km(),was);await tap('#spdback');await has('#spdcard',/Intervals/);
  });
  await t('move offers the days, several days out offers the pause',async()=>{
    await tap('#spdchange');await tap('#scrim [onclick^="calDays"]');await tap('#scrim [onclick*="2026-12-09"]');await has('#spdcard',/Next run/);is(await ev(()=>calList().find(x=>x.prep&&x.kind==='int'&&x.prep.w===6).date),'2026-12-09');
    await day(S.TODAY('int'));await tap('#spdchange');await tap('#scrim [onclick^="calPauseSheet"]');ok(await pg.$('#scrim [onclick*="calPauseN"]'),'no pause');await ev(()=>closeSheet());await wait();
  });
  await t('a treadmill run of today is the done plan: done against planned, no Start, and not told twice',async()=>{
    await day(S.TODAY('int')+"ST.activities.push({id:'sprnow',type:'treadmill',date:today(),t:'07:30',dist:7.5,dur:47,hr:150,source:'manual'});");
    await has('#spdcard',/Done/);is(await pg.$('#spdstart'),null);is(await ev(()=>document.querySelectorAll('#view .endname').length),0);await tap('#spdcard .dy-act button');is(await nav(),['act']);
  });
  await t('a day with no run names the next one; a run of the person\'s own on it keeps its card',async()=>{
    await day(S.NONE);await has('#spdcard',/(No run|Strength day) Next run: tomorrow /);
    await run("calPut({date:today(),sport:'run',kind:'easy',dur:30,name:'With Oleh'})");await has('#spdcard',/Next run/);await has('.cal-head',/With Oleh/);
  });
  await t('a workout changed by hand is shown as it was left, not as the plan first had it',async()=>{
    await day(S.TODAY('int')+"{const x=calList().find(x=>x.kind==='int'&&x.date===today());const s=JSON.parse(JSON.stringify(x.steps));s[1].n=2;calSet(x.id,{steps:s})};");
    const c=await text('#spdcard');ok(!/4 × 600|4 fast/.test(c)&&/Intervals/.test(c),c);
  });
  await t('before the first week, on the day of the start and after it',async()=>{
    await run(S.FILL+';'+S.ZERO+S.RUN+"{const p=prepList()[0];p.from=addDays(p.from,7);p.weeks.forEach(w=>{w.from=addDays(w.from,7)});ST.cal={[p.race.slice(2)]:ST.cal[p.race.slice(2)]};normalizePrep()};"+S.HOME);await has('#spdcard',/^The plan begins on /);
    const end=n=>S.FILL+';'+S.ZERO+S.RUN+"{const p=prepList()[0],r=ST.cal[p.race.slice(2)],k=dayGap(today(),p.to)+"+n+";p.weeks.forEach(w=>{w.from=addDays(w.from,-k)});p.from=p.weeks[0].from;r.date=p.to=addDays(p.to,-k);ST.cal={[r.id]:r};normalizePrep()};"+S.HOME;
    await run(end(0));await has('#spdcard',/week 16 of 16 Start 21\.1 km Time you want: 1:55/);is(await pg.$('#spdchange'),null);await run(end(1));await has('#spdcard',/^Today · no programme /);
  });
  await t('a sore knee, an illness: said above the card, with the way on',async()=>{
    await day(S.TODAY('int')+"ST.profile.inj=[{area:'knee',at:1}];");await has('.spd .spl-ask',/Knee/i);
    await day(S.TODAY('int')+"ST.profile.inj=[];ST.profile.events=[{kind:'ill',date:today()}];");await has('.spd .spl-ask',/illness/);
  });
  await t('nothing threw; drawing writes nothing',async()=>{
    await day(S.TODAY('int'));const a=await ev(()=>{const x=JSON.stringify(ST);render();return x===JSON.stringify(ST)});ok(a,'the state moved');is(errs,[]);
  });
  await P.close();console.log('\n'+pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+(e.stack||e));process.exit(1)});
