/* OVERHUMAN — a plan to a start, day by day, as a person meets it on Sport > Run (ui/screen-start.js, domain/start-adapt.js;
   Ivan, 28 Dec). The plan of test/start-plan-seed.js stands on Monday 7 December in its sixth week: Tuesday intervals 7.5 km,
   Thursday easy 7.5, Sunday long 15; then the clock goes on. By hand: Tuesday missed, Wednesday is the first free day with no
   hard one beside it; before the intervals after a short night only Thursday is easy.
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
  const btn=k=>'#spl_day [onclick*="\''+k+'\'"]';
  /* saved, loaded from nothing, back on the same page */
  const reload=async()=>{await ev(()=>save());await pg.waitForTimeout(900);await pg.reload();await pg.waitForFunction(()=>typeof stpOn==='function'&&typeof ST==='object'&&!!stpOn('run'));await run(S.HOME)};

  await t('yesterday\'s intervals were missed: the card says where they can go, and nothing has moved',async()=>{
    await start('09');is(await week(),['8 int','10 easy','13 long'],'ASSUMPTION BROKEN');await has('#spl_day',/^One workout was missed .* It was Tue Intervals, 7\.5 km Will be Wed Intervals, 7\.5 km Leave it out Move it$/);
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
    const sleep="ST.daily={};for(let i=1;i<31;i++)ST.daily[addDays(today(),-i)]={sleep:{total:440+(i%2?10:-10)}};ST.daily[today()]={sleep:{total:300}};save();";
    await start('08',sleep);await has('#spl_day',/You slept 5 h, usually 7 h 20 min\..*It was Intervals Thu: Easy run Will be Easy run Thu: Intervals Swap with Thu Easy today As planned$/);
    await tap(btn('swap'));is(await week(),['8 easy','10 int','13 long']);is(await plan(),await week());await reload();await has('#spdcard',/Easy run/);is(await text('#spl_day'),null);
    await start('08',sleep);await tap(btn('easy'));is(await week(),['8 easy','10 easy','13 long']);is(await plan(),await week());
    await start('08',sleep);await tap(btn('leave'));is(await week(),['8 int','10 easy','13 long']);await reload();is(await text('#spl_day'),null,'asked again');
  });
  await t('the plan asks on its own page as well',async()=>{
    await start('09');await run("NAV=[];splanOpen('run')");await has('#spl_day',/One workout was missed/);
  });
  is(errs,[],'errors on the page');
  console.log('\n'+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL '+e.stack);process.exit(1)});
