/* OVERHUMAN — a plan to a start, day by day, as a person meets it on Sport > Run, Bike and Swim (ui/screen-start.js, domain/start-adapt.js;
   Ivan, 28 Dec). The plan of test/start-plan-seed.js stands on Monday 7 December in its sixth week: Tuesday intervals 7.5 km,
   Thursday easy 7.5, Sunday long 15; the program puts strength on Wednesday and legs on Friday; then the clock goes on. By hand:
   Tuesday missed; Friday is legs, Saturday stands before the long one, so Wednesday, on the same day as strength; before the intervals after a short night only Thursday is easy.
     node test/start-adapt-screen.test.js                                                                       */
const {boot,must}=require('./probe.js'), S=require('./start-plan-seed.js');
let pass=0,fail=0;
async function t(n,f){try{await f();console.log('PASS '+n);pass++}catch(e){console.log('FAIL '+n+': '+e.message);fail++}}
function ok(c,m){if(!c)throw new Error(m||'not true')}
function is(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw new Error((m?m+': ':'')+'got '+JSON.stringify(a)+' want '+JSON.stringify(b))}
(async()=>{
  const P=await boot({lang:'en',seed:'lifter',clock:'2026-12-07T09:00:00+01:00',page:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Europe/Oslo'}});
  if(!P){console.log('FAIL playwright is not installed');process.exit(1)}
  const pg=P.page, ev=(f,a)=>pg.evaluate(f,a), wait=()=>P.settled(), errs=[];pg.on('pageerror',e=>errs.push(e.message));
  const run=async js=>{await ev(j=>{(0,eval)(j);render()},js);await wait()}, at=d=>pg.clock.setFixedTime(new Date('2026-12-'+d+'T09:00:00+01:00'));
  const tap=async sel=>{must(await pg.$(sel),'nothing at '+sel);await P.tap(sel);await wait()};
  const text=sel=>ev(s=>{const e=document.querySelector(s);return e?e.innerText.replace(/\s+/g,' ').trim():null},sel);
  const has=async(sel,re)=>{const x=await text(sel);ok(x!=null&&re.test(x),re+' not in: '+x)};
  const week=()=>ev(()=>calList().filter(x=>x.prep&&!x.skip&&x.date<='2026-12-13').map(x=>+x.date.slice(8)+' '+x.kind));
  const plan=()=>ev(()=>{const w=stpOn('run').weeks[5];return w.slots.map(s=>+addDays(w.from,s.d).slice(8)+' '+s.k)});
  const start=async(d,js)=>{await at('07');await run(S.OWN);await at(d);await run((js||'')+S.HOME)};
  const say=()=>ev(()=>document.querySelector('#spl_day .spm').getAttribute('aria-label'));
  const sleepy="ST.daily={};for(let i=1;i<31;i++)ST.daily[addDays(today(),-i)]={sleep:{total:440+(i%2?10:-10)}};ST.daily[today()]={sleep:{total:300}};save();";
  const btn=k=>'#spl_day [onclick*="\''+k+'\'"]';
  /* saved, loaded from nothing, back on the same page */
  const reload=async()=>{await ev(()=>save());await pg.waitForTimeout(900);await pg.reload();await pg.waitForFunction(()=>typeof stpOn==='function'&&typeof ST==='object'&&!!stpOn('run'));await run(S.HOME)};

  await t('yesterday\'s intervals were missed: the card says where they can go, and nothing has moved',async()=>{
    await start('09');is(await week(),['8 int','10 easy','13 long'],'ASSUMPTION BROKEN');await has('#spl_day',/^One workout was missed Intervals, 7\.5 km: Wed works, on the same day as strength\. Mon Tue Wed Thu Fri Sat Sun Run Strength Leave it out Move it$/);
    is(await say(),'The week. Tuesday: Intervals, not here any more. Wednesday: Intervals, new here, Strength. Thursday: Easy run. Friday: Strength. Sunday: Long run.');
    /* the strength of the day is the card's own word below as well */
    await has('#spdcard',/Strength day/);const w=await ev(()=>{const l=[...document.querySelectorAll('#spl_day .spm-d>div')].map(e=>Math.round(e.getBoundingClientRect().width));return[l.length,Math.max(...l)-Math.min(...l)<=1]});is(w,[7,true],'seven equal days');
    await pg.setViewportSize({width:320,height:568});await wait();is(await ev(()=>[...document.querySelectorAll('#spl_day .spm-d b')].filter(b=>{const r=document.createRange();r.selectNodeContents(b);const t=r.getBoundingClientRect(), d=b.parentNode.getBoundingClientRect();return t.left<d.left+.5||t.right>d.right-.5}).map(b=>b.textContent)),[],'a day\'s name past its tile on the smallest phone');await pg.setViewportSize({width:390,height:844});await wait();
  });
  await t('one tap moves them to today: the card of the day, the calendar and the plan say the same, also after a reload',async()=>{
    await tap(btn('move'));is(await text('#spl_day'),null);is(await week(),['9 int','10 easy','13 long']);is(await plan(),await week());await has('#spdcard',/Intervals/);
    await reload();is(await week(),['9 int','10 easy','13 long']);is(await plan(),await week());is(await text('#spl_day'),null,'asked again');await has('#spdcard',/Intervals/);
  });
  await t('Undo in the message puts everything back, and the question stands again',async()=>{
    await start('09');await tap(btn('move'));await P.tap('#island .iact');await wait();is(await week(),['8 int','10 easy','13 long']);is(await plan(),await week());await has('#spl_day',/One workout was missed/);
  });
  await t('left out: no longer asked, after a reload too',async()=>{
    await tap(btn('out'));is(await week(),['10 easy','13 long']);await reload();is(await text('#spl_day'),null);is(await week(),['10 easy','13 long']);
  });
  await t('five hours of sleep before the intervals: the numbers, both ways and "as planned"; a tap changes the days',async()=>{
    const sleep=sleepy;
    await start('08',sleep);await has('#spl_day',/You slept 5 h, usually 7 h 20 min\. The hard one can wait until Thu\. Mon .* Swap with Thu Easy today As planned$/);
    await tap(btn('swap'));is(await week(),['8 easy','10 int','13 long']);is(await plan(),await week());await reload();await has('#spdcard',/Easy run/);is(await text('#spl_day'),null);
    await start('08',sleep);await tap(btn('easy'));is(await week(),['8 easy','10 easy','13 long']);is(await plan(),await week());
    await start('08',sleep);await tap(btn('leave'));is(await week(),['8 int','10 easy','13 long']);await reload();is(await text('#spl_day'),null,'asked again');
  });
  await t('the plan asks on its own page as well',async()=>{
    await start('09');await run("NAV=[];splanOpen('run')");await has('#spl_day',/One workout was missed/);
  });
  await t('on the bike: the tempo ride missed goes to a free day in one tap and comes back; before a short night\'s hard ride, easy',async()=>{
    /* Wednesday tempo, Saturday easy, Sunday long; Thursday is free, Friday strength */
    const BK=S.FILL+';'+S.ZERO+S.BIKE+S.WEEK6.replace(/a\.type==='run'/g,"a.type==='bike'").replace("type:'run'","type:'bike'"), home=S.HOME.replace("'run'","'bike'");
    const bike=async(d,js)=>{await at('07');await run('ST.daily={};'+BK);await at(d);await run((js||'')+home)};
    await bike('10');is(await week(),['9 tempo','12 easy','13 long'],'ASSUMPTION BROKEN');await has('#spl_day',/Tempo ride, 16 km: Thu is free\./);
    await tap(btn('move'));is(await week(),['10 tempo','12 easy','13 long']);await has('#spdcard',/Tempo ride/);await P.tap('#island .iact');await wait();is(await week(),['9 tempo','12 easy','13 long']);
    await tap(btn('out'));is(await week(),['12 easy','13 long']);
    await bike('09',sleepy);await has('#spl_day',/You slept 5 h.*The same distance at an easy pace/);await tap(btn('easy'));is(await week(),['9 easy','12 easy','13 long']);await has('#spdcard',/Easy ride/);
  });
  await t('a swim: its own words and metres when one is missed, before it after a short night, and over the plan',async()=>{
    /* The program is Upper Heavy on Monday, Lower Heavy on Wednesday, Upper Light on Friday. A swim works the upper body, so
       its hard swim keeps off the upper days and the day after them (29 Dec: it used to keep off the leg day, as a run does):
       Tuesday easy 1.4 km, Thursday tempo 1.4, Sunday long 1.8. Saturday is free. */
    const home=S.HOME.replace("'run'","'swim'"), swim=async(d,js)=>{await at('07');await run('ST.daily={};'+S.FILL+';'+S.ZERO+S.SWIM);await at(d);await run((js||'')+home)};
    const none=async()=>{for(const x of [await text('#spl_day'),await say()])ok(!/\brun|\bride|\bkm\b/i.test(x),'run or ride words: '+x)};
    await swim('09');is(await week(),['8 easy','10 tempo','13 long'],'ASSUMPTION BROKEN');await has('#spl_day',/^One workout was missed Easy swim, 1,400 m: Sat is free\./);await none();
    await tap(btn('move'));is((await week()).sort((a,b)=>parseInt(a)-parseInt(b)),['10 tempo','12 easy','13 long']);await P.tap('#island .iact');await wait();is(await week(),['8 easy','10 tempo','13 long']);
    await swim('10',sleepy);await has('#spl_day',/You slept 5 h.*The same distance at an easy pace/);await none();await tap(btn('easy'));is(await week(),['8 easy','10 easy','13 long']);
    await swim('09',"ST.activities.push({id:'spsx',type:'swim',date:today(),t:'07:00',dist:5.4,dur:119,source:'manual'});save();");await has('#spl_day',/^More than planned .*5,400 m.*4,600 m Got it$/);ok(!/\bkm\b/.test(await text('#spl_day')),'kilometres');
  });
  is(errs,[],'errors on the page');
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.stack);process.exit(1)});
